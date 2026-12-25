import { resumeTreeData } from "./data.js";
import { fridgePortfolio } from "./fridgeData.js";

export const { profile } = fridgePortfolio;

const projects = new Map(
  fridgePortfolio.shelves.flatMap((shelf) => shelf.projects).map((p) => [p.url.split("/").at(-1), p])
);
projects.set("movie-explorer", {
  label: "Movie Explorer",
  stack: "TMDB · API routes",
  detail: "Search for films, save favorites and keep a personal rating and notes for each movie.",
  url: profile.github + "/movie-explorer",
});

// Keep the original project weights and link them to the richer repository descriptions.
function project(id, repo, title, wide, tall) {
  const { weight } = resumeTreeData.fruits.find((p) => p.id === id);
  return { ...projects.get(repo), id, weight, title, wide, tall };
}

// Skill centers and project offsets in the two reference frames. Each cluster
// has room for its names, even when a neighboring cluster has more projects.
export const skills = [
  {
    id: "systems",
    name: "Systems & Data",
    color: "#93b8f4",
    size: 164,
    tech: ["C++", "Rust", "RocksDB", "Paxos"],
    wide: [694, 444],
    tall: [203, 422],
    projects: [
      project("makodb", "makodb", "MakoDB", [-130, -156], [5, -112]),
      project("consensus-ledger", "Consensus-Ledger", "Consensus Ledger", [-126, 121], [-119, 19]),
      project("raft", "Raft-Consensus-Algorithm-Implementation-CPP", "Raft Consensus", [87, 148], [111, 26]),
    ],
  },
  {
    id: "web",
    name: "Web Dev",
    color: "#dfac83",
    size: 138,
    tech: ["React", "Next.js", "TypeScript"],
    wide: [303, 312],
    tall: [99, 230],
    projects: [
      project("sqmc", "SQMCWebsite", "SQMC Website", [-156, -80], [-48, -80]),
      project("movie-explorer", "movie-explorer", "Movie Explorer", [64, -163], [72, -54]),
    ],
  },
  {
    id: "ai",
    name: "AI & ML",
    color: "#85c9b0",
    size: 150,
    tech: ["Python", "PyTorch", "scikit-learn"],
    wide: [966, 277],
    tall: [290, 236],
    projects: [
      project("scipy-search", "scipy-codebase-search-assistant", "SciPy Search", [139, -110], [59, -68]),
      project("semantic-books", "semantic-book-explorer", "Semantic Book Explorer", [177, 49], [37, 87]),
      project("nanogpt", "domain-adaptation-nanogpt", "NanoGPT", [-154, -122], [-49, -90]),
    ],
  },
  {
    id: "xr",
    name: "XR & Audio",
    color: "#d6a1b1",
    size: 133,
    tech: ["Unity XR", "C#", "Gemini"],
    wide: [360, 632],
    tall: [108, 608],
    projects: [
      project("vr-campus", "vr-campus-3dui-bird-feeding", "VR Campus", [-170, -70], [-62, -32]),
      project("echoes", "EchoesOfTwoRealms", "Echoes of Two Realms", [-102, 121], [-25, 89]),
      project("talk-to-mute", "Talk_To_Mute", "Talk to Mute", [124, 94], [86, 19]),
    ],
  },
  {
    id: "backend",
    name: "Backend",
    color: "#c4b495",
    size: 142,
    tech: ["Django REST", "Python", "OAuth"],
    wide: [1094, 591],
    tall: [296, 621],
    projects: [
      project("invoice-system", "FullStack-Invoice-System", "Invoice System", [161, -76], [55, -60]),
      project("transfer-songs", "Transfer-Songs", "Transfer Songs", [-71, 137], [-39, 91]),
    ],
  },
];

export function layout(width, height) {
  const tall = width < height * 1.08;
  const frame = tall ? "tall" : "wide";
  const sx = Math.min(width / (tall ? 400 : 1440), tall ? 2.1 : 1.45);
  const sy = Math.min((height - (width <= 700 && tall ? 150 : 105)) / (tall ? 690 : 795), tall ? 1.55 : 1.5);
  const size = tall ? Math.min(sx, sy * 1.3) * 0.65 : Math.max(0.46, Math.min(sx * 1.09, sy * 1.23, 1.1));
  return skills.map((skill) => {
    const [x, y] = skill[frame];
    const diameter = size * skill.size;
    const projects = skill.projects.map((p) => {
      const [dx, dy] = p[frame];
      return { ...p, dx: dx * sx, dy: dy * sy, diameter: Math.max(12, (38 + 57 * (p.weight - 0.48)) * size) };
    });
    return {
      ...skill,
      diameter,
      projects,
      x: (x - (tall ? 200 : 720)) * sx,
      y: (y - (tall ? 420 : 450)) * sy,
      radius: Math.max(...projects.map((p) => Math.hypot(p.dx, p.dy) + p.diameter / 2)),
    };
  });
}
