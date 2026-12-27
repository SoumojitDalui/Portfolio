// How a body moves. Every clip says where the limbs point, not how a joint turns,
// so one walk, one dance or one guitar solo fits every person, whatever pose they were scanned in.
// A body faces -y, stands on z = 0 and is one unit tall. Limb 0 is on the -x side, limb 1 on the +x side.

import { WALKS } from "./walks.js?v=city-1";

const { sin, cos, PI, max, min } = Math, TAU = 2 * PI;
const near = (f, at, wide) => { let d = f - at; d -= Math.round(d); return Math.exp(-((d / wide) ** 2)); };

// ---- small 3 x 3 turns, written row by row
const mul = (a, b) => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[c + 3] + a[r * 3 + 2] * b[c + 6]));
const put = (m, v) => [0, 1, 2].map((r) => m[r * 3] * v[0] + m[r * 3 + 1] * v[1] + m[r * 3 + 2] * v[2]);
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
// pitch leans forward, roll tips to the side, yaw turns.
function turn([pitch = 0, roll = 0, yaw = 0]) {
  const a = cos(pitch), b = sin(pitch), c = cos(roll), d = sin(roll), e = cos(yaw), f = sin(yaw);
  return mul([e, -f, 0, f, e, 0, 0, 0, 1], mul([c, 0, d, 0, 1, 0, -d, 0, c], [1, 0, 0, 0, a, -b, 0, b, a]));
}
// The shortest turn that takes one direction to another.
function aim(from, to) {
  const a = unit(from), b = unit(to), [x, y, z] = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], c = max(-0.995, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]), k = 1 / (1 + c);
  return [x * x * k + c, x * y * k - z, x * z * k + y, y * x * k + z, y * y * k + c, y * z * k - x, z * x * k - y, z * y * k + x, z * z * k + c];
}
// Makes a limb shorter or longer along itself. Somebody scanned in the middle of a step seems to have one leg longer than the other.
function stretch(v, k) { const d = unit(v), e = k - 1; return [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => (r === c) + e * d[r] * d[c])); }
// A limb hanging down, swung forward by s and out to its side by b.
const hang = (side, s, b) => [side * sin(b), -sin(s) * cos(b), -cos(s) * cos(b)];

// ---------------------------------------------------------------- the clips: f runs from 0 to 1 and round again
const leg = (s, bend, b = 0.04, toe = 0) => ({ s, bend, b, toe });
const arm = (s, b, bend) => ({ s, b, bend });
const reach = (upper, lower) => ({ upper, lower }); // straight at something, x outwards
const beat = (f, n) => 0.5 - 0.5 * cos(TAU * n * f); // 0 on the beat, 1 between
export const walkOf = (name) => (/woman|female|couple/.test(name) ? "woman" : "man");
export const CLIPS = {
  // Somebody real, recorded: men and women walk differently.
  walk: { frames: 60, pose(f, { name = "" } = {}) {
    const [tip, yaw, lean, roll, twist, sway, ...rest] = WALKS[walkOf(name)].map(([middle, ...w]) => { let v = middle; for (let h = 0; h < w.length / 2; h++) v += w[2 * h] * cos(TAU * (h + 1) * f) + w[2 * h + 1] * sin(TAU * (h + 1) * f); return v / 1000; });
    const side = (k) => { const q = rest.slice(k * 13, k * 13 + 13), out = ([x, y, z], b) => [x + b, y, z]; return { leg: { upper: out(q.slice(0, 3), 0.02), lower: out(q.slice(3, 6), 0.01), toe: q[6] }, arm: reach(out(q.slice(7, 10), 0.05), out(q.slice(10, 13), 0.03)) }; };
    const [a, b] = [side(0), side(1)];
    return { shift: [sway, 0, 0], hips: [0.02, tip, yaw], chest: [lean, roll, twist], head: [-lean, -0.6 * (tip + roll), -0.8 * (yaw + twist)], legs: [a.leg, b.leg], arms: [a.arm, b.arm] };
  } },
  stand: { frames: 24, pose(f) {
    const a = sin(TAU * f), b = sin(TAU * 2 * f + 1);
    return { shift: [0.018 * a, 0, 0], hips: [0, 0.03 * a, 0.05 * a], chest: [0.02 + 0.01 * b, -0.04 * a, 0.04 * b], head: [0.05 + 0.05 * b, 0, 0.35 * sin(TAU * f + 0.7)], legs: [leg(0.03, 0.06 + 0.07 * max(0, a), 0.06), leg(0, 0.06 + 0.07 * max(0, -a), 0.06)], arms: [arm(0.04 + 0.03 * a, 0.09, 0.22), arm(0.02 - 0.03 * a, 0.09, 0.26 + 0.05 * b)] };
  } },
  sit: { frames: 16, seat: true, pose(f) {
    const a = sin(TAU * f);
    return { hips: [-0.06, 0, 0], chest: [0.22 + 0.03 * a, 0.02 * a, 0.05 * a], head: [-0.05 + 0.05 * a, 0, 0.4 * sin(TAU * f + 1)], legs: [leg(1.42, 1.38, 0.12), leg(1.36, 1.30, 0.14)], arms: [arm(0.62, 0.1, 0.55), arm(0.58, 0.12, 0.6)] };
  } },
  // four beats each: hands up, side step, jumping with a fist, loose twisting
  dance1: { frames: 48, pose(f) {
    const up = beat(f, 4), w = sin(TAU * 2 * f), lift = 2.5 + 0.22 * up;
    return { shift: [0.02 * w, 0, 0], hips: [0.02, 0.05 * w, 0.1 * w], chest: [0.06 - 0.08 * up, -0.06 * w, 0], head: [-0.12 + 0.16 * up, 0.06 * w, 0], legs: [leg(0.16 * up + 0.05, 0.42 * up + 0.08, 0.1), leg(0.16 * up + 0.05, 0.42 * up + 0.08, 0.1)], arms: [arm(lift, 0.28 + 0.1 * w, 0.42 + 0.25 * up), arm(lift, 0.28 - 0.1 * w, 0.42 + 0.25 * up)] };
  } },
  dance2: { frames: 48, pose(f) {
    const w = sin(TAU * f), up = beat(f, 4), s = sin(TAU * 2 * f);
    return { shift: [0.07 * w, 0, 0], hips: [0.02, 0.11 * w, 0.18 * s], chest: [0.05, -0.16 * w, -0.24 * s], head: [0.1 * up, 0.08 * w, 0], legs: [leg(0.12, 0.2 + 0.34 * up * (w > 0 ? 1 : 0.2), 0.13 + 0.06 * w), leg(0.12, 0.2 + 0.34 * up * (w > 0 ? 0.2 : 1), 0.13 - 0.06 * w)], arms: [arm(0.55 + 0.4 * s, 0.34, 1.35), arm(0.55 - 0.4 * s, 0.34, 1.35)] };
  } },
  dance3: { frames: 48, pose(f) {
    const p = (f * 4) % 1, air = max(0, sin(PI * min(1, p * 1.5))), low = 1 - air, w = sin(TAU * f);
    return { lift: 0.075 * air, hips: [0.03, 0, 0.12 * w], chest: [0.1 * low, 0.03 * w, -0.1 * w], head: [0.12 * low, 0, 0], legs: [leg(0.2 * low + 0.05, 0.5 * low + 0.12, 0.08), leg(0.2 * low + 0.02, 0.5 * low + 0.2, 0.08)], arms: [arm(2.15 + 0.6 * air, 0.12, 1.15 - 0.85 * air), arm(0.3 + 0.25 * air, 0.3, 1.0)] };
  } },
  dance4: { frames: 48, pose(f) {
    const s = sin(TAU * 2 * f), up = beat(f, 4), c = cos(TAU * f);
    return { shift: [0.03 * s, 0, 0], hips: [0.04, 0.08 * s, -0.3 * s], chest: [0.05, -0.12 * s, 0.42 * s], head: [0.08 * up, 0, -0.2 * s], legs: [leg(0.2 + 0.08 * s, 0.4 + 0.15 * up, 0.12), leg(0.2 - 0.08 * s, 0.4 + 0.15 * up, 0.12)], arms: [reach([0.5, -0.45, -0.75 + 0.3 * s], [0.25, -0.8, 0.35 + 0.35 * c]), reach([0.5, -0.45, -0.75 - 0.3 * s], [0.25, -0.8, 0.35 - 0.35 * c])] };
  } },
  // the DJ: both hands on the decks, one up in the air every now and then
  dj: { frames: 96, pose(f) {
    const up = beat(f, 8), w = sin(TAU * f), hand = near(f, 0.75, 0.13), t = sin(TAU * 4 * f);
    const deck = reach([0.28, -0.62, -0.75], [0.05 + 0.14 * t, -0.95, -0.18 + 0.05 * up]), high = reach([0.4, -0.25, 0.85], [0.1 + 0.2 * t, -0.2, 0.95]);
    const mix = (a, b, k) => reach(a.upper.map((v, i) => v + (b.upper[i] - v) * k), a.lower.map((v, i) => v + (b.lower[i] - v) * k));
    return { shift: [0.03 * w, 0, 0], hips: [0.05, 0.04 * w, 0.06 * w], chest: [0.16 - 0.1 * hand, 0, 0.12 * w], head: [0.12 + 0.2 * up, 0, 0.35 * w], legs: [leg(0.08, 0.12 + 0.24 * up, 0.12), leg(0.08, 0.12 + 0.2 * up, 0.12)], arms: [mix(deck, high, hand), reach([0.3, -0.62, -0.72], [-0.02 - 0.16 * t, -0.95, -0.2 + 0.06 * up])] };
  } },
  sing: { frames: 96, pose(f) {
    const w = sin(TAU * f), s = sin(TAU * 2 * f), up = beat(f, 8), wide = near(f, 0.62, 0.16);
    return { shift: [0.035 * w, 0, 0], hips: [0.02 - 0.05 * wide, 0.05 * w, 0.14 * s], chest: [0.05 - 0.2 * wide, -0.06 * w, 0.1 * s], head: [0.02 - 0.25 * wide, 0.05 * s, 0.2 * w], legs: [leg(0.14, 0.12 + 0.14 * up, 0.13), leg(0.02, 0.08 + 0.12 * up, 0.12)], arms: [reach([0.25, -0.55, -0.8], [-0.55, -0.55, 0.75]), reach([0.45 + 0.4 * wide, -0.5, -0.65 + 0.9 * wide], [0.5 + 0.3 * s, -0.7, 0.35 + 0.5 * wide])] };
  } },
  guitar: { frames: 48, pose(f) {
    const w = sin(TAU * f), strum = sin(TAU * 8 * f), up = beat(f, 4);
    return { shift: [0.03 * w, 0, 0], hips: [-0.05, 0.05 * w, 0.18], chest: [0.12 + 0.05 * up, 0.04 * w, 0.14], head: [0.18 + 0.2 * up, 0, 0.1 * w], legs: [leg(0.22, 0.16 + 0.12 * up, 0.16), leg(-0.06, 0.1 + 0.12 * up, 0.16)], arms: [reach([0.42, 0.12, -0.9], [-0.72, -0.62, -0.16 + 0.24 * strum]), reach([0.55, -0.3, -0.78], [0.5 + 0.1 * w, -0.6, 0.5])] };
  } },
  bass: { frames: 48, pose(f) {
    const w = sin(TAU * f), pluck = sin(TAU * 4 * f), up = beat(f, 2);
    return { shift: [0.03 * w, 0, 0], hips: [-0.03, 0.05 * w, 0.12], chest: [0.08, -0.05 * w, 0.1], head: [0.1 + 0.2 * up, 0.05 * w, 0.2 * w], legs: [leg(0.1, 0.14 + 0.14 * up, 0.14), leg(0.02, 0.12 + 0.14 * up, 0.14)], arms: [reach([0.42, 0.1, -0.9], [-0.75, -0.6, -0.25 + 0.08 * pluck]), reach([0.62, -0.28, -0.72], [0.62 + 0.08 * w, -0.55, 0.4])] };
  } },
  drums: { frames: 48, seat: true, pose(f) {
    const a = sin(TAU * 4 * f), b = sin(TAU * 2 * f + 1), w = sin(TAU * f), up = beat(f, 4);
    return { hips: [0, 0, 0.1 * w], chest: [0.12, 0.05 * w, 0.18 * w], head: [0.1 + 0.18 * up, 0, 0.25 * w], legs: [leg(1.3, 1.35, 0.3), leg(1.3 + 0.08 * up, 1.35, 0.32)], arms: [reach([0.42, -0.5, -0.6 + 0.3 * max(0, a)], [-0.1, -0.85, -0.1 + 0.75 * max(0, a)]), reach([0.5, -0.5, -0.45 + 0.4 * max(0, b)], [0.05, -0.8, 0.05 + 0.8 * max(0, b)])] };
  } },
  keys: { frames: 48, pose(f) {
    const w = sin(TAU * f), a = sin(TAU * 4 * f), b = sin(TAU * 3 * f + 2), up = beat(f, 4);
    return { shift: [0.03 * w, 0, 0], hips: [0.03, 0.04 * w, 0], chest: [0.14, -0.04 * w, 0.08 * w], head: [0.12 + 0.18 * up, 0, 0.2 * w], legs: [leg(0.06, 0.12 + 0.12 * up, 0.12), leg(0.06, 0.12 + 0.12 * up, 0.12)], arms: [reach([0.25, -0.5, -0.85], [0.05 + 0.25 * a, -0.95, 0.02]), reach([0.25, -0.5, -0.85], [0.05 + 0.25 * b, -0.95, 0.04])] };
  } },
};
export const BONES = 13;

// A robot dog trots: legs that stand crosswise move together. Its front legs use the slots of the arms.
function trot(model, clip, f, out, at) {
  const J = model.j, go = clip === "walk", a = sin(TAU * f), rests = [], turns = [], heads = [];
  const set = (n, m, head, rest) => { turns[n] = m; heads[n] = head; rests[n] = rest; }, goes = (n, v) => add(heads[n], put(turns[n], sub(v, rests[n])));
  const middle = [0, 0, 0.55], bob = go ? 0.012 * cos(TAU * 2 * f) : 0.006 * a, trunk = turn(go ? [0.015 * sin(TAU * 2 * f), 0.03 * a, 0.03 * a] : [0.01 * a, 0, 0.02 * a]);
  set(0, trunk, [0, 0, 0.55 + bob], middle);
  for (const n of [1, 2, 11, 12]) set(n, trunk, [0, 0, 0.55 + bob], middle);
  [["sho", "elb", "L", 3, 0], ["sho", "elb", "R", 5, 0.5], ["hip", "kne", "L", 7, 0.5], ["hip", "kne", "R", 9, 0]].forEach(([top, knee, s, n, late]) => {
    const p = (f + late) % 1, swing = go ? 0.42 * cos(TAU * p) : 0, bend = go ? 0.85 * near(p, 0.75, 0.16) : 0, side = n > 6 ? 1 : -1;
    set(n, mul(trunk, turn([-swing, 0, 0])), goes(0, J[top + s]), J[top + s]);
    set(n + 1, mul(turns[n], turn([side * bend, 0, 0])), goes(n, J[knee + s]), J[knee + s]);
  });
  for (let n = 0; n < BONES; n++) { const m = turns[n], move = sub(heads[n], put(m, rests[n])); for (let r = 0; r < 3; r++) out.set([m[r * 3], m[r * 3 + 1], m[r * 3 + 2], move[r]], at + n * 12 + r * 4); }
  return out;
}

// One frame of a clip for one body: 13 bones, each three rows of [turn | move], as 156 numbers.
export function frame(model, clip, f, out = new Float32Array(BONES * 12), at = 0) {
  if (model.arms === "roll") { for (let n = 0; n < BONES; n++) for (let r = 0; r < 3; r++) out.set([+(r === 0), +(r === 1), +(r === 2), 0], at + n * 12 + r * 4); return out; } // rolls on wheels, stiff
  if (model.arms === "dog") return trot(model, clip, f, out, at);
  const J = model.j, p = CLIPS[clip].pose(f, model), scale = model.top, hold = model.arms === "f" && (clip === "walk" || clip === "stand" || clip === "sit");
  const turns = [], heads = [], rests = [];
  const set = (n, m, head, rest) => { turns[n] = m; heads[n] = head; rests[n] = rest; };
  const goes = (n, v) => add(heads[n], put(turns[n], sub(v, rests[n])));
  const hips = turn(p.hips), shift = (p.shift ?? [0, 0, 0]).map((v) => v * scale);
  set(0, hips, add(J.pel, shift), J.pel);
  const long = ["L", "R"].map((s) => Math.hypot(...sub(J["kne" + s], J["hip" + s])) + Math.hypot(...sub(J["ank" + s], J["kne" + s]))), even = min(...long);
  const chest = mul(hips, turn(p.chest));
  set(1, chest, goes(0, J.che), J.che);
  set(2, mul(chest, turn(p.head)), goes(1, J.nek), J.nek);
  ["L", "R"].forEach((s, k) => {
    const side = k ? 1 : -1, a = p.arms[k], u = 3 + k * 2, sho = J["sho" + s], elb = J["elb" + s], tip = J["tip" + s];
    if (hold) { set(u, chest, goes(1, sho), sho); set(u + 1, chest, goes(1, elb), elb); }
    else {
      const upper = a.upper ? [side * a.upper[0], a.upper[1], a.upper[2]] : hang(side, a.s, a.b), lower = a.lower ? [side * a.lower[0], a.lower[1], a.lower[2]] : hang(side, a.s + a.bend, a.b * 0.6);
      set(u, mul(chest, aim(sub(elb, sho), upper)), goes(1, sho), sho);
      set(u + 1, mul(chest, aim(sub(tip, elb), lower)), goes(u, elb), elb);
    }
    const l = p.legs[k], t = 7 + k * 2, hip = J["hip" + s], kne = J["kne" + s], ank = J["ank" + s];
    const way = (v, s, b) => (v ? [side * v[0], v[1], v[2]] : hang(side, s, b)); // a recorded limb says where it points
    const bone = (v, to) => mul(aim(v, to), stretch(v, even / long[k]));
    set(t, bone(sub(kne, hip), way(l.upper, l.s, l.b)), goes(0, hip), hip);
    set(t + 1, bone(sub(ank, kne), way(l.lower, l.s - l.bend, l.b * 0.6)), goes(t, kne), kne);
    set(11 + k, turn([-l.toe, 0, side * 0.12]), goes(t + 1, ank), ank);
  });
  // Whichever foot is lowest stands on the ground, unless both have left it.
  let floor = 9;
  for (const [k, s] of [[11, "L"], [12, "R"]]) floor = min(floor, goes(k, J["toe" + s])[2], goes(k, [J["ank" + s][0], J["ank" + s][1] + 0.03, 0])[2]);
  const lift = -floor + (p.lift ?? 0) * scale;
  for (let n = 0; n < BONES; n++) {
    const m = turns[n], move = sub(heads[n], put(m, rests[n]));
    for (let r = 0; r < 3; r++) out.set([m[r * 3], m[r * 3 + 1], m[r * 3 + 2], move[r] + (r === 2 ? lift : 0)], at + n * 12 + r * 4);
  }
  return out;
}

// All frames of all wanted clips in one picture of numbers, 25 poses to a row.
export const ROW = 25, WIDE = ROW * BONES * 3;
export function library(models, wanted) {
  const start = models.map(() => ({}));
  let count = 0;
  models.forEach((m, n) => { for (const clip of wanted(m, n)) { start[n][clip] = count; count += CLIPS[clip].frames; } });
  const high = Math.ceil(count / ROW), data = new Float32Array(WIDE * high * 4);
  models.forEach((m, n) => { for (const [clip, from] of Object.entries(start[n])) for (let i = 0; i < CLIPS[clip].frames; i++) { const e = from + i; frame(m, clip, i / CLIPS[clip].frames, data, (Math.floor(e / ROW) * WIDE + (e % ROW) * BONES * 3) * 4); } });
  // Where a point of a body goes when a bone carries it, mixed from two frames
  const at = (e, bone, v) => { const from = (Math.floor(e / ROW) * WIDE + (e % ROW) * BONES * 3 + bone * 3) * 4; return [0, 1, 2].map((r) => data[from + r * 4] * v[0] + data[from + r * 4 + 1] * v[1] + data[from + r * 4 + 2] * v[2] + data[from + r * 4 + 3]); };
  const place = (a, b, mix, bone, v) => { const p = at(a, bone, v), q = at(b, bone, v); return p.map((x, i) => x * mix + q[i] * (1 - mix)); };
  // How far one double step carries each body: as far as the foot on the ground goes back. So nobody slides.
  const stride = models.map((m, n) => {
    if (start[n].walk === undefined || !m.j?.toeL) return null;
    const steps = CLIPS.walk.frames, spot = (k, bone, s) => at(start[n].walk + (k % steps), bone, m.j["toe" + s]);
    let far = 0;
    for (let k = 0; k < steps; k++) { const [a, b] = [spot(k, 11, "L"), spot(k, 12, "R")], left = a[2] < b[2]; far += spot(k + 1, left ? 11 : 12, left ? "L" : "R")[1] - (left ? a : b)[1]; }
    return far;
  });
  return { data, high, start, stride, place, find: (n, clip, f) => start[n][clip] + Math.floor((((f % 1) + 1) % 1) * CLIPS[clip].frames) };
}
