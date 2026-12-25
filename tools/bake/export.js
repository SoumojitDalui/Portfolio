// Development only. Open the homepage with ?export to send the room's geometry,
// materials and lights to tools/bake/receive.py, ready for Blender to light.
import { listMeshes, signature } from "../../assets/js/desk/bake.js";

function average(map) {
  // The mean colour of a drawn screen stands in for the light it gives off.
  let image = map?.image;
  if (!image) return null;
  if (!image.getContext) {
    // A loaded photograph is copied to a small canvas so its pixels can be read.
    const copy = document.createElement("canvas");
    copy.width = copy.height = 64;
    copy.getContext("2d", { willReadFrequently: true }).drawImage(image, 0, 0, 64, 64);
    image = copy;
  }
  const { data } = image.getContext("2d").getImageData(0, 0, image.width, image.height);
  let r = 0,
    g = 0,
    b = 0;
  const step = 4 * 23;
  for (let i = 0; i < data.length; i += step) {
    r += (data[i] / 255) ** 2.2;
    g += (data[i + 1] / 255) ** 2.2;
    b += (data[i + 2] / 255) ** 2.2;
  }
  const n = data.length / step;
  return [r / n, g / n, b / n];
}

export async function exportScene(scene, T, endpoint = "http://localhost:8799") {
  scene.updateMatrixWorld(true);
  const list = listMeshes(scene);
  const materials = new Map(),
    meshes = [],
    chunks = [];
  let offset = 0;
  const push = (array) => {
    chunks.push(array);
    const at = offset;
    offset += array.byteLength;
    return [at, array.length];
  };
  const p = new T.Vector3(),
    n = new T.Vector3(),
    world = new T.Matrix4(),
    instance = new T.Matrix4();
  for (const { mesh, lit, loose } of list) {
    const m = mesh.material;
    if (!materials.has(m.uuid)) {
      materials.set(m.uuid, {
        id: materials.size,
        lit,
        color: m.color.toArray(),
        // The mean of a drawn texture: how a screen glows, or how a printed surface tints bounced light.
        tone: average(m.map),
        roughness: m.roughness ?? 1,
        metalness: m.metalness ?? 0,
        mapped: !!m.map,
        layer: m.userData.layer || (lit ? "" : "prac"),
        surface: m.userData.surface || "",
      });
    }
    const g = mesh.geometry,
      pos = g.attributes.position,
      nor = g.attributes.normal,
      uv = g.attributes.uv;
    const copies = mesh.isInstancedMesh ? mesh.count : 1;
    const index = g.index ? g.index.array : Uint32Array.from({ length: pos.count }, (_, i) => i);
    const P = new Float32Array(pos.count * 3 * copies),
      N = new Float32Array(pos.count * 3 * copies),
      U = new Float32Array(pos.count * 2 * copies),
      I = new Uint32Array(index.length * copies);
    for (let c = 0; c < copies; c++) {
      world.copy(mesh.matrixWorld);
      if (mesh.isInstancedMesh) {
        mesh.getMatrixAt(c, instance);
        world.multiply(instance);
      }
      const flip = world.determinant() < 0;
      for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i).applyMatrix4(world);
        n.fromBufferAttribute(nor, i).transformDirection(world);
        // Blender is Z-up: three's (x, y, z) becomes (x, -z, y).
        P.set([p.x, -p.z, p.y], (c * pos.count + i) * 3);
        N.set([n.x, -n.z, n.y], (c * pos.count + i) * 3);
        if (uv) U.set([uv.getX(i), uv.getY(i)], (c * pos.count + i) * 2);
      }
      for (let i = 0; i < index.length; i += 3) {
        const a = index[i] + c * pos.count,
          b = index[i + 1] + c * pos.count,
          d = index[i + 2] + c * pos.count;
        I.set(flip ? [a, d, b] : [a, b, d], c * index.length + i);
      }
    }
    meshes.push({
      material: materials.get(m.uuid).id,
      loose,
      copies,
      matrix: mesh.matrixWorld.toArray(),
      position: push(P),
      normal: push(N),
      uv: push(U),
      index: push(I),
    });
  }
  const lights = [];
  scene.traverse((o) => {
    if (!o.isLight || o.userData.fake) return;
    const at = o.getWorldPosition(new T.Vector3());
    const aim = o.target ? o.target.getWorldPosition(new T.Vector3()) : at;
    lights.push({
      type: o.type,
      color: o.color.toArray(),
      intensity: o.intensity,
      position: [at.x, -at.z, at.y],
      target: [aim.x, -aim.z, aim.y],
      distance: o.distance || 0,
      angle: o.angle || 0,
      penumbra: o.penumbra || 0,
    });
  });
  const manifest = { signature: signature(list), materials: [...materials.values()], meshes, lights };
  const send = (name, body) => fetch(`${endpoint}/${name}`, { method: "POST", mode: "no-cors", body });
  await send("room.bin", new Blob(chunks));
  await send("room.json", JSON.stringify(manifest));
  const vertices = meshes.reduce((sum, m) => sum + m.position[1] / 3, 0);
  console.info(`Exported ${meshes.length} meshes, ${vertices} vertices, ${materials.size} materials, ${lights.length} lights.`);
  return { meshes: meshes.length, vertices, materials: materials.size, lights: lights.length, signature: manifest.signature };
}
