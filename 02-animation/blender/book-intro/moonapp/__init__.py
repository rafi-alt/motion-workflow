"""Moonapp Quran night film: the Blender-side scene modules.

Each module has one job and a `build(scene)` function that scripts/build.py calls in order
(book, world, camera, lights, labels, animate), then render_setup.apply(scene). `common` holds
what they share: paths, the timeline, the palette, materials and keyframes.

Blender 5.2 API names these modules rely on are in docs/blender-5.2-api-notes.md.
"""
