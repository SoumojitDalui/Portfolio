// Draws up to a thousand moving people cheaply. Every body has three levels of detail and
// thirteen bones. All poses are worked out once and kept in a picture of numbers, and the graphics card
// looks up the right row for each person, so nobody costs the processor more than twelve numbers a frame.
import * as T from "../../vendor/three.js";
import { COMMON, TURN, OVER, MOVES, GL, unpackShape, slots, sent } from "./night.js?v=city-1";
import { CLIPS, ROW, WIDE, library } from "./poses.js?v=city-1";
import { DANCERS, ROBOTS, dress } from "./cast.js?v=city-1";
import { closeups, LAMPS, NEAR } from "./closeup.js?v=city-1";

const SKIN = {
  vertexShader: TURN + /* glsl */ `
precision highp sampler2D;
attribute vec2 aUv; attribute vec4 aData, aPlace, aPose, aTop, aBottom; attribute float aTone;
uniform sampler2D tPose; uniform vec4 uCell;
varying vec3 vAt, vNormal, vRest; varying vec2 vUvs; varying vec4 vCloth; varying float vTone, vSkin; flat varying ivec2 vMetal; varying float vLimb;
void bone(float row, float n, float w, vec4 p, vec3 d, inout vec3 at, inout vec3 to) {
  int e = int(row + .5), x = (e % ${ROW}) * 39 + int(n + .5) * 3, y = e / ${ROW};
  vec4 a = texelFetch(tPose, ivec2(x, y), 0), b = texelFetch(tPose, ivec2(x + 1, y), 0), c = texelFetch(tPose, ivec2(x + 2, y), 0);
  at += w * vec3(dot(a, p), dot(b, p), dot(c, p)); to += w * vec3(dot(a.xyz, d), dot(b.xyz, d), dot(c.xyz, d));
}
void main() {
  vec4 p = vec4(position * 1.5, 1.); vec3 at = vec3(0.), to = vec3(0.); float w = aData.z / 255.;
  if (aPose.z > .01) { bone(aPose.x, aData.x, w * aPose.z, p, normal, at, to); if (w < .995) bone(aPose.x, aData.y, (1. - w) * aPose.z, p, normal, at, to); }
  if (aPose.z < .99) { bone(aPose.y, aData.x, w * (1. - aPose.z), p, normal, at, to); if (w < .995) bone(aPose.y, aData.y, (1. - w) * (1. - aPose.z), p, normal, at, to); }
  at.xy *= aBottom.w; vTone = aTone; vRest = p.xyz;
  // The skin number also carries which limbs are chrome and the colour of the light: skin + 2 x limbs + 256 x colour.
  float pack = aTop.w, shade = floor(pack / 256.); pack -= shade * 256.; float parts = floor(pack / 2.); vSkin = pack - parts * 2.; vMetal = ivec2(int(parts + .5), int(shade + .5));
  int own = int((w > .5 ? aData.x : aData.y) + .5); vLimb = own == 3 || own == 4 ? 1. : own == 5 || own == 6 ? 2. : own == 7 || own == 8 || own == 11 ? 4. : own == 9 || own == 10 || own == 12 ? 8. : own == 2 ? 16. : 0.;
  vLimb = (int(vLimb + .5) & vMetal.x) != 0 ? 1. : 0.;
  vCloth = aData.w < .5 ? vec4(-1., 0., 0., 1.) : aData.w < 1.5 ? vec4(aTop.rgb, 1.) : vec4(aBottom.rgb, 1.);
  vUvs = (uCell.xy + aUv) * uCell.zw;
  vAt = turned(at * aPose.w, aPlace.w) + aPlace.xyz; vNormal = turned(to, aPlace.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.);
}`,
  fragmentShader: COMMON + LAMPS + /* glsl */ `
varying vec3 vAt, vNormal, vRest; varying vec2 vUvs; varying vec4 vCloth; varying float vTone, vSkin; flat varying ivec2 vMetal; varying float vLimb;
uniform sampler2D tSheet; uniform float uRobot;
void main() {
  vec3 skin_ = pow(texture2D(tSheet, vUvs).rgb, vec3(2.2)), own = skin_, n = normalize(vNormal), lamp = vec3(0.); float metal = 0.;
  // New clothes keep the folds and shadows of the old ones.
  if (vCloth.r >= 0.) own = vCloth.rgb * (.45 + .55 * clamp(dot(own, vec3(.2126, .7152, .0722)) / vTone, .2, 2.2));
  else if (vSkin > 0.) { float s = smoothstep(.18, .42, (own.r - own.b) / (own.r + .02)) * smoothstep(.10, .24, own.r); own *= mix(vec3(1.), mix(vec3(.88, .76, .68), vec3(.30, .185, .135), vSkin), s); }
  if (uRobot > .5) {
    // Machines: lacquer that mirrors, and whatever is painted bright blue, red or orange is a lamp.
    float most = max(own.r, max(own.g, own.b)), least = min(own.r, min(own.g, own.b)); lamp = own * smoothstep(.10, .34, most - least) * smoothstep(.35, .8, most) * 3.4; metal = .42;
  } else if (vMetal.x > 0) {
    if (vLimb > .5 && (vRest.z < .84 || skin_.r > skin_.b * 1.15)) {
      // Chrome: the folds of the scan become plates, dark seams run round the limb.
      float plate = fract(vRest.z * 21.), seam = smoothstep(.10, .03, min(plate, 1. - plate)); float l = clamp(dot(skin_, vec3(.2126, .7152, .0722)) / vTone, .3, 1.8);
      own = vec3(.40, .42, .46) * (.55 + .35 * l) * (1. - .85 * seam); metal = 1. - .6 * seam;
    }
    bool front = vNormal.y < 9. && vRest.y < .0; vec3 shine = LAMPS_[vMetal.y & 3];
    if ((vMetal.x & 32) != 0 && abs(vRest.z - .934) < .0125 && vRest.y < .015) lamp = shine * 2.6;
    if ((vMetal.x & 64) != 0 && vRest.z > .925 + max(0., -vRest.y) * .5 && skin_.r < skin_.b * 1.5 + .05) { own = shine * (.25 + .5 * dot(skin_, vec3(.33))); lamp = shine * .16; }
  }
  bool in_ = upstairs(vAt);
  vec3 light = in_ ? clubLight(vAt, n) : lightAt(vAt, n) * 1.2;
  vec3 look = normalize(vAt - cameraPosition);
  // A thin bright edge from the lights behind, as on any wet night.
  light += (in_ ? uShow * .8 : lightAt(vAt, look)) * pow(1. - clamp(-dot(look, n), 0., 1.), 3.) * .9;
  vec3 col = own * light + lamp;
  if (metal > 0.) { vec3 back = reflect(look, n), seen = in_ ? clubLight(vAt, back) : lightAt(vAt, back) * 1.3; float edge = pow(1. - clamp(-dot(look, n), 0., 1.), 3.); col += seen * metal * (.22 + .5 * edge) * mix(vec3(1.), own * 1.8 + .15, .5); }
  gl_FragColor = vec4(air(col, vAt.y - cameraPosition.y), vAt.y - cameraPosition.y + ${MOVES}.);
}`,
};
const SHADOW = {
  vertexShader: /* glsl */ `
attribute vec4 aPlace; varying vec2 vFace;
void main() { vFace = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(aPlace.xyz + vec3(position.xy * aPlace.w, .03), 1.); }`,
  fragmentShader: /* glsl */ `varying vec2 vFace; void main() { gl_FragColor = vec4(0., 0., 0., exp(-dot(vFace, vFace) * 4.5) * .62); }`,
};

const BEATS = { dj: 8, sing: 8 }; // how many beats one round of a clip lasts; the others take four
export function bodies({ put, scene, shared, info, bin, sheet, small, most, file, unzip, picture }) {
  const names = info.people.map((p) => p.name), wear = (n) => (names.includes(n) ? names.indexOf(n) : 0);
  const PLAY = ["dj", "sing", "guitar", "bass", "drums", "keys"], DANCE = ["dance1", "dance2", "dance3", "dance4"];
  const book = library(info.people, (m) => m.arms === "dog" || m.arms === "roll" ? ["walk", "stand"] : ["walk", "stand", "sit", ...(DANCERS.includes(m.name) || m.star ? [...DANCE, ...PLAY] : [])]);
  const poses = Object.assign(new T.DataTexture(book.data, WIDE, book.high, GL.RGBA, GL.FLOAT), { minFilter: GL.NEAREST, magFilter: GL.NEAREST, generateMipmaps: false, needsUpdate: true });
  const [cols, rows] = info.peopleSheet, room = Math.ceil((most / names.length) * 3) + 12;
  const sets = info.people.map((model) => {
    const bright = [0, 1].map((k) => { const [r, g, b] = model.tone.slice(k * 3).map((v) => Math.max(0, v) ** 2.2); return Math.max(0.004, 0.2126 * r + 0.7152 * g + 0.0722 * b); });
    const material = new T.ShaderMaterial({ ...SKIN, side: T.DoubleSide, uniforms: { ...shared, uRobot: { value: ROBOTS[model.name] ? 1 : 0 }, tSheet: { value: model.sheet ?? sheet }, tPose: { value: poses }, uCell: { value: model.sheet ? new T.Vector4(0, 0, 1, 1) : new T.Vector4(model.cell % cols, Math.floor(model.cell / cols), 1 / cols, 1 / rows) } } });
    const levels = model.lod.map((lod) => {
      const geometry = unpackShape(model.bin ?? bin, lod), data = geometry.attributes.aData.array, tone = new Float32Array(lod.count);
      for (let i = 0; i < lod.count; i++) tone[i] = bright[data[i * 4 + 3] === 2 ? 1 : 0];
      geometry.setAttribute("aTone", new T.BufferAttribute(tone, 1));
      const rowsOf = slots(geometry, ["aPlace", "aPose", "aTop", "aBottom"], room), mesh = put(scene, new T.InstancedMesh(geometry, material, room), 1, "cars");
      mesh.count = 0;
      return { mesh, rows: rowsOf };
    });
    while (levels.length < 3) levels.push(levels[0]);
    return levels;
  });
  const flat = new T.PlaneGeometry(2, 2), [dark] = slots(flat, ["aPlace"], most), shadows = put(scene, new T.InstancedMesh(flat, new T.ShaderMaterial({ ...SHADOW, ...OVER, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), most), 3);
  const FAR = small ? [30, 78] : [54, 120], close = closeups({ put, scene, shared, poses, names, robots: ROBOTS, small, file, unzip, picture });

  // Which body somebody has: some take an umbrella when it rains.
  const body = (p, w, raining) => (raining && w.wet && p.does !== "sit" && !w.star && p.z < 9 ? (w.wetId ??= wear(w.wet)) : (w.id ??= wear(w.body)));
  // people: { x, y, z, a, does, step, v, look } and, for somebody special, their own `wears`.
  // eye: how high the camera hangs, and the stop it is flying to or somebody points at.
  function draw(people, t, beats, view, raining, dt = 0, goal = null) {
    for (const set of sets) for (const lod of set) lod.mesh.count = 0;
    for (const set of close.ready.values()) set.mesh.count = 0;
    // Whoever is in the picture comes first, then who may walk into it. A stop high above the street needs nobody.
    close.look(dt, function* () {
      const wide = Math.max(-view.l, view.r), eyes = [[view.x, view.y, view.z, view.b]];
      if (goal && goal[2] < 5) eyes.unshift([...goal, -9]);
      for (const p of people) for (const [x, y, z, low] of eyes) {
        const ahead = p.y - y, far = Math.hypot(p.x - x, ahead, p.z - z), aside = Math.abs(p.x - x) / Math.max(ahead, 0.1);
        if (p.wears && !p.wears.star && far < NEAR + 4 && ahead > -3 && (p.z + 2 - z) / Math.max(ahead, 1) > low - 0.1) yield [body(p, p.wears, raining), far + (aside > wide + 0.12 ? 14 : 0)];
      }
    });
    let n = 0;
    for (const p of people) {
      const w = (p.wears ??= dress(p.look, p.does)), ahead = p.y - view.y, slope = (p.x - view.x) / ahead, edge = 0.9 / ahead;
      if (ahead < 1 || slope < view.l - edge || slope > view.r + edge || (p.z - view.z) / ahead > view.u || (p.z + 2 - view.z) / ahead < view.b) continue;
      const who = body(p, w, raining), far = Math.hypot(p.x - view.x, ahead), fine = far < NEAR && Math.abs(p.z - view.z) < NEAR && !p.rough && !w.star ? close.ready.get(who) : null;
      const { mesh, rows: r } = fine && fine.mesh.count < fine.room ? fine : sets[who][p.rough ? 2 : far < FAR[0] ? 0 : far < FAR[1] ? 1 : 2], k = mesh.count;
      if (k >= room) continue;
      mesh.count++;
      p.stride ??= (book.stride[who] ?? 0) * w.height || 1.42; // so that no foot slides
      const moves = p.does === "walk", stiff = NEVER_SITS.test(w.body), clip = moves || (stiff && p.does === "sit") ? "stand" : p.does, music = !["walk", "stand", "sit"].includes(clip);
      const f = music ? (beats + (p.late ?? 0)) / (BEATS[clip] ?? 4) : t / 7 + p.step, mix = moves ? Math.min(1, p.v / 0.7) : 0;
      r[0].setXYZW(k, p.x, p.y, p.z, p.a);
      r[1].setXYZW(k, mix > 0 ? book.find(who, "walk", p.step * (stiff ? 2.1 : 1)) : 0, book.find(who, clip, f), mix, w.height);
      r[2].setXYZW(k, ...(w.top ?? NONE), Math.min(w.skin ?? 0, 0.99) + 2 * (w.metal ?? 0) + 256 * Math.floor((w.light ?? 0) * 4));
      r[3].setXYZW(k, ...(w.bottom ?? NONE), w.width ?? 1);
      if (ahead < 140 && n < most) dark.setXYZW(n++, p.x, p.y, p.z, 0.46);
      // Close by, each foot has a shadow of its own, smaller while the foot is in the air.
      if (r === fine?.rows && info.people[who].j.toeL && n + 3 < most) {
        const [c, s] = [Math.cos(p.a), Math.sin(p.a)];
        dark.setXYZW(n++, p.x, p.y, p.z, 0.85);
        for (const [bone, side] of [[11, "L"], [12, "R"]]) {
          const [fx, fy, fz] = book.place(r[1].getX(k), r[1].getY(k), mix, bone, info.people[who].j["toe" + side]), x = fx * w.height * (w.width ?? 1), y = (fy + 0.05) * w.height * (w.width ?? 1);
          dark.setXYZW(n++, p.x + c * x - s * y, p.y + s * x + c * y, p.z, 0.3 * Math.max(0.35, 1 - fz * 5));
        }
      }
    }
    for (const set of sets) for (const lod of set) if (lod.mesh.count) sent(lod.rows, lod.mesh.count);
    for (const { mesh, rows } of close.ready.values()) if (mesh.count) sent(rows, mesh.count);
    shadows.count = n;
    sent([dark], n);
  }
  return { draw, names, close, clips: Object.keys(CLIPS) };
}
const NONE = [-1, -1, -1], NEVER_SITS = /robot-dog|service-robot/;
