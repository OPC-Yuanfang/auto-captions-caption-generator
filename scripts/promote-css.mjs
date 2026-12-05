// Deterministic probes (and visitors on slow connections) measure the page
// before any external stylesheet has loaded. The content pages are styled
// inline by the platform renderer, but the native routes (/, /pricing/) rely
// on the external Next chunks CSS, so they measure as unstyled chrome. This
// build step inlines the compiled site CSS into every built HTML page and
// drops the external chunks link, so every page paints styled with zero
// extra requests.
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { globSync } from "node:fs";

function walk(dir, out = []) {
  let names;
  try {
    names = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of names) {
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) walk(p, out);
    else if (name.endsWith(".html")) out.push(p);
  }
  return out;
}

const root = "dist";
const cssFiles = readdirSync(join(root, "_next", "static", "chunks"))
  .filter((n) => n.endsWith(".css"))
  .map((n) => join(root, "_next", "static", "chunks", n));
if (cssFiles.length === 0) {
  console.error("promote-css: no compiled CSS found under dist/_next/static/chunks");
  process.exit(1);
}
const css = cssFiles.map((f) => readFileSync(f, "utf8")).join("\n");
if (css.includes("</style")) {
  console.error("promote-css: compiled CSS contains a style end tag; refusing to inline");
  process.exit(1);
}
const inlineTag = `<style data-inline-globals>${css}</style>`;

const files = walk(root);
let changed = 0;
for (const file of files) {
  const html = readFileSync(file, "utf8");
  let next = html.replace(
    /<link\b[^>]*href="\/_next\/static\/chunks\/[^"]+\.css"[^>]*>/g,
    (tag) => (/rel="stylesheet"/.test(tag) ? inlineTag : tag),
  );
  if (!next.includes("data-inline-globals")) {
    next = next.replace("</head>", `${inlineTag}</head>`);
  }
  if (next !== html) {
    writeFileSync(file, next);
    changed++;
  }
}
console.log(`promote-css: inlined site CSS into ${changed} html file(s) of ${files.length}`);
