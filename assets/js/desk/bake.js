// Applies lighting that Blender ray-traced ahead of time (see tools/bake).
// Each light source was baked on its own, so the page can still dim the desk
// lamp or move from day to night by re-weighting the layers.
import * as T from "../../vendor/three.js";

const SKIP = new Set(["skyline"]);
const FOLDER = new URL("../../bake/", import.meta.url);
const lightFile = name => new URL(name + "?v=1474313741", FOLDER);

// The same walk, in the same order, numbers meshes for export and for applying a bake.
export function listMeshes(scene) {
  const found = [];
  (function walk(object, loose) {
    if (SKIP.has(object.name) || object.isSprite || object.isPoints) return;
    loose ||= !!object.userData.loose;
    if (object.isMesh) {
      const m = object.material;
      const lit = !!m.isMeshStandardMaterial;
      // Labels, soft shadow cards and the click plane are flat helpers, not surfaces.
      if (lit || (m.isMeshBasicMaterial && !m.transparent)) found.push({ mesh: object, lit, loose });
    }
    for (const child of object.children) walk(child, loose);
  })(scene, false);
  return found;
}

// Changes whenever the room is edited, so a stale bake is never applied.
export function signature(list) {
  let sum = list.length;
  for (const { mesh } of list) {
    sum = (sum * 31 + mesh.geometry.attributes.position.count + (mesh.count || 1)) % 2147483647;
    // Where each mesh sits counts too: moving a prop moves its shadow.
    for (const value of mesh.matrixWorld.elements) sum = (sum * 31 + Math.round(value * 1000) + 100000) % 2147483647;
  }
  return sum;
}

// Rebuild a mesh's geometry with a second set of coordinates into the light layers.
function relit(mesh, data, [offset, count, extras, patches]) {
  const source = mesh.geometry;
  const copies = mesh.isInstancedMesh ? mesh.count : 1;
  const each = source.attributes.position.count;
  if (each * copies !== count) return null;
  const total = count + extras;
  const position = new Float32Array(total * 3),
    normal = new Float32Array(total * 3),
    uv = new Float32Array(total * 2),
    light = new Float32Array(total * 2);
  const sourceIndex = source.index ? source.index.array : Uint32Array.from({ length: each }, (_, i) => i);
  const index = new (total > 65535 ? Uint32Array : Uint16Array)(sourceIndex.length * copies);
  const p = new T.Vector3(),
    n = new T.Vector3(),
    matrix = new T.Matrix4();
  const flipped = [],
    mirrors = [];
  for (let c = 0; c < copies; c++) {
    if (mesh.isInstancedMesh) mesh.getMatrixAt(c, matrix);
    else matrix.identity();
    for (let i = 0; i < each; i++) {
      p.fromBufferAttribute(source.attributes.position, i).applyMatrix4(matrix);
      n.fromBufferAttribute(source.attributes.normal, i).transformDirection(matrix);
      p.toArray(position, (c * each + i) * 3);
      n.toArray(normal, (c * each + i) * 3);
      if (source.attributes.uv) {
        uv[(c * each + i) * 2] = source.attributes.uv.getX(i);
        uv[(c * each + i) * 2 + 1] = source.attributes.uv.getY(i);
      }
    }
    // A mirrored copy is wound the other way. The exporter judged that in world space.
    const mirrored = matrix.determinant() < 0;
    mirrors.push(mirrored);
    flipped.push(matrix.clone().premultiply(mesh.matrixWorld).determinant() < 0);
    for (let i = 0; i < sourceIndex.length; i += 3) {
      const a = sourceIndex[i] + c * each,
        b = sourceIndex[i + 1] + c * each,
        d = sourceIndex[i + 2] + c * each;
      index.set(mirrored ? [a, d, b] : [a, b, d], c * sourceIndex.length + i);
    }
  }
  const words = new Uint16Array(data, offset, count * 2);
  for (let i = 0; i < count * 2; i++) light[i] = words[i] / 65535;
  let at = offset + count * 4;
  const origin = new Uint32Array(data, at, extras);
  at += extras * 4;
  const moved = new Uint16Array(data.slice(at, at + extras * 4));
  at += extras * 4;
  const corner = new Uint32Array(data.slice(at, at + patches * 4));
  at += patches * 4;
  const target = new Uint32Array(data.slice(at, at + patches * 4));
  // A seam in the unwrap needs the same point twice, once on each side.
  for (let e = 0; e < extras; e++) {
    const from = origin[e],
      to = count + e;
    position.copyWithin(to * 3, from * 3, from * 3 + 3);
    normal.copyWithin(to * 3, from * 3, from * 3 + 3);
    uv.copyWithin(to * 2, from * 2, from * 2 + 2);
    light[to * 2] = moved[e * 2] / 65535;
    light[to * 2 + 1] = moved[e * 2 + 1] / 65535;
  }
  const swap = [0, 2, 1];
  for (let k = 0; k < patches; k++) {
    const triangle = Math.floor(corner[k] / 3),
      which = corner[k] % 3;
    const copy = Math.floor((triangle * 3) / sourceIndex.length);
    index[triangle * 3 + (flipped[copy] !== mirrors[copy] ? swap[which] : which)] = target[k];
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(position, 3));
  geometry.setAttribute("normal", new T.BufferAttribute(normal, 3));
  geometry.setAttribute("uv", new T.BufferAttribute(uv, 2));
  geometry.setAttribute("uv1", new T.BufferAttribute(light, 2));
  geometry.setIndex(new T.BufferAttribute(index, 1));
  return geometry;
}

// Photographed surfaces (public domain, see ATTRIBUTIONS.md). Each entry gives the
// tiles per unit, how strongly the scan shows, its relief, and a roughness gain.
const SCANS = {
  wood: { tile: 0.21, amount: 1, relief: 0.65, rough: 1.15, replaces: "#c9a184" },
  plaster: { tile: 0.3, amount: 1, relief: 1.2, rough: 1.5 },
  "plastic-dark": { tile: 1.3, amount: 0.85, relief: 0.7, rough: 2.1 },
  "plastic-grey": { tile: 1.1, amount: 0.8, relief: 0.7, rough: 1.9 },
  rubber: { tile: 1.6, amount: 0.5, relief: 0.5, rough: 2.4, from: "plastic-dark" },
  steel: { tile: 0.9, amount: 0.9, relief: 0.6, rough: 2.2 },
  coated: { tile: 0.8, amount: 0.9, relief: 0.9, rough: 1.7 },
};

function scannedSurfaces(loader) {
  const blank = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  blank.needsUpdate = true;
  const flat = new T.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
  flat.needsUpdate = true;
  const set = (tile, amount, relief, rough) => ({
    uGrainColor: { value: blank },
    uGrainNormal: { value: flat },
    uGrainRough: { value: blank },
    uGrainMean: { value: new T.Vector3(1, 1, 1) },
    uGrain: { value: new T.Vector4(tile, amount, relief, rough) },
  });
  const out = { none: { uniforms: set(1, 0, 0, 1) } };
  const folder = new URL("../../textures/", import.meta.url);
  for (const [name, scan] of Object.entries(SCANS)) {
    const uniforms = set(scan.tile, scan.amount, scan.relief, scan.rough);
    out[name] = { uniforms, replaces: scan.replaces };
    const load = (kind, slot, colour) =>
      loader.load(new URL(`${scan.from || name}-${kind}.jpg`, folder).href, (texture) => {
        texture.wrapS = texture.wrapT = T.RepeatWrapping;
        texture.anisotropy = 8;
        if (colour) {
          texture.colorSpace = T.SRGBColorSpace;
          // Dividing by the scan's mean keeps each object's own colour and adds only the variation.
          if (!scan.replaces) uniforms.uGrainMean.value.copy(mean(texture.image));
        }
        uniforms[slot].value = texture;
      });
    load("color", "uGrainColor", true);
    // Phones keep the colour scans and skip the relief maps to save memory.
    if (matchMedia("(max-width:640px)").matches) continue;
    load("normal", "uGrainNormal");
    load("rough", "uGrainRough");
  }
  return out;
}

function mean(image) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 16;
  const c = canvas.getContext("2d", { willReadFrequently: true });
  c.drawImage(image, 0, 0, 16, 16);
  const { data } = c.getImageData(0, 0, 16, 16);
  const sum = [0, 0, 0];
  for (let i = 0; i < data.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += (data[i + k] / 255) ** 2.2;
  return new T.Vector3(...sum.map((v) => Math.max(0.02, v / 256)));
}

// A material can name its surface. Otherwise it is judged by how it reflects.
function surfaceOf(material) {
  if (material.userData.surface) return material.userData.surface;
  if (material.map || material.side === T.DoubleSide || material.roughness <= 0.3) return "none";
  if (material.metalness >= 0.5) return "steel";
  const { r, g, b } = material.color;
  return r * 0.3 + g * 0.59 + b * 0.11 > 0.1 ? "plastic-grey" : "plastic-dark";
}

export async function applyBake(scene, renderer) {
  let info, data;
  try {
    const response = await fetch(lightFile("light.json"));
    if (!response.ok) return null;
    info = await response.json();
    scene.updateMatrixWorld(true);
    const list = listMeshes(scene);
    if (signature(list) !== info.signature) {
      console.info("The baked lighting is older than the room, so it was not applied. Run tools/bake again.");
      return null;
    }
    data = await (await fetch(lightFile("light.bin"))).arrayBuffer();
    info.list = list;
  } catch {
    return null;
  }
  const loader = new T.TextureLoader();
  const layer = (name) =>
    new Promise((resolve, reject) =>
      loader.load(
        lightFile(info.files?.[name] || name + ".webp").href,
        (texture) => {
          texture.channel = 1;
          // Light changes slowly across a surface. Mipmaps would only smear one patch into its neighbours.
          texture.generateMipmaps = false;
          texture.minFilter = T.LinearFilter;
          resolve(texture);
        },
        undefined,
        reject
      )
    );
  let sky, lamp, prac, suns;
  try {
    [sky, lamp, prac, suns] = await Promise.all(["sky", "lamp", "prac", "suns"].map(layer));
  } catch {
    return null;
  }
  // One set of weights shared by every baked surface.
  const weights = {
    uBakeLamp: { value: lamp },
    uBakePrac: { value: prac },
    uBakeSuns: { value: suns },
    uSkyWeight: { value: new T.Vector3() },
    uHighWeight: { value: new T.Vector3() },
    uLowWeight: { value: new T.Vector3() },
    uLampWeight: { value: new T.Vector3() },
    uPracWeight: { value: new T.Vector3() },
  };
  const surfaces = scannedSurfaces(loader), stays = { value: 0 };
  const made = new Map();
  function baked(original) {
    if (made.has(original)) return made.get(original);
    const material = original.clone();
    const surface = surfaces[surfaceOf(original)];
    if (surface?.replaces) {
      // The scan carries its own colour and relief, so the drawn stand-in steps aside.
      material.map = material.bumpMap = null;
      material.color.set(surface.replaces);
    }
    material.lightMap = sky;
    material.lightMapIntensity = 0;
    material.onBeforeCompile = (shader) => {
      // A thing that is picked up leaves the lamp's light behind (0 in its place, 1 in the hand).
      Object.assign(shader.uniforms, weights, (surface || surfaces.none).uniforms, { uCarried: original.userData.carried || stays });
      shader.vertexShader =
        "varying vec3 vGrainAt, vGrainFacing;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
  // Scans are laid on in the object's own space, in real units, so they neither stretch nor swim.
  vGrainAt = position * vec3( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ), length( modelMatrix[ 2 ].xyz ) );
  vGrainFacing = normal;`
        );
      shader.fragmentShader =
        `uniform sampler2D uBakeLamp, uBakePrac, uBakeSuns, uGrainColor, uGrainNormal, uGrainRough;
uniform vec3 uSkyWeight, uHighWeight, uLowWeight, uLampWeight, uPracWeight, uGrainMean;
uniform vec4 uGrain;
uniform float uCarried;
varying vec3 vGrainAt, vGrainFacing;
vec2 grainUv() {
  vec3 facing = abs( vGrainFacing );
  vec2 across = facing.x > facing.y && facing.x > facing.z ? vGrainAt.zy : ( facing.y > facing.z ? vGrainAt.xz : vGrainAt.xy );
  return across * uGrain.x;
}
` +
        shader.fragmentShader
          .replace(
            "#include <map_fragment>",
            `#include <map_fragment>
  vec2 grainAt = grainUv();
  diffuseColor.rgb *= mix( vec3( 1.0 ), texture2D( uGrainColor, grainAt ).rgb / uGrainMean, uGrain.y );`
          )
          .replace(
            "#include <roughnessmap_fragment>",
            `#include <roughnessmap_fragment>
  roughnessFactor = clamp( roughnessFactor * mix( 1.0, texture2D( uGrainRough, grainAt ).g * uGrain.w, uGrain.y ), 0.05, 1.0 );`
          )
          .replace(
            "#include <normal_fragment_maps>",
            `#include <normal_fragment_maps>
  {
    // Tilt the surface by the scan's relief, in a frame built from screen-space slopes.
    vec3 relief = texture2D( uGrainNormal, grainAt ).xyz * 2.0 - 1.0;
    relief.xy *= uGrain.z;
    vec3 across = dFdx( - vViewPosition ), down = dFdy( - vViewPosition );
    vec2 su = dFdx( grainAt ), sv = dFdy( grainAt );
    vec3 downCross = cross( down, normal ), acrossCross = cross( normal, across );
    vec3 tangent = downCross * su.x + acrossCross * sv.x, bitangent = downCross * su.y + acrossCross * sv.y;
    float longest = max( dot( tangent, tangent ), dot( bitangent, bitangent ) );
    float fit = longest == 0.0 ? 0.0 : inversesqrt( longest );
    normal = normalize( mat3( tangent * fit, bitangent * fit, normal ) * relief );
  }`
          )
          .replace(
            "vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;",
            `// Layers are stored as square roots, so squaring restores the light.
  vec3 fromSky = texture2D( lightMap, vLightMapUv ).rgb;
  vec3 fromLamp = texture2D( uBakeLamp, vLightMapUv ).rgb;
  vec3 fromPrac = texture2D( uBakePrac, vLightMapUv ).rgb;
  vec3 fromSuns = texture2D( uBakeSuns, vLightMapUv ).rgb;
  vec3 bakedLight = fromSky * fromSky * uSkyWeight + fromLamp * fromLamp * uLampWeight * mix( 1.0, 0.07, uCarried ) + fromPrac * fromPrac * uPracWeight
    + fromSuns.r * fromSuns.r * uHighWeight + fromSuns.g * fromSuns.g * uLowWeight;
  vec3 totalDiffuse = material.diffuseColor * bakedLight;`
          )
          .replace(
            "vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;",
            `// Corners and crevices should not gleam.
  vec3 totalSpecular = ( reflectedLight.directSpecular + reflectedLight.indirectSpecular ) * mix( 1.0, fromSuns.b, 0.85 );`
          );
    };
    material.customProgramCacheKey = () => "baked";
    made.set(original, material);
    return material;
  }
  // Glossy surfaces mirror an all-round, ray-traced photograph of the room.
  loader.load(lightFile(info.files?.around || "around.jpg").href, (photo) => {
    photo.mapping = 303; // equirectangular
    photo.colorSpace = T.SRGBColorSpace;
    const mirror = new T.PMREMGenerator(renderer);
    scene.environment = mirror.fromEquirectangular(photo).texture;
    scene.environmentIntensity = 0.6;
    photo.dispose();
    mirror.dispose();
  });
  let applied = 0;
  info.list.forEach(({ mesh, lit }, i) => {
    if (!lit) return;
    const geometry = relit(mesh, data, info.meshes[i]);
    if (!geometry) return;
    let subject = mesh;
    if (mesh.isInstancedMesh) {
      // Every repeated part has its own patch of light, so the batch becomes one merged mesh.
      subject = new T.Mesh(geometry, mesh.material);
      subject.name = mesh.name;
      subject.userData = mesh.userData;
      subject.position.copy(mesh.position);
      subject.quaternion.copy(mesh.quaternion);
      subject.scale.copy(mesh.scale);
      subject.visible = mesh.visible;
      const parent = mesh.parent;
      parent.children[parent.children.indexOf(mesh)] = subject;
      subject.parent = parent;
      mesh.parent = null;
    } else subject.geometry = geometry;
    subject.material = baked(mesh.material);
    subject.castShadow = subject.receiveShadow = false;
    applied++;
  });
  // The soft cards that faked contact shadows are no longer needed, except under pieces that move.
  (function hide(object, loose) {
    loose ||= !!object.userData.loose;
    if (object.userData.fake && !loose) object.visible = false;
    for (const child of object.children) hide(child, loose);
  })(scene, false);
  const scale = info.layers;
  return {
    applied,
    // Colours are linear multipliers for each baked source.
    set({ sky, high, low, lamp, prac }) {
      weights.uSkyWeight.value.copy(sky).multiplyScalar(scale.sky);
      weights.uHighWeight.value.copy(high).multiplyScalar(scale.high);
      weights.uLowWeight.value.copy(low).multiplyScalar(scale.low);
      weights.uLampWeight.value.copy(lamp).multiplyScalar(scale.lamp);
      weights.uPracWeight.value.copy(prac).multiplyScalar(scale.prac);
    },
  };
}
