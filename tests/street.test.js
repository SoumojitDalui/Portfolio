import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import test from "node:test";
import { lineup } from "../assets/js/desk/artist.js";
import { BODIES, DANCERS, STARS, dress } from "../assets/js/desk/cast.js";
import { dancers, shows, stage } from "../assets/js/desk/club.js";
import { BONES, CLIPS, frame, library, walkOf } from "../assets/js/desk/poses.js";
import { pose } from "../assets/js/desk/flight.js";
import { SCREEN } from "../assets/js/desk/fronts.js";
import { crowd, traffic } from "../assets/js/desk/streets.js";

const live = new URL("../assets/city/live/", import.meta.url);
const street = JSON.parse(readFileSync(new URL("street.json", live)));
const buffer = gunzipSync(readFileSync(new URL("street.bin.gz", live))), bin = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.length);
const PLAY = ["dance1", "dance2", "dance3", "dance4", "dj", "sing", "guitar", "bass", "drums", "keys"];

for (const seed of [5, 23]) {
  test(`nobody is touched by a car and no cars overlap (street ${seed})`, () => {
    let n = seed;
    const random = () => (n = (n * 48271) % 2147483647) / 2147483647;
    const cars = traffic({ random, count: 80 }), town = crowd({ random, cars, count: 900 }), dt = 1 / 30, crossed = new Set();
    let touches = 0, bumps = 0;
    for (let i = 0; i < 75 * 30; i++) {
      cars.step(dt, i * dt);
      town.step(dt, i * dt);
      if (i % 6) continue;
      for (const id in town.onZebra) if (town.onZebra[id]) crossed.add(id);
      for (const c of cars.all) {
        const f = [Math.sin(c.a), -Math.cos(c.a)];
        const inside = (x, y, room, side) => Math.abs((x - c.x) * f[0] + (y - c.y) * f[1]) < c.half + room && Math.abs((x - c.x) * f[1] - (y - c.y) * f[0]) < c.wide + side;
        for (const p of town.people) if (inside(p.x, p.y, 0.15, 0.15)) touches++;
        for (const o of cars.all) if (o.id > c.id && [-1, 0, 1].some((k) => inside(o.x + Math.sin(o.a) * (o.half - 0.5) * k, o.y - Math.cos(o.a) * (o.half - 0.5) * k, 0, 0.3))) bumps++;
      }
    }
    assert.equal(touches, 0, "a car touched somebody");
    assert.equal(bumps, 0, "two cars overlapped");
    assert.ok(crossed.size >= 4, `only ${crossed.size} zebra crossings were used`);
  });
}

test("nobody walks between you and the street machine, and nobody walks through it", () => {
  let n = 11, near = 0;
  const random = () => (n = (n * 48271) % 2147483647) / 2147483647, cars = traffic({ random, count: 80 }), town = crowd({ random, cars, count: 900 }), [ex, ey] = pose("hello", 1.6), [x0, x1] = SCREEN.box;
  for (let i = 0; i < 90 * 20; i++) {
    cars.step(1 / 20, i / 20); town.step(1 / 20, i / 20);
    for (const p of [...town.people, ...cars.all]) {
      const k = (p.y - ey) / (SCREEN.y - ey), wide = p.wide ?? 0.3; // how far from the eye to the glass
      if (k > 0 && k < 1) assert.ok(p.x + wide < ex + (x0 - ex) * k || p.x - wide > ex + (x1 - ex) * k, `somebody stands in front of the screen at ${p.x.toFixed(1)}, ${p.y.toFixed(1)}`);
      assert.ok(!(p.x > x0 - 0.2 && p.x < x1 + 0.2 && p.y > SCREEN.y - 0.1 && p.y < SCREEN.y + 1), `somebody walks through the machine at ${p.x.toFixed(1)}, ${p.y.toFixed(1)}`);
      if (Math.hypot(p.x + 30.2, p.y - 80) < 6) near++;
    }
  }
  assert.ok(near > 200, "the corner is empty");
});

test("clothes and limbs stay together while people walk, dance and play", () => {
  const bones = new Float32Array(BONES * 12);
  for (const model of street.people) {
    const lod = model.lod[1] ?? model.lod[0], p = new Int16Array(bin, ...lod.p), b = new Uint8Array(bin, ...lod.b), index = new Uint16Array(bin, ...lod.i), at = new Float32Array(lod.count * 3);
    let torn = 0;
    for (const clip of ["walk", "stand", ...(DANCERS.includes(model.name) ? PLAY : [])]) for (const f of [0, 0.25, 0.5, 0.75]) {
      frame(model, clip, f, bones);
      assert.ok(bones.every(Number.isFinite), `${model.name} ${clip}`);
      at.fill(0);
      for (let i = 0; i < lod.count; i++) for (const [bone, share] of [[b[i * 4], b[i * 4 + 2] / 255], [b[i * 4 + 1], 1 - b[i * 4 + 2] / 255]]) for (let k = 0; k < 3; k++) {
        const o = bone * 12 + k * 4;
        at[i * 3 + k] += share * (bones[o + 3] + [0, 1, 2].reduce((sum, m) => sum + (bones[o + m] * p[i * 3 + m]) / 32767 * 1.5, 0));
      }
      for (let t = 0; t < index.length; t++) {
        const u = index[t] * 3, v = index[t % 3 === 2 ? t - 2 : t + 1] * 3;
        const now = Math.hypot(at[u] - at[v], at[u + 1] - at[v + 1], at[u + 2] - at[v + 2]), rest = (Math.hypot(p[u] - p[v], p[u + 1] - p[v + 1], p[u + 2] - p[v + 2]) / 32767) * 1.5;
        if (now > 0.36 && now > rest * 2.2) torn++;
      }
    }
    assert.equal(torn, 0, `${model.name} is pulled apart`);
  }
});

test("the stage fits the artist", () => {
  assert.deepEqual(lineup({ human: true, jobs: "disc jockey|record producer", genres: "dubstep" }), { kind: "dj", count: 1 });
  assert.deepEqual(lineup({ human: true, jobs: "singer", genres: "pop music|house music" }), { kind: "solo", count: 1 });
  assert.deepEqual(lineup({ human: false, members: 2, genres: "house music" }), { kind: "djs", count: 2 });
  assert.deepEqual(lineup({ human: false, members: 2, kinds: "musical duo", genres: "folk rock" }), { kind: "duo", count: 2 });
  assert.deepEqual(lineup({ human: false, members: 7, kinds: "boy band" }), { kind: "singers", count: 7 });
  assert.deepEqual(lineup({ human: false, members: 5, kinds: "musical group", genres: "rock music" }), { kind: "band", count: 5 });
  assert.equal(lineup({ human: false, members: 30, kinds: "orchestra" }).count, 7);
  for (const [kind, count] of [["dj", 1], ["djs", 2], ["solo", 1], ["duo", 2], ["singers", 4], ["singers", 7], ["band", 3], ["band", 4], ["band", 5], ["band", 6], ["band", 7]]) {
    const { people } = stage({ kind, count });
    assert.equal(people.length, count, `${kind} of ${count}`);
    for (const p of people) {
      assert.ok(CLIPS[p.does], p.does);
      assert.ok(DANCERS.includes(p.wears.body), `${p.wears.body} has no stage moves`);
    }
  }
});

test("the cast list only names people and moves that exist", () => {
  const known = street.people.map((p) => p.name);
  for (const body of [...Object.keys(BODIES), ...DANCERS]) assert.ok(known.includes(body), `${body} is not in street.json`);
  for (const star of STARS) {
    assert.ok(!star.does || CLIPS[star.does], `${star.name}: nobody knows how to "${star.does}"`);
    if (star.body.startsWith("own:")) for (const end of ["json", "bin", "webp"]) assert.ok(existsSync(new URL(`own/${star.body.slice(4)}.${end}`, live)), `${star.name}: ${end} file is missing`);
    else assert.ok(known.includes(star.body), `${star.name}: there is no body called ${star.body}`);
  }
  for (let i = 0; i < 400; i++) {
    const look = i / 400;
    assert.deepEqual(dress(look), dress(look));
    assert.ok(known.includes(dress(look, ["walk", "sit", "dance1"][i % 3]).body));
  }
});

test("the club makes only the dancers somebody can see", () => {
  let seed = 5;
  const all = dancers(74, () => (seed = (seed * 16807) % 2147483647) / 2147483647), spots = all.map((p) => p.spot);
  assert.ok(all.length > 40, "the club is empty");
  for (const p of all) assert.ok(shows(p.spot, spots) > 0.25, "somebody nobody can see was made");
  assert.equal(shows([5, 2], spots), 0, "one sees through walls");
  assert.ok(all.some((p) => p.rough) && all.some((p) => !p.rough), "half hidden dancers get the simplest shape, the others do not");
});

test("everybody has a fine version for when they come close, and it fits the far one", () => {
  const near = JSON.parse(readFileSync(new URL("near/people.json", live)));
  for (const { name, arms } of street.people) {
    const file = name.replace(":", "-"), who = near[file];
    assert.ok(who, `${name} has no close-up`);
    for (const tail of ["-c.webp", "-c-small.webp", "-m.webp", "-m-small.webp"]) assert.ok(existsSync(new URL(`near/${who.pic}${tail}`, live)), `${name}: ${tail} is missing`);
    const bin = gunzipSync(readFileSync(new URL(`near/${file}.bin.gz`, live))), at = (k, Kind) => new Kind(bin.buffer.slice(bin.byteOffset + who.lod[k][0], bin.byteOffset + who.lod[k][0] + who.lod[k][1] * Kind.BYTES_PER_ELEMENT));
    const w = at("w", Uint8Array), b = at("b", Uint8Array), i = at("i", Uint16Array), n = who.lod.count;
    assert.equal(w.length, n * 4); assert.equal(b.length, n * 4); assert.ok(i.length / 3 > 5000 && i.length / 3 < 9100, `${name}: ${i.length / 3} triangles`);
    assert.ok(i.every((v) => v < n) && b.every((v) => v < BONES), `${name} points at something that is not there`);
    for (let k = 0; k < n; k++) assert.equal(w[k * 4] + w[k * 4 + 1] + w[k * 4 + 2] + w[k * 4 + 3], 255);
    if (!/dog|roll/.test(arms)) for (const tone of ["top", "low", "hair"]) assert.equal(who[tone].length, 3);
  }
});

test("nobody slides: the foot on the ground goes back as fast as the walker goes on", () => {
  const walkers = street.people.filter((p) => p.j.toeL), book = library(walkers, () => ["walk"]), steps = CLIPS.walk.frames;
  walkers.forEach((model, n) => {
    const stride = book.stride[n] / model.top, spot = (k, bone, s) => { const m = frame(model, "walk", (k % steps) / steps), o = bone * 12, v = model.j["toe" + s]; return [0, 1, 2].map((r) => m[o + r * 4] * v[0] + m[o + r * 4 + 1] * v[1] + m[o + r * 4 + 2] * v[2] + m[o + r * 4 + 3]); };
    assert.ok(stride > 0.65 && stride < 0.95, `${model.name} takes steps of ${stride.toFixed(2)} of its height`);
    for (let k = 0; k < steps; k++) {
      const [a, b] = [spot(k, 11, "L"), spot(k, 12, "R")], low = a[2] < b[2] ? a : b;
      assert.ok(low[2] > -0.03 && low[2] < 0.08, `${model.name} floats or sinks: ${low[2].toFixed(3)}`);
    }
  });
  assert.equal(walkOf("woman-in-raincoat"), "woman"); assert.equal(walkOf("man-in-raincoat"), "man");
});
