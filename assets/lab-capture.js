// Prototype Lab: built-in thumbnail capture.
//
// Every prototype includes it, after its own scripts:
//   <script src="../../assets/lab-capture.js"></script>
// It does nothing unless the page address has ?capture:
//
//   ?capture       A small panel to capture this tab (the browser asks to share the tab), preview the
//                  shot and save it as thumbnail.webp into the prototype's folder.
//   ?capture=auto  Used by `node tools/capture-thumbnail.mjs <id>`: hides the lab UI, runs the
//                  prototype's prepare hook, then marks the page ready for the screenshot.
//
// Optional hook a prototype can define to get to a good-looking moment before the shot:
//   window.labCapture = { async prepare() { /* start a level, open a menu, fill in data... */ } };
//
// The thumbnail is 16:9 (800 x 450). Register it in prototypes/registry.js: thumbnail: "thumbnail.webp".
(function () {
  "use strict";

  const mode = new URLSearchParams(location.search).get("capture");
  if (mode === null) return;

  const AUTO = mode === "auto";
  const OUT_W = 800;
  const OUT_H = 450;
  const PREPARE_TIMEOUT_MS = 15000;
  const root = document.documentElement;
  const protoId = (location.pathname.match(/prototypes\/([^/]+)\//) || [])[1] || "prototype";

  root.dataset.labCapture = "preparing";

  // Lab UI never appears in a thumbnail.
  const style = document.createElement("style");
  style.textContent = "html[data-lab-capture] .lab-bar, html[data-lab-capture] .lab-chip { display: none !important; }";
  document.head.appendChild(style);

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const frames = (n = 2) => new Promise((r) => {
    const step = () => (n-- <= 0 ? r() : requestAnimationFrame(step));
    step();
  });

  async function runPrepare() {
    const hook = window.labCapture && window.labCapture.prepare;
    if (typeof hook !== "function") return "no prepare hook";
    try {
      await Promise.race([
        Promise.resolve(hook()),
        sleep(PREPARE_TIMEOUT_MS).then(() => { throw new Error(`prepare() took over ${PREPARE_TIMEOUT_MS / 1000} s`); }),
      ]);
      return "prepared";
    } catch (e) {
      console.warn("[lab-capture] prepare failed:", e);
      root.dataset.labCaptureError = String((e && e.message) || e);
      return "prepare failed";
    }
  }

  function whenLoaded() {
    return document.readyState === "complete"
      ? Promise.resolve()
      : new Promise((r) => window.addEventListener("load", r, { once: true }));
  }

  // ---------------------------------------------------------------- automatic mode
  if (AUTO) {
    whenLoaded()
      .then(() => frames(2))
      .then(runPrepare)
      .then(() => frames(2))
      .then(() => { root.dataset.labCapture = "ready"; });
    return;
  }

  // ---------------------------------------------------------------- interactive mode
  let stream = null;
  let video = null;
  let lastBlob = null;

  const host = document.createElement("div");
  host.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:2147483647;";
  const shadow = host.attachShadow({ mode: "open" });
  shadow.innerHTML = `
    <style>
      :host { all: initial; }
      .panel, .preview { font: 13px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #fff;
        background: rgba(20, 18, 32, .92); border: 1px solid rgba(255,255,255,.15); border-radius: 12px;
        box-shadow: 0 8px 30px rgba(0,0,0,.35); }
      .panel { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 8px 10px; max-width: 360px; }
      .title { font-weight: 700; margin-right: 4px; }
      button { font: inherit; font-weight: 600; color: #fff; background: #3b5bdb; border: 0; border-radius: 8px;
        padding: 6px 10px; cursor: pointer; }
      button.ghost { background: rgba(255,255,255,.12); }
      button:disabled { opacity: .5; cursor: default; }
      .status { flex-basis: 100%; color: #c9c6d8; font-size: 12px; }
      .preview { position: fixed; inset: 0; margin: auto; width: min(720px, 92vw); height: fit-content; padding: 14px; }
      .preview img { display: block; width: 100%; aspect-ratio: 16 / 9; border-radius: 8px; background: #000; }
      .preview .row { display: flex; gap: 6px; margin-top: 10px; align-items: center; }
      .preview .hint { color: #c9c6d8; font-size: 12px; margin-top: 8px; }
      .preview code { color: #fff; }
      .backdrop { position: fixed; inset: 0; background: rgba(0,0,0,.55); }
      [hidden] { display: none !important; }
    </style>
    <div class="panel" part="panel">
      <span class="title">📸 Thumbnail</span>
      <button id="now">Capture</button>
      <button id="timer" class="ghost" title="Capture in 3 seconds, so you can set up the moment">In 3 s</button>
      <button id="prep" class="ghost" hidden title="Run this prototype's prepare() hook">Prepare scene</button>
      <span class="status" id="status">Captures this tab at 16:9. The browser will ask to share it.</span>
    </div>
    <div id="previewWrap" hidden>
      <div class="backdrop"></div>
      <div class="preview" role="dialog" aria-label="Thumbnail preview">
        <img id="shot" alt="Captured thumbnail">
        <div class="row">
          <button id="save">Save thumbnail.webp</button>
          <button id="retake" class="ghost">Retake</button>
          <button id="close" class="ghost">Close</button>
        </div>
        <div class="hint">Save it as <code>prototypes/${protoId}/thumbnail.webp</code>, then add
          <code>thumbnail: "thumbnail.webp"</code> to its entry in <code>prototypes/registry.js</code>.</div>
      </div>
    </div>`;

  const $ = (id) => shadow.getElementById(id);
  const setStatus = (t) => { $("status").textContent = t; };

  async function ensureStream() {
    if (stream && stream.getVideoTracks().some((t) => t.readyState === "live")) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      throw new Error("This browser cannot capture a tab. Use Chrome or Edge, or run node tools/capture-thumbnail.mjs.");
    }
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: { displaySurface: "browser", frameRate: 30 },
      audio: false,
      preferCurrentTab: true,
      selfBrowserSurface: "include",
    });
    stream.getVideoTracks()[0].addEventListener("ended", () => { stream = null; setStatus("Sharing stopped."); });
    video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    await video.play();
  }

  // Tab capture only sends a frame when the page changes, so never wait long for one.
  async function nextVideoFrame() {
    const oneFrame = () => Promise.race([
      new Promise((r) => (video.requestVideoFrameCallback ? video.requestVideoFrameCallback(() => r()) : r())),
      sleep(500),
    ]);
    await oneFrame();
    await oneFrame();
  }

  function stopSharing() {
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = null;
  }

  async function grab() {
    await ensureStream();
    host.style.visibility = "hidden";       // keep the capture UI out of the shot
    await frames(2);
    await sleep(120);
    await nextVideoFrame();
    const vw = video.videoWidth, vh = video.videoHeight;
    host.style.visibility = "";
    if (!vw || !vh) throw new Error("No video frame yet; try again.");

    // Centre-crop to 16:9, then scale to the thumbnail size.
    let sw = vw, sh = Math.round(vw * 9 / 16);
    if (sh > vh) { sh = vh; sw = Math.round(vh * 16 / 9); }
    const canvas = document.createElement("canvas");
    canvas.width = OUT_W;
    canvas.height = OUT_H;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, OUT_W, OUT_H);

    lastBlob = await new Promise((r) => canvas.toBlob(r, "image/webp", 0.85));
    if (!lastBlob || lastBlob.type !== "image/webp") {
      throw new Error("This browser cannot encode WebP; use Chrome, Edge or Firefox.");
    }
    $("shot").src = URL.createObjectURL(lastBlob);
    $("previewWrap").hidden = false;
    setStatus(`Captured ${OUT_W}×${OUT_H}, ${Math.round(lastBlob.size / 1024)} KB.`);
  }

  async function save() {
    if (!lastBlob) return;
    if (window.showSaveFilePicker) {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: "thumbnail.webp",
          types: [{ description: "WebP image", accept: { "image/webp": [".webp"] } }],
        });
        const w = await handle.createWritable();
        await w.write(lastBlob);
        await w.close();
        setStatus(`Saved. Put it in prototypes/${protoId}/ and register it in registry.js.`);
        stopSharing();
        return;
      } catch (e) {
        if (e && e.name === "AbortError") return;
      }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(lastBlob);
    a.download = "thumbnail.webp";
    a.click();
    setStatus(`Downloaded thumbnail.webp. Move it into prototypes/${protoId}/.`);
    stopSharing();
  }

  async function capture(delaySeconds) {
    const buttons = [$("now"), $("timer"), $("prep")];
    buttons.forEach((b) => (b.disabled = true));
    try {
      if (delaySeconds) {
        await ensureStream();           // ask for permission first, then count down
        for (let s = delaySeconds; s > 0; s--) { setStatus(`Capturing in ${s}…`); await sleep(1000); }
      }
      await grab();
    } catch (e) {
      host.style.visibility = "";
      setStatus(e && e.name === "NotAllowedError" ? "Tab sharing was cancelled." : String((e && e.message) || e));
    } finally {
      buttons.forEach((b) => (b.disabled = false));
    }
  }

  $("now").addEventListener("click", () => capture(0));
  $("timer").addEventListener("click", () => capture(3));
  $("retake").addEventListener("click", () => { $("previewWrap").hidden = true; capture(3); });
  $("close").addEventListener("click", () => { $("previewWrap").hidden = true; stopSharing(); });
  $("save").addEventListener("click", save);
  $("prep").addEventListener("click", async () => {
    $("prep").disabled = true;
    setStatus("Preparing…");
    setStatus(await runPrepare() === "prepared" ? "Scene ready. Capture when you like." : "prepare() failed; see the console.");
    $("prep").disabled = false;
  });

  // Input inside the panel stays in the panel (games often listen on window or document).
  ["keydown", "keyup", "pointerdown", "pointerup", "mousedown", "mouseup", "click", "touchstart", "touchend", "wheel"]
    .forEach((ev) => host.addEventListener(ev, (e) => e.stopPropagation()));

  whenLoaded().then(() => {
    document.body.appendChild(host);
    if (window.labCapture && typeof window.labCapture.prepare === "function") $("prep").hidden = false;
    root.dataset.labCapture = "interactive";
  });
})();
