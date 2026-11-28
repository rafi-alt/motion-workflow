"""Render preview stills of the film at the film seconds you list.

    PREVIEW   blender -b moonapp_quran_night.blend -P scripts/render_previews.py -- --scale 0.35 --samples 64 1 5 9.5

Writes renders/tests/t{seconds:05.2f}.png (t01.00.png, t09.50.png, ...), 8-bit PNG, overwriting
older previews. --scale is the fraction of the full 2048x1536 frame (default 0.35); --samples is
the Cycles sample count (default 64). Uses the OptiX GPU.

This script never saves the .blend, and puts back every render setting it changes, so the file's
final-render settings are untouched.

Before the film's own camera and lights exist (Tasks 6-7), previews use stand-ins that are removed
again after rendering (ruling R12): a camera at the establish view (40 degrees elevation, the open
book filling 84% of the frame width) when the scene has no camera, two lights (a warm key over the
pages, a cool moon rim from behind) when it has no lights, and a dim night world when it has none.
"""
import argparse
import math
import sys
import time
import traceback
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

SCRIPTS = Path(__file__).resolve().parent
if str(SCRIPTS) not in sys.path:
    sys.path.insert(0, str(SCRIPTS))

from moonapp import common, render_setup  # noqa: E402

# Stand-in establish view (spec §5; the reference player's camera: 38 degree vertical field of view).
PREVIEW_ELEVATION = math.radians(40.0)
PREVIEW_BOOK_WIDTH = 0.84
PREVIEW_VFOV = math.radians(38.0)


def parse_args(argv):
    parser = argparse.ArgumentParser(prog="render_previews.py", description=__doc__.split("\n\n")[0])
    parser.add_argument("--scale", type=float, default=0.35, help="fraction of the full frame size (0 to 1]")
    parser.add_argument("--samples", type=int, default=64, help="Cycles samples per pixel")
    parser.add_argument("seconds", type=float, nargs="+", help="film times in seconds, e.g. 1 5 9.5")
    args = parser.parse_args(argv)
    if not 0.0 < args.scale <= 1.0:
        parser.error(f"--scale must be above 0 and at most 1, got {args.scale}")
    if args.samples < 1:
        parser.error(f"--samples must be at least 1, got {args.samples}")
    duration = common.load_timeline()["duration"]
    for s in args.seconds:
        if not 0.0 <= s <= duration:
            parser.error(f"{s} s is outside the film (0 to {duration:g} s)")
    return args


def preview_path(seconds):
    return common.PREVIEW_DIR / f"t{seconds:05.2f}.png"


def _book_corners(scene):
    """World-space bounding-box corners of the open book (Book_Cover), else of every mesh in the scene."""
    cover = scene.objects.get("Book_Cover")
    objects = [cover] if cover is not None else [o for o in scene.objects if o.type == "MESH"]
    if not objects:
        raise RuntimeError("nothing to frame: the scene has no Book_Cover and no meshes")
    return [o.matrix_world @ Vector(c) for o in objects for c in o.bound_box]


def _aim(location, target):
    return Matrix.LocRotScale(location, (target - location).to_track_quat("-Z", "Y"), None)


def add_preview_camera(scene):
    """Stand-in establish camera: 40 degrees above the book, the book 84% of the frame width."""
    corners = _book_corners(scene)
    target = sum(corners, Vector()) / len(corners)
    data = bpy.data.cameras.new("PreviewCamera")
    data.sensor_fit, data.angle_y = "VERTICAL", PREVIEW_VFOV
    data.clip_start, data.clip_end = 0.05, 1000.0
    cam = bpy.data.objects.new("PreviewCamera", data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    back = Vector((0.0, -math.cos(PREVIEW_ELEVATION), math.sin(PREVIEW_ELEVATION)))

    def width_at(distance):
        cam.matrix_world = _aim(target + back * distance, target)
        xs = [world_to_camera_view(scene, cam, p).x for p in corners]
        return max(xs) - min(xs)

    near, far = 0.1, 1000.0                 # the book's width on screen shrinks with distance
    for _ in range(60):
        mid = (near + far) / 2
        near, far = (mid, far) if width_at(mid) > PREVIEW_BOOK_WIDTH else (near, mid)
    width_at(far)
    print(f"PREVIEW: no camera in the file; using a stand-in at 40 deg, {far:.2f} m from the book")
    return [cam], [data]


def add_preview_lights(scene):
    """Stand-in lights until Task 6: a warm disc key over the pages and a cool moon rim from behind-left."""
    corners = _book_corners(scene)
    target = sum(corners, Vector()) / len(corners)
    key = bpy.data.lights.new("PreviewKey", "AREA")
    key.shape, key.size, key.energy = "DISK", 1.2, 70.0
    key.use_temperature, key.temperature = True, 4300.0     # mildly warm, so materials read near their hex
    moon = bpy.data.lights.new("PreviewMoon", "SUN")
    moon.energy, moon.angle = 0.6, math.radians(1.5)
    moon.use_temperature, moon.temperature = True, 9000.0
    objects = []
    for data, offset in ((key, Vector((0.7, -0.5, 1.7))), (moon, Vector((-0.6, 1.0, 0.85)))):
        obj = bpy.data.objects.new(data.name, data)
        scene.collection.objects.link(obj)
        obj.matrix_world = _aim(target + offset, target)
        objects.append(obj)
    print("PREVIEW: no lights in the file; using a stand-in key and moon rim")
    return objects, [key, moon]


def add_preview_world(scene):
    world = bpy.data.worlds.new("PreviewWorld")
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.012, 0.02, 0.045, 1.0)
    scene.world = world
    return world


def render_previews(scene, seconds_list, scale, samples):
    stand_in_objects, stand_in_data, stand_in_world = [], [], None
    if scene.camera is None:
        objs, data = add_preview_camera(scene)
        stand_in_objects += objs
        stand_in_data += data
    if not any(o.type == "LIGHT" for o in scene.objects):
        objs, data = add_preview_lights(scene)
        stand_in_objects += objs
        stand_in_data += data
    if scene.world is None:
        stand_in_world = add_preview_world(scene)
    try:
        return _render(scene, seconds_list, scale, samples)
    finally:
        for obj in stand_in_objects:
            bpy.data.objects.remove(obj)
        for data in stand_in_data:
            (bpy.data.cameras if isinstance(data, bpy.types.Camera) else bpy.data.lights).remove(data)
        if stand_in_world is not None:
            scene.world = None
            bpy.data.worlds.remove(stand_in_world)


def _render(scene, seconds_list, scale, samples):
    print("PREVIEW: OptiX device:", ", ".join(render_setup.enable_optix()))
    common.PREVIEW_DIR.mkdir(parents=True, exist_ok=True)

    render, image = scene.render, scene.render.image_settings
    saved = dict(
        frame=scene.frame_current, samples=scene.cycles.samples, percentage=render.resolution_percentage,
        filepath=render.filepath, overwrite=render.use_overwrite, placeholder=render.use_placeholder,
        file_format=image.file_format, color_mode=image.color_mode, color_depth=image.color_depth,
    )
    written = []
    try:
        scene.cycles.samples = samples
        render.resolution_percentage = max(1, round(scale * 100))
        render.use_overwrite, render.use_placeholder = True, False
        image.file_format, image.color_mode, image.color_depth = "PNG", "RGB", "8"
        for seconds in seconds_list:
            frame = min(common.t2f(seconds), scene.frame_end)    # 44.0 s is the end boundary, frame 1320 is the last
            scene.frame_set(frame)
            path = preview_path(seconds)
            render.filepath = str(path)
            started = time.time()
            bpy.ops.render.render(write_still=True)
            print(f"PREVIEW: {seconds:g} s (frame {frame}) -> {path} in {time.time() - started:.1f} s")
            written.append(path)
    finally:
        scene.frame_set(saved["frame"])
        scene.cycles.samples = saved["samples"]
        render.resolution_percentage = saved["percentage"]
        render.filepath = saved["filepath"]
        render.use_overwrite, render.use_placeholder = saved["overwrite"], saved["placeholder"]
        image.file_format, image.color_mode, image.color_depth = (
            saved["file_format"], saved["color_mode"], saved["color_depth"])
    return written


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    args = parse_args(argv)
    render_previews(bpy.context.scene, args.seconds, args.scale, args.samples)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        traceback.print_exc()
        sys.exit(1)
