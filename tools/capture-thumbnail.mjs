#!/usr/bin/env node
// Captures a prototype's thumbnail with a headless Chrome or Edge.
//
// Usage (from the repo root):
//   node tools/capture-thumbnail.mjs <prototype-id> [--out thumbnail.webp] [--size 1280x720] [--wait 500]
//
// Opens the prototype (its registry "path", or prototypes/<id>/index.html) with ?capture=auto at
// 1280x720, waits until assets/lab-capture.js says the page is ready (after the prototype's optional
// window.labCapture.prepare() hook), and saves an 800x450 WebP as prototypes/<id>/thumbnail.webp.
// Then add  thumbnail: "thumbnail.webp"  to its registry entry.
//
// Node 22+ (built-in WebSocket), no dependencies. Set LAB_BROWSER to a Chrome/Edge path to override
// the browser it finds.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ID_RE = /^\d{3}-[a-z0-9]+(-[a-z0-9]+)*$/;
const OUT_W = 800;
const OUT_H = 450;
const READY_TIMEOUT_MS = 45000;
const CDP_TIMEOUT_MS = 15000;

class UsageError extends Error {}

// ---------- Arguments ----------

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args.splice(i, 2)[1] : fallback;
};
const outName = opt("out", "thumbnail.webp");
const [vw, vh] = opt("size", "1280x720").split("x").map(Number);
const settleMs = Number(opt("wait", "500"));
const id = args[0];

function usage(msg) {
  console.error(`capture-thumbnail: ${msg}`);
  process.exit(1);
}

if (!id || !ID_RE.test(id)) usage("usage: node tools/capture-thumbnail.mjs <prototype-id like 002-short-name> [--out thumbnail.webp] [--size 1280x720] [--wait 500]");
if (!vw || !vh || Math.abs(vw / vh - 16 / 9) > 0.01) usage("--size must be 16:9, e.g. 1280x720");
if (!/^[\w.-]+\.webp$/.test(outName)) usage("--out must be a .webp file name");
if (!Number.isFinite(settleMs) || settleMs < 0) usage("--wait must be a number of milliseconds");

// The page to open: the registry entry's "path" if it has one, else prototypes/<id>/index.html.
// The thumbnail always goes into prototypes/<id>/, which is where the home page looks for it.
const folder = path.join(ROOT, "prototypes", id);
let entry = null;
try {
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "prototypes", "registry.js"), "utf8"), sandbox, { timeout: 1000 });
  entry = (sandbox.window.PROTOTYPES || []).find((p) => p && p.id === id) || null;
} catch {
  // An unreadable registry is check-lab's problem; capture the default page.
}
let pageRel = entry && entry.path ? entry.path : `prototypes/${id}/index.html`;
if (pageRel.endsWith("/")) pageRel += "index.html";
const page = path.join(ROOT, pageRel);
if (!fs.existsSync(folder)) usage(`prototypes/${id}/ not found`);
if (!fs.existsSync(page)) usage(`${pageRel} not found`);

// ---------- Find a Chromium browser ----------

function findBrowser() {
  if (process.env.LAB_BROWSER) return process.env.LAB_BROWSER;
  const pf = process.env["PROGRAMFILES"] || "C:\\Program Files";
  const pf86 = process.env["PROGRAMFILES(X86)"] || "C:\\Program Files (x86)";
  const local = process.env.LOCALAPPDATA || "";
  const candidates = {
    win32: [
      path.join(pf86, "Microsoft", "Edge", "Application", "msedge.exe"),
      path.join(pf, "Microsoft", "Edge", "Application", "msedge.exe"),
      path.join(pf, "Google", "Chrome", "Application", "chrome.exe"),
      path.join(local, "Google", "Chrome", "Application", "chrome.exe"),
    ],
    darwin: [
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
      "/Applications/Chromium.app/Contents/MacOS/Chromium",
    ],
    linux: ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/microsoft-edge"],
  }[process.platform] || [];
  return candidates.find((p) => fs.existsSync(p));
}

const browserPath = findBrowser();
if (!browserPath) usage("no Chrome or Edge found; set LAB_BROWSER to its executable path");
if (typeof WebSocket === "undefined") usage("needs Node 22 or newer (built-in WebSocket)");

// ---------- Capture ----------

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "lab-capture-"));
let browser = null;
let ws = null;

async function main() {
  browser = spawn(browserPath, [
    "--headless=new",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    `--window-size=${vw},${vh}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    "--hide-scrollbars",
    "--mute-audio",
    "--allow-file-access-from-files",
    "--enable-unsafe-swiftshader", // software WebGL, so canvas/WebGL prototypes (Unity, Three.js) render headless
    "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"], detached: process.platform !== "win32" });

  const port = await new Promise((resolve, reject) => {
    let buf = "";
    const timer = setTimeout(() => reject(new Error("browser did not start within 20 s")), 20000);
    browser.stderr.on("data", (d) => {
      buf += d;
      const m = buf.match(/DevTools listening on ws:\/\/[^:]+:(\d+)\//);
      if (m) { clearTimeout(timer); resolve(Number(m[1])); }
    });
    browser.on("error", (e) => { clearTimeout(timer); reject(new Error(`cannot start ${browserPath}: ${e.message}`)); });
    browser.on("exit", (code) => { clearTimeout(timer); reject(new Error(`browser exited (${code}) before it was ready`)); });
  });

  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const target = targets.find((t) => t.type === "page");
  if (!target) throw new Error("no page target in the browser");

  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = () => reject(new Error("DevTools connection failed"));
  });

  let nextId = 0;
  const pending = new Map();
  const consoleErrors = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    } else if (msg.method === "Runtime.exceptionThrown") {
      const d = msg.params.exceptionDetails;
      consoleErrors.push((d.exception && d.exception.description) || d.text);
    } else if (msg.method === "Page.javascriptDialogOpening") {
      // alert()/confirm() would block the page forever in headless mode.
      send("Page.handleJavaScriptDialog", { accept: true }).catch(() => {});
    }
  };
  ws.onclose = () => {
    for (const { reject } of pending.values()) reject(new Error("the browser closed the DevTools connection"));
    pending.clear();
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    if (ws.readyState !== WebSocket.OPEN) return reject(new Error("DevTools connection is closed"));
    const msgId = ++nextId;
    const timer = setTimeout(() => {
      pending.delete(msgId);
      reject(new Error(`${method} got no answer within ${CDP_TIMEOUT_MS / 1000} s (is the page stuck?)`));
    }, CDP_TIMEOUT_MS);
    pending.set(msgId, {
      resolve: (v) => { clearTimeout(timer); resolve(v); },
      reject: (e) => { clearTimeout(timer); reject(e); },
    });
    ws.send(JSON.stringify({ id: msgId, method, params }));
  });
  const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true })).result.value;

  await send("Runtime.enable");
  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: vw, height: vh, deviceScaleFactor: 1, mobile: false });

  const url = `${pathToFileURL(page).href}?capture=auto`;
  console.log(`Opening ${pageRel}?capture=auto at ${vw}x${vh} in ${path.basename(browserPath)}`);
  const nav = await send("Page.navigate", { url });
  if (nav.errorText) throw new Error(`could not open ${pageRel}: ${nav.errorText}`);

  // Wait for lab-capture.js to report ready. Without the script, capture once the page has loaded.
  const started = Date.now();
  let state = null;
  while (Date.now() - started < READY_TIMEOUT_MS) {
    state = await evaluate("document.readyState === 'complete' ? (document.documentElement.dataset.labCapture || 'missing') : 'loading'");
    if (state === "ready") break;
    if (state === "missing" && Date.now() - started > 3000) {
      console.warn("warning: the page does not include assets/lab-capture.js; capturing it as loaded.");
      break;
    }
    await sleep(200);
  }
  if (state !== "ready" && state !== "missing") throw new Error(`page not ready after ${READY_TIMEOUT_MS / 1000} s (state: ${state})`);

  const prepError = await evaluate("document.documentElement.dataset.labCaptureError || ''");
  if (prepError) console.warn(`warning: prepare() failed: ${prepError}`);
  await sleep(settleMs);

  const shot = await send("Page.captureScreenshot", {
    format: "webp",
    quality: 85,
    clip: { x: 0, y: 0, width: vw, height: vh, scale: OUT_W / vw },
  });
  const out = path.join(folder, outName);
  fs.writeFileSync(out, Buffer.from(shot.data, "base64"));
  console.log(`Saved ${path.relative(ROOT, out).split(path.sep).join("/")} (${OUT_W}x${OUT_H}, ${Math.round(fs.statSync(out).size / 1024)} KB)`);
  for (const e of consoleErrors) console.warn(`page error: ${String(e).split("\n")[0]}`);

  if (!entry) console.log(`Next: add a registry entry for "${id}" with  thumbnail: "${outName}"`);
  else if (entry.thumbnail !== outName) console.log(`Next: add  thumbnail: "${outName}",  to the "${id}" entry in prototypes/registry.js`);

  try { await send("Browser.close"); } catch {}
}

try {
  await main();
} catch (e) {
  console.error(`capture-thumbnail: ${e.message}`);
  process.exitCode = 1;
} finally {
  try { if (ws) ws.close(); } catch {}
  // Kill the whole browser process tree: a stuck renderer would otherwise keep the profile locked.
  if (browser && browser.pid) {
    try {
      if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(browser.pid), "/T", "/F"], { stdio: "ignore" });
      else process.kill(-browser.pid, "SIGKILL");
    } catch {}
  }
  await sleep(300);
  try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch {
    console.warn(`warning: could not remove the temporary browser profile ${profile}`);
  }
}
