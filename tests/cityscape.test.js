import assert from "node:assert/strict";
import test from "node:test";
import { existsSync, readFileSync } from "node:fs";
import { LOOKOUT, SCREEN, place, reach, visible, widest } from "../assets/js/desk/framing.js";
import { alternate } from "../assets/js/desk/film.js";
import { SCENES, outlook, signText } from "../assets/js/desk/cityscape.js";

// Corner rays of a camera turned by yaw (left and right) and pitch (up and down).
function corners(fov, aspect, yaw = 0, pitch = 0) {
  const tall = Math.tan((fov * Math.PI) / 360);
  return [-1, 1].flatMap((sx) =>
    [-1, 1].map((sy) => {
      const x = sx * tall * aspect,
        y = sy * tall;
      const up = y * Math.cos(pitch) + Math.sin(pitch),
        ahead = -Math.cos(pitch) + y * Math.sin(pitch);
      return [x * Math.cos(yaw) - ahead * Math.sin(yaw), up, ahead * Math.cos(yaw) + x * Math.sin(yaw)];
    })
  );
}
function assertCovered(eye, rays, message) {
  const at = place(eye, rays),
    seen = visible(eye, rays);
  if (!seen) return;
  const w = (SCREEN.width * at.scale) / 2 + 1e-9,
    h = (SCREEN.height * at.scale) / 2 + 1e-9;
  assert.ok(at.x - w <= seen.left && at.x + w >= seen.right, message + ": side edge in view");
  assert.ok(at.y - h <= seen.bottom && at.y + h >= seen.top, message + ": top or bottom edge in view");
}

const SHAPES = [390 / 844, 0.75, 4 / 3, 16 / 9, 21 / 9, 32 / 9];

test("the film's edges stay hidden from the desk, however the view is dragged", () => {
  for (const aspect of SHAPES)
    for (const x of [-1.2, 0, 0.14, 1.4])
      for (const y of [1.2, 1.86, 2.4])
        for (const yaw of [-0.35, 0, 0.35])
          for (const fov of [18, 39, 54])
            assertCovered([x, y, 6.39], corners(fov, aspect, yaw), `desk ${aspect} ${x} ${y} ${yaw}`);
});

test("the film's edges stay hidden on the way out of the window", () => {
  for (const aspect of SHAPES)
    for (let q = 0; q <= 1; q += 0.02) {
      const eye = [0.14, 1.86, 6.39].map((a, i) => a + (LOOKOUT[i] - a) * q);
      eye[1] += Math.sin(q * Math.PI) * 1.1;
      assertCovered(eye, corners(39 + 5 * q, aspect, 0, -0.045), `flight ${aspect} ${q.toFixed(2)}`);
    }
});

test("leaning out keeps the film near its own size, even in the corners of a tall phone", () => {
  for (const aspect of SHAPES)
    for (const zoom of [1, 1.35, 2.6]) {
      const fov = widest(52, aspect) / zoom,
        { yaw, pitch } = reach(fov, aspect);
      for (const side of [-1, 0, 1])
        for (const up of [-1, 0, 1]) {
          const rays = corners(fov, aspect, yaw * side, pitch * up - 0.045);
          assertCovered(LOOKOUT, rays, `lean ${aspect} ${zoom}`);
          const limit = side && aspect < 1 ? 1.3 : 1.12;
          assert.ok(place(LOOKOUT, rays).scale < 1.07 * limit, `stretched at ${aspect} ${zoom} ${side} ${up}`);
        }
    }
});

function player(duration = 2) {
  return {
    duration,
    currentTime: 0,
    readyState: 4,
    ended: false,
    playing: false,
    play() {
      this.playing = true;
      return Promise.resolve();
    },
    pause() {
      this.playing = false;
    },
  };
}

test("two players take turns without a missing or repeated picture", () => {
  const pair = [player(), player()],
    film = alternate(pair);
  const seen = [];
  // A 60 Hz page over five rounds of a two-second film.
  for (let tick = 0; tick < 60 * 10; tick++) {
    if (film.step((tick * 1000) / 60)) seen.push(Math.floor(film.picture.currentTime * 30 + 0.01));
    for (const video of pair)
      if (video.playing) video.currentTime = Math.min(video.duration - 1e-4, video.currentTime + 1 / 60);
    assert.ok(pair.filter((video) => video.playing).length === 1, "one player runs at a time");
  }
  assert.ok(seen.length > 290);
  seen.forEach((n, i) => i && assert.equal(n, (seen[i - 1] + 1) % 60, `picture ${i}`));
});

test("a slow page that skips the last picture still goes round", () => {
  const pair = [player(), player()],
    film = alternate(pair);
  film.step(0);
  pair[0].currentTime = 1.9;
  film.step(1900);
  pair[0].ended = true;
  assert.equal(film.step(2100), true);
  assert.equal(film.picture, pair[1]);
  assert.equal(pair[0].currentTime, 0);
});

test("a clear night shows the film exactly as rendered", () => {
  const night = outlook("night", "clear", { season: "autumn" });
  for (const key of ["haze", "veil", "near", "grey", "rain", "snow", "sun"]) assert.equal(night[key], 0, key);
  assert.equal(night.dim, 1);
  assert.deepEqual(night.tint.toArray(), [1, 1, 1]);
});

test("live weather sets how hard it rains and how much cloud there is", () => {
  assert.equal(outlook("day", "rain", { intensity: 0.18 }).rain, 0.18);
  assert.ok(outlook("day", "cloudy", { cloud: 0.3 }).veil < outlook("day", "cloudy", { cloud: 1 }).veil);
  assert.equal(outlook("nonsense", "nonsense").sun, 0);
});

test("the arena's sign takes short plain messages only", () => {
  assert.equal(signText("  hello   from\nNYC "), "HELLO FROM NYC");
  assert.equal(signText("x".repeat(80)).length, 36);
  for (const wrong of [undefined, null, 7, {}]) assert.equal(signText(wrong), "");
});

test("every time of day has its files", () => {
  for (const { file, film } of Object.values(SCENES)) {
    const has = (name) => existsSync(new URL("../assets/city/" + name, import.meta.url));
    assert.ok(has(file + ".webp"), file + ".webp");
    if (film) for (const end of [".mp4", "-small.mp4"]) assert.ok(has(file + end), file + end);
  }
});

// Below the 1080 rows of street, every picture has a strip that says which pixels are flying cars.
test("every still and film carries the flying cars' strip", () => {
  const read = (name) => readFileSync(new URL("../assets/city/" + name, import.meta.url));
  for (const { file, film } of Object.values(SCENES)) {
    const still = read(file + ".webp");
    assert.equal(still.toString("latin1", 12, 16), "VP8 ");
    assert.deepEqual([still.readUInt16LE(26) & 0x3fff, still.readUInt16LE(28) & 0x3fff], [1920, 1248], file);
    if (!film) continue;
    for (const [end, width, height] of [
      [".mp4", 1920, 1248],
      ["-small.mp4", 1280, 832],
    ]) {
      const movie = read(file + end),
        at = movie.indexOf("avc1", movie.indexOf("stsd"));
      assert.deepEqual([movie.readUInt16BE(at + 28), movie.readUInt16BE(at + 30)], [width, height], file + end);
    }
  }
});
