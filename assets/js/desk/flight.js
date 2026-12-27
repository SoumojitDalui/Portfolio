// The camera of the city. It keeps still while you point at things; click, and the view leaves the
// window, flies down the road and stops in front of the building that belongs to it. On the way it leans into the curve
// like a motorbike, and it is level again when it arrives. It always looks up the avenues, so walls stay upright, as in a
// photograph by an architect. Only the name on the tower is different: there it climbs past the roof and tips its head back.
//
// A pose is [x, y, z, across, up, half, tilt]: where the camera hangs in the air (metres), the middle of what it sees and
// half the width of that (as slopes: metres to the side for every metre ahead), and how far the head is tipped back (radians).
import { HEIGHT } from "./night.js?v=city-1";

// eye: where it stops. mid: the middle of its view on a wide page. high: half the height it sees there. thing: the part of
// the view that has to fit on a narrow phone [across, up, half its width, half its height]. shot: the middle of the
// ray-traced picture taken from exactly here (assets/city/live/stop-*.webp), SPAN to each side.
export const STOPS = {
  about: { art: "ribbonA", eye: [0, 34, 47], mid: [0, 0], high: 0.52, most: 1.0, thing: [0, 0.06, 0.4, 0.6], tilt: 0.86, shot: [0, 0.78] },
  // Skills and projects: the whole house from the street to its sign on the roof, seen straight from the front. On a phone its floors.
  skills: { art: "skills", eye: [-36.7, 147.5, 27], shot: [-0.267, 0.035], mid: [-0.267, 0.05], high: 0.462, most: 0.84, thing: [-0.267, -0.02, 0.15, 0.3] },
  projects: { art: "projects", eye: [51.4, 62.5, 58.5], shot: [0.1, 0.03], mid: [0.1, 0.045], high: 0.462, most: 0.84, thing: [0.1, 0.02, 0.2, 0.29] },
  // The résumé: right in front of the wall, at the height of your eyes.
  resume: { art: "resume", eye: [44.7, 117.9, 2.7], mid: [0.4, 0.02], high: 0.46, most: 0.8, thing: [0.406, 0.015, 0.3, 0.39] },
  // Contact: at the kerb in front of the street machine, with its four buttons below and the hologram above.
  hello: { art: "hello", eye: [-30.2, 75.6, 2.35], mid: [0, -0.03], high: 0.5, most: 0.8, thing: [0, 0.02, 0.33, 0.41] },
};
export const SPAN = { x: 0.88, y: 0.55 };
export const shotOf = ({ shot, mid }) => shot ?? mid;

export function pose(name, aspect) {
  const { eye, mid, high, most, thing, tilt = 0 } = STOPS[name];
  if (aspect > 1.9 && !tilt) {
    // A phone held sideways, or a very wide screen: what matters fits from top to bottom, clear of the buttons below it.
    const low = Math.min(thing[3] * 1.13, 1.06 / aspect);
    return [...eye, mid[0], thing[1] - low * 0.07, low * aspect, tilt];
  }
  if (aspect > 1.05) return [...eye, ...mid, Math.min(high * aspect, most), tilt];
  // A tall phone: the building in the upper part, the strip of places below it.
  const tall = tilt ? Math.max(0.7, thing[2] / aspect) : Math.max(thing[3] * 1.5, (thing[2] * 1.05) / aspect);
  return [...eye, thing[0], thing[1] - tall * (tilt ? 0.12 : 0.27), tall * aspect, tilt];
}

// The two ways between the houses, and the open square in front of the tower.
const GATE = { "-1": [-17, 60, 25], 1: [23, 60, 21] }, SQUARE = [2, 34, 20], TOWER = 71;
const side = (p) => (p[1] > 55 ? Math.sign(p[0]) : 0);
// To the poster you turn in from the road, low, behind the street lamp, and from the houses under the cables of small lamps. And past the two upright signs at the
// corners you fly over the road, or you would go through them.
const POSTER = STOPS.resume.eye, HELLO = STOPS.hello.eye, PROJECTS = STOPS.projects.eye, ROUND = [30, 84, 38], KERB = [-11.8, 46, 11], TURN = [33, 113, 9.5], ROAD = { "-1": [-21.6, 88, 13.5], 1: [27, 124, 10] };
const is = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 0.01;
const past = (line) => line.flatMap((p, i) => {
  const q = line[i + 1]; if (!q) return [p];
  const other = is(p, POSTER) ? q : is(q, POSTER) ? p : null;
  if (other && is(other, PROJECTS)) return is(p, PROJECTS) ? [p, ROUND, TURN] : [p, TURN, ROUND]; // round the Garden, over the road
  if (other) return [p, other[1] > 130 ? ROAD[1] : TURN];
  if ((is(p, HELLO) && q[1] < 30) || (is(q, HELLO) && p[1] < 30)) return [p, KERB]; // clear of the club's glass hall
  return (is(p, HELLO) && q[1] > 100) || (is(q, HELLO) && p[1] > 100) ? [p, ROAD["-1"]] : [p];
});
// The places a flight passes, so that it never goes through a house.
export const route = (from, to) => past(corners(from, to));
function corners(from, to) {
  const a = side(from), b = side(to);
  if (a && b && a !== b) return [from, GATE[a], SQUARE, GATE[b], to];
  if (a === b) return [from, to];
  const far = a ? from : to, near = a ? to : from, x = near[0] + ((far[0] - near[0]) * (TOWER - near[1])) / (far[1] - near[1]);
  return Math.abs(x) < 13 ? [from, GATE[a || b], to] : [from, to];
}
// The head tips back late, once the roof is near, and comes down first on the way back.
const tip = (a, b, s) => a + (b - a) * (b > a ? soft((s - 0.35) / 0.65) : soft(s / 0.6));
// A smooth line through those places. s: 0 to 1, by length.
export function course(from, to) {
  const at = route(from.slice(0, 3), to.slice(0, 3)), n = at.length - 1, many = n > 1 ? 64 : 1, line = [];
  for (let i = 0; i < n; i++) {
    const [p, q] = [at[i], at[i + 1]], before = at[i - 1] ?? p.map((v, k) => 2 * v - q[k]), after = at[i + 2] ?? q.map((v, k) => 2 * v - p[k]);
    for (let j = 0; j < many; j++) { const t = j / many; line.push(p.map((v, k) => 0.5 * (2 * v + (q[k] - before[k]) * t + (2 * before[k] - 5 * v + 4 * q[k] - after[k]) * t * t + (3 * v - before[k] - 3 * q[k] + after[k]) * t * t * t))); }
  }
  line.push(at[n]);
  const run = [0];
  for (let i = 1; i < line.length; i++) run.push(run[i - 1] + Math.hypot(...line[i].map((v, k) => v - line[i - 1][k])));
  const long = run.at(-1);
  return {
    long,
    at(s) {
      const want = s * long;
      let i = 1;
      while (i < line.length - 1 && run[i] < want) i++;
      const part = Math.min(1, Math.max(0, (want - run[i - 1]) / (run[i] - run[i - 1] || 1)));
      const bow = 1 + 0.16 * Math.sin(Math.PI * s) * Math.min(1, long / 60); // a little wider on the way: that is what speed looks like
      return [...line[i].map((v, k) => line[i - 1][k] + (v - line[i - 1][k]) * part), from[3] + (to[3] - from[3]) * s, from[4] + (to[4] - from[4]) * s, (from[5] + (to[5] - from[5]) * s) * bow, tip(from[6] ?? 0, to[6] ?? 0, s)];
    },
  };
}

const ease = (u) => 1 - (1 - u) ** 4 * (1 + 4 * u); // away at once, in softly
const apart = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
const LEAN = 0.15; // the most it leans over, in radians (about 9 degrees)
const soft = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };

export function pilot() {
  let goal = null, trip = null, now = null, speed = [0, 0, 0], shape = 0, roll = 0, tip = 0;
  return {
    get goal() { return goal; },
    // Away from the window, or on the way.
    get away() { return !!goal || !!trip; },
    // On the way somewhere: 0 to 1, and 1 when it hangs still.
    get part() { return trip ? trip.u : 1; },
    // How far the camera leans over right now, in radians: to the right when it flies to the right.
    get roll() { return roll; },
    go(name) {
      name = name && STOPS[name] ? name : null;
      if (name === goal) return false;
      goal = name;
      trip = { fresh: true, u: 0 };
      return true;
    },
    // home: the pose at the window right now. still: someone who wants no motion gets a cut instead of a flight.
    step(dt, home, aspect, still) {
      const to = goal ? pose(goal, aspect) : home, was = now ?? home;
      if (Math.abs(aspect - shape) > 0.01) { shape = aspect; if (trip && !trip.fresh) trip.fresh = true; }
      if (trip?.fresh) trip = { u: 0, way: course(was, to), home, push: speed.map((v, k) => Math.max(-1, Math.min(1, v / (k ? 35 : 8))) * (k ? 35 : 8)) };
      if (trip && still) trip = null;
      if (trip) {
        const long = Math.min(1.25, 0.55 + trip.way.long * 0.0032);
        trip.u = Math.min(1, trip.u + dt / long);
        const s = ease(trip.u), next = trip.way.at(s), lost = trip.u * (1 - trip.u) ** 3 * long;
        for (let k = 0; k < 3; k++) next[k] += trip.push[k] * lost;
        if (!goal) for (let k = 0; k < 6; k++) next[k] += (home[k] - trip.home[k]) * s; // the visitor may walk meanwhile
        now = next;
        if (trip.u >= 1) trip = null;
      }
      if (!trip) now = to;
      // A soft spring pulls it over while it flies sideways, and lets it rock once when it stops.
      for (let left = still ? 0 : dt; left > 1e-6; left -= 0.012) { const d = Math.min(left, 0.012), want = trip ? LEAN * Math.tanh(speed[0] / 45) : 0; tip += ((want - roll) * 260 - tip * 17) * d; roll += tip * d; }
      if (still || (!trip && Math.abs(roll) < 2e-4 && Math.abs(tip) < 4e-3)) roll = tip = 0;
      speed = dt > 0 ? [0, 1, 2].map((k) => (now[k] - was[k]) / dt) : [0, 0, 0];
      return now;
    },
    // How much each stop's own picture may show: all of it there, nothing at the window.
    near(name) { return now ? soft(1.15 - apart(now, STOPS[name].eye) / (0.55 * apart(STOPS[name].eye, [0, 0, HEIGHT]))) : 0; },
  };
}
