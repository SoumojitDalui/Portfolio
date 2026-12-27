// Everything on wheels, everything in the air, and every small light.
import * as T from "../../vendor/three.js";
import { COMMON, TURN, OVER, LENS17, MOVES, SPARK, unpackShape, slots, sent } from "./night.js?v=city-1";
import { CARS, light } from "./streets.js?v=city-1";

// How a flying machine lies in the air: its nose up or down, and over to one side in a bend. Its lamps and its flames turn
// with it, by the same sums (`leaning` below does them once more for the single lights).
const TILT = /* glsl */ `
vec3 tilted(vec3 p, float nose, float lean) {
  float a = cos(nose), b = sin(nose), c = cos(lean), d = sin(lean);
  p = vec3(p.x, a * p.y + b * p.z, a * p.z - b * p.y);
  return vec3(c * p.x + d * p.z, p.y, c * p.z - d * p.x);
}`;

// Two neighbouring levels of detail are drawn at once for a few metres. Each takes the pixels the other leaves out,
// so one melts into the other and nothing jumps.
const BODY = {
  vertexShader: TURN + TILT + /* glsl */ `
attribute vec2 aUv; attribute vec4 aData, aPlace, aMore, aPaint; uniform float uSize;
varying vec3 vAt, vNormal, vPaint, vOwn, vDown; varying vec2 vUvs; varying vec3 vKind; flat varying float vSwatch;
void main() {
  vUvs = aUv; vKind = vec3(mod(aMore.y, 100.), aMore.z, aMore.w); vSwatch = aData.x; vPaint = aPaint.rgb;
  float nose = floor(aMore.y / 100.) * .01 - 1., lean = aPaint.w;
  vec3 p = position, n = normal;
  // A wheel: its paint slot says how far it has rolled.
  if (vKind.x > 39.) { nose = 0.; float c = cos(aPaint.x), s = sin(aPaint.x); p.yz = vec2(c * p.y - s * p.z, s * p.y + c * p.z); n.yz = vec2(c * n.y - s * n.z, s * n.y + c * n.z); }
  vOwn = p * uSize * aMore.x; vDown = n;
  vAt = turned(tilted(vOwn, nose, lean), aPlace.w) + aPlace.xyz;
  vNormal = turned(tilted(n, nose, lean), aPlace.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.);
}`,
  fragmentShader: COMMON + /* glsl */ `
varying vec3 vAt, vNormal, vPaint, vOwn, vDown; varying vec2 vUvs; varying vec3 vKind; flat varying float vSwatch;
uniform sampler2D tSheet, tCity;
// Lacquer and glass mirror the street ahead: the recorded picture, looked up in the direction the light bounces.
vec3 street(vec3 to) {
  vec2 at = vec2(.5 + .5 * to.x / to.y / ${LENS17.x}, .5 + .5 * (to.z / to.y - ${LENS17.up}) / ${LENS17.y});
  return unpack(texture2D(tCity, clamp(at, .01, .99), 3.2).rgb) * smoothstep(1.25, .9, abs(at.x * 2. - 1.));
}
void main() {
  if (vKind.z != 0.) {
    float grain = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))));
    if (vKind.z > 0. ? grain >= vKind.z : grain < 1. + vKind.z) discard;
  }
  vec3 paint, glow = vec3(0.); float glass = 0., shine = .10, kind = mod(vKind.x, 20.);
  int s = int(vSwatch + .5);
  if (s == 0) {
    paint = pow(texture2D(tSheet, vUvs).rgb, vec3(2.2));
    float most = max(paint.r, max(paint.g, paint.b)), least = min(paint.r, min(paint.g, paint.b));
    if (kind == 5.) { // the same electric taxi, repainted in New York yellow
      float l = dot(paint, vec3(.2126, .7152, .0722));
      paint = mix(vec3(.006), vec3(.05, .035, .012), smoothstep(.05, .16, l));
      paint = mix(paint, vec3(.55, .27, .008), smoothstep(.16, .34, l));
      paint = mix(paint, vec3(.95, .50, .012), smoothstep(.34, .8, l)) * 1.6;
    }
    if (kind == 1.) glow = paint * smoothstep(.12, .4, most - least) * 2.5;
    if (kind == 6.) paint = paint.rbg * .8; // the bus
    // Silver and white cars are lacquered again, each in its own colour.
    if (kind == 9.) paint = mix(paint, vPaint * (.25 + 2.2 * most), smoothstep(.07, .17, most) * smoothstep(.30, .12, most - least));
    glass = 1. - smoothstep(.02, .07, most); shine = .30;
  } else if (s == 1) paint = vPaint;
  else if (s == 2) { paint = vec3(.010, .013, .017); glass = 1.; }
  else if (s == 3) { paint = vec3(.8); glow = vec3(1., .90, .74) * 2.6; }
  else if (s == 4) { paint = vec3(.2, .004, .003); glow = vec3(1., .035, .015) * (.55 + 2.4 * vKind.y); }
  else if (s == 5) { paint = vec3(.010); shine = .02; }
  else if (s == 6) { paint = vec3(.022, .023, .026); shine = .04; }
  else if (s == 7) { paint = vec3(.34, .35, .37); shine = .45; }
  else if (s == 8) paint = vec3(.95, .50, .012);
  else if (s == 9) paint = vec3(.52, .53, .55);
  else if (s == 10) paint = vec3(.012, .05, .24);
  else if (s == 11) { paint = vec3(.2); glow = vKind.x > 39. ? vec3(.10, .55, .75) * .5 : vec3(.42, .80, 1.) * 1.5; }
  else if (s == 12) { paint = vec3(.2, .1, .02); glow = vec3(1., .52, .12) * 1.5; }
  else if (s == 13) paint = vec3(.16, .07, .025);
  else if (s == 14) { paint = vec3(.55, .36, .10); shine = .5; }
  else if (s == 15) { paint = vec3(.40, .012, .014); shine = .3; }
  else if (s == 16) paint = vec3(.16, .165, .17);
  else if (s == 17) { paint = vec3(.02); glow = vec3(1., .84, .60) * (.26 + .20 * hash(floor(vAt.xy * .7))); glass = .6; }
  else { // small screens: bars that jump with the music
    paint = vec3(.02); vec2 at = vec2(dot(vAt.xy, vec2(.9724, .2334)) * 7., (vAt.z - 10.62) * 1.25);
    float high = .15 + .75 * noise(vec2(floor(at.x) * 3.7, uTime * 3.)) * (.55 + .45 * uBeat);
    glow = mix(uShow, uShow.gbr, at.y) * (step(at.y, high) * step(.18, fract(at.x)) * step(.25, fract(at.y * 9.)) * 2.2 + .12);
  }
  bool in_ = upstairs(vAt), up = vKind.x > 19. && vKind.x < 39.;
  // A flying machine burns in its own colour, white in the middle of the flame.
  if (up && s == 11) glow = mix(vPaint, vec3(1., .96, .9), .45) * 3.4 * (.92 + .08 * sin(uTime * 23. + vOwn.y * 3.));
  if (up && s == 0) { shine = .16; glass *= .35; }
  vec3 n = normalize(vNormal), look = normalize(vAt - cameraPosition), back = reflect(look, n);
  float edge = pow(1. - clamp(-dot(look, n), 0., 1.), 4.);
  vec3 col = paint * (in_ ? clubLight(vAt, n) : lightAt(vAt, n)) + glow;
  // Tinted glass and lacquer: the colour of the lights saved beside the road at this spot.
  vec3 mirror = in_ ? clubLight(vAt, back) : lightAt(vAt, back);
  if (!in_ && back.y > .02) mirror = mix(mirror, street(back) * 1.35, smoothstep(.02, .22, back.y) * .75);
  // In the air the street shines up from below and the sky is all there is above.
  if (up) {
    // The holograms on both sides, the street below and the sky above all light it.
    col += paint * (vec3(.10, .44, .62) * max(-n.x, 0.) * .55 + vec3(.80, .18, .48) * max(n.x, 0.) * .5 + vec3(.80, .50, .52) * max(-n.z, 0.) * .22 + vec3(.26, .28, .42) * max(n.z, 0.) * .55 + vec3(.62, .56, .60) * max(-n.y, 0.) * .34 + .03); mirror = mix(mirror, mix(vec3(.50, .33, .26), vec3(.06, .10, .20), smoothstep(-.35, .35, back.z)), back.y > .02 ? .25 : .7);
  }
  if (in_) mirror *= .3;
  col += mirror * (.04 + shine * .42 + .22 * glass + .50 * edge);
  gl_FragColor = vec4(air(col, vAt.y - cameraPosition.y), vAt.y - cameraPosition.y + ${MOVES}.);
}`,
};
// Four lamps on every car. They never shrink below a pixel or so, so far traffic still glitters.
const LAMPS = {
  vertexShader: TURN + TILT + /* glsl */ `
// aFront, aTail: how far a lamp is from the middle, along the car, and how high. Behind them, how the machine lies in the air.
attribute vec4 aPlace, aMore, aFront, aTail; attribute vec2 aSpot;
uniform float uFlip, uPixel;
varying vec2 vFace; varying vec3 vGlow; varying float vFar;
void main() {
  vFace = position.xy;
  float front = aSpot.y; // -1 headlights, 1 tail lights
  vec3 lamp = front < 0. ? aFront.xyz : aTail.xyz;
  vec3 at = turned(tilted(vec3(aSpot.x * lamp.x, lamp.yz), aFront.w, aTail.w), aPlace.w) + aPlace.xyz;
  vec3 ahead = turned(tilted(vec3(0., front, 0.), aFront.w, aTail.w), aPlace.w);
  float faces = dot(normalize(cameraPosition - at), ahead);
  at.z *= uFlip;
  vec4 eye = viewMatrix * vec4(at, 1.);
  float size = max(front < 0. ? .30 : .27, -eye.z * uPixel * 2.1);
  float share = min(1., pow((front < 0. ? .30 : .27) / size, 1.1));
  vGlow = (front < 0. ? vec3(1., .86, .66) * 3. : vec3(1., .045, .02) * (1.5 + 3.2 * aMore.z)) * smoothstep(-.02, .3, faces) * share;
  vFar = -eye.z;
  eye.xyz *= 1. + .5 / eye.z; // half a metre closer along the line of sight, so it stays exactly over its lamp
  eye.xy += position.xy * size * (uFlip < 0. ? vec2(1.3, 2.6) : vec2(1.));
  gl_Position = projectionMatrix * eye;
}`,
  fragmentShader: COMMON + /* glsl */ `
varying vec2 vFace; varying vec3 vGlow; varying float vFar;
void main() {
  float r = dot(vFace, vFace);
  vec3 c = vGlow * (exp(-r * 14.) * 1.6 + exp(-r * 4.) * .22) * smoothstep(1., .7, r) * exp(-max(vFar - 70., 0.) / 700.) * (1. - weather(vFar));
  gl_FragColor = vec4(c, c.r > .002 ? vFar + ${MOVES}. : 0.);
}`,
};
// Single lights: traffic lights, walk signs, turbines. aSpark: place and size, aTint: colour and whether it is square.
const SPARKS = {
  vertexShader: /* glsl */ `
attribute vec4 aSpark, aTint; uniform float uFlip, uPixel; varying vec2 vFace; varying vec4 vTint; varying float vFar;
void main() {
  vFace = position.xy; vec4 eye = viewMatrix * vec4(aSpark.xy, aSpark.z * uFlip, 1.); vFar = -eye.z;
  float size = max(aSpark.w, -eye.z * uPixel * 1.7);
  vTint = vec4(aTint.rgb * min(1., aSpark.w / size), aTint.w);
  eye.xyz *= 1. + .4 / eye.z;
  eye.xy += position.xy * size * (uFlip < 0. ? vec2(1.2, 2.4) : vec2(1.));
  gl_Position = projectionMatrix * eye;
}`,
  fragmentShader: COMMON + /* glsl */ `
varying vec2 vFace; varying vec4 vTint; varying float vFar;
void main() {
  float r = dot(vFace, vFace), a = vTint.w > 2.5 ? exp(-r * 4.2) : vTint.w > 1.5 ? pow(max(1. - r, 0.), 3.) * .62 : vTint.w > .5 ? smoothstep(.46, .36, max(abs(vFace.x), abs(vFace.y))) + exp(-r * 5.) * .18 : smoothstep(.20, .13, r) + exp(-r * 5.) * .30;
  vec3 c = vTint.rgb * a * smoothstep(1., .7, r) * (1. - weather(vFar));
  gl_FragColor = vec4(c, c.r + c.g > .002 ? vFar + ${MOVES}. : 0.);
}`,
};
const STREAM = {
  vertexShader: /* glsl */ `
attribute vec4 aFrom, aTo; uniform float uPixel, uTime; varying vec2 vFace; varying vec3 vTint; varying float vFar;
void main() {
  vFace = position.xy; vec3 way = aTo.xyz - aFrom.xyz; float part = fract(aFrom.w + aTo.w * uTime * 24. / length(way));
  vec3 at = aFrom.xyz + way * part; at.z += sin(part * 9. + aFrom.x) * 5.; at.x += sin(part * 5. + aFrom.y) * 14.;
  vec4 eye = viewMatrix * vec4(at, 1.); vFar = -eye.z; float size = max(.55, vFar * uPixel * 1.5);
  bool nears = dot(way * aTo.w, at - cameraPosition) < 0.;
  vTint = (nears ? vec3(1., .88, .70) * 1.5 : vec3(1., .07, .04) * 1.3) * min(1., .75 / size) * smoothstep(0., .06, part) * smoothstep(1., .94, part);
  eye.xy += position.xy * size; gl_Position = projectionMatrix * eye;
}`,
  fragmentShader: COMMON + /* glsl */ `
varying vec2 vFace; varying vec3 vTint; varying float vFar;
void main() { float r = dot(vFace, vFace); vec3 c = vTint * (smoothstep(.45, .1, r) + exp(-r * 5.) * .3) * smoothstep(1., .7, r) * (1. - weather(vFar)); gl_FragColor = vec4(c, c.r > .002 ? vFar + ${MOVES}. : 0.); }`,
};
// Under each car: its shadow, the light its headlights throw ahead and the red behind it.
const GROUND = {
  vertexShader: TURN + /* glsl */ `
attribute vec4 aPlace, aMore, aSize;
varying vec2 vLocal; varying vec4 vCar; varying vec3 vAt;
void main() {
  float wide = max(2.4, aSize.w + 1.1);
  vLocal = vec2(position.x * wide, position.y > 0. ? aSize.x * .5 + 4.5 : -aSize.x * .5 - 13.);
  vCar = vec4(aSize.x, aSize.w, aMore.z, aSize.y);
  vAt = turned(vec3(vLocal, .05), aPlace.w) + vec3(aPlace.xy, 0.);
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.);
}`,
  fragmentShader: COMMON + /* glsl */ `
varying vec2 vLocal; varying vec4 vCar; varying vec3 vAt;
void main() {
  vec2 d = max(abs(vLocal) - vec2(vCar.y, vCar.x * .5) + .30, 0.);
  float shade = exp(-dot(d, d) * 5.) * .82;
  float ahead = -vLocal.y - vCar.x * .5, behind = vLocal.y - vCar.x * .5;
  vec3 light = vec3(0.);
  if (ahead > 0.) {
    float w = .5 + ahead * .14; vec2 q = (vec2(vLocal.x - vCar.w * .5, vLocal.x + vCar.w * .5)) / w;
    light = vec3(1., .82, .58) * (exp(-q.x * q.x * 2.) + exp(-q.y * q.y * 2.)) * smoothstep(0., 2.5, ahead) * exp(-ahead * .24) * .17;
  }
  if (behind > 0.) light = vec3(1., .04, .02) * exp(-vLocal.x * vLocal.x * .8 - behind * .8) * (.09 + .22 * vCar.z);
  light *= smoothstep(2.4, 1.5, abs(vLocal.x)) * exp(-max(vAt.y - cameraPosition.y - 70., 0.) / 600.);
  gl_FragColor = vec4(light, shade);
}`,
};

// How each kind of car is painted in the shader: 1 keeps its bright lines, 5 taxi yellow, 6 the bus, 7 a flying machine, 9 its own lacquer, 4 as it comes.
const CODE = { sport: 1, police: 1, taxi: 5, cabvan: 5, bus: 6, suv: 9, sedan: 9, hyper: 9 };
// What burns under each flying machine.
const BURN = { "av-cab": [1, 0.42, 0.1], "av-cargo": [1, 0.36, 0.07], "av-corp": [0.3, 0.7, 1], "av-police": [0.2, 0.5, 1] };
// Where the lamps are built into each of them, in front and behind: from the middle, along, up.
const BUILT = {
  "av-cab": [[0.7, -3.64, 1.18], [0.6, 3.51, 1.98]], "av-cargo": [[0.66, -5.9, 2.37], [0.61, 5.99, 3.01]],
  "av-corp": [[0.34, -4.4, 0.87], [0.4, 4.33, 1.46]], "av-police": [[0.31, -3.99, 1.21], [0.16, 4.02, 1.68]],
};
// The same turn as in the shader: a point of the machine to its place in the city.
export function leaning(f, [x, y, z]) {
  const a = Math.cos(f.nose), b = Math.sin(f.nose), c = Math.cos(f.lean), d = Math.sin(f.lean), e = Math.cos(f.a), g = Math.sin(f.a);
  const y1 = a * y + b * z, z1 = a * z - b * y, x1 = c * x + d * z1;
  return [f.x + e * x1 - g * y1, f.y + g * x1 + e * y1, f.z + c * z1 - d * x];
}
const RED = [2.6, 0.10, 0.05], ORANGE = [2.4, 1.0, 0.10], GREEN = [0.10, 2.0, 0.75], WALK = [1.9, 2.0, 2.1], HAND = [2.2, 0.62, 0.05];

export function vehicles({ put, main, below, shared, info, bin, sheet, craft, city, pixel, most }) {
  const shapes = {};
  const add = (name, lods, size, cell, most_ = most, [cols, rows] = info.carSheet, picture = sheet) => (shapes[name] = lods.map((lod) => {
    const geometry = unpackShape(bin, lod), at = geometry.attributes.aUv;
    if (cell !== undefined) for (let k = 0; k < at.array.length; k += 2) { at.array[k] = ((cell % cols) * 65535 + at.array[k]) / cols; at.array[k + 1] = (Math.floor(cell / cols) * 65535 + at.array[k + 1]) / rows; }
    const rowsOf = slots(geometry, ["aPlace", "aMore", "aPaint"], most_);
    const mesh = put(main, new T.InstancedMesh(geometry, new T.ShaderMaterial({ ...BODY, side: T.DoubleSide, uniforms: { ...shared, tSheet: { value: picture }, tCity: { value: city }, uSize: { value: size } } }), most_), 0, "cars");
    mesh.count = 0;
    return { mesh, rows: rowsOf, most: most_ };
  }));
  const known = Object.fromEntries(info.cars.map((m) => [m.name, m]));
  for (const m of info.cars) add(m.name, m.lod, 4, m.cell, 48);
  const air = Object.fromEntries(info.craft.map((m) => [m.name, m]));
  for (const m of info.craft) add(m.name, m.lod, 4, m.cell, 16, [2, 2], craft);
  info.rims.forEach((m, n) => add("rim" + n, m.lod, 2, undefined, most * 4));
  for (const [name, m] of Object.entries(info.kit)) add(name, m.lod, m.scale);

  const four = new T.BufferGeometry(), corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  four.setAttribute("position", new T.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => corner.flatMap(([x, y]) => [x, y, 0])), 3));
  four.setAttribute("aSpot", new T.Float32BufferAttribute([[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap((s) => corner.flatMap(() => s)), 2));
  four.setIndex([0, 4, 8, 12].flatMap((k) => [k, k + 1, k + 2, k, k + 2, k + 3]));
  const lampRows = slots(four, ["aPlace", "aMore", "aFront", "aTail"], most);
  const twice = (geometry, shader, room) => [1, -1].map((flip) => put(flip > 0 ? main : below, new T.InstancedMesh(geometry, new T.ShaderMaterial({ ...shader, ...SPARK, uniforms: { ...shared, uFlip: { value: flip }, uPixel: pixel } }), room), 12, flip > 0 ? "glow" : ""));
  const lamps = twice(four, LAMPS, most);
  const under = new T.PlaneGeometry(2, 2), underRows = slots(under, ["aPlace", "aMore", "aSize"], most);
  const ground = put(main, new T.InstancedMesh(under, new T.ShaderMaterial({ ...GROUND, ...OVER, uniforms: shared, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), most), 3);
  const dot = new T.PlaneGeometry(2, 2), MOST = 300, sparkRows = slots(dot, ["aSpark", "aTint"], MOST), sparks = twice(dot, SPARKS, MOST);

  // Far traffic in the air: small lights that stream between the towers, white coming, red going. The card moves them by itself.
  const dots = new T.PlaneGeometry(2, 2), LANES = [[-420, 470, 92, 430, 430, 112], [460, 560, 118, -470, 520, 96], [-150, 330, 62, 130, 760, 104], [250, 350, 70, 60, 820, 128], [-520, 620, 150, 520, 660, 140], [-60, 300, 74, -420, 700, 132]], per = 44;
  const from = new Float32Array(LANES.length * per * 4), to = new Float32Array(LANES.length * per * 4);
  LANES.forEach((l, i) => { for (let k = 0; k < per; k++) { const o = (i * per + k) * 4, back = k % 2, j = (k * 0.618034 * 7) % 1; from.set([l[0], l[1] + back * 9, l[2] + back * 7, ((k + j * 0.8) / per) % 1], o); to.set([l[3], l[4] + back * 9, l[5] + back * 7, back ? -1 : 1], o); } });
  dots.setAttribute("aFrom", new T.InstancedBufferAttribute(from, 4)); dots.setAttribute("aTo", new T.InstancedBufferAttribute(to, 4));
  put(main, new T.InstancedMesh(dots, new T.ShaderMaterial({ ...STREAM, ...SPARK, uniforms: { ...shared, uPixel: pixel } }), LANES.length * per), 12, "glow");

  const clear = () => { for (const lods of Object.values(shapes)) for (const b of lods) b.mesh.count = 0; };
  // One copy of a shape. `fade` 0 draws all of it, otherwise this share of its pixels (negative: the other share).
  function stamp(name, level, x, y, z, a, { size = 1, code = 9, brake = 0, fade = 0, paint = GREY, lean = 0, nose = 0 } = {}) {
    const lods = shapes[name], { mesh, rows: r, most: room } = lods[Math.min(level, lods.length - 1)], k = mesh.count;
    if (k >= room) return;
    mesh.count++;
    r[0].setXYZW(k, x, y, z, a);
    r[1].setXYZW(k, size, code + 100 * Math.round((nose + 1) * 100), brake, fade);
    r[2].setXYZW(k, paint[0], paint[1], paint[2], lean);
  }
  // Which two levels are drawn, and how much of the second. The change is quick and runs on time, not on distance:
  // a bus that waits at a red light would otherwise stand there half detailed and half simple, full of holes.
  const seen = new WeakMap();
  function levels(who, far, t) {
    const now = seen.get(who), want = (was) => (far < (was === 0 ? 97 : 90) ? 0 : far < (was === 2 ? 172 : 186) ? 1 : 2);
    if (!now) { const at = want(); seen.set(who, { at, from: at, since: -9 }); return [at, at, 0]; }
    const part = (t - now.since) / 0.4;
    if (part >= 0 && part < 1) return [now.from, now.at, part];
    const next = want(now.at);
    if (next === now.at) return [next, next, 0];
    Object.assign(now, { from: now.at, at: next, since: t });
    return [now.from, next, 0.001];
  }
  function melt(name, [a, b, t], ...rest) {
    const o = rest.pop();
    if (!t) return stamp(name, a, ...rest, o);
    stamp(name, a, ...rest, { ...o, fade: -(1 - t) || -1e-3 });
    stamp(name, b, ...rest, { ...o, fade: Math.max(t, 1e-3) });
  }
  // Four wheels that roll exactly as far as the car drives, the front ones turned into the bend.
  function roll(c, o, far, [a, b, t]) {
    const { wheels, rim, high } = known[c.kind];
    if (!wheels || far > 195) return;
    const cos = Math.cos(o.a), sin = Math.sin(o.a);
    for (const [y, r, x] of wheels) for (const side of [1, -1]) {
      const lx = side * (x + 0.004) * high, ly = y * high, turn = ((c.s / (r * high)) % (2 * Math.PI)) * side;
      const put_ = (level, fade) => stamp("rim" + rim, level, o.x + cos * lx - sin * ly, o.y + sin * lx + cos * ly, r * high, o.a + (side < 0 ? Math.PI : 0) + (y < 0 ? c.steer : 0), { size: r * high, code: 40, paint: [turn, 0, 0], fade });
      if (!t || a > 1 || b > 1) put_(Math.min(a, 1), t ? -(1 - t) || -1e-3 : 0); else { put_(a, -(1 - t) || -1e-3); put_(b, Math.max(t, 1e-3)); }
    }
  }
  function draw(cars, flyers, signals, t, eye) {
    let n = 0, s = 0;
    const lampsOf = (o, z, brake, front, tail, k = 1, nose = 0, lean = 0) => {
      lampRows[0].setXYZW(n, o.x, o.y, z, o.a); lampRows[1].setXYZW(n, 1, 0, brake, 0);
      lampRows[2].setXYZW(n, front[0] * k, front[1] * k, front[2] * k, nose); lampRows[3].setXYZW(n, tail[0] * k, tail[1] * k, tail[2] * k, lean);
    };
    const spark = (x, y, z, size, tint, square = 0) => { if (s >= MOST) return; sparkRows[0].setXYZW(s, x, y, z, size); sparkRows[1].setXYZW(s++, tint[0], tint[1], tint[2], square); };
    for (const c of cars) {
      const size = CARS[c.kind], side = c.lane, far = Math.hypot(c.x - eye.x, c.y - eye.y);
      const o = { x: c.x + Math.cos(c.a) * side, y: c.y + Math.sin(c.a) * side, a: c.a };
      const show = levels(c, far, t);
      melt(c.kind, show, o.x, o.y, 0, o.a, { size: size[3], code: CODE[c.kind] ?? 4, brake: c.brake, paint: c.paint });
      roll(c, o, far, show);
      const [long, wide, high] = size;
      lampsOf(o, 0, c.brake, [wide / 2, -long * 0.485, high], [wide / 2, long * 0.485, high + 0.1]);
      underRows[0].setXYZW(n, o.x, o.y, 0, o.a); underRows[1].setXYZW(n, 1, 0, c.brake, 0); underRows[2].setXYZW(n, long, wide, high, size[4]);
      n++;
    }
    ground.count = n;
    for (const f of flyers) {
      const m = air[f.kind] ?? info.craft[0], far = Math.hypot(f.x - eye.x, f.y - eye.y), burn = BURN[m.name];
      melt(m.name, levels(f, far, t), f.x, f.y, f.z, f.a, { size: m.high * f.size, code: 27, brake: 0.2, lean: f.lean, nose: f.nose, paint: burn });
      lampsOf(f, f.z, 0.1, ...BUILT[m.name], f.size, f.nose, f.lean);
      n++;
      if (f.size < 1) continue;
      const beat = (t * 0.8 + f.beat) % 1, spot = (p) => leaning(f, p);
      // The air glows under the engines, and small lamps wink on the back and the belly, as on anything that flies over a city.
      for (const [x, y, z, r] of m.nozzles) spark(...spot([x, y, z - r * 0.5]), r * 2.5, burn.map((v) => v * (0.3 + 0.04 * Math.sin(t * 31 + x * 9 + f.beat))), 3);
      m.beacons.forEach(([x, y, z, tint], k) => { const on = (beat + k * 0.5) % 1; if (on < 0.1) spark(...spot([x, y, z + 0.1]), 0.42, tint === "red" ? [2.4, 0.08, 0.05] : tint === "blue" ? [0.2, 0.6, 2.6] : [1.6, 1.7, 1.9]); });
    }
    for (const l of lamps) l.count = n;
    for (const [name, x, y, z, a] of signals) {
      const state = light(name.slice(2, 4), t);
      if (name[0] === "w") { const go = state.walk || (state.left > 0 && Math.floor(t * 2) % 2); spark(x, y - 0.05, z, 0.34, state.walk ? WALK : go ? HAND : state.left > 0 ? [0.2, 0.06, 0.01] : HAND, 1); continue; }
      const at = { stop: 2, slow: 1, go: 0 }[state.main];
      if (Math.abs(a) > 1) { spark(x, y + 0.5, z + at * 0.34, 0.62, [GREEN, ORANGE, RED][at].map((v) => v * 0.3), 2); continue; } // it looks the other way: its colour still spills past the box
      for (let k = 0; k < 3; k++) spark(x, y - 0.04, z + k * 0.34, 0.30, (k === at ? [GREEN, ORANGE, RED] : [[0.004, 0.05, 0.02], [0.06, 0.03, 0.004], [0.07, 0.006, 0.004]])[k]);
    }
    for (const k of sparks) k.count = s;
    sent([...lampRows, ...underRows], n); sent(sparkRows, s);
  }
  const done = () => { for (const lods of Object.values(shapes)) for (const b of lods) if (b.mesh.count) sent(b.rows, b.mesh.count); };
  return { clear, stamp, draw, done };
}
const GREY = [0.2, 0.2, 0.21];
