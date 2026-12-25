import * as T from "../../vendor/three.js";
import {
  add,
  group,
  box,
  plane,
  artwork,
  texture,
  interactive,
  glow,
  shadow,
  paint,
  basic,
  grain,
  dark,
  rubber,
  steel,
  seed,
  cyl,
  mesh,
  tube,
  ring,
} from "./objects.js";
import { cityscape } from "./cityscape.js?v=street-4";

function wallArt(scene, x, y, flip) {
  const art = texture(512, 728, (c, w, h) => {
    const ink = flip ? "#b4eae0" : "#ffd592";
    c.fillStyle = flip ? "#17345c" : "#271434";
    c.fillRect(0, 0, w, h);
    c.fillStyle = ink;
    c.font = "700 106px Chakra";
    c.fillText(flip ? "NEURAL" : "NEW", 26, 116, 454);
    c.font = "700 36px Rajdhani";
    c.fillText(flip ? "DIGITAL     •     AUDIO" : "TRANSMISSION     09", 31, 163);
    c.fillStyle = flip ? "#29b2ab" : "#fa5430";
    c.beginPath();
    c.arc(256, 384, 192, 0, 7);
    c.fill();
    for (let i = 0; i < 24; i++) {
      const y = 382 + i * 11;
      c.fillStyle = "#251535";
      c.fillRect(20, y, 472, 1 + i * 0.39);
    }
    for (let j = 0; j < 36; j++) {
      const x = 15 + 13 * j,
        y = 600 - 80 * seed(j) - Math.abs(x - 260) * 0.067;
      c.fillStyle = "#151728";
      c.fillRect(x, y - 108 * seed(j + 13), 16, 160);
      c.fillRect(x + 3, y - 123 * seed(j + 13), 2, 85);
    }
    c.fillStyle = ink;
    c.font = "700 75px Chakra";
    c.fillText(flip ? "TOKYO" : "YORK  77", 26, 670, 458);
    c.fillRect(30, 692, 450, 4);
    grain(c, w, h, 46);
  });
  const panel = group(scene, x, y, -1.985);
  panel.rotation.z = flip ? 0.033 : -0.039;
  artwork(panel, 0, 0, 0, 1.63, 2.32, art);
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      box(panel, a * 0.766, b * 1.108, 0.006, 0.282, 0.078, 0.008, "#ccad88").rotation.z = a * b * -0.72;
}
function wood() {
  const tex = texture(2048, 512, (c, w, h) => {
    c.fillStyle = "#93583c";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 4200; i++) {
      const x = seed(i) * w * 1.4 - w * 0.4,
        y = seed(i + 4) * h;
      c.fillStyle = i % 3 ? "#251211" : "#ffd395";
      c.globalAlpha = 0.02 + seed(i + 3) * 0.12;
      c.fillRect(x, y, seed(i + 1) * 1560, 0.35 + seed(i + 8) * 2);
    }
    grain(c, w, h, 20);
  });
  tex.wrapS = T.RepeatWrapping;
  tex.repeat.set(2, 1);
  const material = paint("#fff3e8", 0.38, 0.06, { map: tex, bumpMap: tex, bumpScale: 0.022 });
  material.userData.surface = "wood";
  return material;
}
export function apartment(scene) {
  const surface = wood();
  box(scene, 0, -0.103, 0, 6.1, 0.198, 3.33, surface, 0.04);
  for (const [x, z, w, d] of [
    [-2.16, 0.05, 1.2, 1.2],
    [-1.81, 1.08, 0.78, 0.74],
    [2.14, 0.43, 1.68, 0.92],
    [0, 0, 4, 2.75],
  ]) {
    shadow(scene, x, z, w, d, 0.98, 0.006);
  }
  box(scene, 0, -0.27, 1.32, 6.1, 0.24, 0.31, "#442536", 0.02);
  box(scene, 0, -0.219, 1.472, 5.85, 0.025, 0.02, basic("#fa8052"));
  for (const x of [-2.73, 2.73]) box(scene, x, -1.41, 0, 0.17, 2.57, 2.96, dark);
  box(scene, 0, -2.8, 2.4, 20, 0.16, 9.2, surface);
  const plaster = texture(512, 512, (c, w, h) => {
    c.fillStyle = "#655460";
    c.fillRect(0, 0, w, h);
    grain(c, w, h, 29);
  });
  const wall = paint("#e7c6b2", 0.93, 0, { map: plaster, bumpMap: plaster, bumpScale: 0.047 });
  wall.userData.surface = "plaster";
  for (const x of [-6.46, 5.91]) box(scene, x, 1, -2.16, 4.84, 9, 0.29, wall);
  box(scene, 0, -1.174, -2.16, 9, 3.17, 0.29, wall);
  box(scene, 0, 5.62, -2.16, 9, 3, 0.29, wall);
  for (const s of [-1, 1]) box(scene, 7 * s, 1, 0.8, 0.2, 9, 7, wall);
  wallArt(scene, 4.53, 2.24, false);
  wallArt(scene, -5.2, 2.61, true);
  const frame = paint("#423d44", 0.3, 0.65);
  frame.userData.surface = "coated";
  for (const y of [0.451, 4.13]) {
    box(scene, -0.275, y, -1.97, 7.75, 0.173, 0.24, frame, 0.02);
    box(scene, -0.275, y, -1.839, 7.68, 0.033, 0.012, steel);
  }
  for (const x of [-4.04, 3.49, -1.15]) {
    box(scene, x, 2.29, -2, 0.159, 3.64, 0.205, frame, 0.015);
    box(scene, x + 0.04, 2.29, -1.893, 0.024, 3.64, 0.026, steel, 0.005);
    box(scene, x - 0.086, 2.29, -1.967, 0.035, 3.63, 0.096, rubber);
  }
  box(scene, -0.275, 3.47, -1.98, 7.58, 0.078, 0.136, frame, 0.012);
  box(scene, -0.28, 0.338, -1.836, 7.89, 0.132, 0.64, dark, 0.028);
  box(scene, -0.28, 0.361, -1.51, 7.72, 0.019, 0.009, basic("#ffa363"));
  for (let j = 0; j < 5; j++)
    box(scene, -0.27, 4 - 0.088 * j, -1.792, 7.84, 0.026, 0.18, "#35313c").rotation.x = -0.51;
  for (const x of [3.22, 3.27])
    tube(
      scene,
      [
        [x, 3.91, -1.66],
        [x, 2.87, -1.66],
        [x, 1.78, -1.66],
      ],
      0.006,
      "#b19b83"
    );
  cyl(scene, 3.24, 1.76, -1.66, 0.024, 0.12, dark, 0.044);
  box(scene, -1.069, 2.37, -1.844, 0.059, 0.32, 0.078, steel, 0.018);
  // The opening itself is the click target. The city beyond it is a film on a distant screen.
  interactive(
    plane(
      scene,
      -0.275,
      2.29,
      -2.04,
      7.6,
      3.7,
      basic("#000000", { transparent: true, opacity: 0, depthWrite: false })
    ),
    "window",
    "Look outside"
  );
  const city = cityscape(scene);
  const rim = add(scene, new T.DirectionalLight("#6caaff", 1.75), -2, 4, -5);
  const skyLight = add(scene, new T.HemisphereLight("#aabaff", "#ad7495", 1.1));
  add(scene, new T.PointLight("#ff633b", 8, 7, 1.7), 4.03, 2.81, -1.33);
  add(scene, new T.PointLight("#ffbb76", 6, 6, 1.8), -5.52, 2.58, -0.57);
  add(scene, new T.PointLight("#50bbff", 2.8, 5, 1.7), 1.54, 1.45, 1.93);
  add(scene, new T.PointLight("#478dff", 2, 3, 1.4), -0.24, 0.78, 1.19);
  const fill = add(scene, new T.DirectionalLight("#ffd7b2", 0.68), -2, 3, 5);
  add(scene, new T.PointLight("#ff173e", 4.1, 4.2, 1.5), 2.66, 1.16, -0.87);
  add(scene, new T.PointLight("#27b7fe", 2.2, 4.7, 1.9), -3.7, 1.66, -1.1);
  let rimLevel = 1.76,
    glint = 1;
  return {
    show: city.show,
    // Baked lighting leaves the live lights only highlights to add.
    soften(amount) {
      glint = amount;
    },
    update(light, weather, wind, effects) {
      city.update(light, weather, wind, effects);
      const day = light === "day",
        sunset = light === "twilight";
      const gain = weather === "storm" ? 0.57 : weather === "rain" ? 0.73 : 1;
      rim.color.set(day ? "#ffeac3" : sunset ? "#ff9360" : "#75bdff");
      rimLevel = (day ? 3.5 : sunset ? 2.2 : 1.76) * gain;
      skyLight.intensity = (day ? 2.1 : sunset ? 1.24 : 0.76) * glint;
      fill.intensity = (day ? 1.1 : 0.44) * glint;
    },
    frame(t, dt, camera, pixels, still) {
      const flash = city.frame(t, dt, camera, pixels, still);
      rim.intensity = (rimLevel + flash * 5) * glint;
    },
  };
}

// The lamp is a scanned model (see props.js). One page unit is a quarter metre.
export function accessories(scene, props) {
  const lamp = interactive(group(scene, -2.16, 0, 0.057), "lamp", "Toggle desk lamp");
  shadow(lamp, 0, 0, 1.3, 1);
  const red = paint("#c9481c", 0.34, 0.35);
  // The scan is a clamp-on lamp. Here it stands on a weighted base instead.
  cyl(lamp, 0, 0.032, 0, 0.3, 0.064, red, 0.33);
  cyl(lamp, 0, 0.085, 0, 0.065, 0.05, steel);
  const inner = basic("#fff4c4");
  inner.userData.layer = "lamp";
  if (props?.lamp) {
    const arm = group(lamp, 0, 0.1, 0);
    // Turned so the shade leans out over the front of the desk, above the cup.
    arm.rotation.y = 3.13;
    arm.scale.setScalar(2.5);
    for (const part of props.lamp.parts) mesh(arm, part.geometry, part.glows ? inner : props.lamp.material);
  }
  const halo = glow(lamp, 0.06, 1.6, 0.56, 2.2, 1.8, "#ff9835", 0.38);
  // The live light sits at the mouth of the scanned shade and points down its measured axis.
  const spot = add(scene, new T.SpotLight("#ffab58", 18, 5, 1.13, 0.76, 1.65), -2.118, 1.676, 0.568);
  spot.target = group(scene, -1.646, 0, 1.386);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.bias = -0.0004;
  spot.shadow.normalBias = 0.009;
  const bounce = add(scene, new T.PointLight("#ff953a", 3.8, 3.8, 1.5), -1.8, 1.1, 1);
  // A stand-in for bounced light. The bake computes the real thing, so it is left out there.
  bounce.userData.fake = true;

  // A two-position illuminated rocker at the front edge of the desk.
  const switchPlate = interactive(group(scene, 1.85, 0, 1.13), "lights", "Room lights · R");
  switchPlate.rotation.y = -0.16;
  shadow(switchPlate, 0, 0, 1, 0.74);
  box(switchPlate, 0, 0.038, 0, 0.68, 0.072, 0.39, rubber, 0.024);
  box(switchPlate, 0, 0.079, 0, 0.65, 0.034, 0.36, steel, 0.013);
  box(switchPlate, 0, 0.1, 0, 0.61, 0.022, 0.33, dark, 0.01);
  box(switchPlate, 0.074, 0.115, 0, 0.382, 0.022, 0.215, rubber, 0.01);
  const track = basic("#37f7ff");
  box(switchPlate, 0.074, 0.13, 0, 0.316, 0.01, 0.046, track);
  const thumb = group(switchPlate, 0.167, 0.14, 0);
  box(thumb, 0, 0.018, 0, 0.14, 0.07, 0.19, dark, 0.015);
  for (const x of [-0.026, 0, 0.026]) box(thumb, x, 0.054, 0, 0.009, 0.004, 0.127, steel);
  const icon = artwork(
    switchPlate,
    -0.195,
    0.114,
    0,
    0.134,
    0.134,
    texture(128, 128, (ctx) => {
      ctx.strokeStyle = "#d7ffff";
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(64, 64, 26, 0, 2 * Math.PI);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.moveTo(64 + 38 * Math.sin(a), 64 + 38 * Math.cos(a));
        ctx.lineTo(64 + 57 * Math.sin(a), 64 + 57 * Math.cos(a));
      }
      ctx.stroke();
    }),
    false
  );
  icon.material.transparent = true;
  icon.rotation.x = -Math.PI / 2;
  const cup = interactive(group(scene, -1.81, 0, 1.08), "coffee", "Toggle coffee steam");
  shadow(cup, 0, 0, 0.8, 0.66);
  const wrap = texture(1536, 640, (c, w, h) => {
    c.fillStyle = "#183c83";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#fff5de";
    c.lineWidth = 9;
    for (const y of [48, 505]) {
      for (let x = 0; x < w; x += 96) {
        c.beginPath();
        c.moveTo(x, y + 77);
        c.lineTo(x, y);
        c.lineTo(x + 72, y);
        c.lineTo(x + 72, y + 53);
        c.lineTo(x + 48, y + 53);
        c.lineTo(x + 48, y + 24);
        c.lineTo(x + 24, y + 24);
        c.lineTo(x + 24, y + 77);
        c.lineTo(x + 96, y + 77);
        c.stroke();
      }
      c.fillStyle = "#ffb43d";
      c.fillRect(0, y - 19, w, 7);
      c.fillRect(0, y + 90, w, 7);
    }
    c.textAlign = "center";
    for (const x of [384, 1152]) {
      c.fillStyle = "#fff8e9";
      c.font = "bold 69px Georgia";
      c.fillText("WE ARE HAPPY", x, 226, 512);
      c.fillText("TO SERVE YOU", x, 306, 512);
      c.strokeStyle = c.fillStyle = "#ffbe36";
      c.lineWidth = 8;
      for (const cx of [x - 135, x, x + 135]) {
        c.beginPath();
        c.ellipse(cx + 42, 406, 18, 13, 0, 0, Math.PI * 2);
        c.stroke();
        c.beginPath();
        c.arc(cx, 392, 44, 0, Math.PI);
        c.fill();
        c.fillRect(cx - 55, 439, 110, 8);
        for (const line of [-18, 0, 18]) {
          c.beginPath();
          c.moveTo(cx + line, 382);
          c.bezierCurveTo(cx + line + 20, 365, cx + line - 20, 352, cx + line, 335);
          c.stroke();
        }
      }
    }
    grain(c, w, h, 30);
  });
  const paper = paint("#fff7e2", 0.76, 0);
  const cupBody = cyl(cup, 0, 0.251, 0, 0.195, 0.48, paint("#ffffff", 0.81, 0, { map: wrap }), 0.141, true);
  cupBody.rotation.y = -Math.PI * 0.44;
  cyl(cup, 0, 0.247, 0, 0.191, 0.475, paper, 0.136, true).material.side = T.DoubleSide;
  ring(cup, 0, 0.491, 0, 0.193, 0.011, paper).rotation.x = Math.PI / 2;
  ring(cup, 0, 0.013, 0, 0.137, 0.01, paper).rotation.x = Math.PI / 2;
  const coffee = texture(512, 512, (c, w, h) => {
    const gradient = c.createRadialGradient(248, 262, 8, 256, 256, 256);
    gradient.addColorStop(0, "#110808");
    gradient.addColorStop(0.91, "#261008");
    gradient.addColorStop(0.985, "#5d2f13");
    gradient.addColorStop(1, "#200d07");
    c.fillStyle = gradient;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#ac703b";
    for (let i = 0; i < 108; i++) {
      const a = seed(i) * 1.85 + 2.15,
        r = 248 - seed(i + 13) * 9;
      c.beginPath();
      c.arc(256 + r * Math.cos(a), 256 + r * Math.sin(a), 0.6 + seed(i + 6) * 2, 0, Math.PI * 2);
      c.fill();
    }
  });
  cyl(cup, 0, 0.448, 0, 0.187, 0.004, paint("#ffffff", 0.18, 0, { map: coffee, envMapIntensity: 0.18 }));
  const steam = group(cup, 0, 0.47, 0);
  const wisps = Array.from({ length: 14 }, () => glow(steam, 0, 0, 0, 0.18, 0.26, "#ffe2bf", 0.05));
  return {
    lights(on) {
      thumb.position.x = on ? 0.167 : -0.02;
      track.color.set(on ? "#37f7ff" : "#ff5734");
    },
    coffee() {
      steam.visible = !steam.visible;
    },
    drift(t) {
      if (!steam.visible) return;
      wisps.forEach((w, i) => {
        const f = (t * 0.48 + i / wisps.length) % 1;
        w.position.set(Math.cos(6 * f - t) * 0.04 + Math.sin(i * 7) * 0.04, 0.45 * f, 0.024 * Math.cos(i));
        w.material.opacity = 0.056 * Math.sin(Math.PI * f);
      });
    },
    lamp(on = !spot.visible) {
      halo.visible = bounce.visible = spot.visible = on;
      inner.color.set(spot.visible ? "#fff4c4" : "#837764");
      return spot.visible;
    },
  };
}
