"""Turns one standing 3D person into somebody who can walk the street outside the window.

    blender -b -P tools/street-people/make.py -- person.glb my-friend

See README.md next to this file. Writes assets/city/live/own/my-friend.json, .bin and .webp.
"""
import argparse
import json
import math
import os
import re
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "assets", "city", "live", "own")
DETAIL = (1800, 500, 140)  # triangles near, further away, far away
SHEET = 512                # the clothes picture, in pixels
SPACE = 1.5                # places are stored as -1 to 1 times this, in body heights
ARM = (3, 4, 5, 6)


def stop(why):
    print("\nSTOPPED: " + why + "\n")
    sys.stdout.flush()
    os._exit(1)


def options():
    p = argparse.ArgumentParser(prog="make.py")
    p.add_argument("model", help="a .glb, .gltf, .fbx or .obj file with one standing person")
    p.add_argument("name", help="what cast.js calls them: small letters, numbers and dashes")
    p.add_argument("--turn", type=float, default=0, help="degrees to turn them, when they do not face forward")
    p.add_argument("--hands", choices=("auto", "free", "busy"), default="auto", help="free: the arms swing. busy: they hold something, so the arms stay as they are")
    p.add_argument("--coat", choices=("auto", "yes", "no"), default="auto", help="yes for long coats, skirts and dresses")
    p.add_argument("--picture", help="also save a picture of the result here (.png)")
    o = p.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", o.name):
        stop("the name may only have small letters, numbers and dashes")
    if not os.path.isfile(o.model):
        stop("there is no file " + o.model)
    return o


# ---------------------------------------------------------------- bringing the person in
def points(mesh):
    v = np.empty(len(mesh.vertices) * 3)
    mesh.vertices.foreach_get("co", v)
    return v.reshape(-1, 3)


def bring_in(path, turn):
    """One mesh, one unit tall, feet on the ground, looking towards -y."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    kind = os.path.splitext(path)[1].lower()
    if kind in (".glb", ".gltf"):
        bpy.ops.import_scene.gltf(filepath=path)
    elif kind == ".fbx":
        bpy.ops.import_scene.fbx(filepath=path)
    elif kind == ".obj":
        bpy.ops.wm.obj_import(filepath=path)
    else:
        stop("only .glb, .gltf, .fbx and .obj files work, not " + (kind or "this one"))
    dg, scene = bpy.context.evaluated_depsgraph_get(), bpy.context.scene.collection
    parts = []
    for o in [o for o in bpy.data.objects if o.type == "MESH" and not o.hide_render and len(o.data.polygons)]:
        mesh = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)  # as posed in the file
        if not mesh.uv_layers:
            mesh.uv_layers.new(name="uv")
        mesh.uv_layers.active.name = "uv"
        mesh.transform(o.matrix_world)
        part = bpy.data.objects.new("part", mesh)
        scene.objects.link(part)
        parts.append(part)
    if not parts:
        stop("the file has no 3D shape in it")
    bpy.ops.object.select_all(action="DESELECT")
    for part in parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    mesh = parts[0].data
    v, a = points(mesh), math.radians(turn)
    v = v @ np.array([[math.cos(a), math.sin(a), 0], [-math.sin(a), math.cos(a), 0], [0, 0, 1]])
    lo, hi = v.min(0), v.max(0)
    if hi[2] - lo[2] < 1.3 * (hi[1] - lo[1]):
        stop("this does not look like a standing person: they must stand upright")
    v = (v - [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]]) / (hi[2] - lo[2])
    if np.percentile(np.abs(v[:, 0]), 99.5) > 0.34:
        stop("the arms are held out sideways. Pose them hanging down first (in Mixamo or Blender), then try again")
    mesh.vertices.foreach_set("co", v.ravel())
    mesh.update()
    mesh.shade_smooth()
    return mesh


def look_of(material):
    """The clothes picture of a material, or its plain colour."""
    plain = np.array([0.5, 0.5, 0.5])
    if not material:
        return None, plain
    if not material.node_tree:
        return None, np.array(material.diffuse_color[:3]) ** (1 / 2.2)
    for node in material.node_tree.nodes:
        if node.type == "BSDF_PRINCIPLED":
            put = node.inputs["Base Color"]
            plain = np.clip(np.array(put.default_value[:3]), 0, 1) ** (1 / 2.2)
            todo = [link.from_node for link in put.links]
            while todo:
                n = todo.pop(0)
                if n.type == "TEX_IMAGE" and n.image:
                    return n.image, plain
                todo += [link.from_node for i in n.inputs for link in i.links]
    return None, plain


def one_sheet(mesh):
    """All the clothes on one picture, and the shape's picture places moved to match."""
    count = max(1, len(mesh.materials))
    side = math.ceil(math.sqrt(count))
    cell = SHEET // side
    sheet = np.zeros((SHEET, SHEET, 3), np.float32)
    for i in range(count):
        image, plain = look_of(mesh.materials[i] if i < len(mesh.materials) else None)
        r, c = divmod(i, side)
        block = np.ones((cell, cell, 3), np.float32) * plain
        if image and image.size[0]:
            small = image.copy()
            small.scale(cell, cell)
            block = np.array(small.pixels[:], np.float32).reshape(cell, cell, -1)
            block = block[..., :3] if block.shape[2] > 2 else np.repeat(block[..., :1], 3, 2)
        sheet[r * cell:(r + 1) * cell, c * cell:(c + 1) * cell] = block
    loops, uv, which = len(mesh.loops), np.empty(len(mesh.loops) * 2), np.empty(len(mesh.polygons), int)
    mesh.uv_layers["uv"].data.foreach_get("uv", uv)
    mesh.polygons.foreach_get("material_index", which)
    totals = np.empty(len(mesh.polygons), int)
    mesh.polygons.foreach_get("loop_total", totals)
    which = np.minimum(np.repeat(which, totals), count - 1)
    uv = uv.reshape(loops, 2)
    outside = (uv < -0.001) | (uv > 1.001)
    uv = np.where(outside, uv % 1, np.clip(uv, 0, 1))
    if side > 1:
        inset = 1.5 / cell
        uv = (np.stack([which % side, which // side], 1) + np.clip(uv, inset, 1 - inset)) * cell / SHEET
    mesh.uv_layers["uv"].data.foreach_set("uv", uv.ravel())
    return sheet


# ---------------------------------------------------------------- finding the joints
def two(x):
    """Splits a slice through the legs into left and right."""
    a, b = np.percentile(x, 10), np.percentile(x, 90)
    for _ in range(12):
        k = np.abs(x - a) < np.abs(x - b)
        if k.all() or not k.any():
            break
        a, b = x[k].mean(), x[~k].mean()
    return np.abs(x - a) < np.abs(x - b), a, b


def joints(v):
    """Joints in body heights. The left arm and leg are the ones at negative x."""
    def slice_(z, d=0.02):
        got = v[np.abs(v[:, 2] - z) < d]
        while len(got) < 6 and d < 0.2:
            d *= 1.5
            got = v[np.abs(v[:, 2] - z) < d]
        return got

    J, body = {}, slice_(0.62, 0.05)
    mx, my, legs = np.median(body[:, 0]), np.median(body[:, 1]), []
    for z in (0.42, 0.27, 0.05):
        q = slice_(z, 0.025)
        q = q[np.abs(q[:, 0] - mx) < 0.16] if (np.abs(q[:, 0] - mx) < 0.16).sum() > 5 else q
        k, a, b = two(q[:, 0])
        if b - a < 0.035:
            a, b = q[:, 0].mean() - 0.045, q[:, 0].mean() + 0.045
            k = q[:, 0] < (a + b) / 2
        deep = [q[s][:, 1].mean() if s.any() else my for s in (k, ~k)]
        legs.append((np.array([a, deep[0], z]), np.array([b, deep[1], z])))
    for i, n in enumerate("LR"):
        knee, ankle = legs[1][i], legs[2][i]
        J["hip" + n] = np.array([mx + (-0.048 if i == 0 else 0.048), my, 0.52])
        J["kne" + n] = knee
        J["ank" + n] = np.array([ankle[0], ankle[1] + 0.012, 0.045])
        J["toe" + n] = np.array([ankle[0], ankle[1] - 0.075, 0.01])
    J["pel"], J["che"] = np.array([mx, my, 0.53]), np.array([mx, my, 0.60])
    J["nek"], J["top"] = np.array([mx, np.median(slice_(0.84)[:, 1]), 0.845]), np.array([mx, my, 1.0])
    q = slice_(0.80)
    wide = np.percentile(np.abs(q[:, 0] - mx), 92)
    for i, n in enumerate("LR"):  # arms: at each height the outermost lump on either side
        sg = -1 if i == 0 else 1
        J["sho" + n], pts = np.array([mx + sg * (wide - 0.028), np.median(q[:, 1]), 0.805]), []
        for z in (0.64, 0.50, 0.455):
            t = slice_(z, 0.022)
            d = sg * (t[:, 0] - mx)
            k = d > np.percentile(d, 99.5) - 0.055
            pts.append(np.array([t[k][:, 0].mean(), t[k][:, 1].mean(), z]))
        J["elb" + n], J["wri" + n], J["tip" + n] = pts[0], pts[1], pts[2] + np.array([0, 0, -0.04])
    return {k: [round(float(x), 4) for x in a] for k, a in J.items()}


def ramp(x, lo, hi):
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def near(p, a, b):
    d = b - a
    t = np.clip(((p - a) @ d) / max(d @ d, 1e-9), 0, 1)
    return np.linalg.norm(p - a - t[:, None] * d, axis=1)


def skin(v, J, hands, coat):
    """Two bones and one weight for every point. The weight is the share of the first bone."""
    P, z, n = {k: np.array(a) for k, a in J.items()}, v[:, 2], len(v)
    A, B, W = np.zeros(n, int), np.zeros(n, int), np.ones(n)
    mid = (P["kneL"][0] + P["kneR"][0]) / 2
    right = v[:, 0] > np.interp(z, [0.05, 0.3, 0.5], [(P["ankL"][0] + P["ankR"][0]) / 2, mid, P["pel"][0]])
    thigh, shin, foot = np.where(right, 9, 7), np.where(right, 10, 8), np.where(right, 12, 11)
    k = z < 0.56
    A[k], B[k], W[k] = thigh[k], 0, 1 - ramp(z, 0.46, 0.56)[k]
    k = z < 0.34
    A[k], B[k], W[k] = shin[k], thigh[k], 1 - ramp(z, 0.22, 0.32)[k]
    k = z < 0.075
    A[k], B[k], W[k] = foot[k], shin[k], 1 - ramp(z, 0.035, 0.075)[k]
    k = z >= 0.56
    A[k], B[k], W[k] = 1, 0, ramp(z, 0.54, 0.66)[k]
    k = z > 0.80
    A[k], B[k], W[k] = 2, 1, ramp(z, 0.82, 0.865)[k]
    if coat:  # a skirt or an open coat hangs from the hips and follows the legs only a little
        for i, s in enumerate("LR"):
            k = (right if i else ~right) & (z < 0.56) & (z > 0.16) & (near(v, P["hip" + s], P["kne" + s]) > 0.045)
            A[k], B[k], W[k] = 9 if i else 7, 0, np.minimum(1 - ramp(z, 0.46, 0.56)[k], 0.38)
    if hands == "free":
        for i, s in enumerate("LR"):
            sg = -1 if i == 0 else 1
            sho, elb, wri, tip = (P[q + s] for q in ("sho", "elb", "wri", "tip"))
            close = np.minimum(near(v, sho, elb), near(v, elb, tip))
            inward = sg * (v[:, 0] - np.interp(z, [tip[2], wri[2], elb[2], sho[2]], [tip[0], wri[0], elb[0], sho[0]]))
            arm = (close < 0.06) & (inward > -0.031) & (z < 0.845) & (z > tip[2] - 0.09) & (sg * (v[:, 0] - P["pel"][0]) > 0.055)
            low, up = arm & (z < elb[2] + 0.03), arm & (z >= elb[2] + 0.03)
            A[low], B[low], W[low] = 4 + 2 * i, 3 + 2 * i, 1 - ramp(z, elb[2] - 0.03, elb[2] + 0.03)[low]
            A[up], B[up], W[up] = 3 + 2 * i, 1, (1 - ramp(z, 0.775, 0.845) * 0.85)[up]
    elif hands == "busy":  # what the hands hold follows the chest, also when it hangs low
        k = (np.abs(v[:, 0] - P["pel"][0]) > 0.135) & (z > 0.40) & (z < 0.60)
        A[k], B[k], W[k] = 1, 1, 1
    return A, B, W


def cut(tri, A, B, W, co, J, hands, coat):
    """Scans melt sleeves into coats and one trouser leg into the other. Where a triangle bridges two such
    parts it stays with the body, so a lifted arm leaves the coat behind instead of pulling it along."""
    a, b, w, z = A[tri].copy(), B[tri].copy(), W[tri].copy(), co[tri][:, :, 2].mean(1)
    if hands == "free":
        A0, B0, W0 = skin(co, J, "none", coat)
        m = np.isin(a, ARM)
        web = m.any(1) & ~m.all(1) & (z < min(J["shoL"][2], J["shoR"][2]) - 0.055)
        a[web], b[web], w[web] = A0[tri][web], B0[tri][web], W0[tri][web]
    left, right = np.isin(a, (7, 8, 11)), np.isin(a, (9, 10, 12))
    for t in np.flatnonzero(left.any(1) & right.any(1) & (z < (0.20 if coat else 0.44))):
        k = 0 if a[t, 0] >= 7 else 1
        a[t], b[t], w[t] = a[t, k], b[t, k], w[t, k]
    held = (a == 1) & (b == 1)
    web = held.any(1) & np.isin(a, (7, 8, 9, 10)).any(1) & (z < 0.46)  # a bag against a leg stays with the hand
    a[web], b[web], w[web] = 1, 1, 1
    return a.ravel(), b.ravel(), w.ravel()


# ---------------------------------------------------------------- writing it small
def fewer(mesh, most):
    o = bpy.data.objects.new("fewer", mesh)
    bpy.context.scene.collection.objects.link(o)
    o.modifiers.new("d", "DECIMATE").ratio = min(1, most / max(1, sum(len(p.vertices) - 2 for p in mesh.polygons)))
    o.modifiers.new("t", "TRIANGULATE")
    dg = bpy.context.evaluated_depsgraph_get()
    small = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    bpy.data.objects.remove(o)
    return small


class Pack:
    def __init__(self):
        self.parts, self.at = [], 0

    def add(self, values):
        raw = values.tobytes()
        raw += b"\0" * (-len(raw) % 4)
        place = [self.at, int(values.size)]
        self.parts.append(raw)
        self.at += len(raw)
        return place

    def shape(self, vi, co, no, uv, extra):
        row = np.concatenate([np.round(np.clip(co[vi] / SPACE, -1, 1) * 32767), np.round(no * 127), np.round(np.clip(uv, 0, 1) * 65535), extra], 1).astype(np.int64)
        _, first, back = np.unique(row, axis=0, return_index=True, return_inverse=True)
        u = row[first]
        normal = np.concatenate([u[:, 3:6], np.zeros((len(u), 1))], 1)
        return {"p": self.add(u[:, :3].astype(np.int16)), "n": self.add(normal.astype(np.int8)), "t": self.add(u[:, 6:8].astype(np.uint16)),
                "b": self.add(u[:, 8:12].astype(np.uint8)), "i": self.add(back.reshape(-1).astype(np.uint16)), "count": len(u)}


def corners(mesh):
    n = len(mesh.loops)
    vi, uv, no = np.empty(n, int), np.empty(n * 2), np.empty(n * 3)
    mesh.loops.foreach_get("vertex_index", vi)
    mesh.uv_layers["uv"].data.foreach_get("uv", uv)
    mesh.corner_normals.foreach_get("vector", no)
    return vi, uv.reshape(-1, 2), no.reshape(-1, 3)


def main():
    o = options()
    mesh = bring_in(os.path.abspath(o.model), o.turn)
    sheet = one_sheet(mesh)
    v = points(mesh)
    J = joints(v)
    hands = o.hands
    if hands == "auto":  # hanging arms leave two lumps at hand height, well outside the hips
        hand, hip = v[np.abs(v[:, 2] - 0.47) < 0.03], v[np.abs(v[:, 2] - 0.36) < 0.03]
        reach = [np.percentile(s * (hand[:, 0] - J["pel"][0]), 98) - np.percentile(s * (hip[:, 0] - J["pel"][0]), 98) for s in (-1, 1)]
        hands = "free" if min(reach) > 0.012 else "busy"
    pack, lods, tone, coat = Pack(), [], None, o.coat == "yes"
    for most in DETAIL:
        small = fewer(mesh, most)
        co, (vi, uv, no) = points(small), corners(small)
        px = sheet[np.clip((uv[:, 1] * SHEET).astype(int), 0, SHEET - 1), np.clip((uv[:, 0] * SHEET).astype(int), 0, SHEET - 1)]
        seen, times = np.zeros((len(co), 3)), np.zeros(len(co))
        np.add.at(seen, vi, px)
        np.add.at(times, vi, 1)
        seen /= np.maximum(times, 1)[:, None]
        z = co[:, 2]
        if tone is None:
            def usual(lo, hi):
                k = (z > lo) & (z < hi)
                return np.median(seen[k], 0) if k.any() else np.array([0.4, 0.4, 0.4])
            chest, hip, knee = usual(0.62, 0.76), usual(0.40, 0.48), usual(0.20, 0.30)
            tone = [round(float(q), 3) for q in (*chest, *knee)]
            if o.coat == "auto":
                coat = bool(np.abs(chest - hip).max() < 0.07 and np.abs(chest - knee).max() > 0.05)
        A, B, W = skin(co, J, hands, coat)
        part = np.zeros(len(co))  # 0 stays as it is, 1 can take the colour `top`, 2 the colour `bottom`
        part[(z > (0.36 if coat else 0.52)) & (z < 0.835)] = 1
        part[(z <= (0.36 if coat else 0.52)) & (z > 0.09)] = 2
        part[np.isin(A, ARM) & (z > 0.50)] = 1
        part[np.isin(A, (4, 6)) & (z < max(J["wriL"][2], J["wriR"][2]) - 0.01)] = 0
        bare = (seen[:, 0] > seen[:, 2] * 1.25) & (seen[:, 0] > 0.45) & (seen[:, 1] < seen[:, 0] * 0.86) & (seen[:, 1] > seen[:, 0] * 0.5)
        if hands == "busy":
            part[bare & (z > 0.5) & (np.abs(co[:, 1] - J["pel"][1]) > 0.05)] = 0
        a, b, w = cut(vi.reshape(-1, 3), A, B, W, co, J, hands, coat)
        lods.append(pack.shape(vi, co, no, uv, np.stack([a, b, np.round(w * 255), part[vi]], 1)))
    os.makedirs(OUT, exist_ok=True)
    base = os.path.normpath(os.path.join(OUT, o.name))
    with open(base + ".bin", "wb") as f:
        f.write(b"".join(pack.parts))
    with open(base + ".json", "w") as f:
        json.dump({"arms": "d" if hands == "free" else "f", "top": 1, "j": J, "tone": tone, "coat": coat, "lod": lods}, f, separators=(",", ":"))
    image = bpy.data.images.new("sheet", SHEET, SHEET)
    px = np.ones((SHEET, SHEET, 4), np.float32)
    px[..., :3] = sheet
    image.pixels.foreach_set(px.ravel())
    scene = bpy.context.scene
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.quality = 84
    scene.view_settings.view_transform = "Raw"
    image.save_render(base + ".webp", scene=scene)
    size = sum(os.path.getsize(base + e) for e in (".bin", ".json", ".webp"))
    print(f"\nDONE: {o.name}, {round(size / 1024)} KB, hands {hands}, {'long coat or skirt' if coat else 'no long coat'}")
    print(f'Now add this line to STARS in assets/js/desk/cast.js:\n  {{ name: "{o.name}", body: "own:{o.name}", at: [2, 55] }},\n')
    if o.picture:
        picture(mesh, o.picture)


def picture(mesh, path):
    """A quick look from the front, to check which way they face."""
    scene = bpy.context.scene
    o = bpy.data.objects.new("look", mesh)
    for other in list(bpy.data.objects):
        if other != o:
            bpy.data.objects.remove(other)
    scene.collection.objects.link(o)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    scene.collection.objects.link(cam)
    cam.location, cam.rotation_euler = (0, -3, 0.5), (math.pi / 2, 0, 0)
    cam.data.type, cam.data.ortho_scale = "ORTHO", 1.1
    scene.camera, scene.render.engine = cam, "BLENDER_WORKBENCH"
    scene.display.shading.color_type, scene.display.shading.light = "TEXTURE", "STUDIO"
    scene.render.resolution_x = scene.render.resolution_y = 600
    scene.view_settings.view_transform = "Standard"
    scene.display.shading.background_type, scene.display.shading.background_color = "VIEWPORT", (0.3, 0.3, 0.33)
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = os.path.abspath(path)
    bpy.ops.render.render(write_still=True)


main()
