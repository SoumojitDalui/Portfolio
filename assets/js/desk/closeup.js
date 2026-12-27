// People from close by. From the window everybody is a few hundred triangles, but at a stop they walk past
// right in front of you. So whoever comes that near gets a finer body: 8,000 triangles, four bones for each point, a sharp
// picture with soft shadows in it, and a second picture with the folds (red, green) and how much it shines (blue).
// Each one is a small file of its own, fetched when you point at a stop or fly there, and forgotten when nobody needs it.
import * as T from "../../vendor/three.js";
import { SCREEN } from "./fronts.js?v=city-1";
import { COMMON, TURN, MOVES, slots } from "./night.js?v=city-1";
import { ROW } from "./poses.js?v=city-1";

// What the neon in hair and glasses looks like
export const LAMPS = `const vec3 LAMPS_[4] = vec3[4](vec3(.02, .85, 1.), vec3(1., .04, .42), vec3(1., .42, .03), vec3(.35, 1., .10));`;
export const NEAR = 21; // metres

const SKIN = {
  vertexShader: TURN + /* glsl */ `
precision highp sampler2D;
attribute vec4 aSide, aBone, aWeight, aPlace, aPose, aTop, aBottom; attribute vec2 aUv;
uniform sampler2D tPose;
varying vec3 vAt, vNormal, vRest; varying vec2 vUvs; varying vec4 vTop, vBottom; varying float vCloth, vSkin, vLimb, vPit; flat varying ivec2 vMetal;
void row(float n, float w, inout vec4 a, inout vec4 b, inout vec4 c) {
  int e = int(n + .5), y = e / ${ROW}, x = (e % ${ROW}) * 39;
  for (int i = 0; i < 4; i++) { float k = aWeight[i] * w; if (k < .002) continue; int q = x + int(aBone[i] + .5) * 3; a += k * texelFetch(tPose, ivec2(q, y), 0); b += k * texelFetch(tPose, ivec2(q + 1, y), 0); c += k * texelFetch(tPose, ivec2(q + 2, y), 0); }
}
void main() {
  vec4 p = vec4(position * 1.5, 1.), a = vec4(0.), b = a, c = a;
  if (aPose.z > .01) row(aPose.x, aPose.z, a, b, c);
  if (aPose.z < .99) row(aPose.y, 1. - aPose.z, a, b, c);
  vec3 at = vec3(dot(a, p), dot(b, p), dot(c, p)), to = vec3(dot(a.xyz, aSide.xyz), dot(b.xyz, aSide.xyz), dot(c.xyz, aSide.xyz));
  at.xy *= aBottom.w; vRest = p.xyz; vTop = vec4(aTop.rgb, step(0., aTop.r)); vBottom = vec4(aBottom.rgb, step(0., aBottom.r));
  vCloth = min(1., aSide.w * 127.);
  float pack = aTop.w, shade = floor(pack / 256.); pack -= shade * 256.; float parts = floor(pack / 2.); vSkin = pack - parts * 2.; vMetal = ivec2(int(parts + .5), int(shade + .5));
  vLimb = 0.;
  for (int i = 0; i < 4; i++) { int own = int(aBone[i] + .5), bit = own == 3 || own == 4 ? 1 : own == 5 || own == 6 ? 2 : own == 7 || own == 8 || own == 11 ? 4 : own == 9 || own == 10 || own == 12 ? 8 : own == 2 ? 16 : 0; if ((bit & vMetal.x) != 0) vLimb += aWeight[i]; }
  // Under the arm the scan saw nothing, and what is there gets pulled open when the arm swings.
  float arm = 0.; for (int i = 0; i < 4; i++) if (aBone[i] > 2.5 && aBone[i] < 6.5) arm += aWeight[i];
  vPit = 4. * arm * (1. - arm) * smoothstep(.56, .62, p.z) * (1. - smoothstep(.73, .79, p.z));
  vUvs = aUv; vAt = turned(at * aPose.w, aPlace.w) + aPlace.xyz; vNormal = turned(to, aPlace.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.);
}`,
  fragmentShader: COMMON + LAMPS + /* glsl */ `
varying vec3 vAt, vNormal, vRest; varying vec2 vUvs; varying vec4 vTop, vBottom; varying float vCloth, vSkin, vLimb, vPit; flat varying ivec2 vMetal;
uniform sampler2D tSkin, tFold; uniform vec3 uTone, uLegs, uHair; uniform float uRobot, uHem;
const vec3 GREY = vec3(.2126, .7152, .0722), LAMP = vec3(${SCREEN.lamp.map((v) => v.toFixed(2))});
// How far a colour is from a cloth that is only lighter or darker. Small: the same cloth, and it takes the new colour.
// Buttons, stripes, belts and hands keep theirs.
float off(vec3 s, vec3 tone) { return length(s - tone * clamp(dot(s, tone) / max(dot(tone, tone), .002), .2, 2.4)); }
float like(float d) { return 1. - smoothstep(.12, .21, d); }
vec3 dyed(vec3 own, vec3 tone, vec3 to) { return to * (.40 + .60 * clamp(dot(own, GREY) / max(dot(pow(tone, vec3(2.2)), GREY), .004), .1, 2.4)); }
void main() {
  vec3 s = texture2D(tSkin, vUvs).rgb, own = pow(s, vec3(2.2)), fold = texture2D(tFold, vUvs).rgb, lamp = vec3(0.); float shine = fold.b;
  // The folds bend the light.
  vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1. : -1.), px = dFdx(vAt), py = dFdy(vAt); vec2 ux = dFdx(vUvs), uy = dFdy(vUvs), bend = fold.rg * 2. - 1.;
  vec3 a = cross(py, n), b = cross(n, px), right = a * ux.x + b * uy.x, up = a * ux.y + b * uy.y; float size = max(dot(right, right), dot(up, up));
  if (size > 0.) n = normalize((right * bend.x + up * bend.y) * inversesqrt(size) + n * sqrt(max(1. - dot(bend, bend), .05)));
  // Jacket or trousers? The colour decides, and where both have the same, the height.
  float cloth_ = smoothstep(.4, .6, vCloth), toTop = off(s, uTone), toLegs = off(s, uLegs), upper = smoothstep(-.03, .03, toLegs - toTop + clamp((vRest.z - uHem) * 1.6, -.12, .12)) * smoothstep(uHem - .22, uHem - .18, vRest.z), top = cloth_ * upper * like(toTop), low = cloth_ * (1. - upper) * like(toLegs);
  if (uRobot < .5) {
    float pit = smoothstep(.12, .5, vPit) * cloth_; own = mix(own, pow(uTone, vec3(2.2)) * .8, pit); shine *= 1. - pit; top = mix(top, 1., pit); low *= 1. - pit; // plain cloth there
    // A darker skin, where there is skin
    float bare = smoothstep(.18, .42, (own.r - own.b) / (own.r + .02)) * smoothstep(.10, .24, own.r) * (1. - min(1., (top + low) * 1.2));
    vec3 was = own;
    if (vSkin > 0.) own *= mix(vec3(1.), mix(vec3(.88, .76, .68), vec3(.30, .185, .135), vSkin), bare);
    own = mix(own, dyed(was, uTone, vTop.rgb), top * vTop.a); own = mix(own, dyed(was, uLegs, vBottom.rgb), low * vBottom.a);
    if (vMetal.x > 0) {
      vec3 glow = LAMPS_[vMetal.y & 3];
      // Chrome instead of skin: hands, neck and jaw, and whatever arm or leg the clothes leave free
      float metal = smoothstep(.45, .55, vLimb) * (1. - cloth_) * max(bare, step(vRest.z, .8) * step(.1, vRest.z)) * (1. - smoothstep(.898, .902, vRest.z)), joint = abs(fract(vRest.z * 24.) - .5), seam = smoothstep(.07, .03, joint) * step(vRest.z, .8) + smoothstep(.0022, .0012, abs(vRest.z - .899));
      own = mix(own, vec3(.34, .36, .40) * (.4 + .9 * clamp(dot(was, GREY) * 2., .2, 1.)) * (1. - .7 * seam), metal); shine = mix(shine, .95 * (1. - .7 * seam), metal);
      // A visor: black glass with a fine line of light
      if ((vMetal.x & 32) != 0 && vRest.y < .015) { float band = smoothstep(.0135, .0125, abs(vRest.z - .934)); own = mix(own, vec3(.008), band); shine = mix(shine, .7, band); lamp += glow * 2.4 * smoothstep(.0024, .0012, abs(vRest.z - .938)) * band; }
      // Dyed hair that glows a little, strand by strand
      if ((vMetal.x & 64) != 0) { float hair = smoothstep(.855, .885, vRest.z) * (1. - smoothstep(.06, .15, off(s, uHair))) * (1. - bare) * (1. - cloth_); vec3 dye = glow * clamp(.04 + .30 * pow(dot(was, GREY) / max(dot(pow(uHair, vec3(2.2)), GREY), .01), 1.3), .03, .8); own = mix(own, dye, hair); lamp += dye * .06 * hair; }
    }
  } else { float most = max(own.r, max(own.g, own.b)), least = min(own.r, min(own.g, own.b)); lamp = own * smoothstep(.10, .34, most - least) * smoothstep(.35, .8, most) * 3.4; }
  float far = distance(vAt, cameraPosition); bool in_ = upstairs(vAt); vec3 look = normalize(vAt - cameraPosition), back = reflect(look, n);
  vec3 light = in_ ? clubLight(vAt, n) : lightAt(vAt, n) * mix(1.6, 1.2, smoothstep(8., 20., far)), seen = in_ ? clubLight(vAt, back) : lightAt(vAt, back) * 1.3; float edge = pow(1. - clamp(-dot(look, n), 0., 1.), 3.);
  light += (in_ ? uShow * .8 : lightAt(vAt, look)) * edge * .8;
  // The green light of the street machine falls on whoever passes it.
  vec3 lampAt = LAMP - vAt; float reach = dot(lampAt, lampAt); light += vec3(.34, 1., .1) * .9 * max(dot(n, lampAt) * inversesqrt(reach) * .7 + .3, 0.) / (1. + reach);
  vec3 col = own * light * (1. - .55 * smoothstep(.45, .9, shine)) + lamp + seen * mix(vec3(1.), own * 2.2 + .12, smoothstep(.35, .7, shine)) * shine * (.30 + .7 * edge);
  gl_FragColor = vec4(air(col, vAt.y - cameraPosition.y), vAt.y - cameraPosition.y + ${MOVES}.);
}`,
};

// kit: put, scene, shared, poses (the picture with all poses), names (all bodies), robots, small, file, unzip, picture.
export function closeups({ put, scene, shared, poses, names, robots, small, file, unzip, picture }) {
  const MOST = small ? 8 : 16, ROOM = 12, ready = new Map(), busy = new Set(), broken = new Set();
  let list = null, since = 9, wanted = [];
  async function bring(who) {
    busy.add(who);
    try {
      list ??= fetch(file("near/people.json")).then((r) => r.json());
      const info = (await list)[names[who].replace(":", "-")], tail = small ? "-small" : "";
      const [bin, skin, fold] = await Promise.all([unzip(file(`near/${names[who].replace(":", "-")}.bin.gz`)), picture(`near/${info.pic}-c${tail}`), picture(`near/${info.pic}-m${tail}`)]);
      const g = new T.BufferGeometry(), d = info.lod;
      g.setAttribute("position", new T.BufferAttribute(new Int16Array(bin, d.p[0], d.p[1]), 3, true)); g.setAttribute("aSide", new T.BufferAttribute(new Int8Array(bin, d.n[0], d.n[1]), 4, true)); g.setAttribute("aUv", new T.BufferAttribute(new Uint16Array(bin, d.t[0], d.t[1]), 2, true));
      g.setAttribute("aBone", new T.BufferAttribute(new Uint8Array(bin, d.b[0], d.b[1]), 4)); g.setAttribute("aWeight", new T.BufferAttribute(new Uint8Array(bin, d.w[0], d.w[1]), 4, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(bin, d.i[0], d.i[1]), 1));
      // uHem: where the jacket ends, as a part of the height. A long coat of one colour goes down to the shins.
      const tone = (v) => ({ value: new T.Vector3(...(v ?? [9, 9, 9])) }), rows = slots(g, ["aPlace", "aPose", "aTop", "aBottom"], ROOM);
      const mesh = put(scene, new T.InstancedMesh(g, new T.ShaderMaterial({ ...SKIN, side: T.DoubleSide, uniforms: { ...shared, tPose: { value: poses }, tSkin: { value: skin }, tFold: { value: fold }, uTone: tone(info.top), uLegs: tone(info.low), uHair: tone(info.hair), uHem: { value: !info.coat ? 0.52 : info.low[0] > 0.4 ? 0.12 : 0.36 }, uRobot: { value: robots[names[who]] ? 1 : 0 } } }), ROOM), 1, "cars");
      mesh.layers.set(1); mesh.count = 0;
      ready.set(who, { mesh, rows, room: ROOM, drop() { scene.remove(mesh); g.dispose(); mesh.material.dispose(); mesh.dispose(); skin.dispose(); fold.dispose(); } });
    } catch (error) { broken.add(who); console.warn(`The close-up of ${names[who]} is missing.`, error); }
    busy.delete(who);
  }
  return {
    ready,
    get busy() { return busy.size; },
    // near: [who, how far] of everybody close to the camera or to the place it flies to. Looked at a few times a second.
    look(dt, near) {
      if ((since += dt) < 0.25) return;
      since = 0;
      const least = new Map();
      for (const [who, far] of near()) if (!broken.has(who)) least.set(who, Math.min(far, least.get(who) ?? 99));
      wanted = [...least].sort((a, b) => a[1] - b[1]).slice(0, MOST).map(([who]) => who);
      for (const who of wanted) if (busy.size < 6 && !ready.has(who) && !busy.has(who)) bring(who);
      for (const [who, set] of ready) if (ready.size > MOST && !wanted.includes(who)) { set.drop(); ready.delete(who); }
    },
  };
}
