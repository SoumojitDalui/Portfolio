import * as T from "../../vendor/three.js";

export function add(parent, object, x = 0, y = 0, z = 0) {
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}
export const group = (parent, ...pos) => add(parent, new T.Group(), ...pos);
export const basic = (color, options = {}) => new T.MeshBasicMaterial({ color, ...options });
export const paint = (color, roughness = 0.57, metalness = 0.14, options = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...options });
const materials = new Map(),
  shapes = new Map();
function shape(key, build) {
  if (!shapes.has(key)) shapes.set(key, build());
  return shapes.get(key);
}
export function mesh(parent, geometry, material, ...pos) {
  if (typeof material === "string") {
    if (!materials.has(material)) materials.set(material, paint(material));
    material = materials.get(material);
  }
  const part = add(parent, new T.Mesh(geometry, material), ...pos);
  part.castShadow = part.receiveShadow = !material.isMeshBasicMaterial;
  return part;
}
export function box(parent, x, y, z, w, h, d, mat, r = 0) {
  if (!r) {
    const part = mesh(
      parent,
      shape("box", () => new T.BoxGeometry()),
      mat,
      x,
      y,
      z
    );
    part.scale.set(w, h, d);
    return part;
  }
  return mesh(
    parent,
    shape([w, h, d, r].join(), () => new T.RoundedBoxGeometry(w, h, d, 2, r)),
    mat,
    x,
    y,
    z
  );
}
export function plane(p, x, y, z, w, h, mat) {
  const obj = mesh(
    p,
    shape("plane", () => new T.PlaneGeometry()),
    mat,
    x,
    y,
    z
  );
  obj.scale.set(w, h, 1);
  obj.castShadow = false;
  return obj;
}
export function tube(p, points, r, mat) {
  return mesh(
    p,
    new T.TubeGeometry(new T.CatmullRomCurve3(points.map((a) => new T.Vector3(...a))), 32, r, 8),
    mat
  );
}
export function cyl(p, x, y, z, r, h, mat, base = r, open = false) {
  return mesh(
    p,
    shape([r, h, base, open].join(), () => new T.CylinderGeometry(r, base, h, 44, 1, open)),
    mat,
    x,
    y,
    z
  );
}
export function disk(p, x, y, z, r, d, mat) {
  const obj = cyl(p, x, y, z, r, d, mat);
  obj.rotation.x = Math.PI / 2;
  return obj;
}
export function ring(p, x, y, z, r, t, mat) {
  return mesh(
    p,
    shape("ring" + r + "," + t, () => new T.TorusGeometry(r, t, 10, 44)),
    mat,
    x,
    y,
    z
  );
}
export function orb(p, x, y, z, w, h, d, mat) {
  const obj = mesh(
    p,
    shape("sphere", () => new T.SphereGeometry(1, 30, 20)),
    mat,
    x,
    y,
    z
  );
  obj.scale.set(w, h, d);
  return obj;
}
export function texture(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw?.(canvas.getContext("2d"), w, h);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
export function artwork(p, x, y, z, w, h, tex, lit = true) {
  return plane(
    p,
    x,
    y,
    z,
    w,
    h,
    lit ? paint("#ffffff", 0.68, 0.04, { map: tex }) : basic("#ffffff", { map: tex })
  );
}
export function print(p, x, y, z, w, h, text, color = "#ddd7c4", font = "bold 56px Arial") {
  const tex = texture(Math.max(100, Math.round((80 * w) / h)), 80, (c, w, h) => {
    c.fillStyle = color;
    c.font = font;
    c.textBaseline = "middle";
    c.textAlign = "center";
    c.fillText(text, w / 2, h / 2, w - 3);
  });
  return plane(p, x, y, z, w, h, basic("#ffffff", { map: tex, transparent: true, depthWrite: false }));
}
export function interactive(obj, action, label) {
  obj.userData = { action, label };
  return obj;
}
const falloff = texture(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [s, v] of [
    [0, 1],
    [0.22, 0.62],
    [0.55, 0.16],
    [1, 0],
  ])
    g.addColorStop(s, "rgba(255,255,255," + v + ")");
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
});
export function glow(p, x, y, z, w, h, color, opacity = 0.65) {
  const s = add(
    p,
    new T.Sprite(
      new T.SpriteMaterial({ map: falloff, color, blending: T.AdditiveBlending, depthWrite: false, opacity })
    ),
    x,
    y,
    z
  );
  s.scale.set(w, h, 1);
  s.raycast = () => {};
  return s;
}
export function led(p, x, y, z, r, color) {
  const dot = orb(p, x, y, z, r, r, r, basic(color));
  glow(p, x, y, z + r, r * 13, r * 13, color);
  return dot;
}
export function shadow(p, x, z, w, d, opacity = 0.85, y = 0.003) {
  const shade = plane(
    p,
    x,
    y,
    z,
    w,
    d,
    basic("#050209", { map: falloff, transparent: true, opacity, depthWrite: false })
  );
  shade.rotation.x = -Math.PI / 2;
  shade.raycast = () => {};
  // Baked lighting replaces these cards with real shadows.
  shade.userData.fake = true;
  return shade;
}
export const dark = paint("#24232a", 0.38, 0.32),
  rubber = paint("#0d0d12", 0.7, 0),
  steel = paint("#999899", 0.29, 0.68);
// Which photographed surface each shared material takes once lighting is baked.
dark.userData.surface = "plastic-dark";
rubber.userData.surface = "rubber";
steel.userData.surface = "steel";
export const seed = (n) => Math.abs(Math.sin(n * 371.22) * 4321.91) % 1;
export function grain(c, w, h, amount = 18) {
  const image = c.getImageData(0, 0, w, h);
  for (let i = 0; i < image.data.length; i += 4) {
    const n = (Math.random() - 0.5) * amount;
    for (let j = 0; j < 3; j++) image.data[i + j] += n;
  }
  c.putImageData(image, 0, 0);
}

// Collapse repeated fixed parts (contacts, keycaps, soil, vents) into one draw per material and shape.
// The instances stay under their original parent so the assembly can still move and be picked.
export function batchParts(parent) {
  const batches = new Map();
  for (const child of parent.children) {
    if (!child.isMesh || child.userData.action || child.material.transparent) continue;
    const key = child.geometry.uuid + child.material.uuid;
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(child);
  }
  for (const parts of batches.values()) {
    if (parts.length < 6) continue;
    const first = parts[0];
    const batch = new T.InstancedMesh(first.geometry, first.material, parts.length);
    batch.castShadow = first.castShadow;
    batch.receiveShadow = first.receiveShadow;
    parts.forEach((part, i) => {
      part.updateMatrix();
      batch.setMatrixAt(i, part.matrix);
      parent.remove(part);
    });
    parent.add(batch);
  }
}
