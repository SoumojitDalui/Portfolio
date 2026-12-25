// The adjustable desk lamp is a public-domain scan
// (see ATTRIBUTIONS.md), converted by tools/models/convert.py.
import * as T from "../../vendor/three.js";

const FOLDER = new URL("../../models/desk/", import.meta.url);

export async function loadProps() {
  try {
    const info = await (await fetch(new URL("props.json", FOLDER))).json();
    const data = await (await fetch(new URL("props.bin", FOLDER))).arrayBuffer();
    const loader = new T.TextureLoader();
    const pictures = new Map();
    // Pictures are awaited, so the room is complete before it is first drawn or exported.
    const picture = (name, colour) => {
      if (!pictures.has(name))
        pictures.set(
          name,
          new Promise((resolve, reject) =>
            loader.load(
              new URL(name, FOLDER).href,
              (texture) => {
                if (colour) texture.colorSpace = T.SRGBColorSpace;
                texture.anisotropy = 8;
                resolve(texture);
              },
              undefined,
              reject
            )
          )
        );
      return pictures.get(name);
    };
    const props = {};
    for (const [name, prop] of Object.entries(info.props)) {
      if (name !== "lamp") continue;
      const [color, normal, gloss] = await Promise.all([
        picture(prop.color, true),
        picture(prop.normal),
        picture(prop.gloss),
      ]);
      // The gloss picture packs roughness in green and metal in blue.
      const material = new T.MeshStandardMaterial({
        map: color,
        normalMap: normal,
        roughnessMap: gloss,
        metalnessMap: gloss,
        roughness: 1,
        metalness: 1,
      });
      const parts = prop.parts.map((part) => {
        const geometry = new T.BufferGeometry();
        geometry.setAttribute(
          "position",
          new T.BufferAttribute(new Float32Array(data, part.position, part.vertices * 3), 3)
        );
        geometry.setAttribute(
          "normal",
          new T.BufferAttribute(new Int8Array(data, part.normal, part.vertices * 3), 3, true)
        );
        geometry.setAttribute(
          "uv",
          new T.BufferAttribute(new Float32Array(data, part.uv, part.vertices * 2), 2)
        );
        geometry.setIndex(new T.BufferAttribute(new Uint32Array(data, part.index, part.indices), 1));
        return { geometry, glows: part.glows };
      });
      props[name] = { parts, material, size: prop.size };
    }
    return props;
  } catch {
    return null;
  }
}
