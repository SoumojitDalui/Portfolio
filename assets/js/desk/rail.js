// The monorail behind the front blocks. The track itself is part of the recorded city, the trains are live.
import * as T from "../../vendor/three.js";
import { COMMON, MOVES, SPARK } from "./night.js?v=city-1";

// The same line as in the 3D model: it crosses the whole view, a little closer on the right.
const TRACK = 88, along = (x) => 199 - 0.07 * x, END = 300, CARS = 5, LONG = 21, GAP = 0.9, HIGH = 7.4;
const FULL = CARS * LONG + (CARS - 1) * GAP;

const TRAIN = {
  vertexShader: /* glsl */ `
attribute vec3 aLocal; uniform float uHead, uWay; varying vec3 vLocal, vAt;
void main() {
  // aLocal: metres behind the nose, up, and how far back a point lies (0 the side we see).
  float x = uHead - uWay * position.x; vLocal = aLocal;
  vAt = vec3(x, 199. - .07 * x + position.y, ${TRACK}.6 + position.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.);
}`,
  fragmentShader: COMMON + /* glsl */ `
varying vec3 vLocal, vAt; uniform vec3 uLine; uniform float uSeed;
void main() {
  float car = floor(vLocal.x / ${(LONG + GAP).toFixed(1)}), at = vLocal.x - car * ${(LONG + GAP).toFixed(1)}, up = vLocal.y / ${HIGH.toFixed(1)};
  vec3 c = vec3(.045, .050, .062) + vec3(.09, .11, .16) * smoothstep(.72, 1., up) + uLine * .035;
  // One long row of windows with people in front of the light, doors in between.
  float row = smoothstep(.40, .43, up) * smoothstep(.78, .75, up), door = step(abs(abs(at - ${(LONG / 2).toFixed(1)}) - 4.4), .9);
  float post = smoothstep(.10, .16, abs(fract(at / 1.9) - .5) * 1.9 - .02 * door), nose = smoothstep(1.2, 4.5, vLocal.x) * smoothstep(1.2, 4.5, ${FULL.toFixed(1)} - vLocal.x);
  float who = noise(vec2(vLocal.x * 1.25 + uSeed * 31., 3.)), body = smoothstep(.02, -.02, up - .44 - .22 * smoothstep(.45, .8, who));
  vec3 inside_ = mix(vec3(1., .80, .52), vec3(.62, .86, 1.), step(.55, hash(vec2(car, uSeed)))) * 1.55;
  c = mix(c, inside_ * (1. - .78 * body), row * post * nose);
  c = mix(c, inside_ * .8, step(.10, up) * step(up, .40) * door * step(.35, abs(at - floor(at)))* .25);
  // The colour of the line: a bright band under the windows and a thin one along the roof.
  c += uLine * (1.9 * smoothstep(.045, .0, abs(up - .22)) + .8 * smoothstep(.03, .0, abs(up - .94)));
  c = mix(vec3(.004), c, step(at, ${LONG.toFixed(1)}));
  // Lamps: white in front, red at the back.
  c += vec3(1., .94, .84) * 7. * smoothstep(1.6, .2, vLocal.x) * smoothstep(.16, .06, abs(up - .30));
  c += vec3(1., .04, .03) * 4. * smoothstep(1.6, .2, ${FULL.toFixed(1)} - vLocal.x) * smoothstep(.16, .06, abs(up - .30));
  gl_FragColor = vec4(air(c, vAt.y - cameraPosition.y), vAt.y - cameraPosition.y + ${MOVES}.);
}`,
};
// The light the train throws on the track and into the air around it.
const HALO = {
  vertexShader: /* glsl */ `
uniform float uHead, uWay; varying vec2 vFace; varying float vFar;
void main() {
  float x = uHead - uWay * (position.x * ${(FULL / 2 + 16).toFixed(1)} + ${(FULL / 2).toFixed(1)}); vFace = position.xy; vFar = 199. - .07 * x - 4. - cameraPosition.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(x, vFar + cameraPosition.y, ${TRACK}. + 2.2 + position.y * 11., 1.);
}`,
  fragmentShader: COMMON + /* glsl */ `
varying vec2 vFace; varying float vFar; uniform vec3 uLine;
void main() {
  float a = exp(-vFace.y * vFace.y * 7.) * smoothstep(1., .82, abs(vFace.x)) * smoothstep(1., .5, abs(vFace.y));
  gl_FragColor = vec4((uLine * .10 + vec3(.05, .035, .025)) * a * (1. - weather(vFar)), 0.);
}`,
};

function shape() {
  const place = [], local = [], index = [];
  // Seen from the front: a flat side, a roof that leans back, and a nose cut at a slant at both ends.
  const rows = [[0.7, 0], [0, 0.6], [0, HIGH * 0.8], [0.9, HIGH]], cuts = [0, 1.2, 4.6];
  for (let c = 0; c < CARS; c++) {
    const from = c * (LONG + GAP), xs = [];
    for (let i = 0; i <= 8; i++) xs.push(from + (LONG * i) / 8);
    if (!c) xs.splice(1, 0, ...cuts.slice(1).map((v) => v * 0.4));
    if (c === CARS - 1) xs.splice(xs.length - 1, 0, ...cuts.slice(1).reverse().map((v) => FULL - v * 0.4));
    if (c < CARS - 1) xs.push(from + LONG + GAP); // the dark joint
    xs.sort((a, b) => a - b);
    const start = place.length / 3;
    for (const x of xs) {
      const tip = Math.min(1, Math.max(0, Math.min(x, FULL - x) / 4.6)), low = Math.sqrt(1 - (1 - tip) ** 2), joint = c < CARS - 1 && x > from + LONG + 0.1 ? 0.92 : 1;
      for (const [back, z] of rows) { const up = z * (z > 1 ? 0.36 + 0.64 * low : 1) * joint; place.push(x, back - 2.6, up); local.push(x, up, back); }
    }
    for (let i = 0; i + 1 < xs.length; i++) for (let k = 0; k + 1 < rows.length; k++) { const a = start + i * rows.length + k, b = a + rows.length; index.push(a, b, b + 1, a, b + 1, a + 1); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(place, 3));
  g.setAttribute("aLocal", new T.Float32BufferAttribute(local, 3));
  g.setIndex(index);
  return g;
}

export function monorail({ put, main, shared }) {
  const geometry = shape(), glow = new T.PlaneGeometry(2, 2);
  // Two trains, one each way. They never meet at the same spot on screen for long, and there is always a pause between them.
  const trains = [[1, [1, 0.03, 0.34], 0], [-1, [0.02, 0.72, 1], 0.5]].map(([way, line, late], n) => {
    const uniforms = { ...shared, uHead: { value: 0 }, uWay: { value: way }, uLine: { value: new T.Vector3(...line) }, uSeed: { value: n * 0.37 + 0.1 } };
    const body = put(main, new T.Mesh(geometry, new T.ShaderMaterial({ ...TRAIN, side: T.DoubleSide, uniforms })), 0, "cars");
    const halo = put(main, new T.Mesh(glow, new T.ShaderMaterial({ ...HALO, ...SPARK, side: T.DoubleSide, uniforms })), 12, "glow");
    return { way, late, uniforms, body, halo };
  });
  const ROUND = 20, SPEED = 85; // seconds from one train to the next on the same track, metres a second
  return {
    along,
    frame(t) {
      for (const q of trains) {
        const s = (((t / ROUND + q.late + 0.12) % 1) + 1) % 1 * ROUND * SPEED - END; // metres from the left end
        q.body.visible = q.halo.visible = s < END + FULL;
        q.uniforms.uHead.value = q.way * s;
      }
    },
  };
}
