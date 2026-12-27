import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { choose, pacer } from "../assets/js/desk/choice.js";

test("everybody gets the live city, and devices that cannot carry it get the film", () => {
  assert.equal(choose({}), true);
  assert.equal(choose({ saving: true }), false);
  assert.equal(choose({ unzips: false }), false);
  assert.equal(choose({ film: "too slow" }), false);
  assert.equal(choose({ asked: "1", film: "too slow", saving: true }), true);
  assert.equal(choose({ asked: "0" }), false);
});

// Runs for `seconds` at so many pictures a second and lists what the counter says.
const run = (keep, from, seconds, speed, said = []) => {
  for (let t = from; t < from + seconds * 1000; t += 1000 / speed) { const word = keep(t); if (word) said.push(word); }
  return said;
};
test("a slow device first gets a softer picture, then the film; a quick one keeps everything", () => {
  assert.deepEqual(run(pacer(), 100, 60, 60), []);
  assert.deepEqual(run(pacer(), 100, 60, 20), ["easier"]);
  assert.deepEqual(run(pacer(), 100, 18.5, 8), ["easier", "film"]);
  // Two short stretches at the start do not count, and neither does a tab that was away.
  assert.deepEqual(run(pacer(), 100, 4, 3), []);
  const keep = pacer(), said = run(keep, 100, 30, 60);
  for (let i = 0; i < 10; i++) run(keep, 40000 + i * 9000, 1, 60, said);
  assert.deepEqual(said, []);
});

test("every file of the desk is asked for under one name only, or a browser mixes old and new ones", () => {
  const desk = new URL("../assets/js/desk/", import.meta.url), seen = {};
  const texts = [["index.html", readFileSync(new URL("../index.html", import.meta.url), "utf8")], ...readdirSync(desk).filter((f) => f.endsWith(".js")).map((f) => [f, readFileSync(new URL(f, desk), "utf8")])];
  for (const [, text] of texts)
    for (const [, file, stamp] of text.matchAll(/["'(](?:\.\/|\.\.\/|assets\/js\/desk\/|assets\/js\/)([\w-]+\.js)(\?v=[\w-]+)?["')]/g)) (seen[file] ??= new Set()).add(stamp ?? "");
  for (const [file, stamps] of Object.entries(seen)) assert.equal(stamps.size, 1, `${file}: ${[...stamps].join(" and ")}`);
});
