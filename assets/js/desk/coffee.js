// The paper cup on the desk. Click it and you drink: it comes up to your mouth and tips, the coffee stays level and gets
// less, and it goes back to its place. After three sips it is empty, and the next click brings a fresh one.
import * as T from "../../vendor/three.js";
import { cyl, glow, grain, group, interactive, paint, ring, seed, shadow, texture } from "./objects.js";

const PLACE = [-1.81, 0, 1.08];
// The inside of the cup: floor and rim, with the width of each.
const LOW = 0.02, HIGH = 0.488, NARROW = 0.137, WIDE = 0.19, LIP = 0.193;
const SIPS = [0.93, 0.62, 0.31, 0.025]; // how full it is before the first sip and after each one
const LABEL = ["Drink coffee", "Get a new coffee"];
const wallAt = (y) => NARROW + ((WIDE - NARROW) * (y - LOW)) / (HIGH - LOW);

// Many small drops spread evenly through the inside. The level is where the wanted share of them lies below it,
// whichever way the cup leans, so the amount of coffee stays right while it tips.
const DROPS = (() => {
  const all = [];
  for (let i = 0; all.length < 700; i++) {
    const at = (k) => (i * k) % 1, y = LOW + (HIGH - LOW) * at(0.754877666), r = WIDE * Math.sqrt(at(0.569840291)), a = i * 2.399963;
    if (r < wallAt(y)) all.push([r * Math.cos(a), y, r * Math.sin(a)]);
  }
  return all;
})();
const heights = new Float32Array(DROPS.length);
export function level(full, [x, y, z]) {
  DROPS.forEach((p, i) => (heights[i] = p[0] * x + p[1] * y + p[2] * z));
  heights.sort();
  const at = Math.min(Math.max(full, 0), 0.9999) * (heights.length - 1), i = Math.floor(at);
  return heights[i] + (heights[Math.min(i + 1, heights.length - 1)] - heights[i]) * (at - i);
}
// How far the cup has to tip (radians) until the coffee reaches your lips.
export function tip(full) {
  let low = 0, high = 1.75;
  for (let i = 0; i < 11; i++) {
    const a = (low + high) / 2, up = [0, Math.cos(a), -Math.sin(a)];
    if (level(full, up) > HIGH * up[1] + WIDE * up[2]) high = a;
    else low = a;
  }
  return high;
}

const SURFACE = {
  vertexShader: /* glsl */ `varying vec3 vIn, vEye; uniform mat4 uTurn; void main() { vIn = (uTurn * vec4(position, 1.)).xyz; vec4 p = modelViewMatrix * vec4(position, 1.); vEye = -p.xyz; gl_Position = projectionMatrix * p; }`,
  fragmentShader: /* glsl */ `
varying vec3 vIn, vEye; uniform vec3 uUp; uniform float uTime, uMove, uLight;
void main() {
  float wide = mix(${NARROW}, ${WIDE}, (vIn.y - ${LOW}) / ${(HIGH - LOW).toFixed(3)}), far = length(vIn.xz) / wide;
  if (far > 1. || vIn.y < ${LOW} || vIn.y > .4905) discard;
  float rings = sin(far * 26. - uTime * 11.) * .5 + sin(vIn.x * 61. + uTime * 8.) * sin(vIn.z * 53. - uTime * 6.);
  vec3 n = normalize(uUp + vec3(sin(vIn.x * 40. + uTime * 7.), 0., cos(vIn.z * 44. - uTime * 6.)) * .06 * uMove), eye = normalize(vEye);
  float graze = pow(1. - clamp(dot(n, eye), 0., 1.), 4.);
  vec3 c = mix(vec3(.0105, .0036, .0016), vec3(.046, .0165, .0055), smoothstep(.70, .98, far));
  c = mix(c, vec3(.17, .080, .032), smoothstep(.93, 1., far) * .8);
  c += vec3(.20, .105, .055) * (graze * .30 + .016 * uMove * max(rings, 0.));
  // the lamp glints on it
  vec2 spot = vIn.xz / wide - vec2(.34, -.42) - rings * .03 * uMove; c += vec3(1., .74, .46) * .34 * uLight * exp(-dot(spot, spot) * 34.);
  gl_FragColor = vec4(c, 1.);
}`,
};

const soft = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (x * (6 * x - 15) + 10); };
const part = (t, from, to) => soft((t - from) / (to - from));

export function coffee(scene) {
  // The stand keeps its shadow on the desk; the cup itself leaves it.
  const stand = group(scene, ...PLACE);
  stand.userData.loose = true;
  shadow(stand, 0, 0, 0.8, 0.66);
  const shade = stand.children.at(-1), dark = shade.material.opacity;
  shade.material = shade.material.clone();
  const cup = interactive(group(stand), "coffee", LABEL[0]);
  const wrap = texture(1536, 640, (c, w, h) => {
    c.fillStyle = "#183c83";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#fff5de";
    c.lineWidth = 9;
    for (const y of [48, 505]) {
      for (let x = 0; x < w; x += 96) {
        c.beginPath();
        c.moveTo(x, y + 77);
        c.lineTo(x, y);
        c.lineTo(x + 72, y);
        c.lineTo(x + 72, y + 53);
        c.lineTo(x + 48, y + 53);
        c.lineTo(x + 48, y + 24);
        c.lineTo(x + 24, y + 24);
        c.lineTo(x + 24, y + 77);
        c.lineTo(x + 96, y + 77);
        c.stroke();
      }
      c.fillStyle = "#ffb43d";
      c.fillRect(0, y - 19, w, 7);
      c.fillRect(0, y + 90, w, 7);
    }
    c.textAlign = "center";
    for (const x of [384, 1152]) {
      c.fillStyle = "#fff8e9";
      c.font = "bold 69px Georgia";
      c.fillText("WE ARE HAPPY", x, 226, 512);
      c.fillText("TO SERVE YOU", x, 306, 512);
      c.strokeStyle = c.fillStyle = "#ffbe36";
      c.lineWidth = 8;
      for (const cx of [x - 135, x, x + 135]) {
        c.beginPath();
        c.ellipse(cx + 42, 406, 18, 13, 0, 0, Math.PI * 2);
        c.stroke();
        c.beginPath();
        c.arc(cx, 392, 44, 0, Math.PI);
        c.fill();
        c.fillRect(cx - 55, 439, 110, 8);
        for (const line of [-18, 0, 18]) {
          c.beginPath();
          c.moveTo(cx + line, 382);
          c.bezierCurveTo(cx + line + 20, 365, cx + line - 20, 352, cx + line, 335);
          c.stroke();
        }
      }
    }
    grain(c, w, h, 30);
  });
  const paper = paint("#fff7e2", 0.76, 0), print = paint("#ffffff", 0.81, 0, { map: wrap }), carried = { value: 0 };
  paper.userData.carried = print.userData.carried = carried; // see bake.js
  const body = cyl(cup, 0, 0.251, 0, 0.195, 0.48, print, 0.141, true);
  body.rotation.y = -Math.PI * 0.44;
  cyl(cup, 0, 0.247, 0, 0.191, 0.475, paper, 0.136, true).material.side = T.DoubleSide;
  cyl(cup, 0, 0.014, 0, 0.137, 0.008, paper);
  ring(cup, 0, 0.491, 0, 0.193, 0.011, paper).rotation.x = Math.PI / 2;
  ring(cup, 0, 0.013, 0, 0.137, 0.01, paper).rotation.x = Math.PI / 2;

  const uniforms = { uUp: { value: new T.Vector3(0, 1, 0) }, uTime: { value: 0 }, uMove: { value: 0 }, uLight: { value: 1 }, uTurn: { value: new T.Matrix4() } };
  const surface = new T.Mesh(new T.PlaneGeometry(1.4, 1.4), new T.ShaderMaterial({ ...SURFACE, uniforms, side: T.DoubleSide }));
  surface.raycast = () => {};
  cup.add(surface);
  const steam = group(stand), wisps = Array.from({ length: 14 }, () => glow(steam, 0, 0, 0, 0.18, 0.26, "#ffe2bf", 0.05));

  // sips: how many are gone. doing: "" on the desk, "drink", "swap" (the empty one leaves, a full one comes) or "back".
  let sips = 0, full = SIPS[0], warm = 1, doing = "", clock = 0, from = SIPS[0], to = SIPS[0], lift = 0, lean = 0;
  const home = new T.Vector3(), flat = new T.Quaternion(), at = new T.Vector3(), turn = new T.Quaternion(), start = { at: new T.Vector3(), turn: new T.Quaternion(), full: 0 };
  const face = new T.Quaternion(), axis = new T.Vector3(1, 0, 0), side = new T.Quaternion(), v = new T.Vector3(), up = new T.Vector3(), before = new T.Vector3(), speed = new T.Vector3(), last = new T.Vector3(), slosh = new T.Vector2(), swing = new T.Vector2();
  const relabel = () => { cup.userData.label = LABEL[sips === SIPS.length - 1 ? 1 : 0]; };

  // Where the cup is when its rim touches your lips, tipped by `a`: the lips are at the lower edge of what you see.
  function atMouth(camera, a) {
    const tall = Math.tan((camera.fov * Math.PI) / 360), away = Math.max(0.78, 0.29 / (tall * camera.aspect));
    // The cup leans towards you, but it stays upright in the room: only your heading counts, not how far you look down.
    v.set(0, 0, -1).applyQuaternion(camera.quaternion); face.setFromAxisAngle(up.set(0, 1, 0), Math.atan2(-v.x, -v.z));
    side.setFromAxisAngle(axis, a); turn.copy(face).multiply(side);
    at.set(0, -tall * away * 0.86, -away).applyMatrix4(camera.matrixWorld).sub(stand.position);
    return at.sub(v.set(0, HIGH, LIP).applyQuaternion(turn));
  }
  // Just below the lower edge of the view, to the left: from there a fresh cup comes.
  const below = (camera) => at.set(-0.62, -Math.tan((camera.fov * Math.PI) / 360) * 1.9 - 0.75, -1.9).applyMatrix4(camera.matrixWorld).sub(stand.position);

  function drink(still = false) {
    if (doing) return;
    const empty = sips === SIPS.length - 1;
    sips = empty ? 0 : sips + 1;
    from = full; to = SIPS[sips];
    if (still) { full = to; warm = 1 - sips / (SIPS.length - 1); return relabel(); }
    doing = empty ? "swap" : "drink"; clock = 0;
  }
  // t: the room's clock, dt: seconds, camera: your eyes, moving: you are on your way somewhere else.
  function frame(t, dt, camera, moving = false, still = false) {
    if (doing && still) { full = to; doing = ""; cup.position.copy(home); cup.quaternion.copy(flat); lift = lean = 0; relabel(); }
    if (moving && (doing === "drink" || doing === "swap")) { start.at.copy(cup.position); start.turn.copy(cup.quaternion); start.full = full; doing = "back"; clock = 0; }
    clock += dt; before.copy(cup.position); if (doing) camera.updateMatrixWorld();
    if (doing === "drink") {
      // Up, tip, two swallows, tip back, down.
      const rise = part(clock, 0, 0.95), fall = part(clock, 2.75, 3.7), near = rise * (1 - fall), gone = part(clock, 1.35, 2.35);
      full = from + (to - from) * (gone + 0.035 * Math.sin(gone * 2 * Math.PI * 2));
      lean = tip(full) * part(clock, 0.62, 1.32) * (1 - part(clock, 2.4, 3.0));
      cup.position.copy(home).lerp(atMouth(camera, lean), near); cup.position.y += 0.16 * Math.sin(Math.PI * near);
      cup.quaternion.copy(flat).slerp(turn, near); lift = near;
      if (clock > 3.7) { doing = ""; full = to; relabel(); }
    } else if (doing === "swap") {
      const away = clock < 0.9 ? part(clock, 0, 0.9) : 1 - part(clock, 1.05, 2.0);
      if (clock >= 0.9 && full !== SIPS[0]) { full = SIPS[0]; warm = 0; relabel(); }
      cup.position.copy(home).lerp(below(camera), away); cup.position.y += 0.3 * Math.sin(Math.PI * away); lift = away; lean = 0;
      if (clock > 2.0) { doing = ""; cup.position.copy(home); }
    } else if (doing === "back") {
      const q = part(clock, 0, 0.6); full = start.full + (to - start.full) * q;
      cup.position.copy(start.at).lerp(home, q); cup.quaternion.copy(start.turn).slerp(flat, q); lift = 1 - q; lean = 0;
      if (clock > 0.6) { doing = ""; full = to; lift = 0; relabel(); }
    }
    if (!doing) { cup.position.copy(home); cup.quaternion.copy(flat); lift = 0; }
    // It swings a little when the cup starts and stops.
    if (dt > 0) {
      speed.copy(cup.position).sub(before).divideScalar(Math.max(dt, 0.004)); last.sub(speed).divideScalar(Math.max(dt, 0.004)); const step = Math.min(dt, 0.033);
      swing.x += (Math.min(14, Math.max(-14, last.x)) * 0.5 - slosh.x * 210 - swing.x * 5.5) * step; swing.y += (Math.min(14, Math.max(-14, last.z)) * 0.5 - slosh.y * 210 - swing.y * 5.5) * step;
      slosh.x += swing.x * step; slosh.y += swing.y * step; slosh.clampLength(0, 0.16); last.copy(speed);
    }
    const calm = still ? 0 : 1 - 0.85 * part(lean, 0.05, 0.4);
    // Which way is up, seen from inside the cup.
    up.set(slosh.x * calm, 1, slosh.y * calm).normalize().applyQuaternion(side.copy(cup.quaternion).invert());
    surface.visible = full > 0.004; uniforms.uTime.value = t; uniforms.uMove.value = still ? 0 : Math.min(1, slosh.length() * 14 + lift * 0.3);
    surface.quaternion.setFromUnitVectors(v.set(0, 0, 1), up); surface.position.copy(up).multiplyScalar(level(full, up.toArray())); surface.updateMatrix(); uniforms.uTurn.value.copy(surface.matrix); uniforms.uUp.value.copy(up).applyQuaternion(cup.quaternion).transformDirection(camera.matrixWorldInverse);
    carried.value = Math.min(1, lift * 1.6);
    shade.material.opacity = dark * (1 - 0.92 * Math.min(1, lift * 2.2));

    // Steam rises straight up from wherever the cup is, less from a cup that is nearly empty.
    warm += ((sips === SIPS.length - 1 || full < 0.05 ? 0 : 0.35 + 0.65 * full) - warm) * (1 - Math.exp(-dt * 1.4));
    steam.position.copy(cup.position); steam.position.y += 0.02 + 0.45 * full; steam.visible = warm > 0.02;
    const thin = warm * (1 - 0.8 * lift);
    wisps.forEach((w, i) => {
      const f = (t * 0.48 + i / wisps.length) % 1;
      w.position.set(Math.cos(6 * f - t) * 0.04 + Math.sin(i * 7) * 0.04, 0.45 * f, 0.024 * Math.cos(i));
      w.material.opacity = 0.056 * Math.sin(Math.PI * f) * thin;
    });
  }
  return { drink, frame, get full() { return full; }, get busy() { return doing; } };
}
