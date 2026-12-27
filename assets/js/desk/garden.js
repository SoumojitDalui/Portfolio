// What Madison Square Garden across the square announces. Only ever one thing: the biggest night
// ahead. It stays up until that night is over, then the next biggest one takes its place.
//
// ---- The list -------------------------------------------------------------------------------
//   name   what stands on the sign, one or two lines (split with "/"). Plain words, no logos.
//   from, to   first and last day, as year-month-day in New York. Leave `to` out for a single night.
//   time   when it starts; leave it out if it is not known yet
//   kind   "music" puts a guitar of light on the roof, "basketball" a player and a ball, "" only words
//   hype   1 to 10. The highest number wins, not the nearest date.
// Dates from msg.com, tickpick.com and billboard.com, read on 2026-12-26.
export const EVENTS = [
  { name: "PHISH", from: "2026-12-30", to: "2027-01-02", time: "7:30 PM", kind: "music", hype: 10 },
  { name: "JOHN/MULANEY", from: "2027-01-15", time: "7:30 PM", kind: "", hype: 7 },
  { name: "KNICKS/VS LAKERS", from: "2027-01-30", time: "8:30 PM", kind: "basketball", hype: 9 },
  { name: "MAU P", from: "2027-03-06", kind: "music", hype: 8 },
];
const NOTHING = { name: "SEE YOU/AT THE GARDEN", kind: "" };
const AHEAD = 45; // days: further away than this, nobody is excited yet

const day = (text) => Date.parse(text + "T00:00:00Z") / 864e5;
// Which day it is in New York. A night is over in the small hours, so the day only changes at 3 in the morning.
const today = (now) => day(new Date(now.getTime() - 3 * 36e5).toLocaleDateString("en-CA", { timeZone: "America/New_York" }));
export function headline(now = new Date(), events = EVENTS) {
  const t = today(now), open = events.filter((e) => day(e.to ?? e.from) >= t);
  const soon = open.filter((e) => day(e.from) - t <= AHEAD);
  // Nothing big in the next weeks: then whatever comes first.
  return (soon.length ? soon.sort((a, b) => b.hype - a.hype || day(a.from) - day(b.from)) : open.sort((a, b) => day(a.from) - day(b.from)))[0] ?? NOTHING;
}
export function dates({ from, to }) {
  if (!from) return "";
  const say = (d, options) => new Date(d + "T00:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", ...options }).toUpperCase().replace(",", "");
  if (!to || to === from) return say(from, { weekday: "short", month: "short", day: "numeric" });
  return `${say(from, { month: "short", day: "numeric" })} – ${say(to, { month: "short", day: "numeric" })}`;
}

// ---- drawing it as light: solid letters like coloured glass, a bright rim, a soft glow that follows their shape
const make = (w, h) => { const c = Object.assign(document.createElement("canvas"), { width: w, height: h }); return [c, c.getContext("2d", { willReadFrequently: true })]; };
const WIDE = 1800, HIGH = 1000, FONT = '"Archivo wide", "Arial Black", sans-serif';
const VIOLET = { face: ["#ffffff", "#e0b8ff", "#a04dff"], side: "#2a0a66", glow: "#a04dff" }, GOLD = { face: ["#fff6c8", "#ffd25a", "#ff9a2f"], side: "#5a2004", glow: "#ff9a2f" }, ORANGE = { face: ["#ffe9c4", "#ffb04d", "#ff7a1f"], side: "#5a1c04", glow: "#ff7a1f" };
function word(g, text, x, y, wide, most, look) {
  const [layer, q] = make(WIDE, HIGH), size = 300;
  for (const c of [g, q]) { c.font = `400 ${size}px ${FONT}`; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.lineJoin = "round"; }
  const m = g.measureText(text), cap = g.measureText("H").actualBoundingBoxAscent, k = Math.min(wide / m.width, most / cap), at = (c, dx, dy, how) => { c.save(); c.translate(x + dx, y + dy); c.scale(k, k); how(c); c.restore(); };
  const deep = Math.round(most * 0.1);
  // the glow, then the depth, then the face
  g.save(); g.fillStyle = look.side;
  for (const [colour, blur] of [["#14062e", most * 0.5], ["#14062e", most * 0.25], [look.glow, most * 0.32]]) { g.shadowColor = colour; g.shadowBlur = blur; at(g, 0, 0, (c) => c.fillText(text, 0, 0)); }
  g.shadowBlur = 0;
  for (let i = deep; i > 0; i -= 1.5) at(g, i * 0.8, i * 0.55, (c) => c.fillText(text, 0, 0));
  g.restore();
  const paint = q.createLinearGradient(0, -cap, 0, 0); look.face.forEach((c, i) => paint.addColorStop(i / (look.face.length - 1), c));
  at(q, 0, 0, (c) => {
    c.fillStyle = paint; c.fillText(text, 0, 0);
    c.globalCompositeOperation = "source-atop";
    c.fillStyle = "#14062e70"; c.fillRect(-m.width, -cap * 2, m.width * 2, cap * 3);
    c.strokeStyle = paint; c.globalAlpha = 0.3; for (const w of [46, 30, 18, 9]) { c.lineWidth = w; c.strokeText(text, 0, 0); }
  });
  g.drawImage(layer, 0, 0);
  at(g, 0, 0, (c) => { c.lineWidth = 6; c.strokeStyle = "#ffffffd0"; c.strokeText(text, 0, 0); });
  return most;
}
const line = (g, colour, wide, ...points) => { g.save(); g.strokeStyle = g.shadowColor = colour; g.shadowBlur = wide * 4; g.lineWidth = wide; g.lineCap = "round"; g.beginPath(); points.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); g.restore(); };
// The sign as two pictures, as the other signs have them: its colours, and how much it covers (red) and where it is (green).
export function paint(event) {
  const [c, g] = make(WIDE, HIGH), ball = event.kind === "basketball", names = event.name.split("/"), x = ball ? 1365 : 930, wide = ball ? 590 : 1340; // the ball hangs in front of the left half
  // the floor of the arena in lines of light, running away from you
  const gone = [ball ? 820 : 930, 430], to = (px, py, k) => [px + (gone[0] - px) * k, py + (gone[1] - py) * k];
  for (let i = 0; i <= 10; i++) line(g, "#ff8a3d", 7, [20 + i * 176, 965], to(20 + i * 176, 965, 0.42));
  for (const k of [0, 0.16, 0.28, 0.36, 0.42]) line(g, "#ff8a3d", 7, to(20, 965, k), to(1780, 965, k));
  const rows = [...names.map((n) => [n, names.length > 1 ? 185 : 300, VIOLET]), [dates(event), 118, GOLD], [event.time ?? "", 104, ORANGE]].filter(([t]) => t), sum = rows.reduce((a, r) => a + r[1], 0) + (rows.length - 1) * 48;
  let y = Math.max(50, (820 - sum) / 2);
  for (const [text, high, look] of rows) { word(g, text, x, (y += high), text === names[0] || names.length > 1 ? wide : wide * 0.9, high, look); y += 48; }
  // The glow never ends in a straight line.
  g.globalCompositeOperation = "destination-in";
  for (const [x0, y0, x1, y1] of [[0, 0, 50, 0], [WIDE, 0, WIDE - 50, 0], [0, 0, 0, 50], [0, HIGH, 0, HIGH - 50]]) { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, "#0000"); q.addColorStop(1, "#000"); g.fillStyle = q; g.fillRect(0, 0, WIDE, HIGH); }
  const [art, a] = make(WIDE, HIGH), [mask, b] = make(WIDE / 2, HIGH / 2);
  a.fillStyle = "#3a1480"; a.fillRect(0, 0, WIDE, HIGH); a.drawImage(c, 0, 0);
  b.drawImage(c, 0, 0, WIDE / 2, HIGH / 2);
  const p = b.getImageData(0, 0, mask.width, mask.height), d = p.data;
  for (let i = 0; i < d.length; i += 4) {
    const alpha = d[i + 3], light = d[i] * 0.3 + d[i + 1] * 0.5 + d[i + 2] * 0.2 > 30;
    d[i] = Math.min(240, 76 + (light ? alpha * 0.62 : 0)); d[i + 1] = d[i + 2] = alpha; d[i + 3] = 255;
  }
  b.putImageData(p, 0, 0);
  return { art, mask };
}
export const fonts = () => Promise.all([document.fonts.load(`90px "Archivo wide"`)]).catch(() => {});
