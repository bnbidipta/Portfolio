// Pencil drawings for the lift and the case studies, one function each, drawn on a 1000 by 750 sheet.
const PAPER = '#f6eeda', LEAD = '#3b3a44', RED = '#c4482f', OCHRE = '#e0a93a', BLUE = '#5f86b8';

// a pencil: every line wobbles a little and is gone over twice
function pencil(g, seed = 3) {
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const wob = (n) => (rnd() - 0.5) * n;
  const line = (pts, { w = 5, c = LEAD, close = false, fill } = {}) => {
    const q = close ? [...pts, pts[0]] : pts;
    if (fill) { g.globalAlpha = 0.5; g.fillStyle = fill; g.beginPath(); q.forEach(([x, y], i) => (i ? g.lineTo(x + wob(6), y + wob(6)) : g.moveTo(x, y))); g.fill(); }
    g.strokeStyle = c;
    for (const a of [0.9, 0.4]) {
      g.globalAlpha = a; g.lineWidth = w * (a > 0.5 ? 1 : 0.6); g.beginPath();
      q.forEach(([x, y], i) => { if (!i) { g.moveTo(x + wob(3), y + wob(3)); return; } const p = q[i - 1]; g.quadraticCurveTo((p[0] + x) / 2 + wob(7), (p[1] + y) / 2 + wob(7), x + wob(3), y + wob(3)); });
      g.stroke();
    }
    g.globalAlpha = 1;
  };
  const box = (x, y, w, h, o) => line([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], { ...o, close: true });
  const ring = (x, y, r, o, ry = r) => line(Array.from({ length: 14 }, (_, i) => [x + Math.cos(i / 14 * 6.283) * r, y + Math.sin(i / 14 * 6.283) * ry]), { ...o, close: true });
  const hatch = (x, y, w, h, gap = 16, c = LEAD) => { for (let k = gap; k < w + h; k += gap) line([[x + Math.min(k, w), y + Math.max(0, k - w)], [x + Math.max(0, k - h), y + Math.min(k, h)]], { w: 2, c }); };
  const say = (t, x, y, size = 44, c = LEAD) => { g.fillStyle = c; g.font = `${size}px "Caveat Brush", cursive`; g.textAlign = 'center'; g.fillText(t, x, y); };
  const person = (x, y, s, c) => { ring(x, y - 92 * s, 20 * s, { w: 4 }); line([[x, y - 70 * s], [x - 24 * s, y - 24 * s], [x + 24 * s, y - 24 * s]], { w: 4, close: true, fill: c }); line([[x - 10 * s, y - 24 * s], [x - 12 * s, y]], { w: 4 }); line([[x + 10 * s, y - 24 * s], [x + 12 * s, y]], { w: 4 }); };
  const house = (x, y, w, h, o = {}) => { box(x, y, w, h, o); line([[x - w * 0.08, y], [x + w / 2, y - h * 0.55], [x + w * 1.08, y]], { ...o, close: true, fill: o.roof || RED }); };
  return { line, box, ring, hatch, say, person, house };
}

export const ART = {
  misfit({ line, box, hatch, say }) { // a loose note, and a plan whose last room will not fit
    line([[70, 150], [330, 110], [360, 430], [230, 470], [90, 440]], { close: true, fill: '#fff8c9' });
    for (let i = 0; i < 6; i++) line([[110, 195 + i * 42], [200, 180 + i * 42], [i === 5 ? 210 : 310, 188 + i * 40]], { w: 3 });
    say('“a big kitchen…”', 215, 560, 46);
    box(470, 190, 380, 330, { w: 8 }); line([[660, 190], [660, 380]]); line([[470, 380], [850, 380]]);
    box(760, 300, 170, 170, { c: RED, fill: '#f0b7a4', w: 7 }); hatch(760, 300, 170, 170, 26, RED); say('?', 845, 280, 100, RED);
  },
  family({ line, box, hatch, say, person }) { // the family on an empty 30 by 40 plot
    line([[130, 560], [330, 400], [860, 430], [780, 620]], { close: true, w: 7, fill: '#cfd9a6' });
    for (const [x, y] of [[130, 560], [330, 400], [860, 430], [780, 620]]) line([[x, y], [x, y - 46]], { w: 8, c: RED });
    person(400, 545, 1.5, BLUE); person(520, 550, 1.4, RED); person(610, 560, 0.95, OCHRE);
    say('30 ft', 600, 392, 42); say('40 ft', 175, 450, 42);
    for (const [x, h] of [[90, 190], [190, 260], [700, 230], [800, 170]]) { box(x, 370 - h, 86, h, { w: 3 }); hatch(x, 370 - h, 86, h, 40); }
  },
  layers({ line, say }) { // one house, pulled apart into its layers
    ['plan', 'structure', 'services', 'paint', 'quantities'].forEach((t, i) => {
      const y = 600 - i * 108, c = [BLUE, LEAD, '#5d9c74', RED, OCHRE][i];
      line([[230, y], [430, y - 74], [700, y - 40], [500, y + 40]], { close: true, w: 5, fill: c });
      if (i < 4) for (const x of [230, 700]) line([[x, y - (x > 500 ? 40 : 0)], [x, y - 60 - (x > 500 ? 40 : 0)]], { w: 2 });
      say(t, 830, y - 8, 44, c === OCHRE ? '#9a6d12' : c);
    });
    line([[395, 95], [470, 40], [560, 85]], { w: 7, c: RED });
  },
  reader({ line, box, ring, say, hatch }) { // words go in, a list comes out; the ruler stays with the solver
    ring(210, 210, 150, { fill: '#fff8c9' }, 100); line([[250, 300], [300, 370], [310, 285]], { w: 5 }); say('in your words', 210, 222, 48);
    line([[370, 230], [450, 270]], { w: 7 }); line([[425, 240], [450, 270], [412, 278]], { w: 7 });
    box(460, 210, 190, 170, { w: 7, fill: '#cfe0f2' }); say('AI', 555, 325, 92, BLUE);
    line([[660, 290], [740, 290]], { w: 7 }); line([[715, 268], [742, 290], [715, 312]], { w: 7 });
    box(755, 190, 150, 210, { fill: '#fff' }); for (let i = 0; i < 4; i++) { box(775, 215 + i * 45, 20, 20, { w: 3 }); line([[808, 226 + i * 45], [885, 226 + i * 45]], { w: 3 }); }
    box(300, 520, 520, 90, { w: 7, fill: '#f3d68c' }); for (let i = 1; i < 13; i++) line([[300 + i * 40, 520], [300 + i * 40, i % 3 ? 546 : 562]], { w: 3 });
    say('solver + rules only', 560, 598, 42); line([[180, 500], [280, 610]], { c: RED, w: 9 }); line([[280, 500], [180, 610]], { c: RED, w: 9 }); say('AI', 230, 575, 64, BLUE);
  },
  bench({ line, box, house, say, ring }) { // the house on a workbench, wired to its views
    box(150, 520, 660, 46, { w: 7, fill: '#c99a68' }); line([[210, 566], [200, 680]], { w: 8 }); line([[750, 566], [760, 680]], { w: 8 });
    house(370, 340, 230, 178, { w: 6, fill: '#f2e3c0' }); box(455, 425, 56, 93, { w: 5 }); box(395, 380, 40, 40, { w: 4 }); box(535, 380, 40, 40, { w: 4 });
    [['plan', 130, 190], ['3D', 300, 100], ['wiring', 500, 80], ['paint', 700, 110], ['costs', 860, 200]].forEach(([t, x, y], i) => {
      ring(x, y, 66, { fill: [BLUE, OCHRE, '#5d9c74', RED, '#b0679a'][i] }, 48); say(t, x, y + 14, 42); line([[x, y + 50], [(x + 485) / 2, 270], [485, 300]], { w: 3 });
    });
  },
  stack({ line, box, say }) { // a tall stack of plans, ticked, with a red pencil beside it
    for (let i = 0; i < 9; i++) line([[190 + (i % 3) * 8, 600 - i * 34], [330 + (i % 2) * 10, 548 - i * 34], [610 + (i % 3) * 6, 572 - i * 34], [480, 630 - i * 34]], { close: true, w: 4, fill: '#ffffff' });
    line([[300, 262], [370, 318], [520, 190]], { w: 18, c: '#4f9a63' });
    line([[720, 610], [790, 200], [832, 208], [762, 618]], { close: true, w: 6, fill: RED }); line([[720, 610], [728, 668], [762, 618]], { close: true, w: 5, fill: '#f3d68c' });
    say('500 synthetic briefs', 400, 700, 50);
  },
  // Ledger
  papers({ line, box, say, ring }) { // five loose papers, one book
    [['spending', 110, 110, RED], ['loans', 330, 70, BLUE], ['budgets', 560, 90, OCHRE], ['goals', 760, 150, '#5d9c74'], ['net worth', 150, 300, '#b0679a']].forEach(([t, x, y, c]) => { line([[x, y], [x + 170, y - 14], [x + 180, y + 110], [x + 8, y + 122]], { close: true, w: 4, fill: '#ffffff' }); say(t, x + 90, y + 68, 40, c); });
    for (const [x, y] of [[260, 240], [430, 200], [620, 215], [790, 280]]) line([[x, y], [(x + 520) / 2, y + 110], [520, 420]], { w: 3 });
    box(360, 440, 330, 230, { w: 8, fill: '#3f8f7c' }); line([[405, 440], [405, 670]], { w: 4 }); box(450, 490, 200, 80, { fill: '#fff', w: 4 }); say('₹ one place', 550, 545, 40);
  },
  year({ line, box, say, person }) { // the family, and a year that starts in April
    person(200, 600, 2, BLUE); person(340, 605, 1.8, RED); person(455, 610, 1.2, OCHRE);
    ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'].forEach((m, i) => { const x = 540 + (i % 3) * 125, y = 130 + Math.floor(i / 3) * 110; box(x, y, 115, 98, { w: 4, fill: i ? '#ffffff' : OCHRE }); say(m, x + 58, y + 62, 38); });
    line([[70, 180], [430, 180]], { w: 4 }); say('loan: not due yet', 250, 160, 44, RED);
  },
  tabs({ line, box, say, ring }) { // one app, six tabs
    box(200, 90, 600, 560, { w: 8, fill: '#ffffff' }); line([[200, 190], [800, 190]], { w: 5 });
    ['spend', 'loans', 'worth', 'budget', 'goals', 'ask'].forEach((t, i) => { const x = 250 + i * 100; say(t, x, 152, 34, i === 5 ? RED : LEAD); });
    for (const [x, h, c] of [[270, 120, RED], [360, 210, OCHRE], [450, 160, BLUE], [540, 260, '#5d9c74']]) box(x, 580 - h, 60, h, { w: 4, fill: c });
    ring(700, 420, 70, { w: 5, fill: OCHRE }); line([[700, 420], [700, 350]], { w: 4 }); line([[700, 420], [755, 460]], { w: 4 });
  },
  rows({ line, box, say, ring }) { // rows in, a total from code, and an honest gap
    for (let i = 0; i < 5; i++) { box(80, 150 + i * 74, 270, 60, { w: 4, fill: i % 2 ? '#ffffff' : '#cfe6d8' }); line([[105, 180 + i * 74], [220, 180 + i * 74]], { w: 3 }); say('₹', 310, 196 + i * 74, 38); } say('our own rows', 215, 580, 46);
    line([[370, 260], [470, 230]], { w: 7 }); line([[445, 218], [472, 230], [450, 254]], { w: 7 }); box(490, 160, 190, 130, { w: 7, fill: '#f3d68c' }); say('code = total', 585, 238, 36);
    line([[370, 400], [470, 440]], { w: 7 }); line([[440, 445], [472, 441], [456, 412]], { w: 7 }); box(490, 390, 190, 130, { w: 7, fill: '#cfe0f2' }); say('AI', 585, 485, 88, BLUE);
    line([[700, 455], [745, 455]], { w: 6 }); box(755, 370, 190, 170, { fill: '#ffffff' }); say('“loan rate', 850, 435, 36); say('is missing”', 850, 482, 36, RED);
  },
  lock({ line, box, say, ring }) { // a locked drawer for each table; the key stays with the server
    for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) { const x = 110 + k * 210, y = 150 + r * 150; box(x, y, 195, 135, { w: 5, fill: '#d8b98a' }); ring(x + 98, y + 58, 22, { w: 5, fill: OCHRE }); line([[x + 98, y + 70], [x + 98, y + 104]], { w: 8 }); }
    say('every table locked', 315, 655, 46); box(630, 130, 270, 200, { w: 7, fill: '#cfe6d8' }); say('server', 765, 180, 46); ring(715, 260, 28, { w: 7, fill: OCHRE }); line([[743, 260], [835, 260], [835, 288]], { w: 8 });
    box(630, 430, 270, 190, { w: 7, fill: '#ffffff' }); line([[630, 475], [900, 475]], { w: 4 }); say('browser', 765, 465, 34); say('no key here', 765, 560, 44, RED);
  },
  home({ line, house, person, say, box }) { // used at home, door shut to the public
    house(300, 300, 400, 300, { w: 8, fill: '#f2e3c0' }); box(455, 440, 90, 160, { w: 6, fill: '#3f8f7c' }); for (const x of [340, 590]) { box(x, 360, 75, 75, { w: 5, fill: '#ffe49a' }); line([[x + 38, 360], [x + 38, 435]], { w: 3 }); }
    person(170, 610, 1.6, BLUE); person(790, 610, 1.6, RED); person(880, 615, 1, OCHRE); line([[60, 612], [950, 612]], { w: 5 }); say('invite only', 500, 680, 50);
  },
  // OneRead
  pile({ line, box, say }) { // a tower of papers, and one small page
    for (let i = 0; i < 12; i++) { box(130 + (i * 37) % 40, 600 - i * 42, 330, 38, { w: 4, fill: i % 3 ? '#ffffff' : '#e8dcc0' }); line([[165 + (i * 37) % 40, 618 - i * 42], [420, 618 - i * 42]], { w: 2 }); }
    line([[500, 360], [610, 360]], { w: 9 }); line([[580, 332], [612, 360], [580, 388]], { w: 9 }); box(660, 240, 220, 270, { w: 6, fill: '#fff8c9' }); for (let i = 0; i < 3; i++) { box(690, 295 + i * 65, 16, 16, { w: 5, fill: RED }); line([[725, 303 + i * 65], [850, 303 + i * 65]], { w: 5 }); }
  },
  clock({ line, ring, box, say }) { // every 15 minutes, no AI
    ring(320, 340, 210, { w: 9, fill: '#ffffff' }); for (let i = 0; i < 12; i++) { const a = i / 6 * Math.PI; line([[320 + Math.cos(a) * 180, 340 + Math.sin(a) * 180], [320 + Math.cos(a) * 200, 340 + Math.sin(a) * 200]], { w: 6 }); }
    line([[320, 340], [320, 180], [410, 205], [462, 262], [480, 340]], { w: 3, close: true, fill: OCHRE }); line([[320, 340], [320, 185]], { w: 10 }); line([[320, 340], [440, 340]], { w: 10 }); say('15 minutes', 320, 625, 54);
    ['feed', 'feed', 'feed'].forEach((t, i) => { box(680, 170 + i * 130, 200, 90, { w: 5, fill: '#cfe0f2' }); say(t, 780, 228 + i * 130, 44); line([[670, 215 + i * 130], [560, 320 + i * 15]], { w: 4 }); }); say('no AI here', 780, 610, 46, RED);
  },
  bullets({ line, box, say, ring }) { // a long story through a small gate
    box(80, 130, 260, 420, { w: 6, fill: '#ffffff' }); for (let i = 0; i < 12; i++) line([[110, 175 + i * 30], [i % 4 === 3 ? 230 : 310, 175 + i * 30]], { w: 3 }); say('one story', 210, 610, 46);
    line([[350, 340], [430, 340]], { w: 7 }); box(440, 250, 170, 180, { w: 7, fill: '#cfe0f2' }); say('small AI', 525, 352, 46, BLUE); line([[620, 340], [690, 340]], { w: 7 }); line([[665, 318], [692, 340], [665, 362]], { w: 7 });
    for (let i = 0; i < 3; i++) { ring(735, 240 + i * 95, 13, { w: 6, fill: RED }); line([[770, 240 + i * 95], [920, 240 + i * 95]], { w: 6 }); } say('3 bullets,', 830, 520, 42); say('under 18 words', 830, 566, 42); say('no new facts', 830, 640, 46, RED);
  },
  deskart({ line, box, say, ring }) { // a desk with the whole job on it
    line([[70, 560], [930, 560]], { w: 9 }); line([[150, 560], [130, 700]], { w: 8 }); line([[850, 560], [870, 700]], { w: 8 });
    box(330, 230, 340, 230, { w: 8, fill: '#ffffff' }); line([[500, 460], [500, 556]], { w: 12 }); line([[420, 556], [580, 556]], { w: 9 }); for (let i = 0; i < 3; i++) { box(360, 262 + i * 62, 60, 46, { w: 3, fill: [OCHRE, BLUE, '#b0679a'][i] }); line([[440, 275 + i * 62], [635, 275 + i * 62]], { w: 4 }); line([[440, 297 + i * 62], [570, 297 + i * 62]], { w: 3 }); }
    line([[130, 555], [170, 400], [260, 420], [230, 555]], { close: true, w: 5, fill: '#fff8c9' }); say('plan', 200, 495, 42); ring(790, 500, 44, { w: 6, fill: RED }, 52); line([[832, 480], [868, 500], [834, 524]], { w: 6 }); say('product, design, build', 500, 150, 56);
  },
  key({ line, ring, box, say }) { // the key has to move from the browser to the server
    box(90, 220, 300, 260, { w: 7, fill: '#ffffff' }); line([[90, 275], [390, 275]], { w: 4 }); say('browser', 240, 262, 36); ring(180, 380, 34, { w: 8, fill: OCHRE }); line([[214, 380], [320, 380], [320, 415]], { w: 9 }); line([[285, 380], [285, 408]], { w: 8 });
    for (let i = 0; i < 5; i++) line([[420 + i * 38, 350], [442 + i * 38, 350]], { w: 8, c: RED }); line([[585, 322], [622, 350], [585, 378]], { w: 9, c: RED }); say('next', 515, 310, 50, RED);
    for (let i = 0; i < 3; i++) { box(650, 220 + i * 90, 260, 78, { w: 6, fill: '#cfe6d8' }); ring(690, 259 + i * 90, 10, { w: 4, fill: '#5d9c74' }); } say('server', 780, 545, 48); say('before wider use', 500, 660, 50);
  },
  // Overtone
  overlay({ line, box, say, ring }) { // a small strip of words over a busy screen
    box(130, 100, 740, 460, { w: 9, fill: '#ffffff' }); box(170, 140, 300, 260, { w: 4, fill: '#cfe0f2' }); box(500, 140, 330, 130, { w: 4, fill: '#f3d68c' }); box(500, 295, 330, 105, { w: 4, fill: '#e9c6dc' }); line([[500, 560], [500, 630]], { w: 14 }); line([[380, 636], [620, 636]], { w: 10 });
    box(270, 430, 460, 100, { w: 8, fill: '#c4643a' }); say('♪ the line being sung ♪', 500, 495, 46, '#2c2320');
  },
  letters({ line, box, say }) { // one line, three ways to read it
    [['गाना', '#ffffff', 'as sung'], ['gaana', '#f3d68c', 'Roman letters'], ['song', '#cfe0f2', 'English']].forEach(([t, c, n], i) => { const y = 110 + i * 190; box(130, y, 380, 140, { w: 6, fill: c }); say(t, 320, y + 96, 86); line([[530, y + 70], [600, y + 70]], { w: 5 }); say(n, 750, y + 86, 50, RED); });
  },
  nomodel({ line, box, say, ring }) { // no model, on purpose
    ring(330, 340, 190, { w: 9, fill: '#ffffff' }); say('AI', 330, 400, 170, BLUE); line([[190, 480], [470, 200]], { w: 20, c: RED }); [['product', 200], ['design', 340], ['build', 480]].forEach(([t, y]) => { box(620, y - 50, 70, 70, { w: 6, fill: '#cfe6d8' }); line([[634, y - 18], [655, y + 4], [700, y - 60]], { w: 9, c: '#4f9a63' }); say(t, 810, y + 4, 60); }); say('none, on purpose', 330, 630, 52);
  },
  scale({ line, box, say }) { // a feather against a crate
    line([[500, 620], [500, 180]], { w: 10 }); line([[380, 630], [620, 630]], { w: 10 }); line([[200, 130], [500, 190], [800, 260]], { w: 9 });
    for (const [x, y] of [[200, 130], [800, 260]]) { line([[x, y], [x - 90, y + 150]], { w: 3 }); line([[x, y], [x + 90, y + 150]], { w: 3 }); line([[x - 110, y + 150], [x + 110, y + 150]], { w: 8 }); }
    box(172, 224, 56, 54, { w: 6, fill: '#c4643a' }); say('under 2 MB', 200, 350, 46); box(700, 260, 200, 148, { w: 7, fill: '#c99a68' }); line([[700, 260], [900, 408]], { w: 4 }); line([[900, 260], [700, 408]], { w: 4 }); say('150 to 300 MB', 800, 480, 46); 
  },
  sources({ line, box, say, ring }) { // four places to look, then a nudge
    for (let i = 0; i < 4; i++) { box(90, 120 + i * 118, 210, 92, { w: 5, fill: ['#cfe0f2', '#f3d68c', '#cfe6d8', '#e9c6dc'][i] }); say(`source ${i + 1}`, 195, 178 + i * 118, 42); line([[310, 166 + i * 118], [470, 300]], { w: 4 }); }
    box(480, 190, 420, 220, { w: 7, fill: '#ffffff' }); for (let i = 0; i < 3; i++) line([[520, 245 + i * 55], [i === 1 ? 850 : 760, 245 + i * 55]], { w: i === 1 ? 12 : 4, c: i === 1 ? '#c4643a' : LEAD });
    line([[500, 540], [880, 540]], { w: 6 }); ring(650, 540, 26, { w: 6, fill: OCHRE }); line([[590, 500], [560, 540], [590, 580]], { w: 6 }); line([[790, 500], [820, 540], [790, 580]], { w: 6 }); say('nudge the sync', 690, 650, 48);
  },
  release({ line, box, say, ring }) { // an open box with the code showing
    box(280, 340, 440, 260, { w: 8, fill: '#c99a68' }); line([[280, 340], [180, 250], [420, 230], [500, 340]], { w: 7 }); line([[720, 340], [820, 250], [580, 230], [500, 340]], { w: 7 }); say('MIT', 500, 500, 100);
    say('{ }', 380, 200, 90, BLUE); say('♪', 510, 160, 100, RED); say('.exe', 640, 200, 70, '#5d9c74'); say('free to download, read and change', 500, 680, 48);
  },
  // MyOutfits
  closet({ line, box, say }) { // a rail of your own clothes
    line([[110, 160], [890, 160]], { w: 10 }); [['#5f8fd0', 180], [RED, 330], [OCHRE, 480], ['#5d9c74', 630], ['#b0679a', 780]].forEach(([c, x], i) => { line([[x, 160], [x, 200], [x - 62, 245], [x + 62, 245], [x, 200]], { w: 4 }); if (i % 2) line([[x - 45, 245], [x + 45, 245], [x + 78, 520], [x - 78, 520]], { close: true, w: 5, fill: c }); else line([[x - 62, 245], [x + 62, 245], [x + 90, 330], [x + 55, 345], [x + 52, 480], [x - 52, 480], [x - 55, 345], [x - 90, 330]], { close: true, w: 5, fill: c }); }); say('already yours', 500, 640, 60);
  },
  phoneart({ line, box, say }) { // the closet on a phone, a week of outfits
    box(120, 90, 300, 570, { w: 9, fill: '#ffffff' }); line([[230, 118], [310, 118]], { w: 6 }); for (let r = 0; r < 4; r++) for (let k = 0; k < 2; k++) box(150 + k * 125, 155 + r * 118, 112, 104, { w: 4, fill: [BLUE, RED, OCHRE, '#5d9c74', '#b0679a'][(r * 2 + k) % 5] });
    'MTWTFSS'.split('').forEach((d, i) => { const x = 500 + (i % 4) * 108, y = 220 + Math.floor(i / 4) * 170; box(x, y, 96, 140, { w: 4, fill: i % 2 ? '#ffffff' : '#cfe0f2' }); say(d, x + 48, y + 46, 40); line([[x + 28, y + 70], [x + 68, y + 70], [x + 76, y + 122], [x + 20, y + 122]], { close: true, w: 3, fill: [RED, BLUE, OCHRE][i % 3] }); }); say('outfit calendar', 710, 610, 50);
  },
  wheel({ line, box, say, ring }) { // 60, 30, 10
    ring(270, 330, 180, { w: 8 }); ['#d9573f', OCHRE, '#f0dc6a', '#5d9c74', BLUE, '#b0679a'].forEach((c, i) => { const a = i / 3 * Math.PI, b = a + Math.PI / 3; line([[270, 330], [270 + Math.cos(a) * 172, 330 + Math.sin(a) * 172], [270 + Math.cos((a + b) / 2) * 176, 330 + Math.sin((a + b) / 2) * 176], [270 + Math.cos(b) * 172, 330 + Math.sin(b) * 172]], { close: true, w: 4, fill: c }); });
    [[60, BLUE, 300], [30, '#f2e3c0', 160], [10, RED, 60]].reduce((y, [n, c, h]) => { box(600, y, 170, h, { w: 6, fill: c }); say(`${n}%`, 855, y + h / 2 + 18, 58); return y + h; }, 90); say('rules first, with a reason', 500, 700, 54);
  },
  locker({ line, box, say, ring }) { // photos locked on the phone
    box(330, 80, 340, 580, { w: 9, fill: '#ffffff' }); box(390, 330, 220, 190, { w: 8, fill: OCHRE }); line([[430, 330], [430, 250], [500, 205], [570, 250], [570, 330]], { w: 12 }); ring(500, 405, 24, { w: 6, fill: LEAD }); line([[500, 420], [500, 475]], { w: 12 });
    for (const [x, y, c] of [[110, 180, BLUE], [130, 400, RED], [750, 200, '#5d9c74'], [730, 420, '#b0679a']]) { box(x, y, 140, 110, { w: 5, fill: '#ffffff' }); line([[x + 15, y + 92], [x + 60, y + 40], [x + 85, y + 66], [x + 105, y + 50], [x + 128, y + 92]], { w: 4, fill: c }); } say('stays on the phone', 500, 715, 46);
  },
  mock({ line, box, say, person }) { // the working part, and the painted backdrop
    box(90, 130, 340, 420, { w: 8, fill: '#ffffff' }); person(260, 480, 2.6, BLUE); line([[350, 480], [372, 505], [412, 440]], { w: 14, c: '#4f9a63' }); say('works', 260, 620, 56, '#3f7a50');
    for (let i = 0; i < 12; i++) { const x = 560 + (i % 6) * 58; line([[x, i < 6 ? 130 : 550], [x + 34, i < 6 ? 130 : 550]], { w: 7 }); } for (let i = 0; i < 7; i++) for (const x of [560, 890]) line([[x, 140 + i * 60], [x, 175 + i * 60]], { w: 7 }); say('try-on', 725, 300, 66, RED); say('auto-tags', 725, 390, 66, RED); say('sample results', 725, 620, 50);
  },
};

export function artCanvas(name, seed = 1) {
  const c = document.createElement('canvas'); c.width = 1000; c.height = 750;
  const g = c.getContext('2d'); if (!g) return null;
  g.fillStyle = PAPER; g.fillRect(0, 0, 1000, 750); g.lineCap = g.lineJoin = 'round';
  g.fillStyle = 'rgba(120,90,50,.05)'; for (let i = 0; i < 240; i++) g.fillRect((i * 397) % 1000, (i * 211) % 750, 3, 3);
  const p = pencil(g, seed + 3); (ART[name] || (() => {}))(p);
  p.box(14, 14, 972, 722, { w: 6 });
  return c;
}
