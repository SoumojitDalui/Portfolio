import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { gunzipSync } from "node:zlib";
import { STOPS, SPAN, course, pilot, pose, shotOf } from "../assets/js/desk/flight.js";
import { FRONTS, POSTER, SCREEN } from "../assets/js/desk/fronts.js";
import { EVENTS, dates, headline } from "../assets/js/desk/garden.js";
import { ORDER, neighbour, stepper } from "../assets/js/desk/menu.js";
import { ARTISTS, onToday } from "../assets/js/desk/playlist.js";
import { BRIGHT, direction } from "../assets/js/desk/stars.js";
import { flights } from "../assets/js/desk/streets.js";
import { resumeTreeData } from "../assets/js/data.js";
import { skills as fields } from "../assets/js/universeData.js";

const live = new URL("../assets/city/live/", import.meta.url), read = (name) => JSON.parse(readFileSync(new URL(name, live)));
const city = read("square.json"), craft = Object.fromEntries(read("street.json").craft.map((c) => [c.name, c]));
const readBin = () => { const b = gunzipSync(readFileSync(new URL("square.bin.gz", live))); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const HOME = [0, 0, 15, 0, 0.2, 1, 0];

test("every entry of the menu has a building, a picture and a way there", () => {
  assert.deepEqual(ORDER, ["", ...Object.keys(STOPS)]);
  for (const [name, stop] of Object.entries(STOPS)) {
    const sign = city.holos.find((h) => h.art === stop.art);
    assert.ok(sign, `${name}: no such sign`);
    for (const size of ["", "-small"]) assert.ok(existsSync(new URL(`stop-${name}${size}.webp`, live)), `stop-${name}${size}.webp is missing`);
    // You look at the building itself, at the poster, at the machine and its hologram: all of it lies in the view, on a wide screen, on a
    // phone held sideways and on one held upright.
    const [box, wall] = { skills: [FRONTS.skills.box, FRONTS.skills.y], projects: [FRONTS.projects.box, FRONTS.projects.y], resume: [POSTER.box, POSTER.y], hello: [[...SCREEN.box.slice(0, 3), SCREEN.figure[1]], SCREEN.lamp[1]] }[name] ?? [];
    if (box) for (const aspect of [16 / 10, 16 / 9, 844 / 390, 390 / 844]) {
      const [x, y, z, across, up, half] = pose(name, aspect), deep = wall - y;
      assert.ok(deep > 2.5, `${name}: the camera is too close`);
      for (const side of box.slice(0, 2)) assert.ok(Math.abs((side - x) / deep - across) < half, `${name} is cut off sideways at ${aspect.toFixed(2)}`);
      for (const edge of box.slice(2)) assert.ok(Math.abs((edge - z) / deep - up) < half / aspect, `${name} is cut off above or below at ${aspect.toFixed(2)}`);
    }
  }
});

test("two places left of the tower, two right of it, and the name between them", () => {
  const where = (art) => { const h = city.holos.find((q) => q.art === art); return h.mid[0] / h.mid[1]; };
  const tower = where(STOPS.about.art), left = ["hello", "skills"].map(where), right = ["projects", "resume"].map(where);
  assert.ok(Math.abs(tower) < 0.02);
  assert.ok(left.every((x) => x < -0.1) && right.every((x) => x > 0.1));
});

test("a flight starts here, ends there and never jumps", () => {
  for (const from of ["home", ...Object.keys(STOPS)]) for (const to of Object.keys(STOPS)) if (from !== to) {
    const a = from === "home" ? HOME : pose(from, 1.6), b = pose(to, 1.6), way = course(a, b);
    let last = way.at(0);
    assert.ok(Math.hypot(last[0] - a[0], last[1] - a[1], last[2] - a[2]) < 0.01, `${from} to ${to} starts elsewhere`);
    for (let i = 1; i <= 400; i++) {
      const now = way.at(i / 400), step = Math.hypot(now[0] - last[0], now[1] - last[1], now[2] - last[2]);
      assert.ok(step < way.long / 60, `${from} to ${to} jumps ${step.toFixed(1)} m`);
      last = now;
    }
    assert.ok(Math.hypot(last[0] - b[0], last[1] - b[1], last[2] - b[2]) < 0.01, `${from} to ${to} ends elsewhere`);
  }
});

test("a flight is short, leans into the curve and is level again when it arrives", () => {
  for (const from of [null, ...Object.keys(STOPS)]) for (const to of [null, ...Object.keys(STOPS)]) if (from !== to) {
    const camera = pilot(), tick = () => camera.step(1 / 60, HOME, 1.6, false);
    camera.go(from);
    for (let i = 0; i < 300; i++) tick();
    const start = tick()[0], end = (to ? pose(to, 1.6) : HOME)[0];
    let time = 0, most = 0;
    camera.go(to);
    do { tick(); time++; if (Math.abs(camera.roll) > Math.abs(most)) most = camera.roll; } while (camera.part < 1 && time < 600);
    assert.ok(time / 60 < 1.3, `${from} to ${to} takes ${(time / 60).toFixed(2)} s`);
    assert.ok(Math.abs(most) < 0.2, `${from} to ${to} leans ${most.toFixed(3)}`);
    if (Math.abs(end - start) > 25) assert.ok(Math.abs(most) > 0.03, `${from} to ${to} hardly leans`);
    if (Math.abs(end - start) > 25) assert.equal(Math.sign(most), Math.sign(end - start), `${from} to ${to} leans out of the curve`);
    for (let i = 0; i < 60; i++) tick();
    assert.equal(camera.roll, 0, `${from} to ${to} stays crooked`);
    assert.equal(tick()[6], to ? STOPS[to].tilt ?? 0 : 0, `${from} to ${to}: the head stays tipped`);
  }
  const calm = pilot();
  calm.go("projects");
  for (let i = 0; i < 20; i++) { calm.step(1 / 60, HOME, 1.6, true); assert.equal(calm.roll, 0, "no motion wanted, but it leans"); }
});

test("changing your mind on the way never makes the camera jump", () => {
  const camera = pilot(), names = [...Object.keys(STOPS), null];
  let last = camera.step(1 / 60, HOME, 1.6, false), n = 7;
  for (let i = 0; i < 60 * 40; i++) {
    if (i % 23 === 0) { n = (n * 48271) % 2147483647; camera.go(names[n % names.length]); }
    const now = camera.step(1 / 60, HOME, 1.6, false);
    assert.ok(now.every(Number.isFinite));
    assert.ok(Math.hypot(now[0] - last[0], now[1] - last[1], now[2] - last[2]) < 8, `a jump of ${Math.hypot(now[0] - last[0], now[1] - last[1], now[2] - last[2]).toFixed(1)} m at ${i}`);
    last = [...now];
  }
  camera.go(null);
  for (let i = 0; i < 600; i++) last = camera.step(1 / 60, HOME, 1.6, false);
  assert.equal(camera.away, false);
});

test("the street machine has four buttons that can be hit, on a phone as well", () => {
  assert.deepEqual(SCREEN.list.map((c) => c.id), ["mail", "code", "link", "home"]);
  assert.match(SCREEN.list[2].url, /^https:\/\/www\.linkedin\.com\/in\/[\w-]+\/$/);
  for (const n of [1, 2]) assert.ok(SCREEN.list[n].line && SCREEN.list[n].url.includes("/" + SCREEN.list[n].line), `the hologram of ${SCREEN.list[n].title} shows the username`);
  assert.ok(!SCREEN.list.some((c) => /resume/.test(c.url ?? "")), "the résumé has a place of its own");
  for (const c of SCREEN.list) for (const aspect of [1.6, 390 / 844, 844 / 390]) {
    const [x0, x1, z0, z1] = c.at, wide = aspect === 1.6 ? 1440 : aspect < 1 ? 390 : 844, perMetre = wide / 2 / pose("hello", aspect)[5] / (SCREEN.y - STOPS.hello.eye[1]);
    assert.ok((x1 - x0) * perMetre > 120 && (z1 - z0) * perMetre > 44, `${c.title} is too small for a finger: ${((x1 - x0) * perMetre).toFixed(0)} x ${((z1 - z0) * perMetre).toFixed(0)}`);
    for (const o of SCREEN.list) if (o !== c) assert.ok(x1 <= o.at[0] || o.at[1] <= x0 || z1 <= o.at[2] || o.at[3] <= z0, "two buttons overlap");
  }
});

// What a camera sees of a flat box: its edges as slopes, inside the view with some air around it.
const inView = (box, y, [ex, ey, ez, across, up, half], aspect) => {
  const d = y - ey, [a, b, c, e] = box;
  return Math.min(((a - ex) / d - (across - half)) / half, (across + half - (b - ex) / d) / half, ((c - ez) / d - (up - half / aspect)) / (half / aspect), (up + half / aspect - (e - ez) / d) / (half / aspect));
};
test("everything written on the buildings is in the picture, on a wide screen and on a phone", () => {
  const all = [...Object.entries(FRONTS).map(([name, f]) => [name, f.box, f.y]), ["resume", POSTER.box, POSTER.y], ...SCREEN.list.map((c) => ["hello", c.at, SCREEN.y]), ["hello", [SCREEN.lamp[0] - 1, SCREEN.lamp[0] + 1, SCREEN.words[0], SCREEN.figure[1]], SCREEN.lamp[1]]];
  for (const [name, at, y] of all) for (const aspect of [16 / 9, 1.6, 4 / 3, 390 / 844, 360 / 640, 844 / 390, 21 / 9]) {
    const air = inView(at, y, pose(name, aspect), aspect);
    assert.ok(air > 0, `${name} sticks out of the picture at ${aspect.toFixed(2)} (${air.toFixed(3)})`);
  }
  // A wide screen never sees past the edge of the ray-traced picture taken there.
  for (const name of Object.keys(STOPS)) for (const aspect of [16 / 9, 1.6]) {
    const [, , , across, up, half, tilt] = pose(name, aspect), [x, z] = shotOf(STOPS[name]);
    if (tilt) continue;
    assert.ok(Math.abs(across - x) + half < SPAN.x + 0.02 && Math.abs(up - z) + half / aspect < SPAN.y + 0.02, `${name}: the picture ends in sight at ${aspect.toFixed(2)}`);
  }
});

test("every skill and every project of the site has its own room", () => {
  const rooms = (name) => FRONTS[name].floors.flatMap((f) => f.rooms.map((r) => [f.title, r.title].join(": "))).sort();
  assert.deepEqual(rooms("skills"), resumeTreeData.skillClusters.filter((c) => FRONTS.skills.floors.some((f) => f.id === c.id)).flatMap((c) => c.skills.map((s) => `${c.label}: ${s}`)).sort());
  assert.deepEqual(rooms("projects").filter((r) => !r.endsWith("All my code")), fields.flatMap((f) => f.projects.map((p) => `${f.name}: ${p.title}`)).sort());
  for (const f of FRONTS.projects.floors) for (const r of f.rooms) assert.match(r.url, /^https:\/\//, r.title);
  for (const { floors, box } of Object.values(FRONTS)) {
    const at = floors.flatMap((f) => f.rooms.map((r) => r.at));
    at.forEach(([a, b, c, d], i) => {
      assert.ok(a >= box[0] - 0.01 && b <= box[1] + 0.01 && c >= box[2] - 0.01 && d <= box[3] + 0.01 && b - a > 1 && d - c > 1);
      for (const [p, q, r, s] of at.slice(i + 1)) assert.ok(b <= p + 0.01 || q <= a + 0.01 || d <= r + 0.01 || s <= c + 0.01, "two rooms overlap");
    });
  }
});

test("the stars stand where they belong over New York", () => {
  const [hours, dec] = BRIGHT.find((s) => s[1] > 89), up = (d) => (Math.asin(d[2]) * 180) / Math.PI;
  for (let h = 0; h < 24; h += 5) {
    const d = direction(hours, dec, new Date(Date.UTC(2026, 11, 27, h)));
    assert.ok(Math.abs(up(d) - 40.76) < 0.9, "the North Star stands as high as the latitude");
    assert.ok(Math.abs((Math.atan2(d[0], d[1]) * 180) / Math.PI + 29) < 1.5, "and in the north, left of the avenue");
  }
  // Star time in Greenwich was 18h 41m 51s at noon on 2000-01-01. Whatever is due overhead then stands in the zenith.
  assert.ok(up(direction(18.6974 - 73.9855 / 15, 40.758, new Date(Date.UTC(2000, 0, 1, 12)))) > 89.7);
  const orion = direction(5.6, -1.2, new Date("2026-12-27T00:00:00-05:00"));
  assert.ok(orion[2] > 0.6 && orion[1] < 0, "around midnight at the end of December Orion stands high in the south");
});

test("the arrow keys go from room to room", () => {
  const rooms = FRONTS.skills.floors.flatMap((f) => f.rooms), go = (from, dx, dz) => neighbour(rooms, rooms.find((r) => r.title === from), dx, dz).title;
  assert.equal(neighbour(rooms, null, 1, 0).title, rooms[0].title);
  assert.equal(go("Python", 1, 0), "TypeScript");
  assert.equal(go("Python", 0, -1), "C++");
  assert.equal(go("C++", 0, -1), "React");
  assert.equal(go("Python", -1, 0), "Python", "at the edge it stays");
  // From the first room every other one can be reached.
  const seen = new Set([rooms[0]]), open = [rooms[0]];
  while (open.length) { const r = open.pop(); for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = neighbour(rooms, r, x, z); if (!seen.has(n)) { seen.add(n); open.push(n); } } }
  assert.equal(seen.size, rooms.length);
});

test("flying cars keep apart and never cover a sign that can be clicked", () => {
  // The five signs, as slopes seen from the window. Each lane is filled with its biggest machine, to be sure.
  const open = Object.values(STOPS).map((s) => s.art), signs = city.holos.filter((h) => open.includes(h.art));
  const bin = readBin(), boxes = signs.map((h) => ({ art: h.art, ...box(bin, h.v) }));
  let n = 11;
  const random = () => (n = (n * 48271) % 2147483647) / 2147483647;
  for (const kinds of [[["av-corp"], ["av-cargo"]], [["av-police"], ["av-corp"]]]) {
    const air = flights({ random, count: 15, kinds });
    for (let i = 0; i < 60 * 90; i++) {
      air.step(1 / 60, i / 60);
      if (i % 12) continue;
      for (const f of air.all) {
        const m = craft[f.kind];
        for (const o of air.all) if (o !== f) assert.ok(Math.hypot(f.x - o.x, f.y - o.y, f.z - o.z) > m.long + 6, `two of them come within ${Math.hypot(f.x - o.x, f.y - o.y, f.z - o.z).toFixed(1)} m`);
        const c = Math.cos(f.a), q = Math.sin(f.a), corners = [-0.5, 0.5].flatMap((u) => [-0.5, 0.5].flatMap((v) => [0, 1].map((w) => [f.x + c * u * m.wide - q * v * m.long, f.y + q * u * m.wide + c * v * m.long, f.z + w * m.high * f.size])));
        for (const eye of [-7.5, 0, 7.5]) {
          const seen = corners.filter((p) => p[1] > 1).map((p) => [(p[0] - eye) / p[1], (p[2] - 15) / p[1]]);
          if (seen.length < 8) continue;
          const [l, r] = span(seen, 0), [b, t] = span(seen, 1);
          for (const s of boxes) {
            if (f.y > s.y[0]) continue;
            const apart = Math.max(l - (s.x[1] - eye) / s.y[0], (s.x[0] - eye) / s.y[0] - r, b - (s.z[1] - 15) / s.y[0], (s.z[0] - 15) / s.y[0] - t);
            assert.ok(apart > -0.01, `a ${f.kind} covers ${s.art} from ${eye}, ${Math.round(f.y)} m away (${apart.toFixed(3)})`);
          }
        }
      }
    }
  }
});
const span = (points, k) => [Math.min(...points.map((p) => p[k])), Math.max(...points.map((p) => p[k]))];
function box(bin, [at, count]) {
  const v = new Float32Array(bin, at, count), axis = (k) => { const all = []; for (let i = k; i < v.length; i += 5) all.push(v[i]); return [Math.min(...all), Math.max(...all)]; };
  return { x: axis(0), y: axis(1), z: axis(2) };
}

test("the Garden shows one night only: the biggest one ahead", () => {
  const at = (text) => new Date(text + "-05:00"), night = (text, events) => headline(at(text), events).name;
  const list = [{ name: "SMALL", from: "2027-01-05", hype: 3 }, { name: "BIG", from: "2027-01-20", to: "2027-01-21", hype: 9 }, { name: "LATER", from: "2027-06-01", hype: 10 }];
  assert.equal(night("2027-01-04T12:00", list), "BIG", "the biggest night within reach wins, not the nearest");
  assert.equal(night("2027-01-21T23:30", list), "BIG", "it stays up to the end of its last night");
  assert.equal(night("2027-01-22T01:00", list), "BIG");
  assert.equal(night("2027-01-22T04:00", list), "LATER", "then the next one comes, even far ahead");
  assert.equal(night("2028-01-01T12:00", list), "SEE YOU/AT THE GARDEN");
  // It never flips back and forth: every name of the real list shows up at most once in a year.
  const seen = [];
  for (let d = 0; d < 365; d++) { const name = headline(new Date(at("2026-12-26T12:00").getTime() + d * 864e5)).name; if (seen.at(-1) !== name) seen.push(name); }
  assert.equal(new Set(seen).size, seen.length, seen.join(" > "));
  for (const e of EVENTS) assert.ok(/^\d{4}-\d\d-\d\d$/.test(e.from) && e.hype > 0 && dates(e), e.name);
  assert.equal(dates(EVENTS[0]), "DEC 30 – JAN 2");
  assert.equal(dates({ from: "2027-01-30" }), "SAT JAN 30");
});

test("the club plays one artist of the list a day, and all of them in turn", () => {
  const day = (n) => new Date(2027, 0, 1 + n, 12), week = ARTISTS.map((_, n) => onToday(day(n)));
  assert.deepEqual(new Set(week), new Set(ARTISTS));
  assert.equal(onToday(new Date(2027, 0, 1, 0, 5)), onToday(new Date(2027, 0, 1, 23, 55)));
  assert.equal(onToday(day(0), []), null);
});

test("one notch of a wheel is one step, a long swipe is not ten", () => {
  const notch = stepper();
  assert.equal(notch(100, 0), 1);
  assert.equal(notch(-100, 1000), -1);
  const swipe = stepper();
  let steps = 0;
  for (let t = 0; t < 700; t += 16) steps += Math.abs(swipe(14, t));
  assert.ok(steps >= 1 && steps <= 2, `${steps} steps`);
});
