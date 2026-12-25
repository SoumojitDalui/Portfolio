// Coordinates are local to the window, on a 900 by 350 canvas.
// The road follows the outside lanes of the elevated highway.
const road = [
  [705, 352],
  [633, 333],
  [543, 313],
  [473, 299],
  [410, 286],
  [368, 271],
  [354, 263],
  [355, 256],
  [370, 250],
  [396, 245],
  [448, 241],
  [503, 237],
  [550, 236],
];
const towers = [
  [218, 8],
  [275, 35],
  [505, 53],
  [538, 58],
  [452, 90],
  [652, 35],
  [292, 91],
  [476, 88],
];
const random = (n) => Math.abs(Math.sin(n * 97.12) * 4823.7) % 1;

export function cityView(canvas, highRise = false) {
  const route = highRise
    ? [
        [900, 321],
        [844, 315],
        [790, 309],
        [740, 304],
        [690, 298],
        [650, 292],
        [600, 287],
        [556, 282],
        [520, 279],
        [480, 276],
        [450, 273],
        [424, 271],
        [403, 269],
      ]
    : road;
  const beacons = highRise
    ? [
        [205, 9],
        [401, 62],
        [439, 56],
        [492, 54],
        [529, 62],
        [670, 12],
        [768, 6],
        [310, 118],
      ]
    : towers;
  const ctx = canvas.getContext("2d");
  let kind = "clear",
    light = "night",
    wind = 12,
    effects = {};
  let last = 0,
    elapsed = 0,
    frame,
    paused = false;

  function traffic(t) {
    ctx.lineCap = "round";
    for (let i = 0; i < 33; i++) {
      const pos = (random(i) * 12 + t * (i % 2 ? 1 : -1) * (0.44 + random(i + 6) * 0.32) + 120000) % 12;
      const j = Math.floor(pos),
        [x, y] = route[j],
        [a, b] = route[j + 1];
      const u = pos - j,
        distance = 1 - pos / 12;
      const x0 = x + (a - x) * u,
        y0 = y + (b - y) * u + (i % 2 ? 1 : -1) * distance * 3;
      ctx.lineWidth = 0.65 + distance * 1.4;
      ctx.strokeStyle = i % 2 ? "#ff5336" : "#fffbe1";
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = light === "day" ? 0 : 5;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + (a - x) * 0.055, y0 + (b - y) * 0.055);
      ctx.stroke();
    }
    if (light !== "day") {
      ctx.fillStyle = ctx.shadowColor = "#ff3651";
      beacons.forEach(([x, y], i) => {
        ctx.globalAlpha = Math.pow(Math.max(0, Math.cos(t * 2.4 + i * 31)), 6);
        ctx.fillRect(x, y, 2.4, 2.4);
      });
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }

  function atmosphere(t) {
    const tint = { winter: "#9ecfff", spring: "#90ffe6", summer: "#ffdc9f", autumn: "#ff8747" };
    if (effects.season) {
      const glow = ctx.createLinearGradient(0, 0, 0, 350);
      glow.addColorStop(0, "transparent");
      glow.addColorStop(0.54, tint[effects.season] + (light === "night" ? "14" : "30"));
      glow.addColorStop(1, "transparent");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 900, 350);
    }
    if (kind === "clear") return;
    const snow = kind === "snow",
      storm = kind === "storm";
    const strength = { cloudy: 0.26, snow: 0.38, storm: 0.28, fog: 0.65, rain: 0.19 }[kind];
    const haze = ctx.createLinearGradient(0, 0, 0, 350);
    const rgb = light === "day" ? "178,194,203" : "102,136,160";
    haze.addColorStop(0, `rgba(${rgb},${strength})`);
    haze.addColorStop(0.7, `rgba(${rgb},${strength * 0.68})`);
    haze.addColorStop(1, `rgba(${rgb},${strength * 0.3})`);
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, 900, 350);
    if (kind === "fog" || kind === "cloudy") return;
    const drift = Math.min(wind, 65) * 0.0025;
    if (storm) {
      const flash = Math.max(0, 1 - 4 * Math.abs((t % 14) - 9));
      ctx.fillStyle = `rgba(198,225,255,${flash * 0.27})`;
      ctx.fillRect(0, 0, 900, 350);
    }
    const count = (snow ? 210 : 480) * (effects.intensity ?? (snow || storm ? 1 : 0.5));
    for (let i = 0; i < count; i++) {
      const depth = random(i + 251),
        speed = (snow ? 32 : 520) * (0.5 + depth);
      const y = ((random(i + 79) * 400 + t * speed) % 400) - 26;
      const x = ((random(i + 51) * 990 + t * speed * drift + (snow ? Math.sin(t + i) * 18 : 0)) % 990) - 44;
      ctx.globalAlpha = (snow ? 0.68 : 0.34) * (0.3 + depth * 0.7);
      ctx.beginPath();
      if (snow) {
        ctx.arc(x, y, 0.45 + depth * 1.9, 0, 2 * Math.PI);
        ctx.fillStyle = "#f0faff";
        ctx.fill();
      } else {
        const length = 7 + depth * 22;
        ctx.moveTo(x, y);
        ctx.lineTo(x + length * drift, y + length);
        ctx.strokeStyle = "#cef3ff";
        ctx.lineWidth = 0.45 + depth * 0.65;
        ctx.stroke();
      }
    }
    if (!snow) {
      // Small drops on the near glass collect light along their lower rims.
      for (let i = 1; i < 142; i++) {
        const r = 0.65 + random(i) * 2.3,
          x = random(i + 400) * 900;
        const y = (random(i + 721) * 385 + t * (i % 9 ? 0 : r * 7)) % 385;
        ctx.globalAlpha = 0.32;
        ctx.fillStyle = "#102032";
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 1.36, 0, 0, 7);
        ctx.fill();
        ctx.fillStyle = "#def6ff";
        ctx.fillRect(x - 0.5 * r, y + 0.6 * r, r, 1);
      }
    }
    ctx.globalAlpha = 1;
  }
  function draw() {
    ctx.clearRect(0, 0, 900, 350);
    traffic(elapsed);
    atmosphere(elapsed);
  }
  function loop(now) {
    if (paused || document.hidden) return;
    if (now - last >= 33) {
      elapsed += Math.min(80, now - last) / 1000;
      last = now;
      draw();
    }
    frame = requestAnimationFrame(loop);
  }
  function schedule() {
    cancelAnimationFrame(frame);
    if (!paused && !document.hidden) frame = requestAnimationFrame(loop);
  }
  document.addEventListener("visibilitychange", schedule);
  return {
    update(mode, weather, speed, atmosphereSettings) {
      effects = atmosphereSettings;
      light = mode;
      kind = weather;
      wind = speed;
      draw();
    },
    pause(value) {
      paused = value;
      schedule();
    },
  };
}
