import { radio } from "../radio.js";
import { fridgePortfolio as data } from "../fridgeData.js";
import { shards } from "./display.js?v=harbor-1";
import { gridRun } from "./grid.js?v=harbor-1";

const $ = (s) => document.querySelector(s);
const numbers = (i) => String(i + 1).padStart(2, "0");
const action = (title, fn) => `<button data-do="${fn}">${title}</button>`;
const link = (title, url) => `<a href="${url}" target="_blank" rel="noreferrer">${title} ↗</a>`;
const bar = (title, sub) => `<div class="bar"><span>${title}</span><span>${sub}</span></div>`;
const links = [
  ["Email", "mailto:" + data.profile.email],
  ["GitHub", data.profile.github],
  ["Résumé", "resume.html"],
];
const degrees = data.academics.filter((a) => a.id === "ms-cs" || a.id === "btech-cse");
const courses = data.academics.filter((a) => !degrees.includes(a));
const studies = (entries) =>
  entries.map(({ label, detail }) => `<div class="study"><h3>${label}</h3><p>${detail}</p></div>`).join("");
const keys = {
  home: "",
  work: "↑ ↓ select project  ·  Enter opens repository",
  about: "↑ ↓ scroll  ·  L links  ·  Q terminal",
  online: "1–3 open link  ·  Q terminal",
  logs: "← → explore work highlights",
  console: "Type HELP for commands",
  music: "← → station  ·  ↑ ↓ volume  ·  Space pause",
  window: "Drag to look around  ·  Scroll to zoom  ·  Clock sets time and weather",
  tv: "P profile  ·  W projects  ·  C terminal",
};
const mobile = {
  home: "",
  window: "Drag to look around",
  tv: "Tap a menu item or open Terminal",
};

export function interfaceFor(go, notify) {
  const panel = $("#device"),
    sound = $("#sound"),
    audio = radio(sound);
  let page,
    index,
    record = 0,
    timer,
    game = null;
  const keyboard = () => matchMedia("(hover:hover) and (min-width:720px)").matches;
  function hints() {
    $("#keys").textContent = (keyboard() ? keys : mobile)[page] || "";
  }
  addEventListener("resize", hints);
  function work() {
    const shard = shards[index];
    panel.innerHTML = `<section><div class="line"><small>FILE ${numbers(index)} / ${shards.length}</small></div>
    <h2>${shard.title}</h2><small>${shard.stack}</small><p>${shard.detail}</p>
    <div class="line"><small>${shard.skill}</small>${link("GitHub", shard.url)}</div></section>
    <div class="catalog">${shards.map((p, i) => `<button class="entry" aria-pressed="${i === index}" data-do="shard-${i}"><span>${numbers(i)}</span>${p.title}</button>`).join("")}</div>`;
    panel.scrollTop = 0;
    const list = panel.querySelector(".catalog");
    const item = list.children[index];
    if (list.scrollHeight > list.clientHeight)
      list.scrollTop = item.offsetTop - list.offsetTop - (list.clientHeight - item.offsetHeight) / 2;
  }
  function bio() {
    panel.innerHTML = `
      <div class="identity-header"><strong>PERSONAL FILE</strong><span>NYC &nbsp; // &nbsp; 01</span></div>
      <div class="dossier">
        <figure>
          <div class="portrait">
            <img src="assets/apartment/soumojit.jpg" alt="Soumojit Dalui" />
            <div class="scanner"></div>
          </div>
          <figcaption>SD – 01 <i></i></figcaption>
        </figure>
        <section>
          <h2>Soumojit Dalui</h2>
          <div class="role">Software engineer &nbsp; / &nbsp; New York</div>
          <p>I study computer science at Stony Brook University. I build storage systems, search tools, web apps and interactive worlds in Unity.</p>
          <p>At LTIMindtree, I worked on multilingual tax software, Node.js APIs and database migrations.</p>
        </section>
      </div>`;
  }
  function directory() {
    panel.innerHTML =
      bar("CONTACT", "03") +
      `<p>${data.profile.email}</p>` +
      links.map(([k, url], i) => `<div class="entry">${link("[" + (i + 1) + "] " + k, url)}</div>`).join("") +
      '<div class="shortcuts">' +
      action("Copy email", "copy") +
      "</div>";
  }
  function logs() {
    panel.innerHTML = `
      <div class="career">
        <section>
          <div class="career-heading"><h2>Experience</h2>${link("Full résumé", data.profile.resume)}</div>
          <div class="job">
            <h3>LTIMindtree</h3><span>Jun 2021 – Oct 2024</span>
          </div>
          <p>Software Engineer · Pune, India</p>
          <div class="highlights" role="group" aria-label="LTIMindtree highlights">
            ${data.experience
              .map(
                ({ label }, i) =>
                  `<button aria-pressed="${i === record}" data-do="record-${i}">${label}</button>`
              )
              .join("")}
          </div>
          <p class="highlight" aria-live="polite">${data.experience[record].detail}</p>
          <div class="job"><h3>Minerva Technology Solutions</h3><span>Jan – May 2021</span></div>
          <p>Software Engineering Intern · Delhi, India</p>
          <div class="job"><h3>Yen Digital</h3><span>May – Jul 2019</span></div>
          <p>Software Engineering Intern · Gurugram, India</p>
        </section>
        <section>
          <div class="career-heading"><h2>Education</h2></div>
          ${studies(degrees)}
          <div class="career-heading"><h2>Coursework</h2></div>
          ${studies(courses)}
        </section>
      </div>`;
  }
  function selectHighlight(i) {
    record = (i + data.experience.length) % data.experience.length;
    const buttons = panel.querySelectorAll(".highlights button");
    buttons.forEach((button, index) => button.setAttribute("aria-pressed", index === record));
    buttons[record].focus({ preventScroll: true });
    buttons[record].scrollIntoView({ block: "nearest" });
    panel.querySelector(".highlight").textContent = data.experience[record].detail;
  }
  function music() {
    const bars = Array.from(
      { length: 42 },
      (_, j) =>
        j * 2.4 +
        "% " +
        (8 + Math.round(Math.sin(j * 0.32) * 18 + Math.cos(j * 73) * 9 + Math.sin(j * 42) * 6) + 30) +
        "%"
    ).join(",");
    panel.innerHTML =
      "<small>FM / APARTMENT RADIO</small><h2>" +
      audio.name +
      '</h2><span class="track" style="clip-path:polygon(0 100%,' +
      bars +
      ',100% 100%)"></span>' +
      '<div class="line">' +
      action("◀ Prev", "prev") +
      action(audio.playing ? "Pause" : "Play", "play") +
      action("Next ▶", "next") +
      "</div>" +
      '<label>Volume<input type="range" min="0" max="100" aria-label="Volume" value="' +
      Math.round(audio.volume * 100) +
      '"></label>';
    panel.querySelector("input").oninput = (e) => {
      audio.volume = e.target.value / 100;
    };
  }
  sound.addEventListener("click", () => {
    if (page === "music") music();
  });
  function prompt(message = "Type HELP for commands or choose a shortcut.") {
    panel.innerHTML =
      bar("COMMAND LINE", "ONLINE") +
      '<pre></pre><form id="command"><span>NYC ~ $</span><input placeholder="Enter command" aria-label="Terminal command" autocomplete="off" spellcheck="false" maxlength="64"><button aria-label="Execute command">↵</button></form>' +
      '<div class="shortcuts">' +
      ["HELP", "FILES", "RUN", "CITY", "MUSIC"].map((k) => action(k, k.toLowerCase())).join("") +
      "</div>";
    panel.querySelector("pre").textContent = message;
    const input = panel.querySelector("input");
    if (keyboard()) input.focus({ preventScroll: true });
    $("#command").onsubmit = (e) => {
      e.preventDefault();
      command(input.value);
    };
  }
  function command(raw) {
    const cmd = raw.trim().toLowerCase().replace(/["']/g, "");
    const routes = {
      home: "tv",
      profile: "about",
      projects: "work",
      career: "logs",
      contact: "online",
      terminal: "console",
    };
    if (Object.hasOwn(routes, cmd)) return go(routes[cmd]);
    if (cmd === "help" || cmd === "?")
      return prompt(
        "PROFILE  PROJECTS  CAREER  CONTACT  HOME\nFILES   RUN 07   MUSIC  CITY\nSNAKE   OPTIONS  CLEAR  EXIT"
      );
    if (cmd === "files") {
      prompt("Project directory · RUN 01–" + numbers(shards.length));
      const list = document.createElement("div");
      list.innerHTML = shards
        .map((s, i) => action(numbers(i) + " " + s.title, "shard-" + i) + "<br>")
        .join("");
      panel.append(list);
      return;
    }
    if (/^run \d+$/.test(cmd) && shards[Number(cmd.slice(4)) - 1])
      return go("shard-" + (Number(cmd.slice(4)) - 1));
    if (["snake", "run snake", "run"].includes(cmd)) {
      game = gridRun(panel, () => {
        game = null;
        prompt();
      });
      return;
    }
    if (cmd === "clear" || cmd === "cls") return prompt("");
    if (cmd === "options") {
      prompt();
      $("#info").click();
      return;
    }
    if (cmd === "city" || cmd === "demo") return go("window");
    if (cmd === "exit" || cmd === "q") return go("home");
    if (Object.hasOwn(keys, cmd)) return go(cmd);
    prompt("Unknown command. Type HELP.");
  }
  function act(id) {
    audio.click();
    if (id === "copy") {
      navigator.clipboard?.writeText(data.profile.email).then(
        () => notify("Email copied"),
        () => notify(data.profile.email)
      );
      return;
    }
    if (id.startsWith("record-")) return selectHighlight(Number(id.slice(7)));
    if (id === "next" || id === "prev") return audio.tune(id === "next" ? 1 : -1);
    if (id === "play") return sound.click();
    if (["run", "help", "files", "city"].includes(id)) return command(id);
    go(id);
  }
  panel.onclick = (e) => {
    const b = e.target.closest("[data-do]");
    if (b) {
      e.preventDefault();
      act(b.dataset.do);
    }
  };
  function key(e) {
    if (e.target.closest("#tabs")) return false;
    const k = e.key.toLowerCase();
    if (page === "console") {
      if (game) {
        game.key(e);
        return true;
      }
      if (/^f[1-5]$/.test(k)) {
        e.preventDefault();
        command(["help", "files", "run", "city", "music"][Number(k.slice(1)) - 1]);
        return true;
      }
      if (panel.querySelector("input") === e.target) return true;
    }
    if (page === "online" && !panel.hidden) {
      if (/^[1-3]$/.test(k)) {
        panel.querySelectorAll("a")[Number(k) - 1].click();
        return true;
      }
      if (k === "l") {
        directory();
        return true;
      }
    }
    if (["online", "about"].includes(page) && k === "q") {
      go("console");
      return true;
    }
    if (page === "about") {
      if (k === "l") {
        go("online");
        return true;
      }
      if (["arrowdown", "arrowup", " "].includes(k)) {
        e.preventDefault();
        panel.scrollBy(0, k === " " ? panel.clientHeight * 0.7 : k === "arrowup" ? -60 : 60);
        return true;
      }
    }
    const step = { arrowleft: -1, arrowright: 1, arrowup: -1, arrowdown: 1 }[k];
    if (panel.hidden) return false;
    if (k === "enter" && e.target.matches("button,a,input")) return false;
    if (page === "work" && (step || k === "enter")) {
      e.preventDefault();
      if (step) go("shard-" + ((index + step + shards.length) % shards.length));
      else panel.querySelector("a").click();
      return true;
    }
    if (page === "logs" && (k === "arrowleft" || k === "arrowright")) {
      e.preventDefault();
      selectHighlight(record + step);
      return true;
    }
    if (page === "music" && (step || k === " ")) {
      e.preventDefault();
      if (k === " ") sound.click();
      else if (k === "arrowleft" || k === "arrowright") audio.tune(step);
      else {
        audio.volume -= step * 0.1;
        music();
      }
      return true;
    }
    return false;
  }
  function show(next, i, animate) {
    clearTimeout(timer);
    game?.destroy();
    game = null;
    index = i;
    page = next;
    hints();
    const pc = ["console", "online", "about"].includes(page);
    const render = { about: bio, online: directory, console: prompt, work, logs, music }[page];
    panel.hidden = true;
    panel.replaceChildren();
    panel.setAttribute("aria-label", $("#tabs [aria-current]")?.textContent || page);
    panel.dataset.kind = pc ? "pc" : page;
    panel.dataset.page = page;
    if (!render) return;
    if (animate && page === "music") panel.classList.add("rise");
    const reveal = () => {
      panel.hidden = false;
      render();
      panel.scrollTop = 0;
      if (page !== "console") panel.focus({ preventScroll: true });
    };
    if (animate) timer = setTimeout(reveal, page === "music" ? 180 : 785);
    else reveal();
  }
  return { show, key, click: audio.click };
}
