// A quiet, original four-chord loop. No audio context exists before the first click.
export function radio(button) {
  let context,
    bus,
    timer,
    bar = 0,
    playing = false;
  const stations = ["Dusk Signal", "Southbound", "Hologram"];
  let station = 0,
    volume = 0.46;
  const progression = [
    [38, 57, 60, 64, 69],
    [34, 53, 57, 60, 65],
    [41, 53, 57, 60, 67],
    [36, 55, 58, 62, 67],
  ];
  function tone(midi, start, length, volume, shape = "sine", detune = 0) {
    const voice = context.createOscillator(),
      env = context.createGain();
    voice.type = shape;
    voice.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
    voice.detune.value = detune;
    const gain = env.gain;
    gain.setValueAtTime(0.0001, start);
    gain.exponentialRampToValueAtTime(volume, start + Math.min(0.55, length * 0.11));
    gain.exponentialRampToValueAtTime(0.0001, start + length);
    voice.connect(env).connect(bus);
    voice.start(start);
    voice.stop(start + length + 0.01);
  }
  function score() {
    const start = context.currentTime + 0.02;
    const chord = progression[bar++ % progression.length].map((n) => n + [0, -5, 3][station]);
    if (station === 1) for (let i = 0; i < 8; i++) tone(32, start + i * 0.5, 0.21, 0.1);
    if (station === 2)
      for (let i = 0; i < 8; i++) tone(chord[1 + (i % 4)] + 12, start + i * 0.25, 0.48, 0.04, "triangle");
    tone(chord[0], start, 5.8, 0.17);
    chord.slice(1).forEach((n, i) => {
      tone(n, start + i * 0.08, 6.5, 0.055, "triangle");
      tone(n, start + i * 0.08, 6.3, 0.04, "sine", 5);
    });
    [1, 2, 4, 3, 2, 4].forEach((i, k) => tone(chord[i] + 12, start + 0.4 + k * 0.58, 1.7, 0.038));
  }
  function stop() {
    if (!playing) return;
    playing = false;
    clearInterval(timer);
    const old = context;
    bus.gain.setTargetAtTime(0, old.currentTime, 0.055);
    setTimeout(() => old.close(), 350);
    setState();
  }
  function setState() {
    button.setAttribute("aria-pressed", playing);
    button.setAttribute("aria-label", (playing ? "Stop" : "Play") + " apartment radio");
    button.querySelector("b").textContent = playing ? "On" : "Off";
  }
  button.onclick = async () => {
    if (playing) return stop();
    try {
      context = new AudioContext();
      playing = true;
      setState();
      bus = context.createGain();
      bus.gain.value = volume;
      const filter = context.createBiquadFilter();
      filter.frequency.value = 1600;
      bus.connect(filter).connect(context.destination);
      const active = context;
      await context.resume();
      if (!playing || context !== active) return;
      score();
      timer = setInterval(score, 4000);
    } catch {
      playing = false;
      setState();
      button.querySelector("b").textContent = "Unavailable";
    }
  };
  return {
    get name() {
      return stations[station];
    },
    get playing() {
      return playing;
    },
    get volume() {
      return volume;
    },
    set volume(value) {
      volume = Math.max(0, Math.min(1, value));
      if (playing) bus.gain.setTargetAtTime(volume, context.currentTime, 0.03);
    },
    tune(direction) {
      station = (station + direction + stations.length) % stations.length;
      stop();
      bar = 0;
      button.click();
    },
    click() {
      if (playing) tone(83, context.currentTime, 0.075, 0.045, "triangle");
    },
  };
}
