// Keeps far lights from shimmering while you walk.
// A window in a far tower is thinner than a pixel, so on its own it blinks on and off with every small step.
// Here each picture is taken a fraction of a pixel to the side and mixed with the ones before it. Every spot knows
// how far away it is, so its old colour is looked up where it was a moment ago, seen from where you stood then.
import * as T from "../../vendor/three.js";
import { MOVES, TIP } from "./night.js?v=city-1";

const FLAT = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const MIX = /* glsl */ `
varying vec2 vUv;
uniform highp sampler2D tNow, tPast; uniform vec2 uUsed, uUsedPast, uWhole; uniform vec4 uCrop, uCropPast; uniform vec3 uMoved; uniform float uShare; uniform vec2 uTiltPast; ${TIP} // uMoved: how far the eye went since the last picture
// Bright lights are weighed down before mixing, or one of them would outshine all its neighbours.
vec3 calm(vec3 c) { c /= 1. + max(c.r, max(c.g, c.b)); return vec3(dot(c, vec3(.25, .5, .25)), c.r - c.b, c.g - .5 * (c.r + c.b)); }
vec3 back(vec3 y) { vec3 c = vec3(y.x - .5 * y.z + .5 * y.y, y.x + .5 * y.z, y.x - .5 * y.z - .5 * y.y); return max(c, 0.) / max(1. - max(c.r, max(c.g, c.b)), 1e-3); }
vec3 past(vec2 at) { // sharper than plain blending, so nothing goes soft while you walk
  vec2 px = at * uWhole, mid = floor(px - .5) + .5, f = px - mid;
  vec2 a = f * (-.5 + f * (1. - .5 * f)), b = 1. + f * f * (-2.5 + 1.5 * f), c = f * (.5 + f * (2. - 1.5 * f)), d = f * f * (-.5 + .5 * f), m = b + c;
  vec2 A = (mid - 1.) / uWhole, M = (mid + c / m) / uWhole, D = (mid + 2.) / uWhole;
  vec4 s = vec4(texture2D(tPast, vec2(M.x, A.y)).rgb, 1.) * m.x * a.y + vec4(texture2D(tPast, vec2(A.x, M.y)).rgb, 1.) * a.x * m.y + vec4(texture2D(tPast, M).rgb, 1.) * m.x * m.y
         + vec4(texture2D(tPast, vec2(D.x, M.y)).rgb, 1.) * d.x * m.y + vec4(texture2D(tPast, vec2(M.x, D.y)).rgb, 1.) * m.x * d.y;
  return max(s.rgb / s.a, 0.);
}
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy), most = ivec2(uUsed * uWhole + .5) - 1;
  vec4 now = texelFetch(tNow, px, 0); bool moves = false, fresh = now.a > ${(MOVES * 1.6).toFixed(1)}; // fresh: moving print, which has to stay sharp
  vec3 sum = vec3(0.), square = vec3(0.), lo = vec3(9.), hi = vec3(-9.); float near = 1e9;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
    vec4 s = texelFetch(tNow, clamp(px + ivec2(i, j), ivec2(0), most), 0); vec3 c = calm(s.rgb);
    sum += c; square += c * c; lo = min(lo, c); hi = max(hi, c); if (s.a > 1600.) { moves = true; if (s.a > ${(MOVES * 1.6).toFixed(1)}) s.a -= ${MOVES}.; s.a = max(s.a > ${MOVES}. ? s.a - ${MOVES}. : s.a - ${MOVES / 2}., 1.5); }
    if (s.a > 1.4) near = min(near, s.a); // in front of the poster you stand only four metres away
  }
  vec2 slope = tipped(uCrop.xy + vUv * uCrop.zw, uTilt);
  if (near > 1e8) near = 1500.;
  float once = max(near + uMoved.y, 1.); // how far away this was a moment ago
  vec2 was = (level((slope * near + uMoved.xz) / once, uTiltPast) - uCropPast.xy) / uCropPast.zw;
  vec3 c = calm(now.rgb);
  if (was.x > 0. && was.y > 0. && was.x < 1. && was.y < 1.) {
    vec3 old = calm(past(was * uUsedPast));
    // Houses stand still: if the same thing was there before, at the same distance, its old colour is simply right.
    // Only for what moves, or was hidden a moment ago, the old colour has to fit in with its new neighbours.
    float then = texelFetch(tPast, ivec2(was * uUsedPast * uWhole), 0).a;
    bool same = !moves && then > 0. && abs(then - once) < once * .02 + .2 + abs(uMoved.y) * .1;
    if (!same) { vec3 mean = sum / 9., wide = sqrt(max(square / 9. - mean * mean, 0.)) * 1.35; old = clamp(old, max(lo, mean - wide), min(hi, mean + wide)); }
    c = mix(old, c, uShare < 1. ? (fresh ? .7 : same ? uShare * .6 : uShare * 1.3) : 1.);
  }
  gl_FragColor = vec4(back(c), moves ? -near : near);
}`;

const halton = (n, base) => { let f = 1, r = 0; for (; n > 0; n = Math.floor(n / base)) { f /= base; r += f * (n % base); } return r; };
const STEPS = Array.from({ length: 16 }, (_, i) => [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5]);

export function steady(renderer, buffer, city, crop, used, tilt) {
  const both = [buffer(2, 2), buffer(2, 2)], before = { tilt: new T.Vector2(1, 0), crop: new T.Vector4(0, 0, 1, 1), used: new T.Vector2(1, 1), eye: [0, 0, 0], fresh: true };
  const uniforms = { tNow: { value: city.texture }, tPast: { value: null }, uUsed: used, uUsedPast: { value: before.used }, uWhole: { value: new T.Vector2(1, 1) }, uCrop: crop, uCropPast: { value: before.crop }, uTilt: tilt, uTiltPast: { value: before.tilt }, uMoved: { value: new T.Vector3() }, uShare: { value: 1 } };
  const material = new T.ShaderMaterial({ vertexShader: FLAT, fragmentShader: MIX, uniforms, depthTest: false, depthWrite: false });
  let turn = 0;
  return {
    material,
    share: 0.1, // how much of each new picture goes in; 1 turns the mixing off
    // how far to the side this picture is taken, in pixels
    aside() { return this.share < 1 ? STEPS[turn % STEPS.length] : [0, 0]; },
    resize(w, h) { for (const b of both) b.setSize(w, h); uniforms.uWhole.value.set(w, h); before.fresh = true; },
    // Mixes the new picture with the old one and says where the result is.
    run(pass, eye, w, h) {
      const into = both[turn % 2], from = both[(turn + 1) % 2];
      uniforms.tPast.value = from.texture;
      uniforms.uMoved.value.set(...eye.map((v, k) => v - before.eye[k]));
      uniforms.uShare.value = before.fresh ? 1 : this.share;
      pass(into, w, h);
      before.crop.copy(crop.value); before.tilt.copy(tilt.value); before.used.copy(used.value); before.eye = eye; before.fresh = false;
      turn++;
      return into.texture;
    },
  };
}
