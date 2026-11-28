"""Build moonapp_quran_night.blend from scratch.

    BUILD   blender -b --python-exit-code 1 -P scripts/build.py

Steps, in order:
  1. Copy an existing moonapp_quran_night.blend to moonapp_quran_night.blend.bak-YYYYMMDD-HHMMSS, so a
     rebuild never destroys a hand-tweaked file.
  2. Reset Blender to an empty factory scene.
  3. Call build(scene) in each scene module that exists (BUILD_ORDER), then render_setup.apply.
  4. Save.

The save is the last step: if a module fails, the previous .blend is left as it was.
"""
import importlib
import shutil
import sys
import time
from pathlib import Path

import bpy

SCRIPTS = Path(__file__).resolve().parent
if str(SCRIPTS) not in sys.path:
    sys.path.insert(0, str(SCRIPTS))

from moonapp import common, render_setup  # noqa: E402

# Ruling R4: the camera is built before the lights, which are placed against a locked camera.
BUILD_ORDER = ("book", "world", "camera", "lights", "labels", "animate")


def backup_existing(blend=common.BLEND_PATH):
    """Copy `blend` to `<name>.bak-YYYYMMDD-HHMMSS` beside it. Returns the copy, or None if no file."""
    if not blend.exists():
        return None
    stamp = time.strftime("%Y%m%d-%H%M%S")
    target = blend.with_name(f"{blend.name}.bak-{stamp}")
    number = 1
    while target.exists():    # two builds within one second must not overwrite a backup
        number += 1
        target = blend.with_name(f"{blend.name}.bak-{stamp}-{number}")
    shutil.copy2(blend, target)
    return target


def build_modules(scene):
    """Call build(scene) on each scene module whose file exists, in BUILD_ORDER."""
    built = []
    for name in BUILD_ORDER:
        if (SCRIPTS / "moonapp" / f"{name}.py").exists():
            importlib.import_module(f"moonapp.{name}").build(scene)
            built.append(name)
    return built


def main():
    backup = backup_existing()
    if backup:
        print(f"BUILD: backed up the existing file to {backup.name}")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    built = build_modules(scene)
    render_setup.apply(scene)
    print(f"BUILD: built {', '.join(built) if built else 'no scene modules (none exist yet)'}; render settings applied")

    bpy.ops.wm.save_as_mainfile(filepath=str(common.BLEND_PATH), check_existing=False)
    print(f"BUILD: saved {common.BLEND_PATH}")


if __name__ == "__main__":
    main()
