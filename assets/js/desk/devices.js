import {
  batchParts,
  group,
  box,
  print,
  disk,
  ring,
  led,
  shadow,
  paint,
  basic,
  interactive,
  dark,
  rubber,
  steel,
  seed,
  cyl,
  texture,
  artwork,
} from "./objects.js";

// Portable receiver with a perforated grille, tuning scale and live VU meter.
export function receiver(scene) {
  const radio = interactive(group(scene, 2.14, 0, 0.43), "radio", "Radio · M");
  radio.rotation.y = -0.32;
  shadow(radio, 0, 0, 1.76, 0.94);
  const shell = paint("#684938", 0.34, 0.46);
  shell.userData.surface = "coated";
  for (const side of [-1, 1]) box(radio, side * 0.43, 0.044, 0, 0.2, 0.082, 0.334, rubber, 0.02);
  box(radio, 0, 0.379, 0, 1.197, 0.677, 0.472, shell, 0.052);
  box(radio, 0, 0.375, 0.23, 1.142, 0.612, 0.042, dark, 0.017);
  disk(radio, -0.253, 0.373, 0.263, 0.26, 0.037, rubber);
  ring(radio, -0.253, 0.373, 0.29, 0.253, 0.012, steel);
  const grille = texture(384, 384, (ctx, w, h) => {
    ctx.fillStyle = "#3e3939";
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 189, 0, Math.PI * 2);
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = "#090a0c";
    for (let y = 0; y < 39; y++)
      for (let x = 0; x < 39; x++) {
        ctx.beginPath();
        ctx.arc(x * 10 + (y % 2) * 5, y * 10, 4, 0, Math.PI * 2);
        ctx.fill();
      }
  });
  const speaker = artwork(radio, -0.253, 0.373, 0.293, 0.49, 0.49, grille);
  speaker.material.alphaTest = 0.5;
  box(radio, 0.274, 0.472, 0.261, 0.487, 0.287, 0.028, rubber, 0.01);
  print(radio, 0.257, 0.542, 0.279, 0.371, 0.088, "FM   99.7", "#ffb556", "700 66px Rajdhani");
  const amber = basic("#ff9340"),
    levels = [],
    meter = group(radio);
  for (let j = 0; j < 19; j++) {
    const x = 0.076 + j * 0.022;
    box(radio, x, 0.472, 0.281, 0.006, j % 3 ? 0.016 : 0.034, 0.008, steel);
    levels.push(box(meter, x, 0.393, 0.28, 0.015, 0.085, 0.009, amber));
  }
  for (let j = 0; j < 3; j++) {
    const x = 0.117 + j * 0.156;
    disk(radio, x, 0.209, 0.279, 0.067, 0.074, rubber);
    disk(radio, x, 0.209, 0.319, 0.05, 0.008, steel);
    box(radio, x, 0.239, 0.325, 0.009, 0.033, 0.004, dark);
  }
  cyl(radio, 0.38, 0.737, 0, 0.093, 0.066, rubber);
  cyl(radio, 0.38, 0.773, 0, 0.083, 0.013, steel);
  for (let i = 0; i < 12; i++) box(radio, -0.441 + i * 0.05, 0.717, 0, 0.022, 0.005, 0.25, rubber);
  const light = led(radio, 0.471, 0.554, 0.284, 0.012, "#ff4639");
  batchParts(radio);
  return (t, playing) => {
    levels.forEach(
      (bar, i) =>
        (bar.scale.y = playing
          ? 0.05 + 0.043 * Math.sin(t * 6 + i) * Math.cos(i * 0.23 - t * 4)
          : 0.018 + 0.014 * seed(i))
    );
    light.material.color.set(playing ? "#59ffd6" : "#ff4639");
  };
}
