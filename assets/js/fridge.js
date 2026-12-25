import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

import { fridgePortfolio } from "./fridgeData.js?v=fridge-4";
import {
  fittedScale,
  foodKind,
  groundedLocalPosition,
  plateRadius,
  slotLimits
} from "./foodPlacement.js?v=fridge-3";
import {
  FRIDGE,
  cavity,
  columnIndexFor,
  doorPanelLocal,
  doorPivot,
  doorSize,
  drawerLayout,
  drawerRegion,
  floorY,
  fridgeBounds,
  projectSlot,
  shelfTops,
  wallZ
} from "./fridgeLayout.js?v=fridge-3";
import { createMiniGameController, loadScores } from "./miniGames.js?v=fridge-1";

const canvas = document.querySelector("#fridge-scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xc5cec8);
scene.fog = new THREE.Fog(0xc5cec8, 14, 32);

const body = fridgeBounds();
const inner = cavity();
const baseViews = {
  closed: {
    position: new THREE.Vector3(3.55, 0.95, 5.35),
    target: new THREE.Vector3(0, body.centerY * 0.12, body.frontZ * 0.35),
    halfWidth: 1.7
  },
  open: {
    position: new THREE.Vector3(0.35, 0.15, 6.85),
    target: new THREE.Vector3(0.05, -0.05, 0.08),
    halfWidth: 1.95
  }
};
const closedView = { position: new THREE.Vector3(), target: baseViews.closed.target.clone() };
const openView = { position: new THREE.Vector3(), target: baseViews.open.target.clone() };
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);

// Pull the camera back on narrow screens so the whole fridge stays in frame.
function fitViewsToAspect() {
  const halfTan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  [[closedView, baseViews.closed], [openView, baseViews.open]].forEach(([view, base]) => {
    const direction = base.position.clone().sub(base.target);
    const baseDistance = direction.length();
    const neededDistance = base.halfWidth / (halfTan * camera.aspect);
    direction.normalize().multiplyScalar(Math.max(baseDistance, neededDistance));
    view.position.copy(base.target).add(direction);
  });
}

fitViewsToAspect();
camera.position.copy(closedView.position);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(closedView.target);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 3.6;
controls.maxDistance = 15;
controls.minPolarAngle = 0.7;
controls.maxPolarAngle = 1.68;

const materials = {
  shell: new THREE.MeshStandardMaterial({ color: 0xe7ece8, roughness: 0.42, metalness: 0.22 }),
  shellEdge: new THREE.MeshStandardMaterial({ color: 0x9aa7a4, roughness: 0.38, metalness: 0.55 }),
  interior: new THREE.MeshStandardMaterial({ color: 0xf3eee4, roughness: 0.84 }),
  interiorDark: new THREE.MeshStandardMaterial({ color: 0xc5d0cb, roughness: 0.7 }),
  glass: new THREE.MeshStandardMaterial({
    color: 0xd5ecea,
    roughness: 0.1,
    metalness: 0.04,
    transparent: true,
    opacity: 0.32
  }),
  drawer: new THREE.MeshStandardMaterial({ color: 0xd7e7e1, roughness: 0.34, transparent: true, opacity: 0.72 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x2a3235, roughness: 0.74 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x2c3335, roughness: 0.9 }),
  metal: new THREE.MeshStandardMaterial({ color: 0xb7bebb, roughness: 0.3, metalness: 0.78 }),
  white: new THREE.MeshStandardMaterial({ color: 0xf6f1e4, roughness: 0.78 }),
  paper: new THREE.MeshStandardMaterial({ color: 0xf3e7c6, roughness: 0.86 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x477d4f, roughness: 0.82 }),
  carrot: new THREE.MeshStandardMaterial({ color: 0xe47e32, roughness: 0.82 }),
  broccoli: new THREE.MeshStandardMaterial({ color: 0x41744a, roughness: 0.9 }),
  apple: new THREE.MeshStandardMaterial({ color: 0xc94d3e, roughness: 0.66 }),
  orange: new THREE.MeshStandardMaterial({ color: 0xe69034, roughness: 0.82 }),
  grape: new THREE.MeshStandardMaterial({ color: 0x765184, roughness: 0.7 })
};

const interactive = [];
const clock = new THREE.Clock();
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2(2, 2);
const foodLoader = new GLTFLoader();
const foodModelCache = new Map();
const fridge = new THREE.Group();
scene.add(fridge);

let doorOpen = false;
let viewFraming = 0;
let hovered = null;
let pointerStart = null;
let leaderboardTexture = null;
let userInteracted = false;

const sceneHint = document.querySelector("#scene-hint");
const infoPanel = document.querySelector("#info-panel");
const panelKicker = document.querySelector("#panel-kicker");
const panelTitle = document.querySelector("#panel-title");
const panelContent = document.querySelector("#panel-content");
const panelActions = document.querySelector("#panel-actions");

const miniGames = createMiniGameController({
  panel: document.querySelector("#game-panel"),
  canvas: document.querySelector("#game-canvas"),
  title: document.querySelector("#game-title"),
  kicker: document.querySelector("#game-kicker"),
  score: document.querySelector("#game-score"),
  instruction: document.querySelector("#game-instruction"),
  closeButton: document.querySelector("#close-game"),
  onScoresChanged: updateLeaderboard
});

function addMesh(geometry, material, position, parent = fridge, { castShadow = true, receiveShadow = true } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(position);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

function addBox(width, height, depth, material, position, parent = fridge, options = {}) {
  const radius = Math.min(options.radius ?? FRIDGE.radius, width, height, depth) / 2;
  const geometry = options.rounded
    ? new RoundedBoxGeometry(width, height, depth, 4, radius)
    : new THREE.BoxGeometry(width, height, depth);
  return addMesh(geometry, material, position, parent, options);
}

// Deterministic pseudo-random wobble so the clutter looks lived-in but never shifts between visits.
function scatter(index, salt) {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return (value - Math.floor(value)) * 2 - 1;
}

function makeInteractive(object, action, hint, { pulse = true } = {}) {
  object.userData.action = action;
  object.userData.hint = hint;
  object.userData.pulse = pulse;
  interactive.push(object);
  return object;
}

function wrapText(context, text, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = "";
  words.forEach((word) => {
    const candidate = line ? `${line} ${word}` : word;
    if (context.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  });
  if (line) lines.push(line);
  return lines;
}

const LABEL_RESOLUTION = 2;

function createCanvasLabel({ width = 512, height = 256, background = "#fff0a8", color = "#263238", title, lines = [], align = "left" }) {
  const labelCanvas = document.createElement("canvas");
  labelCanvas.width = width * LABEL_RESOLUTION;
  labelCanvas.height = height * LABEL_RESOLUTION;
  const context = labelCanvas.getContext("2d");
  context.scale(LABEL_RESOLUTION, LABEL_RESOLUTION);
  const texture = new THREE.CanvasTexture(labelCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();

  function draw(nextTitle = title, nextLines = lines) {
    context.clearRect(0, 0, width, height);
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);
    context.fillStyle = "rgba(44,49,49,0.08)";
    for (let y = 18; y < height; y += 28) context.fillRect(0, y, width, 1);
    context.textAlign = align;
    context.textBaseline = "top";
    const x = align === "center" ? width / 2 : 42;
    context.fillStyle = color;
    context.font = `800 ${Math.round(height * 0.17)}px system-ui`;
    wrapText(context, nextTitle, width - 84).slice(0, 2).forEach((line, index) => {
      context.fillText(line, x, 32 + index * height * 0.17);
    });
    context.font = `600 ${Math.round(height * 0.1)}px system-ui`;
    nextLines.slice(0, 4).forEach((line, index) => {
      context.fillText(line, x, height * 0.52 + index * height * 0.12);
    });
    texture.needsUpdate = true;
  }

  draw();
  return { texture, draw };
}

function createLabelPlane(options, size, position, parent, action, hint, extra = {}) {
  const label = createCanvasLabel(options);
  if (extra.backing !== false) {
    addBox(size.x + 0.03, size.y + 0.03, 0.024, materials.paper, position.clone().add(new THREE.Vector3(0, 0, extra.backingZ ?? -0.014)), parent, { castShadow: false });
  }
  const plane = addMesh(
    new THREE.PlaneGeometry(size.x, size.y),
    new THREE.MeshStandardMaterial({ map: label.texture, roughness: 0.86, side: THREE.DoubleSide }),
    position,
    parent,
    { castShadow: false }
  );
  if (extra.rotationY) plane.rotation.y = extra.rotationY;
  if (action) makeInteractive(plane, action, hint, { pulse: extra.pulse ?? true });
  return { plane, label };
}

function addMagnet(parent, position, color, action, hint) {
  const magnet = addMesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.028, 24),
    new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.38 }),
    position,
    parent
  );
  magnet.rotation.x = Math.PI / 2;
  if (action) makeInteractive(magnet, action, hint);
  return magnet;
}

function addRoom() {
  const floor = addMesh(
    new THREE.PlaneGeometry(36, 36),
    new THREE.MeshStandardMaterial({ color: 0xa66d4f, roughness: 0.92 }),
    new THREE.Vector3(0, floorY(), 0),
    scene
  );
  floor.rotation.x = -Math.PI / 2;
  const wall = addMesh(
    new THREE.PlaneGeometry(36, 16),
    new THREE.MeshStandardMaterial({ color: 0xc6d0c9, roughness: 0.9 }),
    new THREE.Vector3(0, 4.6, wallZ()),
    scene,
    { castShadow: false }
  );
  wall.receiveShadow = true;
  addBox(36, 0.16, 0.1, materials.white, new THREE.Vector3(0, floorY() + 0.08, wallZ() + 0.12), scene, { castShadow: false });

  for (let index = 0; index < 5; index += 1) {
    const tile = addBox(
      2.5,
      0.025,
      5,
      new THREE.MeshStandardMaterial({ color: index % 2 ? 0x9b6146 : 0xb57959, roughness: 0.94 }),
      new THREE.Vector3((index - 2) * 2.5, floorY() + 0.01, 1.15),
      scene,
      { castShadow: false }
    );
    tile.receiveShadow = true;
  }
}

function addFridgeCase() {
  const wall = FRIDGE.wall;
  const sideHeight = FRIDGE.height - wall * 2;
  const innerWidth = FRIDGE.width - wall * 2;
  const innerDepth = FRIDGE.depth - wall;

  addBox(FRIDGE.width, wall, FRIDGE.depth, materials.shell, new THREE.Vector3(0, body.topY - wall / 2, body.centerZ), fridge, { rounded: true });
  addBox(FRIDGE.width, wall, FRIDGE.depth, materials.shell, new THREE.Vector3(0, body.bottomY + wall / 2, body.centerZ), fridge, { rounded: true });
  addBox(wall, sideHeight, FRIDGE.depth, materials.shell, new THREE.Vector3(body.leftX + wall / 2, body.centerY, body.centerZ), fridge, { rounded: true });
  addBox(wall, sideHeight, FRIDGE.depth, materials.shell, new THREE.Vector3(body.rightX - wall / 2, body.centerY, body.centerZ), fridge, { rounded: true });
  addBox(innerWidth, sideHeight, wall, materials.shell, new THREE.Vector3(0, body.centerY, body.backZ + wall / 2), fridge, { rounded: true });

  const liner = 0.018;
  const linerHeight = inner.topY - inner.bottomY;
  const linerDepth = inner.frontZ - inner.backZ - 0.05;
  addBox(innerWidth - 0.02, linerHeight, liner, materials.interior, new THREE.Vector3(0, body.centerY, inner.backZ + liner / 2));
  addBox(liner, linerHeight, linerDepth, materials.interior, new THREE.Vector3(inner.leftX + liner / 2, body.centerY, inner.backZ + linerDepth / 2 + 0.02));
  addBox(liner, linerHeight, linerDepth, materials.interior, new THREE.Vector3(inner.rightX - liner / 2, body.centerY, inner.backZ + linerDepth / 2 + 0.02));
  addBox(innerWidth - 0.02, liner, linerDepth, materials.interior, new THREE.Vector3(0, inner.topY - liner / 2, inner.backZ + linerDepth / 2 + 0.02));
  addBox(innerWidth - 0.02, liner, linerDepth, materials.interior, new THREE.Vector3(0, inner.bottomY + liner / 2, inner.backZ + linerDepth / 2 + 0.02));

  addBox(FRIDGE.width - 0.08, FRIDGE.kickHeight - 0.02, 0.07, materials.dark, new THREE.Vector3(0, body.bottomY + FRIDGE.kickHeight / 2, body.frontZ + 0.01), fridge, { rounded: true, radius: 0.02 });

  const footOffsetX = FRIDGE.width / 2 - 0.16;
  const footOffsetZ = FRIDGE.depth / 2 - 0.16;
  [
    [-footOffsetX, -footOffsetZ],
    [footOffsetX, -footOffsetZ],
    [-footOffsetX, footOffsetZ],
    [footOffsetX, footOffsetZ]
  ].forEach(([x, z]) => {
    addMesh(
      new THREE.CylinderGeometry(0.05, 0.06, 0.06, 12),
      materials.dark,
      new THREE.Vector3(x, floorY() + 0.03, body.centerZ + z)
    );
  });

  const shelfWidth = innerWidth - 0.06;
  const shelfDepth = (inner.frontZ - inner.backZ) * 0.72;
  const shelfZ = inner.backZ + 0.05 + shelfDepth / 2;
  shelfTops().forEach((top) => {
    addBox(shelfWidth, FRIDGE.shelfThickness, shelfDepth, materials.glass, new THREE.Vector3(0, top - FRIDGE.shelfThickness / 2, shelfZ));
    addBox(shelfWidth, 0.018, 0.03, materials.interiorDark, new THREE.Vector3(0, top - 0.012, shelfZ + shelfDepth / 2 - 0.01));
  });

  const drawers = drawerRegion();
  addBox(shelfWidth, 0.05, shelfDepth, materials.interiorDark, new THREE.Vector3(0, drawers.topY + 0.02, shelfZ));
  addBox(shelfWidth * 0.62, 0.016, 0.1, new THREE.MeshStandardMaterial({ color: 0xfff4cf, emissive: 0xfff1c2, emissiveIntensity: 0.7, roughness: 0.4 }), new THREE.Vector3(0, inner.topY - 0.04, shelfZ + 0.08), fridge, { castShadow: false });
}

function addVegetable(group, position, kind, scale = 1) {
  if (kind === "carrot") {
    const carrot = addMesh(new THREE.ConeGeometry(0.07 * scale, 0.36 * scale, 12), materials.carrot, position, group);
    carrot.rotation.z = Math.PI * 0.5;
    const leaf = addMesh(new THREE.ConeGeometry(0.07 * scale, 0.16 * scale, 8), materials.leaf, position.clone().add(new THREE.Vector3(-0.22 * scale, 0.02 * scale, 0)), group);
    leaf.rotation.z = -Math.PI * 0.5;
  } else if (kind === "broccoli") {
    addMesh(new THREE.CylinderGeometry(0.045 * scale, 0.06 * scale, 0.22 * scale, 10), materials.leaf, position, group);
    for (let index = 0; index < 5; index += 1) {
      addMesh(
        new THREE.SphereGeometry(0.09 * scale, 12, 8),
        materials.broccoli,
        position.clone().add(new THREE.Vector3((index - 2) * 0.045 * scale, 0.14 * scale + Math.abs(index - 2) * -0.015, 0)),
        group
      );
    }
  } else {
    const pepper = addMesh(new THREE.SphereGeometry(0.12 * scale, 16, 12), new THREE.MeshStandardMaterial({ color: 0xc84d3f, roughness: 0.76 }), position, group);
    pepper.scale.set(1, 0.88, 0.86);
    addMesh(new THREE.CylinderGeometry(0.018, 0.024, 0.07, 8), materials.leaf, position.clone().add(new THREE.Vector3(0, 0.13 * scale, 0)), group);
  }
}

function addFruit(group, position, kind, scale = 1) {
  const material = kind === "orange" ? materials.orange : kind === "grape" ? materials.grape : materials.apple;
  if (kind === "grape") {
    for (let index = 0; index < 9; index += 1) {
      const row = Math.floor(index / 3);
      addMesh(
        new THREE.SphereGeometry(0.045 * scale, 12, 8),
        material,
        position.clone().add(new THREE.Vector3((index % 3 - 1) * 0.07 * scale, -row * 0.055 * scale, 0)),
        group
      );
    }
  } else {
    const fruit = addMesh(new THREE.SphereGeometry(0.12 * scale, 18, 12), material, position, group);
    fruit.scale.set(0.94, 1, 0.94);
    addMesh(new THREE.CylinderGeometry(0.014, 0.018, 0.07, 8), materials.dark, position.clone().add(new THREE.Vector3(0, 0.13 * scale, 0)), group);
  }
}

function addDrawers() {
  const layout = drawerLayout();
  const drawers = [
    { x: layout.xs[0], type: "veggie", title: "WORK VEG", subtitle: "technical experience" },
    { x: layout.xs[1], type: "fruit", title: "ACADEMIC FRUIT", subtitle: "degrees + certificates" }
  ];

  drawers.forEach((drawerData, drawerIndex) => {
    const group = new THREE.Group();
    group.position.set(drawerData.x, layout.centerY, layout.closedZ);
    group.userData.closedZ = layout.closedZ;
    group.userData.openZ = layout.openZ;
    group.userData.open = false;
    fridge.add(group);

    addBox(layout.width, 0.05, layout.depth, materials.interiorDark, new THREE.Vector3(0, -layout.height / 2 + 0.025, 0), group, { rounded: true, radius: 0.02 });
    addBox(0.04, layout.height, layout.depth, materials.interiorDark, new THREE.Vector3(-layout.width / 2 + 0.02, 0, 0), group);
    addBox(0.04, layout.height, layout.depth, materials.interiorDark, new THREE.Vector3(layout.width / 2 - 0.02, 0, 0), group);
    addBox(layout.width, layout.height, 0.04, materials.interiorDark, new THREE.Vector3(0, 0, -layout.depth / 2 + 0.02), group);
    const front = addBox(layout.width + 0.02, layout.height - 0.04, 0.05, materials.drawer, new THREE.Vector3(0, 0, layout.depth / 2 - 0.01), group, { rounded: true, radius: 0.02 });
    makeInteractive(front, { type: "drawer", drawer: drawerData.type, group }, `Pull ${drawerData.title.toLowerCase()} drawer`, { pulse: false });
    addMesh(new THREE.CapsuleGeometry(0.025, 0.28, 6, 12), materials.metal, new THREE.Vector3(0, 0.02, layout.depth / 2 + 0.04), group);

    createLabelPlane(
      { width: 480, height: 190, background: drawerData.type === "fruit" ? "#f4d4a0" : "#c9dfaa", title: drawerData.title, lines: [drawerData.subtitle], align: "center" },
      new THREE.Vector2(layout.width - 0.18, 0.28),
      new THREE.Vector3(0, -0.02, layout.depth / 2 + 0.03),
      group,
      { type: "drawer", drawer: drawerData.type, group },
      `Pull ${drawerData.title.toLowerCase()} drawer`,
      { pulse: false }
    );

    const floorYLocal = -layout.height / 2 + 0.1;
    if (drawerIndex === 0) {
      addVegetable(group, new THREE.Vector3(-0.22, floorYLocal, 0.08), "carrot", 0.9);
      addVegetable(group, new THREE.Vector3(-0.3, floorYLocal + 0.04, -0.14), "carrot", 0.78);
      addVegetable(group, new THREE.Vector3(0.14, floorYLocal + 0.08, -0.06), "broccoli", 0.85);
      addVegetable(group, new THREE.Vector3(0.28, floorYLocal + 0.06, 0.18), "pepper", 0.82);
      addVegetable(group, new THREE.Vector3(0.02, floorYLocal + 0.06, 0.22), "pepper", 0.7);
    } else {
      addFruit(group, new THREE.Vector3(-0.22, floorYLocal + 0.06, 0.06), "apple", 0.9);
      addFruit(group, new THREE.Vector3(-0.32, floorYLocal + 0.06, -0.18), "orange", 0.78);
      addFruit(group, new THREE.Vector3(0.18, floorYLocal + 0.06, 0.12), "orange", 0.86);
      addFruit(group, new THREE.Vector3(0.34, floorYLocal + 0.06, -0.1), "apple", 0.74);
      addFruit(group, new THREE.Vector3(0.16, floorYLocal + 0.16, -0.16), "grape", 0.9);
    }
  });
}

function largestMeshBounds(object) {
  const box = new THREE.Box3();
  let best = null;
  let bestVolume = 0;
  object.traverse((child) => {
    if (!child.isMesh) return;
    box.setFromObject(child);
    const size = box.getSize(new THREE.Vector3());
    const volume = size.x * size.y * size.z;
    if (volume > bestVolume) {
      bestVolume = volume;
      best = box.clone();
    }
  });
  return best;
}

function loadFoodModel(modelName) {
  if (!foodModelCache.has(modelName)) {
    foodModelCache.set(modelName, foodLoader.loadAsync(`assets/models/food/${modelName}.glb`));
  }
  return foodModelCache.get(modelName);
}

async function populateFoodModel(group, project, slot, plateTop) {
  try {
    const gltf = await loadFoodModel(project.foodModel);
    const model = gltf.scene.clone(true);
    model.rotation.y = slot.yaw;
    model.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    model.scale.setScalar(fittedScale(size, slotLimits(foodKind(project.foodModel))));
    model.updateMatrixWorld(true);

    bounds.setFromObject(model);
    const visual = largestMeshBounds(model) || bounds;
    const position = groundedLocalPosition(bounds, plateTop, 0, 0, 0.008);
    position.x = 0 - (visual.min.x + visual.max.x) / 2;
    position.z = 0 - (visual.min.z + visual.max.z) / 2;
    model.position.set(position.x, position.y, position.z);

    model.traverse((child) => {
      if (!child.isMesh) return;
      child.castShadow = true;
      child.receiveShadow = true;
    });
    group.add(model);
  } catch (error) {
    console.warn(`Unable to load food model: ${project.foodModel}`, error);
  }
}

function addProjectContainer(project, shelf, shelfIndex, columnIndex) {
  const slot = projectSlot(shelfIndex, columnIndex);
  const kind = foodKind(project.foodModel);
  const seed = shelfIndex * 3 + columnIndex;
  const group = new THREE.Group();
  group.position.set(slot.x + scatter(seed, 1) * 0.055, 0, slot.z + scatter(seed, 2) * 0.07);
  group.rotation.y = scatter(seed, 3) * 0.14;
  fridge.add(group);

  const plate = addMesh(
    new THREE.CylinderGeometry(plateRadius(kind), plateRadius(kind) + 0.012, 0.014, 28),
    materials.white,
    new THREE.Vector3(0, slot.shelfTop + 0.007, 0),
    group,
    { castShadow: false }
  );
  const plateTop = slot.shelfTop + 0.014;
  const hitHeight = kind === "bite" ? 0.28 : 0.42;
  const hitTarget = addBox(
    kind === "bite" ? 0.38 : 0.56,
    hitHeight,
    kind === "bite" ? 0.38 : 0.5,
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    new THREE.Vector3(0, plateTop + hitHeight / 2, 0),
    group,
    { castShadow: false, receiveShadow: false }
  );
  makeInteractive(hitTarget, { type: "project", project, shelf }, `Inspect ${project.label}`);
  const tag = createLabelPlane(
    { width: 520, height: 160, background: "#f6efdb", title: project.label, lines: [project.stack], align: "center" },
    new THREE.Vector2(0.52, 0.16),
    new THREE.Vector3(0, slot.shelfTop + 0.075, 0.4),
    group,
    { type: "project", project, shelf },
    `Inspect ${project.label}`,
    { backing: false }
  );
  tag.plane.rotation.x = -0.18 + scatter(seed, 4) * 0.05;
  tag.plane.rotation.z = scatter(seed, 5) * 0.045;
  populateFoodModel(group, project, slot, plateTop);
  return plate;
}

function bayLabelY(shelfIndex) {
  const tops = shelfTops();
  const ceiling = shelfIndex === 0 ? inner.topY : tops[shelfIndex - 1];
  return tops[shelfIndex] + (ceiling - tops[shelfIndex]) * 0.7;
}

function addProjectShelves() {
  fridgePortfolio.shelves.forEach((shelf, shelfIndex) => {
    const banner = createLabelPlane(
      { width: 640, height: 170, background: shelf.color, color: "#ffffff", title: shelf.domain, lines: [shelf.cuisine], align: "center" },
      new THREE.Vector2(1.34, 0.29),
      new THREE.Vector3(scatter(shelfIndex, 7) * 0.05, bayLabelY(shelfIndex), inner.backZ + 0.03),
      fridge,
      null,
      null,
      { backing: false }
    );
    banner.plane.rotation.z = scatter(shelfIndex, 8) * 0.022;
    shelf.projects.forEach((project, index) => {
      addProjectContainer(project, shelf, shelfIndex, columnIndexFor(shelf.projects.length, index));
    });
  });
}

function addBottleProp(parent, x, base, z, color, height = 0.3, radius = 0.065) {
  const group = new THREE.Group();
  group.position.set(x, base, z);
  parent.add(group);
  addMesh(new THREE.CylinderGeometry(radius, radius * 1.05, height, 14), new THREE.MeshStandardMaterial({ color, roughness: 0.45 }), new THREE.Vector3(0, height / 2, 0), group);
  addMesh(new THREE.CylinderGeometry(radius * 0.42, radius * 0.55, 0.07, 12), materials.white, new THREE.Vector3(0, height + 0.035, 0), group);
  return group;
}

function addClutter() {
  const tops = shelfTops();
  const lid = new THREE.MeshStandardMaterial({ color: 0xd8d2c2, roughness: 0.5 });
  const tub = new THREE.MeshStandardMaterial({ color: 0xdfe9e4, roughness: 0.3, transparent: true, opacity: 0.55 });
  const wrap = new THREE.MeshStandardMaterial({ color: 0xe8f2f0, roughness: 0.15, transparent: true, opacity: 0.35 });

  const jar = (x, top, z, color, radius = 0.095, height = 0.2, lean = 0) => {
    const group = new THREE.Group();
    group.position.set(x, top + height / 2, z);
    group.rotation.y = lean * 4;
    group.rotation.z = lean * 0.06;
    fridge.add(group);
    addMesh(new THREE.CylinderGeometry(radius, radius, height, 16), new THREE.MeshStandardMaterial({ color, roughness: 0.55 }), new THREE.Vector3(0, 0, 0), group);
    addMesh(new THREE.CylinderGeometry(radius * 0.82, radius * 0.82, 0.045, 16), lid, new THREE.Vector3(0, height / 2 + 0.02, 0), group);
  };

  const carton = (x, top, z, color) => {
    const group = new THREE.Group();
    group.position.set(x, top, z);
    group.rotation.y = 0.35;
    fridge.add(group);
    addBox(0.26, 0.5, 0.26, new THREE.MeshStandardMaterial({ color, roughness: 0.7 }), new THREE.Vector3(0, 0.25, 0), group, { rounded: true, radius: 0.015 });
    const roof = addMesh(new THREE.CylinderGeometry(0.02, 0.185, 0.14, 4), new THREE.MeshStandardMaterial({ color, roughness: 0.7 }), new THREE.Vector3(0, 0.57, 0), group);
    roof.rotation.y = Math.PI / 4;
  };

  const tupperware = (x, top, z, count) => {
    for (let index = 0; index < count; index += 1) {
      const wobble = scatter(index, 9) * 0.03;
      addBox(0.32, 0.13, 0.26, tub, new THREE.Vector3(x + wobble, top + 0.065 + index * 0.15, z - wobble), fridge, { rounded: true, radius: 0.02 });
      addBox(0.34, 0.025, 0.28, new THREE.MeshStandardMaterial({ color: 0x4f81a0, roughness: 0.6 }), new THREE.Vector3(x + wobble, top + 0.145 + index * 0.15, z - wobble), fridge);
    }
  };

  const leftovers = (x, top, z) => {
    const bowl = addMesh(new THREE.SphereGeometry(0.15, 18, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), materials.white, new THREE.Vector3(x, top + 0.15, z), fridge);
    bowl.scale.y = 0.85;
    addMesh(new THREE.CylinderGeometry(0.15, 0.15, 0.012, 18), wrap, new THREE.Vector3(x, top + 0.155, z), fridge, { castShadow: false });
  };

  const eggs = (x, top, z) => {
    addBox(0.3, 0.035, 0.15, materials.paper, new THREE.Vector3(x, top + 0.018, z), fridge);
    for (let index = 0; index < 3; index += 1) {
      const egg = addMesh(new THREE.SphereGeometry(0.045, 12, 10), materials.white, new THREE.Vector3(x - 0.09 + index * 0.09, top + 0.075, z), fridge);
      egg.scale.y = 1.25;
    }
  };

  carton(-1.0, tops[0], -0.42, 0xeae4d2);
  jar(0.99, tops[0], -0.3, 0xc9803a, 0.095, 0.2, 0.4);
  eggs(0.92, tops[0], 0.05);

  tupperware(-1.0, tops[1], -0.38, 2);
  jar(0.98, tops[1], -0.05, 0xb2372b, 0.07, 0.24, -0.3);

  addBottleProp(fridge, -0.98, tops[2], -0.2, 0xc03526, 0.3);
  addBottleProp(fridge, -1.06, tops[2], 0.05, 0xdca42c, 0.26, 0.055);
  jar(1.0, tops[2], -0.42, 0x5f7d43, 0.1, 0.26, 0.2);

  leftovers(-1.0, tops[3], -0.3);
  addBottleProp(fridge, 1.0, tops[3], -0.38, 0x7fa8c9, 0.4, 0.07);
  jar(0.96, tops[3], 0.02, 0x8a4f6d, 0.075, 0.16, -0.5);
}

function addDoorBin(parent, y, label, localX) {
  const width = doorSize().width - 0.28;
  const depth = 0.2;
  addBox(width, 0.03, depth, materials.interiorDark, new THREE.Vector3(localX, y, -depth / 2), parent, { rounded: true, radius: 0.015 });
  addBox(width, 0.16, 0.03, materials.glass, new THREE.Vector3(localX, y + 0.09, -depth + 0.016), parent);
  addBox(0.03, 0.16, depth, materials.interiorDark, new THREE.Vector3(localX - width / 2 + 0.015, y + 0.09, -depth / 2), parent);
  addBox(0.03, 0.16, depth, materials.interiorDark, new THREE.Vector3(localX + width / 2 - 0.015, y + 0.09, -depth / 2), parent);
  createLabelPlane(
    { width: 540, height: 120, background: "#edf0e9", title: label, lines: [], align: "center" },
    new THREE.Vector2(1.05, 0.18),
    new THREE.Vector3(localX, y + 0.26, 0.012),
    parent,
    null,
    null,
    { rotationY: Math.PI, backingZ: 0.012 }
  );
  return { width, depth, y };
}

function addDoor() {
  const pivotPosition = doorPivot();
  const size = doorSize();
  const local = doorPanelLocal();
  const pivot = new THREE.Group();
  pivot.position.set(pivotPosition.x, pivotPosition.y, pivotPosition.z);
  fridge.add(pivot);
  fridge.userData.door = pivot;

  const panel = addBox(size.width, size.height, size.depth, materials.shell, new THREE.Vector3(local.x, local.y, local.z), pivot, { rounded: true, radius: 0.04 });
  makeInteractive(panel, { type: "door" }, "Open the fridge", { pulse: false });
  addBox(size.width - 0.06, size.height - 0.06, 0.01, materials.interior, new THREE.Vector3(local.x, local.y, 0.008), pivot, { castShadow: false });
  const gasket = 0.05;
  addBox(size.width - 0.04, gasket, 0.014, materials.rubber, new THREE.Vector3(local.x, local.y + (size.height - gasket) / 2, 0.004), pivot, { castShadow: false });
  addBox(size.width - 0.04, gasket, 0.014, materials.rubber, new THREE.Vector3(local.x, local.y - (size.height - gasket) / 2, 0.004), pivot, { castShadow: false });
  addBox(gasket, size.height - 0.04, 0.014, materials.rubber, new THREE.Vector3(local.x - (size.width - gasket) / 2, local.y, 0.004), pivot, { castShadow: false });
  addBox(gasket, size.height - 0.04, 0.014, materials.rubber, new THREE.Vector3(local.x + (size.width - gasket) / 2, local.y, 0.004), pivot, { castShadow: false });

  const handleX = size.width - 0.16;
  addMesh(new THREE.CapsuleGeometry(0.035, 0.22, 6, 12), materials.metal, new THREE.Vector3(handleX, local.y + 0.38, size.depth + 0.03), pivot);
  addMesh(new THREE.CapsuleGeometry(0.035, 0.22, 6, 12), materials.metal, new THREE.Vector3(handleX, local.y - 0.18, size.depth + 0.03), pivot);
  const handle = addMesh(new THREE.CapsuleGeometry(0.05, 1.05, 8, 16), materials.shellEdge, new THREE.Vector3(handleX, local.y + 0.1, size.depth + 0.09), pivot);
  makeInteractive(handle, { type: "door" }, "Open the fridge", { pulse: false });

  const outerZ = size.depth + 0.02;
  const note = (options, planeSize, position, action, hint, magnetColor, magnetX = 0) => {
    createLabelPlane(options, planeSize, position, pivot, action, hint);
    addMagnet(
      pivot,
      new THREE.Vector3(position.x + magnetX, position.y + planeSize.y / 2 + 0.01, position.z + 0.03),
      magnetColor,
      action,
      hint
    );
  };

  note(
    { width: 600, height: 320, background: "#fff0a8", title: fridgePortfolio.profile.name, lines: [fridgePortfolio.profile.role, fridgePortfolio.profile.location] },
    new THREE.Vector2(1.58, 0.86),
    new THREE.Vector3(local.x, local.y + 1.42, outerZ),
    { type: "profile" },
    "Read profile note",
    0xd85045
  );

  note(
    { width: 430, height: 260, background: "#b8d8e8", title: "BLOG", lines: ["engineering notes"] },
    new THREE.Vector2(0.92, 0.58),
    new THREE.Vector3(local.x - 0.42, local.y + 0.28, outerZ),
    { type: "blog" },
    "Open blog note",
    0x3979a8
  );

  note(
    { width: 430, height: 260, background: "#f5c8c0", title: "CONTACT", lines: ["email · github · portfolio"] },
    new THREE.Vector2(0.92, 0.58),
    new THREE.Vector3(local.x + 0.46, local.y - 0.18, outerZ),
    { type: "contact" },
    "Open contact note",
    0xe2a743
  );

  note(
    { width: 430, height: 230, background: "#cfe3cf", title: "RESUME", lines: ["one page · printable"] },
    new THREE.Vector2(0.92, 0.5),
    new THREE.Vector3(local.x - 0.42, local.y - 0.79, outerZ),
    { type: "resume" },
    "Open plain resume",
    0x4d8b60
  );

  const scores = loadScores();
  const board = createLabelPlane(
    { width: 620, height: 320, background: "#eef0e8", title: "LEADERBOARD", lines: [`Fruit Slice  ${scores.fruit}`, `Equal Cuts  ${scores.veggie}`] },
    new THREE.Vector2(1.62, 0.86),
    new THREE.Vector3(local.x, local.y - 1.48, outerZ),
    pivot,
    { type: "leaderboard" },
    "View mini-game scores"
  );
  leaderboardTexture = board.label;
  addMagnet(pivot, new THREE.Vector3(local.x - 0.7, local.y - 1.48 + 0.44, outerZ + 0.03), 0x3f7d58, { type: "leaderboard" }, "View mini-game scores");
  addMagnet(pivot, new THREE.Vector3(local.x + 0.7, local.y - 1.48 + 0.44, outerZ + 0.03), 0xd85045, { type: "leaderboard" }, "View mini-game scores");

  addDoorBin(pivot, local.y + 1.05, "ODDS & ENDS · GACHA", local.x);
  addBottleProp(pivot, local.x - 0.92, local.y + 1.08, -0.1, 0x9a3b2e, 0.28);
  addBottleProp(pivot, local.x + 0.94, local.y + 1.08, -0.09, 0x3f7d58, 0.24, 0.055);
  const capsuleColors = [0xd75845, 0x3979a8, 0xe1ae46, 0x4d8b60, 0x865b94];
  capsuleColors.forEach((color, index) => {
    const capsule = addMesh(
      new THREE.CapsuleGeometry(0.08, 0.08, 5, 12),
      new THREE.MeshStandardMaterial({ color, roughness: 0.46 }),
      new THREE.Vector3(local.x - 0.64 + index * 0.32, local.y + 1.14, -0.1),
      pivot
    );
    capsule.rotation.z = Math.PI / 2;
    makeInteractive(capsule, { type: "gacha" }, "Pull a random hobby");
  });

  addDoorBin(pivot, local.y - 0.15, "BUILD YOUR OWN", local.x);
  addBottleProp(pivot, local.x + 0.88, local.y - 0.12, -0.1, 0xdca42c, 0.26, 0.06);
  const repoCarton = addBox(0.78, 0.4, 0.16, new THREE.MeshStandardMaterial({ color: 0x4b6c82, roughness: 0.75 }), new THREE.Vector3(local.x, local.y + 0.08, -0.1), pivot, { rounded: true, radius: 0.02 });
  makeInteractive(repoCarton, { type: "github" }, "Open the portfolio generator repository");
  createLabelPlane(
    { width: 460, height: 220, background: "#dbe8ed", title: "GITHUB", lines: ["fork the fridge"], align: "center" },
    new THREE.Vector2(0.62, 0.3),
    new THREE.Vector3(local.x, local.y + 0.08, -0.19),
    pivot,
    { type: "github" },
    "Open the portfolio generator repository",
    { rotationY: Math.PI }
  );
}

function addPlant() {
  const plant = new THREE.Group();
  plant.position.set(-2.5, floorY(), 0.55);
  scene.add(plant);
  addMesh(new THREE.CylinderGeometry(0.22, 0.17, 0.4, 18), new THREE.MeshStandardMaterial({ color: 0xb0563c, roughness: 0.88 }), new THREE.Vector3(0, 0.2, 0), plant);
  addMesh(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 18), new THREE.MeshStandardMaterial({ color: 0x3d2f26, roughness: 1 }), new THREE.Vector3(0, 0.41, 0), plant);
  addMesh(new THREE.CylinderGeometry(0.035, 0.05, 0.62, 8), new THREE.MeshStandardMaterial({ color: 0x6d4a33, roughness: 0.9 }), new THREE.Vector3(0, 0.72, 0), plant);
  [
    [0, 1.22, 0, 0.38],
    [0.26, 1.0, 0.08, 0.24],
    [-0.24, 1.04, -0.06, 0.26],
    [0.04, 0.92, 0.2, 0.2]
  ].forEach(([x, y, z, radius], index) => {
    addMesh(
      new THREE.SphereGeometry(radius, 14, 10),
      index % 2 ? materials.broccoli : materials.leaf,
      new THREE.Vector3(x, y, z),
      plant
    );
  });
}

function addLighting() {
  scene.add(new THREE.HemisphereLight(0xe8f1ef, 0x765344, 1.7));
  const key = new THREE.DirectionalLight(0xfff1cf, 2.15);
  key.position.set(4.2, 7.2, 4.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.03;
  key.shadow.camera.left = -7;
  key.shadow.camera.right = 7;
  key.shadow.camera.top = 8;
  key.shadow.camera.bottom = -5;
  scene.add(key);

  const interiorLight = new THREE.PointLight(0xfff1c2, 0, 8, 1.35);
  interiorLight.position.set(0, 0.55, inner.backZ + 0.7);
  scene.add(interiorLight);
  const lowerLight = new THREE.PointLight(0xfff1c2, 0, 6, 1.6);
  lowerLight.position.set(0, -1.15, inner.backZ + 0.55);
  scene.add(lowerLight);
  fridge.userData.interiorLight = interiorLight;
  fridge.userData.lowerLight = lowerLight;
}

function clearPanel() {
  infoPanel.setAttribute("aria-hidden", "true");
}

function addDetailRows(items) {
  items.forEach((item) => {
    const row = document.createElement("div");
    row.className = "detail-row";
    const strong = document.createElement("strong");
    strong.textContent = item.label || item.title;
    const detail = document.createElement("span");
    detail.textContent = item.detail || item.summary;
    row.append(strong, detail);
    panelContent.append(row);
  });
}

function addPanelAction({ label, href, onClick, primary = false }) {
  const element = href ? document.createElement("a") : document.createElement("button");
  element.className = `panel-action${primary ? " primary" : ""}`;
  element.textContent = label;
  if (href) {
    element.href = href;
    if (href.startsWith("http")) {
      element.target = "_blank";
      element.rel = "noreferrer";
    }
  } else {
    element.type = "button";
    element.addEventListener("click", onClick);
  }
  panelActions.append(element);
}

function showPanel({ kicker, title, text, rows = [], actions = [] }) {
  panelKicker.textContent = kicker;
  panelTitle.textContent = title;
  panelContent.replaceChildren();
  panelActions.replaceChildren();
  if (text) {
    const paragraph = document.createElement("p");
    paragraph.textContent = text;
    panelContent.append(paragraph);
  }
  addDetailRows(rows);
  actions.forEach(addPanelAction);
  infoPanel.setAttribute("aria-hidden", "false");
}

function updateLeaderboard(scores = loadScores()) {
  leaderboardTexture?.draw("LEADERBOARD", [`Fruit Slice  ${scores.fruit}`, `Equal Cuts  ${scores.veggie}`]);
}

function showProfile() {
  showPanel({
    kicker: "On the door",
    title: fridgePortfolio.profile.name,
    text: `${fridgePortfolio.profile.role} based in ${fridgePortfolio.profile.location}. I build backend systems, web products, data workflows, and playful interactive software.`,
    actions: [
      { label: "Plain resume", href: fridgePortfolio.profile.resume },
      { label: "Apartment", href: fridgePortfolio.profile.tree },
      { label: "GitHub", href: fridgePortfolio.profile.github, primary: true }
    ]
  });
}

function showResume() {
  showPanel({
    kicker: "No fridge required",
    title: "Plain resume",
    text: "The full resume as one readable page — open it to skim quickly, print it, or save it as a PDF from the browser.",
    actions: [
      { label: "Open resume", href: fridgePortfolio.profile.resume, primary: true },
      { label: "Email", href: `mailto:${fridgePortfolio.profile.email}` }
    ]
  });
}

function showBlog() {
  showPanel({ kicker: "Engineering notes", title: "Blog", rows: fridgePortfolio.blog });
}

function showContact() {
  showPanel({
    kicker: "Say hello",
    title: "Contact",
    text: "Open to thoughtful engineering conversations, internships, and product work in New York or remote.",
    actions: [
      { label: "Email", href: `mailto:${fridgePortfolio.profile.email}`, primary: true },
      { label: "Plain resume", href: fridgePortfolio.profile.resume },
      { label: "GitHub", href: fridgePortfolio.profile.github },
      { label: "Apartment", href: fridgePortfolio.profile.tree }
    ]
  });
}

function showLeaderboard() {
  const scores = loadScores();
  showPanel({
    kicker: "Freezer-door records",
    title: "Leaderboard",
    rows: [
      { label: `${scores.fruit} pts`, detail: "Fruit Slice · academic and certification drawer" },
      { label: `${scores.veggie} pts`, detail: "Equal Cuts · technical experience drawer" }
    ],
    actions: [
      { label: "Play Fruit Slice", onClick: () => { clearPanel(); miniGames.open("fruit"); }, primary: true },
      { label: "Play Equal Cuts", onClick: () => { clearPanel(); miniGames.open("veggie"); } }
    ]
  });
}

function showDrawer(type, group) {
  const isFruit = type === "fruit";
  const rows = isFruit ? fridgePortfolio.academics : fridgePortfolio.experience;
  showPanel({
    kicker: isFruit ? "Academic fruit drawer" : "Technical vegetable drawer",
    title: isFruit ? "Degrees & certifications" : "Production experience",
    rows,
    actions: [
      {
        label: isFruit ? "Play Fruit Slice" : "Play Equal Cuts",
        primary: true,
        onClick: () => { clearPanel(); miniGames.open(type); }
      },
      {
        label: group.userData.open ? "Push drawer in" : "Pull drawer out",
        onClick: () => { group.userData.open = !group.userData.open; clearPanel(); }
      }
    ]
  });
}

function showProject(project, shelf) {
  showPanel({
    kicker: `${shelf.domain} · ${shelf.cuisine}`,
    title: project.label,
    text: project.detail,
    rows: [{ label: project.stack, detail: "Ingredients / stack" }],
    actions: [{ label: "Open repository", href: project.url, primary: true }]
  });
}

function showGacha() {
  const hobby = fridgePortfolio.hobbies[Math.floor(Math.random() * fridgePortfolio.hobbies.length)];
  showPanel({
    kicker: "Gacha pull",
    title: hobby.label,
    text: hobby.detail,
    actions: [{ label: "Pull again", onClick: showGacha, primary: true }]
  });
}

function showGithub() {
  showPanel({
    kicker: "Build your own",
    title: "Portfolio Fridge",
    text: "The scene is driven by structured profile data so the notes, drawers, shelves, projects, and games can be replaced for another person.",
    actions: [{ label: "Open source repository", href: fridgePortfolio.profile.source, primary: true }]
  });
}

function handleAction(action) {
  if (!action) return;
  if (action.type === "door") {
    doorOpen = !doorOpen;
    viewFraming = 1.35;
    const doorHint = doorOpen ? "Close the fridge" : "Open the fridge";
    interactive.forEach((object) => {
      if (object.userData.action?.type === "door") object.userData.hint = doorHint;
    });
    sceneHint.textContent = doorOpen ? "Inspect a shelf, drawer, or door item" : "Click the door to open the fridge";
    sceneHint.dataset.visible = "true";
    if (!doorOpen) clearPanel();
  } else if (action.type === "profile") showProfile();
  else if (action.type === "blog") showBlog();
  else if (action.type === "contact") showContact();
  else if (action.type === "resume") showResume();
  else if (action.type === "leaderboard") showLeaderboard();
  else if (action.type === "drawer") {
    action.group.userData.open = !action.group.userData.open;
    showDrawer(action.drawer, action.group);
  } else if (action.type === "project") showProject(action.project, action.shelf);
  else if (action.type === "gacha") showGacha();
  else if (action.type === "github") showGithub();
}

function pick(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  return raycaster.intersectObjects(interactive, false)[0]?.object || null;
}

renderer.domElement.addEventListener("pointerdown", (event) => {
  pointerStart = { x: event.clientX, y: event.clientY };
  userInteracted = true;
});

renderer.domElement.addEventListener("pointerup", (event) => {
  if (!pointerStart || Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 7) return;
  handleAction(pick(event)?.userData.action);
});

renderer.domElement.addEventListener("pointermove", (event) => {
  hovered = pick(event);
  renderer.domElement.style.cursor = hovered ? "pointer" : "grab";
  sceneHint.textContent = hovered?.userData.hint || (doorOpen ? "Inspect a shelf, drawer, or door item" : "Click the door to open the fridge");
  sceneHint.dataset.visible = hovered || !doorOpen ? "true" : "false";
});

renderer.domElement.addEventListener("pointerleave", () => {
  hovered = null;
  sceneHint.dataset.visible = doorOpen ? "false" : "true";
});

document.querySelector("#info-panel .close-button").addEventListener("click", clearPanel);

window.addEventListener("keydown", (event) => {
  userInteracted = true;
  if (event.key === "Escape") {
    clearPanel();
    miniGames.close();
  }
  if (event.key.toLowerCase() === "o") {
    handleAction({ type: "door" });
  }
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  fitViewsToAspect();
  viewFraming = Math.max(viewFraming, 0.9);
});

function animate() {
  const delta = Math.min(clock.getDelta(), 0.05);
  const door = fridge.userData.door;
  door.rotation.y = THREE.MathUtils.damp(door.rotation.y, doorOpen ? -1.92 : 0, 5.2, delta);
  fridge.userData.interiorLight.intensity = THREE.MathUtils.damp(fridge.userData.interiorLight.intensity, doorOpen ? 6.2 : 0, 4.5, delta);
  fridge.userData.lowerLight.intensity = THREE.MathUtils.damp(fridge.userData.lowerLight.intensity, doorOpen ? 3.4 : 0, 4.5, delta);
  if (viewFraming > 0) {
    viewFraming = Math.max(0, viewFraming - delta);
    const view = doorOpen ? openView : closedView;
    camera.position.lerp(view.position, 1 - Math.exp(-delta * 3.2));
    controls.target.lerp(view.target, 1 - Math.exp(-delta * 3.2));
  }

  fridge.children.forEach((child) => {
    if (child.userData.closedZ === undefined) return;
    child.position.z = THREE.MathUtils.damp(child.position.z, child.userData.open ? child.userData.openZ : child.userData.closedZ, 6, delta);
  });

  interactive.forEach((object) => {
    if (object.userData.pulse === false) return;
    if (!object.userData.baseScale) object.userData.baseScale = object.scale.clone();
    const target = object === hovered ? 1.035 : 1;
    object.scale.lerp(object.userData.baseScale.clone().multiplyScalar(target), Math.min(1, delta * 10));
  });

  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

addRoom();
addPlant();
addFridgeCase();
addProjectShelves();
addClutter();
addDrawers();
addDoor();
addLighting();
updateLeaderboard();
animate();

sceneHint.textContent = "Click the door to open the fridge";
sceneHint.dataset.visible = "true";
setTimeout(() => {
  if (!doorOpen && !userInteracted) handleAction({ type: "door" });
}, 3500);
