import { layout, profile, skills } from "./universeData.js";

const $ = (selector) => document.querySelector(selector);
const space = $("#space");
const world = $("#world");
const paths = $("#paths");
const dialog = $("dialog");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const icon = (id) => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const link = (url, text, primary = false) =>
  `<a class="${primary ? "primary" : ""}" href="${url}" target="_blank" rel="noopener noreferrer">${text} ${icon("arrow")}</a>`;
function theme(skill) {
  return `--color:${skill.color}`;
}

function showInfo(title, tag, content, links, skill) {
  dialog.style.setProperty("--color", skill?.color ?? "#a6caff");
  $("#content").innerHTML = `<div class="tag">${icon(skill?.id ?? "network")}${tag}</div>
    <h2 id="title">${title}</h2>${content}<div class="actions">${links}</div>`;
  dialog.showModal();
}
function showProject(skill, project) {
  showInfo(
    project.label,
    skill.name,
    `<p>${project.detail}</p><p class="stack">${project.stack}</p>`,
    link(project.url, "View on GitHub", true),
    skill
  );
}
$("#close").onclick = () => dialog.close();
dialog.onclick = (event) => {
  const { left, right, top, bottom } = dialog.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom)
    dialog.close();
};
$("#about").onclick = () =>
  showInfo(
    profile.name,
    profile.role,
    `<p>I’m a software engineer studying computer science at Stony Brook University.</p>
   <p>At LTIMindtree, I worked on tax filing software, from React forms and Node.js APIs to database migrations and AWS automation.</p>
   <p>My projects range from database replication to voice narration for VR puzzles.</p>`,
    link(profile.resume, "Resume", true) + link(profile.github, "GitHub")
  );
$("#contact").onclick = () =>
  showInfo(
    "Get in touch",
    profile.name,
    `<p>${profile.email}</p>`,
    `<a class="primary" href="mailto:${profile.email}">Email me ${icon("arrow")}</a>` +
      link(profile.github, "GitHub")
  );

const list = $("#projects");
for (const skill of skills) {
  const group = document.createElement("div");
  group.className = "group";
  group.style.cssText = theme(skill);
  group.innerHTML = `<h2>${skill.name}</h2><div></div>`;
  for (const project of skill.projects) {
    const row = document.createElement("button");
    row.innerHTML = `<span>${project.label}</span><small>${project.stack}</small>${icon("arrow")}`;
    row.onclick = () => showProject(skill, project);
    group.lastChild.append(row);
  }
  list.append(group);
}

function setView(map) {
  $("#show-map").setAttribute("aria-pressed", map);
  $("#show-list").setAttribute("aria-pressed", !map);
  $("#map").hidden = !map;
  list.hidden = map;
  if (map) reset();
}
$("#show-map").onclick = () => setView(true);
$("#show-list").onclick = () => setView(false);

// Direct links show which skill each project belongs to. Dashed links join related skills.
function drawLinks(nodes) {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const links = [
    ["systems", "ai"],
    ["systems", "web"],
    ["systems", "backend"],
    ["systems", "xr"],
    ["backend", "ai"],
    ["web", "xr"],
  ];
  const line = (a, b) =>
    `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" vector-effect="non-scaling-stroke"/>`;
  paths.innerHTML =
    `<g class="connections">${links.map(([a, b]) => line(byId.get(a), byId.get(b))).join("")}</g>` +
    nodes
      .map(
        (skill) =>
          `<g stroke="${skill.color}" data-skill="${skill.id}">${skill.projects.map((p) => line(skill, { x: skill.x + p.dx, y: skill.y + p.dy })).join("")}</g>`
      )
      .join("");
}

const home = { x: 0, y: 0, z: 1 };
const detailZoom = 1.27;
let camera = home,
  target = home,
  frame;
let nodes = [];
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const nearest = (p) => nodes.reduce((a, b) => (distance(a, p) < distance(b, p) ? a : b));

function buildMap() {
  const w = innerWidth,
    h = innerHeight;
  nodes = layout(w, h);
  drawLinks(nodes);
  world.replaceChildren(paths);
  for (const skill of nodes) {
    const el = document.createElement("div");
    skill.el = el;
    skill.links = paths.querySelector(`[data-skill="${skill.id}"]`);
    el.className = "system";
    el.style.cssText = theme(skill);
    el.innerHTML = `
      <button class="skill-node" aria-label="${skill.name}, ${skill.projects.length} projects" aria-expanded="false">
        ${icon(skill.id)}<strong>${skill.name}</strong>
        <small class="tech">${skill.tech.slice(0, 2).join(" · ")}<br>${skill.tech.slice(2).join(" · ")}</small>
      </button>`;
    const skillNode = el.querySelector("button");
    skill.button = skillNode;
    skillNode.onclick = () => {
      if (el.classList.contains("detail") && distance(target, skill) < 4) reset();
      else focusSkill(skill);
    };
    skillNode.onfocus = () => {
      if (skillNode.matches(":focus-visible") && target.z > 1.01) focusSkill(skill);
    };
    for (const project of skill.projects) {
      const projectNode = document.createElement("button");
      project.el = projectNode;
      projectNode.className =
        "project-node" + (project.dy < 0 ? " north" : "") + (project.dx < 0 ? " west" : "");
      projectNode.innerHTML = `<i>${icon(project.id)}</i><span>${project.title}<small>${project.stack}</small></span>`;
      projectNode.setAttribute("aria-label", project.label);
      projectNode.onclick = () => showProject(skill, project);
      projectNode.onfocus = () => {
        if (projectNode.matches(":focus-visible") && target.z > 1 && distance(target, skill) > 4)
          focusSkill(skill);
      };
      el.append(projectNode);
    }
    world.append(el);
  }
  move(home, true);
}

function paint() {
  const { x, y, z } = camera;
  const close = z >= detailZoom;
  const current = nearest(camera);
  paths.style.transform = `translate(${-x * z}px,${-y * z}px) scale(${z})`;
  paths.classList.toggle("zoomed", close);
  for (const skill of nodes) {
    const { el, button } = skill;
    const detail = close && current === skill;
    skill.links.classList.toggle("dim", close && !detail);
    el.classList.toggle("dim", close && !detail);
    el.classList.toggle("detail", detail);
    button.setAttribute("aria-expanded", detail);
    el.style.transform = `translate(${(skill.x - x) * z}px,${(skill.y - y) * z}px)`;

    el.style.setProperty("--d", skill.diameter * z + "px");
    for (const project of skill.projects) {
      const projectNode = project.el;
      projectNode.tabIndex = detail || (!close && innerWidth > 700 && innerHeight >= 570) ? 0 : -1;
      const offset = (skill.x - x + project.dx) * z;
      projectNode.classList.toggle("outside", Math.abs(offset) > innerWidth / 2);
      projectNode.style.transform = `translate(${project.dx * z}px,${project.dy * z}px)`;
      projectNode.style.setProperty("--offset", offset + "px");
      projectNode.style.setProperty("--size", project.diameter * z + "px");
    }
  }
  $("#percent").value = Math.round(z * 100) + "%";
  $("#back").hidden = z <= 1.01 && !x && !y;
  $("#hints").hidden = !$("#back").hidden;
  $("#out").disabled = z <= 1;
  $("#in").disabled = z >= 4;
}

// The camera stores its center in map coordinates so panning is independent of zoom.
function move(next, immediate = false) {
  cancelAnimationFrame(frame);
  target = next;
  const start = camera,
    time = performance.now();
  function step(now) {
    const t = immediate || reducedMotion.matches ? 1 : clamp((now - time) / 440, 0, 1);
    const mix = (key) => next[key] + (start[key] - next[key]) * (1 - t) ** 3;
    camera = { x: mix("x"), y: mix("y"), z: mix("z") };
    paint();
    if (t < 1) frame = requestAnimationFrame(step);
  }
  step(time);
}
function reset() {
  move(home);
}
function fitZoom(skill) {
  const w = innerWidth,
    h = innerHeight;
  const available = Math.min(w * 0.395, h * 0.5 - 126);
  return clamp(available / skill.radius, 1.32, 3.7);
}
function focusSkill(skill) {
  move({ x: skill.x, y: skill.y, z: fitZoom(skill) });
}
function zoom(factor, point) {
  const z = clamp(target.z * factor, 1, 4);
  if (z <= 1.015) return reset();
  const anchor = point ?? { x: 0, y: 0 };
  const offset = 1 / target.z - 1 / z;
  move({
    x: clamp(target.x + anchor.x * offset, -innerWidth * 0.36, innerWidth * 0.36),
    y: clamp(target.y + anchor.y * offset, -innerHeight * 0.36, innerHeight * 0.36),
    z,
  });
}
$("#back").onclick = $("#fit").onclick = reset;
$("#in").onclick = () => zoom(1.4);
$("#out").onclick = () => zoom(1 / 1.4);

function localPoint(event) {
  return { x: event.clientX - world.offsetLeft, y: event.clientY - world.offsetTop };
}
// Keep trackpad inertia from carrying the first zoom straight past the projects.
let wheelSkill,
  lastWheel = -Infinity;
space.addEventListener(
  "wheel",
  (event) => {
    event.preventDefault();
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    const factor = Math.exp(clamp(-delta * (event.ctrlKey ? 0.011 : 0.003), -0.45, 0.45));
    const point = localPoint(event);
    if (event.timeStamp - lastWheel > 180 || delta >= 0) wheelSkill = null;
    lastWheel = event.timeStamp;
    if (factor > 1 && target.z < detailZoom) {
      wheelSkill ??= nearest({ x: camera.x + point.x / camera.z, y: camera.y + point.y / camera.z });
    }
    if (!wheelSkill) return zoom(factor, point);
    const z = Math.min(fitZoom(wheelSkill), target.z * factor);
    if (target.z === z) return;
    const t = target.z >= detailZoom ? 1 : Math.min(1, (z - target.z) / (detailZoom - target.z));
    move({ x: target.x + (wheelSkill.x - target.x) * t, y: target.y + (wheelSkill.y - target.y) * t, z });
  },
  { passive: false }
);

const pointers = new Map();
let dragged = false;
space.onpointerdown = (event) => {
  if (event.button !== 0) return;
  if (!pointers.size) dragged = false;
  pointers.set(event.pointerId, localPoint(event));
};
space.onpointermove = (event) => {
  const old = pointers.get(event.pointerId);
  if (!old) return;
  const point = localPoint(event);
  if (!dragged && pointers.size === 1 && distance(old, point) < 5) return;
  dragged = true;
  space.setPointerCapture(event.pointerId);
  space.classList.add("dragging");
  const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
  pointers.set(event.pointerId, point);
  const z = other
    ? clamp((camera.z * distance(point, other)) / Math.max(1, distance(old, other)), 1, 4)
    : camera.z;
  if (other && z === 1) return move(home, true);
  const pan = (axis, limit) => {
    const mid = (p) => (other ? (p[axis] + other[axis]) * 0.5 : p[axis]);
    return clamp(camera[axis] + mid(old) / camera.z - mid(point) / z, -limit * 0.36, limit * 0.36);
  };
  move({ x: pan("x", innerWidth), y: pan("y", innerHeight), z }, true);
};
space.onpointerup = space.onpointercancel = (event) => {
  pointers.delete(event.pointerId);
  if (!pointers.size) space.classList.remove("dragging");
};
space.addEventListener(
  "click",
  (event) => {
    if (dragged && event.detail) event.stopPropagation();
  },
  true
);

document.addEventListener("keydown", (event) => {
  if (dialog.open || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === "Escape") return list.hidden ? reset() : setView(true);
  if (!list.hidden) return;
  if (event.key === "+" || event.key === "=") zoom(1.4);
  if (event.key === "-") zoom(1 / 1.4);
  if (event.key === "0") reset();
});
window.addEventListener("resize", buildMap);
buildMap();
