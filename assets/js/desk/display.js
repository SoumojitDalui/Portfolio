import * as T from "../../vendor/three.js";
import {
  batchParts,
  group,
  box,
  artwork,
  plane,
  texture,
  interactive,
  disk,
  led,
  glow,
  shadow,
  paint,
  basic,
  grain,
  dark,
  rubber,
  steel,
  tube,
  cyl,
} from "./objects.js";
import { skills } from "../universeData.js";

export const shards = skills.flatMap((s) => s.projects.map((p) => ({ ...p, skill: s.name })));
const menu = [
  ["about", "PROFILE"],
  ["work", "PROJECTS"],
  ["logs", "CAREER"],
  ["online", "CONTACT"],
];
const cyan = "#78fff9",
  coral = "#ff524c";
const armour = paint("#403e42", 0.35, 0.48);
armour.userData.surface = "coated";
const copper = paint("#a94a2c", 0.41, 0.42);
copper.userData.surface = "coated";
const keyLight = basic("#15d9ec");
const red = basic("#ef3729");

// A split hinge carries a flat terminal above a recessed physical keyboard.
function housing(scene) {
  const deck = interactive(group(scene), "console", "Terminal · C");
  shadow(deck, 0, 0.32, 4.77, 2.15, 1);
  box(deck, 0, 0.096, 0.38, 2.69, 0.167, 1.336, dark, 0.052);
  box(deck, 0, 0.156, 0.38, 2.61, 0.072, 1.31, armour, 0.027);
  box(deck, -0.06, 0.19, 0.539, 2.304, 0.039, 0.8, rubber, 0.017);
  // Measured in key units. The light shines through the seams and etched legends.
  const rows = [
    ["ESC", ..."1234567890-=", ["DEL", 2]],
    [["TAB", 1.5], ..."QWERTYUIOP[]", ["\\", 1.5]],
    [["CAPS", 1.75], ..."ASDFGHJKL;'", ["ENTER", 2.25]],
    [["SHIFT", 2.25], ..."ZXCVBNM,./", ["SHIFT", 1.75], "↑"],
    [["CTRL", 1.5], "FN", ["ALT", 1.5], ["", 5.5], ["ALT", 1.25], ["CTL", 1.25], "←", "↓", "→"],
  ];
  const unit = 0.143,
    pitch = 0.139;
  const glyphs = texture(1800, 600, (c) => {
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (const [j, row] of rows.entries()) {
      let start = 0;
      for (const entry of row) {
        const [key, width] = Array.isArray(entry) ? entry : [entry, 1];
        const mid = start + width / 2;
        const x = -0.088 + (mid - 7.5) * unit,
          z = 0.545 + (j - 2) * pitch;
        const accent = key === "ESC" || key === "ENTER" || ["↑", "↓", "←", "→"].includes(key);
        const cap = accent ? copper : key.length > 1 ? armour : dark;
        box(deck, x, 0.217, z, unit * width - 0.004, 0.021, pitch - 0.004, accent ? red : keyLight);
        box(deck, x, 0.245, z, unit * width - 0.016, 0.051, pitch - 0.018, cap, 0.012);
        c.fillStyle = c.shadowColor = accent ? "#fff3ce" : "#74fcff";
        c.shadowBlur = 11;
        c.font = "bold " + (key.length > 1 ? 33 : 58) + "px monospace";
        c.fillText(key, mid * 120, j * 120 + 60, width * 98);
        if (!key) c.fillRect(mid * 120 - 105, j * 120 + 73, 210, 5);
        start += width;
      }
    }
  });
  const legends = artwork(deck, -0.088, 0.273, 0.545, 15 * unit, 5 * pitch, glyphs, false);
  legends.material.transparent = true;
  legends.material.depthWrite = false;
  legends.material.color.multiplyScalar(2);
  legends.rotation.x = -Math.PI / 2;
  box(deck, 0, 0.15, 1.05, 2.32, 0.009, 0.006, keyLight);
  box(deck, 1.151, 0.203, 0.57, 0.147, 0.037, 0.695, rubber, 0.014);
  for (let i = 0; i < 5; i++)
    box(deck, 1.151, 0.227, 0.331 + i * 0.119, 0.103, 0.056, 0.086, i === 0 ? red : armour, 0.009);
  for (let j = 0; j < 14; j++) box(deck, -1.255, 0.192, 0.218 + j * 0.049, 0.053, 0.008, 0.023, rubber);
  for (const side of [-1, 1]) {
    box(deck, side * 1.323, 0.113, 0.293, 0.095, 0.191, 0.861, rubber, 0.022);
    box(deck, side * 1.324, 0.186, 0.439, 0.079, 0.044, 0.404, armour, 0.008);
    box(deck, side * 0.894, 0.278, -0.091, 0.49, 0.291, 0.316, armour, 0.035);
    cyl(deck, side * 0.894, 0.39, -0.049, 0.106, 0.585, rubber).rotation.z = Math.PI / 2;
    for (const x of [0.647, 0.71, 1.102, 1.133])
      cyl(deck, side * x, 0.39, -0.049, 0.111, 0.025, steel).rotation.z = Math.PI / 2;
    for (let j = 0; j < 4; j++) {
      const x = side * (0.26 + 0.049 * j);
      tube(
        deck,
        [
          [x, 0.145, -0.176],
          [x, 0.235, -0.38],
          [x, 0.451, -0.427],
          [x, 0.68, -0.191],
        ],
        0.018,
        j === 0 ? copper : rubber
      );
    }
  }
  box(deck, 0, 0.188, -0.11, 1.36, 0.178, 0.327, dark, 0.018);

  for (let j = 0; j < 8; j++)
    box(deck, 0.777 + 0.039 * j, 0.101, 1.049, 0.023, 0.027, 0.009, j < 3 ? keyLight : rubber);
  batchParts(deck);

  const lid = interactive(group(scene, 0, 1.15, -0.095), "tv", "Zoom terminal · Z");
  lid.rotation.x = -0.09;
  box(lid, 0, 0, -0.061, 2.743, 1.532, 0.194, rubber, 0.048);
  box(lid, 0, 0, 0.002, 2.702, 1.495, 0.138, armour, 0.036);
  box(lid, 0, 0.019, 0.072, 2.592, 1.375, 0.051, rubber, 0.02);
  // Asymmetric service rails, edge locks, fasteners and status strips.
  for (const side of [-1, 1]) {
    box(lid, side * 1.357, -0.072, -0.007, 0.089, 1.119, 0.218, dark, 0.019);
    for (const y of [0.574, -0.588]) {
      box(lid, side * 1.337, y, 0.005, 0.13, 0.239, 0.219, armour, 0.025);
      disk(lid, side * 1.337, y, 0.12, 0.022, 0.012, steel);
      box(lid, side * 1.337, y, 0.128, 0.031, 0.006, 0.002, rubber).rotation.z = 0.72;
    }
    box(lid, side * 1.368, -0.365, 0.11, 0.043, 0.149, 0.012, copper);
    for (let j = 0; j < 12; j++)
      box(lid, side * 1.353, 0.367 - j * 0.044, 0.104, 0.054, 0.013, 0.008, rubber);
    for (let i = 0; i < 13; i++)
      box(lid, side * (0.69 + i * 0.043), 0.724, 0.072, 0.024, 0.019, 0.008, rubber);
  }
  box(lid, 0, 0.731, 0.06, 0.369, 0.078, 0.057, rubber, 0.009);
  disk(lid, 0, 0.729, 0.094, 0.024, 0.014, steel);
  disk(lid, 0, 0.729, 0.102, 0.018, 0.009, rubber);
  led(lid, 0.083, 0.731, 0.1, 0.007, cyan);
  box(lid, -1.237, 0.723, 0.071, 0.111, 0.02, 0.012, red);
  batchParts(lid);
  return lid;
}

export function display(scene) {
  const lid = housing(scene);
  const map = texture(1280, 660);
  map.anisotropy = 4;
  const c = map.image.getContext("2d");
  const filters = { scan: false, delay: false, blue: false };
  const glass = artwork(lid, 0, 0.018, 0.099, 2.51, 1.294, map, false);
  const hit = basic("#000000", { transparent: true, opacity: 0, depthWrite: false });
  // Draw and pick in the same 1280 × 660 space, even on the angled monitor.
  function target(action, label, x, y, w, h) {
    interactive(
      plane(
        lid,
        ((x + w / 2 - 640) * 2.51) / 1280,
        0.018 + ((330 - y - h / 2) * 1.294) / 660,
        0.103,
        (w * 2.51) / 1280,
        (h * 1.294) / 660,
        hit
      ),
      action,
      label
    );
  }
  menu.forEach(([id, label], i) => target(id, label, 762, 106 + i * 129, 507, 129));
  target("console", "Open terminal · C", 0, 0, 930, 102);
  target("weather", "Time & weather", 935, 0, 340, 98);
  target("about", "Profile", 12, 114, 718, 426);
  target("console", "Terminal · C", 12, 543, 702, 110);
  glow(lid, 0, 0.03, 0.13, 3, 1.53, "#ff343d", 0.048);

  const bg = texture(1280, 660, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(110, 470, 50, 190, 348, 930);
    grad.addColorStop(0, "#3d0d1b");
    grad.addColorStop(0.63, "#190b15");
    grad.addColorStop(1, "#090c13");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#fa44571a";
    for (let x = 0; x < w; x += 21) for (let y = 0; y < h; y += 21) ctx.fillRect(x, y, 2, 2);
    for (let y = 0; y < h; y += 5) {
      ctx.fillStyle = "#00000025";
      ctx.fillRect(0, y, w, 1);
    }
    grain(ctx, w, h, 4);
  });
  const icons = [
    "M20 25 a10 10 0 1 0 0 -20 a10 10 0 1 0 0 20 M3 42 V36 L13 30 H27 L37 36 V42 Z",
    "M1 9 H16 L21 15 H41 V39 H1 Z M1 21 H41",
    "M6 4 H29 L37 12 V41 H6 Z M13 17 H30 M13 24 H30 M13 31 H24",
    "M1 9 H41 V37 H1 Z M1 11 L21 26 L41 11",
  ].map((d) => new Path2D(d));
  let selected = -1;
  function text(str, x, y, px, color, limit = 1200, mono = false) {
    c.fillStyle = color;
    c.font = mono ? px + "px monospace" : "700 " + px + "px Rajdhani";
    c.fillText(str, x, y, limit);
  }
  function frame(hover) {
    const p = shards[selected];
    c.drawImage(bg.image, 0, 0);
    c.fillStyle = coral;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      const x = 46 + i * 22;
      c.moveTo(x, 65);
      c.lineTo(x + 18, 32);
      c.lineTo(x + 33, 32);
      c.lineTo(x + 15, 65);
      c.fill();
    }
    c.fillRect(45, 88, 1188, 3);
    c.fillRect(45, 88, 224, 8);
    text("PERSONAL TERMINAL", 144, 65, 44, coral);
    text("NYC   /   2077", 740, 61, 33, "#ee7a75", 250, true);
    text(document.querySelector("#clock").textContent, 1076, 65, 48, cyan, 164, true);
    if (!p) {
      text("SOUMOJIT", 38, 295, 169, hover === "about" ? cyan : "#fff0de", 669);
      text("DALUI", 38, 430, 172, coral, 655);
      text("SOFTWARE ENGINEER", 48, 507, 59, cyan, 655);
    } else {
      text(p.skill.toUpperCase(), 50, 218, 45, cyan, 650);
      text(p.title.toUpperCase(), 44, 354, 92, "#fff0de", 658);
      text(p.stack, 50, 441, 46, coral, 650);
    }
    c.fillStyle = hover === "console" ? cyan : "#134048";
    c.fillRect(45, 548, 640, 90);
    const commandInk = hover === "console" ? "#091520" : cyan;
    text(">_ OPEN TERMINAL", 69, 611, 46, commandInk, 500, true);
    text("↵", 599, 612, 50, commandInk, 60, true);
    for (const [i, [action, label]] of menu.entries()) {
      const y = 116 + i * 129;
      const active = hover === action || (p && action === "work");
      const ink = active ? "#150c14" : "#ff665d";
      c.beginPath();
      c.moveTo(765, y);
      c.lineTo(1236, y);
      c.lineTo(1236, y + 90);
      c.lineTo(1212, y + 114);
      c.lineTo(765, y + 114);
      c.closePath();
      c.fillStyle = active ? coral : "#731f2a70";
      c.fill();
      c.fillStyle = coral;
      c.fillRect(765, y, 6, 114);
      c.save();
      c.translate(797, y + 32);
      c.strokeStyle = ink;
      c.lineWidth = 4;
      c.stroke(icons[i]);
      c.restore();
      text(label, 873, y + 78, 62, ink, 327);
    }
    if (filters.scan) {
      c.drawImage(map.image, 45, 24, 1190, 612);
      c.strokeStyle = "#000";
      c.lineWidth = 48;
      c.strokeRect(21, 0, 1238, 660);
    }
    if (filters.delay) {
      c.drawImage(map.image, 42, 25);
      c.fillStyle = "#000";
      c.fillRect(0, 0, 42, 660);
      c.fillRect(0, 0, 1280, 25);
    }
    glass.material.color.set(filters.blue ? "#244aff" : "#ffffff");
    map.needsUpdate = true;
  }
  frame("");
  return {
    filters,
    frame,
    load(i) {
      selected = i;
    },
  };
}
