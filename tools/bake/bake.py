"""Ray-trace the room's lighting in Blender and save it as light layers.

    blender -b --factory-startup --python tools/bake/bake.py -- <work folder> [site folder] [--quick] [--preview]

Reads room.json and room.bin written by tools/bake/export.js. Writes one image
per light layer plus the lightmap coordinates for every mesh. The page adds the
layers back together with its own colours, so day, dusk, night and the desk
lamp all come from a single bake.
"""
import json
import math
import struct
import sys
import time
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1 :]
work = Path(args[0])
QUICK = "--quick" in args
PREVIEW = "--preview" in args
SIZE = 1024 if QUICK else 2048
SAMPLES = 24 if QUICK else 640
started = time.time()


def log(*message):
    print(f"[bake {time.time() - started:6.1f}s]", *message, flush=True)


manifest = json.loads((work / "room.json").read_text())
blob = (work / "room.bin").read_bytes()


def view(span, dtype):
    offset, count = span
    return np.frombuffer(blob, dtype=dtype, count=count, offset=offset)


# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
prefs.get_devices()
for device in prefs.devices:
    device.use = device.type == "METAL"
scene.cycles.device = "GPU"
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 6
scene.cycles.diffuse_bounces = 4
scene.cycles.sample_clamp_indirect = 8
scene.world = bpy.data.worlds.new("dark")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0

# ---------------------------------------------------------------- materials
target = bpy.data.images.new("bake", SIZE, SIZE, float_buffer=True, is_data=True)
emitters = []  # (emission node, layer, strength)


def shader(index, info):
    material = bpy.data.materials.new(f"m{index}")
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    tone = info["tone"] or [1, 1, 1]
    color = [c * t for c, t in zip(info["color"], tone)]
    if info.get("lit"):
        surface = nodes.new("ShaderNodeBsdfPrincipled")
        surface.inputs["Base Color"].default_value = (*color, 1)
        surface.inputs["Roughness"].default_value = max(0.3, info["roughness"])
        # A light layer records the light arriving at a surface, whatever it is made of. A fully
        # metallic material has no matte response to record, so every surface is baked as matte.
        surface.inputs["Metallic"].default_value = 0
    else:
        surface = nodes.new("ShaderNodeEmission")
        peak = max(color) or 1
        surface.inputs["Color"].default_value = (*[c / peak for c in color], 1)
        # Drawn screens glow by their mean colour. Bare strips and lamps are brighter.
        strength = peak * (5 if info["tone"] else 7)
        emitters.append((surface, info["layer"], strength))
    links.new(surface.outputs[0], out.inputs["Surface"])
    picture = nodes.new("ShaderNodeTexImage")
    picture.image = target
    nodes.active = picture
    return material


materials = [shader(i, info) for i, info in enumerate(manifest["materials"])]


# ---------------------------------------------------------------- geometry
def build(name, records):
    """One Blender object holding many page meshes, in the page's vertex order."""
    positions, normals, uvs, faces, slots, owners = [], [], [], [], [], []
    spans, base = [], 0
    for record in records:
        p = view(record["position"], np.float32).reshape(-1, 3)
        positions.append(p)
        normals.append(view(record["normal"], np.float32).reshape(-1, 3))
        uvs.append(view(record["uv"], np.float32).reshape(-1, 2))
        f = view(record["index"], np.uint32).reshape(-1, 3).astype(np.int64) + base
        faces.append(f)
        slots.append(np.full(len(f), record["material"], np.int32))
        spans.append((base, len(p)))
        base += len(p)
    positions, normals, uvs = np.concatenate(positions), np.concatenate(normals), np.concatenate(uvs)
    faces, slots = np.concatenate(faces), np.concatenate(slots)
    mesh = bpy.data.meshes.new(name)
    mesh.vertices.add(len(positions))
    mesh.vertices.foreach_set("co", positions.ravel())
    mesh.loops.add(len(faces) * 3)
    mesh.loops.foreach_set("vertex_index", faces.ravel().astype(np.int32))
    mesh.polygons.add(len(faces))
    mesh.polygons.foreach_set("loop_start", np.arange(0, len(faces) * 3, 3, dtype=np.int32))
    mesh.polygons.foreach_set("loop_total", np.full(len(faces), 3, np.int32))
    mesh.polygons.foreach_set("material_index", slots)
    mesh.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    for material in materials:
        mesh.materials.append(material)
    mesh.update(calc_edges=True)
    mesh.normals_split_custom_set_from_vertices(normals.tolist())
    assert len(mesh.polygons) == len(faces), "Blender changed the face list"
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    return obj, spans, faces


records = manifest["meshes"]
fixed = [r for r in records if not r["loose"]]
loose = [r for r in records if r["loose"]]
room, room_spans, room_faces = build("room", fixed)
parts = None
if loose:
    parts, part_spans, part_faces = build("parts", loose)
    # Movable pieces take light but leave no shadow burnt into the desk.
    parts.visible_shadow = False
log("built", len(room.data.vertices) + (len(parts.data.vertices) if parts else 0), "vertices")


def slab(name, low, high, tone=0.32):
    """A plain wall that exists only in Blender, to close the room for bounced light."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=[(a + b) / 2 for a, b in zip(low, high)])
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = [abs(b - a) for a, b in zip(low, high)]
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    material.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (tone, tone * 0.95, tone * 0.92, 1)
    material.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.9
    obj.data.materials.append(material)
    return obj


# Blender axes: x right, y into the room toward the window, z up.
slab("ceiling", (-7.2, -9.4, 6.4), (7.2, 2.4, 6.6))
slab("front", (-7.2, -9.6, -3), (7.2, -9.4, 6.6), 0.2)
slab("floor", (-7.2, -9.4, -3.1), (7.2, 2.4, -2.88), 0.16)

# ---------------------------------------------------------------- lights
layers = {"sky": [], "lamp": [], "prac": [], "high": [], "low": []}


def lamp(layer, kind, energy, color, location, aim=None, **options):
    data = bpy.data.lights.new(layer, kind)
    data.energy = energy
    data.color = color
    for key, value in options.items():
        setattr(data, key, value)
    obj = bpy.data.objects.new(layer, data)
    obj.location = location
    if aim is not None:
        obj.rotation_euler = (Vector(aim) - Vector(location)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(obj)
    layers[layer].append((obj, energy))
    return obj


# Daylight and city glow enter only through the window opening.
lamp("sky", "AREA", 260, (1, 1, 1), (-0.275, 2.75, 2.29), aim=(-0.275, 0, 1.6), shape="RECTANGLE", size=7.6, size_y=3.7)
# Two suns: high for day, low and to the left for dusk. Both shine in through the glass.
lamp("high", "SUN", 4, (1, 1, 1), (0, 0, 10), aim=(-0.45, -0.75, 10 - 0.48), angle=math.radians(1.2))
lamp("low", "SUN", 4, (1, 1, 1), (0, 0, 10), aim=(0.46, -0.84, 10 - 0.28), angle=math.radians(2.5))

for light in manifest["lights"]:
    if light["type"] == "SpotLight":
        lamp("lamp", "SPOT", 900, light["color"], light["position"], aim=light["target"],
             spot_size=min(math.pi * 0.95, light["angle"] * 2), spot_blend=light["penumbra"], shadow_soft_size=0.07)
    elif light["type"] == "PointLight":
        lamp("prac", "POINT", light["intensity"] * 26, light["color"], light["position"], shadow_soft_size=0.22)


def show(active):
    """Switch on one layer's lights and glowing surfaces, and nothing else."""
    for name, entries in layers.items():
        for obj, energy in entries:
            obj.data.energy = energy if name in active else 0
    for node, layer, strength in emitters:
        node.inputs["Strength"].default_value = strength if layer in active else 0


# ---------------------------------------------------------------- preview
camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
camera.location = (0.14, -6.39, 1.86)
camera.rotation_euler = (Vector((0.09, 0, 1.26)) - Vector(camera.location)).to_track_quat("-Z", "Y").to_euler()
camera.data.sensor_fit = "VERTICAL"
camera.data.angle_y = math.radians(39)
scene.collection.objects.link(camera)
scene.camera = camera

if PREVIEW:
    scene.render.resolution_x, scene.render.resolution_y = 960, 600
    scene.cycles.samples = 96
    scene.view_settings.view_transform = "Filmic" if "Filmic" in [
        i.identifier for i in scene.view_settings.bl_rna.properties["view_transform"].enum_items] else "AgX"
    for name, active in [("night", ["sky", "prac", "lamp"]), ("lamp", ["lamp"]), ("prac", ["prac"]), ("sky", ["sky"]),
                         ("high", ["high"]), ("low", ["low"])]:
        show(active)
        scene.render.filepath = str(work / f"preview-{name}.png")
        bpy.ops.render.render(write_still=True)
        log("preview", name)
    sys.exit(0)

# ---------------------------------------------------------------- unwrap
# Atlas space goes to what the visitor can see, and more of it to what they see up close.
eyes = [Vector((x, -z, y)) for x, y, z in [
    (0.14, 1.86, 6.39), (0, 1.59, 2.89), (0, 1.49, 3.2),
    (1.12, 1.04, 2.74), (-2.2, 1.9, 6.39), (2.4, 1.9, 6.39), (0.14, 2.5, 6.39)]]
depsgraph = bpy.context.evaluated_depsgraph_get()


def importance(record):
    p = view(record["position"], np.float32).reshape(-1, 3)
    n = view(record["normal"], np.float32).reshape(-1, 3)
    tris = view(record["index"], np.uint32).reshape(-1, 3)
    pick = tris[np.linspace(0, len(tris) - 1, min(48, len(tris))).astype(int)]
    seen, nearest = 0, 1e9
    for corners in pick:
        centre, facing = Vector(p[corners].mean(axis=0).tolist()), Vector(n[corners[0]].tolist())
        for eye in eyes:
            toward = centre - eye
            reach = toward.length
            if facing.dot(toward) >= 0:
                continue
            blocked = scene.ray_cast(depsgraph, eye, toward.normalized(), distance=reach - 0.02)[0]
            if not blocked:
                seen += 1
                nearest = min(nearest, reach)
                break
    if not seen:
        return 0.1
    return (0.12 + 0.88 * math.sqrt(seen / len(pick))) * min(1.7, max(0.45, 3.2 / nearest))


weights = {id(r): importance(r) for r in records}
spread = sorted(weights.values())
log("weighed", len(weights), "meshes: lowest", round(spread[0], 2), "median", round(spread[len(spread) // 2], 2),
    "highest", round(spread[-1], 2), "unseen", sum(1 for w in spread if w <= 0.1))

# Each mesh is a simple solid, so it unfolds cleanly as up to six flat views, one per
# axis direction. A view that falls into separate pieces becomes separate patches.
PAD = 2 if QUICK else 4
patches = []  # [long side, short side, corner uv rows, turned]


def unfold(record, loops, first_loop):
    p = view(record["position"], np.float32).reshape(-1, 3).astype(np.float64)
    tris = view(record["index"], np.uint32).reshape(-1, 3).astype(np.int64)
    corners = p[tris]
    facing = np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0])
    axis = np.abs(facing).argmax(axis=1)
    side = axis * 2 + (facing[np.arange(len(tris)), axis] < 0)
    weight = weights[id(record)]
    # Some shapes arrive with every triangle on its own vertices, so touching is judged by position.
    welded = np.unique(np.round(p, 4), axis=0, return_inverse=True)[1].ravel()[tris]
    for view_id in range(6):
        chosen = np.nonzero(side == view_id)[0]
        if not len(chosen):
            continue
        groups = [chosen]
        if not record.get("copies", 1) > 1 and len(chosen) > 1:
            # Join triangles that share a vertex, so a ring's inner and outer faces part company.
            parent = {}

            def root(v):
                while parent.setdefault(v, v) != v:
                    parent[v] = parent[parent[v]]
                    v = parent[v]
                return v

            for a, b, c in welded[chosen].tolist():
                ra, rb, rc = root(a), root(b), root(c)
                parent[rb] = ra
                parent[rc] = ra
            labels = np.array([root(a) for a in welded[chosen, 0].tolist()])
            groups = [chosen[labels == label] for label in np.unique(labels)]
        u, v = [k for k in range(3) if k != view_id // 2]
        for group in groups:
            flat = corners[group][:, :, (u, v)]
            low = flat.reshape(-1, 2).min(axis=0)
            size = np.maximum(flat.reshape(-1, 2).max(axis=0) - low, 1e-4)
            flat = (flat - low) * weight
            size = size * weight
            turned = size[1] > size[0]
            if turned:
                flat, size = flat[:, :, ::-1], size[::-1]
            rows = (first_loop + group[:, None] * 3 + np.arange(3)).ravel()
            patches.append([float(size[0]), float(size[1]), loops, rows, flat.reshape(-1, 2)])


def lay_out(density):
    """Shelf-pack every patch at a texel density. Returns the rows used and the placements."""
    order = sorted(range(len(patches)), key=lambda i: -patches[i][1])
    x = y = shelf = 0
    placed = {}
    for i in order:
        long_side, short_side = patches[i][0], patches[i][1]
        scale = min(density, (SIZE - 2 * PAD - 1) / long_side)
        w = max(2, math.ceil(long_side * scale)) + 2 * PAD
        h = max(2, math.ceil(short_side * scale)) + 2 * PAD
        if x + w > SIZE:
            x, y, shelf = 0, y + shelf, 0
        placed[i] = (x + PAD, y + PAD, scale)
        x += w
        shelf = max(shelf, h)
    return y + shelf, placed


room_uv = np.zeros((len(room.data.loops), 2), np.float64)
parts_uv = np.zeros((len(parts.data.loops) if parts else 0, 2), np.float64)
for group, store in ((fixed, room_uv), (loose, parts_uv)):
    first = 0
    for record in group:
        unfold(record, store, first)
        first += len(view(record["index"], np.uint32))
low, high = 1.0, 4000.0
for _ in range(28):
    middle = (low + high) / 2
    if lay_out(middle)[0] <= SIZE:
        low = middle
    else:
        high = middle
rows, placed = lay_out(low)
for i, (x, y, scale) in placed.items():
    _, _, store, at, flat = patches[i]
    store[at] = (flat * scale + (x, y)) / SIZE
log(len(patches), "patches at", round(low, 1), "texels per unit, using", round(rows / SIZE * 100), "% of the atlas height")
for obj, store in ((room, room_uv), (parts, parts_uv)):
    if obj is None:
        continue
    obj.data.uv_layers.new(name="light").uv.foreach_set("vector", store.astype(np.float32).ravel())

if "--unwrap-only" in args:
    sys.exit(0)

# ---------------------------------------------------------------- bake
scene.render.bake.margin = PAD
scene.render.bake.use_clear = True


def bake(name, active, kind="DIFFUSE"):
    show(active)
    if kind == "DIFFUSE":
        scene.render.bake.use_pass_color = False
        scene.render.bake.use_pass_direct = True
        scene.render.bake.use_pass_indirect = True
    bpy.ops.object.select_all(action="DESELECT")
    room.select_set(True)
    if parts:
        parts.select_set(True)
    bpy.context.view_layer.objects.active = room
    bpy.ops.object.bake(type=kind)
    pixels = np.empty(SIZE * SIZE * 4, np.float32)
    target.pixels.foreach_get(pixels)
    log("baked", name)
    return pixels.reshape(SIZE, SIZE, 4)[:, :, :3].copy()


def save(name, rgb, scale):
    """Square-root encode so dim light keeps its gradations in eight bits."""
    out = np.ones((SIZE, SIZE, 4), np.float32)
    out[:, :, :3] = np.sqrt(np.clip(rgb / scale, 0, 1))
    image = bpy.data.images.new(name, SIZE, SIZE, alpha=False, is_data=True)
    image.pixels.foreach_set(out.ravel())
    image.file_format = "WEBP"
    image.save(filepath=str(work / f"{name}.webp"), quality=93)
    bpy.data.images.remove(image)


def ceiling(rgb):
    return float(np.percentile(rgb.max(axis=2), 99.8)) * 1.15 or 1.0


result = {"signature": manifest["signature"], "size": SIZE, "layers": {}}
for name in ("sky", "lamp", "prac"):
    rgb = bake(name, [name])
    scale = ceiling(rgb)
    save(name, rgb, scale)
    result["layers"][name] = scale
luma = lambda rgb: rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)
high, low = luma(bake("high", ["high"])), luma(bake("low", ["low"]))
scene.world.light_settings.distance = 0.9
shade = bake("shade", [], "AO")[:, :, 0]
scales = [ceiling(np.stack([c] * 3, axis=2)) for c in (high, low)] + [1.0]
save("suns", np.stack([high / scales[0], low / scales[1], shade], axis=2), 1.0)
result["layers"]["high"], result["layers"]["low"] = scales[0], scales[1]

# ---------------------------------------------------------------- coordinates
# Each page vertex gets one lightmap coordinate. Where an unwrap seam needs a vertex
# in two places, the extra copy and the corners that use it are listed separately.
buffers, entries = [], []
order = {id(r): i for i, r in enumerate(records)}


def collect(obj, spans, faces, group):
    uv = np.empty(len(obj.data.loops) * 2, np.float32)
    obj.data.uv_layers["light"].uv.foreach_get("vector", uv)
    uv = np.clip(np.rint(uv.reshape(-1, 2) * 65535), 0, 65535).astype(np.uint16)
    corners = faces.ravel()
    first = 0
    for record, (base, count) in zip(group, spans):
        tris = len(view(record["index"], np.uint32))
        corner_vertex = corners[first : first + tris] - base
        corner_uv = uv[first : first + tris]
        first += tris
        per_vertex = np.zeros((count, 2), np.uint16)
        seen = np.zeros(count, bool)
        # The first corner to touch a vertex decides its coordinate.
        firsts = np.unique(corner_vertex, return_index=True)[1]
        per_vertex[corner_vertex[firsts]] = corner_uv[firsts]
        seen[corner_vertex[firsts]] = True
        differs = np.abs(corner_uv.astype(np.int32) - per_vertex[corner_vertex].astype(np.int32)).max(axis=1) > 2
        where = np.nonzero(differs)[0]
        keys = np.stack([corner_vertex[where], corner_uv[where, 0], corner_uv[where, 1]], axis=1)
        unique, inverse = np.unique(keys, axis=0, return_inverse=True) if len(where) else (np.zeros((0, 3), np.int64), np.zeros(0, np.int64))
        entries.append((order[id(record)], per_vertex, unique.astype(np.uint32), where.astype(np.uint32), (count + inverse).astype(np.uint32)))


collect(room, room_spans, room_faces, fixed)
if parts:
    collect(parts, part_spans, part_faces, loose)
entries.sort(key=lambda e: e[0])
table = []
offset = 0
for _, per_vertex, extra, where, moved in entries:
    chunk = [per_vertex.tobytes(), extra[:, 0].astype(np.uint32).tobytes(), extra[:, 1:].astype(np.uint16).tobytes(),
             where.tobytes(), moved.tobytes()]
    pad = (-sum(len(c) for c in chunk)) % 4
    data = b"".join(chunk) + b"\0" * pad
    table.append([offset, len(per_vertex), len(extra), len(where)])
    buffers.append(data)
    offset += len(data)
result["meshes"] = table
(work / "light.bin").write_bytes(b"".join(buffers))
(work / "light.json").write_text(json.dumps(result))
log("wrote", offset, "bytes of coordinates for", len(table), "meshes")

# ---------------------------------------------------------------- reflections
# One all-round photograph of the lit room, for glossy surfaces to mirror.
try:
    bpy.ops.mesh.primitive_plane_add(size=1, location=(-0.275, 2.7, 2.29), rotation=(math.radians(90), 0, 0))
    glow = bpy.context.active_object
    glow.scale = (9, 4.6, 1)
    outside = bpy.data.materials.new("outside")
    outside.use_nodes = True
    outside.node_tree.nodes.clear()
    emit = outside.node_tree.nodes.new("ShaderNodeEmission")
    emit.inputs["Color"].default_value = (0.08, 0.3, 0.46, 1)
    emit.inputs["Strength"].default_value = 1.2
    outside.node_tree.links.new(emit.outputs[0], outside.node_tree.nodes.new("ShaderNodeOutputMaterial").inputs["Surface"])
    glow.data.materials.append(outside)
    show(["sky", "prac", "lamp"])
    around = bpy.data.objects.new("around", bpy.data.cameras.new("around"))
    around.data.type = "PANO"
    around.data.panorama_type = "EQUIRECTANGULAR"
    around.location = (0, -2.4, 1.5)
    # Facing +x with z up puts the picture's middle where the page expects it.
    around.rotation_euler = Vector((1, 0, 0)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(around)
    scene.camera = around
    scene.render.resolution_x, scene.render.resolution_y = (512, 256) if QUICK else (1024, 512)
    scene.cycles.samples = 32 if QUICK else 128
    scene.view_settings.view_transform = "Standard"
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 88
    scene.render.filepath = str(work / "around.jpg")
    bpy.ops.render.render(write_still=True)
    log("photographed the room for reflections")
except Exception as problem:  # reflections are a bonus; the light layers are already saved
    log("skipped reflections:", problem)

# ---------------------------------------------------------------- deliver
places = [a for a in args[1:] if not a.startswith("--")]
if places:
    import shutil

    site = Path(places[0])
    site.mkdir(parents=True, exist_ok=True)
    for name in ("sky.webp", "lamp.webp", "prac.webp", "suns.webp", "light.bin", "light.json", "around.jpg"):
        if (work / name).exists():
            shutil.copy(work / name, site / name)
    log("copied the bake to", site)
