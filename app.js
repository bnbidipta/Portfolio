import { ICONS } from './icons.js';
{
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
// Everything moves, and the opening plays, for everyone. Movement can be switched off under Time of day, and stays off on this device.
const MOTION_KEY = 'painted-city-movement'; let reduce = false; try { reduce = localStorage.getItem(MOTION_KEY) === 'off'; } catch (e) {}
function setMotion(on, keep = true) { reduce = !on; document.body.classList.toggle('moving', on); document.body.classList.toggle('still', !on); $('motionBtn').textContent = on ? 'Movement: on' : 'Movement: off'; $('motionBtn').setAttribute('aria-pressed', String(on)); if (keep) try { localStorage.setItem(MOTION_KEY, on ? 'on' : 'off'); } catch (e) {} }
setMotion(!reduce, false); $('motionBtn').addEventListener('click', () => { setMotion(reduce); W?.motion(!reduce); });
const touch = matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('touch', touch);
// phones: the map folds into a button at the top so the street stays in view
function setMap(open) { document.body.classList.toggle('mapOpen', open); $('mapBtn').setAttribute('aria-expanded', String(open)); }
$('mapBtn').addEventListener('click', () => setMap(!document.body.classList.contains('mapOpen')));
const compact = matchMedia('(max-width: 640px), (max-height: 500px)');
const low = touch || innerWidth < 720 || (navigator.hardwareConcurrency || 8) < 4; // others start full and step down if they can't keep up
const letters = (el, text) => { el.innerHTML = [...text].map((ch, i) => ch === ' ' ? ' ' : `<span class="ch" style="--i:${i}">${esc(ch)}</span>`).join(''); };
letters($('title'), 'Bidipta Nandan');
let ABOUT = { draft: true }, CASES = {}, SECTIONS = [], FLOORS = {};
const filled = (v) => v !== null && v !== undefined && v !== '';
const liveLabel = (u) => (u.startsWith('https://github.com/') ? 'View on GitHub' : 'Try it live');
function linkOk(u) { return typeof u === 'string' && /^https:\/\//.test(u); }
function contactHTML() {
  const out = [];
  const one = (label, href, todo) => { if (href) out.push(`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer" aria-label="${label}" title="${label}">${ICONS[label]}</a>`); else if (ABOUT.draft) out.push(`<span class="todo" title="${esc(todo)}">${label} (to add)</span>`); };
  one('CV', linkOk(ABOUT.cv) ? ABOUT.cv : '', 'Add a link to your CV');
  one('GitHub', linkOk(ABOUT.github) ? ABOUT.github : '', 'Add your GitHub link');
  one('LinkedIn', linkOk(ABOUT.linkedin) ? ABOUT.linkedin : '', 'Add your LinkedIn link');
  const em = typeof ABOUT.email === 'string' && /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(ABOUT.email) ? 'mailto:' + ABOUT.email : '';
  if (em) out.push(`<a href="${esc(em)}" aria-label="Email" title="Email">${ICONS.Email}</a>`); else if (ABOUT.draft) out.push('<span class="todo">Email (to add)</span>');
  return out.join('');
}
function applyAbout() {
  if (ABOUT.name) { letters($('title'), ABOUT.name); $('title').setAttribute('aria-label', ABOUT.name); $('workTitle').textContent = ABOUT.name + '’s work'; }
  if (ABOUT.role) $('role').textContent = ABOUT.role;
  if (ABOUT.name || ABOUT.role) document.title = [ABOUT.name, ABOUT.role && ABOUT.role + ' portfolio'].filter(Boolean).join(' · ');
  if (ABOUT.headline) $('headline').textContent = ABOUT.headline;
  if (ABOUT.proof) $('proof').textContent = ABOUT.proof;
  $('contactTop').innerHTML = contactHTML(); $('contactWork').innerHTML = contactHTML();
}
const caseOf = (p) => CASES[p.id] || null;
const resultOf = (p) => { const c = caseOf(p); return c ? `${c.metric || c.title}. ${c.status}.` : p.line; };
function toFill(cs) { if (!cs) return 0; let n = SECTIONS.filter(([k]) => !filled(cs[k])).length; for (const k of ['role', 'ai', 'metric']) if (!filled(cs[k])) n++; return n; }
function renderWork() {
  $('workLead').textContent = [ABOUT.headline, ABOUT.proof].filter(Boolean).join(' ') + ' Each case study starts with the brief, what I did, the key decision and what happened.';
  const list = PROJECTS.map((p, i) => [p, i]).filter(([p]) => caseOf(p));
  $('workItems').innerHTML = list.map(([p, i], k) => {
    const cs = caseOf(p), left = toFill(cs);
    const meta = [['AI used', cs.ai], ['Result', cs.metric], ['My role', cs.role]].filter(([, v]) => filled(v) || ABOUT.draft)
      .map(([l, v]) => `<span><b>${l}:</b> ${filled(v) ? esc(v) : '<i>to add</i>'}</span>`).join('');
    const live = p.live && linkOk(p.live) ? `<a class="btn ghostish" href="${esc(p.live)}" target="_blank" rel="noopener noreferrer">${liveLabel(p.live)}</a>` : '';
    return `${k === LEAD ? '<li class="more"><h3>More builds</h3></li>' : ''}<li style="--i:${k};--c:${esc(p.col)}"><h3><small>${esc(p.name)}</small>${esc(cs.title || p.name)}</h3><p>${esc(filled(cs.brief) ? cs.brief : p.line)}</p><div class="meta">${meta}</div>
      <div class="row"><button data-i="${i}">Read the case study</button><a class="btn ghostish" href="/work/${p.id}/">Full write-up</a>${live}</div>${ABOUT.draft && left ? `<p class="left">${left} parts still to write</p>` : ''}</li>`;
  }).join('');
  $('workNote').textContent = ABOUT.draft ? 'Draft preview. Parts marked "to add" are waiting for your words, and only show while this is a draft.' : '';
}
const LEAD = 3; // the work list leads with this many; the rest sit under More builds
let workOpen = false, pageFromWork = false;
function openWork() {
  $('done').hidden = true;
  if (W) W.skip();
  if (PROJECTS.length) renderWork(); // before that, the page's own list is already there
  workOpen = true; const w = $('work'); w.hidden = true; void w.offsetWidth; w.hidden = false; w.scrollTop = 0;
  ($('wX').offsetParent ? $('wX') : $('closeWork')).focus({ preventScroll: true });
  if (location.hash !== '#work') { try { history.replaceState(null, '', '#work'); } catch (e) {} }
}
function closeWork() {
  if (!workOpen || document.body.classList.contains('flat')) return; workOpen = false; $('work').hidden = true;
  if (location.hash === '#work') { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
}
$('workItems').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-i]'); if (!b) return;
  const i = +b.dataset.i;
  if (!document.body.classList.contains('flat')) { closeWork(); pageFromWork = true; }
  if (W) W.jump(i); showPage(i); // straight to the page, no walk
});
$('workBtn').addEventListener('click', openWork);
$('closeWork').addEventListener('click', closeWork);
$('wX').addEventListener('click', closeWork);
$('work').addEventListener('click', (e) => { if (e.target.id === 'work') closeWork(); });
let PROJECTS = [];
let W = null; // the 3D world, when it runs
let cur = -1, pageOpen = null, near = -1, busy = '';
let PLACES = [], spotOpen = -1, nearP = -1;

// buildings visited, kept on this device
const seen = new Set();
try { (JSON.parse(localStorage.getItem('painted-city-seen') || '[]')).forEach((id) => { if (typeof id === 'string') seen.add(id); }); } catch (e) {}
const shipped = (p) => p.vercel.length > 0 || !!p.ship;
const builds = () => PROJECTS.filter(shipped);
function setCount() {
  const list = builds(), n = list.filter((p) => seen.has(p.id)).length, t = list.length;
  $('count').textContent = n === t ? `All ${t} builds visited` : `${n} of ${t} builds visited`;
  $('stars').innerHTML = list.map((p) => `<i class="${seen.has(p.id) ? 'on' : ''}">&#9733;</i>`).join('');
  $('mapCount').textContent = `${n}/${t}\u2605`;
}
function markSeen(p) {
  if (!shipped(p) || seen.has(p.id)) return false;
  seen.add(p.id);
  try { localStorage.setItem('painted-city-seen', JSON.stringify([...seen])); } catch (e) {}
  setCount();
  return builds().every((b) => seen.has(b.id));
}
const walkDone = () => { if (W) W.owe(); else showEnd(); }; // every tower coloured: the ending plays as soon as you're back on the street
let toastT = 0;
function toast(msg) {
  const t = $('toast'); t.hidden = true; void t.offsetWidth;
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 4200);
}

function paintBand(p) {
  return `repeating-linear-gradient(115deg, ${p.col}ee 0 14px, ${p.col}aa 14px 22px, #f2c23055 22px 25px, ${p.col}cc 25px 40px),
    radial-gradient(circle at 82% 30%, #fff3c4 0 18px, #f2c23088 19px 40px, transparent 41px),
    linear-gradient(#123a8a, #0b1a3f)`;
}

function renderList() {
  $('listItems').innerHTML = PROJECTS.map((p, i) =>
    `<li style="--i:${i}"><button data-i="${i}"><i style="background:${esc(p.col)}">${seen.has(p.id) ? '&#9733;' : ''}</i><div><b>${esc(p.name)}</b><span>${esc(p.line)}${p.deployed ? ` · last shipped ${esc(p.deployed)}` : ''}</span></div></button></li>`).join('');
}
function renderLoves() {
  $('loveItems').innerHTML = PLACES.map((pl, j) =>
    `<li style="--i:${PROJECTS.length + j}"><button data-j="${j}"><i style="background:${esc(pl.col)}"></i><div><b>${esc(pl.name)}</b><span>${esc(pl.line)}</span></div></button></li>`).join('');
}
$('loveItems').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-j]'); if (!b) return;
  closeList(); if (W) W.visitPlace(+b.dataset.j, true); else showSpot(+b.dataset.j);
});
function showSpot(j) {
  const pl = PLACES[j]; if (!pl) return;
  spotOpen = j;
  letters($('sName'), pl.name); $('sName').setAttribute('aria-label', pl.name);
  $('sLine').textContent = pl.line; $('sAbout').textContent = pl.about;
  $('sTags').innerHTML = pl.items.map((t) => `<li>${esc(t)}</li>`).join('');
  $('sPaint').style.setProperty('--band', paintBand(pl));
  const sp = $('spot'); sp.hidden = true; void sp.offsetWidth; sp.hidden = false; sp.scrollTop = 0; $('sX').focus({ preventScroll: true });
}
function hideSpot() { if (spotOpen < 0) return; spotOpen = -1; $('spot').hidden = true; }
$('sBack').addEventListener('click', hideSpot);
$('sX').addEventListener('click', hideSpot);
$('sNext').addEventListener('click', () => { const n = (spotOpen + 1) % PLACES.length; hideSpot(); if (W) W.visitPlace(n, true); else showSpot(n); });
$('spot').addEventListener('click', (e) => { if (e.target.id === 'spot') hideSpot(); });
$('listItems').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-i]'); if (!b) return;
  closeList(); goIn(+b.dataset.i, true);
});
function openList() { renderList(); renderLoves(); $('list').hidden = false; $('closeList').focus(); }
function closeList() { $('list').hidden = true; }
$('listBtn').addEventListener('click', openList);
$('listBtn2').addEventListener('click', () => { setMap(false); openWork(); });
$('closeList').addEventListener('click', closeList);
$('list').addEventListener('click', (e) => { if (e.target.id === 'list') closeList(); });

// sound: off until the visitor asks, and never before a click
const SOUND_KEY = 'painted-city-sound';
let music = null;
function setSound() {
  const on = music.toggle();
  $('soundBtn').setAttribute('aria-pressed', on);
  try { localStorage.setItem(SOUND_KEY, on ? '1' : ''); } catch (e) {}
}
import('./music.js').then((m) => {
  music = m.createMusic(() => new (window.AudioContext || window.webkitAudioContext)());
  $('soundBtn').addEventListener('click', (e) => { setSound(); if (e.detail) $('soundBtn').blur(); });
  let wanted = false;
  try { wanted = localStorage.getItem(SOUND_KEY) === '1'; } catch (e) {}
  if (wanted) addEventListener('pointerup', (e) => { if (!music.on && !e.target.closest('#soundBtn')) setSound(); }, { once: true });
}).catch(() => { $('soundBtn').hidden = true; });
document.addEventListener('visibilitychange', () => music?.visible(!document.hidden));
// transitions are a bonus: everything opens without them
let anim = null;
import('./vendor/anime-5.1.0.esm.min.js').then((m) => { anim = m; document.body.dataset.anim = 'on'; }).catch(() => {});
function showPage(i) {
  const p = PROJECTS[i]; pageOpen = i; cur = i; setCard();
  letters($('pName'), p.name); $('pName').setAttribute('aria-label', p.name);
  $('pLine').textContent = caseOf(p)?.title || p.line;
  const cs = caseOf(p);
  if (cs) {
    const g = [['My role', cs.role], ['AI used', cs.ai], ['Result', cs.metric], ['Status', cs.status]].filter(([, v]) => filled(v) || ABOUT.draft);
    $('pGlance').innerHTML = g.map(([l, v]) => `<div><dt>${l}</dt><dd class="${filled(v) ? '' : 'todo'}">${filled(v) ? esc(v) : 'To add'}</dd></div>`).join('');
    $('pGlance').hidden = !g.length;
    const art = (FLOORS[p.id] || []).find((f) => f.title === 'The key decision')?.art;
    if (art) import('./art.js').then((m) => { const c = pageOpen === i && m.artCanvas(art), s = $('pCase').querySelector('[data-k=decision]'); if (c && s && !s.querySelector('canvas')) { c.setAttribute('aria-hidden', 'true'); s.append(c); } }).catch(() => {});
    $('pCase').innerHTML = SECTIONS.filter(([k]) => filled(cs[k]) || ABOUT.draft).map(([k, h, hint]) =>
      `<section data-k="${k}" class="${filled(cs[k]) ? 'done' : ''}"><h3>${esc(h)}</h3><p class="${filled(cs[k]) ? '' : 'todo'}">${filled(cs[k]) ? esc(cs[k]) : 'To write: ' + esc(hint)}</p></section>`).join('');
  } else {
    $('pGlance').hidden = true;
    $('pCase').innerHTML = `<p>${esc(p.about)}</p>`;
  }
  $('pTags').innerHTML = p.tags.map((t) => `<li>${esc(t)}</li>`).join('');
  $('pPaint').style.setProperty('--band', paintBand(p));
  const badge = $('pBadge');
  badge.hidden = !shipped(p); badge.textContent = seen.has(p.id) ? 'Visited before' : 'New visit';
  if (p.vercel.length) {
    $('pFacts').innerHTML = `<h3>Build facts</h3>
      <dt>Vercel project${p.vercel.length > 1 ? 's' : ''}</dt><dd>${p.vercel.map(esc).join(' and ')}</dd>
      <dt>Built with</dt><dd>${esc(p.framework)}</dd>
      <dt>Last shipped</dt><dd>${esc(p.deployed)}</dd>`;
    $('pFacts').hidden = false;
  } else if (p.ship) {
    $('pFacts').innerHTML = `<h3>Build facts</h3>
      <dt>Shipped on</dt><dd>${esc(p.ship.where)}</dd>
      <dt>Built with</dt><dd>${esc(p.ship.framework)}</dd>`;
    $('pFacts').hidden = false;
  } else $('pFacts').hidden = true;
  const live = $('pLive');
  if (p.live && /^https:\/\//.test(p.live)) { live.href = p.live; live.textContent = liveLabel(p.live); live.hidden = false; } else { live.removeAttribute('href'); live.hidden = true; }
  $('pNote').textContent = !ABOUT.draft ? '' : cs ? 'Draft case study. Only what your code and docs show is written; the rest waits for your words.'
    : p.placeholder && p.vercel.length ? 'Placeholder text. Send me a line or two about this project.' : '';
  // restart the entrance animations
  const pg = $('page'); pg.hidden = true; void pg.offsetWidth; pg.hidden = false;
  pg.scrollTop = 0; $('pX').focus({ preventScroll: true });
  if (anim && !reduce) anim.animate(pg.querySelectorAll('#pGlance > div, #pCase > section'), { opacity: [0, 1], translateY: [14, 0], delay: anim.stagger(60), duration: 300, ease: 'outCubic' });
  if (location.hash !== '#' + p.id) { try { history.replaceState(null, '', '#' + p.id); } catch (e) {} }
  if (markSeen(p)) walkDone();
  if (W) W.refreshSeen();
}
function hidePage(then) {
  if (pageOpen === null) return;
  const i = pageOpen; pageOpen = null;
  $('page').hidden = true;
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  if (!then && W && W.riding()) { $('lCase').focus({ preventScroll: true }); return; } // back to the roof
  if (pageFromWork && !then) { pageFromWork = false; if (W) W.back(i); else $('fade').style.opacity = 0; openWork(); return; }
  pageFromWork = false;
  if (W) W.back(i, then); else $('fade').style.opacity = 0;
}
$('pBack').addEventListener('click', () => hidePage());
$('pX').addEventListener('click', () => hidePage());
$('pNext').addEventListener('click', () => {
  const n = (pageOpen + 1) % PROJECTS.length;
  if (pageFromWork || document.body.classList.contains('flat')) { if (W) W.jump(n); showPage(n); return; }
  hidePage(() => { cur = n; setCard(true); W && W.visit(n); });
});
$('page').addEventListener('click', (e) => { if (e.target.id === 'page') hidePage(); });

// the placeholder is last, so the tour is everything before it
const tourLength = () => PROJECTS.filter((p) => !p.placeholder).length;
function setCard(anim) {
  const card = $('card');
  let name, line, btn;
  if (busy === 'entering') { name = 'Opening the door'; line = PROJECTS[cur] ? PROJECTS[cur].name : ''; btn = 'Step inside'; }
  else if (near >= 0) { const p = PROJECTS[near]; name = `At ${p.name}'s door`; line = touch ? 'Tap Step inside to go in' : 'Press E or Step inside to go in'; btn = 'Step inside'; }
  else if (nearP >= 0 && PLACES[nearP]) { const pl = PLACES[nearP]; name = `At ${pl.name}`; line = pl.line; btn = 'Look inside'; }
  else if (cur >= 0) { const p = PROJECTS[cur], result = CASES[p.id]?.metric; name = p.name; line = (p.placeholder ? '' : `${cur + 1} of ${tourLength()} · `) + p.line + (result ? ` · ${result}` : ''); btn = 'Step inside'; }
  else return;
  $('cardName').dataset.n = near < 0 && nearP < 0 && cur >= 0 && cur < tourLength() ? `${cur + 1}/${tourLength()}` : '';
  $('next').textContent = cur >= 0 ? 'Next ›' : '›';
  $('done').hidden = true;
  card.classList.toggle('near', near >= 0 || nearP >= 0);
  if ($('cardName').textContent !== name) {
    $('cardName').textContent = name; $('cardLine').textContent = line;
    if (anim !== false && !reduce) { card.classList.remove('swap'); void card.offsetWidth; card.classList.add('swap'); }
  } else $('cardLine').textContent = line;
  $('enter').textContent = btn;
}
function goIn(i, fast) { if (W && PROJECTS[i].placeholder) W.finale(); else if (W) W.goIn(i, fast); else showPage(i); }
$('enter').addEventListener('click', () => {
  if (near >= 0) goIn(near);
  else if (nearP >= 0) showSpot(nearP);
  else if (cur < 0) { cur = 0; setCard(); W && W.visit(0); }
  else goIn(cur);
});
let endShown = false; // once per loop of the tour
function step(by) {
  if (W && W.atDoor()) return; // let the door scene finish
  const n = tourLength();
  if (by > 0 && cur === n - 1 && !endShown) { endShown = true; if (W) W.finale(); else showEnd(); return; }
  cur = cur < 0 || cur >= n ? (by > 0 ? 0 : n - 1) : (cur + by + n) % n; if (cur === 0) endShown = false; setCard(); W && W.visit(cur);
}
$('next').addEventListener('click', () => step(1));
$('prev').addEventListener('click', () => step(-1));
function showEnd() {
  $('doneText').textContent = builds().every((b) => seen.has(b.id)) ? 'You coloured in the whole city. One plot is still empty.' : 'That is the tour. One plot is still empty.';
  $('doneContacts').innerHTML = contactHTML(); $('idea').value = ''; ideaLink(); $('done').hidden = false; $(touch ? 'keepExploring' : 'idea').focus({ preventScroll: true });
}
// the idea never leaves the page unless the visitor sends it, from their own email
function ideaLink() {
  const t = $('idea').value.trim(), hi = `Hi ${(ABOUT.name || '').split(' ')[0]},\n\n`;
  $('ideaSend').textContent = t ? 'Send it to me' : 'Say hello';
  $('ideaSend').href = `mailto:${ABOUT.email}?subject=${encodeURIComponent(t ? 'Let’s build: ' + t : 'Hello from your city')}&body=${encodeURIComponent(hi + (t ? 'I walked your city. On the empty plot, I think we should build: ' + t : 'I walked your city.') + '\n')}`;
  W?.write(t);
}
$('idea').addEventListener('input', ideaLink); $('idea').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('ideaSend').click(); });
const closeDone = () => { $('done').hidden = true; W?.leave(); $('next').focus({ preventScroll: true }); };
$('keepExploring').addEventListener('click', closeDone);
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!$('done').hidden) closeDone(); else if (spotOpen >= 0) hideSpot(); else if (pageOpen !== null) hidePage(); else if (workOpen) closeWork(); else if (W && W.riding()) W.down(); else if (!$('clock').hidden) setClock(false); else closeList(); } });

function fromHash() {
  const id = location.hash.slice(1);
  if (id === 'work') { if (!workOpen) openWork(); return; }
  const i = PROJECTS.findIndex((p) => p.id === id);
  if (i >= 0 && pageOpen !== i) { closeWork(); if (W) W.jump(i); showPage(i); }
  else if (i < 0 && pageOpen !== null) hidePage();
}
addEventListener('hashchange', fromHash);
$('keys').addEventListener('click', (e) => { if (e.detail) document.activeElement.blur(); }); // so Space still jumps after a mouse click

// the time of day: the visitor's own clock, or an hour they want to see
let preview = null, clockText = null;
function setClock(open) { $('clock').hidden = !open; $('clockBtn').setAttribute('aria-expanded', String(open)); if (open) { showHour(); $('hour').focus({ preventScroll: true }); } else $('clockBtn').focus({ preventScroll: true }); }
function realHour() { const d = new Date(); return d.getHours() + d.getMinutes() / 60; }
function showHour() {
  if (!clockText) return;
  const h = preview ?? realHour(), t = clockText(h);
  $('hourText').textContent = t; $('hour').setAttribute('aria-valuetext', t);
  if (preview === null) $('hour').value = Math.round(h * 60);
  $('hourNote').textContent = preview === null ? 'Your time, right now' : 'Previewing'; $('hourNow').disabled = preview === null;
  $('clockBtn').textContent = t; $('clockBtn').setAttribute('aria-label', `Time of day in the city: ${t}. Change it`);
}
$('clockBtn').addEventListener('click', () => setClock($('clock').hidden));
$('hour').addEventListener('input', () => { preview = +$('hour').value / 60; showHour(); });
$('hourNow').addEventListener('click', () => { preview = null; showHour(); $('hour').focus({ preventScroll: true }); });
setInterval(() => { if (preview === null) showHour(); }, 20000);

function flat(msg) {
  document.body.classList.add('flat'); document.body.classList.remove('intro', 'paper');
  $('loading').classList.add('done');
  renderList();
  renderLoves(); $('list').hidden = false; $('closeList').hidden = true;
  if (msg) $('listTitle').textContent = msg;
  if (PROJECTS.length) { renderWork(); workOpen = true; $('list').before($('work')); $('work').hidden = false; }
  if (location.hash && location.hash !== '#work') fromHash();
}

// words painted on the plaza where you start
async function groundWords() {
  try { await Promise.race([document.fonts.load('80px "Caveat Brush"'), new Promise((r) => setTimeout(r, 2500))]); } catch (e) {}
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  let g = null; try { g = c.getContext('2d'); } catch (e) {}
  if (!g) return null;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineCap = 'round';
  const paintText = (txt, size, y) => { g.font = `${size}px "Caveat Brush", cursive`; g.lineWidth = size * 0.14; g.strokeStyle = 'rgba(8,18,48,.75)'; g.strokeText(txt, 512, y); g.fillStyle = '#ffe07a'; g.fillText(txt, 512, y); };
  paintText(touch ? 'Walk with the stick' : 'Walk with W A S D', 112, 120);
  paintText('find a glowing door and step inside', 70, 250);
  g.beginPath(); g.moveTo(512, 320); g.lineTo(512, 490); g.moveTo(450, 385); g.lineTo(512, 320); g.lineTo(574, 385);
  g.lineWidth = 34; g.strokeStyle = 'rgba(8,18,48,.75)'; g.stroke();
  g.lineWidth = 18; g.strokeStyle = '#ffe07a'; g.stroke();
  return c;
}

// building names, lettered like New York signs
function signCanvas(text, kind, col) {
  const c = document.createElement('canvas');
  let g = null; try { g = c.getContext('2d'); } catch (e) {}
  if (!g) return null;
  const up = text.toUpperCase();
  if (kind === 'plaque') {
    c.width = 1024; c.height = 220;
    const bg = g.createLinearGradient(0, 0, 0, 220); bg.addColorStop(0, '#3a2a18'); bg.addColorStop(1, '#22180e');
    g.fillStyle = bg; g.fillRect(0, 0, 1024, 220);
    g.strokeStyle = '#c99a3e'; g.lineWidth = 6; g.strokeRect(14, 14, 996, 192);
    g.lineWidth = 2; g.strokeRect(26, 26, 972, 168);
    let size = 128; g.font = `700 ${size}px Cinzel, "Trajan Pro", Georgia, serif`;
    if ('letterSpacing' in g) g.letterSpacing = '14px';
    while (g.measureText(up).width > 900 && size > 60) { size -= 6; g.font = `700 ${size}px Cinzel, "Trajan Pro", Georgia, serif`; }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillText(up, 515, 118);
    const gold = g.createLinearGradient(0, 60, 0, 170); gold.addColorStop(0, '#fff0b8'); gold.addColorStop(.5, '#e9b44c'); gold.addColorStop(1, '#a8741f');
    g.fillStyle = gold; g.fillText(up, 512, 114);
    return c;
  }
  if (kind === 'blade') {
    const n = up.length; c.width = 220; c.height = 120 + n * 150;
    g.fillStyle = '#0f1630'; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = col; g.lineWidth = 10; g.strokeRect(10, 10, c.width - 20, c.height - 20);
    g.fillStyle = '#ffe9a6';
    for (let y = 34; y < c.height - 20; y += 34) { for (const x of [26, c.width - 26]) { g.beginPath(); g.arc(x, y, 5, 0, 6.283); g.fill(); } }
    g.font = '150px "Bebas Neue", Impact, "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = '#ffb02e'; g.shadowBlur = 22; g.fillStyle = '#ffd65a';
    [...up].forEach((ch, i) => g.fillText(ch, c.width / 2, 72 + i * 150 + 8));
    return c;
  }
  // roof: neon letters on an open frame, transparent between them
  c.width = 1400; c.height = 300;
  let size = 250; g.font = `${size}px "Bebas Neue", Impact, "Arial Narrow", sans-serif`;
  if ('letterSpacing' in g) g.letterSpacing = '10px';
  while (g.measureText(up).width > 1300 && size > 120) { size -= 10; g.font = `${size}px "Bebas Neue", Impact, "Arial Narrow", sans-serif`; }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.strokeStyle = 'rgba(30,34,46,.95)'; g.lineWidth = 10;
  g.beginPath(); g.moveTo(30, 270); g.lineTo(1370, 270); g.moveTo(30, 288); g.lineTo(1370, 288); g.stroke();
  for (let x = 30; x < 1370; x += 60) { g.beginPath(); g.moveTo(x, 270); g.lineTo(x + 30, 288); g.stroke(); }
  g.lineJoin = 'round'; g.lineWidth = 22; g.strokeStyle = '#141a33'; g.strokeText(up, 700, 140);
  g.shadowColor = col; g.shadowBlur = 40; g.fillStyle = '#ffe28a'; g.fillText(up, 700, 140);
  g.shadowBlur = 0; g.lineWidth = 5; g.strokeStyle = col; g.strokeText(up, 700, 140);
  return c;
}

// hand-painted signs for the places I love, in a desi truck-art style
function placeCanvas(pl, part) {
  const c = document.createElement('canvas');
  let g = null; try { g = c.getContext('2d'); } catch (e) {}
  if (!g) return null;
  const R = rng([...pl.id + part].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7));
  const loud = ['#ff3d7f', '#ffd23f', '#2ec4b6', '#ff8c1a', '#7b2cbf', '#3a86ff', '#06d6a0', '#ef233c'];
  const disp = (px) => `${px}px "Rozha One", "Bebas Neue", Georgia, serif`;
  const fit = (text, max, size, font = disp) => { g.font = font(size); while (g.measureText(text).width > max && size > 20) { size -= 4; g.font = font(size); } return size; };
  const border = (W, H, band) => {
    // a band of bright triangles, then a row of dots, the way trucks and shop boards are painted
    g.fillStyle = '#1b1030'; g.fillRect(0, 0, W, H);
    const tri = band * 0.9;
    let k = 0;
    const run = (x0, y0, dx, dy, n, flip) => { for (let i = 0; i < n; i++, k++) { const x = x0 + dx * i, y = y0 + dy * i; g.fillStyle = loud[k % loud.length]; g.beginPath(); if (dy === 0) { g.moveTo(x, flip ? y + band : y); g.lineTo(x + dx, flip ? y + band : y); g.lineTo(x + dx / 2, flip ? y : y + band); } else { g.moveTo(flip ? x + band : x, y); g.lineTo(flip ? x + band : x, y + dy); g.lineTo(flip ? x : x + band, y + dy / 2); } g.fill(); } };
    const nx = Math.floor(W / tri), ny = Math.floor(H / tri);
    run(0, 0, W / nx, 0, nx, false); run(0, H - band, W / nx, 0, nx, true);
    run(0, 0, 0, H / ny, ny, false); run(W - band, 0, 0, H / ny, ny, true);
    g.fillStyle = '#fff3c4';
    for (let x = band + 14; x < W - band - 6; x += 26) { g.beginPath(); g.arc(x, band + 10, 4, 0, 6.283); g.arc(x, H - band - 10, 4, 0, 6.283); g.fill(); }
  };
  const flower = (x, y, r, col) => { g.fillStyle = col; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.45, r * 0.25, a, 0, 6.283); g.fill(); } g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(x, y, r * 0.28, 0, 6.283); g.fill(); };
  const loudText = (text, x, y, size, fill = '#fff3c4') => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.font = disp(size);
    g.fillStyle = '#1b1030'; g.fillText(text, x + size * 0.06, y + size * 0.07);
    g.lineWidth = size * 0.12; g.strokeStyle = '#1b1030'; g.strokeText(text, x, y);
    g.fillStyle = fill; g.fillText(text, x, y);
  };
  if (part === 'board') {
    const W = pl.cx !== undefined ? 1024 : 640, H = pl.cx !== undefined ? 300 : 220; c.width = W; c.height = H;
    border(W, H, 26);
    const bg = g.createLinearGradient(0, 40, 0, H - 40); bg.addColorStop(0, pl.col); bg.addColorStop(1, '#2a1240');
    g.fillStyle = bg; g.fillRect(44, 44, W - 88, H - 88);
    flower(74, H / 2, 26, '#ff3d7f'); flower(W - 74, H / 2, 26, '#2ec4b6');
    const up = pl.name.toUpperCase();
    const s = fit(up, W - 230, W > 700 ? 118 : 74);
    loudText(up, W / 2, H / 2 - (W > 700 ? 18 : 14), s);
    g.font = `600 ${W > 700 ? 30 : 22}px Figtree, Arial, sans-serif`; g.fillStyle = '#ffd23f';
    g.fillText(pl.kind === 'bridge' ? 'To Mumbai  →' : pl.line, W / 2, H - (W > 700 ? 70 : 58));
    return c;
  }
  if (part === 'inscription') {
    c.width = 1024; c.height = 160;
    g.fillStyle = '#b97a50'; g.fillRect(0, 0, 1024, 160);
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${R() < .5 ? '255,220,180' : '90,50,30'},${0.05 + R() * 0.08})`; g.fillRect(R() * 1024, R() * 160, 6 + R() * 40, 2 + R() * 4); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = disp(96); if ('letterSpacing' in g) g.letterSpacing = '18px';
    g.fillStyle = 'rgba(60,30,15,.65)'; g.fillText('DELHI', 512, 86);
    g.fillStyle = 'rgba(255,225,190,.35)'; g.fillText('DELHI', 510, 82);
    return c;
  }
  if (part === 'marquee') {
    c.width = 1024; c.height = 200;
    g.fillStyle = '#fbf3dc'; g.fillRect(0, 0, 1024, 200);
    g.fillStyle = '#d6336c'; g.fillRect(0, 0, 1024, 26); g.fillRect(0, 174, 1024, 26);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1b1030';
    g.font = '70px "Bebas Neue", Impact, sans-serif'; if ('letterSpacing' in g) g.letterSpacing = '6px';
    g.fillText('NOW SHOWING  •  SERIES  •  FILMS  •  ROMCOMS', 512, 102);
    return c;
  }
  if (part === 'billboard') {
    c.width = 1024; c.height = 400;
    const bg = g.createLinearGradient(0, 0, 1024, 400); bg.addColorStop(0, '#ffd23f'); bg.addColorStop(1, '#ff8c1a');
    g.fillStyle = bg; g.fillRect(0, 0, 1024, 400);
    g.strokeStyle = '#1b1030'; g.lineWidth = 14; g.strokeRect(7, 7, 1010, 386);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#1b1030';
    const bs = fit('STOPS THE SCROLL.', 900, 150, (px) => `${px}px "Bebas Neue", Impact, sans-serif`);
    g.font = `${bs}px "Bebas Neue", Impact, sans-serif`; g.fillText('GOOD COPY', 60, 190);
    g.fillStyle = '#d6336c'; g.fillText('STOPS THE SCROLL.', 60, 330);
    g.font = '600 34px Figtree, Arial, sans-serif'; g.fillStyle = '#1b1030'; g.textAlign = 'right'; g.fillText('The Copy Desk', 990, 372);
    return c;
  }
  if (part === 'mural') {
    // swirling night sky in short strokes, painted fresh, not copied from any canvas
    c.width = 1024; c.height = 700;
    g.save(); g.scale(1, 700 / 880);
    const bg = g.createLinearGradient(0, 0, 0, 880); bg.addColorStop(0, '#0c2a6b'); bg.addColorStop(0.7, '#1f4fa0'); bg.addColorStop(1, '#16305e');
    g.fillStyle = bg; g.fillRect(0, 0, 1024, 880);
    const vort = [[380, 300, 170], [700, 240, 130], [180, 180, 110]];
    const flow = (x, y) => { let a = 0.15 * Math.sin(y / 90) ; for (const [vx, vy, vr] of vort) { const dx = x - vx, dy = y - vy, d = Math.hypot(dx, dy); const w = Math.exp(-(d * d) / (vr * vr * 2.2)); a = a * (1 - w) + (Math.atan2(dy, dx) + Math.PI / 2) * w; } return a; };
    const cols = ['#e9f0ff', '#9cc3ff', '#3f7be0', '#f6d66b', '#6aa4ff', '#2a5bc0'];
    g.lineCap = 'round';
    for (let i = 0; i < 2600; i++) {
      let x = R() * 1024, y = R() * 640;
      g.strokeStyle = cols[Math.floor(R() * cols.length)]; g.globalAlpha = 0.55 + R() * 0.4; g.lineWidth = 3 + R() * 5;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { const a = flow(x, y); x += Math.cos(a) * 7; y += Math.sin(a) * 7; g.lineTo(x, y); }
      g.stroke();
    }
    g.globalAlpha = 1;
    // stars with halos and a crescent moon
    for (const [sx, sy, r] of [[120, 90, 30], [520, 110, 24], [860, 120, 40], [300, 470, 22], [640, 430, 26], [930, 360, 20]]) {
      for (let k = 4; k >= 0; k--) { g.fillStyle = k ? `rgba(246,214,107,${0.12 + 0.05 * (4 - k)})` : '#fff6c8'; g.beginPath(); g.arc(sx, sy, r * (0.4 + k * 0.35), 0, 6.283); g.fill(); }
    }
    g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(880, 120, 52, 0, 6.283); g.fill();
    g.fillStyle = '#1f4fa0'; g.beginPath(); g.arc(902, 104, 46, 0, 6.283); g.fill();
    // rooftops of a small town and one flame-shaped tree
    g.fillStyle = '#0d1a33';
    g.beginPath(); g.moveTo(0, 880); let x = 0; while (x < 1024) { const w = 50 + R() * 70, h = 60 + R() * 90; g.lineTo(x, 880 - h); g.lineTo(x + w / 2, 880 - h - 30); g.lineTo(x + w, 880 - h); x += w; } g.lineTo(1024, 880); g.fill();
    for (let i = 0; i < 80; i++) { g.fillStyle = '#ffd23f'; g.fillRect(R() * 1024, 760 + R() * 100, 8, 10); }
    g.fillStyle = '#10261c'; g.beginPath(); g.moveTo(120, 880); g.bezierCurveTo(60, 700, 150, 520, 150, 330); g.bezierCurveTo(190, 520, 260, 700, 200, 880); g.fill();
    g.strokeStyle = '#2c5a3c'; g.lineWidth = 6; for (let i = 0; i < 40; i++) { const yy = 360 + R() * 500; g.beginPath(); g.moveTo(150 + (R() - 0.5) * 60, yy); g.quadraticCurveTo(160, yy - 30, 150 + (R() - 0.5) * 40, yy - 60); g.stroke(); }
    // a tattoo-flash rose and a sketchbook corner
    g.restore();
    g.font = '600 30px Figtree, Arial, sans-serif'; g.fillStyle = '#fff3c4'; g.textAlign = 'right'; g.fillText('Starry Studio', 1000, 684);
    return c;
  }
  if (part === 'window') {
    c.width = 1024; c.height = 512;
    const bg = g.createLinearGradient(0, 0, 0, 512); bg.addColorStop(0, '#5a3418'); bg.addColorStop(1, '#2a160c');
    g.fillStyle = bg; g.fillRect(0, 0, 1024, 512);
    const warm = g.createRadialGradient(512, 160, 40, 512, 220, 520); warm.addColorStop(0, 'rgba(255,214,120,.55)'); warm.addColorStop(1, 'rgba(255,214,120,0)');
    g.fillStyle = warm; g.fillRect(0, 0, 1024, 512);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const label = (t, x, y, s = 30, col = '#fff3c4') => { g.font = `700 ${s}px Figtree, Arial, sans-serif`; g.fillStyle = col; g.fillText(t, x, y); };
    const k = pl.kind;
    if (k === 'cinema') {
      [['CHAI FOR TWO', '#ff3d7f'], ['SEASON 2', '#3a86ff'], ['MONSOON MIXTAPE', '#ff8c1a']].forEach(([t, col], i) => {
        const x = 60 + i * 320; g.fillStyle = col; g.fillRect(x, 50, 260, 400);
        g.fillStyle = '#1b1030'; g.fillRect(x + 14, 64, 232, 300);
        g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(x + 130, 200, 60, 0, 6.283); g.fill();
        if (i !== 1) { g.fillStyle = '#ff3d7f'; g.beginPath(); g.moveTo(x + 130, 250); g.bezierCurveTo(x + 60, 190, x + 100, 140, x + 130, 175); g.bezierCurveTo(x + 160, 140, x + 200, 190, x + 130, 250); g.fill(); }
        else { g.fillStyle = '#fff3c4'; g.fillRect(x + 90, 160, 80, 80); g.fillStyle = '#1b1030'; g.beginPath(); g.moveTo(x + 118, 180); g.lineTo(x + 150, 200); g.lineTo(x + 118, 220); g.fill(); }
        g.font = '44px "Bebas Neue", Impact, sans-serif'; g.fillStyle = '#fff3c4'; g.fillText(t, x + 130, 405);
      });
    } else if (k === 'records') {
      for (let i = 0; i < 7; i++) { const x = 90 + i * 140, y = 220 + (i % 2) * 50; g.fillStyle = '#111018'; g.beginPath(); g.arc(x, y, 80, 0, 6.283); g.fill(); g.strokeStyle = '#2c2a3a'; g.lineWidth = 2; for (let r = 30; r < 78; r += 8) { g.beginPath(); g.arc(x, y, r, 0, 6.283); g.stroke(); } g.fillStyle = loud[i % loud.length]; g.beginPath(); g.arc(x, y, 24, 0, 6.283); g.fill(); }
      label('NOW PLAYING  ♫  ON LOOP', 512, 440, 40, '#ffd23f');
    } else if (k === 'library') {
      for (let row = 0; row < 3; row++) { let x = 40; const y = 40 + row * 150; g.fillStyle = '#3a2010'; g.fillRect(30, y + 120, 964, 14); while (x < 980) { const w = 18 + R() * 30, h = 80 + R() * 40; g.fillStyle = loud[Math.floor(R() * loud.length)]; g.fillRect(x, y + 120 - h, w - 3, h); g.fillStyle = 'rgba(255,243,196,.6)'; g.fillRect(x + 3, y + 120 - h + 12, w - 9, 4); x += w; } }
      g.fillStyle = '#fff3c4'; g.fillRect(360, 170, 304, 170); g.strokeStyle = '#8a4fd1'; g.lineWidth = 8; g.strokeRect(360, 170, 304, 170);
      label('Poems • Shayari', 512, 225, 34, '#1b1030'); label('Wiki rabbit holes →', 512, 285, 28, '#8a4fd1');
    } else if (k === 'gallery') {
      const frames = [[50, 60, 280, 200], [370, 40, 280, 240], [690, 60, 280, 200], [130, 300, 220, 170], [420, 310, 200, 160], [680, 300, 240, 170]];
      frames.forEach(([x, y, w, h], i) => {
        g.fillStyle = '#e0a93a'; g.fillRect(x - 10, y - 10, w + 20, h + 20); g.fillStyle = i % 2 ? '#f4ead0' : '#173a7a'; g.fillRect(x, y, w, h);
        g.strokeStyle = i % 2 ? '#2a2530' : '#f6d66b'; g.lineWidth = 4; g.lineCap = 'round';
        for (let s = 0; s < 22; s++) { const cx = x + w / 2 + (R() - 0.5) * w * 0.6, cy = y + h / 2 + (R() - 0.5) * h * 0.6, r = 10 + R() * 40; g.beginPath(); g.arc(cx, cy, r, R() * 6, R() * 6 + 2); g.stroke(); }
      });
      label('Art • Sketches • Tattoo flash', 512, 492, 26, '#ffd23f');
    } else if (k === 'agency') {
      for (let i = 0; i < 3; i++) { const x = 50 + i * 150; g.fillStyle = '#1b1030'; g.fillRect(x, 50, 120, 230); g.fillStyle = '#f4ead0'; g.fillRect(x + 8, 62, 104, 206); g.fillStyle = '#3a86ff'; g.fillRect(x + 16, 74, 88, 40); g.fillStyle = '#c9c2b0'; for (let r = 0; r < 4; r++) g.fillRect(x + 16, 126 + r * 26, 88 - r * 12, 12); g.fillStyle = '#ff3d7f'; g.fillRect(x + 16, 236, 88, 22); }
      let y0 = [40, 40, 40]; const cw = 140;
      for (let i = 0; i < 12; i++) { const col = i % 3, h = 60 + R() * 90; if (y0[col] + h > 470) continue; g.fillStyle = loud[(i * 3) % loud.length]; g.fillRect(520 + col * (cw + 14), y0[col], cw, h); y0[col] += h + 12; }
      label('UX sketches', 245, 320, 30); label('Mood boards', 750, 490, 26, '#ffd23f'); label('Ads • Copy', 245, 380, 34, '#ffd23f');
    } else if (k === 'showroom') {
      g.fillStyle = '#c0392b'; g.beginPath(); g.moveTo(60, 230); g.lineTo(110, 160); g.lineTo(250, 150); g.lineTo(320, 200); g.lineTo(360, 205); g.lineTo(360, 240); g.lineTo(60, 240); g.fill();
      g.fillStyle = '#111'; for (const x of [120, 300]) { g.beginPath(); g.arc(x, 245, 30, 0, 6.283); g.fill(); }
      g.strokeStyle = '#f4ead0'; g.lineWidth = 10; for (const x of [470, 620]) { g.beginPath(); g.arc(x, 220, 45, 0, 6.283); g.stroke(); }
      g.beginPath(); g.moveTo(470, 220); g.lineTo(540, 150); g.lineTo(620, 220); g.moveTo(540, 150); g.lineTo(580, 150); g.stroke();
      g.fillStyle = '#e0a93a'; g.beginPath(); g.arc(780, 200, 60, 0, 6.283); g.fill(); g.fillStyle = '#f4ead0'; g.beginPath(); g.arc(780, 200, 48, 0, 6.283); g.fill();
      g.strokeStyle = '#1b1030'; g.lineWidth = 5; g.beginPath(); g.moveTo(780, 200); g.lineTo(780, 165); g.moveTo(780, 200); g.lineTo(805, 210); g.stroke();
      g.fillStyle = '#2a2530'; g.fillRect(765, 110, 30, 30); g.fillRect(765, 260, 30, 30);
      g.fillStyle = '#1b1030'; g.fillRect(880, 140, 70, 130); g.fillStyle = '#3a86ff'; g.fillRect(886, 150, 58, 106);
      g.fillStyle = '#2a2530'; g.fillRect(140, 330, 300, 120); g.fillStyle = '#2ec4b6'; g.fillRect(152, 342, 276, 96); g.fillStyle = '#2a2530'; g.fillRect(110, 450, 360, 16);
      label('Cars • Bikes • Watches • Gadgets', 720, 400, 32, '#ffd23f');
    }
    // glass glare and a painted frame
    g.fillStyle = 'rgba(255,255,255,.07)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(380, 0); g.lineTo(140, 512); g.lineTo(0, 512); g.fill();
    g.strokeStyle = '#1b1030'; g.lineWidth = 22; g.strokeRect(0, 0, 1024, 512);
    return c;
  }
  return null;
}

// a deterministic random for the crowd
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

async function start() {
  { const m = await import('./projects.js'); PROJECTS = m.PROJECTS; ABOUT = m.ABOUT || ABOUT; CASES = m.CASES || {}; SECTIONS = m.SECTIONS || []; FLOORS = m.FLOORS || {}; }
  document.body.classList.toggle('draft', !!ABOUT.draft);
  applyAbout(); renderList(); setCount(); if (workOpen) renderWork();
  try { PLACES = (await import('./places.js')).PLACES; } catch (e) { PLACES = []; }
  renderLoves();
  const [mod, chr, THREE, { reach, pickCamera, lookAngles, LIFT_ONLY }, { makeHero }, day, opening, { createRide }, { createLift }, { PARK, GARDEN_Z }, { makeEnding, PLOT }] = await Promise.all([import('./world.js'), import('./character.js'), import('./vendor/three-0.160.0.module.min.js'), import('./camera.js'), import('./hero.js'), import('./daylight.js'), import('./opening.js'), import('./ride.js'), import('./lift.js'), import('./falls.js'), import('./ending.js')]);
  clockText = day.clockText; showHour();
  await new Promise((r) => setTimeout(r, 30));
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: low, powerPreference: 'high-performance' }); }
  catch (e) { flat('Projects'); return; }
  let shaderFailed = false;
  renderer.debug.onShaderError = () => { shaderFailed = true; };
  renderer.setPixelRatio(Math.min(devicePixelRatio, low ? 1.5 : 1.75));
  renderer.setSize(innerWidth, innerHeight, false);
  const world = mod.createWorld({ renderer, width: innerWidth, height: innerHeight, low, reduce, places: PLACES });
  const { camera, heroes } = world;
  const el = renderer.domElement;
  camera.fov = innerWidth < 640 ? 68 : 58; camera.updateProjectionMatrix(); world.setSize(innerWidth, innerHeight);
  heroes.forEach((h) => { h.sketch.value = seen.has(h.p.id) ? 0 : 1; }); // a drawing until you've been inside

  // you, and the people out for a walk
  const me = makeHero(world);
  world.scene.add(me.root);
  const lift = createLift(world, me);
  const ending = makeEnding(world, PROJECTS.find((p) => p.placeholder), PROJECTS.filter((p) => !p.placeholder).map((p) => p.col));
  const crowd = chr.makeCrowd(world, low ? 3 : 8, rng(11));
  const P = { x: 0, z: 84, y: 0, vy: 0, h: 0, // facing the visitor
    vx: 0, vz: 0, speed: 0, run: false };
  const pv = new THREE.Vector3();
  const nav = world.navGrid(0.5, 0.3);
  if (touch) { $('stick').hidden = false; $('swingBtn').hidden = false; $('jumpBtn').hidden = false; }

  // web-swinging: a line from your wrist to a tall wall ahead, then a pendulum
  let swing = null;
  const webG = new THREE.CylinderGeometry(0.016, 0.016, 1, 5); webG.translate(0, 0.5, 0);
  const webM = new THREE.Mesh(webG, world.paint('#f3ecd6', { glow: 0.6, dab: 3, fresh: true }));
  webM.visible = false; webM.frustumCulled = false; world.scene.add(webM);
  const handV = new THREE.Vector3(), webD = new THREE.Vector3(), upV = new THREE.Vector3(0, 1, 0);
  let swingTip = 0, fHeld = false, swingAgain = 0, burst = 0;
  // climbing and jumping
  let climb = null, jumpHeld = false, coyote = 0, pushT = 0;
  function jump() {
    if (busy || seq || travel || pageOpen !== null || spotOpen >= 0 || intro) return;
    jumpHeld = true;
    if (climb) { // kick off the wall
      P.vx = climb.nx * 5; P.vz = climb.nz * 5; P.vy = 6.8; P.h = Math.atan2(climb.nx, climb.nz); climb = null; walking(); return;
    }
    if (swing) return;
    if (P.y <= world.floorAt(P.x, P.z, P.y) + 0.02 || coyote > 0) { P.vy = 6.4; coyote = 0; walking(); }
  }
  function startClimb(s, nx, nz) {
    climb = { s, nx, nz, rate: 0 }; P.vx = P.vz = P.vy = 0; path = null; flag = null; pushT = 0;
    if (nx) P.x = (nx > 0 ? s[1] : s[0]) + nx * 0.31; else P.z = (nz > 0 ? s[3] : s[2]) + nz * 0.31;
    P.h = Math.atan2(-nx, -nz); walking();
  }
  function climbStep(dt, gx, gz, run) {
    const c = climb, s = c.s, tx = -c.nz, tz = c.nx;
    const up = -(gx * c.nx + gz * c.nz), side = gx * tx + gz * tz;
    c.rate = Math.abs(up) > 0.2 ? up : 0;
    P.vy = c.rate * (run ? 3.4 : 2.3);
    P.y += P.vy * dt;
    if (Math.abs(side) > 0.3) { // shuffle along the wall, and let go past its corner
      const px = P.x + tx * side * 1.5 * dt, pz = P.z + tz * side * 1.5 * dt;
      const along = c.nx ? pz : px, lo = c.nx ? s[2] : s[0], hi = c.nx ? s[3] : s[1];
      if (along < lo - 0.1 || along > hi + 0.1) { climb = null; P.vx = tx * side * 2; P.vz = tz * side * 2; P.vy = 0; return; }
      P.x = px; P.z = pz; if (!c.rate) c.rate = 0.6;
    }
    if (P.y >= s[5] - 0.35) { // over the top: pull yourself up onto the roof
      P.y = s[5]; P.x -= c.nx * 0.7; P.z -= c.nz * 0.7; P.vy = 0; climb = null; return;
    }
    const f = world.floorAt(P.x, P.z, P.y);
    if (P.y <= f && up < -0.3) { P.y = f; P.vy = 0; climb = null; P.vx = c.nx * 1.5; P.vz = c.nz * 1.5; }
    else if (P.y < f) P.y = f;
  }
  // walk, fall and land against real walls and roofs
  function moveBody(dt, gx, gz, grounded) {
    const y0 = P.y; let hitWall = false;
    for (const ax of [0, 1]) {
      const d = (ax ? P.vz : P.vx) * dt; if (!d) continue;
      const nx = ax ? P.x : P.x + d, nz = ax ? P.z + d : P.z;
      if (!world.onIsland(nx, nz)) { if (ax) P.vz = 0; else P.vx = 0; continue; }
      const sb = world.hitAt(nx, P.y, nz);
      if (!sb) { P.x = nx; P.z = nz; continue; }
      if (grounded && sb[5] - P.y <= 0.45) { P.y = sb[5]; P.x = nx; P.z = nz; continue; } // a kerb or a step
      hitWall = true;
      const n = ax ? [0, d > 0 ? -1 : 1] : [d > 0 ? -1 : 1, 0];
      const into = -(gx * n[0] + gz * n[1]);
      if (into > 0.55 && sb[5] - P.y > 0.9 && (!grounded || (!path && (pushT += dt) > 0.18))) { startClimb(sb, n[0], n[1]); return; }
      if (ax) P.vz = 0; else P.vx = 0;
    }
    if (!hitWall) pushT = 0;
    const f0 = world.floorAt(P.x, P.z, P.y);
    if (P.vy !== 0 || P.y > f0 + 0.001) {
      P.y += P.vy * dt;
      const f = world.floorAt(P.x, P.z, Math.max(P.y, y0));
      if (P.y <= f) { if (P.vy < -14) me.land(); P.y = f; P.vy = 0; }
    }
  }
  // a gold splash where the line sticks
  const burstM = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), world.paint('#ffe08a', { glow: 1, dab: 2, fresh: true }));
  burstM.visible = false; world.scene.add(burstM);
  const fov0 = () => (innerWidth < 640 ? 68 : 58);
  let speedK = 0;
  function startSwing() {
    if (swing || busy || pageOpen !== null || spotOpen >= 0 || intro || seq) return;
    let fx = -Math.sin(C.yaw), fz = -Math.cos(C.yaw);
    const sp = Math.hypot(P.vx, P.vz); if (sp > 1) { fx = P.vx / sp; fz = P.vz / sp; }
    const a = world.anchor(P.x, P.y, P.z, fx, fz);
    if (!a) { if (now0() - swingTip > 2500) { swingTip = now0(); toast('Nothing tall enough to swing from here. Face a taller building.'); } return; }
    path = null; flag = null; walking();
    climb = null;
    const L = Math.hypot(a.x - P.x, a.y - (P.y + 1), a.z - P.z), ground = P.y - world.floorAt(P.x, P.z, P.y) < 0.3;
    // from the street: a hop and a short reel so the line lifts you; in the air: keep every bit of speed
    swing = { a, L, Lmin: ground ? Math.max(3.5, L * 0.72) : L, reel: ground ? 0.35 : 0,
      vx: P.vx + fx * (ground ? 3 : 1), vy: ground ? 5.5 : P.vy, vz: P.vz + fz * (ground ? 3 : 1), fx, fz, t: 0, passed: false };
    burst = 1; burstM.position.set(a.x, a.y, a.z);
  }
  function endSwing(boost) {
    if (!swing) return;
    const sp = Math.hypot(swing.vx, swing.vz);
    // let go: keep the momentum, add a little lift, and flip when you're flying fast
    P.vx = swing.vx * (boost ? 1.08 : 1); P.vz = swing.vz * (boost ? 1.08 : 1); P.vy = boost ? Math.max(swing.vy, 0) + 3.2 : 0;
    if (boost && sp > 9 && P.y - world.floorAt(P.x, P.z, P.y) > 2 && !reduce) me.flip();
    swing = null; webM.visible = false;
  }
  const now0 = () => performance.now();
  const speedEl = $('speed');

  // the follow camera: orbit around you, never through a wall
  const C = { yaw: 0, pitch: 0.2, dist: 3.4, cur: 3.4, lift: 0, tx: 0, ty: 0.95, tz: 84 };
  const dir = new THREE.Vector3(), tgt = new THREE.Vector3();
  const wall = (x, y, z) => world.blocked(x, y, z, 0.2);
  function camPose(yaw, pitch, dist, x, y, z, out) {
    const d = reach({ yaw, pitch, dist, x, y, z }, wall);
    dir.set(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    out.set(x - dir.x * d, Math.max(0.2, y - dir.y * d), z - dir.z * d);
    return d;
  }

  // labels over each project tower
  const labels = heroes.map((h, i) => {
    const b = document.createElement('button'); b.className = 'label';
    b.innerHTML = `<span style="animation-delay:${-i * 0.5}s">${esc(h.p.name)}</span>`;
    b.setAttribute('aria-label', `Go into ${h.p.name}`);
    b.addEventListener('click', () => goIn(i));
    b.addEventListener('pointerenter', () => { h.hover = 1; });
    b.addEventListener('pointerleave', () => { h.hover = 0; });
    $('labels').appendChild(b); return b;
  });
  function refreshSeen() { heroes.forEach((h, i) => labels[i].classList.toggle('seen', seen.has(h.p.id))); }

  // finding a way through the streets
  const cellOf = (x, z) => [Math.floor((x - nav.x0) / nav.cell), Math.floor((z - nav.z0) / nav.cell)];
  const ok = (i, j) => i >= 0 && j >= 0 && i < nav.w && j < nav.h && nav.data[j * nav.w + i] === 1;
  function snap(i, j) {
    if (ok(i, j)) return [i, j];
    for (let r = 1; r < 12; r++) for (let a = -r; a <= r; a++) for (const [di, dj] of [[a, -r], [a, r], [-r, a], [r, a]]) if (ok(i + di, j + dj)) return [i + di, j + dj];
    return null;
  }
  function los(ax, az, bx, bz) {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / (nav.cell * 0.5));
    for (let k = 1; k < n; k++) { const [i, j] = cellOf(ax + (bx - ax) * k / n, az + (bz - az) * k / n); if (!ok(i, j)) return false; }
    return true;
  }
  function findPath(sx, sz, tx, tz) {
    const s = snap(...cellOf(sx, sz)), t = snap(...cellOf(tx, tz));
    if (!s || !t) return null;
    const Wd = nav.w, N = Wd * nav.h, si = s[1] * Wd + s[0], ti = t[1] * Wd + t[0];
    const g = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const hf = [], hi = [];
    const push = (f, i) => { hf.push(f); hi.push(i); let c = hf.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (hf[p] <= hf[c]) break; [hf[p], hf[c]] = [hf[c], hf[p]]; [hi[p], hi[c]] = [hi[c], hi[p]]; c = p; } };
    const pop = () => { const r = hi[0]; const lf = hf.pop(), li = hi.pop(); if (hf.length) { hf[0] = lf; hi[0] = li; let c = 0; for (;;) { const l = 2 * c + 1, rr = l + 1; let m = c; if (l < hf.length && hf[l] < hf[m]) m = l; if (rr < hf.length && hf[rr] < hf[m]) m = rr; if (m === c) break; [hf[m], hf[c]] = [hf[c], hf[m]]; [hi[m], hi[c]] = [hi[c], hi[m]]; c = m; } } return r; };
    const H = (i) => { const dx = Math.abs(i % Wd - t[0]), dy = Math.abs(((i / Wd) | 0) - t[1]); return dx + dy - 0.586 * Math.min(dx, dy); };
    g[si] = 0; push(H(si), si);
    let it = 0;
    while (hf.length && it++ < 120000) {
      const c = pop(); if (closed[c]) continue; closed[c] = 1;
      if (c === ti) break;
      const ci = c % Wd, cj = (c / Wd) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = ci + di, nj = cj + dj;
        if (!ok(ni, nj) || (di && dj && (!ok(ci + di, cj) || !ok(ci, cj + dj)))) continue;
        const n = nj * Wd + ni, ng = g[c] + (di && dj ? 1.414 : 1);
        if (ng < g[n]) { g[n] = ng; from[n] = c; push(ng + H(n), n); }
      }
    }
    if (si !== ti && from[ti] < 0) return null;
    const cells = []; for (let c = ti; c >= 0; c = from[c]) { cells.push(c); if (c === si) break; }
    cells.reverse();
    const pts = cells.map((c) => [nav.x0 + (c % Wd + 0.5) * nav.cell, nav.z0 + (((c / Wd) | 0) + 0.5) * nav.cell]);
    if (world.walkable(tx, tz, 0.3)) pts.push([tx, tz]);
    // straighten the zig-zags
    const out = [[sx, sz]]; let a = [sx, sz], k = 0;
    while (k < pts.length - 1) { let j = pts.length - 1; while (j > k + 1 && !los(a[0], a[1], pts[j][0], pts[j][1])) j--; out.push(pts[j]); a = pts[j]; k = j; }
    if (out.length === 1 && pts.length) out.push(pts[pts.length - 1]);
    let len = 0; for (let q = 1; q < out.length; q++) len += Math.hypot(out[q][0] - out[q - 1][0], out[q][1] - out[q - 1][1]);
    return { pts: out, len };
  }
  function nearestWalkable(x, z) {
    if (world.walkable(x, z, 0.3)) return [x, z];
    for (let r = 0.5; r < 30; r += 0.5) for (let a = 0; a < 16; a++) {
      const nx = x + Math.cos(a / 16 * 6.283) * r, nz = z + Math.sin(a / 16 * 6.283) * r;
      if (world.walkable(nx, nz, 0.3)) return [nx, nz];
    }
    return [0, 84];
  }

  // walking along a path, then doing something at the end
  let path = null;
  function walkPath(pp, done) { path = { pts: pp.pts, k: 1, run: pp.len > 9, done, stuck: 0 }; walking(); }

  // big jumps: lift over the rooftops and come down somewhere else
  let travel = null;
  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  function travelTo(x, z, h, done) {
    path = null; swing = null; climb = null; webM.visible = false; P.y = 0; P.vy = 0; C.lift = 0; me.root.visible = true;
    const { yaw, pitch } = pickCamera({ yaw: h + Math.PI, pitch: 0.2, dist: 3.4, x, y: 0.95, z }, wall);
    const end = new THREE.Vector3(); camPose(yaw, pitch, 3.4, x, 0.95, z, end);
    if (reduce) { P.x = x; P.z = z; P.h = h; C.yaw = yaw; C.pitch = pitch; C.tx = x; C.tz = z; done && done(); return; }
    const start = camera.position.clone(), look0 = new THREE.Vector3(C.tx, C.ty, C.tz);
    const d = Math.hypot(x - P.x, z - P.z);
    travel = { start, end, look0, look1: new THREE.Vector3(x, 0.95, z), apex: Math.min(70, 18 + d * 0.45), t: 0, dur: Math.min(3.2, 1.6 + d / 60), x, z, h, yaw, pitch, moved: false, done };
    busy = 'travel';
  }
  function arrival(i) {
    const h = heroes[i], s = h.p.bx < 0 ? 1 : -1;
    const [x, z] = nearestWalkable(h.p.bx + s * 6.5, h.p.bz + 0.6); // the middle of the street, so the camera has room behind
    return { x, z, h: Math.atan2(h.p.bx + s * 3 - x, h.p.bz - z) };
  }
  // choose the door you can reach soonest
  function bestDoor(i) {
    let best = null;
    for (const d of heroes[i].doors) {
      const pp = findPath(P.x, P.z, d.x, d.z);
      if (pp && (!best || pp.len < best.pp.len)) best = { d, pp };
    }
    return best;
  }

  // walking in through a door
  let seq = null;
  function enterDoor(i, d) {
    path = null; busy = 'entering'; cur = i; near = -1; setCard();
    world.setDoor(i, d.side, 1);
    $('fade').style.setProperty('--c', PROJECTS[i].col);
    music?.chime();
    seq = { kind: 'in', i, d, t: 0, h0: P.h, h1: Math.atan2(-d.side, 0), yaw0: C.yaw, yaw1: d.side * Math.PI / 2 };
    if (reduce) { $('fade').style.opacity = 0.95; showPage(i); seq = null; me.root.visible = false; busy = 'inside'; }
  }
  // the lift: up past one card a floor, out on the roof, down in a second
  let ride = null, rideI = -1, paused = false, pressed = false, shownFloor = -2;
  const riding = () => ride !== null;
  function holdRide() { if (!ride) return; ride.hold(paused || pressed); $('lPause').textContent = paused ? 'Carry on' : 'Pause'; }
  function startLift(i) {
    const p = PROJECTS[i];
    rideI = i; ride = createRide(FLOORS[p.id].length); paused = pressed = false; shownFloor = -2; busy = 'lift';
    P.vx = P.vz = P.vy = 0; me.root.visible = true; lift.open(FLOORS[p.id]);
    $('lName').textContent = p.name; $('lLinks').hidden = true; $('lCard').style.opacity = 0;
    $('lPause').hidden = $('lTop').hidden = $('lDown').hidden = false; holdRide();
    document.body.classList.add('lift'); $('lift').hidden = false; $('fade').style.opacity = 0; $('lPause').focus({ preventScroll: true });
  }
  function reachRoof() {
    const p = PROJECTS[rideI], spot = world.roofSpot(rideI);
    lift.close(); world.scene.add(me.root);
    P.x = spot.x; P.y = spot.y; P.z = spot.z; P.h = 0; me.cheer(0.5);
    $('lFloor').textContent = 'The roof'; $('lTitle').textContent = 'The result'; $('lText').textContent = resultOf(p);
    const ok = p.live && linkOk(p.live); $('lLive').hidden = !ok; if (ok) { $('lLive').href = p.live; $('lLive').textContent = liveLabel(p.live); } else $('lLive').removeAttribute('href');
    $('lLinks').hidden = false; $('lCard').style.opacity = 1; $('lPause').hidden = $('lTop').hidden = true; music?.hum(false); music?.chime();
    if (pageOpen === null) (ok ? $('lLive') : $('lCase')).focus({ preventScroll: true });
  }
  // put the lift away, wherever it is, and hand the figure back to the city
  function endLift() {
    if (!ride) return;
    ride = null; lift.close(); world.scene.add(me.root); music?.hum(false);
    document.body.classList.remove('lift'); $('lift').hidden = true;
  }
  function goDown() {
    if (!ride || ride.state.phase === 'fall' || ride.state.phase === 'bump') return;
    if (ride.state.phase === 'roof') { lift.open(FLOORS[PROJECTS[rideI].id]); }
    paused = pressed = false; ride.drop(); holdRide(); $('lDown').hidden = true; $('lCard').style.opacity = 0; $('lLinks').hidden = true; $('lFloor').textContent = 'Going down!'; music?.hum(false);
  }
  $('lPause').addEventListener('click', () => { paused = !paused; holdRide(); });
  $('lTop').addEventListener('click', () => { if (ride) { paused = pressed = false; ride.top(); holdRide(); } });
  $('lDown').addEventListener('click', goDown);
  $('lCase').addEventListener('click', () => { if (ride) showPage(rideI); });
  $('lift').addEventListener('pointerdown', (e) => { if (!e.target.closest('button,a')) { pressed = true; holdRide(); } });
  for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => { if (pressed) { pressed = false; holdRide(); } });
  addEventListener('keydown', (e) => {
    if (!ride || pageOpen !== null) return;
    if (e.key === ' ' && !e.target.closest?.('button,a')) { e.preventDefault(); if (!e.repeat) { pressed = true; holdRide(); } }
    if (e.key === 'Tab') { // keep the keyboard inside the lift
      const f = [...$('lift').querySelectorAll('a[href],button')].filter((b) => b.offsetParent), i = f.indexOf(document.activeElement);
      e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus();
    }
  });
  addEventListener('keyup', (e) => { if (e.key === ' ' && pressed) { pressed = false; holdRide(); } });
  let dizzy = 0, clockT = 0;
  // one frame inside the lift; false once the figure is back in the city
  function liftFrame(dt) {
    ride.step(dt);
    const s = ride.state;
    if (s.phase === 'roof') { reachRoof(); return false; }
    if (s.phase === 'done') { const i = rideI; endLift(); dizzy = 2.4; if (markSeen(PROJECTS[i])) walkDone(); refreshSeen(); exitDoor(i); return false; }
    clockT += dt;
    if (s.phase === 'up') {
      if (s.floor !== shownFloor) { shownFloor = s.floor; const f = FLOORS[PROJECTS[rideI].id][s.floor]; $('lTitle').textContent = f.title; $('lText').textContent = f.text; $('lFloor').textContent = s.floor ? `Floor ${s.floor}` : 'Ground floor'; }
      $('lCard').style.opacity = s.card; music?.hum(!ride.held);
      const at = s.y % 1; me.look(at > 0.12 && at < 0.55 ? { yaw: 0.75, pitch: -0.12 } : { yaw: 0.1, pitch: 0 });
    } else me.look({ yaw: 0, pitch: s.phase === 'fall' ? 0.25 : 0 });
    if (s.phase === 'bump' && s.t <= dt * 1.5) { music?.crash(); me.land(); }
    lift.update(s, dt); me.animate(dt, 0, false, 0);
    if (s.phase === 'fall') me.pose('fall', Math.min(1, s.t * 6), clockT); else if (s.phase === 'up') me.pose('ride', 1, clockT);
    world.update(dt, null); world.render(lift.scene);
    return true;
  }
  const skipDoor = () => { if (seq && seq.kind === 'in') seq.t = 9; };
  addEventListener('keydown', skipDoor);
  addEventListener('pointerdown', skipDoor);
  function exitDoor(i, then) {
    endLift();
    const d = heroes[i].doors.find((q) => Math.abs(q.wall - P.x) < 1.5) || heroes[i].doors[1];
    world.setDoor(i, d.side, 1);
    P.x = d.wall - d.side * 0.1; P.z = d.z; P.y = 0; P.vy = 0; C.lift = 0; P.h = Math.atan2(d.side, 0); P.vx = P.vz = 0;
    C.yaw = d.side * Math.PI / 2; C.pitch = 0.16; C.tx = d.x; C.tz = d.z;
    me.root.visible = true;
    if (!reduce && dizzy <= 0 && heroes[i].sketch.value > 0) me.cheer(0.9); // the first time out of each building
    seq = { kind: 'out', i, d, t: 0, then };
    busy = 'exiting';
    $('fade').style.opacity = 0;
    if (reduce) { P.x = d.x; seq = null; busy = ''; world.setDoor(i, d.side, 0); then && then(); }
  }

  // the ending: up on the empty plot's roof, with the city behind
  let finale = null, owed = -1;
  function endFinale() { if (!finale) return; clearTimeout(finale.card); finale = null; busy = ''; ending.stop(); document.body.classList.remove('lift'); $('done').hidden = true; }
  const cut = (then) => { const f = $('fade'); f.style.setProperty('--c', '#f3ead6'); f.style.opacity = reduce ? 0 : 1; setTimeout(() => { f.style.opacity = 0; then(); }, reduce ? 0 : 380); };
  const api = {
    owe() { owed = 0; }, write: (t) => ending.write(t),
    finale() {
      if (finale || busy === 'finale') return;
      if (busy || seq || travel) { owed = 2.3; return; } // mid-flight: as soon as you land
      owed = -1; busy = 'finale'; keys.clear(); path = null; swing = null; climb = null; webM.visible = false; near = nearP = -1;
      cut(() => {
        if (busy !== 'finale') return; // a link took them somewhere else
        document.body.classList.add('lift'); P.x = PLOT.x; P.y = PLOT.y; P.z = PLOT.z; P.h = 0; P.vx = P.vz = P.vy = 0; me.root.visible = true; me.cheer(2.2); music?.chime();
        finale = { t: reduce ? 9 : 0, card: setTimeout(showEnd, reduce ? 0 : 3400) }; ending.start(world.light.uNight.value > 0.4, reduce, renderer.domElement.height);
      });
    },
    leave() { if (!finale) return; cut(() => { if (!finale) return; endFinale(); P.x = 0; P.y = 0; P.z = 84; P.h = 0; C.yaw = 0; C.tx = P.x; C.tz = P.z; C.ty = 0.95; C.cur = C.dist; setCard(); me.wave(); }); },
    atDoor: () => !!seq, riding, down: goDown, skip: () => skipIntro(), motion: (on) => world.setTime(on),
    refreshSeen,
    // tour stop: land across the avenue from the building, facing its door
    visit(i) { const a = arrival(i); walking(); travelTo(a.x, a.z, a.h, () => { me.land(); P.h = a.h + Math.PI; me.point(1.1); setCard(); }); },
    // go into a building from wherever you are
    goIn(i, fast) {
      if (busy === 'entering' || busy === 'inside' || busy === 'lift') return;
      cur = i; setCard(); walking();
      if (reduce) { enterDoor(i, heroes[i].doors[1]); return; }
      const b = bestDoor(i);
      if (!b) { const a = arrival(i); travelTo(a.x, a.z, a.h, () => api.goIn(i)); return; }
      if (b.pp.len > (fast ? 14 : 60)) {
        const [x, z] = nearestWalkable(b.d.x + b.d.side * 2.6, b.d.z + 1.5);
        travelTo(x, z, Math.atan2(b.d.x - x, b.d.z - z), () => { const p2 = findPath(P.x, P.z, b.d.x, b.d.z); if (p2) walkPath(p2, () => enterDoor(i, b.d)); else enterDoor(i, b.d); });
      } else walkPath(b.pp, () => enterDoor(i, b.d));
    },
    jump(i) {
      endLift(); endFinale();
      const d = heroes[i].doors[1];
      P.x = d.x; P.z = d.z; P.h = Math.atan2(-d.side, 0); C.yaw = d.side * Math.PI / 2; C.tx = d.x; C.tz = d.z; C.cur = C.dist; C.lift = 0;
      travel = null; path = null; swing = null; climb = null; webM.visible = false; P.y = 0; P.vy = 0; me.root.visible = false; busy = 'inside'; skipIntro();
    },
    back(i, then) { exitDoor(i, then); },
    // fly to one of the places I love and face it
    visitPlace(j, show) {
      const sp = world.spots[j]; if (!sp) return;
      const [x, z] = nearestWalkable(sp.x, sp.z);
      const tx = sp.fx !== undefined ? sp.fx : sp.gx, tz = sp.fx !== undefined ? sp.cz : sp.gz;
      walking();
      travelTo(x, z, Math.atan2(tx - x, tz - z), () => { me.land(); setCard(); if (show) showSpot(j); });
    },
  };

  // keys
  const keys = new Set();
  const typing = (e) => e.target.closest && e.target.closest('input,textarea,select,[contenteditable]');
  let moved = 0;
  const walking = () => { document.body.classList.add('walking'); $('workBtn').textContent = 'My work'; };
  addEventListener('keydown', (e) => {
    if (intro) { skipIntro(); return; }
    if (ride || pageOpen !== null || spotOpen >= 0 || workOpen || typing(e) || !$('list').hidden) return;
    const k = e.key.toLowerCase();
    if (k === 'f') { e.preventDefault(); if (!e.repeat) { fHeld = true; startSwing(); } return; }
    if (k === ' ') { if (e.target.closest?.('button,a,summary')) return; e.preventDefault(); if (!e.repeat) jump(); return; }
    if (/^(w|a|s|d|arrowup|arrowdown|arrowleft|arrowright|shift)$/.test(k)) {
      keys.add(k); if (k !== 'shift') { walking(); path = null; } if (k.startsWith('arrow')) e.preventDefault();
    } else if ((k === 'e' || (k === 'enter' && (e.target === document.body || e.target === el))) && (near >= 0 || nearP >= 0)) {
      e.preventDefault(); if (near >= 0) goIn(near); else showSpot(nearP);
    }
  });
  addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); keys.delete(k); if (k === ' ') jumpHeld = false; if (k === 'f') { fHeld = false; endSwing(true); } });
  addEventListener('blur', () => { keys.clear(); fHeld = false; endSwing(true); });
  $('prompt').addEventListener('click', () => { if (touch) $('enter').click(); });
  { const jb = $('jumpBtn');
    jb.addEventListener('pointerdown', (e) => { e.preventDefault(); jb.classList.add('on'); try { jb.setPointerCapture(e.pointerId); } catch (er) {} jump(); });
    const up = () => { jb.classList.remove('on'); jumpHeld = false; }; jb.addEventListener('pointerup', up); jb.addEventListener('pointercancel', up); }
  { const sb = $('swingBtn');
    sb.addEventListener('pointerdown', (e) => { sb.classList.add('on'); e.preventDefault(); try { sb.setPointerCapture(e.pointerId); } catch (er) {} fHeld = true; startSwing(); });
    const up = () => { sb.classList.remove('on'); fHeld = false; endSwing(true); }; sb.addEventListener('pointerup', up); sb.addEventListener('pointercancel', up); }

  // drag to look around, click a tower to go in, click the street to walk there
  const ndc = new THREE.Vector2(); let down = null, hovered = null, lastDrag = -9;
  const toNdc = (e) => { const r = el.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); };
  const ray = new THREE.Raycaster(), groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  const pointers = new Map(); let pinch = 0;
  el.addEventListener('pointerdown', (e) => {
    if (intro) { skipIntro(); return; }
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); down = null; return; }
    down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, id: e.pointerId, moved: false };
    try { el.setPointerCapture(e.pointerId); } catch (er) {}
    el.classList.add('drag');
  });
  // the figure watches the cursor, or a finger on the city
  let cursor = null;
  const watch = (e) => { if (reduce) { cursor = null; return; } if (e.pointerType === 'mouse' || e.target === el) cursor = [e.clientX, e.clientY]; };
  {
    addEventListener('pointermove', watch, { passive: true }); addEventListener('pointerdown', watch, { passive: true });
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => { if (e.pointerType !== 'mouse') cursor = null; });
    document.documentElement.addEventListener('mouseleave', () => { cursor = null; });
  }
  let lastMove = 0;
  el.addEventListener('pointermove', (e) => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) C.dist = Math.max(1.6, Math.min(9, C.dist * pinch / d)); pinch = d; return;
    }
    if (down && e.pointerId === down.id) {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) down.moved = true;
      if (down.moved && !seq) {
        const k = 3.4 / Math.max(innerHeight, 400);
        C.yaw -= (e.clientX - down.lx) * k;
        C.pitch = Math.max(-0.22, Math.min(1.1, C.pitch + (e.clientY - down.ly) * k));
        lastDrag = performance.now(); walking();
      }
      down.lx = e.clientX; down.ly = e.clientY;
      return;
    }
    if (e.pointerType !== 'mouse' || performance.now() - lastMove < 70) return;
    lastMove = performance.now(); toNdc(e);
    const id = world.pick(ndc);
    if (id !== hovered) { hovered = id; heroes.forEach((h, i) => labels[i].classList.toggle('on', h.p.id === id)); el.style.cursor = id ? 'pointer' : ''; }
  });
  const endDrag = (e) => {
    pointers.delete(e.pointerId); if (pointers.size < 2) pinch = 0;
    el.classList.remove('drag');
    if (!down || e.pointerId !== down.id) return;
    const mv = down.moved; down = null;
    if (mv || busy || e.type === 'pointercancel') return;
    toNdc(e);
    const id = world.pick(ndc); const i = heroes.findIndex((h) => h.p.id === id);
    if (i >= 0) { goIn(i); return; }
    ray.setFromCamera(ndc, camera);
    if (ray.ray.intersectPlane(groundPlane, hit) && Math.hypot(hit.x - P.x, hit.z - P.z) < 90) {
      const pp = findPath(P.x, P.z, hit.x, hit.z);
      if (pp) { walkPath(pp); flag = { x: hit.x, z: hit.z, t: 0 }; }
    }
  };
  let flag = null;
  el.addEventListener('pointerup', endDrag);
  el.addEventListener('pointercancel', endDrag);
  el.addEventListener('wheel', (e) => {
    e.preventDefault(); if (intro) { skipIntro(); return; }
    C.dist = Math.max(1.6, Math.min(9, C.dist * (1 + e.deltaY * 0.0012)));
  }, { passive: false });

  // touch stick: push it the way you want to go
  const joy = { x: 0, y: 0, id: null };
  if (touch) {
    const st = $('stick'), kn = $('knob');
    const moveKnob = (e) => {
      const r = st.getBoundingClientRect(), R = r.width / 2;
      let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R);
      const m = Math.hypot(dx, dy); if (m > R * 0.72) { dx *= R * 0.72 / m; dy *= R * 0.72 / m; }
      joy.x = dx / (R * 0.72); joy.y = dy / (R * 0.72);
      kn.style.transform = `translate(${dx}px,${dy}px)`;
    };
    st.addEventListener('pointerdown', (e) => { joy.id = e.pointerId; st.classList.add('live'); try { st.setPointerCapture(e.pointerId); } catch (er) {} moveKnob(e); walking(); path = null; });
    st.addEventListener('pointermove', (e) => { if (e.pointerId === joy.id) moveKnob(e); });
    const release = (e) => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; st.classList.remove('live'); kn.style.transform = ''; };
    st.addEventListener('pointerup', release); st.addEventListener('pointercancel', release);
  }

  // the minimap
  const map = $('map'); let mg = null; try { mg = map.getContext('2d'); } catch (e) {}
  const MX = (x) => (x + 48) / 96 * map.width, MZ = (z) => (z + 100) / 196 * map.height;
  let mapT = 0;
  function drawMap(now) {
    if (!mg) return;
    const w = map.width, hh = map.height;
    mg.clearRect(0, 0, w, hh);
    mg.fillStyle = '#16346f'; mg.fillRect(0, 0, w, hh);
    mg.strokeStyle = 'rgba(160,200,255,.18)'; mg.lineWidth = 2;
    const off = (now / 200) % 14;
    for (let y = -14 + off; y < hh; y += 14) { mg.beginPath(); mg.moveTo(0, y); mg.bezierCurveTo(w * .3, y - 5, w * .7, y + 5, w, y); mg.stroke(); }
    mg.fillStyle = '#3b3a52';
    mg.beginPath();
    if (mg.roundRect) mg.roundRect(MX(-44), MZ(-96), MX(44) - MX(-44), MZ(92) - MZ(-96), 14); else mg.rect(MX(-44), MZ(-96), MX(44) - MX(-44), MZ(92) - MZ(-96));
    mg.fill();
    mg.fillStyle = '#2f6b45'; mg.fillRect(MX(-11.5), MZ(PARK.z0), MX(11.5) - MX(-11.5), MZ(PARK.z1) - MZ(PARK.z0));
    mg.fillStyle = '#5fb6d6'; mg.beginPath(); mg.ellipse(MX(0), MZ(GARDEN_Z), MX(5.4) - MX(0), MZ(4.4) - MZ(0), 0, 0, 7); mg.fill();
    mg.strokeStyle = 'rgba(242,194,48,.5)'; mg.lineWidth = 2.5;
    for (const x of [-39, -26, -13, 0, 13, 26, 39]) { mg.beginPath(); mg.moveTo(MX(x), MZ(-94)); mg.lineTo(MX(x), MZ(77)); mg.stroke(); }
    mg.strokeStyle = 'rgba(242,194,48,.18)'; mg.lineWidth = 1.2;
    for (let z = -88; z <= 72; z += 8) { mg.beginPath(); mg.moveTo(MX(-40), MZ(z)); mg.lineTo(MX(40), MZ(z)); mg.stroke(); }
    mg.fillStyle = 'rgba(242,194,48,.25)'; mg.fillRect(MX(-40), MZ(77), MX(40) - MX(-40), MZ(90) - MZ(77));
    // your planned route
    if (path) {
      mg.setLineDash([5, 5]); mg.strokeStyle = '#fff3c4'; mg.lineWidth = 2.5; mg.beginPath(); mg.moveTo(MX(P.x), MZ(P.z));
      for (let q = path.k; q < path.pts.length; q++) mg.lineTo(MX(path.pts[q][0]), MZ(path.pts[q][1]));
      mg.stroke(); mg.setLineDash([]);
    }
    const pulse = 1 + Math.sin(now / 300) * 0.12;
    heroes.forEach((h, i) => {
      const x = MX(h.p.bx), y = MZ(h.p.bz), s = 15 * (i === cur ? pulse : 1);
      mg.fillStyle = h.p.col; mg.strokeStyle = i === cur ? '#fff3c4' : '#081230'; mg.lineWidth = 3;
      mg.beginPath(); mg.rect(x - s / 2, y - s / 2, s, s); mg.fill(); mg.stroke();
      if (seen.has(h.p.id)) { mg.fillStyle = '#ffe07a'; mg.font = 'bold 22px Figtree, sans-serif'; mg.textAlign = 'center'; mg.fillText('★', x, y - 12); }
    });
    world.spots.forEach((sp) => {
      const x = MX(sp.fx !== undefined ? sp.cx : sp.gx), y = MZ(sp.fx !== undefined ? sp.cz : sp.gz);
      mg.fillStyle = sp.pl.col; mg.strokeStyle = '#081230'; mg.lineWidth = 2;
      mg.beginPath(); mg.arc(x, y, 5.5, 0, 6.283); mg.fill(); mg.stroke();
    });
    const px = MX(P.x), pz = MZ(P.z);
    mg.save(); mg.translate(px, pz); mg.rotate(Math.PI - P.h);
    mg.fillStyle = 'rgba(255,224,122,.25)'; mg.beginPath(); mg.arc(0, 0, 14 * pulse, 0, 6.283); mg.fill();
    mg.fillStyle = '#ffffff'; mg.strokeStyle = '#081230'; mg.lineWidth = 2.5;
    mg.beginPath(); mg.moveTo(0, -12); mg.lineTo(8, 9); mg.lineTo(0, 4); mg.lineTo(-8, 9); mg.closePath(); mg.fill(); mg.stroke();
    mg.restore();
  }
  map.addEventListener('click', (e) => {
    if (busy) return;
    if (compact.matches) setTimeout(() => setMap(false), 250);
    const r = map.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * map.width, y = (e.clientY - r.top) / r.height * map.height;
    let best = -1, bd = 26;
    heroes.forEach((h, i) => { const d = Math.hypot(MX(h.p.bx) - x, MZ(h.p.bz) - y); if (d < bd) { bd = d; best = i; } });
    if (best >= 0) { cur = best; setCard(); api.visit(best); return; }
    let bp = -1, bpd = 12;
    world.spots.forEach((sp, j) => { const d = Math.hypot(MX(sp.fx !== undefined ? sp.cx : sp.gx) - x, MZ(sp.fx !== undefined ? sp.cz : sp.gz) - y); if (d < bpd) { bpd = d; bp = j; } });
    if (bp >= 0) { api.visitPlace(bp, true); return; }
    // anywhere else on the island: fly there
    const wx = x / map.width * 96 - 48, wz = y / map.height * 196 - 100;
    const [nx, nz] = nearestWalkable(wx, wz);
    walking(); travelTo(nx, nz, C.yaw + Math.PI);
  });

  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight, false); world.setSize(innerWidth, innerHeight); lift.layout(innerWidth, innerHeight); });

  // which door are you standing at?
  function nearDoor() {
    if (busy || swing || P.y > 0.3) return -1;
    let best = -1, bd = 1.7;
    heroes.forEach((h, i) => h.doors.forEach((d) => { const q = Math.hypot(P.x - d.x, P.z - d.z); if (q < bd) { bd = q; best = i; } }));
    return best;
  }

  function nearPlace() {
    if (busy || swing || P.y > 0.3 || pageOpen !== null) return -1;
    let best = -1, bd = 2.3;
    world.spots.forEach((sp, j) => { const q = Math.hypot(P.x - sp.x, P.z - sp.z); if (q < bd) { bd = q; best = j; } });
    return best;
  }

  // the opening: the map unfolds, the city rises, colour arrives, and the camera comes down to you
  const paperMap = !reduce && !location.hash && !workOpen ? opening.makeMap(world) : null;
  if (paperMap) { world.scene.add(paperMap.mesh); paperMap.set(0, 1); world.setBare(1); world.setRise(0); world.setPaint(0); }
  const at = (...q) => new THREE.Vector3(...q), up = Math.max(1, 0.62 / camera.aspect); // a phone starts higher, to see the whole sheet
  let intro = paperMap && { t: 0, near: 1, drawn: 0, ready: false, skip: false, via: [at(0, 232 * up, 40), at(62, 105, 205), at(4, 14, 104)], from: at(0, 0, -2), look: at(-4, 14, 20) };
  // one step of the opening. The city is drawn on the open map while the graphics chip gets it ready; only then does it rise
  function playIntro(raw) {
    raw = Math.min(raw, 0.2);
    intro.drawn = Math.min(1, intro.drawn + (intro.ready ? raw * 2.5 : (0.96 - intro.drawn) * raw / 3.2));
    intro.t = Math.min(intro.t + raw, intro.drawn < 1 ? opening.OPEN : 99); intro.near = Math.max(0, 1 - intro.t / 0.9);
    const o = opening.openingAt(intro.t), k = o.camera, e = k * k * (3 - 2 * k), f = 1 - e;
    paperMap.set(o.unfold, o.map, intro.drawn); world.setRise(o.rise); world.setBare(1 - o.fill); world.setPaint(o.paint); document.body.classList.toggle('paper', o.fill < 0.25);
    const pop = Math.max(0, Math.min(1, (intro.t - 4.7) / 0.5)); me.root.scale.setScalar(Math.max(0.001, pop * (1 + Math.sin(pop * Math.PI) * 0.18)));
    const [a, c, b] = intro.via;
    v.set(f * f * a.x + 2 * e * f * c.x + e * e * b.x, f * f * a.y + 2 * e * f * c.y + e * e * b.y, f * f * a.z + 2 * e * f * c.z + e * e * b.z);
    camera.position.lerpVectors(v, camGoal, Math.pow(k, 4));
    tgt.lerpVectors(intro.from, intro.look, Math.min(1, e * 1.6)); tgt.lerp(webD.set(C.tx, C.ty, C.tz), Math.pow(k, 3)); { const n = intro.near * intro.near * (3 - 2 * intro.near); camera.position.lerp(tgt, 0.52 * n); } camera.lookAt(tgt); // the folded map starts close to you
    return o.done;
  }
  function skipIntro() {
    if (!intro) return;
    if (!intro.ready) { intro.skip = true; return; } // nothing to skip to yet
    intro = null; $('skip').hidden = true;
    world.setBare(0); world.setRise(1); world.setPaint(1); paperMap.dispose(); me.root.scale.setScalar(1);
    document.body.classList.remove('intro', 'paper'); ending.open();
    setTimeout(() => me.wave(), 300);
  }

  const v = new THREE.Vector3(), camGoal = new THREE.Vector3();
  const angLerp = (a, b, k) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * k; };
  let settled = false, shown = 0, lit = -1, pull = 0, touched = performance.now(); for (const n of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) addEventListener(n, () => { touched = performance.now(); }, { passive: true }); let idle = 0, pointed = -1, stepT = 0, last = performance.now(), first = true, dead = false, postOn = !low; const perf = { t: 0, n: 0 };
  function frame(now) {
    if (dead) return;
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000;
    const dt = Math.min(0.05, raw); last = now;
    // the light follows the clock, easing over when you pick another hour
    { const goal = preview ?? day.hourOf(new Date()), d = Math.abs(goal - shown);
      if (first || reduce || d < 0.002) shown = goal; else shown = day.easeHour(shown, goal, 1 - Math.exp(-dt * 6));
      if (shown !== lit) { lit = shown; world.setHour(shown); } }
    // a tower you've been inside takes its colour, from the door up
    if (pageOpen === null && !ride) for (const h of heroes) if (h.sketch.value > 0 && seen.has(h.p.id)) h.sketch.value = reduce ? 0 : Math.max(0, h.sketch.value - dt / 1.6);
    if (ride && ride.state.phase !== 'roof' && liftFrame(dt)) return;
    if (owed >= 0 && !busy && !seq && !travel && !ride && !intro && pageOpen === null && !workOpen && spotOpen < 0 && (owed += dt) > 2.4) api.finale();
    // if this device can't keep up: first no finer than the screen asks for, then without the costly light. Never below 1:1, so it stays sharp.
    if (!first && !intro && !travel && document.visibilityState === 'visible' && !settled) {
      perf.t += raw; perf.n++;
      if (perf.t > 3) {
        if (perf.t / perf.n > 1 / 28) {
          if (renderer.getPixelRatio() > 1) { renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight, false); world.setSize(innerWidth, innerHeight); }
          else if (postOn) { world.setPost(false); postOn = false; }
          else settled = true;
        }
        perf.t = 0; perf.n = 0;
      }
    }

    // where you want to go this frame
    let ix = 0, iy = 0, run = keys.has('shift');
    if (!busy && pageOpen === null && spotOpen < 0) {
      if (keys.has('w') || keys.has('arrowup')) iy += 1;
      if (keys.has('s') || keys.has('arrowdown')) iy -= 1;
      if (keys.has('d') || keys.has('arrowright')) ix += 1;
      if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
      if (joy.x || joy.y) { ix += joy.x; iy -= joy.y; if (Math.hypot(joy.x, joy.y) > 0.92) run = true; }
    }
    let gx = 0, gz = 0;
    const fx = -Math.sin(C.yaw), fz = -Math.cos(C.yaw);
    if (ix || iy) {
      path = null; flag = null;
      const m = Math.max(1, Math.hypot(ix, iy));
      gx = (fx * iy + -fz * ix) / m; gz = (fz * iy + fx * ix) / m;
    } else if (path && !busy) {
      const wp = path.pts[path.k], dx = wp[0] - P.x, dz = wp[1] - P.z, d = Math.hypot(dx, dz);
      run = path.run;
      if (d < 0.22) { path.k++; if (path.k >= path.pts.length) { const done = path.done; path = null; flag = null; done && done(); } }
      else { gx = dx / d; gz = dz / d; if (d < 0.8 && path.k === path.pts.length - 1) { gx *= d / 0.8 + 0.2; gz *= d / 0.8 + 0.2; } }
    }
    const spd = run ? 5.4 : 2.5;
    const bx = P.x, bz = P.z;
    if ((swing || climb) && (busy || seq || travel)) { swing = null; climb = null; webM.visible = false; }
    const floorNow = world.floorAt(P.x, P.z, P.y);
    const grounded = !swing && !climb && P.y <= floorNow + 0.02 && P.vy <= 0;
    if (grounded) { P.y = floorNow; P.vy = 0; coyote = 0.12; } else coyote = Math.max(0, coyote - dt);
    if (swing) {
      const a = swing.a; swing.t += dt;
      // heavier on the way down than on the way up, so the arc has weight
      let vx = swing.vx, vy = swing.vy - 18 * dt, vz = swing.vz;
      { const v2 = Math.hypot(vx, vy, vz), drag = Math.max(0, 1 - 0.012 * v2 * dt); vx *= drag; vy *= drag; vz *= drag; }
      // pump only through the low part of the arc, like kicking on a playground swing; steer a little
      const low = P.y + 1 < a.y - swing.L * 0.6 ? 1 : 0.25;
      vx += (swing.fx * 7 * low + gx * 2.5) * dt; vz += (swing.fz * 7 * low + gz * 2.5) * dt;
      if (swing.t < swing.reel) { // off the street: reel in, so the line lifts you
        const dx = a.x - P.x, dy = a.y - (P.y + 1), dz = a.z - P.z, dd = Math.hypot(dx, dy, dz) || 1, pull = 26 * dt;
        vx += dx / dd * pull; vy += dy / dd * pull; vz += dz / dd * pull;
        swing.L = Math.max(swing.Lmin, swing.L - 10 * dt);
      }
      let nx = P.x + vx * dt, ny = P.y + vy * dt, nz = P.z + vz * dt;
      const hx = nx - a.x, hy = ny + 1 - a.y, hz = nz - a.z, hd = Math.hypot(hx, hy, hz);
      if (hd > swing.L) { // the line goes taut: it stretches a touch, then pulls you round the arc
        const L2 = swing.L * 1.02, k = Math.min(1, L2 / hd); nx = a.x + hx * k; ny = a.y + hy * k - 1; nz = a.z + hz * k;
        const vr = (vx * hx + vy * hy + vz * hz) / hd;
        if (vr > 0) { vx -= vr * hx / hd; vy -= vr * hy / hd; vz -= vr * hz / hd; }
        const pull = (hd - swing.L) * 30 * dt; vx -= hx / hd * pull; vy -= hy / hd * pull; vz -= hz / hd * pull;
      }
      const vs = Math.hypot(vx, vy, vz); if (vs > 22) { vx *= 22 / vs; vy *= 22 / vs; vz *= 22 / vs; }
      // walls: swing into a tall one and you grab it; a low one you bounce off
      let grab = null;
      for (const ax of [0, 1]) {
        const tx = ax ? P.x : nx, tz = ax ? nz : P.z;
        if (!world.onIsland(tx, tz)) { if (ax) vz *= -0.2; else vx *= -0.2; continue; }
        const hit = world.hitAt(tx, ny, tz);
        if (!hit) { if (ax) P.z = tz; else P.x = tx; continue; }
        if (hit[5] - ny > 0.9) { grab = [hit, ax ? 0 : (vx > 0 ? -1 : 1), ax ? (vz > 0 ? -1 : 1) : 0]; break; }
        ny = Math.max(ny, hit[5]); if (vy < 0) vy = 0; if (ax) P.z = tz; else P.x = tx; // a low ledge: skim over it
      }
      if (grab) { P.y = Math.max(ny, world.floorAt(P.x, P.z, ny)); swing.vx = swing.vz = swing.vy = 0; endSwing(false); startClimb(grab[0], grab[1], grab[2]); }
      else {
      const fl = world.floorAt(P.x, P.z, Math.max(ny, P.y));
      P.y = Math.max(fl, ny);
      swing.vx = vx; swing.vy = vy; swing.vz = vz;
      // past the anchor and slowing near the top of the arc: the moment to let go
      const ahead = (P.x - a.x) * swing.fx + (P.z - a.z) * swing.fz;
      const apex = ahead > 0.5 && vy < 1.5 && swing.t > 0.35;
      if (P.y <= fl && vy < 0 && swing.t > 0.35) { const hard = vy < -9; endSwing(false); if (hard) me.land(); }
      else if (swing.t > 3.6 || P.y + 1 > a.y - 0.3 || (fHeld && apex)) { endSwing(true); swingAgain = 0.12; }
      }
    }
    else if (climb) { if (!seq && !travel) climbStep(dt, gx, gz, run); }
    else if (!seq && !travel) {
      if (grounded) { const k = Math.min(1, dt * 10); P.vx += (gx * spd - P.vx) * k; P.vz += (gz * spd - P.vz) * k; }
      else { // in the air you keep your momentum and can only nudge it
        const h0 = Math.hypot(P.vx, P.vz);
        P.vx += gx * 7 * dt; P.vz += gz * 7 * dt;
        const h1 = Math.hypot(P.vx, P.vz), cap = Math.max(h0, spd);
        if (h1 > cap) { P.vx *= cap / h1; P.vz *= cap / h1; }
        P.vx *= 1 - 0.1 * dt; P.vz *= 1 - 0.1 * dt;
        // hold jump to go higher; you fall faster than you rise
        P.vy = Math.max(-34, P.vy - (P.vy > 0 ? (jumpHeld ? 12 : 26) : 22) * dt);
      }
      moveBody(dt, gx, gz, grounded);
    }
    if (!swing && !climb && fHeld && swingAgain > 0 && P.y > world.floorAt(P.x, P.z, P.y) + 0.5) { swingAgain -= dt; if (swingAgain <= 0) startSwing(); } // keep slinging while F is held
    let real = Math.hypot(P.x - bx, P.z - bz) / Math.max(dt, 1e-4);
    if (path && real < 0.2 && (gx || gz)) { path.stuck += dt; if (path.stuck > 0.8) { path = null; flag = null; } }
    if (Math.hypot(P.vx, P.vz) > 0.25 && !seq) P.h = angLerp(P.h, Math.atan2(P.vx, P.vz), Math.min(1, dt * 12));
    // left alone for a moment: turn to face the visitor, and show the door you are standing at
    if (real < 0.08 && grounded && !busy && !seq && !travel && !path && !swing && !climb && pageOpen === null && !intro) {
      idle += dt;
      if (idle > 2) P.h = reduce ? C.yaw : angLerp(P.h, C.yaw, Math.min(1, dt * 4));
      if (idle > 2.8 && near >= 0 && pointed !== near) { pointed = near; me.point(); }
    } else { idle = 0; if (near < 0) pointed = -1; }
    moved += real * dt; if (moved > 25) document.body.classList.add('learned');

    // door scenes: walking in, walking out
    if (seq) {
      seq.t += dt;
      const d = seq.d;
      if (seq.kind === 'in') {
        const k = Math.min(1, seq.t / 0.45);
        P.h = angLerp(seq.h0, seq.h1, ease(k)); C.yaw = angLerp(seq.yaw0, seq.yaw1, Math.min(1, seq.t / 0.9));
        C.pitch += (0.12 - C.pitch) * Math.min(1, dt * 3);
        if (seq.t > 0.2) { P.x -= d.side * 1.5 * dt; real = 1.5; }
        if (Math.abs(P.x - d.wall) < 0.12 || (P.x - d.wall) * d.side < 0) me.root.visible = false;
        if (seq.t > 0.4 && !seq.wiped) { seq.wiped = true; $('fade').style.opacity = 0.95; if (anim) anim.animate($('fade'), { clipPath: ['circle(0% at 50% 55%)', 'circle(130% at 50% 55%)'], duration: 350, ease: 'inOutQuad' }); }
        if (seq.t > 0.8) { const i = seq.i; seq = null; world.setDoor(i, 0, 0); if (FLOORS[PROJECTS[i].id]) startLift(i); else { busy = 'inside'; showPage(i); } }
      } else {
        if (seq.t > 0.2) { P.x += d.side * 1.6 * dt; real = 1.6; }
        if ((P.x - d.x) * d.side >= 0) { P.x = d.x; real = 0; }
        if (seq.t > 0.7) { world.setDoor(seq.i, d.side, 0); const then = seq.then; seq = null; busy = ''; then && then(); }
      }
    }

    // traveling over the rooftops
    if (travel) {
      travel.t += dt; const k = Math.min(1, travel.t / travel.dur), e = ease(k);
      camera.position.lerpVectors(travel.start, travel.end, e); camera.position.y += Math.sin(Math.PI * e) * travel.apex;
      tgt.lerpVectors(travel.look0, travel.look1, e); tgt.y += Math.sin(Math.PI * e) * 8;
      camera.lookAt(tgt);
      if (k > 0.5 && !travel.moved) { travel.moved = true; P.x = travel.x; P.z = travel.z; P.h = travel.h; P.vx = P.vz = 0; }
      if (k >= 1) { const t = travel; travel = null; busy = ''; C.yaw = t.yaw; C.pitch = t.pitch; C.tx = t.x; C.tz = t.z; C.cur = camera.position.distanceTo(t.look1); t.done && t.done(); }
    }

    const under = world.floorAt(P.x, P.z, P.y);
    me.root.position.set(P.x, under, P.z); me.root.rotation.y = P.h;
    let tilt = 0;
    if (swing) { // lean along the line: the angle between straight down and the rope, seen from the side
      const hx = P.x - swing.a.x, hz = P.z - swing.a.z, fwd = hx * Math.sin(P.h) + hz * Math.cos(P.h);
      tilt = Math.max(-1.1, Math.min(1.1, Math.atan2(-fwd, Math.max(0.5, swing.a.y - P.y - 1)))) * 0.8;
    }
    if (!travel && !climb && !swing && real > 0.3 && P.y <= under + 0.02) { stepT -= dt; if (stepT <= 0) { stepT = run && real > 3 ? 0.31 : 0.46; music?.step(); } } else stepT = 0;
    if (cursor && !travel && !intro) {
      v.set(P.x, P.y + 1, P.z).project(camera);
      me.look(lookAngles((cursor[0] - (v.x + 1) / 2 * innerWidth) / innerHeight, ((1 - v.y) / 2 * innerHeight - cursor[1]) / innerHeight, P.h - C.yaw));
    } else me.look(null);
    me.animate(dt, travel || climb ? 0 : real, run && real > 3, P.y - under, swing ? swing.vy : P.vy, !!swing, tilt, climb ? climb.rate : null);
    if (dizzy > 0) { dizzy -= dt; me.pose('dizzy', Math.max(0, Math.min(1, dizzy)), clockT += dt); }
    // the splash where the line sticks
    if (burst > 0) { burst = Math.max(0, burst - dt * 2.4); burstM.visible = burst > 0; burstM.scale.setScalar(0.6 + (1 - burst) * 2.2); }
    // speed: widen the lens and paint streaks at the edges
    const spd3 = swing ? Math.hypot(swing.vx, swing.vy, swing.vz) : (P.y > under + 0.5 && !climb ? Math.hypot(P.vx, P.vy, P.vz) : 0);
    speedK += (Math.max(0, Math.min(1, (spd3 - 7) / 10)) - speedK) * Math.min(1, dt * 4);
    { const f = fov0() + (reduce ? 0 : speedK * 12);
      if (Math.abs(f - camera.fov) > 0.05) {
        const g = world.glowMat && world.glowMat.uniforms.uScale;
        if (g) g.value *= Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.tan(THREE.MathUtils.degToRad(f / 2));
        camera.fov = f; camera.updateProjectionMatrix();
      } }
    speedEl.style.opacity = reduce ? 0 : (speedK * 0.85).toFixed(3);
    if (swing) {
      me.root.updateMatrixWorld(true); me.hand(handV);
      webD.set(swing.a.x - handV.x, swing.a.y - handV.y, swing.a.z - handV.z);
      const L = webD.length();
      webM.position.copy(handV); webM.quaternion.setFromUnitVectors(upV, webD.normalize());
      webM.scale.set(1, L * Math.min(1, swing.t / 0.12), 1); webM.visible = true;
    }
    pv.set(P.x, 0, P.z);
    crowd.update(dt, pv);

    // the follow camera
    if (!travel) {
      const kf = 1 - Math.exp(-dt * (swing ? 6 : 10));
      const air = P.y - under;
      C.ty += (0.95 + under + air * (swing || climb || air > 1.2 ? 0.92 : 0.6) - C.ty) * kf;
      C.tx += (P.x - C.tx) * kf; C.tz += (P.z - C.tz) * kf;
      if (path && !busy && now - lastDrag > 1500) C.yaw = angLerp(C.yaw, P.h + Math.PI, Math.min(1, dt * 1.4));
      if (swing && now - lastDrag > 1200 && Math.hypot(swing.vx, swing.vz) > 1.5) C.yaw = angLerp(C.yaw, Math.atan2(swing.vx, swing.vz) + Math.PI, Math.min(1, dt * 1.6));
      const far = C.dist + Math.min(4, (P.y - under) * 0.3) + (climb ? 1.4 : 0) + speedK * 2.5;
      const room = pickCamera({ yaw: C.yaw, pitch: C.pitch, dist: far, x: C.tx, y: C.ty, z: C.tz }, wall, LIFT_ONLY);
      C.lift += (room.pitch - C.pitch - C.lift) * Math.min(1, dt * 4);
      const want = camPose(C.yaw, C.pitch + C.lift, far, C.tx, C.ty, C.tz, camGoal);
      C.cur = want < C.cur ? want : C.cur + (want - C.cur) * Math.min(1, dt * 3);
      camPose(C.yaw, C.pitch + C.lift, C.cur, C.tx, C.ty, C.tz, camGoal);
      if (!busy) me.root.visible = C.cur >= 1.2;
      if (ride) { // on the roof: the camera hangs off the corner and drifts
        const a = 0.72 + Math.sin(now / 5200) * 0.12, wide = innerWidth > innerHeight;
        camera.position.set(P.x + Math.sin(a) * 4.2, P.y + 1.7, P.z + Math.cos(a) * 4.2); camera.lookAt(P.x + (wide ? 0.9 : 0), P.y + (wide ? 0.7 : -0.1), P.z - (wide ? 0.9 : 0));
        P.h = angLerp(P.h, a, Math.min(1, dt * 3));
      } else if (finale) { // close on the sign, then back until the whole city is in view
        finale.t += dt; const k = Math.min(1, finale.t / 9), e = k * k * (3 - 2 * k), wide = innerWidth > 760 && camera.aspect > 1.2, d = wide ? 9 + 7 * e : 12 + 3 * e;
        const aside = Math.min(1, Math.max(0, finale.t - 2.4) / 2), s = aside * aside * (3 - 2 * aside); // make room for the card
        camera.position.set(6.2 - 2.5 * e, 20.6 + 3 * e, 65 + d); camera.lookAt(6.3 + (wide ? 0.34 * d * s : 0), 20.6 + 0.8 * e - (wide ? 0 : 0.42 * d * s), 64); ending.update(dt);
      } else if (intro) {
        if (playIntro(raw)) skipIntro();
      } else {
        camera.position.copy(camGoal); camera.lookAt(C.tx, C.ty, C.tz);
        // left alone for a while, the camera drifts up the avenue and shows the whole scene; any input brings it back
        const away = !reduce && !busy && !path && !swing && !climb && idle > 14 && now - touched > 14000 && pageOpen === null && !workOpen && spotOpen < 0 && document.body.classList.contains('mapOpen') === false;
        pull = away ? Math.min(1, pull + dt / 14) : Math.max(0, pull - dt / 0.9);
        if (pull > 0) { const k = pull * pull * (3 - 2 * pull), s = Math.cos(C.yaw) < 0 ? -1 : 1, ax = Math.round((P.x - 6.5) / 13) * 13 + 6.5;
          const lane = Math.abs(P.x - Math.round(P.x / 13) * 13) < Math.abs(P.x - ax) ? Math.round(P.x / 13) * 13 : ax;
          camera.position.lerp(v.set(lane, P.y + 34 * Math.pow(k, 0.8), P.z + s * (5 + 33 * k)), Math.min(1, k * 3)); camera.lookAt(C.tx + (lane - C.tx) * k, C.ty + 3 * k, C.tz - s * 16 * k); }
      }
    }

    // doors you're standing at open a crack
    const n = nearDoor();
    if (n !== near) { if (near >= 0 && !busy) world.setDoor(near, 0, 0); near = n; setCard(); }
    const np = near >= 0 ? -1 : nearPlace();
    if (np !== nearP) { nearP = np; setCard(); }
    if (near >= 0) heroes[near].doors.forEach((d) => { if (Math.hypot(P.x - d.x, P.z - d.z) < 1.7) d.target = 0.28; });
    heroes.forEach((h, i) => { h.hover = (i === near || h.p.id === hovered || labels[i].matches(':hover')) ? 1 : 0; });

    world.update(dt, pv);
    world.render();

    // labels over the towers, and the prompt over a door
    const w = innerWidth, hgt = innerHeight;
    const hide = pageOpen !== null || spotOpen >= 0 || busy === 'entering' || busy === 'inside' || !!ride || !!intro || !!finale;
    const pr = $('prompt');
    if (near >= 0 && !hide && !busy) {
      const d = heroes[near].doors.reduce((a, b) => (Math.hypot(P.x - a.x, P.z - a.z) < Math.hypot(P.x - b.x, P.z - b.z) ? a : b));
      v.set(d.wall + d.side * 0.1, 1.62, d.z).project(camera); v.y -= 0.02;
      $('promptText').textContent = `${touch ? 'Tap Step inside for' : 'Enter'} ${heroes[near].p.name}`;
      pr.querySelector('kbd').hidden = touch;
      pr.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * hgt}px) translate(-50%,-100%)`;
      pr.classList.add('show');
    } else if (nearP >= 0 && !hide && !busy) {
      const sp = world.spots[nearP];
      v.set(sp.fx !== undefined ? sp.fx : sp.x, 2.2, sp.fx !== undefined ? sp.cz : sp.z).project(camera);
      $('promptText').textContent = `${touch ? 'Tap Look inside for' : 'Look inside'} ${sp.pl.name}`;
      pr.querySelector('kbd').hidden = touch;
      pr.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * hgt}px) translate(-50%,-100%)`;
      pr.classList.add('show');
    } else pr.classList.remove('show');
    if (now - mapT > 80) { mapT = now; drawMap(now); }

    if (first) {
      first = false;
      if (shaderFailed) { dead = true; flat('Projects'); return; }
      $('loading').classList.add('done');
      if (intro) {
        intro.ready = true;
        if (intro.skip || workOpen || location.hash) { skipIntro(); return; }
        $('skip').hidden = false;
      } else { document.body.classList.remove('intro', 'paper'); ending.open(); }
    }
  }
  W = api;
  refreshSeen();
  fromHash();
  groundWords().then((c) => { if (c) world.paintGround(c, 0, 79.6, 11, 5.5); }).catch(() => {});
  const signFonts = Promise.race([Promise.all([document.fonts.load('700 80px Cinzel'), document.fonts.load('80px "Bebas Neue"'), document.fonts.load('80px "Rozha One"'), document.fonts.load('700 30px Figtree')]), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  if (intro) { // the map needs next to nothing, so it opens at once
    let was = performance.now(); music?.rustle();
    const show = () => { renderer.setClearColor('#f3ead6'); renderer.render(paperMap.mesh, camera); };
    playIntro(0); show(); $('loading').classList.add('done'); // drawn before the city joins the queue, or it would wait behind it
    await new Promise((ok) => setTimeout(ok, 120));
    requestAnimationFrame(function paper(now) {
      if (dead || !intro || intro.ready || !first) return;
      requestAnimationFrame(paper); playIntro((now - was) / 1000); was = now; show();
    });
  }
  try { await world.prepare(); } catch (e) {}
  await signFonts; world.addSigns(signCanvas); world.addPlaceArt(placeCanvas); // after the rest, so painting them doesn't stall the map
  last = performance.now(); requestAnimationFrame(frame);
  setTimeout(() => { world.prepare(lift.scene).then(() => world.prepare(ending.group)).catch(() => {}); }, 7000); // so the first ride starts without a hitch
}

start().catch(() => { flat('Projects'); });
}
