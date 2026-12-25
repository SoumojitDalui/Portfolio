// film.mjs <browser> <desk|lean> <first> <last>: opens the homepage in a windowless browser and films the city through its window, one city frame per drawing
import { spawn } from "node:child_process"; import { mkdtempSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path";
const [bin, view, first, last] = [process.argv[2], process.argv[3], +process.argv[4], +process.argv[5]], port = view === "desk" ? 9411 : 9412;
const V = { desk: { hash: "home", pos: [-0.96, 3.17, -16], k: 1 }, lean: { hash: "window", pos: [-0.4, 1.12, -16], k: 1.07 } }[view];
const p = spawn(bin, ["--headless=new", "--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio", "--no-first-run", "--window-size=1600,900", `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "film-"))}`, "about:blank"], { stdio: "ignore" });
const wait = (ms) => new Promise((r) => setTimeout(r, ms)); let t; for (let i = 0; i < 60 && !t; i++) { await wait(250); try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((q) => q.type === "page"); } catch {} }
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let id = 0; const open = {}; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (open[m.id]) open[m.id](m); };
const cmd = (method, params = {}) => new Promise((r) => { open[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
const run = async (expression) => { const r = await cmd("Runtime.evaluate", { expression: `(async()=>{${expression}})()`, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 600)); return r.result?.result?.value; };
try {
  await cmd("Emulation.setDeviceMetricsOverride", { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false }); await cmd("Page.navigate", { url: `http://localhost:8123/?inspect#${V.hash}` });
  for (let i = 0; i < 120; i++) { await wait(500); if (await run(`return !!window.room && document.querySelector('#load')?.hidden === true`)) break; } await wait(4000);
  console.log(await run(`const g=document.createElement('canvas').getContext('webgl2'),x=g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(x.UNMASKED_RENDERER_WEBGL)+' '+document.querySelector('canvas#scene').width+' '+location.hash`));
  await run(`const T=await import('/assets/vendor/three.js'),S='http://127.0.0.1:8198/',LEN=688,id=n=>String(n).padStart(3,'0'),city=n=>(n-1)%LEN+1;
    window.room.children.find(o=>o.name==='skyline').visible=false; const m=new T.MeshBasicMaterial({toneMapped:false,fog:false}),pl=new T.Mesh(new T.PlaneGeometry(20,11.25),m); pl.position.set(${V.pos}); pl.scale.set(${V.k},${V.k},1); window.room.add(pl);
    const real=window.requestAnimationFrame.bind(window); let cb=null; const c=document.querySelector('canvas#scene'); const get=async n=>{const i=new Image(); i.crossOrigin='anonymous'; i.src=S+id(city(n)); await i.decode(); return i};
    const map=await new T.TextureLoader().loadAsync(S+id(city(${first}))); map.colorSpace=T.SRGBColorSpace; m.map=map; m.needsUpdate=true; await new Promise(r=>setTimeout(r,1500)); window.requestAnimationFrame=f=>f.name==='render'?(cb=f,0):real(f); while(!cb) await new Promise(r=>setTimeout(r,20));
    let now=performance.now(),next=get(${first}); const sent=[]; for(let n=${first};n<=${last};n++){ map.image=await next; if(n<${last})next=get(n+1); map.needsUpdate=true; now+=1000/30; cb(now); const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.96)); sent.push(fetch(S+'${view}/'+id(n)+'.jpg',{method:'POST',body:b})); if(sent.length>8)await sent.shift(); } await Promise.all(sent);`);
  console.log(view, "filmed", first, "to", last);
} catch (e) { console.log("failed", e.message); } finally { ws.close(); p.kill(); }
