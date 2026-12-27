// Whose night it is at the club. The names come from the list in playlist.js. Pictures come straight
// from the music service, none are kept here.
import { onToday } from "./playlist.js?v=city-1";

const MEMORY = "club-artists-2";
const json = async (url) => { const r = await fetch(url, { signal: AbortSignal.timeout(9000) }); return r.status === 200 ? r.json() : null; };
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
  set(key, value) { try { value ? localStorage.setItem(key, JSON.stringify(value)) : localStorage.removeItem(key); } catch { /* private window */ } },
};

// Deezer only answers to a script tag. That script runs in a locked, empty frame, so it can touch nothing on this page.
function deezer(path) {
  return new Promise((done) => {
    const frame = document.createElement("iframe");
    const end = (value) => { clearTimeout(late); removeEventListener("message", heard); frame.remove(); done(value); };
    const heard = (e) => { if (e.source === frame.contentWindow) end(e.data && typeof e.data === "object" ? e.data : null); };
    const late = setTimeout(end, 9000, null);
    addEventListener("message", heard);
    frame.sandbox = "allow-scripts";
    frame.hidden = true;
    const url = `https://api.deezer.com/${path}${path.includes("?") ? "&" : "?"}output=jsonp&callback=got`.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
    frame.srcdoc = `<script>function got(d){parent.postMessage(d,"*")}<\/script><script src="${url}" onerror="got(null)"><\/script>`;
    document.body.append(frame);
  });
}
const safe = (url) => { try { const u = new URL(url); return u.protocol === "https:" && /(^|\.)(dzcdn\.net|mzstatic\.com)$/.test(u.hostname) ? u.href : null; } catch { return null; } };

// ---- who stands on the stage
const SPIN = /house|techno|trance|dubstep|brostep|drum and bass|electronic|electronica|edm|big room|future bass|trap music|hardstyle|garage|downtempo|dance music/i;
const SONG_GROUP = /boy band|girl group|idol|vocal/i, DECKS = /disc jockey|\bdj\b/i, VOICE = /singer|rapper|vocalist/i;
// What Wikidata says about somebody becomes one of: dj, djs, solo, duo, singers, band. `count` is how many people.
export function lineup({ human = true, members = 0, kinds = "", jobs = "", genres = "" } = {}) {
  if (human) return { kind: DECKS.test(jobs) || (SPIN.test(genres) && !VOICE.test(jobs)) ? "dj" : "solo", count: 1 };
  if (members === 2 || /\bduo\b/i.test(kinds)) return { kind: SPIN.test(genres) ? "djs" : "duo", count: 2 };
  const count = Math.max(3, Math.min(7, members || 5));
  return { kind: SONG_GROUP.test(kinds) ? "singers" : "band", count };
}
// Asked by the artist's number at Deezer, so nobody is mixed up with a namesake. Members who have left do not count.
async function facts(deezerId) {
  const label = (path, name) => `OPTIONAL { ?a ${path}/rdfs:label ?${name}. FILTER(LANG(?${name}) = "en") }`;
  const query = `SELECT ?human (COUNT(DISTINCT ?m) AS ?members) (GROUP_CONCAT(DISTINCT ?k; separator="|") AS ?kinds) (GROUP_CONCAT(DISTINCT ?j; separator="|") AS ?jobs) (GROUP_CONCAT(DISTINCT ?g; separator="|") AS ?genres) WHERE {
    ?a wdt:P2722 "${Number(deezerId)}". BIND(EXISTS { ?a wdt:P31 wd:Q5 } AS ?human)
    OPTIONAL { ?a p:P527 ?s. ?s ps:P527 ?m. FILTER NOT EXISTS { ?s pq:P582 ?end } }
    ${label("wdt:P31", "k")} ${label("wdt:P106", "j")} ${label("wdt:P136", "g")} } GROUP BY ?human`;
  const row = (await json(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`).catch(() => null))?.results?.bindings?.[0];
  return row ? { human: row.human.value === "true", members: Number(row.members.value), kinds: row.kinds.value, jobs: row.jobs.value, genres: row.genres.value } : null;
}
const search = async (name) => (await deezer(`search/artist?limit=1&q=${encodeURIComponent(name)}`).catch(() => null))?.data?.[0];
async function pictures(name, found) {
  // The covers of the artist's own records, the most loved first. None that is marked explicit, and none that belongs to
  // somebody else who only had them as a guest: the wall should be fit for anybody who looks over a shoulder.
  const records = found && (await deezer(`artist/${Number(found.id)}/albums?limit=60`).catch(() => null))?.data;
  let covers = [...new Set((records ?? []).filter((r) => !r.explicit_lyrics).sort((a, b) => b.fans - a.fans).map((r) => safe(r.cover_xl)).filter(Boolean))].slice(0, 6);
  if (!covers.length) {
    const albums = await json(`https://itunes.apple.com/search?entity=album&limit=6&term=${encodeURIComponent(name)}`).catch(() => null);
    covers = (albums?.results ?? []).filter((a) => a.collectionExplicitness !== "explicit").map((a) => safe(a.artworkUrl100?.replace("100x100", "1000x1000"))).filter(Boolean);
  }
  // An artist without a portrait has an empty picture name; the newest cover does the job then.
  const portrait = found?.picture_xl && !/\/artist\/\//.test(found.picture_xl) ? safe(found.picture_xl) : null;
  return { name: found?.name ?? name, portrait: portrait ?? covers[0] ?? null, covers, link: found ? `https://www.deezer.com/artist/${Number(found.id)}` : null };
}

// The artist on stage tonight: { name, portrait, covers, lineup }. `early` hears the pictures before the slower facts are in.
export async function tonight(early, name = onToday()) {
  if (!name) return null;
  const memory = store.get(MEMORY) ?? {}, key = name.toLowerCase(), known = memory[key];
  if (known && Date.now() - known.at < 7 * 864e5) return known.artist;
  const found = await search(name);
  const looking = pictures(name, found).then((art) => (early?.(art), art));
  const [art, about] = await Promise.all([looking, found ? facts(found.id) : null]);
  const artist = { ...art, lineup: lineup(about ?? {}) };
  if (art.portrait && about) store.set(MEMORY, Object.fromEntries([[key, { at: Date.now(), artist }], ...Object.entries(memory).filter(([k]) => k !== key)].slice(0, 12)));
  return artist;
}
