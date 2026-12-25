"""Turn downloaded glTF props into the compact files the desk loads.

    blender -b --factory-startup --python tools/models/convert.py -- <downloads folder> assets/models/desk

<downloads folder> holds one folder per Poly Haven model, named dl-model-<slug>,
each with the 1k glTF and its textures. Output: props.json, props.bin and JPEGs.
"""
import json
import subprocess
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np

args = sys.argv[sys.argv.index("--") + 1 :]
source, site = Path(args[0]), Path(args[1])
site.mkdir(parents=True, exist_ok=True)

# name -> model, the objects to keep, and how large its normal and gloss maps need to be
PROPS = {
    "lamp": {"slug": "desk_lamp_arm_01", "keep": None, "detail": 1024, "cut_below": 0.004},
    "plant": {"slug": "potted_plant_04", "keep": None, "detail": 512},
    "cup": {"slug": "tea_set_01", "keep": ["tea_set_01_cup_small_01"], "detail": 512, "centre": True},
    "saucer": {"slug": "tea_set_01", "keep": ["tea_set_01_saucer_circular_04"], "detail": 512, "centre": True},
}

chunks, offset, manifest = [], 0, {"props": {}}


def push(array):
    global offset
    data = array.tobytes()
    data += b"\0" * ((-len(data)) % 4)
    chunks.append(data)
    at = offset
    offset += len(data)
    return at


for name, prop in PROPS.items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    folder = source / f"dl-model-{prop['slug']}"
    bpy.ops.import_scene.gltf(filepath=str(folder / f"{prop['slug']}_1k.gltf"))
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH" and (prop["keep"] is None or o.name in prop["keep"])]
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    mesh = obj.data
    if "cut_below" in prop:
        # The lamp ships with a desk clamp. Slice it off so it can stand on a base instead.
        work = bmesh.new()
        work.from_mesh(mesh)
        bmesh.ops.bisect_plane(work, geom=work.verts[:] + work.edges[:] + work.faces[:], plane_co=(0, 0, prop["cut_below"]),
                               plane_no=(0, 0, 1), clear_inner=True)
        work.to_mesh(mesh)
        work.free()
    mesh.calc_loop_triangles()
    uv = mesh.uv_layers.active.uv
    parts = {}
    for tri in mesh.loop_triangles:
        parts.setdefault(mesh.materials[tri.material_index].name, []).append(tri)
    low = np.array([v.co[:] for v in mesh.vertices]).min(axis=0)
    high = np.array([v.co[:] for v in mesh.vertices]).max(axis=0)
    shift = np.array([-(low[0] + high[0]) / 2, -(low[1] + high[1]) / 2, -low[2]]) if prop.get("centre") else np.zeros(3)
    entry = {"parts": [], "size": [round(float(v), 4) for v in (high - low)]}
    for material, tris in parts.items():
        rows, lookup, index = [], {}, []
        for tri in tris:
            for loop in tri.loops:
                corner = mesh.loops[loop]
                p = np.array(mesh.vertices[corner.vertex_index].co[:]) + shift
                n = corner.normal
                t = uv[loop].vector
                # Blender is Z-up, the page is Y-up: (x, y, z) becomes (x, z, -y).
                key = (round(p[0], 5), round(p[2], 5), round(-p[1], 5), round(n[0], 2), round(n[2], 2), round(-n[1], 2), round(t[0], 5), round(t[1], 5))
                if key not in lookup:
                    lookup[key] = len(rows)
                    rows.append(key)
                index.append(lookup[key])
        rows = np.array(rows, np.float64)
        entry["parts"].append({
            "glows": "light" in material,
            "vertices": len(rows),
            "position": push(rows[:, 0:3].astype(np.float32)),
            "normal": push(np.clip(np.rint(rows[:, 3:6] * 127), -127, 127).astype(np.int8)),
            "uv": push(rows[:, 6:8].astype(np.float32)),
            "indices": len(index),
            "index": push(np.array(index, np.uint32)),
        })
        print(f"[convert] {name}/{material}: {len(rows)} vertices, {len(index) // 3} triangles", flush=True)
    textures = folder / "textures"
    for kind, suffix, size, quality in (("color", "diff", 1024, 80), ("normal", "nor_gl", prop["detail"], 84), ("gloss", "arm", prop["detail"], 76)):
        out = site / f"{prop['slug']}-{kind}.jpg"
        if not out.exists():
            subprocess.run(["sips", "-s", "format", "jpeg", "-s", "formatOptions", str(quality), "-Z", str(size),
                            str(textures / f"{prop['slug']}_{suffix}_1k.jpg"), "--out", str(out)], check=True, capture_output=True)
        entry[kind] = out.name
    manifest["props"][name] = entry

(site / "props.bin").write_bytes(b"".join(chunks))
(site / "props.json").write_text(json.dumps(manifest))
print("[convert] wrote", offset, "bytes", flush=True)
