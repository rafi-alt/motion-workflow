"""Render verse 2 as built (Word_1..Word_4) flat, black on white, face-on, for the Arabic check.

Run by scripts/check_arabic.ps1, which passes the layout it used for its GDI+ image:

    blender -b moonapp_quran_night.blend --python-exit-code 1 -P scripts/render_arabic_check.py -- \
        --px-per-em 160 --width 1300 --height 420 --margin 80 --baseline 250 [--gdi text/check_gdi.png]

The picture matches check_gdi.png's layout: px-per-em pixels per em, the right end of the verse's
advance box `margin` px from the right edge, the baseline `baseline` px from the top. It goes to
renders/tests/check_blender.png. With --gdi it also writes renders/tests/check_arabic.png (GDI+ on
top, Blender in the middle, overlay at the bottom: black = both, red = GDI+ only, blue = Blender
only) and prints how much ink the two share. Uses Workbench; never saves the .blend.
"""
import argparse
import sys
import traceback
from pathlib import Path

import bpy
import numpy as np

SCRIPTS = Path(__file__).resolve().parent
if str(SCRIPTS) not in sys.path:
    sys.path.insert(0, str(SCRIPTS))

from moonapp import book, common  # noqa: E402

OUT_DIR = common.PREVIEW_DIR


def parse_args(argv):
    parser = argparse.ArgumentParser(prog="render_arabic_check.py")
    for name in ("--px-per-em", "--width", "--height", "--margin", "--baseline"):
        parser.add_argument(name, type=int, required=True)
    parser.add_argument("--gdi", type=Path, help="check_gdi.png from check_arabic.ps1, to overlay")
    return parser.parse_args(argv)


def render_words(args, path):
    shaped = book.load_shaped()
    words = [bpy.data.objects[f"Word_{k}"] for k in range(1, 5)]
    item = shaped["items"]["1:2:1"]
    x0, y0, x1, y1 = (float(v) for v in item["bbox"])
    scale = book.EM / float(shaped["units_per_em"])
    origin = words[0].matrix_world.translation          # Word_1's origin is its ink-box centre
    right = origin.x + (float(item["advance"]) - (x0 + x1) / 2) * scale
    baseline = origin.y - (y0 + y1) / 2 * scale
    per_px = book.EM / args.px_per_em

    scene = bpy.data.scenes.new("ArabicCheck")
    for word in words:
        twin = bpy.data.objects.new("check_" + word.name, word.data)
        scene.collection.objects.link(twin)
        twin.matrix_world = word.matrix_world.copy()
    cam_data = bpy.data.cameras.new("check_camera")
    cam_data.type, cam_data.ortho_scale = "ORTHO", args.width * per_px
    cam_data.clip_start, cam_data.clip_end = 0.01, 10.0
    cam = bpy.data.objects.new("check_camera", cam_data)
    scene.collection.objects.link(cam)
    cam.location = (right - (args.width / 2 - args.margin) * per_px,
                    baseline + (args.baseline - args.height / 2) * per_px,
                    origin.z + 1.0)                     # looking straight down at the page, page top up
    scene.camera = cam

    scene.world = bpy.data.worlds.new("check_white")
    scene.world.color = (1.0, 1.0, 1.0)
    scene.render.engine = "BLENDER_WORKBENCH"
    shading = scene.display.shading
    shading.light, shading.color_type, shading.single_color = "FLAT", "SINGLE", (0.0, 0.0, 0.0)
    scene.display.render_aa = "32"
    scene.view_settings.view_transform, scene.view_settings.look = "Standard", "None"
    render = scene.render
    render.resolution_x, render.resolution_y, render.resolution_percentage = args.width, args.height, 100
    render.film_transparent = False
    render.image_settings.file_format, render.image_settings.color_mode = "PNG", "RGB"
    render.image_settings.color_depth = "8"
    render.filepath = str(path)
    bpy.ops.render.render(write_still=True, scene=scene.name)
    print(f"CHECK: Blender rendered Word_1..Word_4 -> {path}")


def _ink(path):
    """Ink amount per pixel (0 = white paper, 1 = black), rows top to bottom."""
    image = bpy.data.images.load(str(path), check_existing=False)
    w, h = image.size
    px = np.array(image.pixels[:], dtype=np.float32).reshape(h, w, image.channels)[::-1]
    bpy.data.images.remove(image)
    return 1.0 - px[:, :, :3].mean(axis=2)


def compose(gdi_path, blender_path, out_path):
    gdi, blend = _ink(gdi_path), _ink(blender_path)
    if gdi.shape != blend.shape:
        raise RuntimeError(f"image sizes differ: GDI+ {gdi.shape}, Blender {blend.shape}")
    h, w = gdi.shape

    def grey(ink):
        return np.repeat((1.0 - ink)[:, :, None], 3, axis=2)

    overlay = np.stack([1.0 - blend, 1.0 - np.maximum(gdi, blend), 1.0 - gdi], axis=2)
    gap = np.full((8, w, 3), 0.75, dtype=np.float32)
    rows = np.concatenate([grey(gdi), gap, grey(blend), gap, overlay], axis=0)
    out = bpy.data.images.new("check_arabic", w, rows.shape[0], alpha=False)
    rgba = np.concatenate([rows[::-1], np.ones(rows.shape[:2] + (1,), dtype=np.float32)], axis=2)
    out.pixels.foreach_set(rgba.ravel())
    out.filepath_raw, out.file_format = str(out_path), "PNG"
    out.save()

    g, b = gdi > 0.5, blend > 0.5
    union = np.logical_or(g, b).sum()
    print(f"CHECK: overlay -> {out_path}")
    print(f"CHECK: ink pixels GDI+ {int(g.sum())}, Blender {int(b.sum())}; shared {np.logical_and(g, b).sum() / union:.3f} "
          f"of their union; GDI+ only {np.logical_and(g, ~b).sum() / union:.3f}, Blender only {np.logical_and(b, ~g).sum() / union:.3f}")


def main():
    args = parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    blender_path = OUT_DIR / "check_blender.png"
    render_words(args, blender_path)
    if args.gdi:
        compose(args.gdi, blender_path, OUT_DIR / "check_arabic.png")


if __name__ == "__main__":
    try:
        main()
    except Exception:
        traceback.print_exc()
        sys.exit(1)
