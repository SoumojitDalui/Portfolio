// Figures of light, as tall as houses. The Statue of Liberty between the towers, a player or a guitar
// on the arena roof (whatever plays there), a waving hand, a slice of pizza. Bright along every edge, frosted in the middle, cut into fine lines,
// and dissolving into those lines towards the feet, where the projector is.
import * as T from "../../vendor/three.js";
import { COMMON, TURN, MOVES, unpackShape } from "./night.js?v=city-1";

// The light of a hologram. Needs vAt (place), n (direction), tBlur and uTint. uLive: 1 for one that can be clicked, whose
// light flickers and whose lines climb; 0 for scenery, whose light stands still.
export const LIGHT = /* glsl */ `
uniform sampler2D tBlur; uniform vec3 uTint; uniform float uLive; uniform vec4 uLines; // uLines: metres per line, foot, height, strength
vec4 made_of_light(vec3 at, vec3 n, vec3 own) {
  vec3 look = normalize(at - cameraPosition);
  float edge = 1. - abs(dot(look, n)), up = (at.z - uLines.y) / uLines.z, alive = uMove * uLive, row = at.z / uLines.x - uTime * .5 * alive, fine = smoothstep(.55, .25, fwidth(at.z / uLines.x));
  // Towards the feet the lines get thinner until nothing is left.
  float there = smoothstep(-.02, .26, up), wave = abs(fract(row) - .5) * 2.;
  if (there < .995 && wave > there * 1.15) discard;
  float lines = mix(.80, .58 + .42 * smoothstep(.75, .45, wave), fine), climb = fract(up * .7 - uTime * .11 * alive) - .5;
  float hum = 1. + alive * (.35 * exp(-climb * climb * 160.) + .10 * (noise(vec2(uTime * 6., uLines.y)) - .5));
  vec3 lit = own * (.30 + .55 * max(dot(n, normalize(vec3(-.35, -.75, .55))), 0.)) + uTint * (.05 + 1.25 * pow(edge, 1.7));
  vec3 behind = texture2D(tBlur, gl_FragCoord.xy / uView).rgb;
  float ahead = at.y - cameraPosition.y;
  return vec4(air(lit * lines * hum * uLines.w, ahead) + behind * .55, ahead + ${MOVES}.);
}`;

const FIGURE = {
  vertexShader: TURN + /* glsl */ `
attribute vec4 aData; uniform vec4 uStand, uLines; uniform float uTurn, uSway;
varying vec3 vAt, vNormal, vOwn, vRest;
void main() {
  vec3 p = position * 1.5, n = normal; p.z -= uStand.w; vRest = p; vOwn = pow(aData.rgb / 255., vec3(2.2));
  // The hand waves from the wrist.
  float c = cos(uSway), s = sin(uSway); p.xz = vec2(c * p.x + s * p.z, c * p.z - s * p.x); n.xz = vec2(c * n.x + s * n.z, c * n.z - s * n.x);
  vAt = turned(p, uTurn) * uLines.z + uStand.xyz; vNormal = turned(n, uTurn);
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.);
}`,
  fragmentShader: COMMON + LIGHT + /* glsl */ `
varying vec3 vAt, vNormal, vOwn, vRest; uniform float uPizza; uniform vec3 uWash;
void main() {
  vec3 own = vOwn * uWash;
  if (uPizza > .5) {
    // New York's finest: a dark crust, sauce along it, cheese with bubbles, five slices of pepperoni.
    float wide = .30 * vRest.z / .86, crust = smoothstep(.80, .84, vRest.z), bubbles = noise(vRest.xz * 26.);
    own = mix(vec3(1., .50, .07), vec3(1., .72, .25), smoothstep(.45, .8, bubbles));
    own = mix(own, vec3(.75, .07, .02), smoothstep(.70, .76, vRest.z) * (1. - crust) + smoothstep(wide - .045, wide - .01, abs(vRest.x)) * (1. - crust) * .8);
    own = mix(own, mix(vec3(.75, .30, .07), vec3(.30, .09, .02), smoothstep(.5, .75, noise(vRest.xz * 14. + 7.))), crust);
    const vec2 MEAT[6] = vec2[6](vec2(-.13, .67), vec2(.09, .70), vec2(.0, .52), vec2(.10, .47), vec2(-.055, .37), vec2(.02, .21));
    for (int i = 0; i < 6; i++) { float d = length(vRest.xz - MEAT[i]); own = mix(own, mix(vec3(.80, .05, .02), vec3(.30, .01, .005), smoothstep(.045, .062, d)), smoothstep(.066, .060, d)); }
    own *= 1.5;
  }
  gl_FragColor = made_of_light(vAt, normalize(vNormal), own);
}`,
};

// Where they stand: place, height in metres, colour, how they move. `low` is the part of the shape that was cut off.
const CAST = {
  "statue-of-liberty": { at: [-118, 446, 145], high: 212, low: 0.4, tint: [0.05, 0.72, 0.66], line: 2.6, power: 0.95, turn: (t) => 0.12 * Math.sin(t * 0.06) },
  "basketball-player-dunking": { on: "basketball", at: [67, 83, 44.2], high: 17, tint: [1, 0.3, 0.06], line: 0.34, power: 1.0, turn: (t) => 0.15 + 0.55 * Math.sin(t * 0.22) },
  "electric-guitar": { on: "music", at: [67, 83, 44.2], high: 18, tint: [1, 0.1, 0.42], line: 0.34, power: 1.25, turn: (t) => 0.1 + 0.5 * Math.sin(t * 0.26), sway: (t) => 0.2 + 0.07 * Math.sin(t * 1.1) },
  // The hand stands on the Contact sign and belongs to it, so it flickers with it.
  "robot-hand": { live: 1, at: [-28.75, 79.2, 20.1], high: 5.4, tint: [0.34, 1, 0.1], line: 0.17, power: 1.05, wash: [0.22, 0.55, 0.2], turn: () => 0, sway: (t) => 0.32 * Math.sin(t * 3.4) * Math.max(0, Math.sin(t * 0.55)) },
  "cheese-pizza-slice": { at: [38.15, 49.4, 10.2], high: 6.6, tint: [0.5, 0.1, 0.02], line: 0.2, power: 1.5, turn: (t) => 0.1 + 0.45 * Math.sin(t * 0.5) },
};

// tonight: what is on at the arena, "music", "basketball" or nothing of the two (garden.js).
export function figures({ put, main, shared, info, bin, blur, tonight = "", places = {} }) {
  const all = info.figs.filter((f) => CAST[f.name] && (CAST[f.name].on ?? tonight) === tonight).map((f) => {
    const c = { ...CAST[f.name], ...places[f.name] }, stand = new T.Vector4(...c.at, c.low ?? 0), turn = { value: 0 }, sway = { value: 0 };
    put(main, new T.Mesh(unpackShape(bin, f.lod), new T.ShaderMaterial({ ...FIGURE, side: T.DoubleSide, uniforms: {
      ...shared, tBlur: { value: blur }, uLive: { value: c.live ?? 0 }, uTint: { value: new T.Vector3(...c.tint) }, uLines: { value: new T.Vector4(c.line, c.at[2], c.high, c.power) }, uStand: { value: stand }, uWash: { value: new T.Vector3(...(c.wash ?? [1, 1, 1])) }, uPizza: { value: f.name.includes("pizza") ? 1 : 0 }, uTurn: turn, uSway: sway } })), 9, "sign");
    return { c, turn, sway };
  });
  return { frame(t) { for (const { c, turn, sway } of all) { turn.value = c.turn(t); sway.value = c.sway?.(t) ?? 0; } } };
}
