// GLSL for the skyline. Every pattern is computed per pixel and filtered with
// screen-space derivatives, so nothing blurs or shimmers as the camera zooms.
export const COMMON = /* glsl */ `
uniform float uTime, uGround, uOrb, uHalo, uLit, uWin, uNeon, uSign, uStars, uCloud, uHaze;
uniform float uWet, uRain, uSnow, uSnowCover, uFlash, uSlant, uPx;
uniform vec3 uZenith, uMid, uHorizon, uHazeLow, uOrbCol, uCloudLit, uCloudDark;
uniform vec3 uAmb, uSunCol, uStreet, uLightDir, uOrbDir;
uniform vec2 uWind;
uniform sampler2D uWear;

float hash11(float p) {
  p = fract(p * .1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}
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
// Snow persists on horizontal surfaces independently of falling flakes.
vec3 snowOnRoof(vec3 base, vec3 p, float up) {
  if (up < .8 || uSnowCover < .001) return base;
  float patchDepth = .58 * vnoise(p.xz * .65) + .2 * vnoise(p.xz * 3.4);
  return mix(base, vec3(.83, .91, 1.), smoothstep(patchDepth, patchDepth + .22, uSnowCover));
}
// Fog thickens with distance and pools in the streets far below.
float hazeAmount(vec3 p) {
  float d = distance(p, cameraPosition);
  float h = clamp((p.y - uGround) / 46., 0., 1.);
  float f = 1. - exp(-d * uHaze * mix(2.4, 1., h));
  float low = (1. - smoothstep(0., .62, h)) * (1. - exp(-d * .018));
  return max(f, low * .9);
}
vec3 hazeColor(vec3 p) {
  float h = clamp((p.y - uGround) / 46., 0., 1.);
  return mix(uHazeLow, uHorizon, smoothstep(.05, .95, h));
}
`;

export const BUILDING = {
  vertex: /* glsl */ `
attribute vec3 aSize;
attribute vec4 aInfo;
attribute vec3 aTint;
attribute vec3 aTrim;
varying vec3 vLocal, vWorld;
flat varying vec3 vSize, vNormalL, vNormalW, vTint, vTrim;
flat varying vec4 vInfo;
void main() {
  vLocal = position;
  vSize = aSize;
  vNormalL = normal;
  vInfo = aInfo;
  vTint = aTint;
  vTrim = aTrim;
  mat4 placed = modelMatrix * instanceMatrix;
  vec4 world = placed * vec4(position * aSize, 1.);
  vNormalW = normalize(mat3(placed) * normal);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`,
  fragment: /* glsl */ `
varying vec3 vLocal, vWorld;
flat varying vec3 vSize, vNormalL, vNormalW, vTint, vTrim;
flat varying vec4 vInfo;
float stripe(float x, float w) {
  float soft = max(.0001, fwidth(x)*.6);
  return clamp((min(w,x+soft)-max(-w,x-soft))/(2.*soft),0.,1.);
}
void main() {
  float seed = vInfo.x, style = vInfo.y, mode = vInfo.z;
  vec3 nL = vNormalL;
  vec3 n = normalize(vNormalW);
  float diff = max(dot(n, uLightDir), 0.);
  float up = vWorld.y - uGround;
  vec3 light = uAmb * (.78 + .22 * n.y) + uSunCol * diff + uStreet * exp(-up / 15.) * (.55 - .35 * n.y);
  vec3 col;
  vec3 glow = vec3(0.);
  if (abs(nL.y) > .5) {
    // Roofs carry a parapet and scattered plant.
    vec2 r = vLocal.xz * vSize.xz;
    vec2 edge = vSize.xz * .5 - abs(r);
    float rim = min(edge.x, edge.y);
    float px = max(.001,fwidth(rim));
    float inside = smoothstep(.16-px,.16+px,rim);
    vec2 g = r / 1.6 + seed * .7;
    vec2 fw = max(fwidth(g),vec2(.001));
    vec2 f = abs(fract(g)-.5);
    float lod = 1. - smoothstep(.13,.57,max(fw.x,fw.y));
    vec2 vent = 1.-smoothstep(vec2(.30,.25)-fw,vec2(.30,.25)+fw,f);
    float plant = step(.6,hash21(floor(g))) * vent.x * vent.y;
    float seam = max(smoothstep(.44,.50,f.x),smoothstep(.44,.50,f.y));
    vec3 base = vTint * mix(1.36,.61,inside);
    base *= mix(1.,.72,seam*lod);
    base *= .77 + .48*texture2D(uWear,vWorld.xz*.093).r;
    base = mix(base, vTint*1.3+.014, plant*inside*lod);
    if (nL.y < 0.) base *= .25;
    col = snowOnRoof(base, vWorld, n.y) * light;
  } else {
    float alongX = step(.5, abs(nL.x));
    float faceW = mix(vSize.x, vSize.z, alongX);
    float u = mix(vLocal.x, vLocal.z, alongX) * faceW;
    float v = (vLocal.y + .5) * vSize.y;
    float faceId = nL.x * 1.3 + nL.z * 2.7;
    float edge = faceW * .5 - abs(u);
    float topGap = vSize.y - v;
    float shade = .62 + .38 * smoothstep(0., .5, edge);
    float grime = mix(.74, 1.06, vnoise(vec2(u * 1.3 + seed * 9., v * .11 + faceId)));
    // Photographed wear: fine scuffs up close, broad staining from afar.
    vec2 wearAt = vec2(u, v) + seed * 3.7;
    vec3 wear = texture2D(uWear, wearAt * .21).rgb * 1.7 * mix(.75, 1.25, texture2D(uWear, wearAt * .031).g * 1.7);
    vec3 wall = vTint * wear * grime * shade * mix(.62, 1., smoothstep(.16, .3, topGap));
    col = wall * light;
    float floorH = mix(.3, .44, hash11(seed * 7.13 + .3));
    if (style > .5) {
      float bayW = mix(.26, .5, hash11(seed * 3.77 + 1.9));
      vec2 win = vec2(.62, .56);
      if (style > 3.5) { bayW *= 1.9; floorH *= 1.5; win = vec2(.34, .3); }
      else if (style > 2.5) { bayW *= .62; floorH *= 2.3; win = vec2(.46, .84); }
      else if (style > 1.5) { bayW *= 2.6; win = vec2(.95, .5); }
      float bays = max(1., floor(faceW / bayW)), floors = max(1., floor(vSize.y / floorH));
      vec2 g = vec2((u / faceW + .5) * bays, v / vSize.y * floors);
      vec2 id = floor(g), f = fract(g);
      vec2 fw = fwidth(g);
      // Once a window is smaller than a pixel, show the facade's average instead.
      float lod = clamp(1.25 - max(fw.x, fw.y) * 1.7, 0., 1.);
      vec2 lo = .5 - win * .5, hi = .5 + win * .5;
      vec2 open = smoothstep(lo - fw, lo + fw, f) * (1. - smoothstep(hi - fw, hi + fw, f));
      float mask = open.x * open.y * smoothstep(.2, .34, topGap);
      float cell = hash21(id + vec2(seed * 91.7, faceId * 17.3));
      float level = hash11(id.y * 1.37 + seed * 53.1 + faceId);
      // Whole towers and whole floors run darker or brighter than their neighbours.
      float habit = mix(.2, 1.7, hash11(seed * 2.31 + 6.6));
      float on = step(1. - clamp(uLit * habit * mix(.3, 2., level * level), 0., .97), cell);
      wall *= mix(.86, 1.08, hash21(floor(g / vec2(4., 6.)) + seed));
      float tone = hash21(id * 1.7 + seed);
      vec3 lamp = mix(vec3(1., .6, .26), vec3(.5, .8, 1.), step(.68, tone));
      lamp = mix(lamp, vTrim, step(.95, tone));
      float blind = mix(1., .45, step(hash21(id + 3.1), .3) * step(f.y, .62));
      vec3 lit = lamp * mix(.3, 1.2, hash21(id + 7.7 + seed)) * mix(.6, 1., f.y) * blind * uWin;
      // Up close each window gains a frame, a mullion and an uneven room behind it.
      float detail = clamp(1. - max(fw.x, fw.y) * 9., 0., 1.);
      vec2 inside = (f - lo) / win;
      float bar = 1. - .75 * (1. - smoothstep(.02, .05, abs(inside.x - .5)));
      float rim = smoothstep(0., .09, min(min(inside.x, 1. - inside.x), min(inside.y, 1. - inside.y)));
      float room = .8 + .4 * vnoise(vec2(inside.x * 3. + cell * 40., inside.y * 2.2 + cell * 9.));
      lit *= mix(1., bar * mix(.5, 1., rim) * room, detail);
      vec3 glass = mix(vec3(.01, .014, .02), uHorizon * .6 + uAmb * .05, .22 + .3 * hash21(id + 2.2));
      glass += uSunCol * pow(diff, 4.) * .1;
      // Glass seen at a slant mirrors the sky.
      float slant = pow(max(0., 1. - abs(dot(n, normalize(cameraPosition - vWorld)))), 3.);
      glass = mix(glass, mix(uHorizon, uMid, .5) * 1.4 + uHazeLow * .25, slant * .7);
      float sill = 1. - .32 * (1. - smoothstep(0., .08, f.y));
      float pier = 1. - .2 * step(.45, hash11(seed * 11.3 + 4.1)) * (1. - smoothstep(0., .07, f.x));
      vec3 close = mix(wall * sill * pier * light, mix(glass, lit, on), mask);
      vec3 average = mix(glass, vec3(.82, .62, .42) * .75 * uWin, clamp(uLit * habit * 1.1, 0., 1.));
      vec3 distant = mix(wall * light, average, win.x * win.y * .9);
      col = mix(distant, close, lod);
    }
    // Neon trim: roofline, corners, belts or a solid glow.
    if (mode > 4.5) { col = vec3(0.); glow = vTrim * 2.; }
    else if (mode > 2.5) {
      float period = floorH * 7.;
      float soft = fwidth(v) * .75;
      glow = vTrim * (1. - smoothstep(.05 - soft, .05 + soft, abs((fract(v / period) - .5) * period)));
    }
    else if (mode > 1.5) glow = vTrim * stripe(edge - .1, .05);
    else if (mode > .5) glow = vTrim * stripe(topGap - .22, .07);
    glow *= uNeon * 4.;
  }
  if (mode > 4.5) { col = vec3(0.); glow = vTrim * 5. * uNeon; }
  float fog = hazeAmount(vWorld);
  col = mix(col, hazeColor(vWorld), fog) + glow * (1. - fog * .7);
  col += uFlash * vec3(.5, .6, .85) * (.2 + .5 * max(n.y, 0.) + .35 * max(n.z, 0.)) * (1. - fog);
  gl_FragColor = vec4(col, 1.);
  #include <colorspace_fragment>
}`,
};

export const SKY = {
  vertex: /* glsl */ `
varying vec3 vDir;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.);
  vDir = world.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * world;
}`,
  fragment: /* glsl */ `
varying vec3 vDir;
float fbm(vec2 p) {
  float a = .5, s = 0.;
  for (int i = 0; i < 5; i++) {
    s += a * vnoise(p);
    p = p * 2.03 + 17.1;
    a *= .5;
  }
  return s;
}
void main() {
  vec3 d = normalize(vDir);
  float e = d.y;
  vec3 col = mix(uHorizon, uMid, smoothstep(0., .2, e));
  col = mix(col, uZenith, smoothstep(.12, .7, e));
  col = mix(col, uHazeLow, smoothstep(0., -.4, e));
  // Light from the streets stains the air just above the rooftops.
  col += uHorizon * exp(-max(e, 0.) * 9.) * .45 * uNeon;
  if (uStars > .01) {
    vec3 sp = d * 190.;
    vec3 cell = floor(sp), f = fract(sp) - .5;
    float h = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    float star = step(.9915, h) * smoothstep(.13, 0., length(f));
    star *= .6 + .4 * sin(uTime * (1.5 + h * 4.) + h * 90.);
    col += vec3(.8, .9, 1.) * star * uStars * smoothstep(.07, .42, e);
  }
  float toward = max(dot(d, uOrbDir), 0.);
  float disc = smoothstep(.99962, .9998, toward);
  col += uOrbCol * uOrb * (disc * 1.4 + pow(toward, 400.) * .25 + (pow(toward, 64.) * .3 + pow(toward, 7.) * .14) * uHalo);
  vec2 cp = d.xz / (max(e, 0.) + .22) * 1.4 + uWind * uTime;
  float broad = fbm(cp), fine = fbm(cp * 2.3 - uWind * uTime * .6 + 9.);
  float cover = smoothstep(1. - uCloud * 1.05, 1.35 - uCloud * .75, broad * .75 + fine * .35 + .08);
  cover *= smoothstep(-.02, .1, e);
  vec3 cloud = mix(uCloudDark, uCloudLit, smoothstep(.2, .9, fine + broad - .5) * (.55 + .45 * pow(toward, 4.)));
  cloud = mix(cloud, uHorizon, smoothstep(.3, 0., e) * .7);
  col = mix(col, cloud, cover * .92);
  col += uFlash * vec3(.6, .7, 1.) * (.35 + cover * .6);
  gl_FragColor = vec4(col, 1.);
  #include <colorspace_fragment>
}`,
};

export const STREETS = {
  vertex: /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`,
  fragment: /* glsl */ `
varying vec3 vWorld;
void main() {
  vec2 p = vWorld.xz;
  vec2 g = p / 9.5;
  vec2 fw = fwidth(g);
  float lod = clamp(1.2 - max(fw.x, fw.y) * 1.6, 0., 1.);
  vec2 f = abs(fract(g) - .5);
  float street = 1. - smoothstep(.05, .09, min(f.x, f.y));
  float a = vnoise(p * .03), b = vnoise(p * .055 + 40.);
  vec3 tone = mix(vec3(1., .42, .16), vec3(.12, .75, .95), smoothstep(.35, .65, a));
  tone = mix(tone, vec3(1., .14, .5), smoothstep(.58, .8, b));
  vec3 col = vec3(.12, .13, .15) * (uAmb + uSunCol * .6);
  col += tone * mix(.25, street * 1.1 + .1, lod) * (.35 + b) * uNeon;
  col = mix(col, hazeColor(vWorld), hazeAmount(vWorld) * .86);
  gl_FragColor = vec4(col, 1.);
  #include <colorspace_fragment>
}`,
};

export const ROAD = {
  vertex: /* glsl */ `
attribute float aPart;
varying float vPart;
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vPart = aPart;
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`,
  fragment: /* glsl */ `
varying float vPart;
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  bool rail = vPart > 3.5;
  float part = rail ? vPart - 4. : vPart;
  float x = vUv.x, y = vUv.y;
  vec3 light = uAmb + uSunCol * .6;
  vec3 col = vec3(.2, .21, .23) * light;
  vec3 glow = vec3(0.);
  if (part < .5) {
    float soft = fwidth(x);
    float lod = clamp(1.3 - fwidth(y) * 1.2, 0., 1.);
    col = vec3(.035, .04, .05) * (uAmb * 1.4 + uSunCol * max(uLightDir.y, 0.));
    if (rail) {
      glow = vec3(.3, .9, 1.) * (1. - smoothstep(.07, .07 + soft, abs(abs(x) - .55))) * .5;
    } else {
      float dash = step(.5, fract(y / 2.4));
      float paint = (1. - smoothstep(.02, .02 + soft, abs(abs(x) - .5))) * dash;
      paint += 1. - smoothstep(.025, .025 + soft, abs(x));
      col = mix(col, vec3(.5, .5, .45) * light, paint * .5 * lod);
      // Pools of light under the roadside lamps.
      float pool = pow(max(0., 1. - abs(fract(y / 6.) - .5) * 2.4), 2.) * smoothstep(.2, 1., abs(x));
      glow = vec3(1., .62, .25) * pool * .5;
    }
  } else if (part < 2.5 && part > 1.5) {
    // The outer face carries one running strip of light.
    float soft = fwidth(x);
    vec3 strip = rail ? vec3(1., .4, .17) : vec3(.2, .9, 1.);
    if (rail) {
      float seam = smoothstep(.02, .055, abs(fract(y*.8)-.5));
      col *= (.34+.52*seam) * (.55+.45*smoothstep(.19,.23,x));
      strip *= step(.78,fract(y*.26))*.71;
    }
    glow = strip * (1. - smoothstep(.06, .06 + soft, abs(x - .8))) * .9;
  } else if (part > 2.5) {
    col *= .4;
  }
  float fog = hazeAmount(vWorld);
  col = mix(col, hazeColor(vWorld), fog) + glow * uNeon * 2.6 * (1. - fog * .7);
  gl_FragColor = vec4(col, 1.);
  #include <colorspace_fragment>
}`,
};

export const LIGHTS = {
  vertex: /* glsl */ `
attribute vec3 aColor;
attribute vec3 aParam;
varying vec3 vColor;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.);
  vec4 eye = viewMatrix * world;
  gl_Position = projectionMatrix * eye;
  float blink = aParam.y > 0. ? pow(max(0., sin(uTime * aParam.y + aParam.z)), 5.) : 1.;
  float px = aParam.x * uPx / max(1., -eye.z);
  gl_PointSize = clamp(px, 2., 90.);
  vColor = aColor * blink * (1. - hazeAmount(world.xyz) * .75) * mix(.3, 1., uNeon) * min(1., px / 2.);
}`,
  fragment: /* glsl */ `
varying vec3 vColor;
void main() {
  float r = length(gl_PointCoord * 2. - 1.);
  float a = pow(max(0., 1. - r), 2.4) + smoothstep(.3, 0., r) * .8;
  gl_FragColor = vec4(vColor * a, 1.);
}`,
};

export const RAIN = {
  vertex: /* glsl */ `
attribute vec4 aSeed;
varying float vAlpha;
varying vec2 vFace;
void main() {
  vFace = uv;
  float span = 30.;
  float fall = mod(aSeed.y * span * 7. - uTime * mix(30., 46., aSeed.z), span);
  float depth = fract(aSeed.x * 7.31 + aSeed.y * 3.7);
  vec3 axis = vec3(-uSlant * .6, 1., 0.);
  vec3 c = vec3(mix(-30., 29., aSeed.x), -12., mix(-3.4, -40., depth * depth)) + axis * fall;
  float dist = distance(c, cameraPosition);
  vec3 across = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 world = c + axis * position.y * mix(.7, 1.3, aSeed.z) + across * position.x * .006 * (1. + dist * .35);
  vAlpha = step(aSeed.w, uRain) * mix(.14, .32, aSeed.y) * smoothstep(.2, 1.2, dist);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
}`,
  fragment: /* glsl */ `
varying float vAlpha;
varying vec2 vFace;
void main() {
  float a = vAlpha * (1. - abs(vFace.x - .5) * 2.) * smoothstep(0., .3, vFace.y) * smoothstep(1., .5, vFace.y);
  gl_FragColor = vec4(.42, .52, .68, a);
}`,
};

export const SNOW = {
  vertex: /* glsl */ `
attribute vec4 aSeed;
varying float vAlpha;
void main() {
  float span = 26.;
  float fall = mod(aSeed.y * span - uTime * mix(1.1, 2.4, aSeed.z), span);
  vec3 c = vec3(mix(-30., 29., aSeed.x) + sin(uTime * .7 + aSeed.x * 40.) * .5 + uSlant * (span - fall) * 1.2,
                fall - 10., mix(-3.4, -42., aSeed.w * aSeed.w));
  vec4 eye = viewMatrix * vec4(c, 1.);
  gl_Position = projectionMatrix * eye;
  gl_PointSize = clamp(mix(.036, .085, aSeed.z) * uPx / max(.3, -eye.z), 1.2, 12.);
  vAlpha = step(hash21(aSeed.xy), uSnow) * mix(.63, .94, aSeed.z);
}`,
  fragment: /* glsl */ `
varying float vAlpha;
void main() {
  float r = length(gl_PointCoord * 2. - 1.);
  gl_FragColor = vec4(1.05, 1.12, 1.25, (1. - smoothstep(.32, 1., r)) * vAlpha);
}`,
};

export const GLASS = {
  vertex: /* glsl */ `
varying vec2 vFace;
void main() {
  vFace = uv;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.);
}`,
  fragment: /* glsl */ `
varying vec2 vFace;
void main() {
  vec2 p = vFace * vec2(7.6, 3.7);
  float alpha = 0.;
  vec3 col = vec3(0.);
  for (int layer = 0; layer < 2; layer++) {
    float scale = layer == 0 ? 5.5 : 12.;
    vec2 g = p * scale;
    float lane = hash11(floor(g.x) + float(layer) * 31.);
    // A few columns have a bead running down them.
    g.y += uTime * (lane > .8 ? .2 + lane * .5 : 0.);
    vec2 id = floor(g), f = fract(g) - .5;
    float h = hash21(id + float(layer) * 13.);
    vec2 offset = (vec2(hash21(id + 1.3), hash21(id + 7.9)) - .5) * .5;
    float radius = mix(.07, .2, h * h) * step(.62, h);
    vec2 q = f - offset;
    float bead = smoothstep(radius, radius * .7, length(q * vec2(1., .8)));
    float glint = smoothstep(radius * .5, radius * .12, length(q - vec2(-.25, -.34) * radius));
    float lip = smoothstep(radius * .9, radius * .6, length(q * vec2(1., .8))) - smoothstep(radius * .6, radius * .3, length(q * vec2(1., .8)));
    col = mix(col, uHorizon * .55 + lip * vec3(.25, .32, .4) + glint * .9, bead);
    alpha = max(alpha, bead * (.4 + lip * .3 + glint * .3));
  }
  gl_FragColor = vec4(col, alpha * uWet);
  #include <colorspace_fragment>
}`,
};

// Sheets of lit mist hang between the rows of towers and separate near from far.
export const MIST = {
  vertex: /* glsl */ `
varying vec2 vFace;
varying vec3 vWorld;
void main() {
  vFace = uv;
  vec4 world = modelMatrix * vec4(position, 1.);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`,
  fragment: /* glsl */ `
varying vec2 vFace;
varying vec3 vWorld;
void main() {
  vec2 p = vec2(vWorld.x * .018 + uTime * .012, vWorld.y * .05 - uTime * .004 + vWorld.z);
  float billow = vnoise(p) * .6 + vnoise(p * 2.7 + 5.) * .4;
  float rise = pow(max(0.,1. - vFace.y), 2.2) * smoothstep(0., .08, vFace.y);
  float sides = smoothstep(0., .12, vFace.x) * smoothstep(1., .88, vFace.x);
  float near = smoothstep(4., 22., distance(vWorld, cameraPosition));
  vec3 tint = mix(uHazeLow * 1.3, uHorizon, smoothstep(.05, .7, vFace.y + billow * .2));
  gl_FragColor = vec4(tint * rise * sides * near * (.3 + billow * .8) * (.1 + .32 * uNeon), 1.);
}`,
};
