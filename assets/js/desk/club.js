// Upstairs at the club. Who is on stage, who dances, the big screen, the light beams.
import * as T from "../../vendor/three.js";
import { COMMON, ADD, MOVES, slots, sent } from "./night.js?v=city-1";
import { DANCERS } from "./cast.js?v=city-1";

// The club is one house in the line along Broadway. Upstairs its hall of glass hangs out over the pavement, and the stage and
// the big screen stand at the far end, so from the window you look straight at them. Two measures: the front (x along the
// house, 0 to -24, y goes in) and the hall (x along the screen, y from the dancers to the screen, which hangs at 7). In metres, z is up.
const SLOPE = Math.atan(0.24), TILT = SLOPE, C = Math.cos(TILT), S = Math.sin(TILT), CORNER = [-32.5, 60];
export const front = (x, y) => [CORNER[0] - x * S - y * C, CORNER[1] + x * C - y * S];
export const hall = (x, y) => front(y - 16, -7.3 - x);
const FLOOR = 9.32, STAGE = 10.6, OUTWARD = TILT, INWARD = TILT + Math.PI, TEMPO = 2; // beats a second
const MIDDLE = -7.6;

const STARS = { dj: "woman-in-streetwear", sing: "female-cyborg-character", guitar: "punk-rocker", bass: "cyberpunk-man-character", drums: "man-in-raincoat", keys: "woman-in-jumpsuit" };
const DARK = [0.012, 0.012, 0.015], person = (does, x, y, body, extra = {}) => ({ does, spot: [x, y], z: STAGE, a: OUTWARD, v: 0, step: 0, look: 0.5, late: 0, wears: { body, height: 1.78, top: DARK, bottom: DARK, skin: 0.2, width: 1, wet: null, ...extra } });

// Who stands where, and with what. Things are [shape, x, y, turn].
export function stage({ kind, count }) {
  const people = [], things = [["speakers", MIDDLE - 5.4, 5.3, 0], ["speakers", MIDDLE + 5.4, 5.3, 0]], add = (...p) => people.push(person(...p));
  const singer = (x, y, body = STARS.sing, extra) => { add("sing", x, y, body, extra); things.push(["mic", x - 0.08, y - 0.42, 0]); };
  const plays = (what, x, y, body, extra) => { add(what, x, y, body, extra); if (what === "guitar" || what === "bass") things.push([what, x, y, 0, true]); };
  const amps = (...xs) => xs.forEach((x) => things.push(["amp", x, 6.6, 0]));
  if (kind === "dj" || kind === "djs") {
    const two = kind === "djs" ? [-1.1, 1.1] : [0];
    for (const x of two) { things.push(["desk", MIDDLE + x, 5.1, 0]); add("dj", MIDDLE + x, 5.75, x > 0 ? STARS.bass : STARS.dj, { skin: x > 0 ? 0.5 : 0.1 }); }
  } else if (kind === "solo") { singer(MIDDLE, 5.0); amps(MIDDLE - 2.4, MIDDLE + 2.4); }
  else if (kind === "duo") { singer(MIDDLE - 0.95, 5.0); plays("guitar", MIDDLE + 1.1, 5.2, STARS.guitar); amps(MIDDLE - 2.6, MIDDLE + 2.8); }
  else if (kind === "singers") for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * 1.15, front = i % 2 === count % 2 || i === (count - 1) / 2;
    add(i === (count - 1) >> 1 ? "sing" : ["dance4", "dance2"][i % 2], MIDDLE + x, front ? 5.0 : 5.9, DANCERS[(i * 2 + 1) % 8], { top: [[0.5, 0.5, 0.52], DARK][i % 2], height: 1.72 + (i % 3) * 0.05, skin: 0.05 });
  }
  else {
    things.push(["drums", MIDDLE, 6.0, 0]); people.push({ ...person("drums", MIDDLE, 6.55, STARS.drums) });
    if (count >= 4) singer(MIDDLE, 4.85); else { plays("guitar", MIDDLE - 1.9, 5.0, STARS.guitar); things.push(["mic", MIDDLE - 1.95, 4.55, 0]); }
    if (count >= 4) plays("guitar", MIDDLE - 2.2, 5.1, STARS.guitar);
    plays("bass", MIDDLE + 2.2, 5.1, STARS.bass, { skin: 0.7 });
    if (count >= 5) { add("keys", MIDDLE - 3.9, 5.9, STARS.keys, { skin: 0.35 }); things.push(["keys", MIDDLE - 3.9, 5.45, 0]); }
    if (count >= 6) plays("guitar", MIDDLE + 3.7, 5.3, "woman-in-tracksuit");
    if (count >= 7) add("sing", MIDDLE + 1.1, 4.8, "woman-in-streetwear");
    amps(MIDDLE - 2.6, MIDDLE + 2.6);
  }
  for (const p of people) [p.x, p.y] = hall(...p.spot);
  return { people, things };
}
// The hall is only seen through its glass, the near end and the long side, from a few metres of walkway across the square.
// Whoever could never be seen from there (behind the wall, or behind the backs of the front rows) is not made at all.
export const GLASS = { near: -24, far: -9, out: -6.2, wall: 0, low: 9.4, high: 19.6 };
const inner = (x, y) => [(y - CORNER[1]) * C - (x - CORNER[0]) * S, (CORNER[0] - x) * C + (CORNER[1] - y) * S];
const EYES = [-7.5, -3.75, 0, 3.75, 7.5].map((x) => inner(x, 0));
export function through(eye, [x, y, z]) {
  const end = (GLASS.near - eye[0]) / (x - eye[0]), side = (GLASS.out - eye[1]) / (y - eye[1]), at = eye[1] + (y - eye[1]) * end;
  const k = at > GLASS.out && at < GLASS.wall ? end : at <= GLASS.out && eye[0] + (x - eye[0]) * side < GLASS.far ? side : 0, up = 15 + (z - 15) * k;
  return k > 0 && up > GLASS.low && up < GLASS.high;
}
// The share of a body that shows from the best place on the walkway, 0 to 1.
export function shows(who, others, floor = FLOOR) {
  const [x, y] = inner(...hall(...who)), rest = others.map((p) => inner(...hall(...p)));
  let best = 0;
  for (const eye of EYES) {
    let seen = 0;
    for (const up of [0.35, 0.8, 1.2, 1.5, 1.72]) for (const side of [-0.16, 0.16]) {
      const spot = [x + side, y, floor + up];
      if (!through(eye, spot)) continue;
      const dx = spot[0] - eye[0], dy = spot[1] - eye[1], long = dx * dx + dy * dy;
      const hidden = rest.some(([ox, oy]) => {
        const k = ((ox - eye[0]) * dx + (oy - eye[1]) * dy) / long;
        if (k > 0.997) return false;
        return Math.abs((ox - eye[0]) * dy - (oy - eye[1]) * dx) / Math.sqrt(long) < 0.2 && 15 + (spot[2] - 15) * k < floor + 1.62;
      });
      if (!hidden) seen++;
    }
    best = Math.max(best, seen / 10);
  }
  return best;
}
export function dancers(count, random = Math.random) {
  const list = [];
  for (let tries = 0; list.length < count && tries < count * 40; tries++) {
    const x = -1.8 - random() * 11.6, y = 3.7 - random() * 11.2;
    if (list.some((p) => Math.hypot(p.spot[0] - x, p.spot[1] - y) < 0.62)) continue;
    const [wx, wy] = hall(x, y), late = random() < 0.75 ? random() * 0.16 : random() * 2;
    list.push({ does: ["dance1", "dance1", "dance2", "dance3", "dance4"][Math.floor(random() * 5)], spot: [x, y], x: wx, y: wy, z: FLOOR, a: INWARD + (random() - 0.5) * 0.9, v: 0, step: random(), look: random(), late });
  }
  // Those of whom only head and shoulders show are drawn with their simplest shape.
  const spots = list.map((p) => p.spot);
  for (const p of list) { p.part = shows(p.spot, spots); p.rough = p.part < 0.7; }
  return list.filter((p) => p.part > 0.25);
}

// ---- the big screen behind the stage: the artist's own record covers, side by side, changing on the beat
const WALL = {
  vertexShader: /* glsl */ `attribute vec2 aUv; varying vec2 vUvs; varying vec3 vAt; void main() { vUvs = aUv; vAt = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
  fragmentShader: COMMON + /* glsl */ `
varying vec2 vUvs; varying vec3 vAt; uniform sampler2D tCovers; uniform float uTiles, uTurnover, uReady;
vec3 cover(float n, vec2 at) { n = mod(n, uTiles); return pow(texture2D(tCovers, vec2((n + clamp(at.x, .004, .996)) / uTiles, at.y)).rgb, vec3(2.2)); }
void main() {
  // one square cover fills the wall, with a strip of the next on each side; it slowly breathes and swaps for another
  float x = vUvs.x * 1.223 + .888, n = floor(x); vec2 at = vec2(fract(x), vUvs.y);
  float turn = uTurnover + n * .33, step_ = floor(turn), melt = smoothstep(.88, 1., fract(turn));
  at = (at - .5) * (.94 - .03 * uBeat) + .5;
  vec3 c = mix(cover(n + step_ * 2., at), cover(n + step_ * 2. + 2., at), melt);
  float seam = smoothstep(.0, .012, fract(x)) * smoothstep(.0, .012, 1. - fract(x));
  vec2 dots = fract(vAt.zz * vec2(9., 9.)); float fine = smoothstep(.7, .2, fwidth(vAt.z * 9.));
  c *= mix(1., .75 + .5 * smoothstep(.1, .5, dots.x) * smoothstep(1., .6, dots.x), fine) * (.55 + .45 * seam);
  // Darker towards the floor, so whoever plays stands out against it.
  c *= mix(.22, 1., smoothstep(.02, .42, vUvs.y));
  c = mix(uShow * .35 * (.6 + .4 * sin(vUvs.x * 9. + uTime)), c, uReady);
  gl_FragColor = vec4(air(c * (.50 + .26 * uBeat), vAt.y - cameraPosition.y), vAt.y - cameraPosition.y + ${MOVES}.);
}`,
};
const BEAMS = {
  vertexShader: /* glsl */ `
attribute vec4 aFrom, aTo; varying vec2 vFace; varying float vHue, vFar;
void main() {
  vec3 dir = aTo.xyz, at = aFrom.xyz + dir * position.y; vec3 side = normalize(cross(dir, at - cameraPosition));
  at += side * position.x * mix(.10, 1.05, position.y); vFace = position.xy; vHue = aTo.w; vFar = at.y - cameraPosition.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.);
}`,
  fragmentShader: COMMON + /* glsl */ `
varying vec2 vFace; varying float vHue, vFar;
void main() {
  vec3 c = mix(uShow, uShow.gbr, vHue) + .12;
  gl_FragColor = vec4(c * exp(-vFace.x * vFace.x * 4.5) * pow(max(1. - vFace.y, 0.), 1.4) * smoothstep(0., .04, vFace.y) * (.16 + .34 * uBeat) * (1. - weather(vFar)), 0.);
}`,
};

const load = (url) => new Promise((done) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => done(i); i.onerror = () => done(null); i.src = url; });
const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
// Fill a frame with a picture without squeezing it. Portraits keep their upper half, where the face is.
function fill(g, image, x, y, w, h, high = 0.5) {
  const k = Math.max(w / image.width, h / image.height), sw = w / k, sh = h / k;
  g.drawImage(image, (image.width - sw) / 2, (image.height - sh) * high, sw, sh, x, y, w, h);
}

export function club({ put, main, shared, wall, small, random = Math.random }) {
  const crowd = dancers(small ? 34 : 74, random), beats = { value: 0 };
  const covers = canvas(2048, 512), coverMap = new T.CanvasTexture(covers), ready = { value: 0 }, turnover = { value: 0 };
  const screen = new T.ShaderMaterial({ ...WALL, side: T.DoubleSide, uniforms: { ...shared, tCovers: { value: coverMap }, uTiles: { value: 4 }, uTurnover: turnover, uReady: ready } });
  const parts = [put(main, new T.Mesh(wall, screen), 1, "cars")];
  const plane = new T.PlaneGeometry(2, 1); plane.translate(0, 0.5, 0);
  const LAMPS = 9, [from, to] = slots(plane, ["aFrom", "aTo"], LAMPS), lamps = Array.from({ length: LAMPS }, (_, i) => -2.4 - i * 1.3);
  parts.push(put(main, new T.InstancedMesh(plane, new T.ShaderMaterial({ ...BEAMS, ...ADD, side: T.DoubleSide, uniforms: shared }), LAMPS), 13, "glow"));
  let show = stage({ kind: "dj", count: 1 }), artist = null;

  async function play(next) {
    if (!next) return;
    if (next.lineup) show = stage(next.lineup);
    // The pictures came first, now only the facts were still missing.
    if (artist?.name === next.name && artist.portrait === next.portrait) return void (artist = next);
    artist = next;
    const [face, ...art] = await Promise.all([next.portrait, ...next.covers.slice(0, 6)].map((u) => (u ? load(u) : null)));
    if (artist.name !== next.name) return;
    const g = covers.getContext("2d"), good = art.filter(Boolean); if (!good.length && face) good.push(face);
    if (good.length) {
      for (let i = 0; i < 4; i++) fill(g, good[i % good.length], i * 512, 0, 512, 512);
      // The room takes on the colour of the covers.
      const tiny = canvas(1, 1).getContext("2d", { willReadFrequently: true }); tiny.drawImage(covers, 0, 0, 1, 1);
      const c = [...tiny.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => (v / 255) ** 2.2), top = Math.max(...c, 0.02), gray = (c[0] + c[1] + c[2]) / 3;
      shared.uShow.value.setRGB(...c.map((v) => Math.max(0.05, (gray + (v - gray) * 2.4) / top) * 0.95));
      coverMap.needsUpdate = true; ready.value = 1;
    }
  }
  // `seen`: whether any of its window is in view. If not, the club only keeps count of the beat.
  let open = true;
  function frame(t, dt, props, seen = true) {
    beats.value += dt * TEMPO; open = seen;
    for (const part of parts) part.visible = seen;
    if (!seen) return;
    const b = beats.value;
    shared.uBeat.value = Math.exp(-(b % 1) * 3.2);
    turnover.value = b / 16;
    lamps.forEach((x, i) => {
      const swing = Math.sin(b * 0.39 + i * 0.9) * 0.55, dip = Math.sin(b * 0.27 + i * 1.7) * 0.3, [px, py] = hall(x, 3.4 - (i % 3) * 3.6), long = 8.6;
      const lx = Math.sin(swing) * long, ly = Math.sin(dip) * long * 0.6 - 0.8, lz = -Math.sqrt(Math.max(1, long * long - lx * lx - ly * ly));
      from.setXYZW(i, px, py, 19.2, 0);
      to.setXYZW(i, lx * C - ly * S, lx * S + ly * C, lz, i % 2);
      props.stamp("beamlamp", 0, px, py, 19.4, TILT);
    });
    sent([from, to], LAMPS);
    for (const [shape, x, y, a, worn] of show.things) {
      // Guitars hang on the player and follow the sway.
      const sway = worn ? Math.sin((b / 4) * 2 * Math.PI) * 0.045 : 0, [px, py] = hall(x + sway, worn ? y - 0.17 : y);
      if (worn) props.stamp(shape, 0, px, py, STAGE + 1.02, a + TILT, { lean: 0.42 });
      else props.stamp(shape, 0, px, py, STAGE, a + TILT);
    }
  }
  return { play, frame, beats, get people() { return open ? [...show.people, ...crowd] : []; }, get artist() { return artist; } };
}
