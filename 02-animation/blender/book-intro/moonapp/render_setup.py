"""Render settings for the film.

apply(scene) sets what is fixed by the project (frame, range, Cycles on the GPU, OIDN denoise,
AgX with the medium-high contrast look). Sampling, light tree, motion blur, depth of field, the
compositor (glare, vignette, grain) and the PNG sequence output are added in Task 10.

Device preferences are per machine and are not stored in the .blend, so anything that renders
calls enable_optix() first. For a plain `blender -b file.blend -a` render, add
`-- --cycles-device OPTIX` to the command line instead.
"""
import bpy

from moonapp import common

WIDTH, HEIGHT = 2048, 1536
AGX_LOOK = "AgX - Medium High Contrast"


def apply(scene):
    """Set the project's fixed render settings on `scene`. Safe to call more than once."""
    timeline = common.load_timeline()

    render = scene.render
    render.engine = "CYCLES"
    render.resolution_x = WIDTH
    render.resolution_y = HEIGHT
    render.resolution_percentage = 100
    render.fps = common.FPS
    render.fps_base = 1.0
    scene.frame_start = 1
    scene.frame_end = common.t2f(timeline["duration"]) - 1    # 44.0 s -> frame 1320
    scene.frame_current = 1

    cycles = scene.cycles
    cycles.device = "GPU"
    cycles.use_denoising = True
    cycles.denoiser = "OPENIMAGEDENOISE"
    cycles.denoising_use_gpu = True       # OIDN on the RTX 3080 rather than the CPU
    render.use_persistent_data = True     # keep BVH and textures on the GPU between frames

    # The view transform has to be set before the look: looks are listed per transform.
    view = scene.view_settings
    view.view_transform = "AgX"
    view.look = AGX_LOOK


def enable_optix():
    """Make Cycles use the OptiX GPU for this Blender session; returns the OptiX device names.

    Raises RuntimeError if the machine has no OptiX device.
    """
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.refresh_devices()
    names = []
    for device in prefs.devices:
        device.use = device.type == "OPTIX"
        if device.use:
            names.append(device.name)
    if not names:
        raise RuntimeError("no OptiX device found; the film renders on the RTX 3080")
    return names
