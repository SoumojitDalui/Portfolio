import { profile, skills } from "./universeData.js";
import { fridgePortfolio } from "./fridgeData.js";
import { connectWeather } from "./conditions.js?v=seasons-1";
import { cityView } from "./city.js?v=seasons-1";
import { radio } from "./radio.js";

const $ = (q) => document.querySelector(q);
const room = $("#room"),
  interior = $("#interior"),
  dialog = $("dialog"),
  objects = $("#objects");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const city = cityView($("#street"));
const icon = (name) => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;
const sound = $("#sound");
radio(sound);
let pause = reduced.matches;
function toggleMotion(value) {
  pause = value;
  city.pause(value);
  const control = $("#motion");
  control.innerHTML = icon(value ? "play" : "pause");
  control.title = value ? "Resume movement" : "Pause movement";
  control.setAttribute("aria-label", control.title);
}
$("#motion").onclick = () => toggleMotion(!pause);
reduced.addEventListener("change", (event) => toggleMotion(event.matches));
toggleMotion(pause);

let revision = 0;
connectWeather(async (light, weather, wind, effects) => {
  room.dataset.sky = weather;
  city.update(light, weather, wind, effects);
  const id = ++revision;
  if (room.dataset.light === light) return;
  const image = new Image();
  image.src = new URL(`../apartment/${light}.webp`, import.meta.url).href;
  try {
    await image.decode();
  } catch {
    if (id === revision && !room.dataset.light)
      interior.style.setProperty(
        "--art",
        `url("${new URL("../apartment/night.webp", import.meta.url).href}")`
      );
    return;
  }
  if (id !== revision) return;
  room.dataset.light = light;
  interior.style.setProperty("--art", `url("${image.src}")`);
});

// The photograph, window, and all clickable objects use one 1672 × 941 coordinate system.
const W = 1672,
  H = 941;
const targets = [];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
let x = W * 0.5,
  y = H * 0.5,
  zoom = 1,
  scale = 1,
  viewWidth,
  viewHeight,
  flight,
  looking = false;
function position() {
  scale = Math.max(viewWidth / W, viewHeight / H) * zoom;
  const halfW = viewWidth / scale / 2,
    halfH = viewHeight / scale / 2;
  x = clamp(x, halfW, W - halfW);
  y = clamp(y, halfH, H - halfH);
  interior.style.width = W * scale + "px";
  interior.style.height = H * scale + "px";
  interior.style.transform = `translate3d(${viewWidth / 2 - x * scale}px,${viewHeight / 2 - y * scale}px,0)`;
  // Move the skyline a little less than the near frame as the viewpoint travels.
  const drift = (x - W * 0.5) / W;
  $("#city").style.transform = `translateX(${drift * 2}%) scale(1.016)`;
  $("#street").style.transform = $("#city").style.transform;
  $("#return").hidden = !looking && zoom <= 1.05;
  $(".hint").hidden = !$("#return").hidden;
  const safeY = viewHeight <= 540 ? 59 : 92;
  for (const { button, cx, cy, edge } of targets) {
    const px = viewWidth / 2 + (cx - x) * scale,
      py = viewHeight / 2 + (cy - y) * scale;
    const clipped = px < 0 || px > viewWidth || py < safeY - 70 || py > viewHeight - safeY + 70;
    button.style.setProperty("--offset-x", clamp(px, 84, viewWidth - 84) - px + "px");
    button.style.setProperty("--offset", clamp(py, safeY, viewHeight - safeY) - py + "px");
    button.classList.toggle("cropped", clipped);
    if (edge) edge.hidden = !clipped || zoom > 1.05;
  }
}
function fly(cx, cy, z) {
  cancelAnimationFrame(flight);
  const start = performance.now(),
    sx = x,
    sy = y,
    sz = zoom;
  function step(now) {
    const t = pause || reduced.matches ? 1 : clamp((now - start) / 640, 0, 1);
    const p = t * t * (3 - 2 * t);
    x = sx + (cx - sx) * p;
    y = sy + (cy - sy) * p;
    zoom = sz + (z - sz) * p;
    position();
    if (t < 1) flight = requestAnimationFrame(step);
  }
  step(start);
}
let returnView;
function defaultCenter() {
  const ratio = viewWidth / viewHeight;
  // Center the window on phones and balance the monitor and magazines on tablets.
  if (ratio < 1.07) return 936;
  if (ratio < 1.14) return 735;
  if (ratio < 1.42) return 794;
  return W / 2;
}
function resize() {
  returnView = null;
  cancelAnimationFrame(flight);
  viewWidth = room.clientWidth;
  viewHeight = room.clientHeight;
  if (!looking) {
    x = defaultCenter();
    y = H * 0.5;
    zoom = 1.035;
  }
  position();
}
window.addEventListener("resize", resize);
let previous;
function overview() {
  looking = false;
  document.body.classList.remove("outside");
  const dest = previous ?? { x: defaultCenter(), y: H * 0.5 };
  previous = null;
  fly(dest.x, dest.y, 1.035);
}
function look() {
  if (looking) return overview();
  previous = { x, y };
  looking = true;
  document.body.classList.add("outside");
  const base = Math.max(viewWidth / W, viewHeight / H);
  fly(1019, 313, Math.min(2.65, Math.max(viewWidth / 945, viewHeight / 475) / base));
}
$("#look").onclick = look;
$("#return").onclick = overview;

let drag = null,
  didMove = false;
room.onpointerdown = (e) => {
  if (e.button !== 0 || drag) return;
  cancelAnimationFrame(flight);
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: x, cy: y };
  didMove = false;
};
room.onpointermove = (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  if (!didMove && Math.hypot(dx, dy) < 5) return;
  didMove = true;
  room.classList.add("dragging");
  room.setPointerCapture(e.pointerId);
  x = drag.cx - dx / scale;
  y = drag.cy - dy / scale;
  position();
};
window.addEventListener("pointerup", endDrag);
window.addEventListener("pointercancel", endDrag);
function endDrag(e) {
  if (drag?.id === e.pointerId) {
    drag = null;
    room.classList.remove("dragging");
  }
}
room.addEventListener(
  "click",
  (e) => {
    if (didMove && e.detail) e.stopPropagation();
  },
  true
);
room.addEventListener(
  "wheel",
  (e) => {
    if (e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    cancelAnimationFrame(flight);
    const dx = e.clientX - viewWidth / 2,
      dy = e.clientY - viewHeight / 2;
    const old = zoom;
    zoom = clamp(zoom * Math.exp(-e.deltaY * 0.001), 1.035, 2.7);
    x += (dx / scale) * (1 - old / zoom) + e.deltaX / scale;
    y += (dy / scale) * (1 - old / zoom);
    if (zoom <= 1.05 && looking) overview();
    else position();
  },
  { passive: false }
);

const markers = $("#markers");
markers.onclick = () => {
  const hidden = room.classList.toggle("quiet");
  markers.setAttribute("aria-pressed", !hidden);
  markers.title = hidden ? "Show labels" : "Hide labels";
  markers.setAttribute("aria-label", markers.title);
};
const full = $("#full");
full.hidden = !document.fullscreenEnabled;
full.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    full.title = "Full screen unavailable";
  }
};
document.addEventListener("fullscreenchange", () => {
  full.title = document.fullscreenElement ? "Exit full screen" : "Full screen";
  full.setAttribute("aria-label", full.title);
});

const titles = {
  directory: "Apartment",
  about: "Soumojit Dalui",
  projects: "Projects",
  resume: "Résumé",
  contact: "Contact",
  conditions: "Time & weather",
};
const projects = skills.flatMap((s) => s.projects);
const row = (label, id, extra = "") =>
  `<button class="row" data-panel="${id}"><span>${label}${extra ? `<small>${extra}</small>` : ""}</span>${icon("next")}</button>`;
const external = (name, href, style = "row") =>
  `<a class="${style}" href="${href}" target="_blank" rel="noopener noreferrer">${name} ${icon("arrow")}</a>`;
const pages = {
  directory: () =>
    ["projects", "about", "resume", "contact", "conditions"].map((key) => row(titles[key], key)).join("") +
    external("GitHub", profile.github),
  projects: () =>
    skills
      .map(
        (s) =>
          `<h3 class="group-title">${s.name}</h3>` +
          s.projects.map((p) => row(p.label, p.id, p.stack)).join("")
      )
      .join(""),
  about: () => `<p class="stack">Software engineer · New York</p>
    <p>I’m studying computer science at Stony Brook University. I build systems for storing and searching data, web applications, and interactive worlds in Unity.</p>
    <p>At LTIMindtree, I worked on tax filing software, from multilingual React forms to Node.js APIs, SQL migrations and AWS automation.</p>
    <p>Outside of work, I like finding new music, exploring books and prototyping games.</p>${row("View my projects", "projects")}${row("Get in touch", "contact")}`,
  resume: () =>
    external("Open printable résumé", profile.resume, "primary") +
    `<h3>Experience</h3><p>Software Engineer · LTIMindtree<br>June 2021 – October 2024</p><p>Software Engineering Intern · Minerva Technology Solutions and Yen Digital</p><h3>Education</h3>` +
    fridgePortfolio.academics
      .slice(0, 2)
      .map((entry) => `<p>${entry.label}<br>${entry.detail}</p>`)
      .join(""),
  contact: () =>
    `<p>Email me at <a href="mailto:${profile.email}">${profile.email}</a></p><button id="copy" class="gold">Copy email</button>` +
    external("GitHub", profile.github),
  conditions: () => "",
};

// Keep the selected object in the open part of the room beside its panel.
function frameObject(id) {
  const target = targets.find(({ button }) => button.dataset.panel === id);
  const focus = target && id !== "conditions" && !looking && viewWidth > 980 && !pause && !reduced.matches;
  const onRight = focus && target.cx > W * 0.7;
  dialog.classList.toggle("on-left", !!onRight);
  if (!focus) {
    restoreView();
    return;
  }
  if (!returnView) returnView = { x, y, zoom };
  const z = Math.max(zoom, 1.65);
  const offset = Math.min(viewWidth * 0.24, 275) / ((scale * z) / zoom);
  fly(target.cx + (onRight ? -offset : offset), target.cy, z);
}
function restoreView() {
  if (!returnView) return;
  fly(returnView.x, returnView.y, returnView.zoom);
  returnView = null;
}
dialog.onclose = restoreView;
function openPanel(id) {
  const project = projects.find((p) => p.id === id);

  frameObject(project ? "projects" : id);
  $("#panel-title").textContent = project?.label ?? titles[id];
  $("#conditions").hidden = id !== "conditions";
  $("#prev").hidden = id === "directory";
  $("#prev span").textContent = project ? "Projects" : "Menu";
  $("#prev").onclick = () => openPanel(project ? "projects" : "directory");
  $("#content").innerHTML = project
    ? `<p class="stack">${project.stack}</p><p>${project.detail}</p>${external("View on GitHub", project.url, "primary")}`
    : pages[id]();
  if (id === "contact") {
    const copy = $("#copy");
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(profile.email);
        copy.textContent = "Email copied";
      } catch {
        copy.textContent = "Select the address above";
      }
    };
  }
  if (!dialog.open) dialog.showModal();
  $("#panel-body").scrollTop = 0;
  $("#close").focus({ preventScroll: true });
}
document.addEventListener("click", (event) => {
  const action = event.target.closest("[data-panel]");
  if (action) openPanel(action.dataset.panel);
});
$("#close").onclick = () => dialog.close();
dialog.onclick = (e) => {
  if (e.target !== dialog || !e.detail) return;
  const box = dialog.getBoundingClientRect();
  if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
    dialog.close();
};
document.addEventListener("keydown", (e) => {
  if (dialog.open || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === "Escape") overview();
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    fly(x + ((e.key === "ArrowLeft" ? -1 : 1) * viewWidth * 0.34) / scale, y, zoom);
  }
});
for (const [id, label, cx, cy, w, h, subtle] of [
  ["projects", "Projects", 278, 425, 240, 154],
  ["about", "About me", 374, 178, 130, 128],
  ["contact", "Contact", 936, 683, 123, 88],
  ["resume", "Résumé", 1310, 734, 176, 73],
  ["radio", "Radio", 1593, 452, 97, 70, true],
  ["conditions", "Weather", 1606, 308, 75, 110, true],
]) {
  const button = document.createElement("button");
  button.setAttribute("aria-label", label);
  if (subtle) button.className = "subtle";
  button.innerHTML = `<span class="tag">${label}</span>`;
  if (id === "radio") button.onclick = () => sound.click();
  else button.dataset.panel = id;
  Object.assign(button.style, {
    left: ((cx - w / 2) / W) * 100 + "%",
    top: ((cy - h / 2) / H) * 100 + "%",
    width: (w / W) * 100 + "%",
    height: (h / H) * 100 + "%",
  });
  button.onfocus = () => {
    if (button.matches(":focus-visible")) fly(cx, cy, zoom);
  };
  const edge = document.querySelector(`.edge[data-panel="${id}"]`);
  if (edge) edge.onclick = () => fly(cx, H / 2, 1.035);
  targets.push({ button, cx, cy, edge });
  objects.append(button);
}
resize();
