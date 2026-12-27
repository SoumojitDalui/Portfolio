// Which city stands outside the window. Everybody gets the live Times Square (live.js). The filmed street (cityscape.js)
// stays for devices that cannot carry it: with data saving on, when the live city does not load (index.html), when it runs
// too slowly, or when it broke the page. That choice holds until the tab is closed.
// ?live=1 always shows the live city, ?live=0 always the film.
const FILM = "city-film", OPEN = "city-open"; // index.html knows the first name too

export const choose = ({ asked = null, saving = false, unzips = true, film = null }) => (asked !== null ? asked !== "0" : !saving && unzips && !film);

const store = {
  get(key) { try { return sessionStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { value ? sessionStorage.setItem(key, value) : sessionStorage.removeItem(key); } catch { /* private window */ } },
};
const page = globalThis.document, asked = page ? new URLSearchParams(location.search).get("live") : null;
// A page that breaks down has no time to clean up, so the mark of the visit before is still there.
if (page && asked === null && store.get(OPEN)) store.set(FILM, "broke down");
export const LIVE = !!page && choose({ asked, saving: navigator.connection?.saveData, unzips: "DecompressionStream" in globalThis, film: store.get(FILM) });
if (page) {
  const mark = () => store.set(OPEN, LIVE && !page.hidden ? "1" : "");
  mark();
  page.addEventListener("visibilitychange", mark);
  addEventListener("pageshow", mark);
  addEventListener("pagehide", () => store.set(OPEN, ""));
}

// Too slow for the live city: open the page again with the film.
export function toFilm() {
  if (asked !== null || !LIVE) return;
  store.set(FILM, "too slow");
  if (store.get(FILM)) location.reload();
}

// Counts pictures in stretches of four seconds, once the first seconds are over. Two slow stretches in a row are too slow.
// Pauses, as when the tab was in the background, do not count.
export function pacer({ enough = 13, easier = 26, rest = 5000, stretch = 4000 } = {}) {
  let start = null, before = 0, count = 0, slow = 0, eased = false;
  return (now) => {
    const gap = now - before;
    before = now;
    if (start === null || gap > 1200) { start = now + (start === null ? rest : 500); count = 0; return null; }
    if (now < start) return null;
    count++;
    if (now - start < stretch) return null;
    const speed = (count * 1000) / (now - start);
    start = now;
    count = 0;
    if (speed >= easier) { slow = 0; return null; }
    if (!eased) { eased = true; return "easier"; } // first a less sharp picture
    slow = speed < enough ? slow + 1 : 0;
    return slow === 2 ? "film" : null;
  };
}
