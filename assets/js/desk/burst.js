// What happens when you point at a sign. The hologram overloads: it breaks into pixels, wires of light
// grow out of its edges like the lines on a circuit board, small blocks flicker around it and its message boots up in
// glitching letters. The big flash comes only twice, a third of a second apart, so it stays easy on the eyes. The sign
// keeps its place and its size, and so does the camera. Nothing in the city glitches unless somebody points at it. What
// tells the five signs that can be clicked from the rest at other times is their flicker (uLive in live.js).
import * as T from "../../vendor/three.js";
import { MOVES, SPARK } from "./night.js?v=city-1";

// The five signs that lead somewhere: what each says when you point at it, and how high the words stand if not right
// under the sign. All other signs are scenery.
const SAYS = {
  ribbonA: ["WHO IS THIS?", 3.6], skills: ["WHAT I USE"], projects: ["WHAT I BUILT"], resume: ["READ IT ALL"], hello: ["TALK TO ME"],
};
const CYAN = [0.02, 0.85, 1.0], PINK = [1.0, 0.03, 0.38], ACID = [0.95, 0.88, 0.02], WHITE = [0.8, 0.95, 1.0];
const beat = 1 / 15; // one step of the glitch
export const FLASHES = [0, 5]; // the steps in which the whole sign lights up

const WIRES = {
  vertexShader: /* glsl */ `
attribute vec4 aSpot; attribute vec4 aLook; uniform float uTime; varying vec3 vInk; varying vec4 vLine; varying float vFar;
void main() {
  // aSpot: place on the sign's plane, how far along its wire (0 to 1), and across it (-1 to 1; 9 for a block, then z is its number).
  vInk = aLook.rgb; vLine = vec4(aSpot.zw, aLook.w, uTime); vFar = position.y - cameraPosition.y + ${MOVES}.;
  gl_Position = projectionMatrix * viewMatrix * vec4(position.x + aSpot.x, position.y, position.z + aSpot.y, 1.);
}`,
  fragmentShader: /* glsl */ `
varying vec3 vInk; varying vec4 vLine; varying float vFar; uniform float uGrow, uAge, uCalm;
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
void main() {
  vec3 c;
  if (vLine.y > 5.) {
    // A block: there or not, a few times a second, each to its own clock.
    float own = vLine.x, clock = floor(uAge * 3. * uCalm + hash(own) * 7.), on = step(.42, hash(own * 3.7 + clock * 1.3)) * step(hash(own + 5.) * .8, uGrow);
    if (on < .5) discard;
    c = vInk * (.35 + .75 * hash(own + clock));
  } else {
    // A wire: it grows from the sign outwards, then small charges run along it.
    float along = vLine.x, late = vLine.z, tip = uGrow * 1.7 - late * .7;
    if (along > tip) discard;
    float core = exp(-vLine.y * vLine.y * 5.), run = fract(along * .8 - uAge * .9 * uCalm + late * 5.), charge = exp(-run * 9.) + 3. * exp(-pow((tip - along) * 14., 2.)) * step(tip, 1.05);
    c = vInk * core * (.55 + 2.2 * charge) + vec3(.7) * core * core * charge * .8;
  }
  gl_FragColor = vec4(c * 1.5 * smoothstep(0., .1, uGrow), vFar);
}`,
};
const NAME = {
  vertexShader: /* glsl */ `varying vec2 vUvs; uniform vec3 uAt; uniform vec2 uSize;
void main() { vUvs = uv; gl_Position = projectionMatrix * viewMatrix * vec4(uAt.x + position.x * uSize.x, uAt.y, uAt.z + position.y * uSize.y, 1.); }`,
  fragmentShader: /* glsl */ `
varying vec2 vUvs; uniform sampler2D tName; uniform vec3 uAt; uniform vec2 uSize; uniform float uStep, uBoot, uCalm;
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
void main() {
  // It boots up: first big pixels, then finer ones, then sharp. Afterwards single strips still slip now and then.
  float cells = uBoot < 1. ? mix(9., 60., uBoot * uBoot) : 0.; vec2 at = vUvs;
  if (cells > 0.) { vec2 grid = vec2(cells * uSize.x / uSize.y, cells); at = (floor(at * grid) + .5) / grid; }
  float strip = floor(vUvs.y * 11.), wild = hash(strip * 3.1 + uStep * 1.7), rough = uBoot < 1. ? .6 : step(.86, hash(floor(uStep / 5.) * 2.3)) * .8;
  at.x += step(1. - rough * .6, wild) * (hash(strip + uStep) - .5) * .12 * uCalm;
  float part = (.004 + .012 * rough * uCalm) * uSize.y / uSize.x * 4.;
  float r = texture2D(tName, at + vec2(part, 0.)).r, g = texture2D(tName, at).r, b = texture2D(tName, at - vec2(part, 0.)).r;
  float plate = texture2D(tName, vUvs).g, edge = texture2D(tName, vUvs).b;
  if (max(max(r, b), max(g, max(plate, edge))) < .3) discard;
  vec3 ink = vec3(1., .04, .34) * r + vec3(.03, .72, .95) * b; ink = mix(ink, vec3(1.05, 1.02, .9), g);
  float lines = .82 + .18 * step(.5, fract(vUvs.y * 26.));
  vec3 c = max(vec3(.006, .010, .022), ink * lines) + vec3(.95, .86, .02) * edge;
  gl_FragColor = vec4(c * 1.05, uAt.y - cameraPosition.y + ${MOVES}.);
}`,
};

// The message on a dark plate with one cut corner. Red: letters, green: plate, blue: the thin marks around it.
function letters(text) {
  const HIGH = 200, canvas = document.createElement("canvas"), g = canvas.getContext("2d"), font = '700 124px Chakra, "Archivo plain", sans-serif';
  g.font = font;
  const wide = Math.ceil(g.measureText(text).width) + 120;
  canvas.width = wide; canvas.height = HIGH;
  g.fillStyle = "#000"; g.fillRect(0, 0, wide, HIGH);
  g.globalCompositeOperation = "lighter";
  g.fillStyle = "#0f0"; g.beginPath(); [[14, 26], [wide - 14, 26], [wide - 14, 132], [wide - 56, 174], [14, 174]].forEach((p) => g.lineTo(...p)); g.fill();
  g.fillStyle = "#00f"; g.fillRect(14, 178, wide * 0.34, 7); g.fillRect(wide - 90, 12, 76, 6); g.fillRect(2, 26, 6, 60);
  for (let i = 0; i < 9; i++) g.fillRect(wide - 200 + i * 13, 178, [3, 7, 3, 5, 3, 3, 8, 3, 5][i], 14);
  g.font = font; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#f00"; g.fillText(text, wide / 2, HIGH / 2 + 8);
  const texture = new T.CanvasTexture(canvas);
  texture.anisotropy = 8;
  return { texture, shape: wide / HIGH };
}

export function bursts({ put, main, signs }) {
  const two = [0, 1].map(() => {
    const uniforms = { uGrow: { value: 0 }, uAge: { value: 0 }, uCalm: { value: 1 }, uTime: { value: 0 } };
    const wires = put(main, new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({ ...WIRES, ...SPARK, uniforms, side: T.DoubleSide })), 10.8, "sign");
    const words = { tName: { value: null }, uAt: { value: new T.Vector3() }, uSize: { value: new T.Vector2(1, 1) }, uStep: { value: 0 }, uBoot: { value: 0 }, uCalm: uniforms.uCalm };
    const name = put(main, new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ ...NAME, uniforms: words, side: T.DoubleSide, transparent: true, blending: 0, depthTest: false, depthWrite: false })), 13, "sign");
    wires.visible = name.visible = false;
    return { wires, name, uniforms, words, sign: null, age: 0, gone: -1 };
  });
  const boards = new Map(), titles = new Map();

  // The wires and blocks round one sign, laid out once.
  function board(sign) {
    if (boards.has(sign)) return boards.get(sign);
    const { half: [w, h], mid } = sign, big = Math.min(w, h) * 0.5 + mid[1] * 0.022, thin = Math.max(big * 0.022, mid[1] * 0.0011), place = [], spot = [], look = [];
    let seed = sign.art.length * 17 + 5;
    const random = () => (seed = (seed * 48271 + 11) % 2147483647) / 2147483647;
    const deep = (x) => sign.deep(mid[0] + Math.max(-w, Math.min(w, x))) - 0.35;
    const corner = (x, y, along, across, colour, late) => { place.push(mid[0], deep(x), mid[2]); spot.push(x, y, along, across); look.push(...colour, late); };
    const quad = (a, b, c, d) => { for (const q of [a, b, c, a, c, d]) corner(...q); };
    // One wire: straight out, a bend of 45 degrees, straight on, with a ring at its end.
    const n = 34;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.15 + random() * 0.7) / n) * 4, side = Math.floor(a), f = (a - side) * 2 - 1, out = [[0, -1], [1, 0], [0, 1], [-1, 0]][side], across = [out[1], -out[0]];
      const from = [[f * w * 0.96, -h], [w, f * h * 0.96], [-f * w * 0.96, h], [-w, -f * h * 0.96]][side], bend = (random() < 0.5 ? -1 : 1), late = random(), colour = [CYAN, CYAN, PINK, CYAN, ACID][i % 5];
      const a1 = big * (0.10 + random() * 0.3), a2 = big * (0.10 + random() * 0.34), a3 = big * (0.12 + random() * 0.5), at = [[0, 0], [a1, 0], [a1 + a2, a2 * bend], [a1 + a2 + a3, a2 * bend]].map(([o, s]) => [from[0] + out[0] * o + across[0] * s, from[1] + out[1] * o + across[1] * s]);
      const long = at.slice(1).map((p, k) => Math.hypot(p[0] - at[k][0], p[1] - at[k][1])), sum = long.reduce((x, y) => x + y, 0);
      let run = 0;
      for (let k = 0; k < 3; k++) {
        const [p, q] = [at[k], at[k + 1]], d = [(q[0] - p[0]) / long[k], (q[1] - p[1]) / long[k]], s = [-d[1] * thin * 1.7, d[0] * thin * 1.7], u = run / sum, v = (run += long[k]) / sum;
        quad([p[0] - s[0], p[1] - s[1], u, -1, colour, late], [q[0] - s[0], q[1] - s[1], v, -1, colour, late], [q[0] + s[0], q[1] + s[1], v, 1, colour, late], [p[0] + s[0], p[1] + s[1], u, 1, colour, late]);
      }
      const [x, y] = at[3], r = thin * 3.2;
      for (let k = 0; k < 8; k++) { const [c, e] = [k, k + 1].map((v) => (v / 8) * 6.2832), ring = (t, s) => [x + out[0] * r + Math.cos(t) * r * s, y + out[1] * r + Math.sin(t) * r * s]; quad([...ring(c, 0.6), 1, -1, colour, late], [...ring(e, 0.6), 1, -1, colour, late], [...ring(e, 1.25), 1, 1, colour, late], [...ring(c, 1.25), 1, 1, colour, late]); }
    }
    // Pixels: whole squares of one grid, most of them close to the edge.
    const cell = thin * 5.2;
    for (let i = 0; i < 130; i++) {
      const a = random() * 4, side = Math.floor(a), f = (a - side) * 2 - 1, far = big * random() ** 2.2 + cell * 0.2, base = [[f * w, -h - far], [w + far, f * h], [-f * w, h + far], [-w - far, -f * h]][side];
      const wide = cell * (random() < 0.3 ? 2 + Math.floor(random() * 3) : 1) - thin * 0.7, high = cell - thin * 0.7, colour = [CYAN, PINK, WHITE, CYAN, ACID][Math.floor(random() * 5)], id = i + 1;
      // Always outside the sign, never on its letters.
      const grid = (v, up) => (up ? Math.ceil : Math.floor)(v / cell) * cell, x = grid(side === 3 ? base[0] - wide : base[0], side === 1), y = grid(side === 0 ? base[1] - high : base[1], side === 2);
      quad([x, y, id, 9, colour, 0], [x + wide, y, id, 9, colour, 0], [x + wide, y + high, id, 9, colour, 0], [x, y + high, id, 9, colour, 0]);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(place, 3));
    geometry.setAttribute("aSpot", new T.Float32BufferAttribute(spot, 4));
    geometry.setAttribute("aLook", new T.Float32BufferAttribute(look, 4));
    boards.set(sign, geometry);
    return geometry;
  }
  // from: where the camera is going, if it is not at the window, how wide it sees and the lowest slope for words: { y, z, wide, low }.
  function show(slot, sign, from) {
    const { half: [w, h], mid } = sign, far = sign.deep(mid[0]) - (from?.y ?? 0);
    Object.assign(slot, { sign, age: 0, gone: -1 });
    slot.wires.geometry = board(sign);
    if (!titles.has(sign)) titles.set(sign, letters(SAYS[sign.art][0]));
    const { texture, shape } = titles.get(sign), high = Math.min(Math.max(far * 0.062, Math.min(w, h) * 0.36), from ? (from.wide * far) / shape : 99);
    slot.words.tName.value = texture;
    slot.words.uSize.value.set(high * shape, high);
    // Under the sign (the tower's on the steps, clear of the entrance), but never outside the picture or down in the crowd.
    const under = mid[2] - h - high * 0.5;
    slot.words.uAt.value.set(mid[0], sign.deep(mid[0]) - 0.8, from ? Math.max(under, from.z + from.low * far + high * 0.75) : SAYS[sign.art][1] ?? Math.max(under, 15 - far * 0.22));
  }
  // How far a sign has fallen apart: 0 whole, up to 1; 2 and more: lit up as well.
  for (const sign of signs) sign.broken = { value: 0 };
  let now = null;
  return {
    says: (art) => SAYS[art],
    ready: () => document.fonts && Promise.all(["700 90px Chakra", '90px "Archivo plain"'].map((f) => document.fonts.load(f))),
    // Which sign is being pointed at (its picture's name), or nothing.
    point(art, from) {
      const sign = signs.find((s) => s.art === art) ?? null;
      if (sign === now) return;
      now = sign;
      for (const s of two) if (s.sign && s.gone < 0) s.gone = 0;
      if (sign) show(two.find((s) => !s.sign) ?? two.reduce((a, b) => (a.gone > b.gone ? a : b)), sign, from);
    },
    frame(dt, still) {
      for (const sign of signs) sign.broken.value = 0;
      for (const s of two) {
        s.wires.visible = s.name.visible = !!s.sign;
        if (!s.sign) continue;
        s.age += dt;
        if (s.gone >= 0) s.gone += dt;
        const n = still ? 99 : Math.floor(s.age / beat), out = s.gone < 0 ? 0 : still ? 1 : s.gone / 0.28;
        if (out >= 1) { s.sign = null; s.wires.visible = s.name.visible = false; continue; }
        const came = still ? 1 : Math.min(1, s.age / 0.55), grow = (1 - (1 - came) ** 3) * (1 - out);
        s.uniforms.uGrow.value = grow;
        s.uniforms.uAge.value = s.age;
        s.uniforms.uCalm.value = still ? 0 : 1;
        s.words.uStep.value = still ? 0 : n;
        s.words.uBoot.value = out > 0 ? Math.max(0, 0.7 - out) : still ? 1 : Math.min(1, s.age / 0.42);
        // The sign itself: a moment in big pixels, two flashes.
        const broken = still ? 0 : out > 0 ? out * 0.7 : Math.max(0, 1 - s.age / 0.5);
        s.sign.broken.value = !still && out === 0 && FLASHES.includes(n) ? 2 + broken : broken;
      }
    },
  };
}
