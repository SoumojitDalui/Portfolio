// Route a signal through the grid. The next cell wraps at the screen edges.
export function gridRun(panel, quit) {
  panel.innerHTML =
    '<div class="bar">Signal runner <span id="score"></span></div><canvas width="520" height="260" aria-label="Collect the orange signals and avoid your own trail"></canvas><div class="line"><button>←</button><button>↑</button><button>↓</button><button>→</button><button>Play</button><button>Quit</button></div>';
  const c = panel.querySelector("canvas").getContext("2d");
  const controls = panel.querySelectorAll("button");
  const vectors = [
    [-1, 0],
    [0, -1],
    [0, 1],
    [1, 0],
  ];
  let cells,
    dir,
    next,
    goal,
    playing = false,
    lost = false;
  function reset() {
    cells = [162, 161, 160];
    dir = next = 3;
    goal = 176;
    lost = false;
  }
  function draw() {
    panel.querySelector("#score").textContent = String(cells.length - 3).padStart(3, "0");
    c.fillStyle = "#03141c";
    c.fillRect(0, 0, 520, 260);
    for (let j = 0; j < 338; j++) {
      c.fillStyle =
        j === goal ? "#ff5f32" : j === cells[0] ? "#ffec60" : cells.includes(j) ? "#45ffcb" : "#0b2830";
      c.fillRect((j % 26) * 20, Math.floor(j / 26) * 20, 18, 18);
    }
    if (!playing) {
      c.fillStyle = "#00131cf2";
      c.fillRect(0, 105, 520, 48);
      c.fillStyle = "#fff";
      c.textAlign = "center";
      c.font = "700 30px Rajdhani";
      c.fillText(lost ? "Signal lost · Play to retry" : "Use arrows or tap Play", 260, 138);
    }
    controls[4].textContent = playing ? "Pause" : "Play";
  }
  function step() {
    if (!playing) return;
    dir = next;
    const [dx, dy] = vectors[dir],
      head = cells[0];
    const cell = (((head % 26) + 26 + dx) % 26) + 26 * ((Math.floor(head / 26) + 13 + dy) % 13);
    if (cell !== goal) cells.pop();
    if (cells.includes(cell)) {
      playing = false;
      lost = true;
      draw();
      return;
    }
    cells.unshift(cell);
    if (cell === goal) {
      if (cells.length === 338) {
        playing = false;
        lost = true;
      } else while (cells.includes(goal)) goal = Math.floor(Math.random() * 338);
    }
    draw();
  }
  const timer = setInterval(step, 140);
  function control(i) {
    if (i === 5) {
      clearInterval(timer);
      quit();
      return;
    }
    if (lost) reset();
    if (i === 4) playing = !playing;
    else if (i + dir !== 3) {
      next = i;
      playing = true;
    }
    draw();
  }
  controls.forEach((b, i) => (b.onclick = () => control(i)));
  reset();
  draw();
  return {
    destroy: () => clearInterval(timer),
    key(e) {
      const i = ["arrowleft", "arrowup", "arrowdown", "arrowright", " ", "q"].indexOf(e.key.toLowerCase());
      if (i >= 0) {
        e.preventDefault();
        control(i);
      }
    },
  };
}
