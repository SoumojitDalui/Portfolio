// New York in 2077 outside the window: one street, path-traced ahead of time as a
// seamless film for night, dusk and day. Weather, fog, the rooftop clock and the arena's sign are live.
import * as T from "../../vendor/three.js";
import { COMMON, RAIN, SNOW, GLASS } from "./shaders.js?v=harbor-1";
import { SCREEN, place } from "./framing.js?v=houses-1";
import { openFilm } from "./film.js?v=street-4";

// film: false shows the still picture alone.
export const SCENES = {
  night: { file: "night", film: true },
  twilight: { file: "dusk", film: true },
  day: { file: "day", film: true },
};
const asset = (name) => new URL("../../city/" + name, import.meta.url).href;

// haze: how fast things fade with distance. veil: how much of the sky it can hide.
// near: haze that lies on everything. dim and grey only affect daylight, never lit signs.
const WEATHER = {
  clear: { haze: 0, veil: 0, near: 0, dim: 1, grey: 0, wet: 0, rain: 0, snow: 0 },
  cloudy: { haze: 0.3, veil: 0.86, near: 0, dim: 0.86, grey: 0.55, wet: 0, rain: 0, snow: 0 },
  fog: { haze: 3.2, veil: 0.97, near: 0.2, dim: 0.84, grey: 0.6, wet: 0, rain: 0, snow: 0 },
  rain: { haze: 0.8, veil: 0.93, near: 0.03, dim: 0.72, grey: 0.6, wet: 1, rain: 0.55, snow: 0 },
  storm: { haze: 1.1, veil: 0.96, near: 0.04, dim: 0.52, grey: 0.7, wet: 1, rain: 1, snow: 0 },
  snow: { haze: 1.3, veil: 0.94, near: 0.05, dim: 0.88, grey: 0.6, wet: 0, rain: 0, snow: 1 },
};
// The colour of haze near the street and high up, the light caught in drops, and the share of daylight.
const LIGHT = {
  night: { low: "#6d4a69", high: "#34365a", drop: "#0e566b", sun: 0 },
  twilight: { low: "#c08a78", high: "#6d6286", drop: "#ff9f63", sun: 0.5 },
  day: { low: "#a3abb3", high: "#8f9dac", drop: "#a2cbe5", sun: 1 },
};
const SEASONS = {
  winter: [0.93, 0.98, 1.06],
  spring: [1, 1, 1],
  summer: [1.04, 1, 0.95],
  autumn: [1.06, 0.98, 0.9],
};
const COLORS = ["low", "high", "drop"];
const NUMBERS = ["haze", "veil", "near", "dim", "grey", "wet", "rain", "snow", "sun"];

export function outlook(light, weather, effects = {}) {
  const sky = LIGHT[light] ?? LIGHT.night,
    air = { ...(WEATHER[weather] ?? WEATHER.clear) };
  if (weather === "cloudy" && effects.cloud !== undefined) air.veil *= 0.55 + 0.45 * effects.cloud;
  if (air.rain) air.rain = effects.intensity ?? air.rain;
  if (air.snow) air.snow = effects.intensity ?? air.snow;
  air.wet *= Math.min(1, air.rain * 2);
  const out = { ...air, sun: sky.sun, storm: weather === "storm" };
  for (const key of COLORS) out[key] = new T.Color(sky[key]);
  out.tint = new T.Vector3(...(SEASONS[effects.season] ?? SEASONS.spring)).lerp(
    new T.Vector3(1, 1, 1),
    1 - sky.sun
  );
  return out;
}

const STREET = {
  vertexShader: /* glsl */ `
varying vec2 vFace;
void main() {
  vFace = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`,
  fragmentShader: /* glsl */ `
uniform sampler2D tFrom, tTo, tFar, tClock, tSign;
uniform float uFade, uHaze, uVeil, uNear, uDim, uGrey, uSun, uFlash, uTime, uSign;
uniform vec3 uLow, uHigh, uTint;
varying vec2 vFace;
float hash21(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1., 0.)), f.x),
             mix(hash21(i + vec2(0., 1.)), hash21(i + vec2(1., 1.)), f.x), f.y);
}
// Every picture is 1248 rows high: 1080 of street, then a strip that says which pixels are flying cars.
vec2 street(vec2 at) { return vec2(at.x, (at.y * 1080. + 168.) / 1248.); }
vec3 film(vec2 at) { at = street(at); return mix(texture2D(tFrom, at).rgb, texture2D(tTo, at).rgb, uFade); }
// How much of this pixel is flying car. The strip holds rows 148 to 452 of the street at half height.
float car(vec2 at) {
  at.y = (160. - (clamp((1. - at.y) * 1080., 146., 454.) - 148.) * .5) / 1248.;
  float share = mix(texture2D(tFrom, at).g, texture2D(tTo, at).g, uFade);
  return smoothstep(.03, .97, pow(share, .4545));
}
// Full detail on purpose: inside a branch the graphics chip cannot work out the right level.
vec3 beside(float x) {
  vec2 at = street(vec2(x, vFace.y));
  return mix(textureLod(tFrom, at, 0.).rgb, textureLod(tTo, at, 0.).rgb, uFade);
}
// Two boards in the street carry live text. Their place in the picture: left, bottom, right, top.
// Nothing in the film ever passes in front of them.
const vec4 CLOCK = vec4(.67240, .69491, .70547, .71250), SIGN = vec4(.63646, .23889, .87604, .26574);
vec3 board(vec3 col, vec4 at, sampler2D text, vec3 ink, vec3 glow) {
  vec2 face = (vFace - at.xy) / (at.zw - at.xy);
  vec2 lit = texture2D(text, face).rg;
  if (face.x <= 0. || face.x >= 1. || face.y <= 0. || face.y >= 1.) return col;
  // Fill the filmed letters with the panel beside them, then light the new ones.
  vec3 panel = mix(beside(at.x + .001), beside(at.z - .001), face.x);
  return panel + ink * lit.r + glow * lit.g;
}
void main() {
  vec3 col = film(vFace);
  col = board(col, CLOCK, tClock, vec3(1., .098, .024), vec3(.10, .004, .002));
  if (uSign > .5) col = board(col, SIGN, tSign, vec3(1., .55, .05), vec3(.07, .018, .002));
  // The page finishes everything like film. Daylight already had that once, so ease it back first.
  col = pow(col, vec3(1. + .3 * uSun)) * (1. - .2 * uSun);
  float bright = max(col.r, max(col.g, col.b)), dull = min(col.r, min(col.g, col.b));
  float vivid = smoothstep(.55, .9, (bright - dull) / max(bright, .001)) * smoothstep(.08, .4, bright);
  // Clouds and rain take light from the day. Lit signs and windows keep their colour.
  float daylight = uSun * (1. - vivid);
  col = mix(col, vec3(dot(col, vec3(.2126, .7152, .0722))) * vec3(.94, 1., 1.06), uGrey * daylight);
  col *= mix(1., uDim, daylight) * uTint;
  // Haze follows how far away each part of the street really is.
  float far = texture2D(tFar, vFace).r;
  // Flying cars are in front of the sky, so they only get the little haze that is before them.
  float flying = car(vFace);
  if (uHaze > .001) {
    float thick = min(1. - pow(max(1. - far, 0.), uHaze) * (1. - uNear), uVeil);
    float before = min(1. - pow(.86, uHaze) * (1. - uNear), uVeil);
    float height = smoothstep(.12, .95, vFace.y);
    vec2 drift = vFace * vec2(5., 9.) + vec2(uTime * .012, 0.);
    float billow = vnoise(drift) * .6 + vnoise(drift * 2.6 + 7.) * .4;
    vec3 haze = mix(uLow, uHigh, height) * mix(1., .72 + .56 * billow, far) * mix(1., mix(uDim, 1., .35), uSun);
    col = mix(col, haze, mix(thick, before, flying));
  }
  col += vec3(.45, .55, .85) * uFlash * (.1 + .75 * far * (1. - flying));
  gl_FragColor = vec4(col, 1.);
}`,
};

// The face of a lit board. Red holds the letters, green their glow.
function lettering(width, height, size) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d"),
    texture = new T.CanvasTexture(canvas);
  let shown;
  return {
    texture,
    show(text) {
      if (!text || text === shown) return;
      shown = text;
      c.globalCompositeOperation = "source-over";
      c.fillStyle = "#000";
      c.fillRect(0, 0, width, height);
      c.globalCompositeOperation = "lighter";
      c.font = `700 ${size}px Chakra, sans-serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.shadowColor = "#0f0";
      for (const [color, blur] of [
        ["#0f0", size * 0.36],
        ["#f00", 0],
      ]) {
        c.shadowBlur = blur;
        c.fillStyle = color;
        c.fillText(text, width / 2, height * 0.53, width * 0.88);
      }
      texture.needsUpdate = true;
    },
  };
}

// The arena's sign shows the message in assets/status.json, checked once a minute.
function follow(show) {
  const check = async () => {
    if (document.hidden) return;
    try {
      const response = await fetch(new URL("../../status.json", import.meta.url), { cache: "no-store" });
      if (response.ok) show(signText((await response.json()).message));
    } catch {
      // Keep the last message.
    }
  };
  check();
  setInterval(check, 60000);
}
export function signText(message) {
  return typeof message === "string" ? message.replace(/\s+/g, " ").trim().slice(0, 36).toUpperCase() : "";
}

export function cityscape(scene) {
  const world = new T.Group();
  // tools/bake leaves anything with this name out of the room's lighting.
  world.name = "skyline";
  scene.add(world);
  const outside = (object, order) => {
    object.frustumCulled = false;
    object.raycast = () => {};
    object.renderOrder = order;
    world.add(object);
    return object;
  };

  const state = outlook("night", "clear");
  let goal = state;
  const plain = (r, g, b) => {
    const texture = new T.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
    texture.needsUpdate = true;
    return texture;
  };
  const dark = plain(4, 3, 8);
  const clock = lettering(256, 80, 72),
    sign = lettering(1408, 88, 74);
  const uniforms = {
    tFrom: { value: dark },
    tTo: { value: dark },
    tFar: { value: plain(0, 0, 0) },
    tClock: { value: clock.texture },
    tSign: { value: sign.texture },
    uSign: { value: 0 },
    uFade: { value: 1 },
    uHaze: { value: 0 },
    uVeil: { value: 0 },
    uNear: { value: 0 },
    uDim: { value: 1 },
    uGrey: { value: 0 },
    uSun: { value: 0 },
    uFlash: { value: 0 },
    uTime: { value: 0 },
    uLow: { value: state.low },
    uHigh: { value: state.high },
    uTint: { value: state.tint },
  };
  const street = outside(
    new T.Mesh(
      new T.PlaneGeometry(SCREEN.width, SCREEN.height),
      new T.ShaderMaterial({ uniforms, ...STREET, depthWrite: false })
    ),
    -5
  );
  street.position.z = SCREEN.z;
  new T.TextureLoader().load(asset("distance.webp"), (picture) => (uniforms.tFar.value = picture));

  follow((message) => {
    sign.show(message);
    uniforms.uSign.value = message ? 1 : 0;
  });

  // ---------------------------------------------------------------- the film
  const small = matchMedia("(max-width:640px),(max-height:480px)").matches;
  const frugal = navigator.connection?.saveData;
  const loader = new T.TextureLoader();
  const stills = {};
  const texture = (image) => {
    const map = image.isTexture ? image : new T.CanvasTexture(image);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    map.filmed = !image.isTexture;
    return map;
  };
  const still = (name) =>
    (stills[name] ??= loader.loadAsync(asset(SCENES[name].file + ".webp")).then(texture, (error) => {
      delete stills[name];
      throw error;
    }));
  let wanted, reel, moving, opening, fading;

  function fadeTo(map, seconds) {
    if (uniforms.tTo.value === map) return;
    uniforms.tFrom.value = uniforms.tTo.value;
    uniforms.tTo.value = map;
    uniforms.uFade.value = 0;
    fading = seconds;
  }
  function closeReel() {
    opening?.abort();
    reel?.close();
    opening = reel = moving = null;
  }
  // Show another time of day: first its still picture, then the film that starts from it.
  async function show(name) {
    if (name === wanted) return;
    const first = !wanted;
    wanted = name;
    try {
      const picture = await still(name);
      if (name !== wanted) return;
      fadeTo(picture, first ? 0 : 1.6);
      closeReel();
    } catch {
      // Offline or missing: keep what is showing, and try again at the next change.
      if (name === wanted) wanted = undefined;
    }
  }
  async function roll(name) {
    const controller = (opening = new AbortController());
    try {
      const next = await openFilm(asset(SCENES[name].file + (small ? "-small" : "") + ".mp4"), controller.signal);
      if (name !== wanted || controller.signal.aborted) return next.close();
      reel = next;
      moving = texture(reel.picture);
      moving.name = name;
      fadeTo(moving, 0.4);
    } catch {
      // The still picture stays. A tap lets browsers that block silent films try once more.
      addEventListener("pointerdown", () => opening === controller && (opening = null), { once: true });
    }
  }
  document.addEventListener("visibilitychange", () => document.hidden && reel?.pause());

  // ---------------------------------------------------------------- weather in front of the street
  const weather = {
    uTime: uniforms.uTime,
    uHorizon: { value: state.drop },
    uWet: { value: 0 },
    uRain: { value: 0 },
    uSnow: { value: 0 },
    uSlant: { value: 0.1 },
    uPx: { value: 900 },
  };
  const shader = (source) =>
    new T.ShaderMaterial({
      uniforms: weather,
      vertexShader: COMMON + source.vertex,
      fragmentShader: COMMON + source.fragment,
      transparent: true,
      depthWrite: false,
    });
  const seeds = (count) => Float32Array.from({ length: count * 4 }, Math.random);
  const drop = new T.PlaneGeometry(),
    drops = 2200,
    flakes = 5200;
  drop.setAttribute("aSeed", new T.InstancedBufferAttribute(seeds(drops), 4));
  const rain = outside(new T.InstancedMesh(drop, shader(RAIN), drops), 5);
  const flake = new T.BufferGeometry();
  flake.setAttribute("position", new T.Float32BufferAttribute(new Float32Array(flakes * 3), 3));
  flake.setAttribute("aSeed", new T.Float32BufferAttribute(seeds(flakes), 4));
  const snow = outside(new T.Points(flake, shader(SNOW)), 5);
  // Rain beads on the inside of the pane.
  const pane = outside(new T.Mesh(new T.PlaneGeometry(7.6, 3.7), shader(GLASS)), 6);
  pane.position.set(-0.275, 2.29, -2.06);

  // ---------------------------------------------------------------- frame
  const corner = [-1, 1].flatMap((x) => [-1, 1].map((y) => [x, y])),
    ray = new T.Vector3();
  let strike = 6,
    flash = 0;
  function frame(t, dt, camera, pixels, paused) {
    const k = paused ? 1 : 1 - Math.exp(-dt * 2.4);
    for (const key of COLORS) state[key].lerp(goal[key], k);
    for (const key of NUMBERS) state[key] += (goal[key] - state[key]) * k;
    state.tint.lerp(goal.tint, k);
    uniforms.uTime.value = t;
    uniforms.uHaze.value = state.haze;
    uniforms.uVeil.value = state.veil;
    uniforms.uNear.value = state.near;
    uniforms.uDim.value = state.dim;
    uniforms.uGrey.value = state.grey;
    uniforms.uSun.value = state.sun;
    weather.uWet.value = state.wet;
    weather.uRain.value = state.rain;
    weather.uSnow.value = state.snow;
    const tall = Math.tan((camera.fov * Math.PI) / 360);
    // Flakes keep their size on screen when the view zooms.
    weather.uPx.value = (1.35 * pixels) / (2 * tall);
    rain.visible = state.rain > 0.02;
    snow.visible = state.snow > 0.02;
    // Right at the glass the beads would be as big as eyes.
    pane.visible = state.wet > 0.02 && !(square && camera.position.z < 0);

    // Keep the film's edges behind the window frame, wherever the camera goes.
    const at = place(
      camera.position.toArray(),
      corner.map(([x, y]) => ray.set(x * tall * camera.aspect, y * tall, -1).applyQuaternion(camera.quaternion).toArray())
    );
    street.position.x = at.x;
    street.position.y = at.y;
    street.scale.set(at.scale, at.scale, 1);
    street.visible = at.seen && !square;
    if (square) square.frame(t, paused ? 0 : dt, camera, state);

    if (paused || !at.seen || square) reel?.pause();
    else if (reel) {
      if (reel.step(performance.now())) {
        moving.image = reel.picture;
        moving.needsUpdate = true;
      }
    } else if (!opening && wanted && uniforms.uFade.value === 1 && SCENES[wanted].film && !frugal) roll(wanted);
    if (uniforms.uFade.value < 1) {
      uniforms.uFade.value = fading && !paused ? Math.min(1, uniforms.uFade.value + dt / fading) : 1;
      if (uniforms.uFade.value === 1) {
        // Stills are kept for next time. A finished film gives its memory back.
        const past = uniforms.tFrom.value;
        uniforms.tFrom.value = uniforms.tTo.value;
        if (past.filmed && past !== uniforms.tTo.value) past.dispose();
      }
    }

    // Lightning is skipped when motion is reduced.
    flash = Math.max(0, flash - dt * 5.5);
    if (goal.storm && !paused) {
      strike -= dt;
      if (strike < 0) {
        flash = 0.55 + Math.random() * 0.3;
        strike = Math.random() < 0.35 ? 0.16 : 5 + Math.random() * 9;
      }
    }
    uniforms.uFlash.value = flash;
    if (square) square.flash.value = flash;
    return flash;
  }

  // The live Times Square in place of the film (see choice.js and live.js).
  let square;
  async function live(renderer) {
    const { liveCity } = await import("./live.js?v=city-1");
    square = await liveCity(renderer, { small });
    outside(square.screen, -4);
    return square;
  }

  return {
    live,
    // Resolves once there is a picture to look at.
    show,
    update(light, kind, wind = 12, effects) {
      goal = outlook(light, kind, effects);
      clock.show(effects?.clock);
      weather.uSlant.value = 0.05 + (Math.min(wind, 70) / 70) * 0.5;
      show(light);
    },
    frame,
  };
}
