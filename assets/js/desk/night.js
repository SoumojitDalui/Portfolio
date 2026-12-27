// What everything outside the window shares: the night air, the weather,
// and the coloured light that was saved along the road ahead of time.
import * as T from "../../vendor/three.js";

export const HEIGHT = 15; // the eye above the road, in metres
// How much of the city the window shows from the middle (the picture's lens), as slopes, and the lens the light was recorded with.
export const LENS = { x: 0.95, y: 0.5344, up: 0.2 };
export const LENS17 = { x: 1.05882, y: 0.67211, up: 0.257 };
export const GL = { HALF: 1016, FLOAT: 1015, RED: 1028, RGBA: 1023, NEAREST: 1003, CUSTOM: 5, ZERO: 200, ONE: 201, REST: 205 };
export const ADD = { transparent: true, depthWrite: false, blending: GL.CUSTOM, blendSrc: GL.ONE, blendDst: GL.ONE, blendSrcAlpha: GL.ZERO, blendDstAlpha: GL.ONE };
export const OVER = { ...ADD, blendDst: GL.REST };
// Every spot of the picture also keeps how far away it is. Whatever moves by itself adds MOVES to that,
// so steady.js knows that its old colour cannot be trusted. Small lights leave the mark only where they shine.
export const MOVES = 4000;
export const SPARK = { ...ADD, blendSrcAlpha: GL.ONE, blendEquationAlpha: 104 };

// The camera can tip its head back (only above the roof of the tower does it do so). Everything else works with slopes along
// the avenue: metres to the side and up for every metre ahead. These two turn a place in the picture into such a slope and
// back. tilt: cosine and sine of the angle.
export const TIP = /* glsl */ `
uniform vec2 uTilt;
vec2 tipped(vec2 s, vec2 tilt) { return vec2(s.x, tilt.y + s.y * tilt.x) / max(tilt.x - s.y * tilt.y, .04); }
vec2 level(vec2 s, vec2 tilt) { return vec2(s.x, s.y * tilt.x - tilt.y) / max(tilt.x + s.y * tilt.y, .04); }`;
// The night clouds as a round picture of the whole dome, looking 40 degrees up the avenue. They drift slowly to and fro.
export const HEAVEN = /* glsl */ `
uniform sampler2D tSky;
vec3 heaven(vec3 d, float time) {
  d = normalize(d); float turn = sin(time * .0045) * .30, c = cos(turn), s = sin(turn); d.xy = vec2(c * d.x + s * d.y, c * d.y - s * d.x);
  vec2 at = vec2(d.x, d.z * .76604 - d.y * .64279) / (1. + d.y * .76604 + d.z * .64279) / ${(2 * Math.tan((41 * Math.PI) / 180)).toFixed(5)} + .5;
  vec3 light = pow(texture2D(tSky, at).rgb, vec3(2.2)); return light / (1.004 - light) * .8;
}`;

export const COMMON = /* glsl */ `
uniform float uTime, uAds, uHaze, uVeil, uNear, uBeat, uMove;
uniform vec3 uLow, uHigh, uShow;
uniform vec2 uView;
uniform vec4 uCrop;
uniform sampler2D tLight;
${TIP}
// Where this pixel sits in the whole picture, 0 to 1.
vec2 spot() {
  vec2 slope = tipped(uCrop.xy + gl_FragCoord.xy / uView * uCrop.zw, uTilt);
  return vec2(.5 + .5 * slope.x / ${LENS.x}, .5 + .5 * (slope.y - ${LENS.up}) / ${LENS.y});
}
// How much rain, snow or fog hides something this far away.
float weather(float far) {
  return uHaze < .001 ? 0. : min(1. - exp(-max(far - 30., 0.) / 420. * uHaze) * (1. - uNear), uVeil);
}
// Night air: blue on the left, purple on the right, thicker with distance.
vec3 air(vec3 c, float far) {
  vec2 at = clamp(spot(), -.15, 1.15);
  vec3 fog = mix(vec3(.018, .085, .13), vec3(.15, .04, .115), smoothstep(.25, .75, at.x));
  fog += vec3(.10, .045, .02) * exp(-max(at.y - .3, 0.) * 9.);
  fog *= .20 + .42 * exp(-max(at.y - .35, 0.) * 3.4);
  c += (fog - c * .72) * (1. - exp(-max(far - 70., 0.) / 430.));
  // Fog swallows even the brightest line of light, or roof edges would hang in the air on their own.
  float w = weather(far);
  return mix(min(c, vec3(mix(60., .22, smoothstep(0., .8, w)))), mix(uLow, uHigh, smoothstep(.12, .95, at.y)) * .75, w);
}
vec3 unpack(vec3 t) { t = pow(t, vec3(2.2)); return t / (1.004 - t); }
// Coloured light saved along the road: seen from the left, right, above, front and back.
vec3 saved(vec2 cell, float side) {
  vec2 at = vec2((side * 48. + clamp(cell.x, .5, 47.5)) / 240., clamp(cell.y, .5, 95.5) / 192.);
  return unpack(texture2D(tLight, at).rgb) + unpack(texture2D(tLight, at + vec2(0., .5)).rgb) * uAds;
}
vec3 lightAt(vec3 p, vec3 n) {
  // The red steps stand where nothing could be saved, so whoever sits there borrows the light of the plaza in front.
  if (abs(p.x) < 11. && p.y > 57.4 && p.y < 74.) p.y = 57.4;
  float wide = .34 * p.y + 56.;
  vec2 cell = vec2(48. * (p.x + .24 * p.y + 18.) / wide, 96. * pow(max(p.y - 22., 0.) / 308., .625));
  vec3 a = n * n;
  return a.x * saved(cell, n.x < 0. ? 0. : 1.) + a.z * saved(cell, 2.) * (n.z > 0. ? 1. : .22) +
         a.y * saved(cell, n.y < 0. ? 3. : 4.);
}
// Upstairs in the club: the big screen glows from behind, warm spots light whoever is on stage.
bool upstairs(vec3 p) { return p.z > 9.1 && p.z < 20. && p.y < 53. && p.y > 34.6 && p.x < -20.8 && p.x > -37.2; }
vec3 clubLight(vec3 p, vec3 n) {
  vec3 out_ = vec3(.2334, -.9724, 0.);
  float stage = smoothstep(-11.8, -11.3, dot(p.xy - vec2(-32.5, 60.), vec2(-.2334, .9724)));
  vec3 c = uShow * (.10 + 1.3 * max(-dot(n, out_), 0.) + .35 * max(n.z, 0.));
  c += stage * vec3(1., .88, .74) * 2.6 * max(dot(n, vec3(.191, -.796, .574)), 0.);
  c += (.35 + .65 * uBeat) * uShow.brg * max(n.z * .8 + .2, 0.) * (.5 + .5 * sin(p.x * 1.7 - p.y * .9 + uTime * 2.6)) * .7;
  return c;
}
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}`;
export const TURN = /* glsl */ `
vec3 turned(vec3 p, float r) { float c = cos(r), s = sin(r); return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }`;

// Packed shapes (16-bit places, 8-bit directions) to something the graphics card can draw.
export function unpackShape(bin, d) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(new Int16Array(bin, d.p[0], d.p[1]), 3, true));
  g.setAttribute("normal", new T.BufferAttribute(new Int8Array(bin, d.n[0], d.n[1]), 4, true));
  g.setAttribute("aUv", new T.BufferAttribute(new Uint16Array(bin, d.t[0], d.t[1]), 2, true));
  g.setAttribute("aData", new T.BufferAttribute(new Uint8Array(bin, d.b[0], d.b[1]), 4));
  g.setIndex(new T.BufferAttribute(new Uint16Array(bin, d.i[0], d.i[1]), 1));
  return g;
}
// Room for `most` copies: each name is four numbers per copy, rewritten every frame.
export function slots(geometry, names, most) {
  return names.map((name) => { const a = new T.InstancedBufferAttribute(new Float32Array(most * 4), 4); a.setUsage?.(35048); geometry.setAttribute(name, a); return a; });
}
export function sent(list, count) {
  for (const a of list) { a.clearUpdateRanges?.(); a.addUpdateRange?.(0, Math.max(4, count * 4)); a.needsUpdate = true; }
}
