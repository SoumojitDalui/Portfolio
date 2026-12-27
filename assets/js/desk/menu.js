// The ways through the city. With a mouse there is no menu at all: you point at a sign and click it.
// On a phone, where nothing can be pointed at, a strip of icons stands at the bottom, as in an old racing game; a tap
// flies there. The strip is always in the page, also when it is out of sight, so the Tab key and screen readers find it.
const ENTRIES = [
  ["", "Times Square", "The whole view", `<path d="M2.5 21.5V11h5v10.5zM9.3 21.5V4.5L12 1.5l2.7 3v17zM16.5 21.5V8h5v13.5z"/>`],
  ["about", "Soumojit Dalui", "Who I am", `<circle cx="12" cy="7.3" r="4.8"/><path d="M2.8 21.5c0-5.6 3.9-8 9.2-8s9.2 2.4 9.2 8z"/>`],
  ["skills", "Skills", "What I use", `<path class="line" d="M9 3C5 3 7.6 10.6 3.4 12 7.6 13.4 5 21 9 21M15 3c4 0 1.4 7.6 5.6 9-4.2 1.4-1.6 9-5.6 9"/>`],
  ["projects", "Projects", "What I built", `<path fill-rule="evenodd" d="M1.8 3h20.4v8H1.8zm3 2v4h1.8V5zm4.2 0v4h1.8V5zm4.2 0v4H15V5zm4.2 0v4h1.8V5zM1.8 13h20.4v8H1.8zm3 2v4h1.8v-4zm4.2 0v4h1.8v-4zm4.2 0v4H15v-4zm4.2 0v4h1.8v-4z"/>`],
  ["resume", "Résumé", "On paper", `<path fill-rule="evenodd" d="M4.5 1.8h10l5 5v15.4h-15zM7.5 9.2v1.8h9V9.2zm0 4v1.8h9v-1.8zm0 4V19h6v-1.8z"/>`],
  ["hello", "Contact", "Write to me", `<path d="M8.3 13V4.6a1.25 1.25 0 0 1 2.5 0V10h.6V2.9a1.25 1.25 0 0 1 2.5 0V10h.6V4a1.25 1.25 0 0 1 2.5 0v7h.6V6.7a1.25 1.25 0 0 1 2.5 0V15.5c0 4-2.7 6.7-6.3 6.7-3 0-4.6-1.3-5.9-3.7L4.4 13.2c-.9-1.7 1.2-2.9 2.3-1.6z"/>`],
];
export const ORDER = ENTRIES.map(([id]) => id);
// One notch of a mouse wheel is one step; a trackpad sends hundreds of small ones, so they are added up first.
export function stepper({ step = 60, rest = 300 } = {}) {
  let sum = 0, last = -1e9, moved = -1e9;
  return (delta, now) => {
    if (now - last > 220) sum = 0;
    last = now;
    if (now - moved < rest) return 0;
    sum += delta;
    if (Math.abs(sum) < step) return 0;
    const way = Math.sign(sum);
    sum = 0; moved = now;
    return way;
  };
}
// The next room in the direction of an arrow key: the nearest one, with those straight ahead first.
export function neighbour(items, now, dx, dz) {
  if (!now) return items[0];
  const mid = ({ at: [a, b, c, d] }) => [(a + b) / 2, (c + d) / 2], [x, z] = mid(now);
  let best = null, least = 1e9;
  for (const item of items) {
    const [p, q] = mid(item), ahead = (p - x) * dx + (q - z) * dz, aside = Math.abs((p - x) * dz) + Math.abs((q - z) * dx);
    if (ahead > 0.1 && ahead + aside * 2.5 < least) { least = ahead + aside * 2.5; best = item; }
  }
  return best ?? now;
}

// fly(name or null): move the camera. aim(name or null): point at a sign from the window, as a mouse does.
// open(item), hover(item or null): what a click on something at a stop does, and pointing at it.
export function cityMenu({ fly, aim, open, hover }) {
  const nav = document.createElement("nav");
  nav.id = "city-menu";
  nav.setAttribute("aria-label", "Places in the city");
  nav.innerHTML = `<ul>${ENTRIES.map(([id, title, line, icon]) => `<li><button type="button" data-id="${id}"><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg><span><b>${title}</b><small>${line}</small></span></button></li>`).join("")}</ul>`;
  // What stands on the building in front of you, as plain links.
  const list = document.createElement("section");
  list.id = "city-place";
  list.setAttribute("aria-live", "polite");
  document.querySelector("footer").before(nav, list);
  const buttons = [...nav.querySelectorAll("[data-id]")], scroll = stepper();
  let at = "", aimed = "", items = [], held = null;
  function mark(id) {
    at = id;
    nav.toggleAttribute("data-away", !!id);
    nav.style.setProperty("--at", ORDER.indexOf(id)); // the frame slides there
    for (const b of buttons) if (b.dataset.id === id) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
  }
  function choose(id) {
    if (id === at) return;
    if (list.contains(document.activeElement)) buttons[ORDER.indexOf(id)].focus({ preventScroll: true });
    mark(id); aimed = ""; held = null; items = []; list.replaceChildren();
    fly(id || null);
  }
  function hold(item) { held = item ?? null; hover(held); }
  for (const b of buttons) {
    const id = b.dataset.id;
    b.onclick = () => choose(id);
    b.onfocus = () => { if (!at && b.matches(":focus-visible")) aim((aimed = id) || null); };
    b.onblur = () => { if (!at && aimed) aim((aimed = "") || null); };
  }
  mark("");
  return {
    element: nav,
    get at() { return at; },
    choose,
    // Fills the plain list for the place the camera is at. extra: lines without a link.
    fill(title, all, extra = []) {
      items = all;
      const head = Object.assign(document.createElement("h2"), { textContent: title }), rows = document.createElement("ul");
      for (const item of all) {
        const row = document.createElement("li"), thing = document.createElement(item.url ? "a" : "span");
        thing.textContent = [item.floor, item.title, item.line].filter(Boolean).join(": ");
        thing.tabIndex = item.url ? 0 : -1;
        if (item.url) thing.href = item.url;
        thing.onfocus = () => hold(item);
        thing.onblur = () => { if (held === item) hold(null); };
        thing.onclick = (e) => { e.preventDefault(); open(item); };
        item.element = thing;
        row.append(thing); rows.append(row);
      }
      for (const text of extra) rows.append(Object.assign(document.createElement("li"), { textContent: text }));
      list.replaceChildren(head, rows);
    },
    // The arrow keys: at the window from sign to sign, at a building from room to room.
    arrow(key) {
      const way = key === "ArrowRight" || key === "ArrowDown" ? 1 : -1;
      if (!at) {
        const n = Math.min(ORDER.length - 1, Math.max(0, ORDER.indexOf(aimed) + way));
        aimed = ORDER[n];
        if (nav.contains(document.activeElement)) buttons[n].focus();
        aim(aimed || null);
      } else if (items.length) {
        const [dx, dz] = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[key], next = neighbour(items, held, dx, dz);
        next.element?.focus({ preventScroll: true });
        hold(next);
      }
    },
    // Enter: fly to the sign that is lit, or open what is lit. True if there was something.
    enter() { if (!at) { if (aimed) choose(aimed); return !!aimed; } if (held?.url) open(held); return !!held; },
    // The mouse has taken over from the keys.
    forget() { aimed = ""; held = null; },
    // Scrolling out at a building leads back to the window.
    out(e) { return scroll(e.deltaMode ? e.deltaY * 30 : e.deltaY, e.timeStamp) > 0; },
    show(on) { nav.hidden = list.hidden = !on; if (!on) { mark(""); aimed = ""; held = null; items = []; list.replaceChildren(); } },
  };
}
