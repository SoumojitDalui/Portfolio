// The rules of the street. Where cars drive, where people walk, when the lights change.
// Nothing in here draws, so the rules can be tested on their own (tests/streets.test.js).
// x runs right, y runs away from the window, one unit is a metre. The eye stands at y = 0.

// ---------------------------------------------------------------- the plan (the same lines as the 3D model)
const LEFT_KERB = (y) => -0.24 * y - 6.6, // Broadway, left side
  LEFT_ISLAND = (y) => -0.24 * y + 0.6, // Broadway, right side
  RIGHT_ISLAND = (y) => 0.1 * y + 8.6, // Seventh Avenue, left side
  RIGHT_KERB = (y) => 0.1 * y + 26.6; // Seventh Avenue, right side
// The two lines of houses near the window: the club's along Broadway, the slice shop's along Seventh Avenue.
export const HOUSES = [(y) => -0.24 * y - 18.1, (y) => 0.1 * y + 35.6];
// The slanted side street between the club and the Flatiron: along it, and across it.
const ALONG = [-0.655, 0.755], ACROSS = [0.755, 0.655];
const slanted = (u, w) => [-30.2 + ALONG[0] * u + ACROSS[0] * w, 62 + ALONG[1] * u + ACROSS[1] * w];
const broadway = (off, y) => [off - 0.24 * y, y], seventh = (off, y) => [off + 0.1 * y, y];
export const BOTTOM = 14; // Below the lowest thing the window can show: only here may anything come or go.

// ---------------------------------------------------------------- traffic lights
// Main road, then everybody on foot, then the side street. "open" is when people may start to cross, "clear" gives the last ones time.
const LIGHTS = {
  // Short rounds: somebody is always about to cross. The two near junctions take turns.
  J1: { main: 19, open: 9, clear: 13.5, side: 6, shift: 0 },
  J2: { main: 19, open: 9, clear: 13.5, side: 6, shift: 25 },
  J3: { main: 17, open: 7, clear: 13.5, side: 12, shift: 50 },
  J4: { main: 15, open: 9, clear: 7, side: 8, shift: 14 },
  J5: { main: 18, open: 10, clear: 7, side: 6, shift: 21.5 },
};
export const OPENING = 53.5; // start the clock here and, after the street has sorted itself out for 26 s, people are about to cross
const AMBER = 3, EMPTY = 2;
export function light(name, t) {
  const p = LIGHTS[name], round = p.main + p.open + p.clear + p.side + 2 * (AMBER + EMPTY);
  let at = (((t + p.shift) % round) + round) % round;
  const main = at < p.main ? "go" : at < p.main + AMBER ? "slow" : "stop";
  at -= p.main + AMBER + EMPTY;
  const walk = at >= 0 && at < p.open, left = at >= 0 && at < p.open + p.clear ? p.open + p.clear - at : 0;
  at -= p.open + p.clear;
  return { main, side: at < 0 ? "stop" : at < p.side ? "go" : at < p.side + AMBER ? "slow" : "stop", walk, left };
}

// ---------------------------------------------------------------- zebra crossings, from kerb to kerb
const cross = (at, p, q) => ({ at, p, q, long: Math.hypot(q[0] - p[0], q[1] - p[1]), wide: 1.7 });
const level = (at, left, right, y) => cross(at, [left(y), y], [right(y), y]);
export const CROSSINGS = {
  C1: level("J5", LEFT_KERB, LEFT_ISLAND, 43.2),
  C2: level("J5", LEFT_KERB, LEFT_ISLAND, 73.4),
  C3: cross("J5", slanted(3, 0), slanted(3, 8.5)),
  C4: level("J1", RIGHT_ISLAND, RIGHT_KERB, 59.3),
  C5: level("J1", RIGHT_ISLAND, RIGHT_KERB, 76.8),
  C6: cross("J1", [37.6, 63.5], [37.6, 72.5]),
  C7: level("J2", RIGHT_ISLAND, RIGHT_KERB, 163.6),
  C8: cross("J2", [45, 152], [45, 161]),
  C9: level("J4", LEFT_KERB, LEFT_ISLAND, 191.4),
  C10: level("J3", RIGHT_ISLAND, RIGHT_KERB, 315.4),
};

// ---------------------------------------------------------------- paths
// Corner points become a smooth line, one sample every metre.
export function path(points, round = 7) {
  const fine = [], add = (p) => fine.push(p);
  points.forEach((p, i) => {
    const a = points[i - 1], b = points[i + 1];
    if (!a || !b) return add(p);
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), r = Math.min(p.round ?? round, la * 0.49, lb * 0.49);
    const mix = (q, l) => p.map((v, k) => v + ((q[k] - v) * r) / l), from = mix(a, la), to = mix(b, lb);
    for (let k = 0; k <= 16; k++) { const t = k / 16; add(from.map((v, d) => v * (1 - t) ** 2 + 2 * p[d] * t * (1 - t) + to[d] * t * t)); }
  });
  const spots = [], deep = points[0].length > 2;
  let left = 0;
  for (let i = 1; i < fine.length; i++) {
    const a = fine[i - 1], b = fine[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (; left < l; left += 1) spots.push(a.map((v, k) => v + ((b[k] - v) * left) / l));
    left -= l;
  }
  const n = spots.length, x = new Float32Array(n), y = new Float32Array(n), z = new Float32Array(n), a = new Float32Array(n), fast = new Float32Array(n);
  spots.forEach((s, i) => { x[i] = s[0]; y[i] = s[1]; z[i] = deep ? s[2] : 0; });
  for (let i = 0; i < n; i++) {
    const j = Math.min(n - 2, i);
    let turn = Math.atan2(x[j + 1] - x[j], y[j] - y[j + 1]); // 0 faces the window
    if (i) turn += Math.round((a[i - 1] - turn) / (2 * Math.PI)) * 2 * Math.PI;
    a[i] = turn;
  }
  // Nobody takes a corner at full speed: slow enough for the bend, and braking for it in time.
  for (let i = n - 1; i >= 0; i--) {
    const bend = Math.abs(a[Math.min(n - 1, i + 2)] - a[Math.max(0, i - 2)]) / 4;
    fast[i] = Math.min(Math.sqrt(2.6 / Math.max(bend, 0.004)), i < n - 1 ? Math.sqrt(fast[i + 1] ** 2 + 3.4) : 99);
  }
  return { x, y, z, a, fast, length: n - 1 };
}
export function where(way, s, out = {}) {
  const i = Math.max(0, Math.min(way.length - 1, Math.floor(s))), f = Math.min(1, Math.max(0, s - i));
  for (const k of ["x", "y", "z", "a"]) out[k] = way[k][i] + (way[k][i + 1] - way[k][i]) * f;
  return out;
}
// How far along a path the first (or closest) sample near a point lies.
function nearest(way, [px, py], within = 2) {
  let best = within, at = -1;
  for (let i = 0; i <= way.length; i++) { const d = Math.hypot(way.x[i] - px, way.y[i] - py); if (d < best) { best = d; at = i; } }
  return at;
}

// ---------------------------------------------------------------- the ways through the square
// stops: [light, which phase, a point on the stop line, a point where the junction is clear again]
const IN1 = 10.85, IN2 = 15.3, OUT1 = 19.85, OUT2 = 24.35, IN = -4.8, OUT = -1.2;
const down = (off) => [seventh(off, 200), seventh(off, BOTTOM)], up = (off) => [seventh(off, BOTTOM), seventh(off, 200)];
const halt = {
  up1: (o) => ["J1", "main", seventh(o, 56.4), seventh(o, 79)], up2: (o) => ["J2", "main", seventh(o, 150.4), seventh(o, 166)], up3: (o) => ["J3", "main", seventh(o, 312.5), seventh(o, 319)],
  down2: (o) => ["J2", "main", seventh(o, 166.5), seventh(o, 151)], down1: (o) => ["J1", "main", seventh(o, 79.7), seventh(o, 57)],
};
const NEAR_OUT = 65.8, NEAR_IN = 70.2, MID_OUT = 154.3, MID_IN = 158.7, PARK_WEST = 328.5, PARK_EAST = 321.5, T_WEST = 203, T_EAST = 197;
const WAYS = [
  // Seventh Avenue towards the window, coming out of the street along the park
  { often: 5, points: [[84, PARK_WEST], seventh(IN2, PARK_WEST), ...down(IN2)], stops: [["J3", "side", [67, PARK_WEST], seventh(IN2, 313)], halt.down2(IN2), halt.down1(IN2)] },
  { often: 4, points: [[4, PARK_EAST], seventh(IN1, PARK_EAST), ...down(IN1)], stops: [["J3", "side", [33, PARK_EAST], seventh(IN1, 313)], halt.down2(IN1), halt.down1(IN1)] },
  { often: 1.5, points: [[4, PARK_EAST], seventh(IN1, PARK_EAST), seventh(IN1, T_WEST), [0, T_WEST]], stops: [["J3", "side", [33, PARK_EAST], seventh(IN1, 313)]] },
  // away from the window, up to the park
  { often: 5, points: [...up(OUT1), seventh(OUT1, PARK_WEST), [4, PARK_WEST]], stops: [halt.up1(OUT1), halt.up2(OUT1), halt.up3(OUT1)] },
  { often: 3.5, points: [...up(OUT2), seventh(OUT2, PARK_EAST), [84, PARK_EAST]], stops: [halt.up1(OUT2), halt.up2(OUT2), halt.up3(OUT2)] },
  { often: 1.5, points: [seventh(OUT2, BOTTOM), seventh(OUT2, NEAR_OUT), [66, NEAR_OUT]], stops: [["J1", "main", seventh(OUT2, 56.4), [44, NEAR_OUT]]] },
  { often: 1, points: [seventh(OUT2, BOTTOM), seventh(OUT2, MID_OUT), [72, MID_OUT]], stops: [halt.up1(OUT2), ["J2", "main", seventh(OUT2, 150.4), [50, MID_OUT]]] },
  // out of the two side streets on the right
  { often: 1.5, points: [[70, NEAR_IN], seventh(OUT2, NEAR_IN), seventh(OUT2, 200), seventh(OUT2, PARK_EAST), [84, PARK_EAST]], stops: [["J1", "side", [40.8, NEAR_IN], seventh(OUT2, 79)], halt.up2(OUT2), halt.up3(OUT2)] },
  { often: 1.5, points: [[70, NEAR_IN], seventh(IN2, NEAR_IN), seventh(IN2, BOTTOM)], stops: [["J1", "side", [40.8, NEAR_IN], seventh(IN2, 57)]] },
  { often: 1, points: [[74, MID_IN], seventh(OUT2, MID_IN), seventh(OUT2, PARK_EAST), [84, PARK_EAST]], stops: [["J2", "side", [48.2, MID_IN], seventh(OUT2, 166)], halt.up3(OUT2)] },
  { often: 1.5, points: [[74, MID_IN], seventh(IN2, MID_IN), seventh(IN2, BOTTOM)], stops: [["J2", "side", [48.2, MID_IN], seventh(IN2, 151)], halt.down1(IN2)] },
  // Broadway: it ends in a T, cars go left and right there
  { often: 2, points: [[-10, T_WEST], broadway(IN, T_WEST), broadway(IN, BOTTOM)], stops: [["J4", "side", [-35, T_WEST], broadway(IN, 189)], ["J5", "main", broadway(IN, 76.3), broadway(IN, 41)]] },
  { often: 2, points: [[-92, T_EAST], broadway(IN, T_EAST), broadway(IN, BOTTOM)], stops: [["J4", "side", [-62, T_EAST], broadway(IN, 189)], ["J5", "main", broadway(IN, 76.3), broadway(IN, 41)]], give: { hold: [-57.5, T_EAST], point: broadway(IN, 193) } },
  { often: 2, points: [broadway(OUT, BOTTOM), broadway(OUT, T_WEST), [-92, T_WEST]], stops: [["J5", "main", broadway(OUT, 40.4), broadway(OUT, 75.5)], ["J4", "main", broadway(OUT, 188.5), [-56, T_WEST]]] },
  { often: 2, points: [broadway(OUT, BOTTOM), broadway(OUT, T_EAST), [-10, T_EAST]], stops: [["J5", "main", broadway(OUT, 40.4), broadway(OUT, 75.5)], ["J4", "main", broadway(OUT, 188.5), [-40, T_EAST]]] },
  // the slanted street beside the club
  { often: 1, points: [broadway(OUT, BOTTOM), [-13.9, 53], slanted(62, 6.4)], stops: [["J5", "main", broadway(OUT, 40.4), slanted(9, 6.4)]], give: { hold: [-13.6, 51.6], point: [-18.9, 58.7] } },
  { often: 1.2, points: [slanted(62, 2.1), [-16.7, 49.7], broadway(IN, BOTTOM)], stops: [["J5", "side", slanted(6.4, 2.1), broadway(IN, 41)]] },
];

// ---------------------------------------------------------------- cars
// length, width between the lamps, lamp height, body height, half of the full width
export const CARS = {
  taxi: [4.35, 1.3, 0.76, 1.72, 1.02], cabvan: [4.58, 1.4, 0.79, 1.98, 1.02], suv: [4.68, 1.25, 0.89, 1.68, 0.96], bsuv: [4.78, 1.3, 0.86, 1.66, 1.0], cross: [4.59, 1.3, 0.82, 1.64, 1.0], sedan: [4.82, 1.3, 0.69, 1.46, 1.0],
  pickup: [5.53, 1.55, 1.0, 1.88, 1.08], hyper: [4.64, 1.25, 0.47, 1.17, 1.04], sport: [4.67, 1.35, 0.5, 1.2, 1.06], police: [4.59, 1.35, 0.6, 1.42, 1.06], pod: [2.68, 1.05, 0.68, 2.5, 0.92], bus: [8.73, 2.1, 0.65, 3.25, 1.35], van: [4.37, 1.45, 0.73, 2.72, 1.12], rider: [1.75, 0.08, 0.75, 1.66, 0.4],
};
// Almost every second car is a yellow cab: this is New York.
const MIX = { taxi: 22, cabvan: 10, suv: 6, bsuv: 4, cross: 4, sedan: 7, pickup: 2.5, hyper: 2, sport: 1.8, police: 1.6, pod: 2.4, bus: 1.8, van: 1.8, rider: 1.1 };
// Lacquer for the silver and white ones. The others keep their own.
const PAINT = [[0.5, 0.51, 0.54], [0.5, 0.51, 0.54], [0.62, 0.62, 0.62], [0.16, 0.17, 0.19], [0.05, 0.055, 0.065], [0.02, 0.06, 0.2], [0.32, 0.012, 0.018], [0.02, 0.13, 0.12], [0.3, 0.22, 0.13], [0.09, 0.03, 0.14]];
function pick(random, table) {
  let sum = 0;
  for (const k in table) sum += table[k];
  let at = random() * sum;
  for (const k in table) if ((at -= table[k]) <= 0) return k;
  return Object.keys(table)[0];
}

export function traffic({ random = Math.random, count = 80 } = {}) {
  const ways = WAYS.map((w) => {
    const way = path(w.points), stops = w.stops.map(([at, phase, line, out]) => ({ at, phase, s: nearest(way, line, 3), out: nearest(way, out, 4) }));
    const zebras = [];
    for (const [id, c] of Object.entries(CROSSINGS)) {
      let from = -1, to = -1;
      for (let i = 0; i <= way.length; i++) {
        const k = ((way.x[i] - c.p[0]) * (c.q[0] - c.p[0]) + (way.y[i] - c.p[1]) * (c.q[1] - c.p[1])) / c.long ** 2;
        if (k > 0 && k < 1 && Math.hypot(way.x[i] - c.p[0] - k * (c.q[0] - c.p[0]), way.y[i] - c.p[1] - k * (c.q[1] - c.p[1])) < c.wide + 0.5) { if (from < 0) from = i; to = i; }
      }
      if (from >= 0) zebras.push({ id, from, to });
    }
    return { ...way, often: w.often, stops, zebras, give: w.give && { s: nearest(way, w.give.hold, 3), point: w.give.point } };
  });
  for (const w of ways) if (w.give) w.give.theirs = ways.map((o) => (o === w ? -1 : nearest(o, w.give.point, 1.6)));
  const oftens = Object.fromEntries(ways.map((w, i) => [i, w.often]));
  const all = [], waiting = [];
  let made = 0;
  function make(way, s) {
    const kind = pick(random, MIX), size = CARS[kind];
    return { id: made++, way, s, kind, half: size[0] / 2, wide: size[4], v: 6, wish: 8 + random() * 2.6 - (kind === "bus" || kind === "van" ? 1.6 : 0), brake: 0, push: 0, lane: (random() - 0.5) * 0.3, x: 0, y: 0, a: 0, z: 0, steer: 0,
      paint: PAINT[Math.floor(random() * PAINT.length)] };
  }
  const place = (car) => where(car.way, car.s, car);
  const free = (car, room) => all.every((o) => o === car || Math.hypot(o.x - car.x, o.y - car.y) > o.half + car.half + room);
  // Cars start spread out over every way, never on top of each other, a crossing or the middle of a junction,
  // and always with room to brake for a stop line: otherwise they roll through a red light and jam the junction.
  for (let tries = 0; all.length < count && tries < count * 30; tries++) {
    const way = ways[+pick(random, oftens)], car = place(make(way, random() * way.length));
    if (way.zebras.some((z) => car.s > z.from - car.half - 6 && car.s < z.to + car.half + 1) || way.stops.some((q) => car.s + car.half > q.s - 6 && car.s - car.half < q.out)) continue;
    if (free(car, 4)) all.push(car);
  }

  let people = () => false; // set by the crowd: is anybody on this crossing?
  const LOOK = 34;
  function plan(car, t) {
    const { way, s, half, v } = car;
    let gap = 1e3, slower = 0, ahead = 1e3, aheadSpeed = 9, crossing = 1e3;
    const from = Math.floor(s), to = Math.min(way.length, from + LOOK);
    for (const o of all) {
      const dx = o.x - car.x, dy = o.y - car.y;
      if (o === car || dx * dx + dy * dy > 1900) continue;
      // Walk along my own way and see whether any part of the other car lies on it.
      const reach = car.wide + o.wide + 0.05, n = o.half > 4 ? 3 : 1, end = o.half - 0.8, fx = Math.sin(o.a), fy = -Math.cos(o.a);
      let hit = 1e3;
      for (let k = -n; k <= n; k++) {
        const px = o.x + (fx * end * k) / n, py = o.y + (fy * end * k) / n;
        if (Math.hypot(px - car.x, py - car.y) - 3 > Math.min(hit, LOOK)) continue;
        for (let i = from; i <= to && i - s < hit; i++) {
          const qx = way.x[i] - px, qy = way.y[i] - py;
          if (qx * qx + qy * qy < reach * reach) { const along = i - s + Math.max(0, (px - way.x[i]) * Math.sin(way.a[i]) - (py - way.y[i]) * Math.cos(way.a[i])); if (along > 0.2) hit = Math.min(hit, along); break; }
        }
      }
      // Somebody rolling across my way right now: worth waiting for at the line, even with a green light.
      if (o.v > 0.8 && Math.cos(o.a - car.a) < 0.8 && way.stops.some((q) => q.s > s && q.s < s + 9))
        for (const soon of [0, 0.7, 1.4]) {
          const px = o.x + fx * (o.half + o.v * soon), py = o.y + fy * (o.half + o.v * soon);
          for (let i = from; i <= to; i++) if ((way.x[i] - px) ** 2 + (way.y[i] - py) ** 2 < reach * reach) { crossing = Math.min(crossing, i); break; }
        }
      if (hit > 999) continue;
      const room = hit - half - 0.8, same = Math.cos(o.a - way.a[Math.min(way.length, Math.round(s + hit))]);
      if (room < gap) { gap = room; slower = o.v * Math.max(0, same); }
      if (hit < ahead) { ahead = hit; aheadSpeed = o.v; }
    }
    const hold = (line) => { if (line + 1.5 < gap) { gap = line + 1.5; slower = 0; } };
    for (const stop of way.stops) {
      const line = stop.s - s - half;
      if (line < -0.8 || line > LOOK) continue;
      const now = light(stop.at, t)[stop.phase], inTime = line > (v * v) / 6.4;
      const full = aheadSpeed < 2.6 && s + ahead > stop.s && s + ahead < stop.out + 2 * half + 2.4;
      if (now === "stop" || (now === "slow" && inTime) || (full && inTime) || (inTime && crossing > stop.s && crossing < stop.out) || (inTime && way.zebras.some((z) => z.from > stop.s && z.from < stop.out && people(z.id)))) hold(line);
    }
    for (const z of way.zebras) { const line = z.from - s - half - 0.6; if (line > -1.2 && line < LOOK && people(z.id)) hold(line); }
    if (way.give) {
      const line = way.give.s - s - half;
      if (line > -0.8 && line < 20 && all.some((o) => { const at = way.give.theirs[ways.indexOf(o.way)]; return at >= 0 && at - o.s > -o.half - 2.5 && at - o.s < o.half + 6 + o.v * 3.4; })) hold(line);
    }
    const wish = Math.min(car.wish, way.fast[Math.min(way.length, Math.round(s))]);
    const want = 1.9 + Math.max(0, v * 1.05 + (v * (v - slower)) / 3.6);
    car.push = Math.max(-7, Math.min(1.9, 1.9 * (1 - (v / wish) ** 4 - (gap > 900 ? 0 : (want / Math.max(gap, 0.25)) ** 2))));
    if (gap < 0.3) car.push = -9;
  }
  const ahead = {};
  function step(dt, t) {
    for (const car of all) plan(car, t);
    for (let i = all.length - 1; i >= 0; i--) {
      const car = all[i];
      car.v = Math.max(0, car.v + car.push * dt);
      car.s += car.v * dt;
      car.steer += (Math.max(-0.6, Math.min(0.6, (where(car.way, Math.min(car.way.length, car.s + car.half * 1.1), ahead).a - car.a) * 1.2)) - car.steer) * Math.min(1, dt * 6);
      car.brake += ((car.push < -0.5 || car.v < 0.25 ? 1 : 0) - car.brake) * Math.min(1, dt * 7);
      if (car.s >= car.way.length) { all.splice(i, 1); waiting.push(1); } else place(car);
    }
    // One leaves out of sight, another comes in out of sight.
    for (let i = waiting.length; i > 0; i--) {
      const car = place(make(ways[+pick(random, oftens)], 0.5));
      car.s = Math.min(6, car.half);
      place(car);
      if (free(car, 5)) { all.push(car); waiting.pop(); }
    }
  }
  return { all, ways, step, watch: (fn) => (people = fn) };
}

// ---------------------------------------------------------------- where people walk
// Points on the pavements. "end" points are out of sight: people come and go there, busier ones more often.
const inside = (kerb, by) => (y) => [kerb(y) + by, y];
const left = inside(LEFT_KERB, -3), west = inside(LEFT_ISLAND, 2.8), east = inside(RIGHT_ISLAND, -2.9), right = inside(RIGHT_KERB, 3);
const POINTS = {
  w0: [...left(BOTTOM), 6], w1: left(43.2), w2: slanted(1.5, -1.6), w3: [...slanted(56, -1.6), 3],
  // At the tip of the Flatiron stands the street machine. People pass it on the right or go round behind it, never in front.
  f1: [-26.4, 73.8], f7: [-26.5, 80.5], f8: [-29.6, 85.5], f9: [-28.6, 82.1], f10: [-35.6, 82.6], f2: left(92), f3: left(140), f4: left(191.4), f5: [-94, 192.2, 1.5], f6: [...slanted(60, 10.1), 1.5],
  p0: [1.2, BOTTOM, 6], p1: [6.4, BOTTOM, 6], c1: west(43.2), g1: [-5.9, 47.4], g2: [0, 47.8], g3: [6, 47.4], q1: [-5.6, 56.4], q2: [5.6, 56.4],
  i1: [-11.7, 59.6], i2: west(73.4), i3: west(110), i4: west(150), i5: west(190.8), i6: [-24, 192, 1.5],
  e1: [12.3, 59.3], e2: east(76.8), e3: east(120), e4: east(163.6), e5: east(191), e6: [4, 192, 1.5],
  r0: [...right(BOTTOM), 6], r1: right(59.3), r2: [37.6, 61.6], r3: [68, 62.2, 1.5], r4: [37.6, 75.2], r5: right(100), r6: [45, 149.4], r7: [72, 150.4, 1], r8: [45, 163.4], r9: right(240), r10: right(315.4), r11: [84, 316.4, 1],
  n1: [2, 208.6, 1], n2: east(209), n3: east(315.4), n4: [5, 316.4, 1], h1: [-94, 208.8, 1], h2: [-45, 208.8], h3: [-24, 208.8, 1],
};
const PATHS = [
  ["w0", "w1", 1.4], ["w1", "w2", 1.5], ["w2", "w3", 0.7], ["f1", "f7", 0.4], ["f7", "f8", 0.5], ["f8", "f2", 1], ["f2", "f3", 1.3], ["f3", "f4", 1.3], ["f4", "f5", 0.8], ["f7", "f9", 0.4], ["f9", "f10", 0.4], ["f10", "f6", 0.7],
  ["p0", "g2", 1.8], ["p1", "g3", 1.8], ["p0", "c1", 1.5], ["c1", "g1", 0.7], ["c1", "g2", 0.9], ["g1", "g2", 0.6], ["g2", "g3", 0.6], ["g1", "q1", 1.1], ["g2", "q1", 0.9], ["g2", "q2", 0.9], ["g3", "q2", 1.1], ["q1", "q2", 1.2], ["q1", "i1", 0.8], ["q2", "e1", 0.6],
  ["i1", "i2", 0.8], ["i2", "i3", 0.9], ["i3", "i4", 1], ["i4", "i5", 1], ["i5", "i6", 0.7], ["e1", "e2", 0.9], ["e2", "e3", 1], ["e3", "e4", 1], ["e4", "e5", 1], ["e5", "e6", 0.7],
  ["r0", "r1", 1.6], ["r1", "r2", 0.7], ["r2", "r3", 0.6], ["r4", "r5", 1.2], ["r5", "r6", 1.4], ["r6", "r7", 0.7], ["r8", "r9", 1.5], ["r9", "r10", 1.5], ["r10", "r11", 0.7],
  ["n1", "n2", 1], ["n2", "n3", 1], ["n3", "n4", 0.7], ["h1", "h2", 0.9], ["h2", "h3", 0.9],
];
const ZEBRAS = [["w1", "c1", "C1"], ["f1", "i2", "C2"], ["w2", "f1", "C3"], ["e1", "r1", "C4"], ["e2", "r4", "C5"], ["r2", "r4", "C6"], ["e4", "r8", "C7"], ["r6", "r8", "C8"], ["f4", "i5", "C9"], ["n3", "r10", "C10"]];
// Things to walk around: lamps, traffic lights, hedges, the two food carts, the street machine.
export const THINGS = [
  ...[84, 108, 132, 156, 180].map((y) => [LEFT_KERB(y) - 1.3, y, 0.3]), ...[53, 86, 110, 134, 172, 196, 220, 244, 268, 292].map((y) => [RIGHT_KERB(y) + 1.3, y, 0.3]),
  ...[51.5, 88, 112, 136, 178, 216, 240, 264, 288].map((y) => [RIGHT_ISLAND(y) - 1.3, y, 0.3]), ...[51.5, 88, 112, 136, 160, 182].map((y) => [LEFT_ISLAND(y) + 1.3, y, 0.3]),
  [-31.2, 80.1, 0.8], [-30.1, 80.1, 0.8], [-29, 80.1, 0.8],
  [35.56, 80.6, 0.3], [13.26, 55.6, 0.3], [-17.03, 77.2, 0.3], [-16.96, 39.4, 0.3], [44.24, 167.4, 0.3], [22.64, 149.4, 0.3],
  ...[[-7.4, 46, 0.25], [-3.2, 47.6, 0.08], [3.4, 47.8, -0.08], [8.2, 46.2, -0.25]].flatMap(([x, y, a]) => [-0.6, 0.6].map((d) => [x + d * Math.cos(a), y + d * Math.sin(a), 0.7])), [-9, 52.4, 1.3], [11.4, 55.4, 1.3],
];
export const STEPS = { y: 59.3, deep: 0.8, high: 0.44, rows: 13, half: (row) => 9 + row * 0.08 };
const KERB = 0.15; // pavements lie this much above the road

// Like the crowds in Hitman (2016): nobody thinks. A person only walks, waits or stands, and a small
// party of one to three shares one plan, so a thousand people cost about as much as a few hundred.
export function crowd({ random = Math.random, count = 900, cars = null } = {}) {
  const between = (a, b) => a + (b - a) * random();
  const edges = [...PATHS.map(([a, b, wide]) => ({ a, b, wide })), ...ZEBRAS.map(([a, b, id]) => ({ a, b, wide: 1.35, id, ...CROSSINGS[id] }))];
  const nodes = Object.fromEntries(Object.entries(POINTS).map(([id, [x, y, end = 0]]) => [id, { id, x, y, end, edges: [] }]));
  for (const e of edges) {
    e.from = nodes[e.a]; e.to = nodes[e.b];
    e.length = Math.hypot(e.to.x - e.from.x, e.to.y - e.from.y);
    e.dx = (e.to.x - e.from.x) / e.length; e.dy = (e.to.y - e.from.y) / e.length;
    e.from.edges.push(e); e.to.edges.push(e);
  }
  const ends = Object.fromEntries(Object.values(nodes).filter((n) => n.end).map((n) => [n.id, n.end]));
  const people = [], parties = [], spots = [], onZebra = Object.fromEntries(Object.keys(CROSSINGS).map((k) => [k, 0]));

  function set(party, edge, start, s) {
    party.edge = edge;
    party.way = edge.from === start ? 1 : -1;
    party.start = start;
    party.goal = edge.from === start ? edge.to : edge.from;
    party.s = s;
    party.off = between(-1, 1) * edge.wide;
  }
  // A crossing is walked along its own line, between the two kerbs.
  function line(party) {
    const { edge: e, way } = party;
    if (!e.id) return [party.start.x, party.start.y, e.dx * way, e.dy * way, e.length];
    const [p, q] = way > 0 ? [e.p, e.q] : [e.q, e.p];
    return [p[0], p[1], (q[0] - p[0]) / e.long, (q[1] - p[1]) / e.long, e.long];
  }
  function next(party) {
    const here = party.goal;
    if (here.end) {
      const start = nodes[pick(random, ends)];
      set(party, start.edges[Math.floor(random() * start.edges.length)], start, 0);
      party.state = "walk";
      party.jump = true;
      return;
    }
    if (!party.bound && party.members.length > 1 && random() < 0.5) {
      const spot = spots.find((q) => !q.party && q.room >= party.members.length && Math.hypot(q.x - here.x, q.y - here.y) < 11 && (q.edge.from === here || q.edge.to === here));
      if (spot) return chat(party, spot);
    }
    if (party.bound) party.bound--;
    const options = {};
    here.edges.forEach((e, i) => { if (e !== party.edge) options[i] = e.id ? (party.bound ? 6 : 1.8) : 1; });
    const edge = here.edges[+pick(random, options)] ?? party.edge;
    set(party, edge, here, 0);
    party.state = edge.id ? "wait" : "walk";
    if (edge.id) { party.back = 0.6 + random() ** 1.3 * (edge.id === "C3" && here === edge.to ? 0.5 : 3); party.bound = 0; party.off = between(-1, 1) * (1.5 - (Math.min(3, party.members.length) - 1) * 0.36); party.late = random() * 1.5; party.s = -party.back; }
  }
  // Friends who stopped for a chat stand in a circle. When they are done they leave together and cross somewhere.
  function chat(party, spot) {
    spot.party = party;
    party.spot = spot; party.state = "talk"; party.v = 0; party.left = between(9, 34);
    const n = party.members.length, turn = random() * 6.3, r = [0, 0, 0.42, 0.55, 0.68][n];
    party.members.forEach((p, k) => { const a = turn + (k / n) * 2 * Math.PI; p.sx = spot.x + Math.sin(a) * r; p.sy = spot.y - Math.cos(a) * r; p.sa = n === 1 ? (random() < 0.6 ? Math.PI + between(-0.5, 0.5) : random() * 6.3) : a + Math.PI + between(-0.3, 0.3); });
  }
  function leave(party) {
    const { edge, s } = party.spot, way = random() < 0.5;
    party.spot.party = null; party.spot = null;
    set(party, edge, way ? edge.from : edge.to, way ? s : edge.length - s);
    party.off = between(-0.5, 0.5) * edge.wide;
    party.state = "gather"; party.left = 9; party.bound = 3;
  }
  const beside = (party, n) => party.members.forEach((p, i) => { p.side = n === 1 ? 0 : n === 4 ? ((i % 2) - 0.5) * 0.74 : (i - (n - 1) / 2) * 0.72; p.lag = n === 4 ? -Math.floor(i / 2) * 0.95 : i % 2 ? -0.25 : 0; });
  const total = edges.reduce((sum, e) => sum + (e.id ? 0 : e.length * (0.4 + e.wide)), 0);
  for (const e of edges) {
    if (e.id) continue;
    const near = (e.from.y + e.to.y) / 2 < 110 ? 1.6 : 0.8;
    for (let n = Math.round((count * near * e.length * (0.4 + e.wide)) / total / 1.55 + random() - 0.5); n > 0; n--) {
      const party = { v: 0, wish: 1.05 + random() * 0.5, state: "walk", x: 0, y: 0, a: 0, members: [] };
      set(party, e, random() < 0.5 ? e.from : e.to, random() * e.length);
      const size = random() < 0.5 ? 1 : random() < 0.62 ? 2 : random() < 0.7 ? 3 : 4;
      for (let i = 0; i < size; i++) {
        const [x, y, dx, dy] = line(party);
        const person = { party, side: 0, lag: 0, x: x + dx * party.s, y: y + dy * party.s, z: KERB, a: Math.atan2(dx, -dy), v: party.wish, step: random(), look: random(), does: "walk" };
        party.members.push(person);
        people.push(person);
      }
      beside(party, size);
      parties.push(party);
    }
  }

  // ---- people who stay where they are
  const stay = (x, y, z, a, does) => people.push({ x, y, z, a, does, v: 0, step: random(), look: random(), party: null });
  const taken = [];
  for (let row = 1; row < STEPS.rows; row++)
    for (let x = -STEPS.half(row) + between(0.3, 1.6); x < STEPS.half(row) - 0.4; x += random() < 0.5 ? between(0.62, 0.8) : between(1.1, 4.2))
      if (random() < 0.62) {
        // Near the edge with the feet on the step below (further back the step would swallow their shins), or standing on this one.
        const sits = random() < 0.8;
        stay(x, STEPS.y + row * STEPS.deep + (sits ? 0.24 : 0.42), (row + (sits ? 0 : 1)) * STEPS.high, between(-0.4, 0.4), sits ? "sit" : "stand");
      }
  const clear = (x, y, r) => THINGS.every(([a, b, c]) => Math.hypot(x - a, y - b) > c + r) && taken.every(([a, b, c]) => Math.hypot(x - a, y - b) > c + r + 0.5) &&
    edges.every((e) => { const k = Math.max(0, Math.min(e.length, (x - e.from.x) * e.dx + (y - e.from.y) * e.dy)); return Math.hypot(x - e.from.x - k * e.dx, y - e.from.y - k * e.dy) > r + 0.55; });
  // The nearest walking line that can be reached without stepping on a road.
  const paved = (x, y) => !(x > LEFT_KERB(y) - 0.4 && x < LEFT_ISLAND(y) + 0.4) && !(x > RIGHT_ISLAND(y) - 0.4 && x < RIGHT_KERB(y) + 0.4);
  function way_(x, y) {
    let best = null, near = 12;
    for (const e of edges) {
      if (e.id) continue;
      const s = Math.max(1, Math.min(e.length - 1, (x - e.from.x) * e.dx + (y - e.from.y) * e.dy)), ex = e.from.x + s * e.dx, ey = e.from.y + s * e.dy, d = Math.hypot(x - ex, y - ey);
      if (d < near && [0.2, 0.4, 0.6, 0.8, 1].every((k) => paved(x + (ex - x) * k, y + (ey - y) * k))) { near = d; best = { edge: e, s }; }
    }
    return best;
  }
  // Little circles of friends and tourists: [left, right, near, far, how many tries]
  for (const [x0, x1, y0, y1, tries] of [[-7, 12, 37, 58, 900], [-29, -13, 20, 58, 320], [29, 40, 20, 59, 220], [36, 41, 77, 92, 40]])
    for (let i = 0; i < tries; i++) {
      const x = between(x0, x1), y = between(y0, y1), size = [1, 2, 2, 3, 3, 4][Math.floor(random() * 6)], r = [0, 0, 0.42, 0.55, 0.68][size];
      if (x < LEFT_ISLAND(y) + 1 && x > LEFT_KERB(y) - 1.2) continue;
      if (y < 62 && (x < HOUSES[0](y) + 2 || x > HOUSES[1](y) - 2 || (x > 20 && x < RIGHT_KERB(y) + 1.2))) continue; // the houses, and the road
      if (x < -20 && (x + 30.2) * ACROSS[0] + (y - 62) * ACROSS[1] > -1.1) continue; // the slanted street
      if (!clear(x, y, r + 0.2)) continue;
      const spot = way_(x, y);
      if (!spot) continue;
      taken.push([x, y, r + 0.2]);
      spots.push(Object.assign(spot, { x, y, room: size, party: null }));
      // One circle in four is still free: somebody walking past will stop there.
      if (size > 1 && random() < 0.25) continue;
      const party = { v: 0, wish: 1.05 + random() * 0.4, x, y, a: 0, dx: 0, dy: 1, s: 0, off: 0, edge: spot.edge, members: [] };
      for (let k = 0; k < size; k++) { const person = { party, side: 0, lag: 0, x, y, z: KERB, a: 0, v: 0, step: random(), look: random(), does: "walk" }; party.members.push(person); people.push(person); }
      beside(party, size);
      chat(party, spot);
      party.left = random() * 40;
      for (const p of party.members) { p.x = p.sx; p.y = p.sy; p.a = p.sa; }
      parties.push(party);
    }
  // The two sellers and their queues
  for (const [x, y] of [[-9, 52.4], [11.4, 55.4]]) { stay(x, y + 1.15, KERB, 0, "stand"); for (let i = 0; i < 3; i++) stay(x - 0.9 + i * 0.85, y - 1.35 - random() * 0.4, KERB, Math.PI + between(-0.3, 0.3), "stand"); }

  // ---- one step of the crowd
  const CELL = 1.2, grid = new Map(), key = (x, y) => Math.floor(x / CELL) * 4096 + Math.floor(y / CELL);
  const carOn = (edge) => cars?.all.some((c) => c.way.zebras.some((z) => z.id === edge.id && c.s + c.half > z.from - 0.6 && c.s - c.half < z.to + 0.6) ||
    (c.v > 1.2 && c.way.zebras.some((z) => z.id === edge.id && z.from > c.s && z.from - c.s - c.half < (c.v * c.v) / 7)));
  let odd = 0;
  function step(dt, t) {
    grid.clear();
    for (const p of people) { const k = key(p.x, p.y), cell = grid.get(k); if (cell) cell.push(p); else grid.set(k, [p]); }
    for (const k in onZebra) onZebra[k] = 0;
    const green = {};
    for (const e of edges) if (e.id) { const l = light(e.at, t); green[e.id] = l.walk && !carOn(e) ? l : null; }
    for (const party of parties) {
      if (party.state === "talk") { if ((party.left -= dt) < 0) leave(party); continue; }
      const [x, y, dx, dy, long] = line(party), e = party.edge;
      if (party.state === "gather") {
        party.v = 0;
        if ((party.left -= dt) < 0 || party.members.every((p) => Math.hypot(p.x - party.x, p.y - party.y) < 1.5)) { party.state = "walk"; }
      } else if (party.state === "wait") {
        party.v = 0;
        if (green[e.id]) { if ((party.late -= dt) < 0) { party.state = "cross"; party.wish = Math.max(party.wish, 1.35 + random() * 0.25); } }
      } else {
        party.v = party.wish;
        party.s += party.v * dt;
        if (party.s > long + (e.id ? 1.2 : 0) - (e.id ? 0 : 0.6)) { next(party); continue; }
      }
      if (party.state === "cross" && party.s > -0.8 && party.s < long + 0.5) onZebra[e.id] = 1;
      party.x = x + dx * party.s - dy * party.off;
      party.y = y + dy * party.s + dx * party.off;
      party.a = Math.atan2(dx, -dy);
      party.dx = dx; party.dy = dy;
    }
    odd ^= 1;
    for (let n = 0; n < people.length; n++) {
      const p = people[n], g = p.party;
      if (!g) continue;
      if (g.jump) continue;
      const talk = g.state === "talk", rest = talk || g.state === "wait" || g.state === "gather";
      const tx = talk ? p.sx : g.x - g.dy * p.side + g.dx * p.lag, ty = talk ? p.sy : g.y + g.dx * p.side + g.dy * p.lag, ex = tx - p.x, ey = ty - p.y, far = Math.hypot(ex, ey);
      // Walk to my place beside my friends, a little faster when I fell behind.
      const most = rest ? 1.3 : g.v * 1.35 + 0.15, pace = rest ? (far < 0.22 ? 0 : Math.min(most, far * 1.6)) : Math.min(most, g.v + (far > 0.3 ? 0.4 : 0));
      let vx = far > 0.02 ? (ex / far) * pace : 0, vy = far > 0.02 ? (ey / far) * pace : 0;
      if (!rest && far < 0.6) { const k = far / 0.6; vx = vx * k + g.dx * g.v * (1 - k); vy = vy * k + g.dy * g.v * (1 - k); }
      // Keep a little room: every person looks at their neighbours every second step.
      if ((n & 1) === odd || !p.px) {
        let px = 0, py = 0;
        const cx = Math.floor(p.x / CELL), cy = Math.floor(p.y / CELL);
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of grid.get((cx + i) * 4096 + cy + j) ?? []) {
          if (o === p) continue;
          const ax = p.x - o.x, ay = p.y - o.y, d = Math.hypot(ax, ay) || 0.01, room = o.party === g ? (talk ? 0.3 : 0.5) : 0.66;
          if (d < room) { const push = ((room - d) / room) * 1.5; px += (ax / d) * push - (ay / d) * push * 0.35; py += (ay / d) * push + (ax / d) * push * 0.35; }
        }
        for (const [ox, oy, r] of THINGS) { const ax = p.x - ox, ay = p.y - oy, d = Math.hypot(ax, ay) || 0.01; if (d < r + 0.45) { const push = ((r + 0.45 - d) / 0.45) * 1.6; px += (ax / d) * push - (ay / d) * push * 0.5; py += (ay / d) * push + (ax / d) * push * 0.5; } }
        p.px = px || 1e-9; p.py = py;
      }
      const still = rest && pace === 0, soft = still ? (talk ? 0.12 : 0.35) : 1;
      vx += Math.max(-1, Math.min(1, p.px)) * soft; vy += Math.max(-1, Math.min(1, p.py)) * soft;
      const speed = Math.hypot(vx, vy);
      p.x += vx * dt; p.y += vy * dt;
      p.v += ((still && speed < 0.4 ? 0 : speed) - p.v) * Math.min(1, dt * 6);
      const wantA = speed > 0.35 && !still ? Math.atan2(vx, -vy) : talk ? p.sa : g.a;
      let turn = wantA - p.a; turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI;
      p.a += turn * Math.min(1, dt * 5);
      // Off the kerb, onto the road, and up again on the other side.
      const road = g.edge.id && g.state === "cross" && g.s > 0 && g.s < g.edge.long;
      p.z += ((road ? 0 : KERB) - p.z) * Math.min(1, dt * 9);
      p.step += (p.v * dt) / (p.stride ?? 1.42);
    }
    for (const g of parties) if (g.jump) {
      const [x, y, dx, dy] = line(g);
      g.jump = false; g.x = x - dy * g.off; g.y = y + dx * g.off; g.a = Math.atan2(dx, -dy); g.dx = dx; g.dy = dy;
      for (const p of g.members) { p.x = g.x - dy * p.side + dx * p.lag; p.y = g.y + dx * p.side + dy * p.lag; p.a = g.a; p.v = g.wish; }
    }
  }
  cars?.watch((id) => onZebra[id] > 0);
  return { people, parties, edges, nodes, step, onZebra };
}

// ---------------------------------------------------------------- flying cars: one way above each road
// Like the real avenues, every road in the air has one direction, so nobody ever comes towards anybody else.
// The height climbs with the distance in just that way that, seen from the window, each lane is a line above the signs:
// over the roofs of the two houses at the ends of the roads, and far over Contact and Résumé at the corners. Close to
// the window both lanes swing wide to the sides. So no flying car ever covers a sign that can be clicked (tests/street.test.js
// measures it).
const high = (rise, y) => 15 + rise * y, RIGHT = 0.25, LEFT = 0.25;
export const AIRWAYS = [
  // From above the window along the houses, above the letters on the arena, out along Seventh Avenue, over the park and up between the far towers.
  [[29, 4, 36], [32.5, 22, 31], [33.5, 42, 26], [28.6, 72, high(RIGHT, 72)], ...[104, 146, 210, 250].map((y) => [...seventh(18, y), high(RIGHT, y)]), [...seventh(18, 310), 92], [...seventh(18, 400), 128], [...seventh(16, 540), 172]],
  // In from the side street, down Broadway, past the club and up over the window.
  [[-8, T_EAST, high(LEFT, T_EAST)], ...[T_EAST, 150, 96, 66].map((y) => [...broadway(-3.4, y), high(LEFT, y)]), [-16.6, 42, 27], [-14.4, 20, 31], [-14.5, 4, 36]],
].map((points) => path(points.map((p) => Object.assign(p, { round: 16 })), 16));

// The flying machines are longer than cars and never closer than their own length. The big cargo ones keep to Broadway:
// over Seventh Avenue, past the letters on the arena, there is only room for the smaller ones.
const FLYERS = [["av-cab", "av-cab", "av-cab", "av-corp", "av-corp", "av-police"], ["av-cab", "av-cab", "av-corp", "av-police", "av-cargo"]];
export function flights({ random = Math.random, count = 13, kinds = FLYERS } = {}) {
  const share = AIRWAYS.map((w) => w.length), sum = share.reduce((a, b) => a + b, 0), all = [];
  AIRWAYS.forEach((way, n) => {
    const here = Math.max(2, Math.round((count * way.length) / sum));
    for (let i = 0; i < here; i++) all.push({ way, lane: n, s: ((i + random() * 0.5) / here) * way.length, v: 15, wish: 14 + random() * 4, kind: kinds[n][Math.floor(random() * kinds[n].length)], beat: random() * 6, x: 0, y: 0, z: 0, a: 0, lean: 0, nose: 0, size: 1 });
  });
  function step(dt, t) {
    for (const f of all) {
      let gap = 1e3;
      for (const o of all) if (o !== f && o.lane === f.lane) gap = Math.min(gap, (((o.s - f.s) % f.way.length) + f.way.length) % f.way.length);
      f.v += (Math.min(f.wish, Math.max(4, (gap - 24) * 0.8)) - f.v) * Math.min(1, dt * 1.2);
      f.s += f.v * dt;
      if (f.s >= f.way.length) f.s -= f.way.length;
      const before = where(f.way, Math.max(0, f.s - 4), {}), after = where(f.way, Math.min(f.way.length, f.s + 4), {});
      where(f.way, f.s, f);
      f.z += Math.sin(t * 0.9 + f.beat) * 0.22;
      f.size = f.lane === 0 ? Math.min(1, (f.way.length - f.s) / 90) : 1; // out in the haze it gets lost
      f.lean += (Math.max(-0.5, Math.min(0.5, (after.a - before.a) * 1.1)) - f.lean) * Math.min(1, dt * 3);
      f.nose += (Math.atan2(after.z - before.z, 8) - f.nose) * Math.min(1, dt * 3);
    }
  }
  step(0.01, 0);
  return { all, step };
}
