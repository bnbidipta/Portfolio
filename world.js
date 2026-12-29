// Painted city world: builds the scene, shaders and per-frame update.
// Everything painterly is made in code; no images are loaded.
import * as THREE from './vendor/three-0.160.0.module.min.js';

import { PROJECTS } from './projects.js';
import { addDetails } from './details.js';
import { addFalls, inGarden, PARK, SHIFT } from './falls.js';
import { light as lightAt, hourOf } from './daylight.js';
export { PROJECTS };

const NOISE = /* glsl */`
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<OCT;i++){v+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
// Brush strokes. q is a stroke space: one row per unit of q.y, strokes run along x.
// Each cell holds one tapered, slightly tilted stroke that overlaps its neighbours;
// the top stroke wins, its bristles streak along its length, its tail breaks up
// like a dry brush, and gaps show the underpaint. dabs() gives the paint value,
// dabEdge() the ridge of the last stroke laid (thick in the middle, thin at the rim).
float gEdge=1.; float gTone=.5;
float dabsAt(vec2 q, float lod){
 if(lod>=1.){gEdge=.85;gTone=.5;return .5;} // too far off to see a stroke

 float r0=floor(q.y), side=fract(q.y)<.5?-1.:1.;
 float under=noise(q*vec2(.45,.7)+7.3);
 float best=-1., bu=0., bv=0., bh=0., bc=0., bt=.5;
 for(int j=0;j<2;j++){
  float r=r0+float(j)*side;
  float off=hash(vec2(r,3.1));
  float c0=floor(q.x+off);
  for(int i=-1;i<=1;i++){
   vec2 id=vec2(c0+float(i),r);
   float h1=hash(id), h2=hash(id+17.3), h3=hash(id+31.7);
   vec2 c=vec2(id.x-off+.5+(h2-.5)*.6, r+.5+(h3-.5)*.45);
   vec2 d=rot((h2-.5)*.55)*(q-c);
   float L=.95+.6*h3;
   float u=d.x/L;
   float w=(.4+.16*h1)*pow(max(1.-u*u,0.),.3);
   float v=abs(d.y)/max(w,1e-3);
   float z=fract(h1*7.13+h3);
   if(abs(u)<1. && v<1. && z>best){best=z;bu=u;bv=v;bh=h1;bt=h2;bc=smoothstep(1.,.7,v);}
  }
 }
 float shade=under*.55, edge=.7; gTone=.5;
 if(best>=0.){
  float bristle=.5+.20*sin(bv*15.+bh*51.+bu*1.3)+.09*sin(bv*29.+bh*23.-bu*2.1);
  float dry=smoothstep(.45,1.,bu*.5+.5)*.9;
  float cov=bc*smoothstep(-.10,.10,bristle+.12-dry*.8);
  shade=mix(under*.55,bh+(bristle-.5)*.45+bu*.08,cov);
  edge=mix(.7,(.72+.28*smoothstep(1.,.2,bv))*(.88+.24*bristle),cov);
  gTone=mix(.5,bt,cov);
 }
 gEdge=mix(edge,.85,lod); gTone=mix(gTone,.5,lod);
 return mix(shade,.5+(under-.5)*.6,lod);
}
float dabs(vec2 q){
#if __VERSION__ >= 300 || defined(DERIV)
 return dabsAt(q,smoothstep(.25,.9,length(fwidth(q))));
#else
 return dabsAt(q,0.);
#endif
}
float dabEdge(vec2 q){return gEdge;}
// warm or cool cast of the last stroke laid, for broken colour
vec3 tone(vec3 c,float k){return c*(1.+(gTone-.5)*k*vec3(.55,.05,-.55));}
`;

// The last step of every shader in the city: distance haze, and the pencil drawing under the paint.
// uSketch: 1 = this tower is still a drawing (colour climbs from the door as it falls to 0).
// uBare: 1 = the whole city is a drawing (colour spreads out from the plaza as it falls to 0).
const FOG = /* glsl */`
uniform vec3 uFog; uniform float uFogD; uniform vec3 uCam; uniform vec3 uTint; uniform float uNight; uniform float uBare; uniform float uSketch; uniform float uMask; uniform float uMist; uniform vec3 uLight;
const vec3 PAPER=vec3(.953,.918,.839), LEAD=vec3(.23,.227,.29);
vec3 pencil(vec3 c, vec3 wp){
 float dark=1.-smoothstep(.08,.72,dot(c,vec3(.299,.587,.114)));
 float far=smoothstep(25.,150.,length(wp-uCam));
 vec2 a=vec2(wp.x+wp.z+wp.y*1.25, wp.x+wp.z-wp.y*1.6)*1.55;
 a+=.12*sin(wp.yx*1.7+wp.zz);
 vec2 l=smoothstep(.27,.46,abs(fract(a)-.5));
 vec2 l2=smoothstep(.27,.46,abs(fract(a*2.7)-.5)); l=mix(l2*.7,l,smoothstep(5.,13.,length(wp-uCam))); // finer lines up close
 float k=mix(l.x,.33,far)*smoothstep(.22,.6,dark)*.55+mix(l.y,.33,far)*smoothstep(.62,.95,dark)*.45;
 return mix(PAPER,LEAD,clamp(k,0.,.8));
}
float gInk=0.; // how much of this pixel is drawing; it goes in alpha so the paint passes leave pencil lines alone
vec3 fogAs(vec3 c, vec3 wp, vec3 drawn){
 float far=1.-exp(-length(wp-uCam)*uFogD);
 vec3 o=c;
 if(uSketch>0.){gInk=smoothstep(-1.5,1.5,wp.y-(1.-uSketch)*64.+2.); o=mix(o,drawn*mix(uTint,vec3(.62,.67,.86),uNight),gInk);}
 vec3 toSun=normalize(wp-uCam); // sunlight caught in the haze
 far=clamp(far+uMist*exp(-max(wp.y,0.)*.16)*(1.-exp(-length(wp-uCam)*.014))*(.75+.25*sin(wp.x*.09+wp.z*.06+wp.y*.3)),0.,1.);
 o=mix(o,uFog+uTint*vec3(.30,.20,.07)*pow(max(dot(toSun,uLight),0.),5.)*(1.-uNight),far);
 if(uBare>0.){float r=pow(1.-uBare,2.2)*700.-10.; o=mix(o,mix(drawn,PAPER,far*.6),smoothstep(r-9.,r+3.,length(wp.xz-vec2(0.,92.))));}
 return o;
}
vec3 fogIt(vec3 c, vec3 wp){return fogAs(c,wp,(uSketch>0.||uBare>0.)?pencil(c,wp):c);}
`;
// soft shadows: the city seen from the sun, drawn once each time the sun moves, read with a blurred
// lookup; and the slow shadows of clouds. 1 = in full light.
const SUN = /* glsl */`
uniform sampler2D uShade; uniform mat4 uShadeM; uniform float uShadeOn;
float sunlit(vec3 wp, vec3 N){
 float cloud=1.-.20*smoothstep(.46,.72,noise(wp.xz*.021+vec2(uTime*.035,uTime*.012))*.65+noise(wp.xz*.055-vec2(uTime*.02,0.))*.35)*(1.-uNight);
 if(uShadeOn<.5) return cloud;
 vec4 q=uShadeM*vec4(wp+N*.22,1.); vec3 u=q.xyz/q.w*.5+.5;
 if(min(u.x,u.y)<.01||max(u.x,u.y)>.99||u.z>1.) return cloud;
 float s=0.; float a=hash(floor(wp.xz*7.)+floor(wp.y*7.))*6.283; vec2 d=vec2(cos(a),sin(a)); float wide=2.6/1024.;
#if TAPS > 4
 // sharp where a thing touches the ground, softer the farther its shadow falls
 float gap=0., hits=0.; for(int i=0;i<4;i++){ float z=textureLod(uShade,u.xy+d*(float(i)+.6)*.0011,0.).r; if(z<u.z-.0009){gap+=u.z-z;hits+=1.;} d=vec2(-d.y,d.x); }
 if(hits<.5) return cloud;
 wide=clamp(gap/hits*470.*.00042,.0007,.0050);
#endif
 for(int i=0;i<TAPS;i++){ float r=(.35+float(i))/float(TAPS)*wide; 
#if __VERSION__ >= 300
  s+=step(u.z-.0009,textureLod(uShade,u.xy+d*r,0.).r);
#endif
  d=vec2(d.x*-.737-d.y*.676,d.x*.676-d.y*.737); }
 return cloud*mix(1.,mix(.70,1.,s/float(TAPS)),smoothstep(.12,.42,uLight.y)*mix(1.,.55,uNight));
}
`;
// buildings grow out of the paper, nearest the plaza first; uFlat: 1 = flat, 0 = standing
const RISE = /* glsl */`
uniform float uFlat;
float rise(vec2 p){ if(uFlat<=0.) return 1.; float d=clamp(length(p-vec2(0.,92.))/190.,0.,1.); float k=clamp((1.-uFlat)*1.7-d*.7,0.,1.); return k<=0.?-.6:k*k*(3.-2.*k); }
`;

const BUILD_VS = /* glsl */`${RISE}
uniform vec3 uColor;
varying vec3 vWP; varying vec3 vN; varying vec3 vCol; varying float vSeed; varying float vTop;
void main(){
#ifdef USE_INSTANCING
 mat4 m=modelMatrix*instanceMatrix;
#else
 mat4 m=modelMatrix;
#endif
 vec4 wp=m*vec4(position,1.);
 vWP=wp.xyz;
 vN=normalize(mat3(m)*normal);
#ifdef USE_INSTANCING_COLOR
 vCol=uColor*instanceColor;
#else
 vCol=uColor;
#endif
 vSeed=fract(m[3].x*.137+m[3].z*.291+m[3].y*.07);
 vTop=m[3].y+length(m[1].xyz);
 wp.y*=rise(m[3].xz);
 gl_Position=projectionMatrix*viewMatrix*wp;
}`;

const BUILD_FS = /* glsl */`
uniform float uHover; uniform float uLit; uniform float uTime; uniform vec3 uCenter; uniform float uDoor; uniform vec3 uSky[4];
varying vec3 vWP; varying vec3 vN; varying vec3 vCol; varying float vSeed; varying float vTop;
${NOISE}${FOG}${SUN}
void main(){
 vec3 N=normalize(vN);
 float roof=step(.5,N.y);
 vec2 fc;
 if(abs(N.x)>.5) fc=vec2(vWP.z,vWP.y); else if(abs(N.z)>.5) fc=vec2(vWP.x,vWP.y); else fc=vWP.xz;
 vec2 q=roof>.5 ? fc*vec2(1.2,3.4) : fc.yx*vec2(1.25,3.8)+vec2(vSeed*7.,0.);
 float dab=dabs(q), edge=dabEdge(q);
 float diff=max(dot(N,uLight),0.);
 float band=floor(diff*3.+.5)/3.;
 float ev=smoothstep(.12,.55,uNight); // when the lights come on
 vec3 col=mix(vCol*1.02+vec3(.27,.24,.19),vCol,uNight)*mix(1.04+.44*band,.5+.6*band,uNight)*uTint*sunlit(vWP,N);
 vec2 dr=vec2(0.,.34+.5*band); // the pencil version: line, brightness
 col*= .80+.42*dab; col*=.80+.20*edge; col=tone(col,.45);
 col=mix(col,mix(vec3(.90,.88,.82)*uTint,vec3(.55,.66,.86),uNight),roof*.28);
 { float cl=1.-smoothstep(6.,18.,length(vWP-uCam)); // bricks, drawn in the shader, only where you could see them
  if(cl>0.&&roof<.5){ vec2 bk=vec2(fc.x*3.2,vWP.y*9.); bk.x+=.5*mod(floor(bk.y),2.); vec2 bo=fract(bk)-.5, bf=abs(bo); col*=1.-cl*.16*max(smoothstep(.45,.49,bf.x),smoothstep(.38,.46,bf.y))+cl*.10*(hash(floor(bk))-.5);
   col*=1.+cl*.16*(smoothstep(.22,.38,bo.y)*step(bo.y,.42)-smoothstep(-.22,-.38,bo.y)*step(-.42,bo.y)); } // each brick stands proud: lit above, shaded below
  if(roof<.5){ float run=noise(vec2(fc.x*3.1,vWP.y*.16+vSeed*9.)); col*=1.-.20*smoothstep(.55,.85,run)*smoothstep(7.,0.,vTop-vWP.y); // rain streaks under the cornice
   col=mix(col,vec3(.30,.42,.20)*uTint*mix(1.,.4,uNight),smoothstep(.55,.8,noise(fc*vec2(1.6,2.2)+vSeed*5.))*smoothstep(1.3,.1,vWP.y)*.55); } } // moss at the foot
 vec3 GV=normalize(vWP-uCam), GR=reflect(GV,normalize(N+(vec3(hash(floor(fc*.8)+vSeed),hash(floor(fc*.8)+vSeed+4.),.5)-.5)*.06)); // each pane sits at its own slight angle
 vec3 sheen=mix(mix(uFog,vec3(.42,.44,.46)*uTint,.55),mix(uSky[2],uSky[1],smoothstep(.2,.8,GR.y)),smoothstep(-.05,.18,GR.y));
 sheen=mix(sheen,vec3(.97,.96,.93)*uTint,smoothstep(.5,.7,noise(GR.xz/max(GR.y+.35,.2)*2.2+uTime*.02))*step(0.,GR.y)*.55)*(.62+.38*pow(1.-abs(dot(GV,N)),2.))+uTint*vec3(1.,.9,.66)*pow(max(dot(GR,uLight),0.),60.)*.9*(1.-uNight);
 col*=mix(.72,1.,smoothstep(0.,9.,vWP.y));
 if(roof<.5){
  // cornice at the top of each block
  float cor=step(vTop-.32,vWP.y)*step(2.4,vTop);
  if(vWP.y<1.72){
   // ground-floor shops with lit windows and striped awnings
   float sx=fc.x*.42; float sid=floor(sx); float sf=fract(sx);
   float glass=step(.1,sf)*step(sf,.9)*step(.16+.05*noise(fc*9.),vWP.y)*step(vWP.y,1.26+.05*noise(fc*8.+2.));
   float shopLit=step(.22,hash(vec2(sid,floor(vSeed*53.+.5))));
   vec3 shop=mix(vec3(.98,.66,.26),vec3(1.,.90,.58),hash(vec2(sid,2.)))*(.8+.25*dab);
   { float sn=1.-smoothstep(14.,40.,length(vWP-uCam)), par=dot(GV,vec3(-N.z,0.,N.x))*.35; float gx=(sf+par*.4)*9., it=floor(gx), tall=.30+.34*hash(vec2(it+sid*7.,3.)), sh=step(.62,vWP.y)*.46; // things on two shelves
     float obj=step(vWP.y-.18-sh,tall*.75)*step(.14,fract(gx))*step(.25,hash(vec2(it,sid+sh)));
     vec3 oc=.52+.28*cos(6.283*(hash(vec2(it+sh*9.,sid))+vec3(0.,.33,.6))); vec3 inside=mix(mix(vec3(.30,.25,.22),shop*.8,ev),oc*mix(uTint,vec3(.9,.7,.45),uNight),obj); inside=mix(inside,vec3(.42,.28,.18),step(abs(vWP.y-.64),.02));
     shop=mix(shop,inside,.85*sn+.0); shop=mix(shop,sheen,(1.-uNight)*.30); }
   col=mix(col*.78,mix(mix(sheen,col*.32,uNight),shop,shopLit*mix(.8,1.,ev)),glass);
   float frame=glass*(step(sf,.13)+step(.87,sf));
   col=mix(col,vec3(.08,.07,.1),frame*.6);
   dr.x=max(glass*(step(sf,.14)+step(.86,sf)+step(vWP.y,.24)+step(1.2,vWP.y)),step(abs(vWP.y-1.6),.04)); dr.y=mix(dr.y,.38,glass);
   float hasAwn=step(.45,hash(vec2(sid,7.+vSeed)));
   float awn=step(1.34,vWP.y)*step(vWP.y,1.6)*hasAwn;
   vec3 ac=mix(vec3(.66,.17,.12),vec3(.14,.38,.30),step(.5,hash(vec2(sid,9.))));
   ac=mix(ac,vec3(.93,.87,.70),step(.5,fract(sf*7.))*.55);
   col=mix(col,ac*(.65+.35*band)*(.85+.3*dab),awn);
   col+=vec3(.30,.18,.04)*shopLit*(1.-glass)*smoothstep(1.4,0.,vWP.y)*.35*ev;
  } else {
   vec2 wc=vec2(fc.x*.85,(vWP.y-1.9)*.6); vec2 id=floor(wc); vec2 fr=fract(wc);
   fr+=(vec2(noise(wc*vec2(7.,11.)),noise(wc*vec2(9.,6.)+3.7))-.5)*.014;
   float win=step(.2,fr.x)*step(fr.x,.8)*step(.16,fr.y)*step(fr.y,.74)*step(1.9,vWP.y)*step(vWP.y,vTop-.45);
   float lit=step(1.-uLit, hash(id+floor(vSeed*97.+.5)));
   float flick=.9+.1*sin(uTime*.7+hash(id)*40.);
   vec3 wcol=mix(vec3(.96,.70,.22),vec3(1.,.93,.58),hash(id+1.3))*flick*(.86+.24*dab);
   vec3 dark=mix(sheen,col*.42,uNight); lit*=ev;
   { float wn=1.-smoothstep(16.,48.,length(vWP-uCam)); vec2 in1=vec2(min(fr.x-.2,.8-fr.x),min(fr.y-.16,.74-fr.y));
     float sash=max(step(abs(fr.x-.5),.022),step(abs(fr.y-.47),.018)); sash=max(sash,step(min(in1.x,in1.y),.032));
     vec3 blind=mix(vec3(.86,.80,.68),vCol+.25,hash(id+8.))*uTint; float drop=step(.74-.5*hash(id+4.)*step(.55,hash(id+6.)),fr.y); // some blinds are down
     dark=mix(dark,blind*mix(.8,.3,uNight),drop*.75); dark=mix(dark,vec3(.93,.90,.83)*uTint*mix(.86,.3,uNight),sash*wn*.8);
     dark*=1.-wn*.45*smoothstep(.10,.0,.74-fr.y)-wn*.25*smoothstep(.06,.0,uLight.z*N.x>0.?fr.x-.2:.8-fr.x); wcol*=1.-sash*wn*.55; }
   col=mix(col, mix(dark,wcol,lit), win);
   // sill under each window and a soft glow from the lit ones
   col=mix(col,col*1.25,step(.08,fr.y)*step(fr.y,.16)*step(.18,fr.x)*step(fr.x,.82)*(1.-win));
   float g=lit*(1.-win)*smoothstep(.5,.1,length(fr-vec2(.5,.45)));
   col+=vec3(.35,.24,.06)*g*.35;
   { vec2 q=abs(fr-vec2(.5,.45))-vec2(.3,.29); float e=max(q.x,q.y); float on=step(1.9,vWP.y)*step(vWP.y,vTop-.45);
     dr.x=max(on*step(abs(e),.03),on*step(abs(fr.x-.5),.018)*step(e,0.)*.6); dr.x=max(dr.x,step(fr.y,.035)*.4); dr.y=mix(dr.y,.30+.4*hash(id+2.),win); }
   // a floor line every storey
   col*=1.-.18*step(fr.y,.05);
  }
  col=mix(col,col*1.28+vec3(.06,.05,.03),cor); dr.x=max(dr.x,step(abs(vWP.y-vTop+.34),.05));
  col*=1.-.25*step(vTop-.36,vWP.y)*step(vWP.y,vTop-.32);
 }
 if(uDoor>.5 && roof<.5 && abs(N.x)>.5){
  float du=abs(vWP.z-uCenter.z);
  float door=step(du,.62)*step(vWP.y,1.58);
  float inner=step(du,.52)*step(vWP.y,1.48);
  vec3 warm=mix(vec3(.98,.72,.25),vec3(1.,.93,.6),smoothstep(0.,1.4,vWP.y))*(.9+.2*dab);
  col=mix(col,mix(vec3(.08,.06,.05),warm*(1.+.5*uHover),inner),door); dr=mix(dr,vec2(1.-inner,1.),door);
 }
 col=mix(col,col*1.3+vec3(.10,.07,.0),uHover);
 vec3 drawn=col;
 if(uSketch>0.||uBare>0.){ float far=smoothstep(30.,130.,length(vWP-uCam)); drawn=mix(pencil(vec3(dr.y),vWP),LEAD,mix(clamp(dr.x,0.,1.)*.8,.16*(1.-roof),far)); drawn=mix(drawn,vec3(1.,.86,.45),uHover*.3); }
 gl_FragColor=vec4(fogAs(col,vWP,drawn),1.); gl_FragColor.a=1.-gInk*uMask;
}`;

const LINE_VS = /* glsl */`${RISE}
uniform float uT; varying vec3 vWP;
void main(){
#ifdef USE_INSTANCING
 mat4 m=modelMatrix*instanceMatrix;
#else
 mat4 m=modelMatrix;
#endif
 vec3 s=vec3(length(m[0].xyz),length(m[1].xyz),length(m[2].xyz));
 vec3 p=position;
 p.x*=(s.x+2.*uT)/s.x; p.z*=(s.z+2.*uT)/s.z; p.y*=(s.y+uT)/s.y;
 vec4 wp=m*vec4(p,1.); vWP=wp.xyz;
 wp.y*=rise(m[3].xz);
 gl_Position=projectionMatrix*viewMatrix*wp;
}`;
const LINE_FS = /* glsl */`
uniform vec3 uInk; varying vec3 vWP; ${FOG}
void main(){gl_FragColor=vec4(fogAs(uInk,vWP,LEAD),1.); gl_FragColor.a=1.-gInk*uMask;}`;

const GROUND_VS = /* glsl */`
varying vec3 vWP;
uniform float uFlat; void main(){vec4 wp=modelMatrix*vec4(position,1.);wp.y+=.3*smoothstep(.0,.4,uFlat);vWP=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}`;
const GROUND_FS = /* glsl */`
#define PZ0 ${PARK.z0.toFixed(1)}
#define PZ1 ${PARK.z1.toFixed(1)}
uniform float uTime; uniform vec3 uSky[4]; uniform sampler2D uMirror; uniform mat4 uMirrorM; uniform float uMirrorOn; varying vec3 vWP;
${NOISE}${FOG}${SUN}
vec3 day(vec3 a, vec3 b, float k, vec3 n){return mix(mix(a,b,k)*uTint,n,uNight);} // by day a..b, by night n
uniform float uFlat;
vec2 fw; // how much ground one pixel covers, taken once here so everything below can really be skipped
float LD(float a, float b){return smoothstep(.25,.9,length(vec2(fw.x*a,fw.y*b)));}
void main(){
 fw=fwidth(vWP.xz);
 float ev=smoothstep(.12,.55,uNight);
 vec2 p=vWP.xz;
 vec2 dq=abs(p-vec2(0.,-2.))-vec2(38.,88.);
 float sd=length(max(dq,0.))+min(max(dq.x,dq.y),0.)-6.;
 float island=1.-smoothstep(-.4,.4,sd);
 float shore=smoothstep(66.,70.,abs(p.x));
 // streets and blocks: roadway, curb, sidewalk
 float ax=abs(mod(p.x+6.5,13.)-6.5);
 float sz=abs(mod(p.y+4.,8.)-4.);
 float aveR=1.-step(1.6,ax), stR=1.-step(1.0,sz);
 float aveW=1.-step(2.9,ax), stW=1.-step(2.2,sz);
 float park=step(abs(p.x),11.5)*step(PZ0,p.y)*step(p.y,PZ1), plaza=step(76.6,p.y);
 // which way the brush runs here. The stroke itself is worked out once, below: it is the costly part,
 // and one call builds many times faster than one a surface.
 vec2 bq; float bl=0.;
 if(sd>0.){ if(shore>.5){ bq=p*vec2(.6,2.); bl=LD(.6,2.); } else { bq=vec2(p.y*.22+uTime*.12,p.x*1.3); bl=LD(1.3,.22); } }
 else if(plaza>.5){ vec2 pc=p-vec2(0.,96.); float pr=length(pc); bq=vec2(atan(pc.x,-pc.y)*pr*2.6,pr*5.); bl=smoothstep(.25,.9,length(fw)*4.); }
 else if(park>.5){ vec2 pp=p*.18; float sw=fbm(pp+2.*vec2(noise(pp*.7),noise(pp*.7+4.1))); bq=rot(sw*9.)*p*vec2(1.4,3.4); bl=smoothstep(.25,.9,length(fw)*2.6); }
 else if(aveR>.5){ bq=vec2(p.y*.7,p.x*2.6); bl=LD(2.6,.7); }
 else if(stR>.5){ bq=vec2(p.x*.7,p.y*2.6); bl=LD(.7,2.6); }
 else if(aveW>.5&&stW<.5){ bq=vec2(p.y*1.1,p.x*3.2); bl=LD(3.2,1.1); }
 else { bq=p*vec2(1.1,3.); bl=LD(1.1,3.); }
 float d=dabsAt(bq,bl), near1=1.-smoothstep(7.,20.,length(vWP-uCam));
 // river: brush strokes run with the flow; small waves tilt a mirror of the sky, the sun and the skyline
 vec2 wq=vec2(p.y*.22,p.x*1.3);
 vec3 water=vec3(0.);
 if(sd>-1.&&abs(p.x)<71.){
  float wd=d;
  vec2 f1=p*.55+vec2(uTime*.35,uTime*.9), f2=p*1.6+vec2(-uTime*.8,uTime*1.1);
  vec2 slope=vec2(noise(f1+vec2(.6,0.))-noise(f1-vec2(.6,0.)),noise(f1+vec2(0.,.6))-noise(f1-vec2(0.,.6)))*.55+vec2(noise(f2+.4)-noise(f2-.4),noise(f2+vec2(.4,-.4))-noise(f2+vec2(-.4,.4)))*.35;
  vec2 rc=floor(p*.16), ro=fract(p*.16)-.5-(vec2(hash(rc),hash(rc+7.))-.5)*.4; // rings, as if a fish rose
  float rl=length(ro), rt=fract(uTime*.22+hash(rc+3.)), ring=smoothstep(.035,0.,abs(rl-rt*.42))*(1.-rt)*step(.55,hash(rc+11.));
  slope+=normalize(ro+1e-4)*ring*.8;
  slope*=1.-.75*smoothstep(40.,220.,length(vWP-uCam));
  vec3 V=normalize(vWP-uCam), Nw=normalize(vec3(-slope.x*.45,1.,-slope.y*.45)), Rf=reflect(V,Nw); Rf.y=abs(Rf.y);
  float fres=.10+.90*pow(1.-max(dot(-V,Nw),0.),4.);
  vec3 body=day(vec3(.10,.38,.52),vec3(.28,.62,.70),wd,mix(vec3(.05,.12,.31),vec3(.15,.30,.58),wd))*(.85+.15*gEdge);
  vec3 skyc=mix(uFog,mix(uSky[2],uSky[0],smoothstep(.15,.8,Rf.y)),smoothstep(0.,.22,Rf.y));
  // the skyline, upside down, near the shore and only when you look across at it
  float col=floor((p.y+slope.y*3.)*.24), bh=.18+.62*hash(vec2(col,sign(p.x)));
  float city=step(sd/34.,bh)*step(0.,-Rf.x*sign(p.x))*smoothstep(26.,4.,sd)*(1.-smoothstep(.35,.7,Rf.y));
  skyc=mix(skyc,mix(vec3(.46,.44,.48)*uTint,vec3(.05,.07,.17),uNight)+vec3(.95,.66,.22)*ev*step(.62,hash(vec2(col*3.+floor(p.y*1.3),floor(sd*1.1)))),city*.75);
  if(uMirrorOn>.5){ vec4 mq=uMirrorM*vec4(vWP,1.); vec2 mu=mq.xy/mq.w*.5+.5+slope*vec2(.045,.09); skyc=textureLod(uMirror,clamp(mu,.002,.998),0.).rgb; }
  water=mix(body,skyc,clamp(fres*1.15+uMirrorOn*.16,0.,.92));
  float sun=pow(max(dot(Rf,uLight),0.),mix(90.,40.,ev)); water+=mix(uTint*vec3(1.,.92,.70),vec3(.95,.85,.6),uNight)*sun*1.4*smoothstep(.35,.7,noise(p*vec2(2.2,5.)+uTime*vec2(.6,1.4)));
  water+=vec3(.55,.62,.62)*(1.-uNight*.7)*ring*.35;
  float refl=smoothstep(.78,.9,(noise(vec2(wq.x*1.3+uTime*.05,wq.y*2.2+slope.x*1.5))*.75+d*.35))*(1.-smoothstep(0.,24.,sd));
  water=mix(water,mix(vec3(.98,.78,.28),vec3(1.,.93,.6),wd),refl*.85*ev);
  water+=vec3(.85,.90,.88)*mix(1.,.25,uNight)*smoothstep(.9,.2,abs(sd-.7-.5*sin(uTime*.9+p.y*.35)))*.35; // foam at the quay
 }
 vec3 land=vec3(0.);
 if(sd<1.){
  float lz=abs(mod(p.y+1.,8.)-4.);
  float pool=exp(-(pow(ax-1.85,2.)+lz*lz)/4.5); // lamp light on the pavement and road
  if(plaza>.5){
   land=tone(day(vec3(.70,.55,.38),vec3(.94,.80,.55),d,mix(vec3(.36,.26,.12),vec3(.80,.60,.25),d))*(.78+.22*gEdge),.5);
   land=mix(land,vec3(.95,.78,.36),exp(-pow(mod(p.x+2.75,5.5)-2.75,2.)/3.)*exp(-pow(p.y-89.,2.)/8.)*.7*ev);
  } else if(park>.5){ // swirling grass
   land=day(vec3(.30,.50,.20),vec3(.62,.76,.34),d,mix(vec3(.10,.25,.16),vec3(.32,.52,.27),d))*(.85+.15*gEdge);
   land=mix(land,vec3(.62,.66,.30),smoothstep(.70,.86,noise(bq*vec2(1.2,3.)+3.))*(1.-bl)*.45);
   float walk=smoothstep(.25,-.1,abs(p.x)-1.5-.25*noise(p*1.7))*step(PZ1-20.,p.y); // a gravel walk up to the water
   land=mix(land,day(vec3(.72,.62,.46),vec3(.86,.76,.58),noise(p*9.),mix(vec3(.26,.24,.28),vec3(.42,.38,.36),d))*(.88+.24*mix(.5,noise(p*26.),near1)),walk);
  } else if(max(aveR,stR)>.5){
   land=tone(day(vec3(.50,.47,.48),vec3(.68,.64,.61),d,mix(vec3(.22,.16,.10),vec3(.50,.37,.16),d))*(.82+.18*gEdge),.4);
   // painted lines: dashed centre line, crosswalk stripes, a manhole cover mid-block
   float centre=aveR*(1.-stR)*step(ax,.07)*step(.45,fract(p.y*.35));
   centre+=stR*(1.-aveR)*step(sz,.05)*step(.45,fract(p.x*.35));
   land=mix(land,vec3(.95,.78,.30),min(centre,1.)*.85);
   float zebra=aveR*step(1.08,sz)*step(sz,2.1)*step(.5,fract(p.x*2.4));
   zebra+=stR*step(1.68,ax)*step(ax,2.8)*step(.5,fract(p.y*2.4));
   land=mix(land,vec3(.90,.86,.72)*(.85+.2*d),min(zebra,1.)*.8);
   float mh=length(vec2(mod(p.x,13.)-6.5,mod(p.y+4.,8.)-4.));
   land=mix(land,vec3(.16,.13,.10),stR*smoothstep(.36,.3,mh)*smoothstep(.18,.24,mh)*.8);
   land=mix(land,vec3(.99,.84,.40),(pool*.55+exp(-(ax*ax+sz*sz)/3.)*.35)*ev);
  } else if(max(aveW,stW)>.5){ // slabs, pale and cool, with a dark curb at the road edge
   vec2 sq=p*vec2(1.25,1.25), sf=fract(sq);
   float h=mix(hash(floor(sq)),d,.75);
   land=day(vec3(.72,.68,.61),vec3(.90,.86,.77),h,mix(vec3(.30,.31,.38),vec3(.48,.47,.52),h))*(.84+.16*gEdge)*(.9+.1*smoothstep(.02,.1,min(sf.x,sf.y)));
   land=mix(land,vec3(.98,.84,.46),pool*.6*ev);
   land=mix(land,vec3(.62,.60,.58),max(aveW*step(1.6,ax)*step(ax,1.75)*(1.-stR),stW*step(1.0,sz)*step(sz,1.15)*(1.-aveR)));
  } else {
   land=day(vec3(.60,.58,.50),vec3(.74,.70,.60),d,mix(vec3(.09,.13,.25),vec3(.15,.21,.34),d));
  }
  land*=sunlit(vWP,vec3(0.,1.,0.));
  if(near1>0.&&plaza+park<.5){ // setts underfoot: each stone catches the light on one edge and drops a shadow on the other
   vec2 k=vec2(p.x*2.2,p.y*3.4); k.x+=.5*mod(floor(k.y),2.); vec2 kf=fract(k)-.5; vec2 ke=smoothstep(.36,.5,abs(kf))*sign(kf);
   land*=1.+near1*(dot(ke,normalize(uLight.xz+1e-4))*.13-.07*max(abs(ke.x),abs(ke.y))+(hash(floor(k))-.5)*.08);
  }
  float wet=smoothstep(.72,.77,noise(p*.42+3.1)*.8+noise(p*1.7)*.2)*max(aveR,stR)*(1.-park)*(1.-plaza)*(1.-smoothstep(28.,60.,length(vWP-uCam)));
  if(wet>0.){ // puddles left by rain, still enough to hold the sky and the lights
   vec2 rp=vec2(noise(p*5.+uTime*.7),noise(p*5.+9.-uTime*.6))-.5; vec3 V=normalize(vWP-uCam); vec3 R=normalize(vec3(V.x+rp.x*.08,abs(V.y),V.z+rp.y*.08));
   vec3 m=mix(uFog,mix(uSky[2],uSky[1],smoothstep(.1,.7,R.y)),smoothstep(0.,.25,R.y));
   if(uMirrorOn>.5){ vec4 q=uMirrorM*vec4(vWP,1.); m=textureLod(uMirror,clamp(q.xy/q.w*.5+.5+rp*.02,.002,.998),0.).rgb; }
   land=mix(land*.86,m+uTint*pow(max(dot(R,uLight),0.),120.),wet*(.12+.62*pow(1.-max(-V.y,0.),3.)));
   land+=vec3(.95,.66,.26)*pool*wet*ev*.5;
  }
 }
 vec3 far=vec3(0.);
 if(shore>0.){ far=day(vec3(.50,.62,.46),vec3(.68,.75,.58),d,mix(vec3(.06,.09,.19),vec3(.11,.15,.28),d)); }
 vec3 col=mix(water,land,island);
 col=mix(col,far,shore*(1.-island));
 if(uBare>0.){ // the ground as the map draws it: kerbs, the park, ripples
  float up=1.-smoothstep(.55,1.,uFlat); // blank paper until the map is open
  float ed=max(step(abs(ax-1.6),.09)*(1.-stR),step(abs(sz-1.),.06)*(1.-aveR))*(1.-park)*(1.-plaza)*.5;
  vec2 pk=abs(vec2(p.x,p.y-(PZ0+PZ1)*.5))-vec2(11.5,(PZ1-PZ0)*.5); ed=max(ed,step(abs(max(pk.x,pk.y)),.16)*.7);
  ed=max(ed*island,step(abs(sd),.35));
  ed=max(ed,(1.-island)*(1.-shore)*step(abs(mod(p.y+.8*sin(p.x*1.6),5.)-2.5),.12)*step(.5,fract(p.x*.11+floor(p.y*.2)*.37))*.45);
  gl_FragColor=vec4(fogAs(col,vWP,mix(PAPER,LEAD,ed*up)),1.); return;
 }
 gl_FragColor=vec4(fogIt(col,vWP),1.); gl_FragColor.a=1.-gInk*uMask;
}`;

const SKY_VS = /* glsl */`
varying vec3 vDir;
void main(){vDir=position;vec4 wp=modelMatrix*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*wp;}`;
const SKY_FS = /* glsl */`
uniform float uTime; uniform vec3 uFog; uniform vec3 uStars[9]; uniform float uSize[9]; uniform vec3 uMoon;
uniform vec3 uSky[4]; uniform vec3 uLight; uniform float uNight; uniform float uBare;
varying vec3 vDir;
${NOISE}
void main(){
 vec3 d=normalize(vDir);
 float el=d.y;
 vec2 p=d.xz/(max(el,0.)+.28)*1.6;
 vec2 w=vec2(fbm(p*.55+vec2(0.,uTime*.018)),fbm(p*.55+vec2(5.2,1.3)-uTime*.014));
 float f=fbm(p*.75+2.6*w);
 float ang=f*8.+atan(w.y-.5,w.x-.5);
 vec2 q=rot(ang)*p*vec2(4.,16.);
 float dab=dabs(q), edge=dabEdge(q);
 float t=f+(dab-.5)*.46;
 vec3 deep=uSky[0], cob=uSky[1], lite=uSky[2], pale=uSky[3]; float ev=smoothstep(.3,.9,uNight);
 vec3 col=mix(deep,cob,smoothstep(.28,.55,t));
 col=mix(col,lite,smoothstep(.56,.74,t));
 col=mix(col,pale,smoothstep(.76,.9,t)*.75);
 col*=.74+.26*edge;
 if(uNight<.99){ // clouds: heaped, brush-edged, lit from the sun's side, drifting
  vec2 cp=p*.62+vec2(uTime*.012,uTime*.004);
  float cl=fbm(cp+.5*w)+(dab-.5)*.12, cs=fbm(cp+.5*w-uLight.xz*.10);
  float cover=smoothstep(.50,.66,cl)*smoothstep(.02,.16,el)*(1.-uNight);
  vec3 puff=mix(mix(uFog,uSky[1],.35)*.94,vec3(1.,.985,.95)*mix(vec3(1.),uSky[3],.5),clamp(.55+(cl-cs)*4.+(dab-.5)*.35,0.,1.));
  col=mix(col,puff,cover*.92);
 }
 for(int i=0;i<9;i++){
  float a=acos(clamp(dot(d,uStars[i]),-1.,1.));
  float r=a/uSize[i];
  float halo=smoothstep(1.7,0.,r);
  float rings=.5+.5*sin(r*17.-uTime*.5+dab*1.4+float(i));
  vec3 sc=mix(vec3(.93,.78,.26),vec3(1.,.98,.85),smoothstep(.45,0.,r));
  col=mix(col,sc,clamp(halo*(.5+.5*rings)+smoothstep(.4,.15,r),0.,1.)*.92*ev);
 }
 float am=acos(clamp(dot(d,uMoon),-1.,1.));
 float mr=am/.085;
 vec3 side=normalize(cross(uMoon,vec3(0.,1.,0.)));
 float cut=acos(clamp(dot(d,normalize(uMoon+side*.05+vec3(0.,.03,0.))),-1.,1.))/.085;
 float disc=smoothstep(1.,.92,mr)*smoothstep(.9,1.,cut);
 float mh=smoothstep(2.6,0.,mr)*(.55+.45*sin(mr*12.-uTime*.4+dab));
 col=mix(col,vec3(.96,.70,.24),mh*.7*ev);
 col=mix(col,vec3(1.,.86,.38),disc*ev);
 float sr=acos(clamp(dot(d,uLight),-1.,1.))/.10; // the sun, painted with the same rings
 float sh=smoothstep(3.4,0.,sr)*(.5+.4*sin(sr*9.-uTime*.4+dab*1.3));
 col=mix(col,vec3(1.,.90,.58),clamp(sh,0.,1.)*.62*(1.-ev));
 col=mix(col,mix(vec3(1.,.80,.34),vec3(1.,.96,.76),dab),smoothstep(1.,.9,sr)*(1.-ev));
 col=mix(col,uFog,smoothstep(.16,0.,el));
 col=mix(col,vec3(.953,.918,.839)*(.97+.03*dab),smoothstep(0.,.45,uBare));
 gl_FragColor=vec4(col,1.);
}`;

const TREE_VS = /* glsl */`${RISE}
uniform float uTime; varying vec3 vWP; varying vec3 vLP; varying float vSeed;
void main(){
 mat4 m=modelMatrix*instanceMatrix;
 vec3 p=position;
 float seed=fract(m[3].x*.31+m[3].z*.17);
 float k=p.y/9.;
 float a=p.y*.7+uTime*.5+seed*6.28;
 float gust=.5+.5*sin(uTime*.8+m[3].x*.06+m[3].z*.05); // the same gusts that lift the flags
 p.xz+=vec2(sin(a),cos(a))*.35*k+vec2(.55,.2)*gust*k*k;
 vLP=position; vSeed=seed;
 vec4 wp=m*vec4(p,1.); vWP=wp.xyz;
 wp.y*=rise(m[3].xz);
 gl_Position=projectionMatrix*viewMatrix*wp;
}`;
const TREE_FS = /* glsl */`
uniform float uTime; varying vec3 vWP; varying vec3 vLP; varying float vSeed;
${NOISE}${FOG}${SUN}
void main(){
 float th=atan(vLP.z,vLP.x);
 vec2 q=vec2(th*1.6+vLP.y*1.1+vSeed*9.,vLP.y*2.2-th*.6)*vec2(1.,1.4);
 float dab=dabs(q);
 vec3 col=mix(mix(vec3(.20,.42,.20),vec3(.46,.66,.30),dab)*uTint,mix(vec3(.06,.15,.10),vec3(.17,.36,.22),dab),uNight);
 float e=dabEdge(q);
 col=mix(col,mix(vec3(.74,.82,.42)*uTint,vec3(.24,.46,.44),uNight),smoothstep(.82,.98,dab)*.7);
 col*=(.8+.2*e)*sunlit(vWP,vec3(0.,1.,0.));
 col+=vec3(.34,.46,.08)*uTint*pow(max(dot(normalize(vWP-uCam),uLight),0.),3.)*.7*(1.-uNight); // sun through the leaves
 gl_FragColor=vec4(fogIt(col,vWP),1.); gl_FragColor.a=1.-gInk*uMask;
}`;

// street trees: a crown pushed out of shape by noise (displacement), wrapped in leaf cards whose gaps
// are cut away, with light glowing through them when the sun is behind (subsurface scattering, roughly)
const LEAF_VS = /* glsl */`${RISE}
uniform float uTime; uniform float uCore; varying vec3 vWP; varying vec3 vLP; varying vec2 vUv; varying float vSeed;
void main(){
 mat4 m=modelMatrix*instanceMatrix; vec3 p=position; vSeed=fract(m[3].x*.31+m[3].z*.17); vUv=uv; vLP=position;
 if(uCore>.5) p*=1.+.16*sin(p.x*5.+vSeed*30.)*sin(p.y*6.+1.)*sin(p.z*5.+vSeed*9.)+.06*sin(p.x*13.)*sin(p.z*12.);
 float gust=.5+.5*sin(uTime*.8+m[3].x*.06+m[3].z*.05);
 p.xz+=(vec2(.16,.05)*gust+.03*vec2(sin(uTime*2.7+position.y*4.+vSeed*20.),cos(uTime*2.3+position.x*5.)))*(1.+p.y);
 vec4 wp=m*vec4(p,1.); vWP=wp.xyz; wp.y*=rise(m[3].xz);
 gl_Position=projectionMatrix*viewMatrix*wp;
}`;
const LEAF_FS = /* glsl */`
uniform float uTime; uniform float uCore; varying vec3 vWP; varying vec3 vLP; varying vec2 vUv; varying float vSeed;
${NOISE}${FOG}${SUN}
void main(){
 float k=noise(vLP.xy*4.+vLP.z*3.+vSeed*9.);
 if(uCore<.5){ // leaves: two layers of tilted ovals; everything between them is thrown away
  float keep=0.;
  for(int i=0;i<2;i++){ vec2 q=vUv*(5.+float(i)*1.7)+float(i)*3.1; vec2 id=floor(q), f=fract(q)-.5; float h=hash(id+vSeed*7.+float(i)*5.); f=rot(h*6.283)*(f-(h-.5)*.2); if(length(f*vec2(1.,2.1))<.44*step(.12,h)){ keep=1.; k=mix(k,h,.7); } }
  if(keep<.5||length(vUv-.5)>.5) discard;
 }
 vec3 col=mix(mix(vec3(.24,.44,.16),vec3(.60,.72,.26),k)*uTint,mix(vec3(.06,.15,.10),vec3(.18,.36,.20),k),uNight)*(uCore>.5?.62:1.);
 col*=(.72+.4*clamp(vLP.y+.5,0.,1.))*sunlit(vWP,vec3(0.,1.,0.));
 float back=pow(max(dot(normalize(vWP-uCam),uLight),0.),2.5);
 col+=vec3(.42,.52,.08)*uTint*back*(uCore>.5?.25:.9)*(1.-uNight);
 gl_FragColor=vec4(fogIt(col,vWP),1.); gl_FragColor.a=1.-gInk*uMask;
}`;

const GLOW_VS = /* glsl */`
attribute float aSize; attribute vec3 aCol;
uniform float uScale; uniform float uMax;
varying vec3 vC; varying float vS;
void main(){
 vec4 mv=modelViewMatrix*vec4(position,1.);
 gl_PointSize=min(aSize*uScale/max(-mv.z,.1),uMax);
 gl_Position=projectionMatrix*mv;
 vC=aCol; vS=fract(position.x*.37+position.z*.11);
}`;
const GLOW_FS = /* glsl */`
uniform float uTime; uniform float uNight; uniform float uBare; varying vec3 vC; varying float vS;
void main(){
 float r=length(gl_PointCoord-.5)*2.;
 if(r>1.) discard;
 float core=smoothstep(.32,0.,r);
 float rings=.5+.5*sin(r*15.-uTime*1.1+vS*6.);
 float a=smoothstep(1.,.25,r)*(.25+.35*rings)+core;
 gl_FragColor=vec4(mix(vC,vec3(1.,.97,.86),core),clamp(a,0.,1.)*smoothstep(.12,.7,uNight)*(1.-smoothstep(0.,.3,uBare)));
}`;

const TX = `\n#if __VERSION__ >= 300\n#define TX(s,u) textureLod(s,u,0.)\n#else\n#define TX(s,u) texture2D(s,u)\n#endif\n`;
const POST_VS = /* glsl */`varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
// The last pass keeps every line as sharp as it was drawn. It only darkens corners (AO), adds the glow
// and the shafts of light, and lifts the colour a little. Brushwork lives on the surfaces themselves.
const POST_FS = /* glsl */`${TX}uniform sampler2D tRaw; uniform sampler2D tGlow; uniform float uGlowOn; uniform float uMix; varying vec2 vUv;
void main(){
 vec4 raw=TX(tRaw,vUv);
 if(uMix<=0.){gl_FragColor=vec4(raw.rgb,1.);return;}
 vec4 gw=mix(vec4(0.,0.,0.,1.),TX(tGlow,vUv),uGlowOn);
 vec3 c=raw.rgb*gw.a; float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,1.12);
 vec2 v=vUv-.5; c*=1.-dot(v,v)*.28;
 c=mix(raw.rgb,c,uMix*clamp(raw.a,0.,1.));
 gl_FragColor=vec4(1.-(1.-clamp(c,0.,1.))*(1.-clamp(gw.rgb*uMix,0.,1.)),1.);
}`;

// painted toon material for people, cars, lamps and water towers
const PAINT_VS = /* glsl */`${RISE}
uniform vec3 uColor; uniform float uOut; uniform float uCloth; uniform float uTime;
varying vec3 vWP; varying vec3 vN; varying vec3 vCol; varying vec3 vLP;
void main(){
#ifdef USE_INSTANCING
 mat4 m=modelMatrix*instanceMatrix;
#else
 mat4 m=modelMatrix;
#endif
 vec3 lp=position+normal*uOut;
 if(uCloth!=0.){ // wind: gusts cross the city; a flag is held at x=0, a stem or pennant at y=0
  float ph=m[3].x*.35+m[3].z*.27, gust=.55+.45*sin(uTime*.8+m[3].x*.06+m[3].z*.05);
  if(uCloth>0.){ float a=position.x*uCloth; lp.z+=sin(position.x*7.5-uTime*7.+ph+position.y*1.5)*.15*a*gust; lp.y+=(-.22*(1.-gust)+.05*sin(position.x*5.-uTime*5.+ph))*a; }
  else { float b=position.y*position.y*-uCloth; lp.xz+=(vec2(.8,.25)*gust+vec2(sin(uTime*3.1+ph*3.),cos(uTime*2.4+ph*4.))*.35)*b*.32; }
 }
 vec4 wp=m*vec4(lp,1.);
 vWP=wp.xyz; vN=normalize(mat3(m)*normal); vLP=position;
 wp.y*=rise(m[3].xz);
#ifdef USE_INSTANCING_COLOR
 vCol=instanceColor*uColor;
#else
 vCol=uColor;
#endif
 gl_Position=projectionMatrix*viewMatrix*wp;
}`;
const PAINT_FS = /* glsl */`
uniform float uGlow; uniform float uDabS; uniform float uTime; uniform float uCloth;
varying vec3 vWP; varying vec3 vN; varying vec3 vCol; varying vec3 vLP;
${NOISE}${FOG}${SUN}
void main(){
 vec3 N=normalize(vN);
 vec3 V=normalize(uCam-vWP);
 float diff=max(dot(N,uLight),0.);
 float band=floor(diff*3.+.5)/3.;
 vec2 q=abs(N.y)>.6 ? vLP.xz : vec2(vLP.x+vLP.z,vLP.y);
 q*=uDabS; q.y*=3.;
 float dab=dabs(q);
 vec3 col=tone(vCol*mix((.84+.42*band)*uTint,vec3(.5+.6*band),uNight)*sunlit(vWP,N)*(.76+.48*dab)*(.8+.2*dabEdge(q)),.6);
 float rim=pow(1.-max(dot(N,V),0.),2.4);
 col+=vec3(.95,.70,.28)*rim*mix(.14,.32,uNight);
 col+=vCol*uGlow*mix(.3,1.,uNight);
 if(uCloth>0.) col+=vCol*uTint*pow(max(dot(-V,uLight),0.),2.)*.7*(1.-uNight); // sun through cloth
 gl_FragColor=vec4(fogIt(col,vWP),1.); gl_FragColor.a=1.-gInk*uMask;
}`;
const INK_FS = /* glsl */`
uniform vec3 uInk; varying vec3 vWP; ${FOG}
void main(){gl_FragColor=vec4(fogAs(uInk,vWP,LEAD),1.); gl_FragColor.a=1.-gInk*uMask;}`;

// soft round shadow under people and cars
const SHADOW_FS = /* glsl */`
varying vec2 vUv; uniform float uA;
void main(){float r=length(vUv-.5)*2.;gl_FragColor=vec4(.02,.03,.08,smoothstep(1.,.2,r)*uA);}`;
const UV_VS = /* glsl */`
varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

// steam rising from manholes, and golden motes drifting in the air
const STEAM_VS = /* glsl */`
attribute float aPhase; uniform float uTime; uniform float uScale;
varying float vA; varying float vS;
void main(){
 float k=fract(uTime*.16+aPhase);
 vec3 p=position+vec3(sin(k*6.+aPhase*20.)*.5*k,k*4.2,cos(k*5.+aPhase*9.)*.4*k);
 vec4 mv=modelViewMatrix*vec4(p,1.);
 gl_PointSize=min((.7+k*2.6)*uScale/max(-mv.z,.1),260.);
 gl_Position=projectionMatrix*mv;
 vA=smoothstep(0.,.15,k)*smoothstep(1.,.45,k); vS=aPhase;
}`;
const STEAM_FS = /* glsl */`
varying float vA; varying float vS; uniform float uBare;
void main(){
 if(uBare>.1) discard;
 vec2 c=gl_PointCoord-.5; float r=length(c)*2.;
 if(r>1.) discard;
 float sw=.5+.5*sin(atan(c.y,c.x)*3.+r*9.+vS*30.);
 gl_FragColor=vec4(vec3(.78,.80,.86)+.1*sw,smoothstep(1.,.1,r)*vA*(.16+.06*sw));
}`;
const MOTE_VS = /* glsl */`
attribute float aPhase; uniform float uTime; uniform vec3 uCenter; uniform float uScale;
varying float vA;
void main(){
 vec3 p=position+vec3(sin(uTime*.3+aPhase*7.)*1.2,sin(uTime*.4+aPhase*3.)*.8,cos(uTime*.25+aPhase*5.)*1.2);
 p=uCenter+mod(p-uCenter+vec3(18.,6.,18.),vec3(36.,12.,36.))-vec3(18.,6.,18.);
 p.y=max(p.y,.4);
 vec4 mv=modelViewMatrix*vec4(p,1.);
 gl_PointSize=min(.16*uScale/max(-mv.z,.1),14.);
 gl_Position=projectionMatrix*mv;
 vA=.5+.5*sin(uTime*1.7+aPhase*40.);
}`;
const MOTE_FS = /* glsl */`
varying float vA; uniform float uBare;
void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.||uBare>.1)discard;gl_FragColor=vec4(1.,.85,.45,smoothstep(1.,0.,r)*vA*.8);}`;

// deterministic random so the city looks the same on every visit
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export function createWorld({ renderer, width, height, low = false, reduce = false, places = [] }) {
  THREE.ColorManagement.enabled = false;
  const R = rng(7);
  const oct = { OCT: low ? 3 : 5, TAPS: low ? 4 : 8 };
  const cast = (...os) => os.forEach((o) => o.traverse((q) => q.layers.enable(1))); // things the sun sees
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, width / height, 0.1, 1400);
  camera.position.set(64, 34, 112);
  const fogCol = new THREE.Color(0.15, 0.25, 0.40);
  const light = new THREE.Vector3(0.55, 0.62, -0.56).normalize();
  const U = {
    uTime: { value: 0 }, uCam: { value: camera.position }, uFog: { value: fogCol },
    uFogD: { value: 0.0026 }, uLight: { value: light },
    uTint: { value: new THREE.Color(1, 1, 1) }, uNight: { value: 1 }, uBare: { value: 0 }, uFlat: { value: 0 }, uMask: { value: low ? 0 : 1 }, uMist: { value: 0 },
    uMirror: { value: null }, uMirrorM: { value: new THREE.Matrix4() }, uMirrorOn: { value: 0 },
    uShade: { value: null }, uShadeM: { value: new THREE.Matrix4() }, uShadeOn: { value: 0 },
  };
  const F = { uFog: U.uFog, uFogD: U.uFogD, uCam: U.uCam, uTint: U.uTint, uNight: U.uNight, uBare: U.uBare, uFlat: U.uFlat, uMask: U.uMask, uMist: U.uMist, uLight: U.uLight };
  const skyCols = [0, 1, 2, 3].map(() => new THREE.Color());
  const ink = new THREE.Color('#0a1330');

  // sky
  const stars = [], sizes = [];
  const starDirs = [[-.5, .5, -.7, .05], [.1, .62, -.78, .038], [-.85, .35, -.4, .032], [.75, .3, -.6, .03], [-.2, .75, .3, .045],
    [.6, .45, .55, .036], [-.7, .42, .55, .034], [.2, .32, .93, .028], [.95, .5, .1, .03]];
  for (const s of starDirs) { stars.push(new THREE.Vector3(s[0], s[1], s[2]).normalize()); sizes.push(s[3]); }
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 24), new THREE.ShaderMaterial({
    uniforms: { ...F, uTime: U.uTime, uLight: U.uLight, uSky: { value: skyCols }, uStars: { value: stars }, uSize: { value: sizes }, uMoon: { value: light.clone().add(new THREE.Vector3(0.15, 0.05, 0)).normalize() } },
    vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, defines: oct,
  }));
  sky.renderOrder = 20; sky.frustumCulled = false; // last, so nothing hidden behind the city is painted
  scene.add(sky);

  // ground and river
  // drawn after everything standing on it
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.ShaderMaterial({
    uniforms: { ...U, uSky: { value: skyCols } }, vertexShader: GROUND_VS, fragmentShader: GROUND_FS, defines: oct,
  }));
  ground.rotation.x = -Math.PI / 2; ground.renderOrder = 19;
  scene.add(ground);

  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  const buildMat = (color, hero, center, sketch) => new THREE.ShaderMaterial({
    uniforms: { ...U, uColor: { value: new THREE.Color(color) }, uHover: { value: 0 }, uLit: { value: hero ? 0.62 : 0.45 },
      uCenter: { value: center || new THREE.Vector3() }, uDoor: { value: center ? 1 : 0 }, uSky: { value: skyCols }, uSketch: sketch || { value: 0 } },
    vertexShader: BUILD_VS, fragmentShader: BUILD_FS, defines: oct,
  });
  const lineMat = (t, sketch) => new THREE.ShaderMaterial({
    uniforms: { ...F, uSketch: sketch || { value: 0 }, uT: { value: t }, uInk: { value: ink } },
    vertexShader: LINE_VS, fragmentShader: LINE_FS, side: THREE.BackSide,
  });

  // painted toon materials, shared by colour
  const paintCache = new Map();
  function paint(color, opts = {}) {
    const key = color + '|' + (opts.dab || 6) + '|' + (opts.glow || 0) + '|' + (opts.cloth || 0) + (opts.plain ? 'p' : '');
    if (!opts.fresh && paintCache.has(key)) return paintCache.get(key);
    const m = new THREE.ShaderMaterial({
      uniforms: { ...U, uColor: { value: new THREE.Color(color) }, uOut: { value: 0 }, uGlow: { value: opts.glow || 0 }, uDabS: { value: opts.dab || 6 }, uCloth: { value: opts.cloth || 0 } },
      vertexShader: PAINT_VS, fragmentShader: PAINT_FS, defines: { ...oct, DERIV: 1 }, extensions: { derivatives: true },
    });
    if (!opts.fresh) paintCache.set(key, m);
    return m;
  }
  const inks = {};
  const inkFor = (t) => inks[t] || (inks[t] = new THREE.ShaderMaterial({
    uniforms: { ...F, uInk: { value: ink }, uOut: { value: t }, uColor: { value: new THREE.Color(1, 1, 1) } },
    vertexShader: PAINT_VS, fragmentShader: INK_FS, side: THREE.BackSide,
  }));

  // filler city
  const annexZ = (p) => p.bz + (p.bz > 40 ? -12 : 12);
  const heroAt = (x, z) => PROJECTS.some(p => (Math.abs(x - p.bx) < 7 && Math.abs(z - p.bz) < 8) || (p.vercel.length > 1 && Math.abs(x - p.bx) < 7 && Math.abs(z - annexZ(p)) < 3));
  const colliders = [];
  const heroSolids = []; // the hero towers as stacked tiers, so you can stand on each setback
  const inPark = (x, z) => Math.abs(x) < 13 && z > PARK.z0 - 2 && z < PARK.z1 + 2;
  const palette = ['#2c4675', '#3a5c90', '#233e6a', '#5e5288', '#2b6466', '#86683a', '#9c6c36', '#4b6ba1', '#71493d', '#395b57', '#7a7f9a'];
  const fill = [];
  for (let k = -3; k < 3; k++) {
    const cx = k * 13 + 6.5;
    for (let m = -12; m < 12; m++) {
      const cz = m * 8 + 4;
      if (cz > 76 || cz < -92) continue;
      if (inPark(cx, cz) || heroAt(cx, cz) || places.some((pl) => pl.cx === cx && pl.cz === cz)) continue;
      const south = cz > 80 ? (cz - 80) / 12 : 0;
      if (Math.abs(cx) > 40 * (1 - south * 0.5)) continue;
      let x0 = cx - 3.6; const x1 = cx + 3.6;
      while (x0 < x1 - 1.5) {
        const w = Math.min(x1 - x0, 2.2 + R() * 2.6);
        const d = 2.7 + R() * 0.7;
        const mid = 30 * Math.exp(-(((cz + 6) / 26) ** 2)) + 22 * Math.exp(-(((cz - 64) / 16) ** 2));
        const h = 3 + R() * 7 + mid * (0.35 + R() * 0.75);
        const fx = x0 + w / 2, fz = cz + (R() - 0.5) * 0.3;
        fill.push([fx, fz, w - 0.35, h, d, palette[Math.floor(R() * palette.length)]]);
        colliders.push([fx - (w - 0.35) / 2, fx + (w - 0.35) / 2, fz - d / 2, fz + d / 2, h]);
        x0 += w;
      }
    }
  }
  // the far shores
  for (let i = 0; i < (low ? 70 : 140); i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (74 + R() * 70), z = -150 + R() * 300;
    fill.push([x, z, 3 + R() * 5, 2 + R() * 9, 3 + R() * 5, palette[Math.floor(R() * palette.length)]]);
  }
  const fm = new THREE.InstancedMesh(box, buildMat('#ffffff', false), fill.length);
  const fo = new THREE.InstancedMesh(box, lineMat(0.13), fill.length);
  const mtx = new THREE.Matrix4(), c = new THREE.Color();
  fill.forEach((b, i) => {
    mtx.compose(new THREE.Vector3(b[0], 0, b[1]), new THREE.Quaternion(), new THREE.Vector3(b[2], b[3], b[4]));
    fm.setMatrixAt(i, mtx); fo.setMatrixAt(i, mtx);
    fm.setColorAt(i, c.set(b[5]));
  });
  scene.add(fm, fo); cast(fm);

  // project buildings: single blocks too are drawn as instances, so they share the filler buildings' shader (it is slow to build)
  const block = (geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, 1); m.setMatrixAt(0, mtx.identity()); m.setColorAt(0, c.set('#ffffff')); return m; };
  const heroes = [];
  const heroAnnex = [];
  const pickables = [];
  const glowPos = [], glowSize = [], glowCol = [];
  const doorGlowPos = [];
  for (const p of PROJECTS) {
    const g = new THREE.Group(); g.position.set(p.bx, 0, p.bz);
    const sketch = { value: 0 }; // shared by every part of this tower
    const mat = buildMat(p.col, true, new THREE.Vector3(p.bx, 0, p.bz), sketch);
    const out = lineMat(0.16, sketch);
    const H = p.h;
    const tiers = {
      spire: [[7.2, 7.2, .55], [5.6, 5.6, .25], [4, 4, .12]],
      deco: [[7.2, 6.4, .6], [5.6, 4.8, .25], [3.6, 3.2, .15]],
      slab: [[7.2, 5, 1]],
      tower: [[6, 6, .7], [4.6, 4.6, .3]],
      site: [[7.2, 6.4, 1]],
    }[p.kind];
    let y = 0;
    for (const [w, d, f] of tiers) {
      const m = block(box, mat); m.scale.set(w, H * f, d); m.position.y = y;
      heroSolids.push([p.bx - w / 2, p.bx + w / 2, p.bz - d / 2, p.bz + d / 2, y, y + H * f]);
      const o = new THREE.Mesh(box, out); o.scale.copy(m.scale); o.position.y = y;
      m.userData.pid = p.id; pickables.push(m); cast(m);
      g.add(m, o); y += H * f;
    }
    const gold = buildMat('#e0a93a', true, null, sketch);
    if (p.kind === 'spire' || p.kind === 'deco') {
      const cone = block(new THREE.ConeGeometry(p.kind === 'spire' ? 2 : 2.6, p.kind === 'spire' ? 10 : 5, 4), gold);
      cone.rotation.y = Math.PI / 4; cone.position.y = y + (p.kind === 'spire' ? 5 : 2.5);
      cone.userData.pid = p.id; pickables.push(cone); g.add(cone);
      y += p.kind === 'spire' ? 10 : 5;
    } else if (p.kind === 'tower') {
      const ant = block(box, gold); ant.scale.set(.4, 7, .4); ant.position.y = y; g.add(ant); y += 7;
    } else if (p.kind === 'slab') {
      const top = block(box, gold); top.scale.set(4, 2.2, 3); top.position.y = y; g.add(top); y += 2.2;
    } else if (p.kind === 'site') {
      const mast = block(box, gold); mast.scale.set(.4, H + 12, .4); mast.position.set(2.6, 0, 2.6); g.add(mast);
      const jib = block(box, gold); jib.scale.set(14, .4, .4); jib.position.set(-1, H + 11, 2.6); g.add(jib);
      y = H + 12;
    }
    const [bw, bd] = tiers[0];
    { const hc = [p.bx - bw / 2, p.bx + bw / 2, p.bz - bd / 2, p.bz + bd / 2, y]; hc.hero = true; colliders.push(hc); }
    if (p.vercel.length > 1) {
      const az = annexZ(p) - p.bz;
      const am = buildMat(p.col, true, new THREE.Vector3(p.bx, 0, annexZ(p)), sketch);
      am.uniforms.uColor.value.lerp(new THREE.Color('#2c4675'), 0.35);
      const a = block(box, am); a.scale.set(6.8, H * 0.36, 3.4); a.position.z = az;
      const ao = new THREE.Mesh(box, out); ao.scale.copy(a.scale); ao.position.z = az;
      a.userData.pid = p.id; pickables.push(a); g.add(a, ao);
      colliders.push([p.bx - 3.4, p.bx + 3.4, p.bz + az - 1.7, p.bz + az + 1.7, H * 0.36]);
      heroAnnex.push(am);
    }
    scene.add(g);
    const doors = [];
    for (const sd of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(p.bx + sd * (bw / 2 + 0.035), 0, p.bz - 0.55);
      const leaf = new THREE.Mesh(box, paint('#5a2a1a', { dab: 9 }));
      leaf.scale.set(0.06, 1.5, 1.1); leaf.position.z = 0.55;
      leaf.add(new THREE.Mesh(box, inkFor(0.012)));
      const knob = new THREE.Mesh(box, paint('#f2c230', { glow: 0.4 }));
      knob.scale.set(0.08, 0.06, 0.06); knob.position.set(sd * 0.04, 0.74, 0.95);
      pivot.add(leaf, knob); scene.add(pivot);
      doorGlowPos.push(p.bx + sd * (bw / 2 + 0.5), 0.8, p.bz);
      glowPos.push(p.bx + sd * (bw / 2 + 0.14), 1.8, p.bz); glowSize.push(1.5); glowCol.push(1, .82, .4);
      doors.push({ side: sd, pivot, open: 0, target: 0, x: p.bx + sd * (bw / 2 + 0.75), z: p.bz, wall: p.bx + sd * bw / 2 });
    }
    glowPos.push(p.bx, y + 3, p.bz); glowSize.push(p.kind === 'site' ? 9 : 13);
    const gc = new THREE.Color(p.col).lerp(new THREE.Color('#ffd65a'), 0.6); glowCol.push(gc.r, gc.g, gc.b);
    heroes.push({ p, group: g, mat, sketch, top: y, hover: 0, bw, bd, tier1: H * tiers[0][2], doors, annex: p.vercel.length > 1 ? heroAnnex[heroAnnex.length - 1] : null });
  }

  // street lamps on the sidewalks, both sides of every avenue
  const lampAt = [];
  for (let k = -3; k <= 3; k++) for (const sd of [-1, 1]) for (let m = -12; m <= 9; m++) {
    const x = k * 13 + sd * 1.85, z = m * 8 + 3;
    if (Math.abs(x) > 41 || inPark(x, z) || z > 76 || z < -92) continue;
    if (colliders.some((c) => x > c[0] - 0.3 && x < c[1] + 0.3 && z > c[2] - 0.3 && z < c[3] + 0.3)) continue;
    lampAt.push([x, z, sd]);
  }
  for (let i = -3; i <= 3; i++) lampAt.push([i * 5.5, 90 - Math.abs(i) * 0.8, 0]);
  const postG = new THREE.CylinderGeometry(0.045, 0.07, 2.3, 6); postG.translate(0, 1.15, 0);
  const headG = new THREE.CylinderGeometry(0.16, 0.09, 0.26, 6); headG.translate(0, 2.3, 0);
  const posts = new THREE.InstancedMesh(postG, paint('#1f3b36', { dab: 10 }), lampAt.length);
  const postsInk = new THREE.InstancedMesh(postG, inkFor(0.02), lampAt.length);
  const heads = new THREE.InstancedMesh(headG, paint('#ffd36a', { glow: 0.9 }), lampAt.length);
  lampAt.forEach(([x, z], i) => {
    mtx.makeTranslation(x, 0, z); posts.setMatrixAt(i, mtx); postsInk.setMatrixAt(i, mtx); heads.setMatrixAt(i, mtx);
    glowPos.push(x, 2.3, z); glowSize.push(2.4); glowCol.push(.98, .80, .32);
    colliders.push([x - 0.09, x + 0.09, z - 0.09, z + 0.09, 2.5]);
  });
  scene.add(posts, postsInk, heads);

  // wooden water towers on some rooftops
  const tankAt = [];
  fill.forEach((b) => { if (Math.abs(b[0]) < 44 && b[3] > 7 && b[3] < 40 && R() < 0.32) tankAt.push([b[0] + (R() - 0.5) * (b[2] - 1.4), b[3], b[1] + (R() - 0.5) * (b[4] - 1.4), 0.38 + R() * 0.2]); });
  const tankG = new THREE.CylinderGeometry(1, 1, 1.1, 10); tankG.translate(0, 0.55 + 0.75, 0);
  const roofG = new THREE.ConeGeometry(1.08, 0.5, 10); roofG.translate(0, 1.85 + 0.25, 0);
  const legG = new THREE.BoxGeometry(0.08, 0.75, 0.08); legG.translate(0, 0.375, 0);
  const tanks = new THREE.InstancedMesh(tankG, paint('#8a5a34', { dab: 5 }), tankAt.length);
  const tanksInk = new THREE.InstancedMesh(tankG, inkFor(0.05), tankAt.length);
  const roofs = new THREE.InstancedMesh(roofG, paint('#5b3b26', { dab: 5 }), tankAt.length);
  const legs = new THREE.InstancedMesh(legG, paint('#2a2530'), tankAt.length * 4);
  const q0 = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  tankAt.forEach(([x, y, z, r], i) => {
    mtx.compose(new THREE.Vector3(x, y, z), q0, new THREE.Vector3(r, 1, r));
    tanks.setMatrixAt(i, mtx); tanksInk.setMatrixAt(i, mtx); roofs.setMatrixAt(i, mtx);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b], j) => { mtx.compose(new THREE.Vector3(x + a * r * 0.7, y, z + b * r * 0.7), q0, one); legs.setMatrixAt(i * 4 + j, mtx); });
  });
  scene.add(tanks, tanksInk, roofs, legs); cast(tanks, roofs);

  // traffic: cabs and cars driving the avenues, stopping for you
  const lanes = [];
  for (let k = -3; k <= 3; k++) for (const dir of [1, -1]) {
    const z0 = -90, z1 = k === 0 ? PARK.z0 - 3 : 74; // the middle avenue ends at the park; from there to the plaza it is for walking
    lanes.push({ x: k * 13 + dir * 0.8, dir, z0, z1, L: z1 - z0, v: 4 + R() * 2.2, cars: [] });
  }
  const perLane = low ? 1 : 3;
  const cars = [];
  const carCols = ['#e8b52c', '#e8b52c', '#e8b52c', '#b33a2c', '#2d5a8c', '#2f6e5a', '#d8d2c0', '#4a3f63'];
  lanes.forEach((ln) => { for (let i = 0; i < perLane; i++) { const c = { lane: ln, s: (i + R() * 0.5) * ln.L / perLane, v: ln.v, col: carCols[Math.floor(R() * carCols.length)] }; ln.cars.push(c); cars.push(c); } });
  const bodyM = new THREE.InstancedMesh(box, paint('#ffffff', { dab: 7 }), cars.length);
  const bodyInk = new THREE.InstancedMesh(box, inkFor(0.03), cars.length);
  const cabM = new THREE.InstancedMesh(box, paint('#2e4a78', { dab: 7 }), cars.length);
  const wheelG = new THREE.CylinderGeometry(0.17, 0.17, 0.14, 10); wheelG.rotateZ(Math.PI / 2);
  const wheelM = new THREE.InstancedMesh(wheelG, paint('#15131c'), cars.length * 4);
  cars.forEach((cc, i) => { bodyM.setColorAt(i, c.set(cc.col)); cabM.setColorAt(i, c.set(cc.col === '#e8b52c' ? '#3a4f7a' : '#33476e')); });
  [bodyM, bodyInk, cabM, wheelM].forEach((m) => { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; });
  scene.add(bodyM, bodyInk, cabM, wheelM);
  const carLight = new THREE.BufferGeometry();
  const clPos = new Float32Array(cars.length * 6), clSize = new Float32Array(cars.length * 2), clCol = new Float32Array(cars.length * 6);
  cars.forEach((_, i) => { clCol.set([1, .93, .7, .95, .2, .15], i * 6); });
  carLight.setAttribute('position', new THREE.BufferAttribute(clPos, 3).setUsage(THREE.DynamicDrawUsage));
  carLight.setAttribute('aSize', new THREE.BufferAttribute(clSize, 1).setUsage(THREE.DynamicDrawUsage));
  carLight.setAttribute('aCol', new THREE.BufferAttribute(clCol, 3));
  const carShadow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.3, 2.9).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { uA: { value: 0.55 } }, vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: SHADOW_FS, transparent: true, depthWrite: false,
  }), cars.length);
  carShadow.frustumCulled = false; carShadow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(carShadow);
  const tv = new THREE.Vector3(), ts = new THREE.Vector3();
  function updateCars(dt, player) {
    for (const ln of lanes) {
      const n = ln.cars.length;
      ln.cars.sort((a, b) => a.s - b.s);
      ln.cars.forEach((cc, i) => {
        const ahead = ln.cars[(i + 1) % n];
        let gap = n > 1 ? ahead.s - cc.s : 999; if (gap <= 0) gap += ln.L;
        let target = Math.min(ln.v, Math.max(0, (gap - 3.4) * 2.2));
        if (player) {
          const z = ln.dir > 0 ? ln.z0 + cc.s : ln.z1 - cc.s;
          const d = (player.z - z) * ln.dir;
          if (Math.abs(player.x - ln.x) < 1.05 && d > 0 && d < 5.5) target = Math.min(target, Math.max(0, (d - 2.1) * 1.6));
        }
        cc.v += (target - cc.v) * Math.min(1, dt * 3);
        cc.s = (cc.s + cc.v * dt) % ln.L;
      });
    }
    cars.forEach((cc, i) => {
      const ln = cc.lane, z = ln.dir > 0 ? ln.z0 + cc.s : ln.z1 - cc.s, x = ln.x, d = ln.dir;
      const f = Math.min(1, Math.min(cc.s, ln.L - cc.s) / 2.5);
      mtx.compose(tv.set(x, 0.16, z), q0, ts.set(1.0 * f, 0.42 * f, 2.5 * f)); bodyM.setMatrixAt(i, mtx); bodyInk.setMatrixAt(i, mtx);
      mtx.compose(tv.set(x, 0.16 + 0.42 * f, z - d * 0.15), q0, ts.set(0.86 * f, 0.32 * f, 1.35 * f)); cabM.setMatrixAt(i, mtx);
      mtx.compose(tv.set(x, 0.02, z), q0, ts.set(f, 1, f)); carShadow.setMatrixAt(i, mtx);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b], j) => { mtx.compose(tv.set(x + a * 0.47, 0.17, z + b * 0.8), q0, ts.set(f, f, f)); wheelM.setMatrixAt(i * 4 + j, mtx); });
      clPos.set([x, 0.4, z + d * 1.28, x, 0.42, z - d * 1.28], i * 6);
      clSize[i * 2] = 2.2 * f; clSize[i * 2 + 1] = 0.9 * f;
    });
    [bodyM, bodyInk, cabM, wheelM, carShadow].forEach((m) => { m.instanceMatrix.needsUpdate = true; });
    carLight.attributes.position.needsUpdate = true; carLight.attributes.aSize.needsUpdate = true;
  }

  // steam from manholes
  const vents = [[6.5, 16], [-19.5, -8], [19.5, 40], [-6.5, 48], [32.5, -56], [-32.5, 72], [6.5, -24], [-32.5, 8]];
  const stPos = [], stPh = [];
  vents.forEach(([x, z]) => { for (let i = 0; i < (low ? 6 : 11); i++) { stPos.push(x + (R() - 0.5) * 0.3, 0.1, z + (R() - 0.5) * 0.3); stPh.push(R()); } });
  const stG = new THREE.BufferGeometry();
  stG.setAttribute('position', new THREE.Float32BufferAttribute(stPos, 3));
  stG.setAttribute('aPhase', new THREE.Float32BufferAttribute(stPh, 1));
  const stMat = new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uBare: U.uBare, uScale: { value: 400 } }, vertexShader: STEAM_VS, fragmentShader: STEAM_FS, transparent: true, depthWrite: false });
  const steam = new THREE.Points(stG, stMat); steam.frustumCulled = false; scene.add(steam);

  // golden motes drifting around you
  const moN = low ? 60 : 170, moPos = [], moPh = [];
  for (let i = 0; i < moN; i++) { moPos.push((R() - 0.5) * 36, 0.4 + R() * 11, (R() - 0.5) * 36); moPh.push(R()); }
  const moG = new THREE.BufferGeometry();
  moG.setAttribute('position', new THREE.Float32BufferAttribute(moPos, 3));
  moG.setAttribute('aPhase', new THREE.Float32BufferAttribute(moPh, 1));
  const moMat = new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uBare: U.uBare, uCenter: { value: new THREE.Vector3() }, uScale: { value: 400 } }, vertexShader: MOTE_VS, fragmentShader: MOTE_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const motes = new THREE.Points(moG, moMat); motes.frustumCulled = false; scene.add(motes);

  // light spilling from open doors
  const dgG = new THREE.BufferGeometry();
  const dgSize = new Float32Array(doorGlowPos.length / 3);
  dgG.setAttribute('position', new THREE.Float32BufferAttribute(doorGlowPos, 3));
  dgG.setAttribute('aSize', new THREE.BufferAttribute(dgSize, 1).setUsage(THREE.DynamicDrawUsage));
  dgG.setAttribute('aCol', new THREE.Float32BufferAttribute(new Array(doorGlowPos.length).fill(0).map((_, i) => [1, .78, .36][i % 3]), 3));

  const gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.Float32BufferAttribute(glowPos, 3));
  gg.setAttribute('aSize', new THREE.Float32BufferAttribute(glowSize, 1));
  gg.setAttribute('aCol', new THREE.Float32BufferAttribute(glowCol, 3));
  const glowMat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uNight: U.uNight, uBare: U.uBare, uScale: { value: 400 }, uMax: { value: 400 } },
    vertexShader: GLOW_VS, fragmentShader: GLOW_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const glows = new THREE.Points(gg, glowMat); glows.frustumCulled = false;
  const carGlows = new THREE.Points(carLight, glowMat); carGlows.frustumCulled = false;
  const doorGlows = new THREE.Points(dgG, glowMat); doorGlows.frustumCulled = false;
  scene.add(glows, carGlows, doorGlows);

  // cypress trees in the park
  const cyp = new THREE.CylinderGeometry(1, 1, 9, 10, 16, false); cyp.translate(0, 4.5, 0);
  const pa = cyp.attributes.position;
  for (let i = 0; i < pa.count; i++) {
    const t = pa.getY(i) / 9;
    const prof = 1.25 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.05)), 0.7) * (1 - 0.72 * t);
    pa.setX(i, pa.getX(i) * prof); pa.setZ(i, pa.getZ(i) * prof);
  }
  cyp.computeVertexNormals();
  const treeN = low ? 14 : 26;
  const trees = new THREE.InstancedMesh(cyp, new THREE.ShaderMaterial({
    uniforms: { ...U }, vertexShader: TREE_VS, fragmentShader: TREE_FS, defines: oct,
  }), treeN);
  for (let i = 0; i < treeN; i++) {
    const s = 0.7 + R() * 0.8;
    let tx = -10 + R() * 20; const tz = PARK.z0 + 2 + R() * (PARK.z1 - PARK.z0 - 4); if (inGarden(tx, tz)) tx = Math.sign(tx) * (9.7 + Math.abs(tx) * 0.12); else if (Math.abs(tx) < 4.5) tx = Math.sign(tx) * (4.5 + Math.abs(tx)); // a clear walk up to the water
    mtx.compose(new THREE.Vector3(tx, 0, tz), new THREE.Quaternion(), new THREE.Vector3(s, s * (0.9 + R() * 0.6), s));
    trees.setMatrixAt(i, mtx);
  }
  scene.add(trees); cast(trees);
  const leaf = (core) => new THREE.ShaderMaterial({ uniforms: { ...U, uCore: { value: core } }, vertexShader: LEAF_VS, fragmentShader: LEAF_FS, defines: oct, side: core ? THREE.FrontSide : THREE.DoubleSide });

  // the things I love: shops along the avenue up from the plaza, landmarks on the plaza
  const spots = [];
  const spin = { discs: [], clocks: [], cars: [], flames: [] };
  const add = (geo, color, x, y, z, sx = 1, sy = 1, sz = 1, opts) => {
    const m = new THREE.Mesh(geo, typeof color === 'string' ? paint(color, opts || { dab: 9 }) : color);
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); scene.add(m); cast(m); return m;
  };
  const inked = (m, t = 0.012) => { m.add(new THREE.Mesh(m.geometry, inkFor(t))); return m; };
  const placeGlow = [], placeGlowS = [], placeGlowC = [];
  const pglow = (x, y, z, s, col) => { placeGlow.push(x, y, z); placeGlowS.push(s); placeGlowC.push(...col); };
  for (const pl of places) {
    if (pl.cx !== undefined) {
      const sx = Math.sign(pl.cx), fx = pl.cx - sx * 3.6, n = -sx, cx = pl.cx, cz = pl.cz, h = pl.h;
      const g = new THREE.Group(); g.position.set(cx, 0, cz);
      const bm = buildMat(new THREE.Color(pl.col).lerp(new THREE.Color('#2c4675'), 0.35).getStyle(), true);
      const m = block(box, bm); m.scale.set(7.2, h, 3.4); cast(m);
      const o = new THREE.Mesh(box, lineMat(0.16)); o.scale.copy(m.scale);
      g.add(m, o); scene.add(g);
      colliders.push([cx - 3.6, cx + 3.6, cz - 1.7, cz + 1.7, h]);
      // a striped awning over the shop front, and a painted cornice
      const aw = inked(add(box, pl.col, fx + n * 0.42, 2.05, cz, 0.84, 0.07, 2.9, { dab: 12 }));
      aw.rotation.z = n * 0.18;
      inked(add(box, '#f2c230', fx + n * 0.06, h - 0.35, cz, 0.12, 0.22, 3.5, { dab: 10 }));
      pglow(fx + n * 0.9, 1.95, cz - 1, 1.4, [1, .8, .4]); pglow(fx + n * 0.9, 1.95, cz + 1, 1.4, [1, .8, .4]);
      const sp = { pl, x: fx + n * 1.05, z: cz, face: n, fx, cx, cz, h, n };
      if (pl.kind === 'cinema') {
        inked(add(box, '#2a1830', fx + n * 0.55, 3.0, cz, 1.1, 0.75, 3.7, { dab: 10 }));
        for (let k = -8; k <= 8; k++) pglow(fx + n * 1.12, 3.0, cz + k * 0.22, 0.45, [1, .86, .5]);
        for (let k = -8; k <= 8; k++) pglow(fx + n * 1.12, 3.78, cz + k * 0.22, 0.45, [1, .86, .5]);
      } else if (pl.kind === 'records') {
        const dg = new THREE.CylinderGeometry(1.15, 1.15, 0.06, 40); dg.rotateZ(Math.PI / 2);
        const disc = add(dg, '#121018', fx + n * 0.08, h - 1.7, cz, 1, 1, 1, { dab: 22 });
        const lab = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.07, 24).rotateZ(Math.PI / 2), paint(pl.col, { glow: 0.35, dab: 6 }));
        disc.add(lab);
        const groove = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.012, 4, 40).rotateY(Math.PI / 2), paint('#3a3550', { dab: 4 }));
        disc.add(groove);
        spin.discs.push(disc);
      } else if (pl.kind === 'library') {
        const books = [['#b33a2c', 2.8, 0.5, 1.9, 0.1], ['#2f6e5a', 2.5, 0.45, 1.7, -0.15], ['#e8b52c', 2.2, 0.42, 1.5, 0.22]];
        let by = h;
        books.forEach(([c, w, t, d, r]) => { const b = inked(add(box, c, cx + n * 0.6, by, cz, w, t, d, { dab: 8 })); b.rotation.y = r; by += t; });
        inked(add(box, '#f1e6c8', cx + n * 0.6, h + 0.06, cz, 2.6, 0.32, 1.6, { dab: 20 })).rotation.y = 0.1;
      } else if (pl.kind === 'agency') {
        for (const xs of [-2.2, 2.2]) inked(add(box, '#22262e', cx + xs, h, cz + 1.2, 0.1, 1.2, 0.1));
      } else if (pl.kind === 'showroom') {
        const cg = new THREE.CylinderGeometry(0.75, 0.75, 0.08, 36); cg.rotateZ(Math.PI / 2);
        const clock = add(cg, '#f4ead0', fx + n * 0.06, h - 1.5, cz, 1, 1, 1, { dab: 5, glow: 0.25 });
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.06, 6, 36).rotateY(Math.PI / 2), paint('#e0a93a', { dab: 6 })); clock.add(rim);
        const hand = (len, w) => { const gg = new THREE.BoxGeometry(0.03, len, w); gg.translate(0, len / 2, 0); const pv = new THREE.Group(); pv.position.x = n * 0.06; pv.add(new THREE.Mesh(gg, paint('#141626', { dab: 4 }))); clock.add(pv); return pv; };
        spin.clocks.push({ hr: hand(0.42, 0.06), mn: hand(0.62, 0.04), sc: hand(0.66, 0.015), n });
        // a car on a turntable on the roof
        const car = new THREE.Group(); car.position.set(cx, h, cz);
        car.add(inked(new THREE.Mesh(box, paint('#c0392b', { dab: 8 }))));
        car.children[0].scale.set(1.3, 0.45, 2.8); car.children[0].position.y = 0.2;
        const cab = new THREE.Mesh(box, paint('#2b2a3a', { dab: 8 })); cab.scale.set(1.1, 0.36, 1.3); cab.position.set(0, 0.65, -0.15); car.add(cab);
        const wg = new THREE.CylinderGeometry(0.22, 0.22, 0.16, 12).rotateZ(Math.PI / 2);
        for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const w = new THREE.Mesh(wg, paint('#15131c')); w.position.set(a * 0.62, 0.2, b * 0.95); car.add(w); }
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.12, 32), paint('#3a3f55', { dab: 10 })); car.add(plate);
        scene.add(car); spin.cars.push(car);
        pglow(cx, h + 1.4, cz, 4, [1, .75, .45]);
      }
      spots.push(sp);
    } else {
      const x = pl.x, z = pl.z;
      const sp = { pl, x, z: z - 1.6, face: -1, gx: x, gz: z };
      if (pl.kind === 'gate') {
        const st = '#c9875a', dk = '#a86a44';
        sp.z = z - 2.4;
        for (const xs of [-1, 1]) { inked(add(box, st, x + xs * 3.1, 0, z, 1.8, 6.4, 2.2)); colliders.push([x + xs * 3.1 - 0.9, x + xs * 3.1 + 0.9, z - 1.1, z + 1.1, 6.4]); }
        const arc = new THREE.TorusGeometry(2.2, 0.32, 8, 18, Math.PI);
        inked(add(arc, dk, x, 4.6, z, 1, 1, 6.6));
        inked(add(box, st, x, 6.4, z, 8, 1.4, 2.3));
        inked(add(box, dk, x, 7.8, z, 6.4, 0.9, 1.9));
        inked(add(box, st, x, 8.7, z, 4.4, 0.7, 1.5));
        inked(add(new THREE.CylinderGeometry(0.9, 1.15, 0.6, 16), dk, x, 9.4 + 0.3, z));
        pglow(x, 10.6, z, 2.6, [1, .7, .3]); spin.flames.push(placeGlow.length / 3 - 1);
        pglow(x - 3.1, 0.6, z - 1.6, 1.8, [1, .8, .4]); pglow(x + 3.1, 0.6, z - 1.6, 1.8, [1, .8, .4]);
      } else if (pl.kind === 'jet') {
        inked(add(box, '#6b6f80', x, 0, z, 1.3, 2.4, 1.3));
        colliders.push([x - 0.65, x + 0.65, z - 0.65, z + 0.65, 2.4]);
        inked(add(new THREE.CylinderGeometry(0.1, 0.12, 1.2, 8), '#3a3f4c', x, 2.9, z));
        const jet = new THREE.Group(); jet.position.set(x, 3.6, z); jet.rotation.set(-0.32, 2.6, 0.18); scene.add(jet);
        const jc = '#7b8aa0';
        const fus = new THREE.CylinderGeometry(0.26, 0.34, 4.4, 12); fus.rotateX(Math.PI / 2);
        jet.add(inked(new THREE.Mesh(fus, paint(jc, { dab: 10 }))));
        const nose = new THREE.ConeGeometry(0.26, 1.4, 12); nose.rotateX(Math.PI / 2); nose.translate(0, 0, 2.9);
        jet.add(inked(new THREE.Mesh(nose, paint('#5d6a80', { dab: 10 }))));
        const wing = new THREE.Shape(); wing.moveTo(0, 1.3); wing.lineTo(-2.1, -1.4); wing.lineTo(2.1, -1.4); wing.closePath();
        const wg = new THREE.ExtrudeGeometry(wing, { depth: 0.07, bevelEnabled: false }); wg.rotateX(-Math.PI / 2); wg.translate(0, -0.05, -0.5);
        jet.add(inked(new THREE.Mesh(wg, paint(jc, { dab: 10 }))));
        const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(-1.3, 0); fin.lineTo(-1.5, 1.2); fin.lineTo(-0.9, 1.2); fin.closePath();
        const fg = new THREE.ExtrudeGeometry(fin, { depth: 0.06, bevelEnabled: false }); fg.rotateY(-Math.PI / 2); fg.translate(0.03, 0.2, -0.7);
        jet.add(inked(new THREE.Mesh(fg, paint(jc, { dab: 10 }))));
        [['#ff9933', 0.95], ['#f4f1e8', 1.05], ['#138808', 1.15]].forEach(([c, y]) => { const s = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.32), paint(c)); s.position.set(0, y, -2.15); jet.add(s); });
        const can = new THREE.SphereGeometry(0.24, 12, 8); can.scale(1, 0.75, 2.4);
        const cm = new THREE.Mesh(can, paint('#1d3050', { glow: 0.4, dab: 4 })); cm.position.set(0, 0.24, 1.2); jet.add(cm);
        sp.jet = jet;
        pglow(x, 0.5, z - 0.9, 2, [1, .8, .4]);
      } else if (pl.kind === 'photo') {
        sp.z = z - 1.3;
        const legG = new THREE.CylinderGeometry(0.02, 0.025, 1.4, 5); legG.translate(0, 0.7, 0);
        for (let k = 0; k < 3; k++) { const a = k / 3 * 6.283; const l = add(legG, '#1c1a22', x + Math.cos(a) * 0.22, 0, z + Math.sin(a) * 0.22); l.rotation.set(Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18); }
        inked(add(box, '#1c1a22', x, 1.35, z, 0.36, 0.24, 0.2));
        const lens = new THREE.CylinderGeometry(0.08, 0.09, 0.22, 12); lens.rotateX(Math.PI / 2);
        add(lens, '#2c2a36', x, 1.47, z + 0.2);
        colliders.push([x - 0.3, x + 0.3, z - 0.3, z + 0.3, 1.5]);
        // a big empty gold frame that frames the view south over the water
        const fz = z + 2.2, fy = 1.9;
        for (const [px, py, w, hh] of [[0, 1.0, 2.9, 0.16], [0, -1.0, 2.9, 0.16], [-1.4, 0, 0.16, 2.1], [1.4, 0, 0.16, 2.1]]) inked(add(box, '#e0a93a', x + px, fy + py - hh / 2, fz, w, hh, 0.12, { dab: 8 }));
        for (const xs of [-1.4, 1.4]) add(box, '#2a2530', x + xs, 0, fz, 0.08, 0.9, 0.08);
        colliders.push([x - 1.5, x - 1.3, fz - 0.1, fz + 0.1, 3], [x + 1.3, x + 1.5, fz - 0.1, fz + 0.1, 3]);
        pglow(x, 1.47, z + 0.33, 0.5, [.6, .8, 1]);
      } else if (pl.kind === 'bridge') {
        // a railing along the promenade, then the sea link running out over the water
        for (let xx = x - 7; xx <= x + 7; xx += 1.4) add(box, '#d9cfb4', xx, 0, 90.4, 0.07, 0.95, 0.07);
        inked(add(box, '#d9cfb4', x, 0.88, 90.4, 14.2, 0.08, 0.1));
        colliders.push([x - 7.1, x + 7.1, 90.3, 90.5, 1]);
        for (let xx = x - 6; xx <= x + 6; xx += 4) pglow(xx, 2.6, 90.3, 2.2, [1, .85, .5]);
        const bx = x, z0 = 92, z1 = 320;
        inked(add(box, '#3c3a44', bx, 1.1, (z0 + z1) / 2, 3.4, 0.35, z1 - z0, { dab: 14 }), 0.02);
        for (let zz = z0 + 10; zz < z1; zz += 18) add(new THREE.CylinderGeometry(0.35, 0.45, 1.1, 8).translate(0, 0.55, 0), '#5d5868', bx, 0, zz);
        for (let zz = z0 + 4; zz < z1; zz += 9) { pglow(bx - 1.8, 1.9, zz, 1.6, [1, .82, .45]); pglow(bx + 1.8, 1.9, zz, 1.6, [1, .82, .45]); }
        const cg = new THREE.CylinderGeometry(0.035, 0.035, 1, 4); cg.translate(0, 0.5, 0);
        const cableM = paint('#efe6cc', { glow: 0.35, dab: 4 });
        const cables = [];
        for (const pz of [135, 215]) {
          for (const xs of [-1, 1]) {
            const leg = inked(add(box, '#d8cfb8', bx + xs * 1.3, 0, pz, 0.55, 15, 0.7, { dab: 10 }));
            leg.rotation.z = -xs * 0.088;
          }
          inked(add(box, '#d8cfb8', bx, 14.4, pz, 0.6, 11, 0.7, { dab: 10 }));
          pglow(bx, 26, pz, 3, [1, .5, .35]);
          for (let k = 0; k < 9; k++) for (const sd of [-1, 1]) cables.push([bx, 17 + k * 1.05, pz, bx, 1.3, pz + sd * (5 + k * 3.6)]);
        }
        const cm = new THREE.InstancedMesh(cg, cableM, cables.length);
        const up = new THREE.Vector3(0, 1, 0), dv = new THREE.Vector3(), qq = new THREE.Quaternion();
        cables.forEach(([ax, ay, az, bx2, by, bz], i) => {
          dv.set(bx2 - ax, by - ay, bz - az); const L = dv.length(); qq.setFromUnitVectors(up, dv.normalize());
          mtx.compose(new THREE.Vector3(ax, ay, az), qq, new THREE.Vector3(1, L, 1)); cm.setMatrixAt(i, mtx);
        });
        scene.add(cm);
      }
      spots.push(sp);
    }
  }
  // planters, benches, flags and the rest, kept clear of doors, lamps and shop fronts
  const streets = addDetails({ THREE, scene, paint, inkFor, R: rng(23), fill, heroes, places, colliders, inPark, low, cast, leaf,
    clear: (x, z) => !PROJECTS.some((q) => Math.abs(z - q.bz) < 4 && Math.abs(x - q.bx) < 9) && !spots.some((q) => Math.hypot(x - q.x, z - q.z) < 3.4 || (q.cz !== undefined && Math.abs(z - q.cz) < 2.6 && Math.abs(x - q.x) < 3))
      && !colliders.some((c) => x > c[0] - 0.75 && x < c[1] + 0.75 && z > c[2] - 0.9 && z < c[3] + 0.9 && c[4] < 3) });
  addFalls({ THREE, scene, paint, inkFor, R: rng(41), U, sky: skyCols, glsl: NOISE + FOG + SUN, rise: RISE, defines: oct, low, cast, leaf, colliders, glow: glowMat, ...streets });

  const pgG = new THREE.BufferGeometry();
  pgG.setAttribute('position', new THREE.Float32BufferAttribute(placeGlow, 3));
  const pgSize = new Float32Array(placeGlowS);
  pgG.setAttribute('aSize', new THREE.BufferAttribute(pgSize, 1).setUsage(THREE.DynamicDrawUsage));
  pgG.setAttribute('aCol', new THREE.Float32BufferAttribute(placeGlowC, 3));
  const placeGlows = new THREE.Points(pgG, glowMat); placeGlows.frustumCulled = false; scene.add(placeGlows);

  // building names, the way New York puts them up: a bronze plaque over each door,
  // a lit blade sign at the corner that reads down the avenue, and a big name on
  // the setback roof. The page draws the lettering on canvases; this paints them in.
  const SIGN_VS = `${RISE} varying vec2 vUv; varying vec3 vWP; void main(){vUv=uv;vec4 wp=modelMatrix*vec4(position,1.);vWP=wp.xyz;wp.y*=rise(modelMatrix[3].xz);gl_Position=projectionMatrix*viewMatrix*wp;}`;
  const SIGN_FS = `uniform sampler2D tMap; uniform float uLit; uniform float uTime; uniform float uSeed; varying vec2 vUv; varying vec3 vWP;
    ${NOISE}${FOG}
    void main(){
      vec4 t=texture2D(tMap,vUv); if(t.a<.06) discard;
      float dab=dabs(vUv*vec2(46.,16.)+uSeed*11.);
      float lum=dot(t.rgb,vec3(.299,.587,.114));
      vec3 c=t.rgb*(.86+.22*dab*(1.-smoothstep(.45,.8,lum)));
      float fl=1.-uLit*.06*step(.97,fract(sin(floor(uTime*7.+uSeed*40.))*43758.5));
      c*=mix(1.,1.35*fl,uLit*uNight*smoothstep(.35,.8,lum));
      gl_FragColor=vec4(fogIt(c,vWP),t.a);
    }`;
  const signGlows = [];
  function signMesh(canvas, w, h, lit, seed) {
    const tex = new THREE.CanvasTexture(canvas);
    if (!renderer.capabilities.isWebGL2) { tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; }
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
      uniforms: { tMap: { value: tex }, uLit: { value: lit }, uSeed: { value: seed }, uTime: U.uTime, ...F },
      vertexShader: SIGN_VS, fragmentShader: SIGN_FS, transparent: true, defines: { ...oct, DERIV: 1 }, extensions: { derivatives: true },
    }));
    return m;
  }
  function signGlow(pts, size, col) {
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
    gg.setAttribute('aSize', new THREE.Float32BufferAttribute(pts.map(() => size), 1));
    gg.setAttribute('aCol', new THREE.Float32BufferAttribute(pts.flatMap(() => col), 3));
    const g = new THREE.Points(gg, glowMat); g.frustumCulled = false; scene.add(g); signGlows.push(g);
  }
  // make(text, kind, colour) returns a canvas; kind is 'plaque', 'blade' or 'roof'
  function addSigns(make) {
    heroes.forEach((h, i) => {
      const p = h.p, name = p.name;
      // plaque over each door
      const pc = make(name, 'plaque', p.col);
      if (pc) for (const d of h.doors) {
        const m = signMesh(pc, 3.1, 3.1 * pc.height / pc.width, 0.35, i + d.side);
        m.position.set(d.wall + d.side * 0.05, 2.12, p.bz); m.rotation.y = d.side * Math.PI / 2;
        scene.add(m);
      }
      // blade sign at the corner, sticking out over the sidewalk, readable from both ways down the avenue
      const bc = make(name, 'blade', p.col);
      if (bc) {
        const bwid = 0.95, bh = bwid * bc.height / bc.width;
        for (const d of h.doors) {
          const x = d.wall + d.side * (bwid / 2 + 0.08), z = p.bz + h.bd / 2 - 0.45, y = 3.1 + bh / 2;
          for (const face of [0, Math.PI]) {
            const m = signMesh(bc, bwid, bh, 1, i * 3 + face);
            m.position.set(x, y, z + (face ? -0.02 : 0.02)); m.rotation.y = face;
            scene.add(m);
          }
          const arm = new THREE.Mesh(box, paint('#1f2a2a')); arm.scale.set(bwid + 0.2, 0.06, 0.06); arm.position.set(x, 3.1 + bh + 0.05, z); arm.add(new THREE.Mesh(box, inkFor(0.01))); scene.add(arm);
          signGlow([[x, y + bh * 0.3, z + 0.3], [x, y - bh * 0.2, z + 0.3], [x, y + bh * 0.3, z - 0.3], [x, y - bh * 0.2, z - 0.3]], 1.6, [1, 0.8, 0.4]);
        }
      }
      // big name on the setback roof, on a steel frame, facing both ways along the avenues
      const rc = p.kind === 'site' ? null : make(name, 'roof', p.col);
      if (rc) {
        const rw = Math.min(h.bw * 0.95, 7), rh = rw * rc.height / rc.width;
        const y = h.tier1 + 0.35 + rh / 2;
        for (const face of [0, Math.PI]) {
          const m = signMesh(rc, rw, rh, 1, i * 7 + face);
          m.position.set(p.bx, y, p.bz + (face ? -1 : 1) * (h.bd / 2 - 0.6)); m.rotation.y = face;
          scene.add(m);
        }
        for (const zs of [-1, 1]) for (const xs of [-1, 0, 1]) {
          const leg = new THREE.Mesh(box, paint('#22262e')); leg.scale.set(0.08, rh + 0.35, 0.08);
          leg.position.set(p.bx + xs * rw * 0.45, h.tier1, p.bz + zs * (h.bd / 2 - 0.68)); scene.add(leg);
        }
        signGlow([-1, 0, 1].flatMap((xs) => [[p.bx + xs * rw * 0.33, y, p.bz + h.bd / 2], [p.bx + xs * rw * 0.33, y, p.bz - h.bd / 2]]), 5, [1, 0.78, 0.4]);
      }
    });
  }

  // the places' own signs, hand-painted in the desi style; make(place, part) returns a canvas
  function addPlaceArt(make) {
    spots.forEach((sp, i) => {
      const pl = sp.pl;
      const put = (part, w, x, y, z, ry, lit = 0.6) => {
        let c = null; try { c = make(pl, part); } catch (e) { return null; } if (!c) return null;
        const m = signMesh(c, w, w * c.height / c.width, lit, 40 + i * 5 + y);
        m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m;
      };
      if (pl.cx !== undefined) {
        const ry = sp.n * Math.PI / 2, fx = sp.fx, n = sp.n;
        put('board', 3.4, fx + n * 0.07, 2.75, sp.cz, ry, 0.8);
        // a second board on the side that faces you as you walk up from the plaza
        put('board', 4.2, sp.cx, pl.kind === 'gallery' ? 5.55 : 3.0, sp.cz + 1.72, 0, 0.8);
        put('window', 2.7, fx + n * 0.04, 1.0, sp.cz, ry, 0.5);
        if (pl.kind === 'cinema') put('marquee', 3.6, fx + n * 1.115, 3.39, sp.cz, ry, 1);
        if (pl.kind === 'gallery') put('mural', 6.4, sp.cx, 0.3 + 6.4 * 700 / 1024 / 2, sp.cz + 1.715, 0, 0.35);
        if (pl.kind === 'agency') { const b = put('billboard', 5.6, sp.cx, sp.h + 2.2, sp.cz + 1.26, 0, 0.9); if (b) b.position.y = sp.h + 1.15 + b.geometry.parameters.height / 2; signGlow([[sp.cx - 1.8, sp.h + 3.3, sp.cz + 2], [sp.cx + 1.8, sp.h + 3.3, sp.cz + 2]], 3, [1, .85, .55]); }
      } else {
        // a painted signboard on two posts, facing the city
        const bx = sp.gx;
        const sx = pl.kind === 'gate' ? bx + 5.6 : pl.kind === 'bridge' ? bx : bx + (pl.kind === 'photo' ? -1.6 : 1.8);
        const sz = pl.kind === 'gate' ? sp.gz - 1.5 : pl.kind === 'bridge' ? 89.9 : sp.gz - 1.1;
        const b = put('board', 2.0, sx, 1.75, sz, Math.PI, 0.7);
        if (b) for (const xs of [-0.85, 0.85]) add(box, '#2a2530', sx + xs, 0, sz + 0.03, 0.07, 1.6, 0.07);
        if (pl.kind === 'gate') for (const zz of [sp.gz - 1.16, sp.gz + 1.16]) put('inscription', 6.2, sp.gx, 6.95, zz, zz < sp.gz ? Math.PI : 0, 0.25);
      }
    });
  }
  // somewhere to fire a web line: a tall wall ahead and above you
  function anchor(px, py, pz, fx, fz) {
    const tx = px + fx * 11, tz = pz + fz * 11;
    let best = null, bs = 1e9;
    for (const c of colliders) {
      if (c[4] < 5) continue;
      const ax = Math.min(c[1], Math.max(c[0], tx)), az = Math.min(c[3], Math.max(c[2], tz));
      const dx = ax - px, dz = az - pz, d = Math.hypot(dx, dz);
      if (d < 3 || d > 19) continue;
      const ahead = (dx * fx + dz * fz) / d; if (ahead < 0.25) continue;
      const y = Math.min(c[4] - 0.2, Math.max(py + 6, 10), py + 14); // well above you, so the line swings you through an arc
      if (y < py + 3) continue;
      const sc = Math.hypot(ax - tx, az - tz) - ahead * 4;
      if (sc < bs) { bs = sc; best = { x: ax - Math.sign(dx) * 0.04, y, z: az - Math.sign(dz) * 0.04 }; }
    }
    return best;
  }

  // full devices: scene (4x smoothed edges) -> glow, light shafts and AO at quarter size -> screen
  let moving = !reduce; // wind, water, cars and clouds
  const usePost = !low; let fx = true;
  const pr = renderer.getPixelRatio();
  const rtOpt = { depthBuffer: false };
  const rt = new THREE.WebGLRenderTarget(Math.round(width * pr), Math.round(height * pr), { samples: 4 });
  const canDepth = renderer.capabilities.isWebGL2 || renderer.extensions.has('WEBGL_depth_texture');
  if (canDepth) rt.depthTexture = new THREE.DepthTexture(Math.round(width * pr), Math.round(height * pr));
  const res = new THREE.Vector2(width * pr, height * pr);
  // what glows (lit windows, lamps, the sun) and the shafts of light between buildings, worked out at quarter size
  const qs = () => [Math.max(1, Math.round(res.x / 4)), Math.max(1, Math.round(res.y / 4))];
  const b1 = new THREE.WebGLRenderTarget(...qs(), rtOpt), b2 = new THREE.WebGLRenderTarget(...qs(), rtOpt);
  const invVP = new THREE.Matrix4();
  const glowPass = new THREE.ShaderMaterial({
    uniforms: { ...U, tScene: { value: rt.texture }, tDepth: { value: rt.depthTexture || null }, uRes: { value: res }, uInv: { value: invVP }, uIndoor: { value: 0 } },
    vertexShader: POST_VS, depthTest: false, depthWrite: false, defines: { OCT: 2 },
    fragmentShader: `${TX}uniform sampler2D tScene; uniform sampler2D tDepth; uniform sampler2D uShade; uniform mat4 uShadeM; uniform float uShadeOn; uniform vec2 uRes; uniform mat4 uInv; uniform float uIndoor; uniform vec3 uCam; uniform vec3 uLight; uniform vec3 uTint; uniform float uNight; varying vec2 vUv;
    float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    vec3 at(vec2 uv,float z){vec4 q=uInv*vec4(vec3(uv,z)*2.-1.,1.);return q.xyz/q.w;}
    void main(){
     vec3 g=vec3(0.);
     for(int j=0;j<2;j++) for(int i=0;i<2;i++){ vec4 t=TX(tScene,vUv+(vec2(float(i),float(j))-.5)*2./uRes); float l=dot(t.rgb,vec3(.4,.5,.1)); g+=t.rgb*smoothstep(.60,.92,l)*t.a*.25; }
     g*=mix(.10,.62,uNight);
     if(uShadeOn>.5&&uIndoor<.5&&uNight<.95){
      float z=TX(tDepth,vUv).r; vec4 q=uInv*vec4(vec3(vUv,z)*2.-1.,1.); vec3 w=q.xyz/q.w, d=w-uCam; float L=min(length(d),120.); d=normalize(d);
      float a=0., j0=h2(gl_FragCoord.xy);
      for(int i=0;i<10;i++){ vec3 p=uCam+d*L*(float(i)+j0)/10.; vec4 s=uShadeM*vec4(p,1.); vec3 u=s.xyz/s.w*.5+.5; a+=(u.x<0.||u.x>1.||u.y<0.||u.y>1.)?1.:step(u.z-.001,TX(uShade,u.xy).r); }
      float toward=pow(max(dot(d,uLight),0.),4.);
      g+=uTint*vec3(1.,.86,.58)*(a/10.)*(1.-exp(-L*.018))*(.05+.34*toward)*(1.-uNight);
     }
     float ao=1.; // darker where things meet: how much nearby surface leans over this point
     if(uIndoor<.5){ float z=TX(tDepth,vUv).r; vec3 P=at(vUv,z); float D=length(P-uCam);
      if(z<.99999&&D<70.){ vec3 N=normalize(cross(dFdx(P),dFdy(P))); if(dot(N,uCam-P)<0.) N=-N;
       float occ=0., a=h2(gl_FragCoord.xy+3.)*6.283, rad=clamp(.55/D,.006,.12);
       for(int i=0;i<10;i++){ float q=(float(i)+.5)/10.; vec2 o=vec2(cos(a),sin(a))*rad*sqrt(q); a+=2.4; vec2 uv=vUv+o*vec2(uRes.y/uRes.x,1.); vec3 v=at(uv,TX(tDepth,uv).r)-P; float l=length(v)+1e-4; occ+=max(dot(N,v/l)-.18,0.)*smoothstep(1.3,.25,l); }
       ao=1.-clamp(occ/10.*1.9,0.,.62)*smoothstep(70.,35.,D); } }
     gl_FragColor=vec4(g,ao); }`,
  });
  const blurMat = new THREE.ShaderMaterial({
    uniforms: { tScene: { value: null }, uDir: { value: new THREE.Vector2() } }, vertexShader: POST_VS, depthTest: false, depthWrite: false,
    fragmentShader: TX + 'uniform sampler2D tScene; uniform vec2 uDir; varying vec2 vUv; void main(){vec3 c=vec3(0.);float w=0.,a=0.,wa=0.;for(int i=-6;i<=6;i++){float f=float(i*i),k=exp(-f/14.),n=exp(-f/2.5);vec4 t=TX(tScene,vUv+uDir*float(i)*1.3);c+=t.rgb*k;w+=k;a+=t.a*n;wa+=n;}gl_FragColor=vec4(c/w,a/wa);}',
  });
  const canGlow = canDepth && renderer.capabilities.isWebGL2;
  function drawGlow(indoor) {
    camera.updateMatrixWorld(); invVP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
    glowPass.uniforms.uIndoor.value = indoor ? 1 : 0;
    quad.material = glowPass; renderer.setRenderTarget(b1); renderer.render(postScene, postCam);
    for (const [from, to, x, y] of [[b1, b2, 1 / b1.width, 0], [b2, b1, 0, 1 / b1.height]]) { blurMat.uniforms.tScene.value = from.texture; blurMat.uniforms.uDir.value.set(x, y); quad.material = blurMat; renderer.setRenderTarget(to); renderer.render(postScene, postCam); }
  }
  const postMat = new THREE.ShaderMaterial({
    uniforms: { tRaw: { value: rt.texture }, tGlow: { value: b1.texture }, uGlowOn: { value: canGlow ? 1 : 0 }, uMix: { value: 1 } },
    vertexShader: POST_VS, fragmentShader: POST_FS, depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat); quad.frustumCulled = false;
  const postScene = new THREE.Scene(); postScene.add(quad);
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  // strokes fade to a soft average when they get smaller than a few pixels
  scene.traverse((o) => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; ms.forEach((m) => { if (m.isShaderMaterial) { m.extensions = { ...(m.extensions || {}), derivatives: true }; m.defines = { ...(m.defines || {}), DERIV: 1 }; m.needsUpdate = true; } }); });

  function setSize(w, h) {
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const p = renderer.getPixelRatio();
    rt.setSize(Math.round(w * p), Math.round(h * p)); res.set(w * p, h * p); b1.setSize(...qs()); b2.setSize(...qs());
    glowMat.uniforms.uScale.value = (h * p) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    stMat.uniforms.uScale.value = moMat.uniforms.uScale.value = glowMat.uniforms.uScale.value;
  }
  setSize(width, height);

  function update(dt, player) {
    if (moving) U.uTime.value += dt;
    if (player) moMat.uniforms.uCenter.value.copy(player);
    updateCars(moving ? dt : 0, player);
    let di = 0;
    for (const h of heroes) for (const d of h.doors) {
      d.open += (d.target - d.open) * Math.min(1, dt * (d.target > d.open ? 5 : 3));
      d.pivot.rotation.y = d.side * d.open * 1.75;
      dgSize[di++] = d.open * 5.5;
    }
    dgG.attributes.aSize.needsUpdate = true;
    sky.position.copy(camera.position);
    if (moving) {
      for (const d of spin.discs) d.rotation.x += dt * 1.6;
      const now = new Date(), hh = hour % 12, mm = hour % 1 * 60, ss = now.getSeconds() + now.getMilliseconds() / 1000;
      for (const c of spin.clocks) { c.hr.rotation.x = -c.n * hh / 12 * 6.283; c.mn.rotation.x = -c.n * mm / 60 * 6.283; c.sc.rotation.x = -c.n * ss / 60 * 6.283; }
      for (const c of spin.cars) c.rotation.y += dt * 0.35;
      for (const f of spin.flames) pgSize[f] = 2.4 + Math.sin(U.uTime.value * 7) * 0.25 + Math.sin(U.uTime.value * 13.1) * 0.15;
      if (spin.flames.length) pgG.attributes.aSize.needsUpdate = true;
    }
    for (const h of heroes) {
      h.mat.uniforms.uHover.value += ((h.hover) - h.mat.uniforms.uHover.value) * Math.min(1, dt * 8);
      if (h.annex) h.annex.uniforms.uHover.value = h.mat.uniforms.uHover.value;
    }
  }
  // build every shader at once, off the main thread where the browser can, instead of one by one in the first frame
  async function prepare(view = scene) {
    if (!renderer.compileAsync) return;
    // three at a time: all at once freezes the page for seconds, one at a time takes far longer
    const jobs = [], busy = new Set(), done = new Set(), late = performance.now() + 25000, list = [];
    view.traverse((o) => { if (o.material && !done.has(o.material)) { done.add(o.material); list.push(o); } });
    for (const o of list) {
      const n = renderer.info.programs.length;
      renderer.setRenderTarget(usePost ? rt : null); const job = renderer.compileAsync(o, camera, view).then(() => busy.delete(job)); renderer.setRenderTarget(null);
      jobs.push(job); if (renderer.info.programs.length === n) continue;
      busy.add(job); if (busy.size > 2) await Promise.race([...busy, new Promise((ok) => setTimeout(ok, Math.max(0, late - performance.now())))]);
    }
    if (usePost && view === scene) for (const m of [glowPass, blurMat]) { quad.material = m; renderer.setRenderTarget(b1); jobs.push(renderer.compileAsync(postScene, postCam)); renderer.setRenderTarget(null); }
    if (usePost && view === scene) { quad.material = postMat; jobs.push(renderer.compileAsync(postScene, postCam)); }
    await Promise.race([Promise.all(jobs), new Promise((ok) => setTimeout(ok, 25000))]);
  }
  function render(view = scene) {
    if (view === scene) { drawShade(); drawMirror(); }
    U.uShadeOn.value = view === scene && shade ? 1 : 0; // the lift is indoors
    if (usePost) {
      renderer.setRenderTarget(rt); renderer.render(view, camera);
      if (fx && canGlow && postMat.uniforms.uMix.value > 0) drawGlow(view !== scene);
      quad.material = postMat; renderer.setRenderTarget(null); renderer.render(postScene, postCam);
    } else renderer.render(view, camera);
  }
  // drop the post passes if the device can't keep up
  // the river's mirror: the city seen from under the water, at low size, only while the river is in sight
  const mirror = low ? null : new THREE.WebGLRenderTarget(640, 360);
  const mCam = new THREE.PerspectiveCamera(), mv = new THREE.Vector3(), mt = new THREE.Vector3();
  function drawMirror() {
    const c = camera.position, on = !!mirror && fx && U.uBare.value <= 0 && c.y > 0.05 && (Math.abs(c.x) > 33 || c.y > 16 || c.z > 84 || Math.hypot(c.x, c.z + 73 - SHIFT) < 26);
    U.uMirrorOn.value = 0; if (!on) return;
    camera.updateMatrixWorld(); camera.getWorldDirection(mv);
    mCam.fov = camera.fov; mCam.aspect = camera.aspect; mCam.near = camera.near; mCam.far = camera.far; mCam.updateProjectionMatrix();
    mt.set(c.x + mv.x, -(c.y + mv.y), c.z + mv.z); mCam.up.set(0, 1, 0).applyQuaternion(camera.quaternion); mCam.up.y *= -1;
    mCam.position.set(c.x, -c.y, c.z); mCam.lookAt(mt); mCam.updateMatrixWorld();
    const gs = glowMat.uniforms.uScale.value;
    ground.visible = false; glowMat.uniforms.uScale.value = gs * 360 / res.y; U.uMirror.value = null;
    renderer.setRenderTarget(mirror); renderer.render(scene, mCam); renderer.setRenderTarget(null);
    ground.visible = true; glowMat.uniforms.uScale.value = gs;
    U.uMirror.value = mirror.texture; U.uMirrorM.value.multiplyMatrices(mCam.projectionMatrix, mCam.matrixWorldInverse); U.uMirrorOn.value = 1;
  }

  // the sun's view of the city. Redrawn only when the sun has moved, so a still hour costs nothing.
  let shade = null; const shadeAt = new THREE.Vector3(9, 9, 9);
  if (renderer.capabilities.isWebGL2) {
    const n = low ? 1024 : 2048; shade = new THREE.WebGLRenderTarget(n, n); shade.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType);
  }
  const sunCam = new THREE.OrthographicCamera(-112, 112, 112, -112, 10, 480); sunCam.layers.set(1);
  const sunMat = new THREE.ShaderMaterial({ vertexShader: `void main(){
    #ifdef USE_INSTANCING
     mat4 m=modelMatrix*instanceMatrix;
    #else
     mat4 m=modelMatrix;
    #endif
    gl_Position=projectionMatrix*viewMatrix*m*vec4(position,1.); }`, fragmentShader: 'void main(){gl_FragColor=vec4(1.);}', side: THREE.DoubleSide });
  function drawShade() {
    if (!shade || shadeAt.distanceToSquared(light) < 4e-5) return;
    shadeAt.copy(light);
    sunCam.position.copy(light).multiplyScalar(240); sunCam.position.z -= 2; sunCam.lookAt(0, 0, -2); sunCam.updateMatrixWorld(); sunCam.updateProjectionMatrix();
    U.uShade.value = null; U.uShadeOn.value = 0;
    scene.overrideMaterial = sunMat; renderer.setRenderTarget(shade); renderer.clear(); renderer.render(scene, sunCam); renderer.setRenderTarget(null); scene.overrideMaterial = null;
    U.uShade.value = shade.depthTexture; U.uShadeM.value.multiplyMatrices(sunCam.projectionMatrix, sunCam.matrixWorldInverse); U.uShadeOn.value = 1;
  }
  // the costly light effects (glow, shafts, AO, mirrors) can be dropped on a slow machine; the picture stays sharp
  function setPost(on) { fx = !!on; postMat.uniforms.uGlowOn.value = fx && canGlow ? 1 : 0; }
  // how strong the paint effect is; at 0 the drawing passes straight through (same pipeline, so nothing recompiles)
  function setPaint(k) { postMat.uniforms.uMix.value = k; }
  // the light of an hour (0 to 24), the drawing under the paint, and how far the city has risen
  let hour = 22;
  function setHour(h) {
    hour = h; const l = lightAt(h);
    U.uNight.value = l.night; U.uTint.value.setRGB(...l.tint); fogCol.setRGB(...l.fog); light.set(...l.sun).normalize();
    U.uMist.value = 0.42 * l.night * (1 - l.night) * 4 * 0.9 + 0.06; // thickest at sunrise and sunset
    [l.sky.deep, l.sky.cob, l.sky.lite, l.sky.pale].forEach((q, i) => skyCols[i].setRGB(...q));
  }
  setHour(hourOf(new Date()));
  function setBare(k) { U.uBare.value = k; }
  function setRise(k) { U.uFlat.value = 1 - k; }
  const plan = {
    blocks: fill.filter((b) => Math.abs(b[0]) < 46).map((b) => [b[0], b[1], b[2], b[4]]).concat(places.filter((pl) => pl.cx !== undefined).map((pl) => [pl.cx, pl.cz, 7.2, 3.4])),
    projects: PROJECTS.map((q) => ({ id: q.id, name: q.name, x: q.bx, z: q.bz })),
  };
  const ray = new THREE.Raycaster();
  function pick(ndc) {
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickables, false)[0];
    return hit ? hit.object.userData.pid : null;
  }
  // words painted on the ground, from a canvas the page draws
  function paintGround(canvas, x, z, w, h) {
    const tex = new THREE.CanvasTexture(canvas);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
      uniforms: { tMap: { value: tex }, ...F },
      vertexShader: GROUND_VS,
      fragmentShader: `uniform sampler2D tMap; varying vec3 vWP; varying vec2 vUv2; ${FOG}
        void main(){ vec4 t=texture2D(tMap,vUv2); if(t.a<.05) discard; gl_FragColor=vec4(fogIt(t.rgb,vWP),t.a*.92); }`,
      transparent: true, depthWrite: false,
    }));
    m.material.vertexShader = `varying vec3 vWP; varying vec2 vUv2; void main(){vUv2=uv;vec4 wp=modelMatrix*vec4(position,1.);vWP=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}`;
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.03, z);
    scene.add(m);
  }
  // solid boxes [x0, x1, z0, z1, bottom, top] for climbing and standing on roofs
  let solids = null;
  const getSolids = () => solids || (solids = colliders.filter((c) => !c.hero).map((c) => [c[0], c[1], c[2], c[3], 0, c[4]]).concat(heroSolids));
  function onIsland(x, z) {
    const qx = Math.abs(x) - 38, qz = Math.abs(z + 2) - 88;
    return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - 6 <= -1.2;
  }
  // the highest surface under your feet that you could be standing on (step-ups of half a metre count)
  function floorAt(x, z, y, r = 0.2) {
    let f = 0;
    for (const s of getSolids()) if (s[5] > f && s[5] <= y + 0.5 && x > s[0] - r && x < s[1] + r && z > s[2] - r && z < s[3] + r) f = s[5];
    return f;
  }
  // a box your body (radius r, height h) would be inside at this spot, or null
  function hitAt(x, y, z, r = 0.3, h = 1.6) {
    let best = null;
    for (const s of getSolids()) if (y < s[5] - 0.02 && y + h > s[4] && x > s[0] - r && x < s[1] + r && z > s[2] - r && z < s[3] + r) { if (!best || s[5] > best[5]) best = s; }
    return best;
  }

  // can a walker stand here? (on the island, outside every building)
  function walkable(x, z, r = 0.45) {
    const qx = Math.abs(x) - 38, qz = Math.abs(z + 2) - 88;
    const sd = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - 6;
    if (sd > -1.2) return false;
    for (const c of colliders) if (x > c[0] - r && x < c[1] + r && z > c[2] - r && z < c[3] + r) return false;
    return true;
  }
  // is this point inside a building (used to keep the camera out of walls)?
  function blocked(x, y, z, r = 0.15) {
    for (const cc of colliders) if (y < cc[4] + r && x > cc[0] - r && x < cc[1] + r && z > cc[2] - r && z < cc[3] + r) return true;
    return false;
  }
  // a walk grid for finding paths: 1 = walkable
  function navGrid(cell = 0.5, r = 0.32) {
    const x0 = -46, z0 = -98, w = Math.ceil(92 / cell), h = Math.ceil(192 / cell);
    const data = new Uint8Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = x0 + (i + 0.5) * cell, z = z0 + (j + 0.5) * cell;
      const qx = Math.abs(x) - 38, qz = Math.abs(z + 2) - 88;
      const sd = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - 6;
      data[j * w + i] = sd < -1.2 ? 1 : 0;
    }
    for (const cc of colliders) {
      const i0 = Math.max(0, Math.floor((cc[0] - r - x0) / cell)), i1 = Math.min(w - 1, Math.floor((cc[1] + r - x0) / cell));
      const j0 = Math.max(0, Math.floor((cc[2] - r - z0) / cell)), j1 = Math.min(h - 1, Math.floor((cc[3] + r - z0) / cell));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) data[j * w + i] = 0;
    }
    return { x0, z0, w, h, cell, data };
  }
  // the corner of a tower's highest ledge, where you can stand and look out
  function roofSpot(i) {
    const h = heroes[i], t = heroSolids.filter((q) => (q[0] + q[1]) / 2 === h.p.bx && (q[2] + q[3]) / 2 === h.p.bz).at(h.p.kind === 'deco' ? -2 : -1); // a deco roof is a solid pyramid, so stand on the ledge below it
    return { x: t[1] - 0.3, y: t[5], z: t[3] - 0.3 };
  }
  function setDoor(i, side, v) { for (const d of heroes[i].doors) if (side === 0 || d.side === side) d.target = v; }
  return { THREE, scene, camera, heroes, plan, prepare, setTime: (on) => { moving = on; }, setHour, setBare, setRise, setPaint, light: U, update, render, setSize, pick, paintGround, walkable, blocked, onIsland, floorAt, hitAt, getSolids, navGrid, setDoor, roofSpot, paint, inkFor, glowMat, setPost, addSigns, addPlaceArt, signMesh, spots, anchor };
}
