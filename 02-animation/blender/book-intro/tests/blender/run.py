"""Run the Blender-side tests (tests/blender/test_*.py) inside Blender, or probe the 5.2 API.

    BTEST   blender -b moonapp_quran_night.blend --python-exit-code 1 -P tests/blender/run.py
            blender -b moonapp_quran_night.blend --python-exit-code 1 -P tests/blender/run.py -- test_common
    PROBE   blender -b -P tests/blender/run.py -- --probe

Names after "--" pick test modules (default: every test_*.py). Exit code is 1 when any test
fails or errors, 0 otherwise. --probe prints the Blender 5.2 API facts the film's scripts rely
on (see docs/blender-5.2-api-notes.md) and runs no tests; it resets the open file in memory
only and never saves.
"""
import ast
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SCRIPTS = ROOT / "scripts"
TESTS = ROOT / "tests" / "blender"


def _script_args():
    argv = sys.argv
    return argv[argv.index("--") + 1:] if "--" in argv else []


def _enum_options(owner, prop):
    """Valid values of an enum property, read from the error Blender raises for a bad value.

    Dynamic enums (view transform, look, render engine) list only 'NONE' through
    bl_rna.properties[...].enum_items, so the error text is the reliable way to read them.
    """
    try:
        setattr(owner, prop, "__probe__")
    except TypeError as err:
        match = re.search(r"in (\(.*\))\s*$", str(err))
        if match:
            return list(ast.literal_eval(match.group(1)))
    return None


def probe():
    import bpy
    from bpy_extras import anim_utils

    def say(label, value):
        print(f"PROBE {label}: {value}")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    say("blender", bpy.app.version_string)
    say("empty factory scene", f"objects={len(bpy.data.objects)} cameras={len(bpy.data.cameras)} "
        f"lights={len(bpy.data.lights)} worlds={len(bpy.data.worlds)} "
        f"engine={scene.render.engine} fps={scene.render.fps} "
        f"res={scene.render.resolution_x}x{scene.render.resolution_y} "
        f"frames={scene.frame_start}-{scene.frame_end}")

    # Render engine and device.
    scene.render.engine = "CYCLES"
    say("cycles engine id", scene.render.engine)
    say("engine ids registered", sorted(
        getattr(cls, "bl_idname", cls.__name__) for cls in bpy.types.RenderEngine.__subclasses__()))
    say("scene.cycles.device options", _enum_options(scene.cycles, "device"))
    say("scene.cycles.denoiser options", _enum_options(scene.cycles, "denoiser"))
    prefs = bpy.context.preferences.addons["cycles"].preferences
    say("compute_device_type options", _enum_options(prefs, "compute_device_type"))
    prefs.refresh_devices()
    say("OPTIX devices", [(d.name, d.type, d.use) for d in prefs.get_devices_for_type("OPTIX")])

    # Light temperature lives on the light subclasses, not on bpy.types.Light.
    say("bpy.types.Light has temperature", hasattr(bpy.types.Light, "temperature"))
    say("bpy.types.Light has use_temperature", hasattr(bpy.types.Light, "use_temperature"))
    for kind, cls in (("SUN", "SunLight"), ("POINT", "PointLight"),
                      ("AREA", "AreaLight"), ("SPOT", "SpotLight")):
        light = bpy.data.lights.new(f"probe_{kind}", kind)
        temp = light.bl_rna.properties["temperature"]
        say(f"{cls}", f"use_temperature={hasattr(light, 'use_temperature')} "
            f"temperature={hasattr(light, 'temperature')} "
            f"range={temp.hard_min:g}..{temp.hard_max:g} default={temp.default:g}K")

    # Compositor: scene.node_tree is gone; the tree is a node group on the scene.
    say("scene has node_tree", hasattr(scene, "node_tree"))
    say("scene.compositing_node_group (empty scene)", scene.compositing_node_group)
    group = bpy.data.node_groups.new("ProbeCompositor", "CompositorNodeTree")
    scene.compositing_node_group = group
    say("assigned compositing_node_group", scene.compositing_node_group.name)
    try:
        group.nodes.new("CompositorNodeComposite")
        say("CompositorNodeComposite", "exists")
    except RuntimeError:
        say("CompositorNodeComposite", "gone; output is a NodeGroupOutput with an 'Image' interface socket")
    group.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    glare = group.nodes.new("CompositorNodeGlare")
    say("Glare 'Type' options", _enum_options(glare.inputs["Type"], "default_value"))
    say("Glare settings are input sockets", [s.name for s in glare.inputs][:9])

    # Light groups: view-layer list of names; objects (not light datablocks) and the world carry the name.
    view_layer = scene.view_layers[0]
    lightgroup = view_layer.lightgroups.add(name="Probe")
    say("view_layer.lightgroups.add(name=...)", f"{lightgroup.name} (all: {[g.name for g in view_layer.lightgroups]})")
    obj = bpy.data.objects.new("probe_obj", bpy.data.lights["probe_AREA"])
    obj.lightgroup = "Probe"
    say("Object.lightgroup", obj.lightgroup)
    say("Light datablock has lightgroup", hasattr(bpy.data.lights["probe_AREA"], "lightgroup"))
    world = bpy.data.worlds.new("probe_world")
    world.lightgroup = "Probe"
    say("World.lightgroup", world.lightgroup)

    # Colour management.
    view = scene.view_settings
    say("view transforms", _enum_options(view, "view_transform"))
    view.view_transform = "AgX"
    looks = _enum_options(view, "look")
    say("AgX looks", looks)
    say("AgX medium high contrast", [name for name in looks if "medium high" in name.lower()])

    # Animation: Action.fcurves is gone; F-curves live in a slot's channelbag.
    say("Action has fcurves", hasattr(bpy.types.Action, "fcurves"))
    empty = bpy.data.objects.new("probe_empty", None)
    scene.collection.objects.link(empty)
    empty.keyframe_insert("location", frame=1)
    anim = empty.animation_data
    channelbag = anim_utils.action_get_channelbag_for_slot(anim.action, anim.action_slot)
    say("channelbag fcurves", [(fc.data_path, fc.array_index) for fc in channelbag.fcurves])
    keyframe = channelbag.fcurves[0].keyframe_points[0]
    say("Keyframe.easing options", _enum_options(keyframe, "easing"))
    say("Keyframe handle types", _enum_options(keyframe, "handle_left_type"))
    say("new Material already has a node tree", bpy.data.materials.new("probe_mat").node_tree is not None)


def run_tests(names):
    sys.path.insert(0, str(SCRIPTS))
    sys.path.insert(0, str(TESTS))
    loader = unittest.defaultTestLoader
    if names:
        suite = loader.loadTestsFromNames(names)
    else:
        suite = loader.discover(str(TESTS), pattern="test_*.py", top_level_dir=str(TESTS))
    result = unittest.TextTestRunner(verbosity=2).run(suite)
    return 0 if result.wasSuccessful() else 1


def main():
    args = _script_args()
    if "--probe" in args:
        probe()
        return 0
    return run_tests([a for a in args if not a.startswith("-")])


if __name__ == "__main__":
    sys.exit(main())
