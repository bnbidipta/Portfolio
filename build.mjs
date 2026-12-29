// Writes the crawlable HTML from projects.js: node build.mjs (then commit the output).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ICONS } from './icons.js';

const SITE = 'https://bnbidipta.runs-on.dev';
const root = (f) => new URL(f, import.meta.url);

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const load = () => import('data:text/javascript,' + encodeURIComponent(readFileSync(root('./projects.js'), 'utf8')));

const liveLink = (p) => p.live
  ? `<a href="${esc(p.live)}" rel="noopener">${p.live.startsWith('https://github.com/') ? 'View on GitHub' : 'Try it live'}</a>` : '';

const CSS = `@font-face{font-family:Figtree;font-weight:400 700;font-display:swap;src:url(/fonts/figtree.woff2) format("woff2")}
body{margin:0;background:#081230;color:#f6eed4;font:17px/1.65 Figtree,system-ui,sans-serif}h1,h2{font-weight:700;letter-spacing:-.02em}
main{max-width:720px;margin:0 auto;padding:24px 16px 64px}
a{color:#f2c230}h1{font-size:40px;line-height:1.1;margin:16px 0 8px;color:#fff3c4}h2{font-size:22px;margin:32px 0 8px;color:#fff3c4}
p{margin:0 0 12px;color:#c9d3ee}dt{color:#aab6da;font-size:14px}dd{margin:0 0 12px}nav{display:flex;flex-wrap:wrap;gap:8px 16px}
footer{display:flex;gap:8px;margin-top:32px;padding-top:16px;border-top:1px solid #33406e}footer a{display:grid;place-items:center;width:44px;height:44px;border:1.5px solid #8a7330;border-radius:6px;color:#f6eed4}.lead{font-size:21px;color:#f6eed4}`;

const contactLinks = ({ github, linkedin, email, cv }) => [['CV', cv], ['GitHub', github], ['LinkedIn', linkedin], ['Email', email && 'mailto:' + email]]
  .filter(([, href]) => href).map(([l, href]) => `<a href="${esc(href)}" aria-label="${l}" title="${l}">${ICONS[l]}</a>`).join('');

function page(p, { ABOUT, CASES, SECTIONS }) {
  const cs = CASES[p.id];
  const url = `${SITE}/work/${p.id}/`;
  const title = `${p.name}: ${p.line} · ${ABOUT.name}`;
  const facts = [['My role', cs.role], ['AI used', cs.ai], ['Result', cs.metric], ['Status', cs.status]]
    .filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');
  const sections = SECTIONS.filter(([k]) => cs[k]).map(([k, h]) => `<h2>${esc(h)}</h2>\n<p>${esc(cs[k])}</p>`).join('\n');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(p.about)}">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(p.about)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<style>${CSS}</style>
</head>
<body>
<main>
<nav><a href="/">${esc(ABOUT.name)}, ${esc(ABOUT.role)}</a><a href="/#work">All work</a></nav>
<h1>${esc(p.name)}</h1>
<p class="lead">${esc(cs.title)}.</p>
<p>${esc(p.about)}</p>
<dl>${facts}</dl>
${sections}
<nav>${liveLink(p)}<a href="/#${p.id}">See it in the city</a></nav>
<footer>${contactLinks(ABOUT)}</footer>
</main>
</body>
</html>
`;
}

export function render(data, indexHtml) {
  const { PROJECTS, CASES } = data;
  const real = PROJECTS.filter((p) => !p.placeholder && CASES[p.id]);
  const out = {};
  for (const p of real) out[`work/${p.id}/index.html`] = page(p, data);
  // Same content the script draws into #workItems, so readers without JavaScript see it too.
  const cards = real.map((p, i) => `${i === 3 ? '<li class="more"><h3>More builds</h3></li>\n' : ''}<li style="--i:${i};--c:${esc(p.col)}"><h3><small>${esc(p.name)}</small>${esc(CASES[p.id].title)}</h3><p>${esc(CASES[p.id].brief || p.line)}</p><div class="row"><a class="btn" href="/work/${p.id}/">Full write-up</a></div></li>`).join('\n');
  out['index.html'] = indexHtml.replace(/\r\n/g, '\n')
    .replace(/<!--work:start-->[\s\S]*?<!--work:end-->/, () => `<!--work:start-->\n${cards}\n<!--work:end-->`);
  out['index.html'] = out['index.html'].replace(/<!--contact:start-->[\s\S]*?<!--contact:end-->/, () => `<!--contact:start-->${contactLinks(data.ABOUT)}<!--contact:end-->`);
  out['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['/', ...real.map((p) => `/work/${p.id}/`)].map((u) => `<url><loc>${SITE}${u}</loc></url>`).join('\n')}
</urlset>
`;
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = render(await load(), readFileSync(root('./index.html'), 'utf8'));
  for (const [f, body] of Object.entries(out)) {
    const path = fileURLToPath(root('./' + f));
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, body);
  }
  console.log(Object.keys(out).join('\n'));
}
