import * as T from "../../vendor/three.js";
import { apartment, accessories } from "./room.js?v=city-1";
import { display, shards } from "./display.js?v=harbor-1";
import { connectWeather, sceneTime, NEW_YORK } from "../conditions.js?v=street-4";
import { interfaceFor } from "./panels.js?v=city-1";
import { LOOKOUT, WALK, reach, widest } from "./framing.js?v=houses-1";
import { finishing } from "./post.js?v=harbor-1";
import { applyBake } from "./bake.js?v=houses-1";
import { loadProps } from "./props.js";
import { LIVE as live, pacer, toFilm } from "./choice.js?v=city-1";

const $ = (s) => document.querySelector(s);
const canvas = $("#scene");
if (!canvas.getContext("webgl2", { antialias: true, alpha: false })) {
  location.replace("panorama.html");
  throw Error("WebGL2 unavailable");
}
// Edges are smoothed in the high-range buffer, so the canvas itself needs no antialiasing.
const renderer = new T.WebGLRenderer({ canvas, antialias: false });
const post = finishing(renderer, { samples: matchMedia("(max-width:640px)").matches ? 2 : 4 });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(39, 1, 0.05, 2400);
scene.background = new T.Color("#100f1c");
await Promise.allSettled([
  document.fonts.load("700 40px Chakra"),
  document.fonts.load("700 40px Rajdhani"),
  document.fonts.load("500 40px Rajdhani"),
]);
const city = apartment(scene);
// Fetch the view for this hour while the room is still being built.
// The live Times Square is there at night only, and you can walk along the window.
let menu; // the ways through the city: strip of icons on a phone, keys and plain links everywhere (menu.js)
const firstView = live
  ? city.live(renderer).then((square) => {
      square.resize(canvas.width, canvas.height);
      window.square = square;
    })
  : city.show(sceneTime(new Date(), null, NEW_YORK.timezone).light);
const props = accessories(scene, await loadProps());
const monitor = display(scene);

// Development: ?inspect exposes the scene in the console as window.room.
if (new URLSearchParams(location.search).has("inspect")) window.room = scene;
// Development: ?export sends the room to tools/bake/receive.py for lighting in Blender.
if (new URLSearchParams(location.search).has("export")) {
  const tool = await import("../../../tools/bake/export.js");
  window.exported = tool.exportScene(scene, T);
}

// Ray-traced light from tools/bake, if a current bake is present. Without one the
// room falls back to its live lights and soft shadow cards.
const baked = await applyBake(scene, renderer);
if (baked) {
  renderer.shadowMap.enabled = false;
  city.soften(0.45);
  scene.traverse((object) => {
    // With the light baked, the live lamps only add highlights, so they can be gentler.
    if (object.isPointLight || object.isSpotLight) object.intensity *= 0.45;
    // Screens, strips and status lights should bleed a little into the lens.
    const m = object.material;
    if (object.isMesh && m.isMeshBasicMaterial && !m.transparent && !m.userData.lifted) {
      m.userData.lifted = true;
      m.color.multiplyScalar(m.map ? 1.35 : 1.9);
    }
  });
}
const mood = { light: "night", weather: "clear", lamp: true, room: true };
const roomLights = scene.children
  .filter((o) => o.isPointLight && !o.userData.fake)
  .map((o) => [o, o.intensity]);
function setRoomLights(on) {
  mood.room = on;
  props.lights(on);
  $("#switch-lights").setAttribute("aria-pressed", String(on));
  mood.lamp = props.lamp(on);
  for (const [light, strength] of roomLights) light.intensity = on ? strength * 0.53 : 0;
  renderer.shadowMap.needsUpdate = true;
}
setRoomLights(true);
const level = {
  sky: new T.Vector3(),
  high: new T.Vector3(),
  low: new T.Vector3(),
  lamp: new T.Vector3(1, 1, 1),
  prac: new T.Vector3(1, 1, 1),
};
const aim = {
  sky: new T.Vector3(),
  high: new T.Vector3(),
  low: new T.Vector3(),
  lamp: new T.Vector3(),
  prac: new T.Vector3(),
};
// How strongly each baked source shines for a time of day. Values are linear.
const SKIES = {
  night: { sky: [0.1, 0.24, 0.4], high: [0, 0, 0], low: [0, 0, 0] },
  twilight: { sky: [1.15, 0.74, 0.86], high: [0, 0, 0], low: [1.7, 0.72, 0.26] },
  day: { sky: [3.1, 3.3, 3.6], high: [3.2, 2.9, 2.4], low: [0, 0, 0] },
};
const seasonalLight = {
  winter: new T.Vector3(0.79, 0.95, 1.13),
  spring: new T.Vector3(0.96, 1.04, 1),
  summer: new T.Vector3(1.1, 1.02, 0.94),
  autumn: new T.Vector3(1.16, 0.93, 0.79),
};
const CLOUD = {
  clear: [1, 1],
  cloudy: [0.75, 0.12],
  fog: [0.6, 0],
  rain: [0.5, 0],
  storm: [0.32, 0],
  snow: [0.7, 0],
};
function relight(dt) {
  if (!baked) return;
  const sky = SKIES[mood.light] || SKIES.night,
    [open, sun] = CLOUD[mood.weather] || CLOUD.clear;
  aim.sky.fromArray(sky.sky).multiplyScalar(open).multiply(mood.tint);
  aim.high.fromArray(sky.high).multiplyScalar(sun);
  aim.low.fromArray(sky.low).multiplyScalar(sun);
  aim.lamp.setScalar(mood.lamp ? 0.42 : 0);
  aim.prac.setScalar(mood.room ? 0.46 : 0.055);
  const k = still ? 1 : 1 - Math.exp(-dt * 3);
  for (const key of ["sky", "high", "low", "lamp", "prac"]) level[key].lerp(aim[key], k);
  baked.set(level);
}

const dialog = $("dialog"),
  device = $("#device"),
  tip = $("#tip");
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
let still = reduce.matches;
function motion() {
  document.body.classList.toggle("paused", still);
  $("#motion").textContent = still ? "Resume motion" : "Pause motion";
}
motion();
$("#motion").onclick = () => {
  still = !still;
  motion();
};
reduce.onchange = (e) => {
  still = e.matches;
  motion();
};
function settings(weather) {
  $("#instructions").hidden = weather;
  $("#conditions").hidden = !weather;
  $("#panel-title").textContent = weather ? "Time & weather" : "Desk controls";
  if (!dialog.open) dialog.showModal();
  $("#panel-body").scrollTop = 0;
}
$("#switch-lights").onclick = () => act("lights");
$("#climate").onclick = () => settings(true);
$("#info").onclick = () => settings(false);
$("#close").onclick = () => dialog.close();
dialog.onclick = (e) => {
  if (e.target === dialog || e.target.closest('a[href^="#"]')) dialog.close();
};
connectWeather((light, weather, wind, effects) => {
  if (live) light = "night";
  mood.light = light;
  mood.weather = weather;
  mood.tint = seasonalLight[effects.season];
  document.body.classList.toggle("daylight", light === "day");
  city.update(light, weather, wind, effects);
});

// Beyond this the filmed street would look soft.
const CLOSEST = 2.6;
// In the live city: the keys that are held down to walk along the window, and how fast you go.
const held = new Set();
let pace = 0;
let current = "home",
  selected = -1,
  t = 0,
  then = 0,
  hover = "",
  zoom = 1,
  panX = 0,
  panY = 0,
  lookYaw = 0,
  lookPitch = 0,
  leaning = false,
  lastScreen = null;
let width, height, narrow, pose, flight, noticeTimer;
const pointer = new T.Vector2(),
  ray = new T.Raycaster();
const v = new T.Vector3();
const ui = interfaceFor(go, notify);
function notify(text) {
  clearTimeout(noticeTimer);
  $("#notice").textContent = text;
  noticeTimer = setTimeout(() => ($("#notice").textContent = ""), 1400);
}
function view() {
  const ratio = width / height;
  const homeFov = T.MathUtils.clamp(39 * Math.pow(1.63 / ratio, 0.36), 32, 54);
  const focusFov = (w, h, d) => (2 * Math.atan(Math.max(w / ratio, h) / d / 2) * 180) / Math.PI;
  const base = [0.14, 1.86, 6.39, 0.09, 1.26, 0, homeFov];
  switch (current) {
    case "work":
    case "console":
    case "online":
    case "about":
    case "logs":
      return [0, 1.49, 3.2, 0, 1.176, 0.002, focusFov(2.95, 2.02, 3.21)];
    case "tv":
      return [0, 1.59, 2.89, 0, 1.051, 0, focusFov(3.14, 2.08, 2.9)];
    case "window":
      if (live) return [WALK.x, LOOKOUT[1], WALK.z, WALK.x, LOOKOUT[1], WALK.z - 40, widest(narrow ? 52 : 48, ratio)];
      // Lean out past the frame. From here the view turns instead of sliding.
      return [...LOOKOUT, LOOKOUT[0], LOOKOUT[1] - 1.8, LOOKOUT[2] - 40, widest(narrow ? 52 : 44, ratio)];
    default:
      return base;
  }
}
let sharpest = 1.6;
function resize() {
  width = innerWidth;
  height = innerHeight;
  narrow = matchMedia("(max-width:640px),(max-aspect-ratio:4/5)").matches;
  camera.aspect = width / height;
  renderer.setPixelRatio(Math.min(devicePixelRatio, sharpest, Math.sqrt(3600000 / (width * height))));
  renderer.setSize(width, height, false);
  post.resize(canvas.width, canvas.height);
  window.square?.resize(canvas.width, canvas.height);
  flight = null;
  pose = view();
  align();
}
function align() {
  if (!["logs", "pc", "work"].includes(device.dataset.kind)) return;
  const f = view()[6];
  const d = 3.21;
  const px = height / (2 * d * Math.tan((f * Math.PI) / 360));
  const w = narrow ? width * 0.91 : px * 2.49;
  const h = narrow ? height * 0.72 : px * 1.276;
  Object.assign($("#computer").style, {
    width: w + "px",
    height: h + "px",
    top: (height - h) / 2 + "px",
    left: (width - w) / 2 + "px",
    fontSize: T.MathUtils.clamp(w / 31, 16, 25) + "px",
  });
}
window.addEventListener("resize", resize);
resize();

const screenPages = new Set(["about", "online", "console", "logs", "work"]);
function navigate() {
  const [page, project] = location.hash.slice(1).split("/");
  const next = ["work", "about", "logs", "online", "tv", "console", "window"].includes(page)
    ? page
    : "home";
  const index = shards.findIndex((p) => p.id === project);
  const idx = next === "work" ? Math.max(0, index) : -1;
  const change = next !== current && !(screenPages.has(current) && screenPages.has(next));
  current = next;
  selected = idx;
  panX = panY = lookYaw = 0;
  lookPitch = -0.045;
  zoom = 1;
  leaning = false;
  hover = "";
  tip.hidden = true;
  pointer.set(0, 0);
  if (change)
    flight = {
      from: [...pose.slice(0, 6), camera.fov],
      to: view(),
      start: performance.now(),
      duration: still ? 0 : 850,
      arc: next === "window" || pose[2] < 0,
    };
  monitor.load(selected);
  lastScreen = null;
  renderer.shadowMap.needsUpdate = true;
  for (const a of document.querySelectorAll("nav a")) {
    if (a.hash === "#" + current) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  $("#back").hidden = current === "home";
  $("#back").textContent = "Desk · Esc";
  document.title =
    (current === "home"
      ? ""
      : (shards[idx]?.title || (current === "logs" ? "Career" : current.toUpperCase())) + " · ") +
    "Soumojit Dalui";
  $("#computer").removeAttribute("style");
  // Away from the window the camera returns to it.
  menu?.show(current === "window");
  if (menu && current !== "window") {
    window.square.fly(null);
    ui.away(null);
  }
  ui.show(current, selected, change && !still);
  align();
}
function go(id) {
  if (id.startsWith("shard-")) id = "work/" + shards[Number(id.slice(6))].id;
  const hash = "#" + id;
  if (location.hash === hash) navigate();
  else location.hash = hash;
}
addEventListener("hashchange", navigate);
$("#back").onclick = () => (menu?.at ? menu.choose("") : go("home"));
navigate();

function act(id) {
  if (!id) return;
  ui.click();
  if (id === "lights") return setRoomLights(!mood.room);
  if (id === "coffee") return props.coffee(still);
  if (id === "lamp") {
    mood.lamp = props.lamp();
    renderer.shadowMap.needsUpdate = true;
    return;
  }
  if (id === "weather") return settings(true);
  if (id === "github") return void open("https://github.com/SoumojitDalui", "_blank", "noopener");
  if (id === "resume") return void open("resume.html", "_blank", "noopener");
  if (Object.hasOwn(monitor.filters, id)) {
    const filters = monitor.filters;
    filters[id] = !filters[id];
    lastScreen = null;
    return notify(
      { scan: "Underscan", delay: "H/V delay", blue: "Blue only" }[id] + (filters[id] ? " on" : " off")
    );
  }
  go(id === current && ["window", "tv"].includes(id) ? "home" : id);
}
function hit(e) {
  const point = new T.Vector2((e.clientX / width) * 2 - 1, 1 - (e.clientY / height) * 2);
  ray.setFromCamera(point, camera);
  if (live && current === "window" && window.square) {
    const o = ray.ray.origin,
      d = ray.ray.direction,
      far = (window.square.screen.position.z - o.z) / d.z;
    return window.square.pick(o.x + d.x * far, o.y + d.y * far);
  }
  const hits = ray.intersectObjects(scene.children);
  for (const h of hits) {
    if (!h.object.visible) continue;
    let o = h.object;
    while (o && !o.userData.action) o = o.parent;
    if (o?.visible) return o.userData;
    if (!h.object.material.transparent) break;
  }
  return {};
}
// Zooming in narrows the view, so the head may turn further before the city runs out.
function limitLook() {
  if (live) {
    panX = T.MathUtils.clamp(panX, WALK.left - WALK.x, WALK.right - WALK.x);
    // Zoomed in, you may look down to the kerb and up to the ball: as far as the whole view reached before.
    const more = T.MathUtils.degToRad(view()[6] * (1 - 1 / zoom)) / 2;
    panY = T.MathUtils.clamp(panY, -0.12 - more, 0.2 + more);
    return;
  }
  const { yaw, pitch } = reach(view()[6] / zoom, camera.aspect);
  panX = T.MathUtils.clamp(panX, -yaw, yaw);
  panY = T.MathUtils.clamp(panY, -pitch, pitch);
}
let drag;
canvas.onpointerdown = (e) => {
  if (e.button !== 0) return;
  drag = { x: e.clientX, y: e.clientY, px: panX, py: panY, moved: false };
  canvas.setPointerCapture(e.pointerId);
};
function clearHover() {
  if (menu) {
    window.square.point(null);
    window.square.inside.hover(null);
    menu.forget();
  }
  hover = "";
  tip.hidden = true;
  canvas.style.cursor = "grab";
}
canvas.onpointerleave = (e) => {
  // A finger leaves the glass right after every tap; what it chose stays chosen until the next one.
  if (e.pointerType === "touch") return;
  clearHover();
  pointer.set(0, 0);
};
canvas.onpointercancel = () => {
  drag = null;
  clearHover();
};
canvas.onpointermove = (e) => {
  if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) drag.moved = true;
  if (drag?.moved) {
    clearHover();
    if (menu?.at) {
      // Up there is no window to walk along, but if you have stepped closer you can look around.
      window.square.pan((e.clientX - drag.x) / width, (drag.y - e.clientY) / height);
      drag.x = e.clientX;
      drag.y = e.clientY;
      return;
    }
    if (current === "window" && live) {
      // Pull the city past: you walk along the glass instead of turning your head.
      const turn = (camera.fov * Math.PI) / 180 / height;
      panX = drag.px + (drag.x - e.clientX) * turn * 9;
      panY = drag.py + (e.clientY - drag.y) * turn;
      limitLook();
    } else if (current === "window") {
      // One pixel of drag turns the view by one pixel of sky.
      const turn = (camera.fov * Math.PI) / 180 / height;
      panX = drag.px + (drag.x - e.clientX) * turn;
      panY = drag.py + (e.clientY - drag.y) * turn;
      // A wide window already shows the whole street, so looking around also leans in.
      if (reach(view()[6] / zoom, camera.aspect).yaw < 0.2) leaning = true;
      limitLook();
    } else if (current === "home") {
      panX = T.MathUtils.clamp(drag.px + ((drag.x - e.clientX) / width) * (narrow ? 2.7 : 2.1), -2.38, 2.38);
      panY = T.MathUtils.clamp(drag.py + ((e.clientY - drag.y) / height) * 2, -1.05, 1.07);
    }
    $("#back").hidden = false;
    canvas.style.cursor = "grabbing";
    return;
  }
  if (e.pointerType === "touch") return;
  pointer.set((e.clientX / width) * 2 - 1, 1 - (e.clientY / height) * 2);
  const item = hit(e);
  if (!item.label) return clearHover();
  if (menu) {
    window.square.point(item.sign);
    window.square.inside.hover(item.place ? item : null);
    menu.forget();
  }
  hover = item.action;
  tip.textContent = item.label;
  tip.hidden = !!item.quiet;
  canvas.style.cursor = item.action || item.sign || item.url ? "pointer" : "grab";
  tip.style.left = Math.min(width - tip.offsetWidth - 10, e.clientX + 14) + "px";
  tip.style.top = Math.min(height - 40, e.clientY + 14) + "px";
};
canvas.onpointerup = (e) => {
  const item = drag && !drag.moved ? hit(e) : null;
  drag = null;
  clearHover();
  if (item?.sign) {
    ui.click();
    menu.choose(item.sign);
  } else if (item?.place) {
    window.square.inside.hover(item);
    openItem(item);
  } else if (item?.action) act(item.action);
  else if (item && menu?.at && current === "window") menu.choose(""); // a click on the open street flies back
};
// Something on a building: a project, a contact card or the résumé on the wall.
function openItem(item) {
  if (!item.url) return;
  ui.click();
  if (!item.url.startsWith("mailto:")) return void open(item.url, "_blank", "noopener");
  // Not everybody has a mail program, so the address is copied as well.
  navigator.clipboard?.writeText(item.line).then(() => notify("Address copied"), () => {});
  location.href = item.url;
}
let stepped = -1e9; // when the wheel last moved you closer to a building or away from it
canvas.onwheel = (e) => {
  if (menu?.at) {
    // At a building: step closer to what is under the pointer, or scroll back out and on to the window.
    e.preventDefault();
    const by = Math.exp(-(e.deltaMode ? e.deltaY * 30 : e.deltaY) * (e.ctrlKey ? 0.008 : 0.0016));
    if (window.square.nearer(by, (e.clientX / width) * 2 - 1, 1 - (e.clientY / height) * 2)) stepped = e.timeStamp;
    else if (e.timeStamp - stepped > 450 && menu.out(e)) menu.choose("");
    return;
  }
  if (((e.ctrlKey || e.metaKey) && !(menu && current === "window")) || !["home", "window"].includes(current)) return;
  e.preventDefault();
  zoom = T.MathUtils.clamp(zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.008 : 0.001)), 1, current === "window" ? CLOSEST : 2.2);
  leaning = false;
  if (current === "window") limitLook();
  $("#back").hidden = zoom === 1 && current === "home" && !panX && !panY;
};
addEventListener("keydown", (e) => {
  if (dialog.open || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "Escape") return menu?.at ? menu.choose("") : go("home");
  if (ui.key(e)) return;
  if (menu && current === "window" && ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(e.key)) {
    e.preventDefault();
    return menu.arrow(e.key);
  }
  if (menu && current === "window" && e.key === "Enter" && !e.target.matches("button,a") && menu.enter()) return;
  if (live && current === "window" && STEP[e.key]) {
    e.preventDefault();
    if (menu?.at) menu.choose("");
    return held.add(STEP[e.key]);
  }
  if (e.target.matches("input,select,textarea,button,a") && [" ", "Enter"].includes(e.key)) return;
  if (e.key === "?") return settings(false);
  const id = {
    r: "lights",
    p: "about",
    c: "console",
    z: "tv",
    w: "work",
    1: "home",
    2: "work",
    3: "logs",
    4: "scan",
    5: "delay",
    6: "blue",
  }[e.key.toLowerCase()];
  if (id) {
    e.preventDefault();
    act(id);
  }
});
const STEP = { ArrowLeft: -1, ArrowRight: 1, a: -1, d: 1, A: -1, D: 1 };
addEventListener("keyup", (e) => held.delete(STEP[e.key]));
addEventListener("blur", () => held.clear());
let last = 0,
  ready = false;
// Development: ?fps=1 writes the speed on the screen, to read it off a phone.
let meter;
if (new URLSearchParams(location.search).has("fps")) {
  const label = document.body.appendChild(document.createElement("div"));
  label.style.cssText =
    "position:fixed;top:max(12px,env(safe-area-inset-top));left:12px;z-index:9;padding:6px 10px;background:#000c;color:#fff;font:600 16px/1.3 monospace;pointer-events:none";
  let count = 0,
    slow = 0,
    start = performance.now(),
    before = start;
  meter = (now) => {
    count++;
    slow = Math.max(slow, now - before);
    before = now;
    if (now - start < 1000) return;
    label.textContent = `${Math.round((count * 1000) / (now - start))} per second, slowest ${Math.round(slow)} ms, ${canvas.width}x${canvas.height}`;
    count = slow = 0;
    start = now;
  };
}
// A device that cannot keep up first gets a less sharp picture, then the filmed street.
const keepsUp = live && pacer();
function render(now) {
  requestAnimationFrame(render);
  meter?.(now);
  const advice = keepsUp && window.square && keepsUp(now);
  if (advice === "easier" && !flight && !window.square.flying.goal) {
    sharpest = 1;
    resize();
  } else if (advice === "film") toFilm();
  const dt = Math.min(0.08, (now - then) * 0.001);
  then = now;
  if (!still) t += dt;
  if (flight) {
    const q = flight.duration ? T.MathUtils.smootherstep((now - flight.start) / flight.duration, 0, 1) : 1;
    pose = flight.from.map((a, i) => a + (flight.to[i] - a) * q);
    if (flight.arc) pose[1] += Math.sin(q * Math.PI) * 1.1;
    if (q === 1) flight = null;
  }
  const free = current === "home" || current === "window";
  const tilt = free && !still ? 0.16 : 0;
  const easing = still ? 1 : 1 - Math.exp(-dt * 5);
  v.set(pose[0] + tilt * pointer.x + panX * 0.48, pose[1] + tilt * pointer.y + panY * 0.36, pose[2]);
  if (flight || !ready) camera.position.copy(v);
  else camera.position.lerp(v, easing);
  // At the window the nearest geometry is outdoors. Spend depth precision
  // on distant glass, metal trim and doors when zoomed into the skyline.
  camera.near = current === "window" && !flight && !live ? 1.8 : 0.19;
  camera.fov = pose[6] / zoom;
  camera.updateProjectionMatrix();
  camera.lookAt(pose[3] + panX, pose[4] + panY, pose[5]);
  if (now - last > (still ? 950 : 53) || lastScreen === null || hover !== lastScreen) {
    monitor.frame(hover);
    last = now;
    lastScreen = hover;
  }
  if (current === "window" && !flight && live) {
    const wish = (held.has(1) ? 1.7 : 0) - (held.has(-1) ? 1.7 : 0);
    pace += (wish - pace) * (1 - Math.exp(-dt * 7));
    panX += pace * dt;
    if (Math.abs(pace) > 0.05) clearHover(); // the signs slide away under a resting pointer
    limitLook();
    // The mouse alone moves nothing here: only walking does.
    lookYaw += (panX - lookYaw) * easing;
    lookPitch += (panY - lookPitch) * easing;
    camera.position.set(WALK.x + lookYaw, LOOKOUT[1], WALK.z);
    v.set(0, Math.sin(lookPitch), -Math.cos(lookPitch));
    pose[0] = camera.position.x;
    pose[1] = camera.position.y;
    pose[2] = camera.position.z;
    pose[3] = pose[0];
    pose[4] = pose[1] + v.y * 40;
    pose[5] = pose[2] + v.z * 40;
    camera.lookAt(pose[3], pose[4], pose[5]);
  } else if (current === "window" && !flight) {
    lookYaw += (panX + tilt * 0.22 * pointer.x - lookYaw) * easing;
    lookPitch += (panY - 0.045 + tilt * 0.12 * pointer.y - lookPitch) * easing;
    if (leaning) {
      const near = 1.35;
      zoom = still ? near : Math.max(zoom, zoom + (near + 0.01 - zoom) * easing);
      leaning = zoom < near;
    }
    // Turning on the spot keeps the filmed street in true perspective.
    camera.position.set(...LOOKOUT);
    v.set(
      Math.sin(lookYaw) * Math.cos(lookPitch),
      Math.sin(lookPitch),
      -Math.cos(lookYaw) * Math.cos(lookPitch)
    );
    pose[0] = camera.position.x;
    pose[1] = camera.position.y;
    pose[2] = camera.position.z;
    pose[3] = pose[0] + v.x * 40;
    pose[4] = pose[1] + v.y * 40;
    pose[5] = pose[2] + v.z * 40;
    camera.lookAt(pose[3], pose[4], pose[5]);
  }
  props.drift(t, dt, camera, !!flight, still);
  city.frame(t, dt, camera, canvas.height, still);
  relight(dt);
  post.render(scene, camera, t);
  if (!ready) {
    $("#load").hidden = true;
    ready = true;
  }
}
if (live)
  firstView.then(async () => {
    const [{ cityMenu }, { STOPS }, { PROFILE }] = await Promise.all([import("./menu.js?v=city-1"), import("./flight.js?v=city-1"), import("./fronts.js?v=city-1")]);
    const square = window.square, titles = { about: PROFILE.name, skills: "Skills", projects: "Projects", resume: "Résumé", hello: "Contact" };
    menu = cityMenu({
      fly(name) {
        clearHover();
        zoom = 1;
        square.fly(name);
        if (name) menu.fill(titles[name], square.inside.items(name), name === "about" ? [PROFILE.role, ...PROFILE.lines.map((l) => `${l[0]}: ${l[1]}${l[2] ? `, ${l[2]}` : ""}`)] : []);
        ui.away(name);
        $("#back").textContent = name ? "Window · Esc" : "Desk · Esc";
      },
      aim: (name) => square.point(name),
      hover: (item) => square.inside.hover(item),
      open: openItem,
    });
    menu.show(current === "window");
    // The sharp pictures of the stops come once the city has settled, one after the other.
    const fetchStops = async () => { for (const name of Object.keys(STOPS)) await window.square.prepare(name); };
    const settle = setInterval(() => { if (current !== "window") return; clearInterval(settle); setTimeout(fetchStops, 1500); }, 700);
  });
// A slow connection should not hold up the desk.
await Promise.race([firstView, new Promise((done) => setTimeout(done, live ? 20000 : 3000))]);
requestAnimationFrame(render);
