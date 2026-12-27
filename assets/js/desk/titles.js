// The blue words under the last name on the tower. They change by themselves, again and again: one
// fades out, the next one fades in. To add one, write it here: one or two words, at most nine letters each. The first one is there at the start.
import * as T from "../../vendor/three.js";

export const TITLES = [
  "BUILDER",
  "SOFTWARE ENGINEER",
  "VIBE CODER",
  "AI ENGINEER",
  "LARPER",
  "FULLSTACK DEV",
  "SIDE QUESTER",
  "PROBLEM SOLVER",
  "PROMPT WHISPERER",
  "TECH YAPPER",
  "COFFEE POWERED",
  "GRASS TOUCHER",
  "TAB HOARDER",
];
const STAYS = 3.2, LEAVES = 0.45, COMES = 0.55; // seconds: how long a title stays, how long it fades out and in
const LINGERS = 0.35;

// Where the words stand on the sign, as parts of its picture: left, bottom, width, height.
export const PLACE = [0.5, 0.0725, 0.5, 0.2978];
const WIDE = 512, HIGH = 1242, FACE = '"Archivo plain", "Arial Black", sans-serif';

// One title in glowing glass letters, one above the other. A second word gets a column of its own.
function draw(g, title) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, WIDE, HIGH);
  const words = title.split(" "), cell = Math.min(155, (HIGH - 150) / Math.max(...words.map((w) => w.length))), wide = words.length > 1 ? 212 : 277;
  g.font = `400 200px ${FACE}`; g.textAlign = "left"; g.textBaseline = "alphabetic"; g.lineJoin = "round";
  const cap = g.measureText("H").actualBoundingBoxAscent, letters = words.flatMap((w, n) => [...w].map((c, i) => {
    const m = g.measureText(c), ky = (cell * 0.84) / cap, kx = Math.min(wide / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft), ky * 1.7);
    return { c, x: words.length > 1 ? [126, 370][n] : 248, y: 70 + (i + 0.92) * cell, kx, ky, at: (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2 };
  }));
  const each = (dx, dy, paint) => { for (const l of letters) { g.setTransform(l.kx, 0, 0, l.ky, l.x + dx, l.y + dy); paint(l); } g.setTransform(1, 0, 0, 1, 0, 0); };
  // The glow behind, and the dark side of the glass.
  g.shadowColor = "#0a3a4e"; g.shadowBlur = 34; g.fillStyle = "#04141c"; for (let i = 0; i < 2; i++) each(0, 0, (l) => g.fillText(l.c, l.at, 0));
  g.shadowBlur = 0; g.fillStyle = "#062a3a"; for (let d = 10; d > 0; d--) each(d * 0.8, d * 0.55, (l) => g.fillText(l.c, l.at, 0));
  // Deep blue in the middle, light along every edge.
  g.fillStyle = "#3a9db2"; each(0, 0, (l) => g.fillText(l.c, l.at, 0));
  for (const l of letters) {
    g.save(); g.setTransform(l.kx, 0, 0, l.ky, l.x, l.y);
    g.globalCompositeOperation = "source-atop";
    for (const [w, a] of [[26, 0.16], [17, 0.22], [9, 0.3]]) { g.strokeStyle = `rgba(150,240,255,${a})`; g.lineWidth = w; g.strokeText(l.c, l.at, 0); }
    g.restore();
  }
  g.strokeStyle = "rgba(255,255,255,.88)"; each(0, 0, (l) => { g.lineWidth = 3.6; g.strokeText(l.c, l.at, 0); });
}

export function titles() {
  const canvas = document.createElement("canvas"); canvas.width = WIDE; canvas.height = HIGH;
  const g = canvas.getContext("2d"), texture = new T.CanvasTexture(canvas);
  texture.premultiplyAlpha = true; texture.anisotropy = 8;
  // gone: 0 there, 1 faded away.
  // fresh: 1 while the word changes and just after, so nothing of the old one stays in the picture (steady.js).
  const gone = { value: 0 }, fresh = { value: 0 };
  let n = 0, clock = COMES + LINGERS;
  const put = () => { draw(g, TITLES[n]); texture.needsUpdate = true; };
  put();
  document.fonts?.load(`400 90px "Archivo plain"`).then(put, () => {});
  return {
    texture, gone, fresh, place: { value: new T.Vector4(...PLACE) },
    get now() { return TITLES[n]; },
    // still: nothing moves by itself, so the first title stays.
    frame(dt, still) {
      if (still) { gone.value = fresh.value = 0; return; }
      clock += dt;
      if (clock > STAYS + LEAVES) { clock = 0; n = (n + 1) % TITLES.length; put(); }
      gone.value = clock > STAYS ? T.MathUtils.smoothstep(clock, STAYS, STAYS + LEAVES) : 1 - T.MathUtils.smoothstep(clock, 0, COMES);
      fresh.value = clock > STAYS || clock < COMES + LINGERS ? 1 : 0;
    },
  };
}
