// Who walks the streets outside the window.
//
// ---- Your own people ------------------------------------------------------------------------
// Add a line to STARS and that person is out there every visit. Everything except `body` is optional.
//
//   { name: "Someone", body: "punk-rocker", does: "dance1", at: [2, 55], faces: 0,
//     height: 1.85, top: "#ff3d7f", bottom: "#101014", skin: 0.4 }
//
//   body    one of the names in BODIES below, or a person you made yourself: "own:<file name>"
//           (tools/street-people/README.md turns any standing 3D person into one)
//   does    walk, stand, sit, dance1, dance2, dance3, dance4, dj, sing, guitar, bass, drums, keys
//   at      [x, y] in metres: x is left (-) or right (+), y is how far from the window.
//           The open plaza is about x -6 to 10, y 38 to 57; from 53 on it shows without looking down. Leave it out for walkers: they roam the pavements.
//   faces   0 looks at the window, 3.14 looks away
//   height  in metres
//   top, bottom   clothes colours; leave them out to keep the clothes they came with
//   skin    0 light to 1 dark; leave it out to keep their own
export const STARS = [];

// ---- Everybody else -------------------------------------------------------------------------
// how often each body turns up; `rain` people only come out when it is wet.
export const BODIES = {
  "walking-pedestrian-man": 2, "walking-pedestrian-woman": 2, "cyberpunk-woman-character": 4, "cyberpunk-man-character": 4, "punk-rocker": 2.4, "woman-in-leather-jacket": 3.4,
  "hacker-in-black-hoodie": 3.4, "man-in-bomber-jacket": 3.4, "woman-in-streetwear": 3, "woman-in-raincoat": 1.6, "woman-in-jumpsuit": 2.4, "skateboarder-character": 1.2,
  "woman-in-tracksuit": 2.4, "woman-holding-phone": 2.4, "man-talking-on-phone": 1.6, "man-texting-on-phone": 2.2, "elderly-couple:0": 1, "elderly-couple:1": 1,
  "woman-in-winter-coat": 1.6, "man-eating-a-sandwich": 1, "man-drinking-coffee": 1.4, "woman-drinking-coffee": 1.4, "man-in-raincoat": 2.6, "man-in-trench-coat": 2.6,
  "woman-in-trench-coat": 2.4, "woman-in-puffer-jacket": 2.2, "man-holding-umbrella": "rain", "woman-holding-umbrella": "rain", "hip-hop-dancer-character": 0.6, "female-cyborg-character": 1.6,
  "female-android-robot": 0.9, "silver-humanoid-robot": 1, "black-humanoid-robot": 1, "white-humanoid-robot": 0.9, "police-robot": 0.9, "robot-dog": 0.8, "black-robot-dog": 0.8, "service-robot": 0.9,
};
// Machines: they keep their own paint, never sit, never get wet clothes, and have a size of their own.
export const ROBOTS = { "female-android-robot": 1.76, "silver-humanoid-robot": 1.88, "black-humanoid-robot": 1.94, "white-humanoid-robot": 1.84, "police-robot": 2.02, "robot-dog": 0.86, "black-robot-dog": 0.8, "service-robot": 1.3 };
export const DANCERS = ["cyberpunk-man-character", "punk-rocker", "woman-in-streetwear", "woman-in-jumpsuit", "woman-in-tracksuit", "man-in-raincoat", "female-cyborg-character", "female-android-robot"];
// Those whose clothes fall well when they sit down.
const SITTERS = ["man-in-bomber-jacket", "woman-in-streetwear", "woman-in-raincoat", "woman-in-jumpsuit", "woman-holding-phone", "man-texting-on-phone", "man-eating-a-sandwich", "man-drinking-coffee", "woman-drinking-coffee", "woman-in-leather-jacket", "man-in-raincoat", "woman-in-trench-coat", "elderly-couple:0", "elderly-couple:1", "cyberpunk-man-character"];

// What New York wears in winter: mostly black, then everything else.
const TOPS = ["#0b0b0d", "#0b0b0d", "#0b0b0d", "#111216", "#17181d", "#23252b", "#3a3d44", "#6b6d72", "#141c33", "#1a2540", "#4a3626", "#8a6a45", "#b59468", "#3b4028", "#23301f", "#4d1420", "#7a1420", "#a39c8e", "#c9c2b4", "#7d2a1e", "#8f5f1e", "#2b5a66", "#54406e", "#93475c", "#a8862a"];
const BOTTOMS = ["#0b0b0d", "#0b0b0d", "#101116", "#15171d", "#1b2436", "#22304a", "#2f4263", "#46597a", "#2a2621", "#4b4032", "#6d5f49", "#3a3d32", "#585a5e"];
export const colour = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
const spin = (x, k) => { const v = Math.sin(x * 9301.7 + k * 78.233) * 43758.5453; return v - Math.floor(v); };

const names = Object.keys(BODIES), dry = names.filter((n) => BODIES[n] !== "rain"), wet = names.filter((n) => BODIES[n] === "rain");
const sum = dry.reduce((a, n) => a + BODIES[n], 0);
// Their own clothes are so bright that a whole crowd of them would look like a carnival.
const BRIGHT = /woman-in-raincoat|hip-hop|walking-pedestrian-woman|elderly-couple:1|puffer/;
// The same number between 0 and 1 always makes the same person.
export function dress(look, does = "walk") {
  let at = spin(look, 1) * sum, body = dry[0];
  if (does.startsWith("dance")) body = DANCERS[Math.floor(spin(look, 1) * DANCERS.length)];
  else if (does === "sit") body = SITTERS[Math.floor(spin(look, 1) * SITTERS.length)];
  else for (const n of dry) if ((at -= BODIES[n]) <= 0) { body = n; break; }
  if (ROBOTS[body]) return { body, wet: null, height: ROBOTS[body] * (0.96 + spin(look, 2) * 0.08), width: 1, top: null, bottom: null, skin: 0, metal: 0, light: 0, robot: true };
  const old = body.startsWith("elderly"), she = body.includes("woman") || body === "elderly-couple:1";
  return {
    body, wet: spin(look, 7) < 0.55 ? wet[spin(look, 8) < 0.82 ? 0 : 1] : null,
    height: (she ? 1.55 : 1.67) + spin(look, 2) * 0.22 - (old ? 0.06 : 0), width: 0.94 + spin(look, 3) * 0.2,
    top: spin(look, 4) < (BRIGHT.test(body) ? 0.93 : 0.6) ? colour(TOPS[Math.floor(spin(look, 5) * TOPS.length)]) : null,
    bottom: spin(look, 9) < 0.7 ? colour(BOTTOMS[Math.floor(spin(look, 6) * BOTTOMS.length)]) : null,
    skin: [0, 0, 0.12, 0.3, 0.5, 0.72, 0.95][Math.floor(spin(look, 10) * 7)],
    ...chrome(look, body),
  };
}

// Not everybody, but some: arms or legs of chrome, a band of light over the eyes, hair that glows. The numbers in
// METAL add up: 1 left arm, 2 right arm, 4 left leg, 8 right leg, 16 jaw and neck, 32 visor, 64 bright hair.
const METAL = [1, 2, 3, 3, 4, 8, 12, 2 + 32, 1 + 64, 3 + 16, 3 + 32, 16 + 32, 15, 32, 32, 64, 64, 64 + 32, 2 + 64, 12 + 32];
const HOLDS = /phone|coffee|sandwich|umbrella|skateboarder|walking-pedestrian|leather|hoodie|bomber/; // their hands belong to what they hold
function chrome(look, body) {
  if (spin(look, 21) > (/cyberpunk|punk|cyborg/.test(body) ? 0.8 : 0.4)) return { metal: 0, light: 0 };
  let metal = METAL[Math.floor(spin(look, 22) * METAL.length)];
  if (HOLDS.test(body)) metal = metal & ~3 || 32;
  if (/raincoat|hoodie/.test(body)) metal &= ~64; // a hood covers the hair
  return { metal, light: spin(look, 23) }; // light: which colour the visor or the hair has
}
