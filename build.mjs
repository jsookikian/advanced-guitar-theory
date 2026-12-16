// Builds the lesson site. One lesson = one folder:
//   src/lessons/<id>/main.tsx      the lesson's React entry (default-exports its App)
//   lessons/<id>/lesson.json       { title, summary, level, category, order } for the catalog and the page <title>
// Output (committed, because a Forma Managed space serves files as they are):
//   lessons/<id>/app.js + index.html, and the catalog at index.html.
import { build } from "esbuild";
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";

const dev = process.argv.includes("--dev");
// Crawlers (iMessage, Slack, X, Facebook, LinkedIn) need absolute URLs for the link preview, so every og/twitter URL is built from SITE_URL.
// Default: the GitHub Pages site. The Forma copy builds with SITE_URL=https://advanced-guitar-theory.tryforma.com/ (runtime asset paths still use SITE_ROOT).
const SITE_URL = (process.env.SITE_URL || "https://jsookikian.github.io/advanced-guitar-theory/").replace(/\/?$/, "/");
const SITE_NAME = "Advanced Guitar Theory";
const CATALOG_DESC = "Short, interactive fretboard lessons for players who already know their pentatonics.";
// Link-preview metadata for one page: Open Graph + Twitter card, the share card image (1200x630) and the favicon.
const ogMeta = (o) => `<meta name="description" content="${esc(o.desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(SITE_NAME)}">
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(o.desc)}">
<meta property="og:url" content="${esc(SITE_URL + o.path)}">
<meta property="og:image" content="${esc(SITE_URL + o.image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(o.alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(o.title)}">
<meta name="twitter:description" content="${esc(o.desc)}">
<meta name="twitter:image" content="${esc(SITE_URL + o.image)}">
<meta name="twitter:image:alt" content="${esc(o.alt)}">
<link rel="icon" type="image/svg+xml" href="${esc(SITE_URL)}favicon.svg">`;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ids = readdirSync("src/lessons", { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(`src/lessons/${d.name}/main.tsx`)).map((d) => d.name);

const metas = Object.fromEntries(ids.map((id) => [id, JSON.parse(readFileSync(`lessons/${id}/lesson.json`, "utf8"))]));
// "Helps to know": lesson.json lists helpful (not required) background as { topic, why, lesson? }. A topic links to its lesson once
// that lesson exists; until then it reads "coming soon".
const helpful = (meta) => (meta.helpful ?? []).map((h) => ({ topic: h.topic, why: h.why, href: h.lesson && metas[h.lesson] ? `lessons/${h.lesson}/index.html` : null }));
// A series: lessons that share lesson.json `series: { id, title, part, name, summary? }` are parts of one larger lesson. Each part is its
// own page; its last step links to the next part (`__NEXT__`), and the catalog lists the parts together under the series title.
const nextPart = (id) => {
  const s = metas[id].series;
  if (!s) return null;
  const n = Object.entries(metas).find(([, m]) => m.series?.id === s.id && m.series.part === s.part + 1);
  return n ? { href: `lessons/${n[0]}/index.html`, title: n[1].series.name, part: n[1].series.part } : null;
};
const lessons = [];
for (const id of ids) {
  const meta = metas[id];
  await build({
    entryPoints: [`src/lessons/${id}/main.tsx`],
    bundle: true,
    minify: !dev,
    outfile: `lessons/${id}/app.js`,
    jsx: "automatic",
    alias: { "grok/canvas": "./src/shared/grok-canvas-shim.ts" },
    define: { "process.env.NODE_ENV": dev ? '"development"' : '"production"', __HELPFUL__: JSON.stringify(helpful(meta)), __SERIES__: JSON.stringify(meta.series ?? null), __NEXT__: JSON.stringify(nextPart(id)) },
    logLevel: "warning",
  });
  writeFileSync(`lessons/${id}/index.html`, `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="only light">
${ogMeta({ title: meta.title, desc: meta.summary, path: `lessons/${id}/index.html`, image: `lessons/${id}/share.png`, alt: `${meta.title}: a fretboard diagram` })}
<title>${esc(meta.title)}</title>
</head>
<body style="margin:0;background:#fdfcfb">
<div id="root"></div>
<script>(function(){var m=/^(.*\\/)lessons\\//.exec(location.pathname),r=m?m[1]:"/",s=document.createElement("script");s.src=r+"lessons/${id}/app.js";document.body.appendChild(s)})()</script>
</body>
</html>
`);
  lessons.push({ id, ...meta });
}
lessons.sort((a, b) => a.order - b.order);

// One entry per lesson, except a series: one entry at its first part's place, its parts listed in order inside it.
const entry = (l) => `    <li><a href="lessons/${l.id}/index.html"><span class="lvl">${esc(l.level)}</span><span class="ttl">${esc(l.title)}</span><span class="sum">${esc(l.summary)}</span></a></li>`;
const seriesEntry = (parts) => {
  const s = parts[0].series;
  const rows = parts.map((l) => `        <li><a href="lessons/${l.id}/index.html"><span class="pt">${l.series.part}</span><span class="pbody"><span class="pttl">${esc(l.series.name)}</span><span class="sum">${esc(l.summary)}</span></span></a></li>`).join("\n");
  return `    <li class="series"><span class="lvl">${esc(parts[0].level)} \u00b7 ${parts.length} ${parts.length === 1 ? "part" : "parts"}</span><span class="ttl">${esc(s.title)}</span>${s.summary ? `<span class="sum">${esc(s.summary)}</span>` : ""}
      <ol>
${rows}
      </ol>
    </li>`;
};
const items = (list) => {
  const seen = new Set();
  return list.flatMap((l) => {
    if (!l.series) return [entry(l)];
    if (seen.has(l.series.id)) return [];
    seen.add(l.series.id);
    return [seriesEntry(list.filter((x) => x.series?.id === l.series.id).sort((a, b) => a.series.part - b.series.part))];
  }).join("\n");
};
// The catalog's sections, in page order. Each lesson.json names its section with `category`; within a section lessons keep `order`.
// URLs do not depend on the section: lessons stay at lessons/<id>/, because those links are shared.
const CATEGORIES = [
  { id: "chords", title: "Chords" },
  { id: "lines", title: "Scales & Lines" },
];
for (const l of lessons) if (!CATEGORIES.some((c) => c.id === l.category)) throw new Error(`lessons/${l.id}/lesson.json: category must be one of ${CATEGORIES.map((c) => c.id).join(", ")}, not ${JSON.stringify(l.category)}`);
for (const l of lessons) if (l.series && lessons.some((x) => x.series?.id === l.series.id && x.category !== l.category)) throw new Error(`series ${l.series.id}: every part needs the same category`);
const sections = CATEGORIES.map((c) => ({ ...c, lessons: lessons.filter((l) => l.category === c.id) })).filter((c) => c.lessons.length).map((c) => `  <section aria-labelledby="cat-${c.id}">
  <h2 id="cat-${c.id}">${esc(c.title)}</h2>
  <ul>
${items(c.lessons)}
  </ul>
  </section>`).join("\n");
writeFileSync("index.html", `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="only light">
${ogMeta({ title: SITE_NAME, desc: CATALOG_DESC, path: "", image: "share.png", alt: "Advanced Guitar Theory: a Drop 2 chord on the fretboard" })}
<title>Advanced Guitar Theory</title>
<style>
:root{color-scheme:only light}
body{margin:0;background:#fdfcfb;color:#4d3533;font-family:'KMR Melange Grotesk',-apple-system,'Helvetica Neue',Arial,sans-serif}
main{max-width:640px;margin:0 auto;padding:12px 16px 32px}
h1{font-family:Aime,Georgia,serif;font-weight:400;font-size:22px;line-height:26px;letter-spacing:-.5px;margin:0}
.lede{font-size:14px;line-height:20px;font-weight:350;color:#806a68;margin:4px 0 8px}
section{margin:0}
h2{font-size:12px;line-height:16px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:#806a68;margin:16px 0 8px}
ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
a{display:flex;flex-direction:column;gap:4px;padding:14px 16px;border:1px solid #dcd5d4;border-radius:12px;color:inherit;text-decoration:none;transition:border-color 150ms ease}
a:hover{border-color:#4d3533}
a:focus-visible{outline:2px solid #0f766e;outline-offset:2px}
.lvl{font-size:11.5px;font-weight:600;letter-spacing:.02em;color:#0f766e}
.ttl{font-family:Aime,Georgia,serif;font-size:21px;line-height:26px;letter-spacing:-.4px}
.sum{font-size:14px;line-height:20px;font-weight:350;color:#806a68}
.series{display:flex;flex-direction:column;gap:4px;padding:14px 16px 10px;border:1px solid #dcd5d4;border-radius:12px}
.series ol{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:6px}
.series ol a{flex-direction:row;align-items:flex-start;gap:12px;padding:10px 12px}
.pt{flex:0 0 auto;width:24px;height:24px;border-radius:12px;background:#4d3533;color:#fdfcfb;font-size:12.5px;font-weight:600;line-height:24px;text-align:center}
.pbody{display:flex;flex-direction:column;gap:2px;min-width:0}
.pttl{font-family:Aime,Georgia,serif;font-size:18px;line-height:24px;letter-spacing:-.3px}
.credit{font-size:11.5px;line-height:16px;color:#806a68;margin:24px 0 0}
</style>
</head>
<body>
<main>
  <h1>Advanced Guitar Theory</h1>
  <p class="lede">Short, interactive fretboard lessons.</p>
${sections}
  <p class="credit">Guitar sounds: FluidR3 GM soundfont by Frank Wen (CC BY 3.0), as packaged by gleitz/midi-js-soundfonts.</p>
</main>
</body>
</html>
`);
console.log(`built ${lessons.length} lesson(s): ${lessons.map((l) => l.id).join(", ")}`);
