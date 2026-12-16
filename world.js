// Painted city world: builds the scene, shaders and per-frame update.
// Everything painterly is made in code; no images are loaded.
import * as THREE from 'three';

import { PROJECTS } from './projects.js';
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
float dabs(vec2 q){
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
  float bristle=noise(vec2(bv*7.+bh*13.,bu*1.1+bh*5.));
  float dry=smoothstep(.45,1.,bu*.5+.5)*.9;
  float cov=bc*step(dry*.8,bristle+.12);
  shade=mix(under*.55,bh+(bristle-.5)*.45+bu*.08,cov);
  edge=mix(.7,(.72+.28*smoothstep(1.,.2,bv))*(.88+.24*bristle),cov);
  gTone=mix(.5,bt,cov);
 }
#if __VERSION__ >= 300 || defined(DERIV)
 float lod=smoothstep(.25,.9,length(fwidth(q)));
#else
 float lod=0.;
#endif
 gEdge=mix(edge,.85,lod); gTone=mix(gTone,.5,lod);
 return mix(shade,.5+(under-.5)*.6,lod);
}
float dabEdge(vec2 q){return gEdge;}
// warm or cool cast of the last stroke laid, for broken colour
vec3 tone(vec3 c,float k){return c*(1.+(gTone-.5)*k*vec3(.55,.05,-.55));}
`;

const FOG = /* glsl */`
uniform vec3 uFog; uniform float uFogD; uniform vec3 uCam;
vec3 fogIt(vec3 c, vec3 wp){float d=length(wp-uCam);return mix(c,uFog,1.-exp(-d*uFogD));}
`;

const BUILD_VS = /* glsl */`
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
 vCol=instanceColor;
#else
 vCol=uColor;
#endif
 vSeed=fract(m[3].x*.137+m[3].z*.291+m[3].y*.07);
 vTop=m[3].y+length(m[1].xyz);
 gl_Position=projectionMatrix*viewMatrix*wp;
}`;

const BUILD_FS = /* glsl */`
uniform vec3 uLight; uniform float uHover; uniform float uLit; uniform float uTime; uniform vec3 uCenter; uniform float uDoor;
varying vec3 vWP; varying vec3 vN; varying vec3 vCol; varying float vSeed; varying float vTop;
${NOISE}${FOG}
void main(){
 vec3 N=normalize(vN);
 float roof=step(.5,N.y);
 vec2 fc;
 if(abs(N.x)>.5) fc=vec2(vWP.z,vWP.y); else if(abs(N.z)>.5) fc=vec2(vWP.x,vWP.y); else fc=vWP.xz;
 vec2 q=roof>.5 ? fc*vec2(1.2,3.4) : fc.yx*vec2(1.25,3.8)+vec2(vSeed*7.,0.);
 float dab=dabs(q), edge=dabEdge(q);
 float diff=max(dot(N,uLight),0.);
 float band=floor(diff*3.+.5)/3.;
 vec3 col=vCol*(.5+.6*band);
 col*= .7+.6*dab; col*=.74+.26*edge; col=tone(col,.7);
 col=mix(col,vec3(.55,.66,.86),roof*.28);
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
   col=mix(col*.78,mix(col*.32,shop,shopLit),glass);
   float frame=glass*(step(sf,.13)+step(.87,sf));
   col=mix(col,vec3(.08,.07,.1),frame*.6);
   float hasAwn=step(.45,hash(vec2(sid,7.+vSeed)));
   float awn=step(1.34,vWP.y)*step(vWP.y,1.6)*hasAwn;
   vec3 ac=mix(vec3(.66,.17,.12),vec3(.14,.38,.30),step(.5,hash(vec2(sid,9.))));
   ac=mix(ac,vec3(.93,.87,.70),step(.5,fract(sf*7.))*.55);
   col=mix(col,ac*(.65+.35*band)*(.85+.3*dab),awn);
   col+=vec3(.30,.18,.04)*shopLit*(1.-glass)*smoothstep(1.4,0.,vWP.y)*.35;
  } else {
   vec2 wc=vec2(fc.x*.85,(vWP.y-1.9)*.6); vec2 id=floor(wc); vec2 fr=fract(wc);
   fr+=(vec2(noise(wc*vec2(7.,11.)),noise(wc*vec2(9.,6.)+3.7))-.5)*.09;
   float win=step(.2,fr.x)*step(fr.x,.8)*step(.16,fr.y)*step(fr.y,.74)*step(1.9,vWP.y)*step(vWP.y,vTop-.45);
   float lit=step(1.-uLit, hash(id+floor(vSeed*97.+.5)));
   float flick=.9+.1*sin(uTime*.7+hash(id)*40.);
   vec3 wcol=mix(vec3(.96,.70,.22),vec3(1.,.93,.58),hash(id+1.3))*flick*(.86+.24*dab);
   vec3 dark=col*.42;
   col=mix(col, mix(dark,wcol,lit), win);
   // sill under each window and a soft glow from the lit ones
   col=mix(col,col*1.25,step(.08,fr.y)*step(fr.y,.16)*step(.18,fr.x)*step(fr.x,.82)*(1.-win));
   float g=lit*(1.-win)*smoothstep(.5,.1,length(fr-vec2(.5,.45)));
   col+=vec3(.35,.24,.06)*g*.35;
   // a floor line every storey
   col*=1.-.18*step(fr.y,.05);
  }
  col=mix(col,col*1.28+vec3(.06,.05,.03),cor);
  col*=1.-.25*step(vTop-.36,vWP.y)*step(vWP.y,vTop-.32);
 }
 if(uDoor>.5 && roof<.5 && abs(N.x)>.5){
  float du=abs(vWP.z-uCenter.z);
  float door=step(du,.62)*step(vWP.y,1.58);
  float inner=step(du,.52)*step(vWP.y,1.48);
  vec3 warm=mix(vec3(.98,.72,.25),vec3(1.,.93,.6),smoothstep(0.,1.4,vWP.y))*(.9+.2*dab);
  col=mix(col,mix(vec3(.08,.06,.05),warm*(1.+.5*uHover),inner),door);
 }
 col=mix(col,col*1.3+vec3(.10,.07,.0),uHover);
 gl_FragColor=vec4(fogIt(col,vWP),1.);
}`;

const LINE_VS = /* glsl */`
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
 gl_Position=projectionMatrix*viewMatrix*wp;
}`;
const LINE_FS = /* glsl */`
uniform vec3 uInk; varying vec3 vWP; ${FOG}
void main(){gl_FragColor=vec4(fogIt(uInk,vWP),1.);}`;

const GROUND_VS = /* glsl */`
varying vec3 vWP;
void main(){vec4 wp=modelMatrix*vec4(position,1.);vWP=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}`;
const GROUND_FS = /* glsl */`
uniform float uTime; varying vec3 vWP;
${NOISE}${FOG}
void main(){
 vec2 p=vWP.xz;
 vec2 dq=abs(p-vec2(0.,-2.))-vec2(38.,88.);
 float sd=length(max(dq,0.))+min(max(dq.x,dq.y),0.)-6.;
 float island=1.-smoothstep(-.4,.4,sd);
 // river: strokes run along the flow, lamp reflections near the shore
 vec2 wq=vec2(p.y*.22,p.x*1.3);
 float wd=dabs(wq+vec2(uTime*.12,0.));
 vec3 water=mix(vec3(.05,.12,.31),vec3(.15,.30,.58),wd)*(.85+.15*dabEdge(wq));
 float refl=smoothstep(.78,.9,dabs(wq*vec2(.9,1.)+vec2(uTime*.05,13.)))*(1.-smoothstep(0.,24.,sd));
 water=mix(water,mix(vec3(.98,.78,.28),vec3(1.,.93,.6),wd),refl*.85);
 float shore=smoothstep(66.,70.,abs(p.x));
 // streets and blocks: roadway, curb, sidewalk
 float ax=abs(mod(p.x+6.5,13.)-6.5);
 float sz=abs(mod(p.y+4.,8.)-4.);
 float aveR=1.-step(1.6,ax), stR=1.-step(1.0,sz);
 float aveW=1.-step(2.9,ax), stW=1.-step(2.2,sz);
 float road=max(aveR,stR);
 float walk=max(aveW,stW)*(1.-road);
 vec2 rq=aveR>.5 ? vec2(p.y*.7,p.x*2.6) : vec2(p.x*.7,p.y*2.6);
 vec3 roadc=tone(mix(vec3(.22,.16,.10),vec3(.50,.37,.16),dabs(rq))*(.76+.24*dabEdge(rq)),.8);
 // painted lines: dashed centre line, crosswalk stripes
 float centre=aveR*(1.-stR)*step(ax,.07)*step(.45,fract(p.y*.35));
 centre+=stR*(1.-aveR)*step(sz,.05)*step(.45,fract(p.x*.35));
 roadc=mix(roadc,vec3(.95,.78,.30),min(centre,1.)*.85);
 float zebra=aveR*step(1.08,sz)*step(sz,2.1)*step(.5,fract(p.x*2.4));
 zebra+=stR*step(1.68,ax)*step(ax,2.8)*step(.5,fract(p.y*2.4));
 roadc=mix(roadc,vec3(.90,.86,.72)*(.85+.2*dabs(rq*1.3)),min(zebra,1.)*.8);
 // manhole covers mid-block
 float mh=length(vec2(mod(p.x,13.)-6.5,mod(p.y+4.,8.)-4.));
 roadc=mix(roadc,vec3(.16,.13,.10),stR*smoothstep(.36,.3,mh)*smoothstep(.18,.24,mh)*.8);
 // lamp pools on the sidewalks and road
 float lz=abs(mod(p.y+1.,8.)-4.);
 float pool=exp(-(pow(ax-1.85,2.)+lz*lz)/4.5);
 float cross=exp(-(ax*ax+sz*sz)/3.);
 roadc=mix(roadc,vec3(.99,.84,.40),pool*.55+cross*.35);
 // sidewalk slabs, pale and cool, with a dark curb at the road edge
 vec2 sq=p*vec2(1.25,1.25); vec2 sf=fract(sq);
 vec2 wkq=aveW>.5 && stW<.5 ? vec2(p.y*1.1,p.x*3.2) : vec2(p.x*1.1,p.y*3.2);
 float wkd=dabs(wkq);
 vec3 walkc=mix(vec3(.30,.31,.38),vec3(.48,.47,.52),mix(hash(floor(sq)),wkd,.75))*(.84+.16*dabEdge(wkq))*(.9+.1*smoothstep(.02,.1,min(sf.x,sf.y)));
 walkc=mix(walkc,vec3(.98,.84,.46),pool*.6);
 float curb=max(aveW*step(1.6,ax)*step(ax,1.75)*(1.-stR),stW*step(1.0,sz)*step(sz,1.15)*(1.-aveR));
 walkc=mix(walkc,vec3(.62,.60,.58),curb);
 vec2 bq=p*vec2(1.1,3.);
 vec3 block=mix(vec3(.09,.13,.25),vec3(.15,.21,.34),dabs(bq));
 vec3 land=mix(block,roadc,road);
 land=mix(land,walkc,walk);
 // park with swirling grass
 float park=step(abs(p.x),11.5)*step(-84.,p.y)*step(p.y,-48.);
 vec2 pp=p*.18; float sw=fbm(pp+2.*vec2(fbm(pp*.7),fbm(pp*.7+4.1)));
 vec2 gq=rot(sw*9.)*p*vec2(1.4,3.4);
 vec3 grass=mix(vec3(.10,.25,.16),vec3(.32,.52,.27),dabs(gq))*(.85+.15*dabEdge(gq));
 grass=mix(grass,vec3(.62,.66,.30),smoothstep(.86,.98,dabs(gq*1.7+3.))*.6);
 land=mix(land,grass,park);
 float plaza=step(76.6,p.y);
 vec2 pc=p-vec2(0.,96.); float pr=length(pc), pa=atan(pc.x,-pc.y);
 vec2 cq=vec2(pa*pr*2.6,pr*5.);
 float cd=dabs(cq);
 vec3 cob=tone(mix(vec3(.36,.26,.12),vec3(.80,.60,.25),cd)*(.68+.32*dabEdge(cq)),.9);
 cob=mix(cob,vec3(.95,.78,.36),exp(-pow(mod(p.x+2.75,5.5)-2.75,2.)/3.)*exp(-pow(p.y-89.,2.)/8.)*.7);
 land=mix(land,cob,plaza);
 vec3 far=mix(vec3(.06,.09,.19),vec3(.11,.15,.28),dabs(p*vec2(.6,2.)));
 vec3 col=mix(water,land,island);
 col=mix(col,far,shore*(1.-island));
 gl_FragColor=vec4(fogIt(col,vWP),1.);
}`;

const SKY_VS = /* glsl */`
varying vec3 vDir;
void main(){vDir=position;vec4 wp=modelMatrix*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*wp;}`;
const SKY_FS = /* glsl */`
uniform float uTime; uniform vec3 uFog; uniform vec3 uStars[9]; uniform float uSize[9]; uniform vec3 uMoon;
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
 vec3 deep=vec3(.05,.10,.30), cob=vec3(.12,.29,.64), lite=vec3(.40,.62,.86), pale=vec3(.86,.90,.76);
 vec3 col=mix(deep,cob,smoothstep(.28,.55,t));
 col=mix(col,lite,smoothstep(.56,.74,t));
 col=mix(col,pale,smoothstep(.76,.9,t)*.75);
 col*=.74+.26*edge;
 for(int i=0;i<9;i++){
  float a=acos(clamp(dot(d,uStars[i]),-1.,1.));
  float r=a/uSize[i];
  float halo=smoothstep(1.7,0.,r);
  float rings=.5+.5*sin(r*17.-uTime*.5+dab*1.4+float(i));
  vec3 sc=mix(vec3(.93,.78,.26),vec3(1.,.98,.85),smoothstep(.45,0.,r));
  col=mix(col,sc,clamp(halo*(.5+.5*rings)+smoothstep(.4,.15,r),0.,1.)*.92);
 }
 float am=acos(clamp(dot(d,uMoon),-1.,1.));
 float mr=am/.085;
 vec3 side=normalize(cross(uMoon,vec3(0.,1.,0.)));
 float cut=acos(clamp(dot(d,normalize(uMoon+side*.05+vec3(0.,.03,0.))),-1.,1.))/.085;
 float disc=smoothstep(1.,.92,mr)*smoothstep(.9,1.,cut);
 float mh=smoothstep(2.6,0.,mr)*(.55+.45*sin(mr*12.-uTime*.4+dab));
 col=mix(col,vec3(.96,.70,.24),mh*.7);
 col=mix(col,vec3(1.,.86,.38),disc);
 col=mix(col,uFog,smoothstep(.16,0.,el));
 gl_FragColor=vec4(col,1.);
}`;

const TREE_VS = /* glsl */`
uniform float uTime; varying vec3 vWP; varying vec3 vLP; varying float vSeed;
void main(){
 mat4 m=modelMatrix*instanceMatrix;
 vec3 p=position;
 float seed=fract(m[3].x*.31+m[3].z*.17);
 float k=p.y/9.;
 float a=p.y*.7+uTime*.5+seed*6.28;
 p.xz+=vec2(sin(a),cos(a))*.35*k;
 vLP=position; vSeed=seed;
 vec4 wp=m*vec4(p,1.); vWP=wp.xyz;
 gl_Position=projectionMatrix*viewMatrix*wp;
}`;
const TREE_FS = /* glsl */`
uniform float uTime; varying vec3 vWP; varying vec3 vLP; varying float vSeed;
${NOISE}${FOG}
void main(){
 float th=atan(vLP.z,vLP.x);
 vec2 q=vec2(th*1.6+vLP.y*1.1+vSeed*9.,vLP.y*2.2-th*.6)*vec2(1.,1.4);
 float dab=dabs(q);
 vec3 col=mix(vec3(.06,.15,.10),vec3(.17,.36,.22),dab);
 float e=dabEdge(q);
 col=mix(col,vec3(.24,.46,.44),smoothstep(.82,.98,dab)*.7);
 col*=.8+.2*e;
 gl_FragColor=vec4(fogIt(col,vWP),1.);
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
uniform float uTime; varying vec3 vC; varying float vS;
void main(){
 float r=length(gl_PointCoord-.5)*2.;
 if(r>1.) discard;
 float core=smoothstep(.32,0.,r);
 float rings=.5+.5*sin(r*15.-uTime*1.1+vS*6.);
 float a=smoothstep(1.,.25,r)*(.25+.35*rings)+core;
 gl_FragColor=vec4(mix(vC,vec3(1.,.97,.86),core),clamp(a,0.,1.));
}`;

const POST_VS = /* glsl */`varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
// Pass 1: Kuwahara filter. For each pixel, look at the four quadrants around it
// and keep the mean colour of the calmest one. Flat areas turn into blobs of paint
// with crisp edges between them, which is what a brush leaves.
const KUWA_FS = /* glsl */`
uniform sampler2D tScene; uniform vec2 uRes; uniform float uStep; varying vec2 vUv;
void main(){
 vec2 px=uStep/uRes;
 vec3 m[4]; vec3 s[4];
 for(int k=0;k<4;k++){m[k]=vec3(0.);s[k]=vec3(0.);}
 for(int j=0;j<=2;j++) for(int i=0;i<=2;i++){
  vec2 o=vec2(float(i),float(j))*px;
  vec3 c0=texture2D(tScene,vUv+vec2(-o.x,-o.y)).rgb; m[0]+=c0; s[0]+=c0*c0;
  vec3 c1=texture2D(tScene,vUv+vec2( o.x,-o.y)).rgb; m[1]+=c1; s[1]+=c1*c1;
  vec3 c2=texture2D(tScene,vUv+vec2(-o.x, o.y)).rgb; m[2]+=c2; s[2]+=c2*c2;
  vec3 c3=texture2D(tScene,vUv+vec2( o.x, o.y)).rgb; m[3]+=c3; s[3]+=c3*c3;
 }
 vec3 col=vec3(0.); float bestV=1e9;
 for(int k=0;k<4;k++){
  vec3 mu=m[k]/9.; vec3 va=abs(s[k]/9.-mu*mu);
  float v=va.r+va.g+va.b;
  if(v<bestV){bestV=v;col=mu;}
 }
 gl_FragColor=vec4(col,1.);
}`;

// Pass 2: smear the paint along the shapes (across the colour gradient), streak it
// with bristle marks running the same way, and lay a light canvas weave under it.
const POST_FS = /* glsl */`
uniform sampler2D tScene; uniform vec2 uRes; uniform float uStep; uniform float uTime; varying vec2 vUv;
${NOISE}
float lum(vec2 uv){return dot(texture2D(tScene,uv).rgb,vec3(.299,.587,.114));}
void main(){
 vec2 px=1./uRes;
 vec2 e=px*2.*uStep;
 vec2 g=vec2(lum(vUv+vec2(e.x,0.))-lum(vUv-vec2(e.x,0.)), lum(vUv+vec2(0.,e.y))-lum(vUv-vec2(0.,e.y)));
 float gm=length(g);
 vec2 asp=vUv*vec2(uRes.x/uRes.y,1.);
 float a=fbm(asp*2.4+vec2(uTime*.01,0.))*6.283;
 vec2 swirl=vec2(cos(a),sin(a));
 vec2 t=gm>.015 ? normalize(vec2(-g.y,g.x)) : swirl;
 t=normalize(mix(swirl,t,smoothstep(.015,.08,gm)));
 vec3 c=vec3(0.); float ws=0.;
 for(int i=-4;i<=4;i++){float w=1.-abs(float(i))/5.;c+=texture2D(tScene,vUv+t*px*float(i)*1.3*uStep).rgb*w;ws+=w;}
 c/=ws;
 vec2 fc=gl_FragCoord.xy/uStep;
 vec2 n=vec2(-t.y,t.x);
 float br=noise(vec2(dot(fc,n)*.55,dot(fc,t)*.045));
 float br2=noise(vec2(dot(fc,n)*1.4+9.,dot(fc,t)*.09));
 c*=.88+.16*br+.08*br2;
 float weave=sin(gl_FragCoord.x*1.15)*sin(gl_FragCoord.y*1.15);
 c+=weave*.012;
 float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,1.14);
 vec2 v=vUv-.5; c*=1.-dot(v,v)*.55;
 gl_FragColor=vec4(c,1.);
}`;

// painted toon material for people, cars, lamps and water towers
const PAINT_VS = /* glsl */`
uniform vec3 uColor; uniform float uOut;
varying vec3 vWP; varying vec3 vN; varying vec3 vCol; varying vec3 vLP;
void main(){
#ifdef USE_INSTANCING
 mat4 m=modelMatrix*instanceMatrix;
#else
 mat4 m=modelMatrix;
#endif
 vec4 wp=m*vec4(position+normal*uOut,1.);
 vWP=wp.xyz; vN=normalize(mat3(m)*normal); vLP=position;
#ifdef USE_INSTANCING_COLOR
 vCol=instanceColor*uColor;
#else
 vCol=uColor;
#endif
 gl_Position=projectionMatrix*viewMatrix*wp;
}`;
const PAINT_FS = /* glsl */`
uniform vec3 uLight; uniform float uGlow; uniform float uDabS;
varying vec3 vWP; varying vec3 vN; varying vec3 vCol; varying vec3 vLP;
${NOISE}${FOG}
void main(){
 vec3 N=normalize(vN);
 vec3 V=normalize(uCam-vWP);
 float diff=max(dot(N,uLight),0.);
 float band=floor(diff*3.+.5)/3.;
 vec2 q=abs(N.y)>.6 ? vLP.xz : vec2(vLP.x+vLP.z,vLP.y);
 q*=uDabS; q.y*=3.;
 float dab=dabs(q);
 vec3 col=tone(vCol*(.5+.6*band)*(.76+.48*dab)*(.8+.2*dabEdge(q)),.6);
 float rim=pow(1.-max(dot(N,V),0.),2.4);
 col+=vec3(.95,.70,.28)*rim*.32;
 col+=vCol*uGlow;
 gl_FragColor=vec4(fogIt(col,vWP),1.);
}`;
const INK_FS = /* glsl */`
uniform vec3 uInk; varying vec3 vWP; ${FOG}
void main(){gl_FragColor=vec4(fogIt(uInk,vWP),1.);}`;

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
varying float vA; varying float vS;
void main(){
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
varying float vA;
void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(1.,.85,.45,smoothstep(1.,0.,r)*vA*.8);}`;

// deterministic random so the city looks the same on every visit
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export function createWorld({ renderer, width, height, low = false, reduce = false, places = [], crispNoDepth = false }) {
  THREE.ColorManagement.enabled = false;
  const R = rng(7);
  const oct = { OCT: low ? 3 : 5 };
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, width / height, 0.1, 1400);
  camera.position.set(64, 34, 112);
  const fogCol = new THREE.Color(0.15, 0.25, 0.40);
  const light = new THREE.Vector3(0.55, 0.62, -0.56).normalize();
  const U = {
    uTime: { value: 0 }, uCam: { value: camera.position }, uFog: { value: fogCol },
    uFogD: { value: 0.0026 }, uLight: { value: light },
  };
  const ink = new THREE.Color('#0a1330');

  // sky
  const stars = [], sizes = [];
  const starDirs = [[-.5, .5, -.7, .05], [.1, .62, -.78, .038], [-.85, .35, -.4, .032], [.75, .3, -.6, .03], [-.2, .75, .3, .045],
    [.6, .45, .55, .036], [-.7, .42, .55, .034], [.2, .32, .93, .028], [.95, .5, .1, .03]];
  for (const s of starDirs) { stars.push(new THREE.Vector3(s[0], s[1], s[2]).normalize()); sizes.push(s[3]); }
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 24), new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uFog: U.uFog, uStars: { value: stars }, uSize: { value: sizes }, uMoon: { value: light.clone().add(new THREE.Vector3(0.15, 0.05, 0)).normalize() } },
    vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, defines: oct,
  }));
  sky.renderOrder = -1; sky.frustumCulled = false;
  scene.add(sky);

  // ground and river
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.ShaderMaterial({
    uniforms: { ...U }, vertexShader: GROUND_VS, fragmentShader: GROUND_FS, defines: oct,
  }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  const buildMat = (color, hero, center) => new THREE.ShaderMaterial({
    uniforms: { ...U, uColor: { value: new THREE.Color(color) }, uHover: { value: 0 }, uLit: { value: hero ? 0.62 : 0.45 },
      uCenter: { value: center || new THREE.Vector3() }, uDoor: { value: center ? 1 : 0 } },
    vertexShader: BUILD_VS, fragmentShader: BUILD_FS, defines: oct,
  });
  const lineMat = (t) => new THREE.ShaderMaterial({
    uniforms: { uFog: U.uFog, uFogD: U.uFogD, uCam: U.uCam, uT: { value: t }, uInk: { value: ink } },
    vertexShader: LINE_VS, fragmentShader: LINE_FS, side: THREE.BackSide,
  });

  // painted toon materials, shared by colour
  const paintCache = new Map();
  function paint(color, opts = {}) {
    const key = color + '|' + (opts.dab || 6) + '|' + (opts.glow || 0);
    if (!opts.fresh && paintCache.has(key)) return paintCache.get(key);
    const m = new THREE.ShaderMaterial({
      uniforms: { ...U, uColor: { value: new THREE.Color(color) }, uOut: { value: 0 }, uGlow: { value: opts.glow || 0 }, uDabS: { value: opts.dab || 6 } },
      vertexShader: PAINT_VS, fragmentShader: PAINT_FS, defines: { ...oct, DERIV: 1 }, extensions: { derivatives: true },
    });
    if (!opts.fresh) paintCache.set(key, m);
    return m;
  }
  const inks = {};
  const inkFor = (t) => inks[t] || (inks[t] = new THREE.ShaderMaterial({
    uniforms: { uFog: U.uFog, uFogD: U.uFogD, uCam: U.uCam, uInk: { value: ink }, uOut: { value: t }, uColor: { value: new THREE.Color(1, 1, 1) } },
    vertexShader: PAINT_VS, fragmentShader: INK_FS, side: THREE.BackSide,
  }));

  // filler city
  const annexZ = (p) => p.bz + (p.bz > 40 ? -12 : 12);
  const heroAt = (x, z) => PROJECTS.some(p => (Math.abs(x - p.bx) < 7 && Math.abs(z - p.bz) < 8) || (p.vercel.length > 1 && Math.abs(x - p.bx) < 7 && Math.abs(z - annexZ(p)) < 3));
  const colliders = [];
  const heroSolids = []; // the hero towers as stacked tiers, so you can stand on each setback
  const inPark = (x, z) => Math.abs(x) < 13 && z > -86 && z < -46;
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
  const fm = new THREE.InstancedMesh(box, buildMat('#334466', false), fill.length);
  const fo = new THREE.InstancedMesh(box, lineMat(0.13), fill.length);
  const mtx = new THREE.Matrix4(), c = new THREE.Color();
  fill.forEach((b, i) => {
    mtx.compose(new THREE.Vector3(b[0], 0, b[1]), new THREE.Quaternion(), new THREE.Vector3(b[2], b[3], b[4]));
    fm.setMatrixAt(i, mtx); fo.setMatrixAt(i, mtx);
    fm.setColorAt(i, c.set(b[5]));
  });
  scene.add(fm, fo);

  // project buildings
  const heroes = [];
  const heroAnnex = [];
  const pickables = [];
  const glowPos = [], glowSize = [], glowCol = [];
  const doorGlowPos = [];
  for (const p of PROJECTS) {
    const g = new THREE.Group(); g.position.set(p.bx, 0, p.bz);
    const mat = buildMat(p.col, true, new THREE.Vector3(p.bx, 0, p.bz));
    const out = lineMat(0.16);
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
      const m = new THREE.Mesh(box, mat); m.scale.set(w, H * f, d); m.position.y = y;
      heroSolids.push([p.bx - w / 2, p.bx + w / 2, p.bz - d / 2, p.bz + d / 2, y, y + H * f]);
      const o = new THREE.Mesh(box, out); o.scale.copy(m.scale); o.position.y = y;
      m.userData.pid = p.id; pickables.push(m);
      g.add(m, o); y += H * f;
    }
    const gold = buildMat('#e0a93a', true);
    if (p.kind === 'spire' || p.kind === 'deco') {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(p.kind === 'spire' ? 2 : 2.6, p.kind === 'spire' ? 10 : 5, 4), gold);
      cone.rotation.y = Math.PI / 4; cone.position.y = y + (p.kind === 'spire' ? 5 : 2.5);
      cone.userData.pid = p.id; pickables.push(cone); g.add(cone);
      y += p.kind === 'spire' ? 10 : 5;
    } else if (p.kind === 'tower') {
      const ant = new THREE.Mesh(box, gold); ant.scale.set(.4, 7, .4); ant.position.y = y; g.add(ant); y += 7;
    } else if (p.kind === 'slab') {
      const top = new THREE.Mesh(box, gold); top.scale.set(4, 2.2, 3); top.position.y = y; g.add(top); y += 2.2;
    } else if (p.kind === 'site') {
      const mast = new THREE.Mesh(box, gold); mast.scale.set(.4, H + 12, .4); mast.position.set(2.6, 0, 2.6); g.add(mast);
      const jib = new THREE.Mesh(box, gold); jib.scale.set(14, .4, .4); jib.position.set(-1, H + 11, 2.6); g.add(jib);
      y = H + 12;
    }
    const [bw, bd] = tiers[0];
    { const hc = [p.bx - bw / 2, p.bx + bw / 2, p.bz - bd / 2, p.bz + bd / 2, y]; hc.hero = true; colliders.push(hc); }
    if (p.vercel.length > 1) {
      const az = annexZ(p) - p.bz;
      const am = buildMat(p.col, true, new THREE.Vector3(p.bx, 0, annexZ(p)));
      am.uniforms.uColor.value.lerp(new THREE.Color('#2c4675'), 0.35);
      const a = new THREE.Mesh(box, am); a.scale.set(6.8, H * 0.36, 3.4); a.position.z = az;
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
    heroes.push({ p, group: g, mat, top: y, hover: 0, bw, bd, tier1: H * tiers[0][2], doors, annex: p.vercel.length > 1 ? heroAnnex[heroAnnex.length - 1] : null });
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
  scene.add(tanks, tanksInk, roofs, legs);

  // traffic: cabs and cars driving the avenues, stopping for you
  const lanes = [];
  for (let k = -3; k <= 3; k++) for (const dir of [1, -1]) {
    const z0 = k === 0 ? -44 : -90, z1 = 74;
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
  const stMat = new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uScale: { value: 400 } }, vertexShader: STEAM_VS, fragmentShader: STEAM_FS, transparent: true, depthWrite: false });
  const steam = new THREE.Points(stG, stMat); steam.frustumCulled = false; scene.add(steam);

  // golden motes drifting around you
  const moN = low ? 60 : 170, moPos = [], moPh = [];
  for (let i = 0; i < moN; i++) { moPos.push((R() - 0.5) * 36, 0.4 + R() * 11, (R() - 0.5) * 36); moPh.push(R()); }
  const moG = new THREE.BufferGeometry();
  moG.setAttribute('position', new THREE.Float32BufferAttribute(moPos, 3));
  moG.setAttribute('aPhase', new THREE.Float32BufferAttribute(moPh, 1));
  const moMat = new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uCenter: { value: new THREE.Vector3() }, uScale: { value: 400 } }, vertexShader: MOTE_VS, fragmentShader: MOTE_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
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
    uniforms: { uTime: U.uTime, uScale: { value: 400 }, uMax: { value: 400 } },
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
    mtx.compose(new THREE.Vector3(-10 + R() * 20, 0, -82 + R() * 32), new THREE.Quaternion(), new THREE.Vector3(s, s * (0.9 + R() * 0.6), s));
    trees.setMatrixAt(i, mtx);
  }
  scene.add(trees);

  // the things I love: shops along the avenue up from the plaza, landmarks on the plaza
  const spots = [];
  const spin = { discs: [], clocks: [], cars: [], flames: [] };
  const add = (geo, color, x, y, z, sx = 1, sy = 1, sz = 1, opts) => {
    const m = new THREE.Mesh(geo, typeof color === 'string' ? paint(color, opts || { dab: 9 }) : color);
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); scene.add(m); return m;
  };
  const inked = (m, t = 0.012) => { m.add(new THREE.Mesh(m.geometry, inkFor(t))); return m; };
  const placeGlow = [], placeGlowS = [], placeGlowC = [];
  const pglow = (x, y, z, s, col) => { placeGlow.push(x, y, z); placeGlowS.push(s); placeGlowC.push(...col); };
  for (const pl of places) {
    if (pl.cx !== undefined) {
      const sx = Math.sign(pl.cx), fx = pl.cx - sx * 3.6, n = -sx, cx = pl.cx, cz = pl.cz, h = pl.h;
      const g = new THREE.Group(); g.position.set(cx, 0, cz);
      const bm = buildMat(new THREE.Color(pl.col).lerp(new THREE.Color('#2c4675'), 0.35).getStyle(), true);
      const m = new THREE.Mesh(box, bm); m.scale.set(7.2, h, 3.4);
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
  const pgG = new THREE.BufferGeometry();
  pgG.setAttribute('position', new THREE.Float32BufferAttribute(placeGlow, 3));
  const pgSize = new Float32Array(placeGlowS);
  pgG.setAttribute('aSize', new THREE.BufferAttribute(pgSize, 1).setUsage(THREE.DynamicDrawUsage));
  pgG.setAttribute('aCol', new THREE.Float32BufferAttribute(placeGlowC, 3));
  const placeGlows = new THREE.Points(pgG, glowMat); placeGlows.frustumCulled = false; scene.add(placeGlows);

  // building names, the way New York puts them up: a bronze plaque over each door,
  // a lit blade sign at the corner that reads down the avenue, and a big name on
  // the setback roof. The page draws the lettering on canvases; this paints them in.
  const SIGN_VS = `varying vec2 vUv; varying vec3 vWP; void main(){vUv=uv;vec4 wp=modelMatrix*vec4(position,1.);vWP=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}`;
  const SIGN_FS = `uniform sampler2D tMap; uniform float uLit; uniform float uTime; uniform float uSeed; varying vec2 vUv; varying vec3 vWP;
    ${NOISE}${FOG}
    void main(){
      vec4 t=texture2D(tMap,vUv); if(t.a<.06) discard;
      float dab=dabs(vUv*vec2(46.,16.)+uSeed*11.);
      float lum=dot(t.rgb,vec3(.299,.587,.114));
      vec3 c=t.rgb*(.86+.22*dab*(1.-smoothstep(.45,.8,lum)));
      float fl=1.-uLit*.06*step(.97,fract(sin(floor(uTime*7.+uSeed*40.))*43758.5));
      c*=mix(1.,1.35*fl,uLit*smoothstep(.35,.8,lum));
      gl_FragColor=vec4(fogIt(c,vWP),t.a);
    }`;
  const signGlows = [];
  function signMesh(canvas, w, h, lit, seed) {
    const tex = new THREE.CanvasTexture(canvas);
    if (!renderer.capabilities.isWebGL2) { tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; }
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
      uniforms: { tMap: { value: tex }, uLit: { value: lit }, uSeed: { value: seed }, uTime: U.uTime, uFog: U.uFog, uFogD: U.uFogD, uCam: U.uCam },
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

  // painterly post: scene -> Kuwahara -> smear and bristles
  let usePost = !low;
  const pr = renderer.getPixelRatio();
  const rtOpt = { depthBuffer: false };
  const rt = new THREE.WebGLRenderTarget(Math.round(width * pr), Math.round(height * pr), { samples: 4 });
  // the scene's depth, so a crisp figure drawn after the paint passes still hides behind walls
  const canDepth = renderer.capabilities.isWebGL2 || renderer.extensions.has('WEBGL_depth_texture');
  if (canDepth) rt.depthTexture = new THREE.DepthTexture(Math.round(width * pr), Math.round(height * pr));
  const rt2 = new THREE.WebGLRenderTarget(Math.round(width * pr), Math.round(height * pr), rtOpt);
  const res = new THREE.Vector2(width * pr, height * pr);
  const stepU = { value: Math.max(1, pr) };
  const kuwaMat = new THREE.ShaderMaterial({
    uniforms: { tScene: { value: rt.texture }, uRes: { value: res }, uStep: stepU },
    vertexShader: POST_VS, fragmentShader: KUWA_FS, depthTest: false, depthWrite: false,
  });
  const postMat = new THREE.ShaderMaterial({
    uniforms: { tScene: { value: rt2.texture }, uRes: { value: res }, uStep: stepU, uTime: U.uTime },
    vertexShader: POST_VS, fragmentShader: POST_FS, defines: { OCT: 2 }, depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), kuwaMat); quad.frustumCulled = false;
  const postScene = new THREE.Scene(); postScene.add(quad);
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  // strokes fade to a soft average when they get smaller than a few pixels
  scene.traverse((o) => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; ms.forEach((m) => { if (m.isShaderMaterial) { m.extensions = { ...(m.extensions || {}), derivatives: true }; m.defines = { ...(m.defines || {}), DERIV: 1 }; m.needsUpdate = true; } }); });

  function setSize(w, h) {
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const p = renderer.getPixelRatio();
    rt.setSize(Math.round(w * p), Math.round(h * p)); rt2.setSize(Math.round(w * p), Math.round(h * p)); res.set(w * p, h * p); stepU.value = Math.max(1, p);
    glowMat.uniforms.uScale.value = (h * p) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    stMat.uniforms.uScale.value = moMat.uniforms.uScale.value = glowMat.uniforms.uScale.value;
  }
  setSize(width, height);

  function update(dt, player) {
    if (!reduce) U.uTime.value += dt;
    if (player) moMat.uniforms.uCenter.value.copy(player);
    updateCars(reduce ? 0 : dt, player);
    let di = 0;
    for (const h of heroes) for (const d of h.doors) {
      d.open += (d.target - d.open) * Math.min(1, dt * (d.target > d.open ? 5 : 3));
      d.pivot.rotation.y = d.side * d.open * 1.75;
      dgSize[di++] = d.open * 5.5;
    }
    dgG.attributes.aSize.needsUpdate = true;
    sky.position.copy(camera.position);
    if (!reduce) {
      for (const d of spin.discs) d.rotation.x += dt * 1.6;
      const now = new Date(), hh = now.getHours() % 12 + now.getMinutes() / 60, mm = now.getMinutes() + now.getSeconds() / 60, ss = now.getSeconds() + now.getMilliseconds() / 1000;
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
  // objects kept out of the paint passes and drawn crisp on top (the toy hero)
  const crisp = [];
  const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  const crispU = { tDepth: { value: rt.depthTexture || null }, uRes: { value: res }, uOcc: { value: 0 }, uCam: U.uCam, uLight: U.uLight };
  const crispOn = canDepth || !!crispNoDepth; // without depth the figure would show through walls, so it stays painted
  function render() {
    if (usePost) {
      const vis = crisp.map((o) => { const v = o.visible; o.visible = false; return v; });
      renderer.setRenderTarget(rt); renderer.render(scene, camera);
      crisp.forEach((o, i) => { o.visible = vis[i]; });
      quad.material = kuwaMat; renderer.setRenderTarget(rt2); renderer.render(postScene, postCam);
      quad.material = postMat; renderer.setRenderTarget(null); renderer.render(postScene, postCam);
      if (crisp.length) {
        const ac = renderer.autoClear; renderer.autoClear = false; renderer.clearDepth(); crispU.uOcc.value = canDepth ? 1 : 0;
        for (const o of crisp) if (shown(o)) renderer.render(o, camera);
        renderer.autoClear = ac; crispU.uOcc.value = 0;
      }
    } else renderer.render(scene, camera);
  }
  // drop the post passes if the device can't keep up
  function setPost(on) { usePost = !!on; }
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
      uniforms: { tMap: { value: tex }, uFog: U.uFog, uFogD: U.uFogD, uCam: U.uCam },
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
  function setDoor(i, side, v) { for (const d of heroes[i].doors) if (side === 0 || d.side === side) d.target = v; }
  return { scene, camera, heroes, update, render, setSize, pick, paintGround, walkable, blocked, onIsland, floorAt, hitAt, getSolids, navGrid, setDoor, paint, inkFor, glowMat, setPost, crisp: crispOn ? crisp : null, crispU, addSigns, addPlaceArt, spots, anchor, THREE };
}
