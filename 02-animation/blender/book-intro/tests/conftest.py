"""pytest config for the text tests (bundled Python).

tests/blender/ holds unittest files that import bpy; they run inside Blender through
tests/blender/run.py (BTEST), so pytest must not collect them.
"""
collect_ignore = ["blender"]
