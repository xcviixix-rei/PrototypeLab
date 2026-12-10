#!/usr/bin/env node
// Checks the lab's structure: registry entries, prototype folders and the lab rules a script can see.
// Usage (from the repo root): node tools/check-lab.mjs
// Exit code 1 if any error is found. Node 18+, no dependencies.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PROTO_DIR = path.join(ROOT, "prototypes");
const STATUSES = ["exploring", "testing", "done", "archived"];
const ID_RE = /^\d{3}-[a-z0-9]+(-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PLACEHOLDERS = ["NNN-short-name", "YOUR NAME", "YYYY-MM-DD", "NNN · TITLE", "TITLE · Prototype Lab"];
const TEXT_EXT = new Set([".html", ".htm", ".css", ".js", ".mjs", ".md", ".json", ".svg"]);
const SKIP_DIRS = new Set(["node_modules", ".git"]);
// Generated Unity output and build-tool sources: size-checked only, not parsed.
const SIZE_ONLY_DIRS = new Set(["Build", "src"]);
const MB = 1024 * 1024;
const KB = 1024;
const THUMB_EXT = new Set([".webp", ".png", ".jpg", ".jpeg", ".avif"]);

const errors = [];
const warnings = [];
const error = (where, msg) => errors.push(`${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);
const rel = (p) => path.relative(ROOT, p).split(path.sep).join("/");

// ---------- Load the registry the same way the browser does ----------

function loadRegistry() {
  const file = path.join(PROTO_DIR, "registry.js");
  if (!fs.existsSync(file)) {
    error("prototypes/registry.js", "missing");
    return [];
  }
  const sandbox = { window: {} };
  try {
    vm.runInNewContext(fs.readFileSync(file, "utf8"), sandbox, { filename: file, timeout: 1000 });
  } catch (e) {
    error("prototypes/registry.js", `does not run: ${e.message}`);
    return [];
  }
  if (!Array.isArray(sandbox.window.PROTOTYPES)) {
    error("prototypes/registry.js", "must set window.PROTOTYPES to an array");
    return [];
  }
  return sandbox.window.PROTOTYPES;
}

// ---------- Walk a prototype folder ----------

function* walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      if (SIZE_ONLY_DIRS.has(entry.name)) yield* walkSizesOnly(full);
      else yield* walk(full);
    } else {
      yield { full, textCheck: true };
    }
  }
}

function* walkSizesOnly(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) yield* walkSizesOnly(full);
    } else {
      yield { full, textCheck: false };
    }
  }
}

function checkFiles(id, folder) {
  let total = 0;
  let usesStorage = false;
  let hasPrefix = false;

  for (const { full, textCheck } of walk(folder)) {
    const where = rel(full);
    const size = fs.statSync(full).size;
    total += size;
    if (size > 100 * MB) error(where, `${(size / MB).toFixed(1)} MB; GitHub rejects files over 100 MB`);
    else if (size > 50 * MB) warn(where, `${(size / MB).toFixed(1)} MB; GitHub warns above 50 MB`);

    if (!textCheck || !TEXT_EXT.has(path.extname(full).toLowerCase()) || size > 2 * MB) continue;
    const text = fs.readFileSync(full, "utf8");

    for (const ph of PLACEHOLDERS) {
      if (text.includes(ph)) error(where, `template placeholder "${ph}" left in`);
    }

    // Absolute paths break on GitHub Pages (site is served from /PrototypeLab/).
    const absRe = /(?:\b(?:src|href|action)\s*=\s*["']|url\(\s*["']?|\bfrom\s+["']|import\(\s*["'])\/(?!\/)/g;
    let m;
    while ((m = absRe.exec(text))) {
      const line = text.slice(0, m.index).split("\n").length;
      error(`${where}:${line}`, "absolute path (starts with /); use a relative path");
    }

    if (/localStorage|sessionStorage/.test(text) && !/\.md$/.test(full)) usesStorage = true;
    if (text.includes(`prototype-lab:${id}:`)) hasPrefix = true;
  }

  if (usesStorage && !hasPrefix) {
    warn(rel(folder), `uses web storage but no key starts with "prototype-lab:${id}:"`);
  }
  if (total > 200 * MB) warn(rel(folder), `${(total / MB).toFixed(0)} MB in total; keep the site well under 1 GB`);
}

// ---------- Checks ----------

const prototypes = loadRegistry();
const seenIds = new Set();
const seenNumbers = new Map();

for (const [i, p] of prototypes.entries()) {
  const where = `registry entry #${i + 1}${p && p.id ? ` (${p.id})` : ""}`;
  if (!p || typeof p !== "object") {
    error(where, "is not an object");
    continue;
  }

  for (const field of ["id", "title", "description", "status", "author", "created"]) {
    if (typeof p[field] !== "string" || !p[field].trim()) error(where, `missing "${field}"`);
  }
  if (p.tags !== undefined && !(Array.isArray(p.tags) && p.tags.every((t) => typeof t === "string"))) {
    error(where, `"tags" must be a list of strings`);
  }
  if (typeof p.id !== "string") continue;

  if (!ID_RE.test(p.id)) error(where, `id must look like "001-short-name"`);
  if (seenIds.has(p.id)) error(where, "duplicate id");
  seenIds.add(p.id);

  const num = p.id.slice(0, 3);
  if (seenNumbers.has(num)) error(where, `number ${num} already used by ${seenNumbers.get(num)}`);
  else seenNumbers.set(num, p.id);

  if (p.status && !STATUSES.includes(p.status)) error(where, `status must be one of ${STATUSES.join(", ")}`);
  if (p.created && !DATE_RE.test(p.created)) error(where, `"created" must be YYYY-MM-DD`);

  const target = p.path || `prototypes/${p.id}/index.html`;
  if (/^(\/|[a-z]+:)/i.test(target)) {
    error(where, `"path" must be relative to the repo root`);
  } else {
    const targetFile = path.join(ROOT, target.endsWith("/") ? `${target}index.html` : target);
    if (!fs.existsSync(targetFile)) error(where, `${rel(targetFile)} does not exist`);
  }

  const folder = path.join(PROTO_DIR, p.id);
  if (!fs.existsSync(folder)) {
    if (!p.path) error(where, `folder prototypes/${p.id}/ does not exist`);
    continue;
  }

  if (!fs.existsSync(path.join(folder, "README.md"))) warn(where, "no README.md (question and findings)");

  // Thumbnail shown on the home page card.
  if (p.thumbnail !== undefined) {
    if (typeof p.thumbnail !== "string" || !p.thumbnail || /(^\/|\.\.|^[a-z]+:)/i.test(p.thumbnail)) {
      error(where, `"thumbnail" must be a file name inside the prototype folder, e.g. "thumbnail.webp"`);
    } else if (!THUMB_EXT.has(path.extname(p.thumbnail).toLowerCase())) {
      error(where, `"thumbnail" must be one of ${[...THUMB_EXT].join(", ")}`);
    } else {
      const thumb = path.join(PROTO_DIR, p.id, p.thumbnail);   // always in prototypes/<id>/, like the home page
      if (!fs.existsSync(thumb)) error(where, `thumbnail ${rel(thumb)} does not exist`);
      else if (fs.statSync(thumb).size > 300 * KB) {
        warn(where, `thumbnail is ${Math.round(fs.statSync(thumb).size / KB)} KB; keep it under 300 KB (capture-thumbnail.mjs makes ~50 KB WebP)`);
      }
    }
  } else {
    const stray = fs.readdirSync(folder).find((f) => /^thumbnail\.(webp|png|jpe?g|avif)$/i.test(f));
    if (stray) warn(where, `has ${stray} but no "thumbnail" in its registry entry, so the card shows a placeholder`);
    else warn(where, "no thumbnail; run node tools/capture-thumbnail.mjs " + p.id);
  }

  // Status badge in the prototype's top bar should match the registry.
  const indexFile = path.join(folder, "index.html");
  if (fs.existsSync(indexFile)) {
    const html = fs.readFileSync(indexFile, "utf8");
    const badge = html.match(/class="lab-status"[^>]*data-status="([a-z]+)"|data-status="([a-z]+)"[^>]*class="lab-status"/);
    const badgeStatus = badge && (badge[1] || badge[2]);
    if (!badgeStatus) warn(where, "no lab-bar status badge in index.html");
    else if (badgeStatus !== p.status) {
      error(where, `status "${p.status}" in registry but "${badgeStatus}" in index.html badge`);
    }
    if (!html.includes("../../index.html") && !html.includes('href="../../"')) {
      warn(where, "index.html has no link back to the lab (../../index.html)");
    }
    if (!html.includes("../../assets/lab-capture.js")) {
      warn(where, "index.html does not include ../../assets/lab-capture.js (built-in thumbnail capture)");
    }
  }

  checkFiles(p.id, folder);
}

// Folders without a registry entry.
if (fs.existsSync(PROTO_DIR)) {
  for (const entry of fs.readdirSync(PROTO_DIR, { withFileTypes: true })) {
    if (entry.isDirectory() && !seenIds.has(entry.name)) {
      error(`prototypes/${entry.name}/`, "folder has no entry in prototypes/registry.js");
    }
  }
}

// Git LFS files are not served by GitHub Pages.
const attrs = path.join(ROOT, ".gitattributes");
if (fs.existsSync(attrs) && /filter=lfs/.test(fs.readFileSync(attrs, "utf8"))) {
  warn(".gitattributes", "uses Git LFS; GitHub Pages does not serve LFS files");
}

// ---------- Report ----------

for (const w of warnings) console.log(`warning  ${w}`);
for (const e of errors) console.log(`error    ${e}`);
console.log(
  `\n${prototypes.length} prototype(s) checked: ${errors.length} error(s), ${warnings.length} warning(s).`
);
process.exit(errors.length ? 1 : 0);
