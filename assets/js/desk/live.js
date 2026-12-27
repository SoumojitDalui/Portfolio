// Times Square outside the window as real 3D shapes.
// The slow part, how light falls on every wall, was ray-traced ahead of time from three
// places along the window. Those pictures are projected back onto the shapes they were made
// from, so walls, roofs and streets slide past each other as you walk. Cars, signs,
// the ball and reflections are drawn fresh each frame.
import * as T from "../../vendor/three.js";
import { SCREEN, WALK, visible } from "./framing.js?v=houses-1";
import { COMMON, TURN, ADD, OVER, GL, HEAVEN, HEIGHT, LENS, LENS17, MOVES, TIP } from "./night.js?v=city-1";
import { traffic, crowd, flights, OPENING } from "./streets.js?v=city-1";
import { steady } from "./steady.js?v=city-1";
import { bursts } from "./burst.js?v=city-1";
import { titles } from "./titles.js?v=city-1";
import { vehicles } from "./vehicles.js?v=city-1";
import { bodies } from "./bodies.js?v=city-1";
import { club, front } from "./club.js?v=city-1";
import { tonight } from "./artist.js?v=city-1";
import { STARS, colour } from "./cast.js?v=city-1";
import { figures } from "./figures.js?v=city-1";
import { headline, paint, fonts } from "./garden.js?v=city-1";
import { pilot, shotOf, STOPS, SPAN } from "./flight.js?v=city-1";
import { stars as nightSky } from "./stars.js?v=city-1";
import { places } from "./places.js?v=city-1";
import { monorail } from "./rail.js?v=city-1";

const { HALF: HALF_FLOAT, RED, NEAREST } = GL;
const EYES = [["mid", 0], ["left", -7], ["right", 7]];
const file = (name) => new URL("../../city/live/" + name + "?v=test-15", import.meta.url).href; // change the stamp with the files, or browsers keep the old ones

const LIMIT = { x: 1.05, low: -0.41, high: 0.92 };
// The two outer pictures were taken with the lens moved a little to their own side (ASIDE in the render script), so the city
// goes on there. Walking to an end of the window turns your view that way, step by step.
const ASIDE = 0.29, asideOf = (x) => Math.sign(x) * ASIDE;

const PLACE = /* glsl */ `
varying vec3 vAt;
void main() { vAt = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;

// The sky: photographed clouds, lit from below by the city.
const SKY = /* glsl */ `${HEAVEN}
vec4 overhead(vec3 d) {
  vec3 s = heaven(d, uTime);
  s += (hash(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * .0016; // a little grain, or the dark sky shows steps
  float w = weather(2500.), high = clamp(spot().y, -.15, 1.15);
  return vec4(mix(s, mix(uLow, uHigh, smoothstep(.12, .95, high)) * .75, w), 1500.);
}`;
const STILL = /* glsl */ `${SKY}
varying vec3 vAt;
uniform sampler2D tMid, tLeft, tRight, tMidFar, tLeftFar, tRightFar, tWet, tStopA, tStopB, tStopAFar, tStopBFar;
uniform float uLean; uniform vec4 uStopA, uStopB; uniform vec2 uMidA, uMidB; // the menu's stops: where they hang and how much they show, and the middle of their view
vec2 seenFrom(float eye) {
  vec3 d = vAt - vec3(eye, 0., ${HEIGHT}.);
  return vec2(.5 + .5 * (d.x / d.y - sign(eye) * ${ASIDE}) / ${LENS17.x}, .5 + .5 * (d.z / d.y - ${LENS17.up}) / ${LENS17.y});
}
// Could that eye see this spot, or was something in front of it?
float clear(sampler2D far, vec2 at, float deep) {
  vec2 px = vec2(1.7 / 2048., 1.7 / 1300.);
  float near = min(min(texture2D(far, at + px).r, texture2D(far, at - px).r),
                   min(texture2D(far, at + vec2(px.x, -px.y)).r, texture2D(far, at + vec2(-px.x, px.y)).r));
  float level = max(texture2D(far, at).r, near);
  vec2 edge = step(vec2(.0015), at) * step(at, vec2(.9985));
  return edge.x * edge.y * (.01 * step(deep * .985 - .3, level) + .99 * step(deep * .97 - .6, near));
}
// The picture taken at a stop of the menu's camera: its light and, in w, how much it counts.
vec4 fromStop(sampler2D map, sampler2D far, vec4 stop, vec2 mid) {
  if (stop.w <= 0.) return vec4(0.);
  vec3 d = vAt - stop.xyz; if (d.y < 1.) return vec4(0.);
  vec2 at = .5 + .5 * (d.xz / d.y - mid) / vec2(${SPAN.x}, ${SPAN.y}), rim = smoothstep(vec2(0.), vec2(.03), at) * smoothstep(vec2(1.), vec2(.97), at);
  if (rim.x * rim.y <= 0.) return vec4(0.);
  return vec4(texture2D(map, at).rgb, clear(far, at, d.y) * rim.x * rim.y * stop.w * stop.w * 4000.);
}
void main() {
  vec2 a = seenFrom(0.), b = seenFrom(-7.), c = seenFrom(7.);
  vec3 A = texture2D(tMid, a).rgb, B = texture2D(tLeft, b).rgb, C = texture2D(tRight, c).rgb;
  // The middle picture wins wherever it can. The side ones only fill what it could not see.
  float side = smoothstep(-2.5, 2.5, uLean), wa = clear(tMidFar, a, vAt.y), wb = clear(tLeftFar, b, vAt.y) * mix(1., .4, side), wc = clear(tRightFar, c, vAt.y) * mix(.4, 1., side);
  wa = wa * 40. + .002; wb = wb + .001; wc = wc + .001;
  vec4 s1 = fromStop(tStopA, tStopAFar, uStopA, uMidA), s2 = fromStop(tStopB, tStopBFar, uStopB, uMidB);
  vec3 col = unpack((A * wa + B * wb + C * wc + s1.rgb * s1.w + s2.rgb * s2.w) / (wa + wb + wc + s1.w + s2.w));
  // A very wide screen sees further than the picture taken at a stop; out there it gets dark.
  if (uStopA.w > 0.) { vec3 d = vAt - uStopA.xyz; col *= 1. - .92 * uStopA.w * uStopA.w * smoothstep(.93, 1.03, abs(d.x / max(d.y, 1.) - uMidA.x) / float(${SPAN.x})); }
  float ahead = vAt.y - cameraPosition.y;
  if (vAt.y > 2900.) {
    gl_FragColor = overhead(vAt - cameraPosition);
    return;
  }
  vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt)));
  if (vAt.z < .3 && abs(n.z) > .9 && vAt.y < 400.) {
    // Wet road: the lights above it, turned upside down and smeared towards you.
    float ripple = (noise(vAt.xy * vec2(1.5, .6)) - .5) * exp(-max(ahead - 45., 0.) / 45.), pool = smoothstep(.42, .66, noise(vAt.xy * .21) * .7 + noise(vAt.xy * .55 + 9.) * .3);
    vec2 at = gl_FragCoord.xy / uView; at.x += ripple * .006;
    vec3 wet = vec3(0.); float sum = 0.;
    for (int i = 0; i < 7; i++) {
      float s = float(i) / 3. - 1., w = 1. - abs(s) * .75;
      wet += texture2D(tWet, at + vec2(0., s * mix(.05, .012, pool))).rgb * w; sum += w;
    }
    col += wet / sum * mix(.10, .42, pool);
  }
  // The wet ground changes with everything that passes, so it counts as moving.
  gl_FragColor = vec4(air(col, min(ahead, 2500.)), min(ahead, 1500.) + (vAt.z < .3 && abs(n.z) > .9 ? ${MOVES}. : 0.));
}`;

const FAR = /* glsl */ `
varying vec3 vAt;
void main() { gl_FragColor = vec4(vAt.y - cameraPosition.y, 0., 0., 1.); }`;

// ---------------------------------------------------------------- signs of frosted light
// uLive: 1 for the five signs that can be clicked, whose light flickers; 0 for all others, whose light stands still.
// uBroken: how far it has fallen apart (burst.js): 0 whole, up to 1; 2 and more: lit up as well. uFall: the part at the foot of the sign where its light runs down.
// A word that changes, in its own place on a sign (titles.js). uSwap: how much of it has faded away, 0 to 1.
const CHANGING = /* glsl */ `
uniform sampler2D tTitle; uniform vec4 uTitle; uniform float uSwap;
vec4 title(vec2 uv) {
  if (uTitle.z <= 0.) return vec4(0.);
  vec2 at = (uv - uTitle.xy) / uTitle.zw, in_ = step(vec2(0.), at) * step(at, vec2(1.)); vec4 c = texture2D(tTitle, clamp(at, 0., 1.));
  return vec4(c.rgb / max(c.a, .004), c.a * in_.x * in_.y * (1. - uSwap));
}`;
const SIGN = {
  vertexShader: /* glsl */ `
attribute vec2 aUv; uniform float uFlip; varying vec2 vUvs; varying vec3 vAt;
void main() {
  vUvs = aUv; vAt = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt.xy, vAt.z * uFlip, 1.);
}`,
  fragmentShader: COMMON + /* glsl */ `
varying vec2 vUvs; varying vec3 vAt;
uniform sampler2D tArt, tMask, tBlur; uniform float uPower, uPer, uFlip, uSeed, uShape, uFall, uBroken, uLive;
${CHANGING}
void main() {
  // A projection, not a painted board. When somebody points at one of the five signs that lead somewhere, it loses its
  // grip for a moment (burst.js): it falls into pixels, strips slip sideways and the colours part.
  float slip = 0., alive = uMove * uLive, shot = floor(uTime * 16.);
  float strip = floor(vUvs.y * 13. + hash(vec2(shot, 2.)) * 4.), wild = hash(vec2(strip, shot + uSeed * 50.));
  float broken = uBroken >= 2. ? uBroken - 2. : uBroken; vec2 uv = vUvs;
  if (broken > .01) {
    float cells = mix(90., 14., broken); vec2 grid = vec2(cells, cells * uShape), q = (floor(uv * grid) + .5) / grid;
    uv = mix(uv, q, step(hash(floor(uv * grid / 4.) + shot), broken * 1.3)); slip = broken * uMove;
  } uv.x += slip * step(.55, wild) * (hash(vec2(strip, shot + 7.)) - .5) * .16;
  float part = .0010 + .016 * slip * (.4 + .6 * wild), inside_ = step(0., uv.x) * step(uv.x, 1.);
  vec4 mask = texture2D(tMask, uv) * inside_, word = title(uv);
  // Once the camera is there, the sign falls to pieces, square by square, and makes room for the cards.
  vec3 art = vec3(texture2D(tArt, uv + vec2(part, 0.)).r, texture2D(tArt, uv).g, texture2D(tArt, uv - vec2(part, 0.)).b);
  // The changing word lies on top, and the glow of the letters beside it shows through while it fades.
  float under_ = mask.g * (1. - word.a); art = (word.rgb * word.a + art * under_) / max(word.a + under_, .004); mask.rg = vec2(mix(mask.r, .92, word.a), word.a + under_);
  float row = vAt.z / uPer - uTime * .35 * alive, fine = fwidth(vAt.z / uPer);
  float lines = mix(.80 + .20 * step(.4, fract(row)), .92, smoothstep(.25, .6, fine));
  // The flicker: a soft band of light climbs slowly, and the whole picture trembles by five to ten percent. Only on
  // what can be clicked; never stronger, so it stays easy to read and easy on the eyes.
  float climb = fract(vUvs.y * .8 - uTime * .13 + uSeed) - .5, hum = 1. + alive * (.45 * exp(-climb * climb * 90.) + .60 * (noise(vec2(uTime * 7., uSeed * 40.)) - .5));
  vec3 light = pow(art, vec3(2.2)) * uPower * lines * hum;
  if (uBroken >= 2.) light = light * 1.6 + vec3(.05, .75, 1.) * .55;
  // The waterfall: under the last letters their light runs down in fine threads, thinner and thinner, and is gone
  // before it reaches the entrance. The letters themselves never move.
  vec3 water = vec3(0.);
  if (uFall > 0.) {
    float down = (uFall - vUvs.y) / uFall, lane = floor(vUvs.x * 84.), luck = hash(vec2(lane, 3.)), side = abs(fract(vUvs.x * 84.) - .5) * 2.;
    vec2 foot = vec2((lane + .5) / 84., uFall + .018); vec4 last = title(foot); vec3 ink = mix(texture2D(tArt, foot).rgb, last.rgb, last.a); float under = max(texture2D(tMask, foot).g, last.a); // what stands right above this thread
    float deep = mix(.45, 1., luck) * mix(.7, 1., under), thin = pow(max(1. - down / deep, 0.), 1.5) * smoothstep(-.03, mix(.12 + .45 * luck, .05, under), down);
    float run = fract(vUvs.y * (6. + 5. * luck) + uTime * uMove * (.40 + .35 * luck) + luck * 9.), drop = exp(-run * 6.);
    ink = mix(vec3(.20, .08, 1.), ink * ink, under * .85);
    water = ink * (.18 + 2.2 * drop) * thin * mix(.35, 1.25, under) * smoothstep(1., .3, side) * smoothstep(0., .05, vUvs.x) * smoothstep(1., .95, vUvs.x) * hum;
  }
  if (uFlip < 0.) { gl_FragColor = vec4(light * mask.g + water, 0.); return; }
  // Frosted, not clear: what stands behind shows only as soft colour.
  vec3 behind = texture2D(tBlur, gl_FragCoord.xy / uView).rgb;
  float ahead = vAt.y - cameraPosition.y; gl_FragColor = vec4((air(light, ahead) + behind * (1. - mask.r)) * mask.g + air(water, ahead) * (1. - mask.g), mask.g);
}`,
};
const FALL = 0.094; // how much of the tower's sign lies below its last letters
// Writes only how far away a sign is, for steady.js. Falling light counts as moving too, or it would smear.
const REACH = /* glsl */ `varying vec2 vUvs; varying vec3 vAt; uniform sampler2D tMask; uniform float uFall, uFresh; ${CHANGING} void main() { float far = vAt.y - cameraPosition.y; vec2 at = (vUvs - uTitle.xy) / max(uTitle.zw, vec2(.001)); if (uFresh > .5 && all(greaterThan(at, vec2(-.08))) && all(lessThan(at, vec2(1.08)))) { gl_FragColor = vec4(0., 0., 0., far + ${2 * MOVES}.); return; } if (max(texture2D(tMask, vUvs).g, title(vUvs).a) < .5 && vUvs.y > uFall) discard; gl_FragColor = vec4(0., 0., 0., far + ${MOVES}.); }`;
const SOLID = {
  vertexShader: TURN + /* glsl */ `
attribute vec3 aColor; attribute vec2 aGlow; uniform vec3 uMiddle; uniform float uSpin, uFlip, uRound;
varying vec3 vAt, vNormal, vColor; varying vec2 vGlow;
void main() {
  // High up, a wide lens draws every ball as an egg. A slightly flat one looks round.
  vAt = turned(position - uMiddle, uSpin); vAt.z *= uRound; vAt += uMiddle; vNormal = turned(normal, uSpin); vColor = aColor; vGlow = aGlow;
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt.xy, vAt.z * uFlip, 1.);
}`,
  fragmentShader: COMMON + /* glsl */ `
varying vec3 vAt, vNormal, vColor; varying vec2 vGlow; uniform float uFlip;
void main() {
  vec3 n = normalize(vNormal), look = normalize(vAt - cameraPosition), key = normalize(vec3(-.5, -.72, .55)), fill = normalize(vec3(.72, -.62, -.3));
  float shine = pow(max(dot(reflect(look, n), key), 0.), 60.), edge = pow(1. - clamp(-dot(look, n), 0., 1.), 3.);
  float twinkle = vGlow.y > 0. ? .5 + 1.1 * pow(.5 + .5 * sin(uTime * (.7 + 2.4 * vGlow.y) + vGlow.y * 41.), 3.) : 1.;
  vec3 col = vColor * (vec3(1., .95, .88) * max(dot(n, key), 0.) * .50 + vec3(.6, .35, 1.) * max(dot(n, fill), 0.) * .22 + .05 + .55 * vGlow.x * twinkle);
  col += vec3(1., .95, .9) * shine * .35 + vec3(.45, .3, .8) * edge * .14;
  gl_FragColor = uFlip < 0. ? vec4(col * .5, 0.) : vec4(air(col, vAt.y - cameraPosition.y), vAt.y - cameraPosition.y + ${MOVES}.);
}`,
};

// ---------------------------------------------------------------- small helper passes
const FLAT = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const SOFTEN = /* glsl */ `
varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uStep, uUsed;
void main() {
  vec2 at = vUv * uUsed, top = uUsed - uStep * .5; vec3 c = vec3(0.); float sum = 0.;
  for (int i = -4; i <= 4; i++) { float w = exp(-float(i * i) * .11); c += min(texture2D(tMap, min(at + uStep * float(i), top)).rgb, vec3(6.)) * w; sum += w; }
  gl_FragColor = vec4(c / sum, 1.);
}`;
// The finished city on the window: exposure, film curve and weather.
const SHOW = {
  vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: /* glsl */ `
varying vec2 vUv; uniform sampler2D tCity, tBlur; uniform vec2 uUsed; uniform vec4 uGlass;
uniform float uFlash;
uniform vec4 uCrop, uPast; uniform vec3 uGone, uLean; uniform vec2 uTiltPast; ${TIP} // for the flights
float luma(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
vec3 film(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() {
  // Leaning into a curve turns the whole picture. uLean: cosine and sine of it, both already made smaller by as much as
  // the corners need, and how wide the picture is for its height.
  vec2 on = vUv - .5; on.x *= uLean.z; on = vec2(uLean.x * on.x - uLean.y * on.y, uLean.y * on.x + uLean.x * on.y); on.x /= uLean.z; on += .5;
  vec4 city = texture2D(tCity, on * uUsed);
  if (uGone.y != 0. || uGone.x != 0.) {
    // Speed smears the picture as in a film. Every spot knows how far away it is, so near walls smear and the sky stays.
    float near = max(abs(city.a), 6.);
    vec2 was = level((tipped(uCrop.xy + on * uCrop.zw, uTilt) * near + uGone.xz) / max(near + uGone.y, 2.), uTiltPast), go = (was - uPast.xy) / uPast.zw - on;
    go *= min(1., .11 / max(length(go), 1e-5));
    float dots = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5; vec3 sum = vec3(0.);
    for (int i = 0; i < 10; i++) sum += min(texture2D(tCity, clamp(on + go * ((float(i) + .5 + dots) / 10. - .5), .001, .999) * uUsed).rgb, vec3(12.));
    city.rgb = sum / 10.;
  }
  vec2 slope = uGlass.xy + vUv * uGlass.zw, at = vec2(.5 + .5 * slope.x / ${LENS.x}, .5 + .5 * (slope.y - ${LENS.up}) / ${LENS.y});
  vec3 c = max(city.rgb, 0.);
  c += max(texture2D(tBlur, on).rgb - .45, 0.) * .16;
  c *= 1.35;
  float l = luma(c); vec3 col = clamp(c * film(vec3(l)).r / max(l, 1e-5) * .35 + film(c) * .65, 0., 1.);
  col += min(max(c - 2., 0.) * .12, 2.5);
  vec2 q = at - .5; col *= pow(1. - .22 * (q.x * q.x * 1.44 + q.y * q.y), 2.2);
  float far = 1. - exp(-max(abs(city.a) - 30., 0.) / 420.);
  gl_FragColor = vec4(col + vec3(.45, .55, .85) * uFlash * (.1 + .75 * far), 1.);
}`,
};

// Easter eggs: brings in the 3D people that cast.js names as "own:...". One that is missing stays
// away with a note in the console; the city never waits or breaks because of it.
async function guests(people, picture) {
  const own = [...new Set(STARS.map((s) => s.body).filter((b) => b?.startsWith("own:")))];
  await Promise.all(own.map(async (body) => {
    const name = body.slice(4), get = async (end) => { const r = await fetch(file(`own/${name}.${end}`)); if (!r.ok) throw new Error(`${name}.${end} is missing`); return r; };
    try {
      const [model, bin, sheet] = await Promise.all([get("json").then((r) => r.json()), get("bin").then((r) => r.arrayBuffer()), picture(name)]);
      people.push({ ...model, name: body, bin, sheet });
    } catch (why) { console.warn(`cast.js: "${body}" cannot come tonight.`, why); }
  }));
  const here = STARS.filter((s) => { const known = people.find((p) => p.name === s.body); if (known) known.star = true; else if (!s.body?.startsWith("own:")) console.warn(`cast.js: there is no body called "${s.body}".`); return known; });
  return here;
}

// ---------------------------------------------------------------- the city
export async function liveCity(renderer, { small = false } = {}) {
  // The shapes travel zipped, a good third smaller. Some servers unzip such files on the way, so look before opening.
  const unzip = async (url) => {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url} is missing`);
    const b = await r.arrayBuffer(), head = new Uint8Array(b, 0, 2);
    return head[0] === 0x1f && head[1] === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : b;
  };
  const loader = new T.TextureLoader();
  const picture = async (name, options = {}) => Object.assign(await loader.loadAsync(file(name + ".webp")), { anisotropy: 8, ...options });
  const size = small ? "-small" : "";
  const [info, bin, street, streetBin, eyes, light, carSheet, peopleSheet, clouds, craftSheet] = await Promise.all([
    fetch(file("square.json")).then((r) => r.json()),
    unzip(file("square.bin.gz")),
    fetch(file("street.json")).then((r) => r.json()),
    unzip(file("street.bin.gz")),
    Promise.all(EYES.map(([name]) => picture(name + size))),
    picture("light", { flipY: false, generateMipmaps: false, minFilter: T.LinearFilter, anisotropy: 1 }),
    picture("cars"),
    picture("people"),
    picture("sky"),
    picture("craft"),
  ]);
  const page = picture("poster" + size).catch(() => null);
  // The arena's hologram is painted here, because it changes with the calendar. The others are pictures.
  const garden = headline(), drawn = fonts().then(() => paint(garden)), canvas = async (key) => Object.assign(new T.CanvasTexture((await drawn)[key]), { anisotropy: 8 });
  const art = await Promise.all(info.holos.flatMap((h) => (h.art === "wrap" ? [canvas("art"), canvas("mask")] : [picture(h.art), picture(h.art + "-mask")])));

  const floats = ([at, count]) => new Float32Array(bin, at, count);
  const shorts = ([at, count]) => new Uint16Array(bin, at, count);
  // Interleaved rows of numbers to separate attributes.
  function shape(rows, index, widths) {
    const wide = Object.values(widths).reduce((a, b) => a + b, 0), count = rows.length / wide, geometry = new T.BufferGeometry();
    let from = 0;
    for (const [name, w] of Object.entries(widths)) {
      const values = new Float32Array(count * w);
      for (let i = 0; i < count; i++) for (let k = 0; k < w; k++) values[i * w + k] = rows[i * wide + from + k];
      geometry.setAttribute(name, new T.BufferAttribute(values, w));
      from += w;
    }
    geometry.setIndex(new T.BufferAttribute(index, 1));
    return geometry;
  }

  const air = { uHaze: { value: 0 }, uVeil: { value: 0 }, uNear: { value: 0 }, uLow: { value: new T.Color() }, uHigh: { value: new T.Color() } }, flash = { value: 0 };
  const shared = { ...air, uTime: { value: 0 }, uAds: { value: 2.5 }, uView: { value: new T.Vector2(1, 1) }, uCrop: { value: new T.Vector4() }, uTilt: { value: new T.Vector2(1, 0) }, uShift: { value: new T.Vector2() }, tLight: { value: light }, uShow: { value: new T.Color(0.55, 0.22, 0.7) }, uBeat: { value: 0 }, uMove: { value: 1 } };
  const buffer = (w, h, options) => new T.WebGLRenderTarget(w, h, { type: HALF_FLOAT, depthBuffer: false, ...options });
  const city = buffer(2, 2, { depthBuffer: true, samples: small ? 0 : 2 }),
    wet = buffer(2, 2), wetB = buffer(2, 2), tiny = buffer(2, 2, { depthBuffer: true }), blurA = buffer(2, 2), blurB = buffer(2, 2);
  const main = new T.Scene(), below = new T.Scene(), eye = new T.PerspectiveCamera();
  eye.up.set(0, 0, 1);
  const put = (scene, mesh, order = 0, name = "") => { mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = order; mesh.name = name; scene.add(mesh); return mesh; };
  const look = ([x, y, z], l, r, b, t, near = 6, far = 9000, tilt = 0) => {
    eye.position.set(x, y, z);
    eye.lookAt(x, y + 10 * Math.cos(tilt), z + 10 * Math.sin(tilt));
    eye.updateMatrixWorld();
    eye.projectionMatrix.makePerspective(l * near, r * near, t * near, b * near, near, far);
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
  };

  // ---- the still city, and how far everything is from each of the three recording places
  const still = new T.BufferGeometry();
  still.setAttribute("position", new T.BufferAttribute(floats(info.still.v), 3));
  still.setIndex(new T.BufferAttribute(info.still.wide ? new Uint32Array(bin, ...info.still.i) : shorts(info.still.i), 1));
  const measure = new T.Scene();
  put(measure, new T.Mesh(still, new T.ShaderMaterial({ vertexShader: PLACE, fragmentShader: FAR, side: T.DoubleSide })));
  const before = renderer.getRenderTarget();
  // How far everything is from one place, as a picture.
  const depths = (from, ...window_) => {
    const target = buffer(2048, 1300, { format: RED, minFilter: NEAREST, magFilter: NEAREST, depthBuffer: true });
    look(from, ...window_, 2);
    renderer.setRenderTarget(target);
    renderer.render(measure, eye);
    return target.texture;
  };
  const far = EYES.map(([, x]) => depths([x, 0, HEIGHT], asideOf(x) - LENS17.x, asideOf(x) + LENS17.x, LENS17.up - LENS17.y, LENS17.up + LENS17.y));
  renderer.setRenderTarget(before);
  // The menu's stops have ray-traced pictures of their own, or a wall would turn soft when you hang right in front of it.
  // They are fetched once somebody is at the window, not before.
  const flying = pilot(), stops = {};
  function prepare(name) {
    if (stops[name] || !STOPS[name]) return stops[name]?.coming;
    const s = (stops[name] = { shows: 0 });
    return (s.coming = picture("stop-" + name + size).then((map) => {
      const { eye: from } = STOPS[name], [x, y] = shotOf(STOPS[name]), back = renderer.getRenderTarget();
      s.far = depths(from, x - SPAN.x, x + SPAN.x, y - SPAN.y, y + SPAN.y);
      renderer.initTexture(map);
      renderer.setRenderTarget(back);
      s.map = map;
    }).catch((why) => { console.warn(`The picture of the stop "${name}" did not come; the far one has to do.`, why); }));
  }
  const place = (n) => ({ ["uStop" + n]: { value: new T.Vector4() }, ["uMid" + n]: { value: new T.Vector2() }, ["tStop" + n]: { value: eyes[0] }, [`tStop${n}Far`]: { value: far[0] } }), spots = { ...place("A"), ...place("B") };
  const lean = { value: 0 };
  put(main, new T.Mesh(still, new T.ShaderMaterial({
    vertexShader: PLACE, fragmentShader: COMMON + STILL, side: T.DoubleSide,
    uniforms: { ...shared, ...spots, uLean: lean, tSky: { value: clouds }, tWet: { value: wetB.texture }, tMid: { value: eyes[0] }, tLeft: { value: eyes[1] }, tRight: { value: eyes[2] }, tMidFar: { value: far[0] }, tLeftFar: { value: far[1] }, tRightFar: { value: far[2] } },
  })), 2, "still");
  // The sky goes on over your head, for the one place from which you look up.
  const roof = new T.BufferGeometry();
  roof.setAttribute("position", new T.Float32BufferAttribute([-6000, 3000, 3990, 6000, 3000, 3990, 6000, -3000, 3990, -6000, -3000, 3990], 3));
  roof.setIndex([0, 1, 2, 0, 2, 3]);
  put(main, new T.Mesh(roof, new T.ShaderMaterial({ vertexShader: PLACE, fragmentShader: COMMON + SKY + "varying vec3 vAt; void main() { gl_FragColor = overhead(vAt - cameraPosition); }", side: T.DoubleSide, uniforms: { ...shared, tSky: { value: clouds } } })), 2, "roof");
  const heights = nightSky({ put, main, shared, clouds, small });

  // ---- everybody and everything that moves
  const pixel = { value: 0.001 };
  const flow = traffic({ count: small ? 48 : 72 }), town = crowd({ cars: flow, count: small ? 380 : 900 }), sky_ = flights({ count: small ? 9 : 15 });
  const fleet = vehicles({ put, main, below, shared, info: street, bin: streetBin, sheet: carSheet, craft: craftSheet, city: eyes[0], pixel, most: 110 });
  const stars = await guests(street.people, (name) => picture("own/" + name));
  const folk = bodies({ put, scene: main, shared, info: street, bin: streetBin, sheet: peopleSheet, small, most: 1700, file, unzip, picture });
  const wallShape = shape(floats([info.wall.v[0], info.wall.v[1]]), shorts(info.wall.i), { position: 3, aUv: 2 });
  const venue = club({ put, main, shared, wall: wallShape, small });
  // Easter eggs: the people from cast.js, among everybody else.
  for (const star of stars) {
    const wears = { body: star.body, star: true, wet: null, height: star.height ?? 1.75, width: star.width ?? 1, skin: star.skin ?? 0, top: star.top ? colour(star.top) : null, bottom: star.bottom ? colour(star.bottom) : null };
    if (star.at) town.people.push({ x: star.at[0], y: star.at[1], z: star.z ?? 0.15, a: star.faces ?? 0, does: star.does ?? "stand", v: 0, step: 0, look: 0.5, party: null, wears, name: star.name });
    else { const walkers = town.people.filter((p) => p.party && !p.name && p.y > 34 && p.y < 90), p = walkers[Math.floor(Math.random() * walkers.length)]; if (p) Object.assign(p, { wears, name: star.name ?? "star" }); }
  }
  // The queue sorts itself out before anyone looks, and then the walk signs are about to change.
  let clock = OPENING;
  for (let i = 0; i < 260; i++) { flow.step(0.1, clock); if (i > 90) town.step(0.1, clock); clock += 0.1; }
  // Tonight's artist at the club, from the list in playlist.js. Without an answer the hall stays dark blue and the DJ plays on.
  tonight((art) => venue.play(art)).then((artist) => venue.play(artist)).catch(() => {});

  // ---- signs, the ball and the basketball
  const signs = info.holos.map((h) => {
    const v = floats(h.v), at = [0, 1, 2].map((k) => { let lo = 1e9, hi = -1e9; for (let i = k; i < v.length; i += 5) { lo = Math.min(lo, v[i]); hi = Math.max(hi, v[i]); } return [lo, hi]; });
    // How far away the sign is at one place: the arena's round hologram bends.
    const deep = (x) => { let best = 1e9, y = at[1][0]; for (let i = 0; i < v.length; i += 5) { const d = Math.abs(v[i] - x); if (d < best - 1e-3 || (d < best + 1e-3 && v[i + 1] < y)) { best = Math.min(best, d); y = v[i + 1]; } } return y; };
    return { art: h.art, box: at, mid: at.map(([a, b]) => (a + b) / 2), half: [(at[0][1] - at[0][0]) / 2, (at[2][1] - at[2][0]) / 2], deep };
  });
  // The corners of the club's glass hall.
  const outline = [[-24, 0, 9], [-24, -6.2, 9], [-9, -6.2, 9], [-24, 0, 19.6], [-24, -6.2, 19.6], [-9, -6.2, 19.6]].map(([x, y, z]) => [...front(x, y), z]);
  const show = bursts({ put, main, signs });
  show.ready();
  const words = titles(), none = { tTitle: { value: null }, uTitle: { value: new T.Vector4() }, uSwap: { value: 0 }, uFresh: { value: 0 } }, changes = { tTitle: { value: words.texture }, uTitle: words.place, uSwap: words.gone, uFresh: words.fresh };
  info.holos.forEach((h, n) => {
    const geometry = shape(floats(h.v), shorts(h.i), { position: 3, aUv: 2 }), mask = { value: art[n * 2 + 1] };
    const place = { uBroken: signs[n].broken, uLive: { value: show.says(h.art) ? 1 : 0 }, uShape: { value: signs[n].half[1] / signs[n].half[0] }, uSeed: { value: (n * 0.618034 + 0.17) % 1 }, uFall: { value: h.art === "ribbonA" ? FALL : 0 }, ...(h.art === "ribbonA" ? changes : none) };
    for (const flip of [1, -1])
      put(flip > 0 ? main : below, new T.Mesh(geometry, new T.ShaderMaterial({ ...SIGN, ...(flip > 0 ? OVER : ADD), side: T.DoubleSide,
        uniforms: { ...shared, ...place, uFlip: { value: flip }, uPower: { value: h.k }, uPer: { value: h.per }, tArt: { value: art[n * 2] }, tMask: mask, tBlur: { value: blurA.texture } } })), 10, flip > 0 ? "sign" : "");
    put(main, new T.Mesh(geometry, new T.ShaderMaterial({ ...ADD, vertexShader: SIGN.vertexShader, fragmentShader: REACH, side: T.DoubleSide, blendSrc: GL.ZERO, blendSrcAlpha: GL.ONE, blendDstAlpha: GL.ZERO, uniforms: { ...place, uFlip: { value: 1 }, tMask: mask } })), 10.5, "sign");
  });
  const spin = {}, round = { value: 1 };
  for (const [name, s] of Object.entries(info.solids)) {
    if (name === "ball" && garden.kind !== "basketball") continue;
    const geometry = shape(floats(s.v), shorts(s.i), { position: 3, normal: 3, aColor: 3, aGlow: 2 });
    spin[name] = { value: 0 };
    for (const flip of [1, -1])
      put(flip > 0 ? main : below, new T.Mesh(geometry, new T.ShaderMaterial({ ...SOLID, side: T.DoubleSide, uniforms: { ...shared, uFlip: { value: flip }, uSpin: spin[name], uRound: name === "nyball" ? round : { value: 1 }, uMiddle: { value: new T.Vector3(...s.mid) } } })), 0);
  }

  const inside = places({ put, main, shared, blur: blurA.texture, clouds, small, hand: { bin: streetBin, lod: street.figs.find((f) => f.name === "robot-hand").lod } });
  page.then((map) => map && inside.poster(map));
  const flatBall = 1 / Math.hypot(1, (info.solids.nyball.mid[2] - HEIGHT) / info.solids.nyball.mid[1]);
  const giants = figures({ put, main, shared, info: street, bin: streetBin, blur: blurA.texture, tonight: garden.kind });
  const rail = monorail({ put, main, shared });

  // Signs, lamps, cars and people sit on their own layer: the small picture behind the frosted glass leaves them out.
  for (const o of main.children) if (["sign", "glow", "cars"].includes(o.name)) o.layers.set(1);

  // ---- blurring for the frosted glass
  const stage = new T.Scene(), lens = new T.PerspectiveCamera(), quad = new T.Mesh(new T.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  stage.add(quad);
  const soften = () => new T.ShaderMaterial({ vertexShader: FLAT, fragmentShader: SOFTEN, depthTest: false, depthWrite: false, uniforms: { tMap: { value: null }, uStep: { value: new T.Vector2() }, uUsed: { value: new T.Vector2(1, 1) } } });
  const across = soften(), upward = soften(), streak = soften();
  streak.uniforms.tMap.value = wet.texture;
  across.uniforms.tMap.value = tiny.texture;
  upward.uniforms.tMap.value = blurB.texture;

  const used = { value: new T.Vector2(1, 1) };
  const calm = steady(renderer, buffer, city, shared.uCrop, used, shared.uTilt);
  const screen = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ ...SHOW, depthWrite: false, uniforms: { uFlash: flash, uCrop: shared.uCrop, uPast: { value: new T.Vector4(0, 0, 1, 1) }, uGone: { value: new T.Vector3() }, uTilt: shared.uTilt, uTiltPast: { value: new T.Vector2(1, 0) }, uLean: { value: new T.Vector3(1, 0, 1) }, uGlass: { value: new T.Vector4(0, 0, 1, 1) }, uUsed: used, tCity: { value: city.texture }, tBlur: { value: blurA.texture } } }));
  screen.position.z = SCREEN.z;

  const ray = new T.Vector3(), four_ = [-1, 1].flatMap((x) => [-1, 1].map((y) => [x, y]));
  const clamp = T.MathUtils.clamp;
  const cost = { triangles: 0, calls: 0 };
  let last = null; // where the camera was a picture ago
  let pointed = null; // the sign somebody points at

  function drive(dt, t, view, raining) {
    clock += dt;
    for (let left = dt; left > 1e-6; left -= 0.034) { const d = Math.min(left, 0.034); flow.step(d, clock); town.step(d, clock); sky_.step(d, clock); }
    fleet.clear();
    fleet.draw(flow.all, sky_.all, info.signals, clock, view);
    // The club sleeps while its window is out of sight.
    const eyed = outline.map(flat), some = (k, lo, hi) => Math.max(...eyed.map((p) => p[k])) > lo && Math.min(...eyed.map((p) => p[k])) < hi;
    venue.frame(t, dt, fleet, view.y < 30 && some(0, view.l, view.r) && some(1, view.b, view.u));
    fleet.done();
    const stop = STOPS[flying.goal ?? pointed];
    folk.draw([...town.people, ...venue.people], t, venue.beats.value, view, raining, dt, stop && !stop.tilt ? stop.eye : null);
  }
  const view = { x: 0, y: 0, z: HEIGHT, l: -2, r: 2, b: -2, u: 2 };
  // Where a place in the city sits in the view, as slopes.
  const flat = ([x, y, z]) => { const d = Math.max(0.1, y - view.y); return [(x - view.x) / d, (z - view.z) / d]; };
  drive(0.01, 0, view, false);
  // The five signs that lead somewhere, by the name of their stop.
  const five = Object.fromEntries(Object.entries(STOPS).map(([name, { art }]) => [name, signs.find((s) => s.art === art)]));
  const nameOf = (art) => Object.keys(STOPS).find((name) => STOPS[name].art === art);
  const glass = { x: 0, y: 0, w: 1, h: 1 };
  const crop = { x: -2, y: -2, z: 4, w: 4 }; // what the picture shows, and whether the head is tipped back
  let tipped = false;
  // At a stop you can step closer still: how much, and where to (from the middle, -1 to 1).
  const closer = { k: 1, x: 0, y: 0, now: [1, 0, 0] };
  const inner = (v, k) => clamp(v, -(1 - 1 / k), 1 - 1 / k);

  return {
    screen, flash, cost, city, shared, calm, flow, town, folk, sky: sky_, club: venue, flying, stops, prepare, garden,
    inside, words,
    get pointed() { return pointed; },
    // What lies under a place on the glass: at the window one of the five signs or a person from cast.js, at a stop
    // whatever can be opened there.
    pick(x, y) {
      const u = (x - glass.x) / glass.w + 0.5, w = (y - glass.y) / glass.h + 0.5, at = [crop.x + u * crop.z, crop.y + w * crop.w];
      if (flying.goal) return (flying.part > 0.8 && !tipped && inside.pick(flying.goal, at, flat)) || {};
      const star = town.people.find((p) => { const [a, b] = flat([p.x, p.y, p.z + 0.9]); return p.name && p.y - view.y > 2 && Math.hypot(a - at[0], b - at[1]) < 1.1 / (p.y - view.y); });
      if (star) return { label: star.name };
      // The nearest sign wins. The other signs of the city are scenery.
      const [sign] = signs.filter(({ art, box: [x_, , z_], mid, deep }) => {
        if (!show.says(art)) return false;
        const d = deep(mid[0]), [a, b] = [flat([x_[0], d, z_[0]]), flat([x_[1], d, z_[1]])];
        return d - view.y > 3 && at[0] > a[0] && at[0] < b[0] && at[1] > a[1] && at[1] < b[1];
      }).sort((a, b) => a.mid[1] - b.mid[1]);
      return sign ? { sign: nameOf(sign.art), label: show.says(sign.art)[0], quiet: true } : {};
    },
    // Sends the camera to a stop, or back to the window with nothing.
    fly(name) {
      if (name) prepare(name);
      this.point(null); inside.hover(null);
      Object.assign(closer, { k: 1, x: 0, y: 0 });
      return flying.go(name);
    },
    // Somebody points at a sign: it wakes up, and so does the house behind it. The camera stays where it is.
    point(name) {
      const sign = five[name] ?? null;
      pointed = sign && name;
      show.point(sign?.art);
      inside.wake(sign ? name : null);
    },
    // At a stop: a step closer to the place under the pointer (from the middle of the glass, -1 to 1), or back.
    // Returns false when there is no way back any more.
    nearer(factor, x, y) {
      const k = clamp(closer.k * factor, 1, 2.4);
      if (k === closer.k) return factor > 1;
      closer.x = inner(closer.x + x * (1 / closer.k - 1 / k), k); closer.y = inner(closer.y + y * (1 / closer.k - 1 / k), k); closer.k = k;
      return true;
    },
    pan(x, y) { closer.x = inner(closer.x - (2 * x) / closer.k, closer.k); closer.y = inner(closer.y - (2 * y) / closer.k, closer.k); },
    parts: () => [...main.children, ...below.children],
    // Bigger buffers only when the page itself changes size.
    resize(width, height) {
      const w = Math.min(width, 2560), h = Math.round((height * w) / width);
      if (city.width === w && city.height === h) return;
      city.setSize(w, h);
      calm.resize(w, h);
      wet.setSize(w >> 2, h >> 2);
      wetB.setSize(w >> 2, h >> 2);
      tiny.setSize(w >> 2, h >> 2);
      streak.uniforms.uStep.value.set(0, 0.0052);
      across.uniforms.uStep.value.set(1.1 / (w >> 2), 0);
      upward.uniforms.uStep.value.set(0, 1.6 / (h >> 2));
      blurA.setSize(w >> 2, h >> 2);
      blurB.setSize(w >> 2, h >> 2);
    },
    // walk: metres the city's eye moves for each unit the visitor moves.
    frame(t, dt, camera, state, walk = 2.25) {
      const tall = Math.tan((camera.fov * Math.PI) / 360), p = camera.position;
      const seen = visible(p.toArray(), four_.map(([x, y]) => ray.set(x * tall * camera.aspect, y * tall, -1).applyQuaternion(camera.quaternion).toArray()));
      screen.visible = !!seen;
      if (!seen) return;
      // The desk and the window each have their own framing.
      const q = clamp((2.5 - p.z) / 3.8, 0, 1), turn = q * q * (3 - 2 * q), mix = (a, b) => a + (b - a) * turn;
      let cx = mix(-0.96, 0.17);
      let cy = mix(3.17, 1.12);
      const half = 10 * mix(1.05, 1.07);
      const sx = LENS.x / half, sy = LENS.y / (half * 0.5625);
      // At the ends of the walk the city stops sliding before its edge can show.
      cx = seen.right - seen.left < (2 * LIMIT.x) / sx ? clamp(cx, seen.right - LIMIT.x / sx, seen.left + LIMIT.x / sx) : (seen.left + seen.right) / 2;
      // The same up and down: looking further than the city goes just stops there, so nothing is ever cut off in sight.
      const lowest = seen.bottom + (LENS.up - LIMIT.low) / sy, highest = seen.top - (LIMIT.high - LENS.up) / sy;
      cy = highest > lowest ? lowest : clamp(cy, highest, lowest);
      let l = Math.max(-LIMIT.x, (seen.left - cx) * sx), r = Math.min(LIMIT.x, (seen.right - cx) * sx);
      let b = Math.max(LIMIT.low, LENS.up + (seen.bottom - cy) * sy), u = Math.min(LIMIT.high, LENS.up + (seen.top - cy) * sy);
      if (r <= l || u <= b) return;
      screen.position.x = cx + (l + r) / 2 / sx;
      screen.position.y = cy + ((b + u) / 2 - LENS.up) / sy;
      screen.scale.set((r - l) / sx, (u - b) / sy, 1);

      // Draw only as many pixels as the window covers on the page.
      const zoom = city.height / (2 * tall * Math.max(1, p.z - SCREEN.z));
      const w = clamp(Math.round(screen.scale.x * zoom), 16, city.width), h = clamp(Math.round(screen.scale.y * zoom), 16, city.height);
      for (const key of ["haze", "veil", "near"]) air["u" + key[0].toUpperCase() + key.slice(1)].value = state[key];
      air.uLow.value.copy(state.low);
      air.uHigh.value.copy(state.high);
      shared.uTime.value = t;
      screen.material.uniforms.uGlass.value.set(l, b, r - l, u - b);
      used.value.set(w / city.width, h / city.height);
      // From end to end of the window you walk fifteen metres of city, and at each end you look a little to that side.
      const along = clamp((p.x - WALK.x) / (p.x > WALK.x ? WALK.right - WALK.x : WALK.x - WALK.left), -1, 1);
      const steps = clamp(mix((p.x - 0.14) * walk, 7.5 * along), -7.5, 7.5), aim = ASIDE * along * turn;
      l += aim; r += aim;
      // At the window the camera is where you stand. Otherwise it is somewhere above the streets.
      const calmly = !(dt > 0), wide = (r - l) / (u - b), home = [steps, 0, HEIGHT, (l + r) / 2, (b + u) / 2, (r - l) / 2, 0];
      const [x, y, z, across, up, half_, tilt] = flying.step(dt, home, wide, calmly), c = Math.cos(flying.roll), s = -Math.sin(flying.roll);
      const glideTo = calmly ? 1 : 1 - Math.exp(-dt * 9);
      [closer.k, closer.x, closer.y].forEach((v, i) => { closer.now[i] += (v - closer.now[i]) * glideTo; });
      const [near_, asideX, asideY] = closer.now;
      // A leaning picture needs corners, so it is taken a little bigger. The middle keeps its size.
      const more = flying.roll ? c + Math.abs(s) * Math.max(wide, 1 / wide) : 1;
      { const half = (more * half_) / near_, x_ = across + asideX * half_, y_ = up + (asideY * half_) / wide; l = x_ - half; r = x_ + half; b = y_ - half / wide; u = y_ + half / wide; }
      shared.uCrop.value.set(l, b, r - l, u - b);
      shared.uTilt.value.set(Math.cos(tilt), Math.sin(tilt));
      round.value = flatBall + (1 - flatBall) * clamp(tilt * 2, 0, 1);
      const glide = screen.material.uniforms;
      glide.uLean.value.set(c / more, s / more, wide);
      // Only a flight smears: the shutter stays open for a fiftieth of a second, however fast the pictures come.
      const open = flying.away && dt > 0 && last ? Math.min(1, 0.02 / dt) : 0;
      glide.uGone.value.set(0, 0, 0);
      if (open && Math.hypot(x - last.eye[0], y - last.eye[1], z - last.eye[2]) / dt > 6) {
        glide.uTiltPast.value.set(Math.cos(tilt + (last.tilt - tilt) * open), Math.sin(tilt + (last.tilt - tilt) * open));
        glide.uGone.value.set((x - last.eye[0]) * open, (y - last.eye[1]) * open, (z - last.eye[2]) * open);
        glide.uPast.value.lerpVectors(shared.uCrop.value, last.crop, open);
      }
      last = { eye: [x, y, z], crop: shared.uCrop.value.clone(), tilt };
      pixel.value = (u - b) / h;
      lean.value = clamp(x, -7.5, 7.5);
      Object.assign(crop, { x: l, y: b, z: r - l, w: u - b });
      tipped = tilt > 0.01;
      // What a tipped camera sees, as slopes along the avenue: enough to know who has to be drawn.
      const [ct, st] = [Math.cos(tilt), Math.sin(tilt)], slope = (v) => (st + v * ct) / Math.max(0.12, ct - v * st), spread = 1 / Math.max(0.12, ct - Math.max(b * st, u * st));
      Object.assign(view, { x, y, z, l: l * spread, r: r * spread, b: slope(b), u: slope(u) });
      Object.assign(glass, { x: screen.position.x, y: screen.position.y, w: screen.scale.x, h: screen.scale.y });
      const best = Object.entries(stops).filter(([, s]) => s.map).map(([name, s]) => { s.shows = dt > 0 ? Math.min(1, s.shows + dt / 0.4) : 1; return { name, s, k: flying.away ? flying.near(name) * s.shows : 0 }; }).sort((a, b) => b.k - a.k);
      ["A", "B"].forEach((n, i) => {
        const { name, s, k = 0 } = best[i] ?? {};
        spots["uStop" + n].value.w = k;
        if (!k) return;
        spots["uStop" + n].value.set(...STOPS[name].eye, k);
        spots["uMid" + n].value.set(...shotOf(STOPS[name]));
        spots["tStop" + n].value = s.map; spots[`tStop${n}Far`].value = s.far;
      });
      shared.uMove.value = dt > 0 ? 1 : 0;
      drive(dt, t, view, state.wet > 0.25);
      show.frame(dt, calmly);
      words.frame(dt, calmly);
      inside.frame({ dt, still: calmly, goal: flying.goal, part: flying.part, aspect: wide, half: half_ });
      heights.frame(h);
      giants.frame(t);
      rail.frame(t);
      spin.nyball.value = t * 0.25;
      if (spin.ball) spin.ball.value = Math.sin(t * 0.35) * 0.5;

      const from = [x, y, z], close = flying.away ? 1.2 : 6; // the poster is only four metres away
      look(from, l, r, b, u, close, 9000, tilt);
      const count = renderer.info.render;
      cost.triangles = cost.calls = 0;
      const pass = (target, scene, cam, wide, high) => {
        target.viewport.set(0, 0, wide, high);
        renderer.setRenderTarget(target);
        renderer.render(scene, cam);
        cost.triangles += count.triangles;
        cost.calls += count.calls;
      };
      renderer.setClearColor(0, 0);
      shared.uView.value.set(wet.width, wet.height);
      pass(wet, below, eye, wet.width, wet.height);
      // Wet asphalt smears lights up and down, so the mirrored picture is smeared first.
      quad.material = streak;
      pass(wetB, stage, lens, wetB.width, wetB.height);
      // First a tiny picture without the signs, blurred: that is what frosted glass lets through.
      eye.layers.set(0);
      shared.uView.value.set(tiny.width, tiny.height);
      pass(tiny, main, eye, tiny.width, tiny.height);
      quad.material = across;
      pass(blurB, stage, lens, blurB.width, blurB.height);
      quad.material = upward;
      pass(blurA, stage, lens, blurA.width, blurA.height);
      // Then everything at once, so its edges are smoothed only once.
      eye.layers.enable(1);
      shared.uView.value.set(w, h);
      const [jx, jy] = calm.aside(), px = (r - l) / w;
      look(from, l + jx * px, r + jx * px, b + jy * pixel.value, u + jy * pixel.value, close, 9000, tilt);
      shared.uShift.value.set((2 * jx) / w, (2 * jy) / h); // what must not be mixed is drawn without the step to the side
      pass(city, main, eye, w, h);
      shared.uShift.value.set(0, 0);
      // Mixed with the pictures before it, so nothing thinner than a pixel can blink.
      quad.material = calm.material;
      screen.material.uniforms.tCity.value = calm.run((target, wide, high) => pass(target, stage, lens, wide, high), from, w, h);
      renderer.setRenderTarget(null);
    },
  };
}
