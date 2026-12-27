// The stars. The bright ones stand where they really are over New York at this very minute, seen up the
// avenue; the faint ones in between are made up. Clouds hide them, and so does the glow of the city near the horizon.
import * as T from "../../vendor/three.js";
import { ADD, HEAVEN } from "./night.js?v=city-1";

// Hours of right ascension, degrees of declination, brightness (small is bright).
// prettier-ignore
export const BRIGHT = [
  [11.062,61.75,1.8],[11.031,56.38,2.4],[11.897,53.69,2.4],[12.257,57.03,3.3],[12.9,55.96,1.8],[13.399,54.93,2.2],[13.792,49.31,1.9], // the Big Dipper
  [2.53,89.26,2],[14.845,74.16,2.1],[15.345,71.83,3],[17.537,86.59,4.4],[16.766,82.04,4.2],[15.734,77.79,4.3],[16.292,75.76,4.9], // the Little Dipper, with the North Star first
  [0.675,56.54,2.2],[0.153,59.15,2.3],[0.945,60.72,2.2],[1.43,60.24,2.7],[1.907,63.67,3.4], // Cassiopeia
  [21.31,62.59,2.5],[21.478,70.56,3.2],[23.656,77.63,3.2],[22.181,58.2,3.4],[22.828,66.2,3.5], // Cepheus
  [17.943,51.49,2.2],[17.507,52.3,2.8],[16.4,61.51,2.7],[14.073,64.38,3.7],[15.415,58.97,3.3],[17.146,65.71,3.2],[19.209,67.66,3.1], // Draco
  [3.405,49.86,1.8],[3.136,40.96,2.1],[3.08,53.51,2.9],[3.715,47.79,3],[3.964,40.01,2.9],[3.902,31.88,2.9], // Perseus
  [5.278,46,0.1],[5.992,44.95,1.9],[5.995,37.21,2.6],[4.95,33.17,2.7],[5.438,28.61,1.7], // Auriga, with Capella first
  [20.69,45.28,1.3],[20.37,40.26,2.2],[20.77,33.97,2.5],[19.75,45.13,2.9],[19.512,27.96,3.1], // the Swan
  [18.616,38.78,0],[18.835,33.36,3.5],[18.982,32.69,3.3],[19.846,8.87,0.8],[19.771,10.61,2.7], // Vega and Altair
  [0.14,29.09,2.1],[1.162,35.62,2.1],[2.065,42.33,2.1],[23.063,28.08,2.4],[23.079,15.21,2.5],[0.22,15.18,2.8],[21.736,9.88,2.4], // Andromeda and Pegasus
  [2.12,23.46,2],[1.911,20.81,2.6],[4.599,16.51,0.9],[3.791,24.11,2.9],[3.819,24.05,3.6],[3.748,24.11,3.7],[3.763,24.37,3.9],[3.772,23.95,4.2], // Aries, Aldebaran, the Seven Sisters
  [7.577,31.89,1.6],[7.755,28.03,1.1],[6.629,16.4,1.9],[5.919,7.41,0.5],[5.242,-8.2,0.1],[5.419,6.35,1.6],[5.679,-1.94,1.8],[5.604,-1.2,1.7],[5.533,-0.3,2.2],[5.796,-9.67,2.1], // the Twins and Orion
  [7.655,5.22,0.4],[6.752,-16.72,-1.5],[10.14,11.97,1.4],[10.333,19.84,2],[11.818,14.57,2.1],[11.235,20.52,2.6], // Procyon, Sirius, the Lion
  [14.261,19.18,0],[14.75,27.07,2.4],[14.535,38.31,3],[15.032,40.39,3.5],[13.911,18.4,2.7],[15.578,26.71,2.2],[12.934,38.32,2.9], // Arcturus and its neighbours
  [16.504,21.49,2.8],[16.688,31.6,2.8],[16.715,38.92,3.5],[17.251,36.81,3.2],[13.42,-11.16,1],[17.582,12.56,2.1], // Hercules, Spica
];
const PLACE = { lat: 40.758, lon: -73.9855 }, STREET = 29; // Times Square, and how far its avenues turn from north towards east
const rad = Math.PI / 180;
// Where a star stands right now, as a direction: x to the right, y up the avenue, z up.
export function direction(hours, dec, when = new Date()) {
  const days = when.getTime() / 864e5 - 10957.5, turned = (280.46062 + 360.98564737 * days + PLACE.lon - hours * 15) * rad, d = dec * rad, l = PLACE.lat * rad;
  const up = Math.sin(d) * Math.sin(l) + Math.cos(d) * Math.cos(l) * Math.cos(turned), north = Math.sin(d) * Math.cos(l) - Math.cos(d) * Math.sin(l) * Math.cos(turned), east = -Math.cos(d) * Math.sin(turned);
  const c = Math.cos(STREET * rad), s = Math.sin(STREET * rad);
  return [east * c - north * s, east * s + north * c, up];
}

export function stars({ put, main, shared, clouds, small }) {
  const at = [], look = []; // look: size in pixels, brightness, colour from orange to blue, its own number
  let seed = 77;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const add = (d, magnitude, warm) => { if (d[2] < 0.05) return; at.push(...d); const k = 10 ** (-0.4 * magnitude); look.push(1.7 + 4.2 * k ** 0.3, 0.7 + 3 * k ** 0.45, warm, random()); };
  const now = new Date();
  for (const [h, dec, m] of BRIGHT) add(direction(h, dec, now), m, random());
  for (let i = 0; i < (small ? 900 : 1500); i++) { const z = 0.05 + 0.95 * random(), a = random() * Math.PI * 2, r = Math.sqrt(1 - z * z); add([Math.cos(a) * r, Math.sin(a) * r, z], 3.4 + 2.6 * random() ** 0.45, random()); }
  const geometry = new T.BufferGeometry(), size = { value: 1 };
  geometry.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  geometry.setAttribute("aLook", new T.Float32BufferAttribute(look, 4));
  put(main, new T.Points(geometry, new T.ShaderMaterial({ ...ADD, uniforms: { ...shared, tSky: { value: clouds }, uSize: size },
    vertexShader: /* glsl */ `
attribute vec4 aLook; uniform float uTime, uMove, uHaze, uSize; varying vec3 vInk; ${HEAVEN}
void main() {
  gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + position * 2800., 1.);
  float cloud = dot(heaven(position, uTime), vec3(.25, .5, .25)), low = smoothstep(.04, .38, position.z), twinkle = 1. + uMove * .34 * sin(uTime * (1.3 + 3.1 * aLook.w) + aLook.w * 61.) * (1.2 - low);
  vInk = mix(vec3(1., .80, .62), vec3(.70, .84, 1.), aLook.z) * aLook.y * twinkle * (.40 + .60 * low) * (1. - .88 * smoothstep(.030, .125, cloud)) * exp(-uHaze * 5.);
  gl_PointSize = aLook.x * uSize;
}`,
    fragmentShader: /* glsl */ `varying vec3 vInk; void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vInk * (smoothstep(1., .0, r) * .8 + exp(-r * r * 9.)), 0.); }` })), 3, "stars");
  return { frame(high) { size.value = Math.max(1, high / 900) * 1.15; } };
}
