// What the buildings show when you fly to them, and exactly where. Every word comes from the lists the
// rest of the site uses (data.js, fridgeData.js, universeData.js), so a change there shows up on the buildings as well.
// The render script reads the same places (stops.mjs), so the windows of the two houses fit the words.
import { resumeTreeData } from "../data.js";
import { fridgePortfolio } from "../fridgeData.js?v=city-1";
import { skills as fields } from "../universeData.js";

const { profile } = fridgePortfolio;
// One floor for each field: its name on the edge of the ceiling, and below it a room for each thing.
// box: [left, right, bottom, top] in metres. rows, columns: how the rooms of one floor lie. head, slab, gap: how high the
// name of a floor stands, the ceiling between two floors, the wall between two rooms. push: how far a floor sticks out to a side.
function floors([x0, x1, z0, z1], list, { columns, rows, head, slab, gap, push = [] }) {
  const room_ = Math.max(0, ...push.map(Math.abs)), a = x0 + room_, b = x1 - room_;
  const high = (z1 - z0 + slab) / list.length, w = (b - a - gap * (columns - 1)) / columns, h = (high - slab - head - gap * (rows - 1)) / rows;
  return list.map(({ title, tone, id, rooms }, n) => {
    const top = z1 - n * high, out = push[n] ?? 0, at = [a + out, b + out, top - high + slab, top];
    return { id, title, tone, at, rooms: rooms.map((room, i) => {
      const x = at[0] + (i % columns) * (w + gap), z = top - head - Math.floor(i / columns) * (h + gap);
      return { ...room, at: [x, x + w, z - h, z] };
    }) };
  });
}

const FIELDS = [["languages", "#ffd166"], ["frontend", "#7ee8ff"], ["backend", "#ff9d6b"], ["data", "#8fb8ff"], ["cloud", "#c8b6ff"], ["ai", "#7df0b8"]];
const TONE = { systems: "#8fb8ff", web: "#ffab6b", ai: "#6fe3bb", xr: "#ff96bd", backend: "#ead08e" };
const shelves = fields.map((f) => ({ id: f.id, title: f.name, tone: TONE[f.id], rooms: f.projects.map((p) => ({ title: p.title, line: p.stack, url: p.url })) }));
// One free place on the lowest shelf leads to everything else.
shelves.at(-1).rooms.push({ title: "All my code", line: profile.github.replace("https://", ""), url: profile.github });

const HOUSE = [-62.3, -45.1, 7.6, 43.6], STACK = [45.4, 69.4, 43.6, 74.2];
// size: how large the words are. glass: how dark the windows get behind them, at the bottom and at the top.
// lead: how far the names of the floors stand in front of the windows.
export const FRONTS = {
  // A stone house where Broadway ends, in the middle of the road: six floors, six fields, behind every window one thing I use.
  skills: { y: 211, size: 1.5, glass: [0.45, 0.84], lead: 0.86, box: HOUSE, floors: floors(HOUSE, FIELDS.map(([id, tone]) => { const c = resumeTreeData.skillClusters.find((q) => q.id === id); return { id, tone, title: c.label, rooms: c.skills.map((title) => ({ title })) }; }), { columns: 3, rows: 2, head: 1.5, slab: 0.55, gap: 0.5 }) },
  // Stacked boxes on the first house beside Seventh Avenue, high over the roof of the Garden: one box for each field, one big
  // window for each project. The road itself stays open to Central Park.
  projects: { y: 122.5, size: 1.7, glass: [0.2, 0.82], lead: 0.17, box: STACK, floors: floors(STACK, shelves, { columns: 3, rows: 1, head: 1.6, slab: 0.9, gap: 0.6, push: [0.9, -0.7, 0.3, -1, 0.5] }) },
};
// The résumé hangs as a paper poster on a brick wall at the corner, a little taller than a person, like any other poster in
// the street. The page itself opens with a click.
export const POSTER = { y: 122.32, box: [45.25, 47.75, 1.15, 4.386], url: "resume.html", title: "Résumé" };
// The street machine in front of the Flatiron. Its screen has four buttons, and the hologram above it shows the one you point at.
const GLASS = [-31.45, -28.95, 1.15, 2.3], AIR = 0.05, HEAD = 0.11;
export const SCREEN = {
  // The glass leans back: y is its lower edge, and at the top it is this much further away.
  y: 79.6, lean: 0.26, box: GLASS, head: HEAD,
  // Where the light comes out of the roof, and between which heights the words and the figure stand in it.
  lamp: [-30.2, 80.06, 2.74], words: [2.86, 3.03], figure: [3.08, 4.13],
  list: [
    { id: "mail", title: "Email", does: "Write to me", line: profile.email, hint: "Click to write to me", url: "mailto:" + profile.email },
    { id: "code", title: "GitHub", does: "See my code", line: profile.github.split("/").at(-1), hint: "Click to see my code", url: profile.github },
    { id: "link", title: "LinkedIn", does: "Work with me", line: profile.linkedin.split("/").at(-2), hint: "Click to open my LinkedIn", url: profile.linkedin },
    { id: "home", title: "My time", does: "", line: "", hint: "Right now, where I am" },
  ],
};
// Two by two under the headline, with a little air between them.
SCREEN.list.forEach((button, n) => {
  const [x0, x1, z0, z1] = GLASS, w = (x1 - x0 - 3 * AIR) / 2, h = (z1 - z0 - HEAD - 4 * AIR) / 2, x = x0 + AIR + (n % 2) * (w + AIR), z = z1 - HEAD - 2 * AIR - (n >> 1) * (h + AIR), deep = (z) => SCREEN.y + ((z - z0) / (z1 - z0)) * SCREEN.lean;
  button.at = [x, x + w, z - h, z];
  button.y = [deep(z - h), deep(z)];
});
// What the sky says when you click on the name.
export const PROFILE = {
  name: profile.name, role: "Builder",
  lines: [["Studying", "M.S. Computer Science", "Until June 2027"], ["Before", "Software Engineer at LTIMindtree", "June 2021 – October 2024"]],
};
