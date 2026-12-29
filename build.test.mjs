import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { render, load, esc } from './build.mjs';

const data = await load();
const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const html = read('./index.html'), app = read('./app.js');
const out = render(data, html);
const real = data.PROJECTS.filter((p) => !p.placeholder);
const SITE = 'https://bnbidipta.runs-on.dev';

test('every project has its own page with its name and AI reasoning', () => {
  for (const p of real) {
    const page = out[`work/${p.id}/index.html`];
    assert.ok(page, p.id);
    assert.ok(page.includes(`<h1>${esc(p.name)}</h1>`), p.id);
    assert.ok(page.includes(esc(data.CASES[p.id].whyAI)), p.id);
    assert.ok(page.includes(`<link rel="canonical" href="${SITE}/work/${p.id}/">`), p.id);
  }
});

test('the served home page lists every project with a link to its page', () => {
  for (const p of real) {
    assert.ok(out['index.html'].includes(`href="/work/${p.id}/"`), p.id);
    assert.ok(out['index.html'].includes(esc(p.name)), p.id);
  }
});

test('the sitemap lists the home page and every project page', () => {
  for (const u of ['/', ...real.map((p) => `/work/${p.id}/`)]) assert.ok(out['sitemap.xml'].includes(`<loc>${SITE}${u}</loc>`), u);
});

test('case study text is escaped', () => {
  const hostile = { ...data, CASES: structuredClone(data.CASES) };
  hostile.CASES[real[0].id].brief = '<b>&"';
  const page = render(hostile, html)[`work/${real[0].id}/index.html`];
  assert.ok(page.includes('&lt;b&gt;&amp;&quot;'));
  assert.ok(!page.includes('<b>&"'));
});

test('empty sections are left out', () => {
  assert.ok(!out['work/myoutfits/index.html'].includes('What I would do next'));
});

test('committed files match the generator (run: node build.mjs)', () => {
  for (const [f, body] of Object.entries(out)) assert.equal(read('./' + f), body, f);
});

test('home page has search and share metadata', () => {
  for (const s of [`<link rel="canonical" href="${SITE}/">`, 'property="og:title"', 'property="og:description"', `property="og:image" content="${SITE}/og.jpg"`, `property="og:url" content="${SITE}/"`, 'name="twitter:card" content="summary_large_image"', 'rel="icon"'])
    assert.ok(html.includes(s), s);
  assert.ok(!html.includes('claude:search'));
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(ld['@type'], 'ProfilePage');
  assert.equal(ld.mainEntity['@type'], 'Person');
  assert.equal(ld.mainEntity.name, data.ABOUT.name);
  assert.equal(ld.mainEntity.jobTitle, data.ABOUT.role);
  assert.ok(ld.mainEntity.description);
  assert.deepEqual(ld.mainEntity.sameAs, [data.ABOUT.linkedin, data.ABOUT.github]);
  assert.match(read('./robots.txt'), new RegExp(`Sitemap: ${SITE}/sitemap.xml`));
  assert.ok(readFileSync(new URL('./og.jpg', import.meta.url)).length > 10000);
});

test('first screen: the key hints stay folded away', () => {
  assert.match(html, /<details id="keys"><summary/);
});

test('GitHub links say so, and GitHub is a contact', () => {
  assert.ok(out['work/overtone/index.html'].includes('>View on GitHub</a>'));
  assert.ok(app.includes("one('GitHub', linkOk(ABOUT.github)"));
  assert.equal(app.match(/liveLabel\(p\.live\)/g)?.length, 3);
});

test('the CV link is set only when the file exists', async () => {
  const { existsSync } = await import('node:fs');
  assert.equal(data.ABOUT.cv, existsSync(new URL('./cv.pdf', import.meta.url)) ? `${SITE}/cv.pdf` : '');
});

test('contact links are in the served HTML', () => {
  for (const href of [data.ABOUT.github, data.ABOUT.linkedin, 'mailto:' + data.ABOUT.email])
    assert.ok(out['index.html'].includes(`href="${href}"`), href);
});

test('every case study gives the brief, the role, one decision and what happened', () => {
  for (const p of real) for (const k of ['brief', 'part', 'decision', 'outcome']) assert.ok(data.CASES[p.id][k], `${p.id} ${k}`);
  assert.deepEqual(data.SECTIONS.slice(0, 4).map(([k]) => k), ['brief', 'part', 'decision', 'outcome']);
});

test('AI projects lead', () => {
  assert.deepEqual(real.map((p) => p.id), ['nestora', 'ledger', 'oneread', 'overtone', 'myoutfits']);
});

test('every lift card is short, and the headline number keeps its source', async () => {
  const { FLOORS, PROJECTS } = await load();
  for (const [id, floors] of Object.entries(FLOORS)) {
    assert.ok(PROJECTS.some((p) => p.id === id), id);
    for (const f of floors) {
      assert.ok(f.text.trim().split(/\s+/).length <= 18, f.title);
      if (f.text.includes('97.6%')) assert.match(f.text, /500 synthetic briefs/);
    }
  }
});

test('every project tower has a lift, and every floor a drawing', async () => {
  const { ART } = await import('./art.js');
  for (const p of real) { assert.ok(data.FLOORS[p.id]?.length >= 5, p.id); for (const f of data.FLOORS[p.id]) assert.equal(typeof ART[f.art], 'function', `${p.id} ${f.art}`); }
});

test('the site loads only its own files, and says so in its headers', () => {
  const h = JSON.parse(read('./vercel.json')).headers[0].headers, csp = h.find((x) => x.key === 'Content-Security-Policy').value;
  assert.match(csp, /script-src 'self';/); assert.match(csp, /frame-ancestors 'none'/); assert.ok(!/https?:/.test(csp));
  for (const [, src] of html.matchAll(/<(?:script|img)[^>]* src="([^"]+)"/g)) assert.ok(src.startsWith('/'), src);
  for (const [, href] of html.matchAll(/<link rel="(?:stylesheet|preload|modulepreload)" href="([^"]+)"/g)) assert.ok(readFileSync(new URL('.' + href, import.meta.url)).length, href);
  assert.ok(!/<script(?![^>]*(?: src=|ld\+json))/.test(html), 'an inline script would be blocked');
});

test('contact links are icons with names', () => {
  for (const n of ['GitHub', 'LinkedIn', 'Email']) assert.match(out['index.html'], new RegExp(`aria-label="${n}" title="${n}"><svg`));
});

test('the opening line, its proof and the ending are in the page', () => {
  assert.ok(html.includes(`id="proof">${data.ABOUT.proof}<`)); assert.ok(html.includes('What should we build here?'));
  assert.ok(!/id="(bar|ask)"/.test(html), 'no progress bar, no question before the opening');
  const top = html.match(/<header class="top">[\s\S]*?<\/header>/)[0], rail = html.match(/<nav class="rail"[\s\S]*?<\/nav>/)[0];
  assert.ok(!/<p|<button|class="dock"/.test(top), 'only the name and links on the left');
  for (const id of ['map', 'workBtn', 'next', 'clockBtn', 'soundBtn', 'keys']) assert.ok(rail.includes(`id="${id}"`), id + ' is in the one column');
});
