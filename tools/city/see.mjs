// see.mjs <port> <jobs.json>: opens the homepage once per job in a windowless browser, prepares it, takes a picture, reports errors
import { spawn } from "node:child_process"; import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"; import { tmpdir, homedir } from "node:os"; import { join } from "node:path";
const [dbg, file] = [process.argv[2], process.argv[3]], jobs = JSON.parse(readFileSync(file)); const site = process.env.SITE || "http://localhost:8123/";
const bin = homedir() + "/Library/Caches/ms-playwright/chromium-1234/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";
const p = spawn(bin, ["--headless=new", "--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio", "--no-first-run", `--remote-debugging-port=${dbg}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "see-"))}`, "about:blank"], { stdio: "ignore" });
const wait = (ms) => new Promise((r) => setTimeout(r, ms)); let t; for (let i = 0; i < 60 && !t; i++) { await wait(250); try { t = (await (await fetch(`http://127.0.0.1:${dbg}/json`)).json()).find((q) => q.type === "page"); } catch {} }
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let id = 0; const open = {}, notes = [];
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (open[m.id]) open[m.id](m); if (m.method === "Runtime.exceptionThrown") notes.push("ERROR " + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 400)); if (m.method === "Log.entryAdded" && m.params.entry.level === "error") notes.push("LOG " + m.params.entry.text.slice(0, 200) + " " + (m.params.entry.url || "")); if (m.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(m.params.type)) notes.push(m.params.type + " " + m.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 600)); };
const cmd = (method, params = {}) => new Promise((r) => { open[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
const run = async (x) => { const r = await cmd("Runtime.evaluate", { expression: `(async()=>{${x}})()`, awaitPromise: true, returnByValue: true }); return r.result?.exceptionDetails ? "FAILED " + (r.result.exceptionDetails.exception?.description || "").slice(0, 300) : r.result?.result?.value; };
await cmd("Runtime.enable"); await cmd("Log.enable"); await cmd("Page.enable");
for (const j of jobs) {
  notes.length = 0; await cmd("Emulation.setDeviceMetricsOverride", { width: j.w || 1600, height: j.h || 900, deviceScaleFactor: j.dpr || 1, mobile: !!j.phone }); await cmd("Emulation.setTouchEmulationEnabled", { enabled: !!j.phone });
  await cmd("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: j.calm ? "reduce" : "no-preference" }] });
  await cmd("Network.enable"); await cmd("Network.setBlockedURLs", { urls: j.block || [] }); await cmd("Page.navigate", { url: "about:blank" }); await cmd("Page.navigate", { url: `${site}?inspect${j.q || ""}#${j.hash || "home"}` });
  for (let i = 0; i < 100; i++) { await wait(200); if (await run(`return !!window.room && document.querySelector('#load')?.hidden === true`)) break; }
  await run(`const set=(q,v)=>{const s=document.querySelector(q); s.value=v; s.onchange()}; ${j.light ? `set('#lighting','${j.light}');` : ""} ${j.weather ? `set('#weather','${j.weather}');` : ""} ${j.season ? `set('#season','${j.season}');` : ""}`);
  await wait(j.wait ?? 4500); for (const [type, x, y, more] of j.steps || []) { if (type === 'wait') { await wait(x); continue; } await cmd('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseWheel' ? 'none' : 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, ...(more || {}) }); await wait(16); } const said = j.js ? await run(j.js) : ""; if (j.after) await wait(j.after);
  const shot = await cmd("Page.captureScreenshot", { format: "jpeg", quality: 88 }); writeFileSync(`${j.name}.jpg`, Buffer.from(shot.result.data, "base64")); console.log(j.name, JSON.stringify(said ?? ""), notes.length ? "\n   " + [...new Set(notes)].join("\n   ") : "no errors");
}
ws.close(); p.kill();
