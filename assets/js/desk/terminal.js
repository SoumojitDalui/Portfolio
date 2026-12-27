// The street machine at the corner of the Flatiron, like the ones people travel with in Cyberpunk 2077: a
// worn white box on a concrete foot (built and lit in Blender) with a leaning screen in one colour, white lines on blue.
// It has four buttons. The lamp on its roof throws a hologram into the air: a hand that waves, and as soon as you point at
// a button, what belongs to it: an envelope, a branch of code, two links of a chain, a clock that goes right.
// When it changes, the old one shrinks down into the lamp, and the new one comes up out of it and grows to its size.
// The words and places come from fronts.js.
import * as T from "../../vendor/three.js";
import { LIGHT } from "./figures.js?v=city-1";
import { SCREEN } from "./fronts.js?v=city-1";
import { ADD, COMMON, MOVES, OVER, TURN, unpackShape } from "./night.js?v=city-1";

const WIDE = '"Archivo wide", "Arial Black", sans-serif', PLAIN = "Rajdhani, sans-serif", GREEN = [0.34, 1, 0.1];
const [X0, X1, Z0, Z1] = SCREEN.box, W = X1 - X0, H = Z1 - Z0, [LX, LY, LZ] = SCREEN.lamp, [FOOT, HEAD] = SCREEN.figure, HIGH = HEAD - FOOT, MID = (FOOT + HEAD) / 2;
const ICONS = {
  mail: `M2 5h20v14H2zM2.6 5.6 12 13l9.4-7.4`,
  code: `M6.5 7v10M17.5 9.4c0 4.6-11 2.5-11 7.6M6.5 2.2a2.4 2.4 0 1 0 .01 0M6.5 17a2.4 2.4 0 1 0 .01 0M17.5 4.6a2.4 2.4 0 1 0 .01 0`,
  link: `M10.2 13.8a4.6 4.6 0 0 0 6.5 0l3.7-3.7a4.6 4.6 0 0 0-6.5-6.5l-1.8 1.8M13.8 10.2a4.6 4.6 0 0 0-6.5 0l-3.7 3.7a4.6 4.6 0 0 0 6.5 6.5l1.8-1.8`,
  home: `M12 2.2a9.8 9.8 0 1 0 .01 0M12 6.5V12l3.8 2.4`,
};
const zone = { timeZone: "America/New_York" };
const clock = () => new Date().toLocaleTimeString("en-US", { ...zone, hour: "numeric", minute: "2-digit" });
const weekday = () => new Date().toLocaleDateString("en-US", { ...zone, weekday: "long" });
// The three hands, as turns of the dial
const hands = () => { const [h, m, s] = new Date().toLocaleTimeString("en-GB", { ...zone, hour12: false }).split(":").map(Number); return [((h % 12) + m / 60) / 12, (m + s / 60) / 60, s / 60]; };

// ---------------------------------------------------------------- what is written
// Writes a line as large as it fits; cap: height of a capital letter at most. y is its foot.
function put_(g, text, x, y, wide, cap, font, align = "left") {
  g.textAlign = align; g.textBaseline = "alphabetic"; g.font = font.replace("#", "100");
  const real = Math.min(cap, (wide / g.measureText(text).width) * g.measureText("H").actualBoundingBoxAscent);
  g.font = font.replace("#", String((100 * real) / g.measureText("H").actualBoundingBoxAscent)); g.fillText(text, x, y);
}
const path = (g, points) => { g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
// The screen, as white ink on black: the glass turns black into blue. k: pixels for each metre.
export function drawScreen(g, k) {
  const ink = (v) => `rgb(${v},${v},${v})`, m = 0.05 * k, thin = Math.max(1.5, 0.006 * k), foot = (SCREEN.head + 0.045) * k;
  g.fillStyle = "#000"; g.fillRect(0, 0, W * k, H * k); g.lineJoin = "miter"; g.lineCap = "butt";
  // A faint grid, and the headline over a line that takes a step down.
  g.strokeStyle = ink(26); g.lineWidth = 0.003 * k;
  for (let i = 1; i < 25; i++) { path(g, [[i * 0.1 * k, 0], [i * 0.1 * k, H * k]]); g.stroke(); path(g, [[0, i * 0.1 * k], [W * k, i * 0.1 * k]]); g.stroke(); }
  g.fillStyle = "#fff"; g.fillRect(m, 0.047 * k, 0.05 * k, 0.062 * k);
  put_(g, "CONTACT", m + 0.08 * k, 0.109 * k, k, 0.062 * k, `400 #px ${WIDE}`);
  g.fillStyle = ink(190); put_(g, "PICK ONE", W * k - m, 0.109 * k, k, 0.055 * k, `700 #px ${PLAIN}`, "right");
  g.strokeStyle = ink(200); g.lineWidth = thin; path(g, [[m, foot - 0.012 * k], [1.1 * k, foot - 0.012 * k], [1.14 * k, foot - 0.045 * k], [1.95 * k, foot - 0.045 * k], [1.99 * k, foot - 0.012 * k], [W * k - m, foot - 0.012 * k]]); g.stroke();
  for (const c of SCREEN.list) {
    const [a, b, lo, hi] = c.at, x = (a - X0) * k, y = (Z1 - hi) * k, w = (b - a) * k, h = (hi - lo) * k, cut = 0.06 * k, size = 0.23 * k, in_ = thin / 2;
    g.strokeStyle = "#fff"; g.lineWidth = thin; path(g, [[x + in_, y + in_], [x + w - in_, y + in_], [x + w - in_, y + h - cut], [x + w - cut, y + h - in_], [x + in_, y + h - in_]]); g.closePath(); g.stroke();
    g.save(); g.translate(x + 0.085 * k, y + (h - size) / 2); g.scale(size / 24, size / 24); g.lineWidth = 1.7; g.lineJoin = g.lineCap = "round"; g.stroke(new Path2D(ICONS[c.id])); g.restore();
    const left = x + 0.4 * k, room = x + w - left - 0.07 * k;
    g.fillStyle = "#fff"; put_(g, c.title.toUpperCase(), left, y + 0.215 * k, room, 0.1 * k, `400 #px ${WIDE}`);
    g.fillStyle = "#fff"; put_(g, c.does || clock(), left, y + 0.33 * k, room, 0.062 * k, `700 #px ${PLAIN}`);
  }
}
// The line of light under each figure. The last row belongs to the hand.
const ROWS = SCREEN.list.length + 1, LINE = [2.5, SCREEN.words[1] - SCREEN.words[0]];
function drawLines(g, k) {
  g.fillStyle = "#000"; g.fillRect(0, 0, LINE[0] * k, LINE[1] * ROWS * k); g.fillStyle = "#fff";
  [...SCREEN.list.map((c) => c.line || `${clock()}  ·  ${weekday()}`), "Contact"].forEach((text, n) => put_(g, text, (LINE[0] / 2) * k, (n * LINE[1] + 0.13) * k, 2.4 * k, 0.105 * k, `700 #px ${PLAIN}`, "center"));
}

// ---------------------------------------------------------------- the figures, built from bars, balls and rings
// Built 1.6 high and made to fit later. From the middle of the hologram: x right, y away from you, z up. part: 1, 2, 3 are the hands of the clock, BODY is glass
// with only a little light in it, TUBE is something round, everything else is a bright line.
const BODY = 5, TUBE = 6;
function build(pieces) {
  const at = [], n = [], part = [], index = [];
  for (const [shape, matrix, which = 0] of pieces) {
    const p = shape.attributes.position, q = shape.attributes.normal, base = at.length / 3, v = new T.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(matrix); at.push(v.x, v.y, v.z); v.fromBufferAttribute(q, i).transformDirection(matrix); n.push(v.x, v.y, v.z); part.push(which); }
    if (shape.index) for (const i of shape.index.array) index.push(base + i); else for (let i = 0; i < p.count; i++) index.push(base + i);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(n, 3)); g.setAttribute("aPart", new T.Float32BufferAttribute(part, 1)); g.setIndex(index);
  return g;
}
const V = (x, y, z) => new T.Vector3(x, y, z), move = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z), flat = (x, y, z) => new T.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y, z);
const ball = (p, r) => [new T.SphereGeometry(r, 14, 10), move(...p)], ring = (p, r, thick, n = 40, part) => [new T.TorusGeometry(r, thick, 12, n), flat(...p), part];
function bar(a, b, r, part) {
  const p = V(...a), q = V(...b), d = q.clone().sub(p), long = d.length();
  return [new T.CylinderGeometry(r, r, long, 10, 1), new T.Matrix4().compose(p.add(q).multiplyScalar(0.5), new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)), part];
}
const line = (points, r, close) => points.flatMap((p, i) => { const q = points[i + 1] ?? (close && points[0]); return q ? [bar(p, q, r), ball(p, r)] : [ball(p, r)]; });
const slab = (w, deep, h) => [new T.BoxGeometry(w, deep, h), move(0, 0, 0), BODY];
const SHAPES = {
  mail() {
    const w = 1.12, h = 0.7, f = -0.12, corners = (y) => [[-w, y, -h], [w, y, -h], [w, y, h], [-w, y, h]];
    return build([slab(2 * w, 0.2, 2 * h), ...line(corners(f), 0.034, true), ...line(corners(0.12), 0.018, true), ...line([[-w, f, h], [0, f - 0.05, -0.12], [w, f, h]], 0.034), ...line([[-w, f, -h], [-0.32, f, 0.1]], 0.016), ...line([[w, f, -h], [0.32, f, 0.1]], 0.016)]);
  },
  code() {
    const x = 0.52, z = 0.62, arm = new T.CatmullRomCurve3([V(x, 0, z - 0.5), V(x * 0.96, 0, z - 0.72), V(x * 0.55, 0, z - 0.94), V(-x * 0.35, 0, z - 1.02), V(-x * 0.86, 0, z - 1.12), V(-x, 0, z - 1.3)]);
    return build([ring([-x, 0, z], 0.19, 0.06, 40, TUBE), ring([-x, 0, -z], 0.19, 0.06, 40, TUBE), ring([x, 0, z - 0.28], 0.19, 0.06, 40, TUBE), bar([-x, 0, z - 0.2], [-x, 0, -z + 0.2], 0.06, TUBE), [new T.TubeGeometry(arm, 30, 0.06, 12), move(0, 0, 0), TUBE]]);
  },
  home() {
    const r = 0.76, ticks = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 2 * Math.PI, s = Math.sin(a), c = Math.cos(a), q = i % 3 ? 0.62 : 0.55; return bar([s * q, -0.03, c * q], [s * 0.68, -0.03, c * 0.68], i % 3 ? 0.016 : 0.032); });
    return build([[new T.CylinderGeometry(r, r, 0.1, 48), move(0, 0.06, 0), BODY], ring([0, 0, 0], r, 0.042, 56), ring([0, 0.12, 0], r, 0.03, 56), ...ticks, bar([0, -0.07, -0.06], [0, -0.07, 0.36], 0.042, 1), bar([0, -0.11, -0.08], [0, -0.11, 0.55], 0.030, 2), bar([0, -0.15, -0.14], [0, -0.15, 0.62], 0.012, 3), ball([0, -0.1, 0], 0.06)]);
  },
  // Two links of a chain, each turned a little, one through the other
  link() {
    const along = V(1, 0, 1).normalize(), side = V(-1, 0, 1).normalize();
    return build([-1, 1].map((way) => {
      const across = side.clone().multiplyScalar(Math.cos(0.75)).add(V(0, way * Math.sin(0.75), 0)), dots = [];
      for (const [end, from] of [[1, -90], [-1, 90]]) for (let a = 0; a <= 180; a += 22.5) { const t = ((from + a) * Math.PI) / 180; dots.push(along.clone().multiplyScalar(way * 0.4 + end * 0.3 + 0.27 * Math.cos(t)).add(across.clone().multiplyScalar(0.27 * Math.sin(t)))); }
      return [new T.TubeGeometry(new T.CatmullRomCurve3(dots, true, "centripetal"), 72, 0.085, 14, true), move(0, 0, 0), TUBE];
    }));
  },
};
// The robot hand, unpacked from the file with all the figures
function handShape(bin, lod, high) {
  const g = unpackShape(bin, lod), p = g.attributes.position, n = g.attributes.normal, at = new Float32Array(p.count * 3), to = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { at.set([p.getX(i) * 1.5 * high, p.getY(i) * 1.5 * high, (p.getZ(i) * 1.5 - 0.5) * high], i * 3); to.set([n.getX(i), n.getY(i), n.getZ(i)], i * 3); }
  const out = new T.BufferGeometry();
  out.setAttribute("position", new T.BufferAttribute(at, 3)); out.setAttribute("normal", new T.BufferAttribute(to, 3)); out.setAttribute("aPart", new T.BufferAttribute(new Float32Array(p.count).fill(BODY), 1)); out.setIndex(g.index);
  return out;
}

const N = (v) => v.toFixed(3);
// Light that is added to the picture and marks it as changing (MOVES), so steady.js does not smear it.
const MARK = { ...ADD, side: T.DoubleSide, blendSrcAlpha: ADD.blendDstAlpha };
const FIGURE = {
  vertexShader: TURN + /* glsl */ `
attribute float aPart; uniform vec3 uHands; uniform float uTurn, uSway, uTime, uMove, uSlip, uSize; varying vec3 vAt, vNormal; varying float vLine;
float dice(float n) { return fract(sin(n) * 43758.5); }
void main() {
  vec3 p = position, n = normal; vLine = aPart < 4. ? 1. : aPart > 5.5 ? .22 : 0.;
  float a = 6.28318 * (aPart < .5 ? 0. : aPart < 1.5 ? uHands.x : aPart < 2.5 ? uHands.y : aPart < 3.5 ? uHands.z : 0.), c = cos(a), s = sin(a); p.xz = vec2(c * p.x + s * p.z, c * p.z - s * p.x); n.xz = vec2(c * n.x + s * n.z, c * n.z - s * n.x);
  c = cos(uSway); s = sin(uSway); p.z += ${N(HIGH / 2)}; p.xz = vec2(c * p.x + s * p.z, c * p.z - s * p.x); p.z -= ${N(HIGH / 2)}; n.xz = vec2(c * n.x + s * n.z, c * n.z - s * n.x);
  p = turned(p, uTurn); vNormal = turned(n, uTurn); p.z += .02 * sin(uTime * 1.6) * uMove;
  // Only while somebody points at it: it shakes a little, and every second or so some strips jump sideways.
  float shot = floor(uTime * 22.), strip = floor(p.z * 14.), fit = step(.86, dice(floor(uTime * 5.) * 7.13));
  p.x += uSlip * ((dice(shot) - .5) * .010 + step(.93 - .45 * fit, dice(strip * 12.98 + shot * 78.2)) * (dice(strip * 3.7 + shot) - .5) * (.08 + .10 * fit));
  // It shrinks into the lamp and grows out of it, and keeps its shape on the way.
  vec3 lamp = vec3(0., 0., ${N(LZ - MID)}); vAt = vec3(${N(LX)}, ${N(LY)}, ${N(MID)}) + lamp + (p - lamp) * uSize;
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.);
}`,
  fragmentShader: COMMON + LIGHT + /* glsl */ `
varying vec3 vAt, vNormal; varying float vLine; uniform float uSize, uSlip;
void main() {
  if (uSize < .01) discard;
  float shot = floor(uTime * 18.);
  vec4 c = made_of_light(vAt, normalize(vNormal), uTint * mix(.05, .75, vLine)); c.rgb += vLine * (.10 + .24 * abs(normalize(vNormal).y)) * vec3(1., 1., .8);
  // The shimmer: a slanting shine that runs through it and a flicker of the whole. Grains flash up while you point at it.
  float shine = fract(vAt.z * .8 + vAt.x * .45 - uTime * .42) - .5, grain = step(.985, hash(floor(vAt.xz * 70.) + shot));
  c.rgb *= 1. + uMove * (.8 * exp(-shine * shine * 130.) + .18 * (hash(vec2(shot, 3.)) - .5) + .10 * sin(uTime * 37.));
  c.rgb += (uTint + .25) * .7 * grain * uSlip * (.3 + vLine); c.a += step(uSize, .999) * ${MOVES}.; gl_FragColor = c;
}`,
};
// ---------------------------------------------------------------- the glass of the screen
const GLASS = {
  vertexShader: /* glsl */ `varying vec2 vIn; varying vec3 vAt; void main() { vIn = uv * vec2(${N(W)}, ${N(H)}); vAt = vec3(${N(X0)} + vIn.x, ${N(SCREEN.y - 0.012)} + uv.y * ${N(SCREEN.lean)}, ${N(Z0)} + vIn.y); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.); }`,
  fragmentShader: COMMON + /* glsl */ `
varying vec2 vIn; varying vec3 vAt; uniform sampler2D tInk; uniform vec4 uRow; uniform float uWarm, uSlip;
const vec2 FULL = vec2(${N(W)}, ${N(H)});
void main() {
  vec2 at = vIn; float shot = floor(uTime * 16.), px = fwidth(vIn.x), slip = uSlip * .35 * step(.985, hash(vec2(floor(uTime * 7.), 5.)));
  // Now and then, while you point at something, strips slip sideways for a moment.
  if (slip > 0.) at.x += step(1. - slip * .8, hash(vec2(floor(at.y * 18.), shot))) * (hash(vec2(shot, floor(at.y * 18.))) - .5) * .3 * slip;
  float ink = texture2D(tInk, at / FULL).g, halo = texture2D(tInk, at / FULL, 3.).g;
  // The button you point at turns round: blue lines on white. It fills from the left.
  vec2 size = uRow.yw - uRow.xz, r = at - uRow.xz, e = min(r, size - r); float in_ = step(0., min(e.x, e.y)) * step(.06, size.x - r.x + r.y), full = in_ * step(r.x, uWarm * size.x * 1.02);
  float rim = step(min(min(e.x, e.y), (size.x - r.x + r.y - .06) * .7), .012); ink = mix(ink, mix(1. - ink, 1., rim), full); float deep = full * (1. - ink);
  // One colour only. Fine rows of light, a bright band that wanders down, a flicker, and glass that has been touched a lot.
  float row = 1. - smoothstep(.010, .004, px) * .16 * (.5 + .5 * sin(vIn.y * 520.)), band = fract(vIn.y / FULL.y + uTime * .13 * uMove); band = exp(-band * band * 90.) * uMove;
  vec3 col = mix(mix(vec3(.004, .020, .23), vec3(.0, .003, .05), deep), vec3(.62, .72, .92) * mix(1., .62, full), ink) * (row + .12 * band) + vec3(.004, .014, .06) * halo * (1. - ink) * (1. - full); col *= 1. + uMove * .05 * (hash(vec2(shot, 1.)) - .5);
  float smear = noise(vIn * vec2(2.9, 6.)) * noise(vIn * 16.); vec2 edge = min(vIn, FULL - vIn);
  col = col * mix(.45, 1., smoothstep(0., .06, min(edge.x, edge.y))) + vec3(.010, .013, .020) * (.3 + 1.4 * smear);
  float far = vAt.y - cameraPosition.y; gl_FragColor = vec4(air(col, far), far + ${MOVES}.);
}`,
};
const WORDS = {
  vertexShader: /* glsl */ `varying vec2 vUv; uniform float uSize; void main() { vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(${N(LX)} + position.x * ${N(LINE[0])} * uSize, ${N(LY - 0.1)}, mix(${N(LZ)}, ${N((SCREEN.words[0] + SCREEN.words[1]) / 2)} + position.y * ${N(LINE[1])}, uSize), 1.); }`,
  fragmentShader: COMMON + /* glsl */ `
varying vec2 vUv; uniform sampler2D tInk; uniform vec3 uTint; uniform float uLine, uSize, uSlip;
void main() {
  float shot = floor(uTime * 20.), strip = floor(vUv.y * 7.), fit = step(.86, fract(sin(floor(uTime * 5.) * 7.13) * 43758.5)); vec2 at = vUv; at.x += uSlip * step(.9 - .3 * fit, hash(vec2(strip, shot + 9.))) * (hash(vec2(strip, shot)) - .5) * .02; at.y = (at.y + ${ROWS - 1}. - uLine) / ${ROWS}.;
  float ink = pow(texture2D(tInk, at).g, 2.2), glow = pow(texture2D(tInk, at, 3.2).g, 1.8); gl_FragColor = vec4(((uTint * .55 + .45) * ink * 1.25 + uTint * glow * .3) * uSize * uSize * (1. + uMove * .15 * (hash(vec2(shot, 3.)) - .5)), step(.004, glow) * ${2 * MOVES}.);
}`,
};
// Darkness in the shape of the words, right behind them, or they drown in lit windows
const SHADE = {
  vertexShader: WORDS.vertexShader,
  fragmentShader: COMMON + /* glsl */ `
varying vec2 vUv; uniform sampler2D tInk; uniform float uLine, uSize;
void main() { vec2 at = vec2(vUv.x, (vUv.y + ${ROWS - 1}. - uLine) / ${ROWS}.); float near = max(texture2D(tInk, at, 3.6).g, texture2D(tInk, at, 5.).g); gl_FragColor = vec4(0., 0., 0., .86 * smoothstep(.0, .22, near) * uSize); }`,
};
// The light that carries the figure: a slim cone from the lamp up into it, and a small glow where it leaves the glass. It
// belongs to the figure: it grows and shrinks with it, and nothing of it goes past it.
const CONE = [LX - 0.5, LX + 0.5, LZ - 0.14, HEAD];
const RAY = {
  vertexShader: /* glsl */ `varying vec2 vOff; void main() { vec3 at = vec3(mix(${N(CONE[0])}, ${N(CONE[1])}, uv.x), ${N(LY - 0.02)}, mix(${N(CONE[2])}, ${N(CONE[3])}, uv.y)); vOff = at.xz - vec2(${N(LX)}, ${N(LZ)}); gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.); }`,
  fragmentShader: COMMON + /* glsl */ `
varying vec2 vOff; uniform vec3 uTint; uniform float uSize;
void main() {
  float up = vOff.y / (${N(HEAD - LZ)} * max(uSize, .02)), wide = .035 + .20 * max(vOff.y, 0.), aside = abs(vOff.x) / wide, r2 = dot(vOff, vOff);
  float cone = smoothstep(-.01, .02, vOff.y) * smoothstep(1., .15, aside) * smoothstep(.62, .0, up) * (.75 + .25 * cos(aside * 14.));
  float glow = 1.1 * exp(-r2 * 420.) + .16 * exp(-r2 * 46.), flick = 1. + uMove * .12 * (hash(vec2(floor(uTime * 22.), 8.)) - .5);
  gl_FragColor = vec4((uTint * (.34 * cone + glow) + .25 * glow * glow) * flick, 0.);
}`,
};

// hand: the robot hand in the file with the figures.
export function terminal({ put, main, shared, blur, small, hand }) {
  const k = small ? 420 : 660, layer = (w, h) => { const c = Object.assign(document.createElement("canvas"), { width: Math.round(w * k), height: Math.round(h * k) }); return { g: c.getContext("2d"), t: Object.assign(new T.CanvasTexture(c), { anisotropy: 8 }) }; };
  const screen = layer(W, H), lines = layer(LINE[0], LINE[1] * ROWS), plane = new T.PlaneGeometry(1, 1);
  // uSlip: 1 while somebody points at the machine or at one of its buttons. Only then strips jump.
  const slip = { value: 0 }, glass = { uSlip: slip, tInk: { value: screen.t }, uRow: { value: new T.Vector4(0, 0.001, 0, 0.001) }, uWarm: { value: 0 } };
  put(main, new T.Mesh(plane, new T.ShaderMaterial({ ...GLASS, uniforms: { ...shared, ...glass } })), 4, "paper");
  // uSize: how large the figure is right now, from nothing to one.
  const light = { uSlip: slip, uLive: { value: 1 }, uTint: { value: new T.Vector3(...GREEN) }, uSize: { value: 1 }, uLine: { value: ROWS - 1 }, tInk: { value: lines.t } };
  put(main, new T.Mesh(plane, new T.ShaderMaterial({ ...RAY, ...MARK, uniforms: { ...shared, ...light } })), 8, "sign");
  put(main, new T.Mesh(plane, new T.ShaderMaterial({ ...SHADE, ...OVER, side: T.DoubleSide, uniforms: { ...shared, ...light } })), 10, "sign");
  put(main, new T.Mesh(plane, new T.ShaderMaterial({ ...WORDS, ...MARK, uniforms: { ...shared, ...light } })), 11, "sign");
  // One figure for each button, and the hand for when nobody points at anything.
  const dial = { value: new T.Vector3() };
  function figure(shape, foot = FOOT - 0.6) {
    const own = { uLines: { value: new T.Vector4(0.032, foot, HIGH * 1.5, 1.2) }, uHands: dial, uTurn: { value: 0 }, uSway: { value: 0 } };
    const mesh = put(main, new T.Mesh(shape, new T.ShaderMaterial({ ...FIGURE, side: T.DoubleSide, uniforms: { ...shared, tBlur: { value: blur }, ...light, ...own } })), 9, "sign");
    mesh.visible = false;
    return { own, mesh };
  }
  const figures = SCREEN.list.map((c) => figure(SHAPES[c.id]().scale(HIGH / 1.6, HIGH / 1.6, HIGH / 1.6)));
  figures.push(figure(handShape(hand.bin, hand.lod, HIGH), FOOT - 0.1));
  const items = SCREEN.list.map((c, n) => ({ place: "hello", index: n, at: c.at, y: c.y, title: c.title, line: c.line || clock(), url: c.url, id: c.id, label: c.hint, quiet: true }));
  const rest = ROWS - 1, finger = matchMedia("(hover: none)").matches;
  let minute = "", now = rest, idle = 0, time = 0, gone = 0;
  function tell() { drawScreen(screen.g, k); drawLines(lines.g, k); screen.t.needsUpdate = lines.t.needsUpdate = true; minute = clock(); items[3].line = minute; }
  return {
    items,
    draw: tell,
    frame({ dt, still, here, wake, hot }) {
      time += dt;
      if (minute && clock() !== minute) tell();
      // A finger cannot point, so on a phone the machine shows its buttons one after the other by itself.
      idle = hot || !here ? 0 : idle + dt;
      const want = hot ? hot.index : here && finger && !still && idle > 2 ? [0, 1, 2, 3, rest][Math.floor((idle - 2) / 2.8) % 5] : rest;
      slip.value = still ? 0 : Math.min(1, Math.max(0, slip.value + (wake || hot ? dt : -dt) / 0.15));
      // The old one goes down, and only then the new one comes up. Whoever comes back to the same button on the way sees it grow again.
      if (still) { now = want; gone = 0; }
      else if (want !== now) { gone = Math.min(1, gone + dt / 0.22); if (gone === 1) now = want; }
      else gone = Math.max(0, gone - dt / 0.36);
      light.uSize.value = 1 - gone * gone;
      light.uLine.value = now;
      if (want < rest) { const [a, b, c, d] = SCREEN.list[want].at, row = glass.uRow.value; if (row.x !== a - X0 || row.z !== c - Z0) { row.set(a - X0, b - X0, c - Z0, d - Z0); glass.uWarm.value = 0; } }
      glass.uWarm.value = still ? Number(want < rest) : Math.min(1, Math.max(0, glass.uWarm.value + (want < rest ? dt / 0.13 : -dt / 0.1)));
      figures.forEach(({ own, mesh }, n) => { mesh.visible = n === now; own.uTurn.value = still ? 0.18 : (n === rest ? 0.12 : 0.34) * Math.sin(time * 0.9); });
      figures[rest].own.uSway.value = still ? 0 : 0.26 * Math.sin(time * 3.6) * (0.35 + 0.65 * Math.max(0, Math.sin(time * 0.7)));
      dial.value.set(...hands());
    },
  };
}
