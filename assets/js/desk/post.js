// Film-style finishing. The scene renders into a high-range buffer, bright
// areas bleed into a soft bloom, and one last pass maps the result to the screen.
import * as T from "../../vendor/three.js";

const HALF_FLOAT = 1016;
const LEVELS = 6;

const QUAD = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0., 1.);
}`;

// Keep only what is brighter than paper white, with a soft shoulder.
const BRIGHT = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tMap;
uniform vec2 uTexel;
uniform float uThreshold, uKnee;
vec3 keep(vec2 uv) {
  vec3 c = min(texture2D(tMap, uv).rgb, vec3(48.));
  float peak = max(c.r, max(c.g, c.b));
  float soft = clamp(peak - uThreshold + uKnee, 0., 2. * uKnee);
  soft = soft * soft / (4. * uKnee + 1e-4);
  return c * max(soft, peak - uThreshold) / max(peak, 1e-4);
}
void main() {
  vec3 c = keep(vUv + uTexel * vec2(-.5, -.5)) + keep(vUv + uTexel * vec2(.5, -.5)) +
           keep(vUv + uTexel * vec2(-.5, .5)) + keep(vUv + uTexel * vec2(.5, .5));
  gl_FragColor = vec4(c * .25, 1.);
}`;

const DOWN = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tMap;
uniform vec2 uTexel;
void main() {
  vec3 c = texture2D(tMap, vUv).rgb * 4.;
  c += texture2D(tMap, vUv + uTexel * vec2(-1., -1.)).rgb + texture2D(tMap, vUv + uTexel * vec2(1., -1.)).rgb;
  c += texture2D(tMap, vUv + uTexel * vec2(-1., 1.)).rgb + texture2D(tMap, vUv + uTexel * vec2(1., 1.)).rgb;
  gl_FragColor = vec4(c / 8., 1.);
}`;

const UP = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tMap, tAdd;
uniform vec2 uTexel;
void main() {
  vec3 c = texture2D(tMap, vUv).rgb * 4.;
  c += (texture2D(tMap, vUv + uTexel * vec2(-1., 0.)).rgb + texture2D(tMap, vUv + uTexel * vec2(1., 0.)).rgb +
        texture2D(tMap, vUv + uTexel * vec2(0., -1.)).rgb + texture2D(tMap, vUv + uTexel * vec2(0., 1.)).rgb) * 2.;
  c += texture2D(tMap, vUv + uTexel * vec2(-1., -1.)).rgb + texture2D(tMap, vUv + uTexel * vec2(1., -1.)).rgb +
       texture2D(tMap, vUv + uTexel * vec2(-1., 1.)).rgb + texture2D(tMap, vUv + uTexel * vec2(1., 1.)).rgb;
  gl_FragColor = vec4(c / 16. + texture2D(tAdd, vUv).rgb, 1.);
}`;

const FINISH = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tMap, tBloom;
uniform float uBloom, uExposure, uTime, uGrain;
uniform vec2 uTexel;
float luma(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
vec3 film(vec3 x) {
  return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.);
}
void main() {
  // A hair of lens fringing toward the corners.
  vec2 off = (vUv - .5) * dot(vUv - .5, vUv - .5) * uTexel * 7.;
  vec3 col = vec3(texture2D(tMap, vUv + off).r, texture2D(tMap, vUv).g, texture2D(tMap, vUv - off).b);
  vec3 bloom = texture2D(tBloom, vUv).rgb / ${LEVELS}.;
  col = (col + bloom * uBloom) * uExposure;
  // Roll highlights off like film, but hold on to hue in saturated neon.
  float l = luma(col);
  vec3 held = col * (film(vec3(l)).r / max(l, 1e-4));
  col = mix(held, film(col), .55);
  col = mix(col, vec3(1.), smoothstep(.85, 1.6, max(held.r, max(held.g, held.b))) * .35);
  // Cool shadows, warm highlights.
  float tone = luma(col);
  col *= mix(vec3(.94, 1., 1.07), vec3(1.04, 1., .95), smoothstep(.05, .7, tone));
  col = mix(vec3(tone), col, 1.06);
  // Encode for the display and break up banding.
  col = mix(col * 12.92, 1.055 * pow(max(col, 0.), vec3(1. / 2.4)) - .055, step(.0031308, col));
  float grain = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 61., vec2(12.9898, 78.233))) * 43758.5453) - .5;
  col += grain * uGrain * (1. - tone * .6);
  gl_FragColor = vec4(col, 1.);
}`;

export function finishing(renderer, { samples = 4 } = {}) {
  const stage = new T.Scene(),
    lens = new T.PerspectiveCamera();
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  stage.add(quad);
  const material = (fragmentShader, uniforms) =>
    new T.ShaderMaterial({ vertexShader: QUAD, fragmentShader, uniforms, depthTest: false, depthWrite: false });
  const texel = () => ({ value: new T.Vector2() });
  const bright = material(BRIGHT, { tMap: { value: null }, uTexel: texel(), uThreshold: { value: 1 }, uKnee: { value: 0.5 } });
  const down = material(DOWN, { tMap: { value: null }, uTexel: texel() });
  const up = material(UP, { tMap: { value: null }, tAdd: { value: null }, uTexel: texel() });
  const finish = material(FINISH, {
    tMap: { value: null },
    tBloom: { value: null },
    uTexel: texel(),
    uBloom: { value: 0.36 },
    uExposure: { value: 1.12 },
    uTime: { value: 0 },
    uGrain: { value: 0.012 },
  });
  const buffer = (options) => new T.WebGLRenderTarget(2, 2, { type: HALF_FLOAT, depthBuffer: false, ...options });
  const frame = buffer({ depthBuffer: true, samples });
  const chain = Array.from({ length: LEVELS }, () => buffer());
  const blurred = Array.from({ length: LEVELS - 1 }, () => buffer());
  function pass(shader, target) {
    quad.material = shader;
    renderer.setRenderTarget(target);
    renderer.render(stage, lens);
  }
  return {
    settings: finish.uniforms,
    resize(width, height) {
      frame.setSize(width, height);
      let w = width,
        h = height;
      chain.forEach((level, i) => {
        w = Math.max(2, Math.round(w / 2));
        h = Math.max(2, Math.round(h / 2));
        level.setSize(w, h);
        blurred[i]?.setSize(w, h);
      });
      finish.uniforms.uTexel.value.set(1 / width, 1 / height);
    },
    render(scene, camera, time) {
      renderer.setRenderTarget(frame);
      renderer.render(scene, camera);
      bright.uniforms.tMap.value = frame.texture;
      bright.uniforms.uTexel.value.set(1 / frame.width, 1 / frame.height);
      pass(bright, chain[0]);
      for (let i = 1; i < LEVELS; i++) {
        down.uniforms.tMap.value = chain[i - 1].texture;
        down.uniforms.uTexel.value.set(1 / chain[i - 1].width, 1 / chain[i - 1].height);
        pass(down, chain[i]);
      }
      // Walk back up, adding each sharper level to the widening glow.
      let wide = chain[LEVELS - 1];
      for (let i = LEVELS - 2; i >= 0; i--) {
        up.uniforms.tMap.value = wide.texture;
        up.uniforms.tAdd.value = chain[i].texture;
        up.uniforms.uTexel.value.set(1 / wide.width, 1 / wide.height);
        pass(up, blurred[i]);
        wide = blurred[i];
      }
      finish.uniforms.tMap.value = frame.texture;
      finish.uniforms.tBloom.value = wide.texture;
      finish.uniforms.uTime.value = time;
      pass(finish, null);
    },
  };
}
