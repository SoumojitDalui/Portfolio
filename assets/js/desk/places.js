// What you find when the camera has flown to a building. Skills and projects light up their floors, the
// street machine shows its holograms (terminal.js), the résumé hangs on its wall as paper and moves in the wind, and above the tower
// the profile is thrown onto the night sky. All words and places come from fronts.js.
import * as T from "../../vendor/three.js";
import { ADD, COMMON, GL, HEAVEN, MOVES, OVER } from "./night.js?v=city-1";
import { FRONTS, POSTER, PROFILE } from "./fronts.js?v=city-1";
import { STOPS } from "./flight.js?v=city-1";
import { terminal } from "./terminal.js?v=city-1";

const NARROW = '"Archivo narrow", Rajdhani, sans-serif', WIDE = '"Archivo wide", "Arial Black", sans-serif', PLAIN = "Rajdhani, sans-serif";
const load = () => Promise.all([`90px "Archivo wide"`, `90px "Archivo narrow"`, "700 90px Rajdhani", "500 90px Rajdhani"].map((f) => document.fonts.load(f))).catch(() => {});
const paper = (w, h) => { const c = Object.assign(document.createElement("canvas"), { width: Math.round(w), height: Math.round(h) }), g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); return [c, g]; };
const texture = (c) => Object.assign(new T.CanvasTexture(c), { anisotropy: 8 });
const rgb = (hex) => new T.Color(hex).toArray();
// Writes one or two lines as large as they fit. Returns the height that was used. `cap`: height of a capital letter,
// `two`: the same if there are two lines.
function write(g, text, x, y, wide, cap, font, colour, lines = 1, two = cap) {
  g.font = font.replace("#", "100"); g.fillStyle = colour; g.textAlign = "left"; g.textBaseline = "alphabetic";
  const tall = g.measureText("H").actualBoundingBoxAscent, words = text.split(" "), size = (rows) => Math.min(rows.length > 1 ? two : cap, (wide / Math.max(...rows.map((r) => g.measureText(r).width))) * tall);
  let best = [text];
  if (lines > 1) for (let i = 1; i < words.length; i++) { const rows = [words.slice(0, i), words.slice(i)].map((r) => r.join(" ").replace(/^· | ·$/g, "")); if (size(rows) > size(best) * (two < cap ? 1.05 : 1.25)) best = rows; }
  const real = size(best);
  g.font = font.replace("#", String((100 * real) / tall));
  best.forEach((row, i) => g.fillText(row, x, y + real + i * real * 1.5));
  return real + (best.length - 1) * real * 1.5;
}

// Only how far away something is, marked as moving, for steady.js.
const MARK = { ...ADD, blendSrc: GL.ZERO, blendSrcAlpha: GL.ONE, blendDstAlpha: GL.ZERO };

// ---------------------------------------------------------------- floors
// aSeat: when it lights up (0 to 1), its own number for chance, its place in the list (-1: the name of a floor).
// aSpan: metres from its lower left corner, and how large it is.
const ROOMS = {
  vertexShader: /* glsl */ `
attribute vec2 aUv; attribute vec4 aSpan; attribute vec3 aTone, aSeat; varying vec2 vUvs; varying vec4 vSpan; varying vec3 vTone, vSeat, vAt;
void main() { vUvs = aUv; vSeat = aSeat; vSpan = aSpan; vTone = aTone; vAt = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
  fragmentShader: COMMON + /* glsl */ `
varying vec2 vUvs; varying vec4 vSpan; varying vec3 vTone, vSeat, vAt;
uniform sampler2D tInk; uniform vec2 uGlass; uniform float uBoot, uWake, uHot, uWarm;
void main() {
  // They fade in one after the other.
  float on = smoothstep(0., 1., (uBoot * 1.3 - vSeat.x) / .3); vec2 at = vUvs;
  float lit = max(uWake, on), hot = abs(vSeat.z - uHot) < .5 ? uWarm : 0.;
  vec3 ink = pow(texture2D(tInk, at).rgb, vec3(2.2)) * (1. + .06 * sin(uTime * 2.1 + vSeat.y * 40.) * uMove);
  vec3 col = ink * lit * (1.15 + .9 * hot); float plate = 0.;
  if (vSeat.z >= -.5) {
    // The window turns into dark glass from the top, so the words can be read and the people at their desks are still
    // there. The one you point at fills with its own light.
    float up = vSpan.y / vSpan.w, sweep = up - fract(uTime * .45) * 1.6 + .3;
    plate = mix(.08, mix(uGlass.x, uGlass.y, smoothstep(0., .5, up)), on);
    // Right behind the letters it is almost black: a blurred copy of the words says where.
    vec3 near = texture2D(tInk, at, 2.6).rgb; plate = mix(plate, .98, on * smoothstep(.02, .22, max(near.r, max(near.g, near.b))));
    col += vTone * (.012 * on + hot * (.035 + .05 * up + .05 * exp(-sweep * sweep * 40.) * uMove));
  }
  gl_FragColor = vec4(air(col, vAt.y - cameraPosition.y), plate);
}`,
};
const ROOMS_MARK = /* glsl */ `varying vec3 vAt; void main() { gl_FragColor = vec4(0., 0., 0., vAt.y - cameraPosition.y + ${MOVES}.); }`;

function front({ put, main, shared, small }, name, info) {
  const [x0, x1, z0, z1] = info.box, wide = x1 - x0, high = z1 - z0, big = info.size, k = small ? 36 : 60, m = k * big, // k: pixels for a metre, m: for a metre of the words
    [canvas, g] = paper(wide * k, high * k), ink = texture(canvas);
  const place = [], uv = [], seat = [], tone = [], span = [], index = [], items = [];
  const quad = ([a, b, c, d], order, number, colour, y = info.y - 0.02) => {
    const n = place.length / 3, seed = (n * 0.618034) % 1;
    for (const [x, z] of [[a, c], [b, c], [b, d], [a, d]]) { place.push(x, y, z); uv.push((x - x0) / wide, (z - z0) / high); seat.push(order, seed, number); span.push(x - a, z - c, b - a, d - c); tone.push(...colour); }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const count = info.floors.reduce((a, f) => a + f.rooms.length + 1, 0);
  let n = 0;
  for (const floor of info.floors) {
    const colour = rgb(floor.tone), roof = Math.max(...floor.rooms.map((r) => r.at[3]));
    quad([floor.at[0], floor.at[1], roof, floor.at[3]], n++ / count, -1, colour, info.y - info.lead);
    for (const room of floor.rooms) {
      quad(room.at, n++ / count, items.length, colour);
      items.push({ place: name, index: items.length, at: room.at, y: info.y, title: room.title, floor: floor.title, line: room.line ?? "", url: room.url, label: room.url ? `Open ${room.title} ↗` : room.title, quiet: !room.url });
    }
  }
  const draw = () => {
    for (const floor of info.floors) {
      const roof = Math.max(...floor.rooms.map((r) => r.at[3])), px = ([x, z]) => [(x - x0) * k, (z1 - z) * k];
      const [hx, hy] = px([floor.at[0] + 0.12, floor.at[3] - 0.2]);
      write(g, floor.title.toUpperCase(), hx, hy, (wide - 0.4) * k, (floor.at[3] - roof - 0.42) * k, `400 #px ${WIDE}`, floor.tone);
      for (const room of floor.rooms) {
        const [a, b, , d] = room.at, [x, y] = px([a + 0.2 * big, d]), w = (b - a - 0.4 * big) * k;
        if (!room.line) { write(g, room.title, x, y + 0.2 * m, w, 0.52 * m, `700 #px ${PLAIN}`, "#fffaf0", 2, 0.34 * m); continue; }
        const used = write(g, room.title, x, y + 0.22 * m, w, 0.52 * m, `700 #px ${PLAIN}`, "#ffffff", 2);
        write(g, room.line, x, y + used + 0.5 * m, w, 0.31 * m, `700 #px ${PLAIN}`, floor.tone, 2);
      }
    }
    ink.needsUpdate = true;
  };
  const geometry = new T.BufferGeometry();
  for (const [key, list, size] of [["position", place, 3], ["aUv", uv, 2], ["aSeat", seat, 3], ["aSpan", span, 4], ["aTone", tone, 3]]) geometry.setAttribute(key, new T.Float32BufferAttribute(list, size));
  geometry.setIndex(index);
  const own = { tInk: { value: ink }, uGlass: { value: new T.Vector2(...info.glass) }, uBoot: { value: 0 }, uWake: { value: 0.16 }, uHot: { value: -9 }, uWarm: { value: 0 } };
  put(main, new T.Mesh(geometry, new T.ShaderMaterial({ ...ROOMS, ...OVER, side: T.DoubleSide, uniforms: { ...shared, ...own } })), 9, "sign");
  // Only while something changes, or its old picture would shine through for a moment.
  const mark = put(main, new T.Mesh(geometry, new T.ShaderMaterial({ ...MARK, vertexShader: ROOMS.vertexShader, fragmentShader: ROOMS_MARK, side: T.DoubleSide })), 9.5, "sign");
  let warm = 0;
  return {
    items, draw,
    frame({ dt, still, here, wake, hot }) {
      const was = [own.uBoot.value, own.uWake.value, warm];
      own.uBoot.value = still ? Number(here) : Math.min(1, Math.max(0, own.uBoot.value + (here ? dt / 1.15 : -dt / 0.3)));
      own.uWake.value += ((wake ? 0.75 : 0.16) - own.uWake.value) * (still ? 1 : 1 - Math.exp(-dt * 9));
      if (hot && own.uHot.value !== hot.index) { own.uHot.value = hot.index; warm = 0; }
      warm += (Number(!!hot) - warm) * (still ? 1 : 1 - Math.exp(-dt * 14));
      own.uWarm.value = warm;
      mark.visible = Math.abs(own.uBoot.value - was[0]) + Math.abs(own.uWake.value - was[1]) + Math.abs(warm - was[2]) > 0.002 || warm > 0.05;
    },
  };
}

// ---------------------------------------------------------------- the paper on the wall
const SHEET = /* glsl */ `
uniform float uTime, uGust; uniform vec4 uBox; uniform float uWall;
#define UNIT ((uBox.y - uBox.x) / 9.)
// How far the paper stands off the wall, in ninths of its width. It is pasted along the top and mostly down the left side; the rest is loose.
float lift(vec2 q) {
  float down = max(1. - q.y, 0.), loose = pow(down, 1.25) * mix(.25, 1., smoothstep(0., .75, q.x)), t = uTime;
  float gust = .42 + .24 * sin(t * .53) + .34 * pow(.5 + .5 * sin(t * 1.07 + 1.), 3.) + .55 * uGust; // it comes and goes
  float wave = sin(q.y * 7. + t * 5.6 + q.x * 2.5) * .5 + sin(q.x * 8. - q.y * 3. - t * 7.9) * .32 + sin(q.y * 13. + q.x * 5. + t * 12.1) * .14;
  float corner = smoothstep(1.3, 2., q.x + down);
  return .015 + loose * (.12 + gust * (.30 + .32 * wave)) + corner * corner * (.25 + gust * (.55 + .55 * wave));
}
vec3 sheet(vec2 q) { float out_ = lift(q); return vec3(mix(uBox.x, uBox.y, q.x), uWall, mix(uBox.z, uBox.w, q.y)) + vec3(-out_ * out_ * .16 * q.x, -.05 - out_, out_ * out_ * .20 * (1. - q.y)) * UNIT; }`;
const PAPER = {
  vertexShader: SHEET + /* glsl */ `
uniform vec2 uShift;
varying vec2 vUv; varying vec3 vAt, vNormal;
void main() { vec2 q = uv; vUv = q; vAt = sheet(q); vNormal = normalize(cross(sheet(q + vec2(.01, 0.)) - sheet(q - vec2(.01, 0.)), sheet(q + vec2(0., .01)) - sheet(q - vec2(0., .01)))); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.); gl_Position.xy += uShift * gl_Position.w; }`,
  fragmentShader: COMMON + /* glsl */ `
varying vec2 vUv; varying vec3 vAt, vNormal; uniform sampler2D tPage; uniform vec4 uBox; uniform float uWall, uWarm;
float crumple(vec2 p) { return noise(p * 4.) * .30 + (1. - abs(noise(p * 9. + 7.) * 2. - 1.)) * .22 + (1. - abs(noise(p * 21. + 3.) * 2. - 1.)) * .10 + noise(p * 60.) * .03; }
void main() {
  // Old folds, small creases from the paste, and a dirty rim.
  vec2 p = vUv * vec2(.77, 1.), e = vec2(.004, 0.); float c = crumple(p); vec3 n = normalize(vNormal);
  n = normalize(n + vec3((c - crumple(p + e)) * 9., 0., (c - crumple(p + e.yx)) * 9.) * .30);
  vec2 fold = abs(vec2(vUv.x - .5, fract(vUv.y * 3. + .5) - .5) / vec2(1., 3.)); float crease = exp(-min(fold.x, fold.y) * 420.);
  vec3 page = pow(texture2D(tPage, vUv).rgb, vec3(3.2)) * vec3(.80, .765, .69) * (.90 + .14 * c) * (1. - .16 * crease);
  vec2 rim = min(vUv, 1. - vUv); page *= mix(.62, 1., smoothstep(0., .035, min(rim.x, rim.y) + .012 * noise(vUv * 40.)));
  // The small lamp above it, and the coloured night from the street.
  vec3 light = vec3(.035, .030, .042) + vec3(.46, .10, .15) * max(-n.x - .04, 0.) + vec3(.10, .16, .34) * max(n.x - .04, 0.);
  vec3 lamp = vec3((uBox.x + uBox.y) * .5, uWall - .95, uBox.w + .42) - vAt; float far = length(lamp); lamp /= far;
  light += vec3(1., .80, .56) * max(dot(n, lamp), 0.) * smoothstep(.2, .95, dot(-lamp, normalize(vec3(0., .95, -1.9)))) * 5. / (far * far + 2.6);
  gl_FragColor = vec4(air(page * light * (1. + .25 * uWarm), vAt.y - cameraPosition.y), vAt.y - cameraPosition.y + ${(2 * MOVES).toFixed(1)}); // twice: always fresh, see steady.js
}`,
};
const SHADE = {
  vertexShader: SHEET + /* glsl */ `
varying vec2 vUv; varying float vOut;
void main() { vUv = uv; vOut = lift(uv); vec3 at = sheet(uv); at.xz += ((uv - .5) * .5 + vec2(.05, -.7) * vOut) * UNIT; at.y = uWall - .004; gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.); }`,
  fragmentShader: /* glsl */ `varying vec2 vUv; varying float vOut; void main() { vec2 r = smoothstep(vec2(0.), vec2(.05), vUv) * smoothstep(vec2(1.), vec2(.95), vUv); gl_FragColor = vec4(0., 0., 0., r.x * r.y * .72); }`,
};
function poster({ put, main, shared }) {
  const own = { uBox: { value: new T.Vector4(...POSTER.box) }, uWall: { value: POSTER.y + 0.08 }, uGust: { value: 0 }, uWarm: { value: 0 }, tPage: { value: null } }, grid = new T.PlaneGeometry(1, 1, 36, 48);
  const both = [put(main, new T.Mesh(grid, new T.ShaderMaterial({ ...SHADE, ...OVER, uniforms: { ...shared, ...own } })), 3, "glow"), put(main, new T.Mesh(grid, new T.ShaderMaterial({ ...PAPER, side: T.DoubleSide, uniforms: { ...shared, ...own } })), 4, "paper")];
  for (const m of both) m.visible = false;
  let warm = 0;
  return {
    items: [{ place: "resume", index: 0, at: POSTER.box, y: POSTER.y, title: POSTER.title, line: "", url: POSTER.url, label: "Read or print the résumé ↗" }],
    show(page) { own.tPage.value = page; for (const m of both) m.visible = true; },
    frame({ dt, still, hot }) { warm += (Number(!!hot) - warm) * (still ? 1 : 1 - Math.exp(-dt * 5)); own.uGust.value = own.uWarm.value = warm; },
  };
}

// ---------------------------------------------------------------- the sky
const FAR = 380; // metres to the clouds the picture lands on
const BEAM = {
  vertexShader: /* glsl */ `
uniform vec3 uMid, uSide, uUp; uniform vec2 uHalf; varying vec2 vUv; varying vec3 vWay;
void main() { vUv = uv; vec3 at = uMid + uSide * position.x * 2. * uHalf.x + uUp * position.y * 2. * uHalf.y; vWay = at - cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.); }`,
  fragmentShader: COMMON + HEAVEN + /* glsl */ `
varying vec2 vUv; varying vec3 vWay; uniform sampler2D tInk; uniform float uShine;
void main() {
  // Light thrown on clouds: it shivers with them, is brighter where they are thick, and it comes up line by line.
  vec2 at = vUv + (vec2(noise(vUv * 9. + uTime * .35), noise(vUv * 9. - uTime * .3 + 40.)) - .5) * .0022 * uMove;
  float line = floor(vUv.y * 190.) / 190., on = clamp((uShine * 1.35 - line) / .32, 0., 1.), front_ = on * (1. - on) * 4.;
  vec3 ink = pow(texture2D(tInk, at).rgb, vec3(2.2)), glow = pow(texture2D(tInk, at, 4.6).rgb, vec3(1.7)), wide = pow(texture2D(tInk, at, 6.6).rgb, vec3(1.5));
  float cloud = smoothstep(.01, .16, dot(heaven(vWay, uTime), vec3(.25, .5, .25)));
  vec3 col = ink * mix(.85, 1.25, cloud) * (.86 + .14 * step(.35, fract(vUv.y * 190.))) + glow * vec3(.16, .25, .50) * mix(.35, 1., cloud) + wide * vec3(.04, .06, .16) * (.3 + cloud);
  col += vec3(.10, .32, .60) * front_ * (.25 + .75 * hash(vec2(floor(vUv.x * 160.), line))) * uMove * .5;
  vec2 rim = smoothstep(vec2(0.), vec2(.05), vUv) * smoothstep(vec2(1.), vec2(.95), vUv);
  gl_FragColor = vec4(col * on * rim.x * rim.y * (1. - .8 * weather(1500.)), 0.);
}`,
};
// The four sides of the beam, from the ball up to the corners of the picture.
const RAYS = {
  vertexShader: /* glsl */ `
uniform vec3 uMid, uSide, uUp, uBall; uniform vec2 uHalf; varying vec2 vRay;
void main() { vec3 at = position.z > .5 ? uMid + uSide * position.x * uHalf.x + uUp * position.y * uHalf.y : uBall; vRay = vec2(position.z, uv.x); gl_Position = projectionMatrix * viewMatrix * vec4(mix(uBall, at, position.z * .55), 1.); }`,
  fragmentShader: COMMON + /* glsl */ `
varying vec2 vRay; uniform float uShine;
void main() { float up = vRay.x, across = vRay.y / max(up, .001), dust = .55 + .45 * noise(vec2(across * 26., 3.)) * noise(vec2(across * 7. + uTime * .13, up * 5. - uTime * .22)); gl_FragColor = vec4(vec3(.30, .50, 1.) * .06 * dust * pow(max(1. - up, 0.), 1.6) * min(uShine * 2.5, 1.) * smoothstep(0., .02, up), 0.); }`,
};
function heavens({ put, main, shared, clouds, small }) {
  const { eye, tilt } = STOPS.about, c = Math.cos(tilt), s = Math.sin(tilt), layouts = { wide: { size: [2048, 1080] }, tall: { size: [1024, 1280] } };
  const own = { tInk: { value: null }, tSky: { value: clouds }, uShine: { value: 0 }, uMid: { value: new T.Vector3() }, uSide: { value: new T.Vector3(1, 0, 0) }, uUp: { value: new T.Vector3(0, -s, c) }, uHalf: { value: new T.Vector2(1, 1) }, uBall: { value: new T.Vector3(0, 71, 70) } };
  const picture = put(main, new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ ...BEAM, ...ADD, side: T.DoubleSide, uniforms: { ...shared, ...own } })), 4, "sign");
  const cone = new T.BufferGeometry(), at = [], uv = [], corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  corner.forEach((p, i) => { const q = corner[(i + 1) % 4]; at.push(0, 0, 0, ...p, 1, ...q, 1); uv.push(0, 0, 0, 0, 1, 0); });
  cone.setAttribute("position", new T.Float32BufferAttribute(at, 3)); cone.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  const rays = put(main, new T.Mesh(cone, new T.ShaderMaterial({ ...RAYS, ...ADD, side: T.DoubleSide, uniforms: { ...shared, ...own } })), 5, "sign");
  picture.visible = rays.visible = false;
  // The face as points of light, as a projector with a coarse grid would throw it.
  const face = new Image();
  function dots(g, x, y, size) {
    const n = 74, tiny = Object.assign(document.createElement("canvas"), { width: n, height: n }), q = tiny.getContext("2d");
    q.drawImage(face, 0, 0, n, n);
    const d = q.getImageData(0, 0, n, n).data, step = size / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = (j * n + i) * 4, u = (i + 0.5) / n - 0.5, v = (j + 0.5) / n - 0.5, fade = Math.min(1, Math.max(0, (0.5 - Math.hypot(u, v * 0.96)) / 0.09));
      const light = Math.min(1, ((d[k] * 0.35 + d[k + 1] * 0.5 + d[k + 2] * 0.15) / 255) * 1.12) ** 1.7 * fade;
      if (light < 0.03) continue;
      g.fillStyle = `rgb(${90 + 130 * light},${165 + 65 * light},255)`;
      g.beginPath(); g.arc(x + (i + 0.5) * step, y + (j + 0.5) * step, step * 0.6 * light ** 0.42, 0, 7); g.fill();
    }
  }
  function draw() {
    for (const [key, layout] of Object.entries(layouts)) {
      const [w, h] = layout.size, k = small ? 0.7 : 1, [canvas, g] = paper(w * k, h * k);
      g.scale(k, k);
      const tall = key === "tall", x = tall ? 70 : 800, wide = w - x - (tall ? 70 : 150), size = tall ? 430 : 640;
      if (face.naturalWidth) dots(g, tall ? (w - size) / 2 : 80, tall ? 30 : (h - size) / 2, size);
      let y = tall ? 500 : 130;
      y += write(g, PROFILE.name.toUpperCase(), x, y, wide, tall ? 100 : 118, `400 #px ${NARROW}`, "#ffffff") + (tall ? 34 : 40);
      y += write(g, PROFILE.role, x, y, wide, tall ? 58 : 64, `700 #px ${PLAIN}`, "#9fe6ff") + (tall ? 58 : 74);
      for (const [label, title, more] of PROFILE.lines) {
        const cap = tall ? 34 : 38;
        y += write(g, label, x, y, wide, cap * 0.8, `700 #px ${PLAIN}`, "#ffb46a") + cap * 0.5;
        y += write(g, title, x, y, wide, cap * 1.25, `700 #px ${PLAIN}`, "#ffffff") + cap * 0.5;
        if (more) y += write(g, more, x, y, wide, cap * 0.95, `700 #px ${PLAIN}`, "#bcd3ff");
        y += cap * 1.15;
      }
      layout.map?.dispose(); layout.map = texture(canvas);
    }
  }
  face.src = new URL("../../apartment/soumojit.jpg", import.meta.url).href;
  return {
    items: [],
    draw: async () => { await face.decode().catch(() => {}); draw(); },
    frame({ dt, still, here, aspect, half }) {
      own.uShine.value = still ? Number(here) : Math.min(1, Math.max(0, own.uShine.value + (here ? dt / 1.7 : -dt / 0.3)));
      picture.visible = rays.visible = own.uShine.value > 0 && !!layouts.wide.map;
      if (!picture.visible) return;
      // Above the ball, as large as the page allows. Slopes in the tipped view.
      const tall = aspect < 1.05, layout = layouts[tall ? "tall" : "wide"], [w, h] = layout.size, up = tall ? 0.24 : 0.13, wide = tall ? Math.min(half * 0.93, 0.44) : Math.min(half * 0.86, 0.72, ((half / aspect - up + 0.03) * w) / h);
      own.tInk.value = layout.map;
      own.uHalf.value.set(wide * FAR, ((wide * h) / w) * FAR);
      own.uMid.value.set(eye[0], eye[1] + c * FAR - s * up * FAR, eye[2] + s * FAR + c * up * FAR);
    },
  };
}

export function places(kit) {
  const parts = { skills: front(kit, "skills", FRONTS.skills), projects: front(kit, "projects", FRONTS.projects), hello: terminal(kit), resume: poster(kit), about: heavens(kit) };
  let hot = null, wake = null;
  return {
    ready: load().then(() => Promise.all(Object.values(parts).map((p) => p.draw?.()))),
    poster(page) { parts.resume.show(page); },
    // Everything that can be opened or lit up at a stop, in reading order.
    items: (name) => parts[name]?.items ?? [],
    // at: the slopes under the pointer. flat: turns a place in the city into slopes.
    pick(name, at, flat) { return parts[name]?.items.find(({ at: [a, b, c, d], y }) => { const [low, top = low] = [y].flat(), p = flat([a, low, c]), q = flat([b, top, d]); return at[0] > p[0] && at[0] < q[0] && at[1] > p[1] && at[1] < q[1]; }); },
    hover(item) { hot = item ?? null; },
    // The house behind a sign wakes up when somebody points at the sign.
    wake(name) { wake = name; },
    frame({ dt, still, goal, part, aspect, half }) {
      for (const [name, p] of Object.entries(parts)) {
        const here = goal === name && part > 0.62;
        p.frame({ dt, still, here, wake: wake === name, hot: hot?.place === name ? hot : null, aspect, half });
      }
    },
  };
}
