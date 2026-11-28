"""Shared helpers: paths, the timeline, the palette, materials and keyframes.

Everything here is used by more than one scene module, so it stays small and has no scene
knowledge. Blender 5.2 API notes: docs/blender-5.2-api-notes.md.
"""
import json
import math
import re
from pathlib import Path

import bpy
from bpy_extras import anim_utils

ROOT = Path(__file__).resolve().parents[2]
TIMELINE_PATH = ROOT / "timeline.json"
BLEND_PATH = ROOT / "moonapp_quran_night.blend"
PREVIEW_DIR = ROOT / "renders" / "tests"

FPS = 30

# Spec section 3. The scene values are starting points; every module reads colour from here.
PALETTE = {
    "sky_zenith": "#011941",
    "sky_horizon": "#091D3E",
    "cover": "#07565A",
    "foil": "#F6D48D",
    "page": "#F6F1E6",
    "page_edge": "#F0E4CC",
    "ink": "#302D29",
    "letter": "#FBF3E2",
    "gold": "#F7C56E",
    "glow_core": "#FFCD07",
    "glow_halo": "#FFB336",
    "label_meaning": "#FBF3E2",
    "label_translit": "#B9B2A6",
}


# ----------------------------------------------------------------------------- timeline

# Film sections in order. Each starts where the one before ends, so none can overlap.
_SECTIONS = ("establish", "tap", "lift", "highlight", "breakdown", "together", "home", "end")

# Moments in film seconds, per section. Each must lie inside the film (0 to duration).
_TIMES = {
    "establish": ("start", "end", "sweep_start"),
    "tap": ("start", "ripple", "end"),
    "lift": ("start", "in_place_end", "travel_start", "travel_end", "camera_start", "camera_end",
             "book_exit", "end"),
    "highlight": ("start", "glow_start", "end"),
    "breakdown": ("start",),
    "together": ("start", "pullback_end", "end"),
    "home": ("start", "descend_end", "camera_end", "end"),
    "end": ("start", "gather_end", "logo_end", "tagline", "end"),
}

# Lengths and ratios: key -> (lowest, highest, lowest_is_allowed)
_AMOUNTS = {
    "establish.push_in": (0.0, 1.0, False),
    "establish.sweep_duration": (0.0, math.inf, False),
    "tap.dim_duration": (0.0, math.inf, False),
    "tap.dim_value": (0.0, 1.0, False),
    "lift.stagger": (0.0, math.inf, True),
    "highlight.per_word": (0.0, math.inf, False),
    "breakdown.beat": (0.0, math.inf, False),
    "breakdown.words": (1, math.inf, True),
    "breakdown.hero_scale": (1.0, math.inf, True),
}

# (earlier, later, later must be strictly after). Times inside one section.
_ORDER = (
    ("establish.start", "establish.sweep_start", False),
    ("tap.start", "tap.ripple", False),
    ("tap.ripple", "tap.end", False),
    ("lift.start", "lift.in_place_end", False),
    ("lift.in_place_end", "lift.end", False),
    ("lift.start", "lift.travel_start", False),
    ("lift.travel_start", "lift.travel_end", True),
    ("lift.travel_end", "lift.end", False),
    ("lift.start", "lift.camera_start", False),
    ("lift.camera_start", "lift.camera_end", True),
    ("lift.camera_end", "lift.end", False),
    ("lift.start", "lift.book_exit", False),
    ("lift.book_exit", "lift.end", False),
    ("highlight.start", "highlight.glow_start", False),
    ("highlight.glow_start", "highlight.end", True),
    ("together.start", "together.pullback_end", True),
    ("together.pullback_end", "together.end", False),
    ("home.start", "home.descend_end", True),
    ("home.descend_end", "home.end", False),
    ("home.start", "home.camera_end", True),
    ("home.camera_end", "home.end", False),
    ("end.start", "end.gather_end", True),
    ("end.gather_end", "end.logo_end", False),
    ("end.logo_end", "end.tagline", False),
    ("end.tagline", "end.end", True),
)

# Windows inside one breakdown beat, in the order they happen. They may touch, not overlap.
_BEAT_WINDOWS = ("forward", "connector", "text", "root", "return")


def _fail(message):
    raise ValueError(f"timeline.json: {message}")


def _get(tl, path):
    node = tl
    for part in path.split("."):
        if not isinstance(node, dict) or part not in node:
            _fail(f"missing key '{path}'")
        node = node[part]
    return node


def _number(tl, path):
    value = _get(tl, path)
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
        _fail(f"'{path}' must be a number, got {value!r}")
    return float(value)


def _window(tl, path):
    value = _get(tl, path)
    ok = (isinstance(value, (list, tuple)) and len(value) == 2
          and all(isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v) for v in value))
    if not ok:
        _fail(f"'{path}' must be a [start, end] pair of numbers, got {value!r}")
    return float(value[0]), float(value[1])


def _section_end(tl, name):
    """A section's end: its `end` key, or for the breakdown, `start` + beat x words."""
    if name == "breakdown":
        return _number(tl, "breakdown.start") + _number(tl, "breakdown.beat") * _number(tl, "breakdown.words")
    return _number(tl, f"{name}.end")


def validate_timeline(tl):
    """Raise ValueError naming the bad key if the timeline cannot be used.

    Checks that every value is present and numeric, every time lies inside the film, the eight
    sections follow each other exactly (no overlap, no gap, last one ends at `duration`), and the
    moments inside each section are in order. Returns None when everything is consistent.
    """
    if not isinstance(tl, dict):
        _fail("top level must be an object")
    fps = _number(tl, "fps")
    if fps != FPS:
        _fail(f"'fps' = {fps:g} but t2f() is fixed at {FPS} fps")
    duration = _number(tl, "duration")
    if duration <= 0:
        _fail(f"'duration' must be positive, got {duration:g}")

    for section, keys in _TIMES.items():
        for key_ in keys:
            path = f"{section}.{key_}"
            value = _number(tl, path)
            if not 0.0 <= value <= duration:
                _fail(f"'{path}' = {value:g} is outside the film (0 to {duration:g} s)")
    for path, (low, high, low_ok) in _AMOUNTS.items():
        value = _number(tl, path)
        if value < low or value > high or (value == low and not low_ok):
            _fail(f"'{path}' = {value:g} is out of range")
    if tl["breakdown"]["words"] != int(tl["breakdown"]["words"]):
        _fail(f"'breakdown.words' = {tl['breakdown']['words']!r} must be a whole number")

    previous, previous_end = None, 0.0
    for section in _SECTIONS:
        start, end = _number(tl, f"{section}.start"), _section_end(tl, section)
        if abs(start - previous_end) > 1e-6:
            after = f"the end of '{previous}' ({previous_end:g})" if previous else "0"
            _fail(f"'{section}.start' = {start:g} must equal {after}; sections cannot overlap or leave a gap")
        if end <= start:
            _fail(f"'{section}' ends at {end:g}, not after its start {start:g}")
        previous, previous_end = section, end
    if abs(previous_end - duration) > 1e-6:
        _fail(f"'end.end' = {previous_end:g} must equal 'duration' = {duration:g}")

    for earlier, later, strict in _ORDER:
        a, b = _number(tl, earlier), _number(tl, later)
        if a > b or (strict and a == b):
            _fail(f"'{earlier}' = {a:g} must be {'before' if strict else 'no later than'} "
                  f"'{later}' = {b:g}")
    for path, extra in (("establish.sweep_start", "establish.sweep_duration"),
                        ("tap.ripple", "tap.dim_duration")):
        section = path.split(".")[0]
        if _number(tl, path) + _number(tl, extra) > _number(tl, f"{section}.end") + 1e-9:
            _fail(f"'{path}' + '{extra}' runs past '{section}.end'")
    if (_number(tl, "highlight.start") + _number(tl, "breakdown.words") * _number(tl, "highlight.per_word")
            > _number(tl, "highlight.glow_start") + 1e-9):
        _fail("'highlight.glow_start' is before the last word's sweep ends "
              "(highlight.start + breakdown.words x highlight.per_word)")

    beat = _number(tl, "breakdown.beat")
    last_end = 0.0
    for name in _BEAT_WINDOWS:
        path = f"breakdown.{name}"
        a, b = _window(tl, path)
        if not 0.0 <= a < b <= beat:
            _fail(f"'{path}' = [{a:g}, {b:g}] must satisfy 0 <= start < end <= beat ({beat:g} s)")
        if a < last_end:
            _fail(f"'{path}' starts at {a:g}, before the previous window ends at {last_end:g}")
        last_end = b
    a, b = _window(tl, "together.translation")
    if not (_number(tl, "together.start") <= a < b <= _number(tl, "together.end")):
        _fail(f"'together.translation' = [{a:g}, {b:g}] must lie inside the together section")


def load_timeline():
    """Read and validate timeline.json (the single place every film timing lives)."""
    tl = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
    validate_timeline(tl)
    return tl


def t2f(t):
    """Film seconds to frame number: frame = round(t x 30) + 1. 44.0 s is 1321, the end boundary."""
    return int(round(t * FPS)) + 1


# ----------------------------------------------------------------------------- colour

def hex_rgba(h):
    """'#RRGGBB' (sRGB, as in the brand guide) to a linear (r, g, b, 1.0) tuple for Blender."""
    match = re.fullmatch(r"#?([0-9A-Fa-f]{6})", h or "")
    if not match:
        raise ValueError(f"hex colour must look like '#RRGGBB', got {h!r}")
    value = int(match.group(1), 16)
    channels = ((value >> 16) & 255, (value >> 8) & 255, value & 255)

    def to_linear(byte):
        c = byte / 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (*(to_linear(b) for b in channels), 1.0)


def material(name, base_hex, *, roughness=0.6, emission_hex=None, emission_strength=0.0):
    """A Principled BSDF material called `name`, rebuilt from scratch if it already exists.

    base_hex and emission_hex are sRGB hex strings (use PALETTE values).
    """
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    if mat.node_tree is None:
        mat.use_nodes = True
    tree = mat.node_tree
    tree.nodes.clear()
    bsdf = tree.nodes.new("ShaderNodeBsdfPrincipled")
    out = tree.nodes.new("ShaderNodeOutputMaterial")
    bsdf.location, out.location = (0, 0), (300, 0)
    tree.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    bsdf.inputs["Base Color"].default_value = hex_rgba(base_hex)
    bsdf.inputs["Roughness"].default_value = roughness
    if emission_hex is not None:
        bsdf.inputs["Emission Color"].default_value = hex_rgba(emission_hex)
    bsdf.inputs["Emission Strength"].default_value = emission_strength if emission_hex is not None else 0.0
    return mat


# ----------------------------------------------------------------------------- keyframes

_PATH = re.compile(r"(?P<base>.+?)(?:\[(?P<index>\d+)\])?")

# How each ease treats the two handles of a key: True = flat (eased), False = aimed straight at
# the neighbouring key (constant speed on that side). "In" is the motion arriving at the key.
_EASE_HANDLES = {
    "EASE_IN_OUT": (True, True),
    "EASE_IN": (True, False),
    "EASE_OUT": (False, True),
}
_STRAIGHT = ("LINEAR", "CONSTANT")


def _split_path(target, data_path):
    """('owner', 'attr', index or None) from a path like 'location', 'location[2]' or
    'nodes["Name"].inputs["Roughness"].default_value'."""
    match = _PATH.fullmatch(data_path)
    if match is None:
        raise ValueError(f"key(): data_path must not be empty, got {data_path!r}")
    base, index = match.group("base"), match.group("index")
    head, _, attr = base.rpartition(".")
    if not attr.isidentifier():
        raise ValueError(f"key(): cannot animate data_path {data_path!r}; it must end in a property name")
    owner = target.path_resolve(head) if head else target
    return owner, attr, None if index is None else int(index)


def _fcurves(id_block):
    anim = id_block.animation_data
    return anim_utils.action_get_channelbag_for_slot(anim.action, anim.action_slot).fcurves


def _layout_handles(fcurve):
    """Place the handles of every key made by key(), so each move eases the way its keys ask.

    A Bezier key eases only when its handle is flat; Keyframe.easing is ignored for Bezier.
    Handles are placed explicitly (type FREE) a third of the way to the neighbouring key, so
    a move between two EASE_IN_OUT keys is an exact smoothstep (3t^2 - 2t^3) and a move between
    two straight keys is a straight line. Blender's own VECTOR handles are not used: on an F-curve
    they overshoot the straight line.
    """
    points = fcurve.keyframe_points
    for i, point in enumerate(points):
        if point.interpolation in _STRAIGHT:
            flat_left = flat_right = False
        elif point.interpolation == "BEZIER" and point.easing in _EASE_HANDLES:
            flat_left, flat_right = _EASE_HANDLES[point.easing]
        else:
            continue    # a key someone else made: leave Blender's handles alone
        frame, value = point.co
        before = tuple(points[i - 1].co) if i > 0 else None
        after = tuple(points[i + 1].co) if i + 1 < len(points) else None
        gap_before = frame - before[0] if before is not None else None
        gap_after = after[0] - frame if after is not None else None
        # An end key has one neighbour only: mirror its distance. A lone key gets 3 frames.
        reach_left = (gap_before if gap_before is not None else gap_after if gap_after is not None else 3.0) / 3.0
        reach_right = (gap_after if gap_after is not None else gap_before if gap_before is not None else 3.0) / 3.0
        left_value = value if flat_left or before is None else value + (before[1] - value) / 3.0
        right_value = value if flat_right or after is None else value + (after[1] - value) / 3.0
        point.handle_left_type = point.handle_right_type = "FREE"
        point.handle_left = (frame - reach_left, left_value)
        point.handle_right = (frame + reach_right, right_value)
    fcurve.update()


def key(target, data_path, t, value, ease="EASE_IN_OUT"):
    """Set `value` on target.data_path and keyframe it at film time `t` (frame t2f(t)).

    target     any datablock or struct: an object, camera/light data, a material's node_tree, ...
    data_path  a property path on target. 'location' keys all three channels from a 3-tuple;
               'location[2]' keys one channel; node inputs work by name, e.g.
               'nodes["MoonappCtl"].inputs["Gold"].default_value'.
    ease       how motion meets this key (Bezier curves; handles do the easing, Keyframe.easing
               alone does nothing on Bezier):
                 EASE_IN_OUT  slows into and out of the key (default)
                 EASE_IN      slows into the key, leaves at constant speed
                 EASE_OUT     arrives at constant speed, speeds out of the key
                 LINEAR / CONSTANT   straight line / step to the next key
    Keying the same path at the same time again replaces that key.
    """
    if ease not in _EASE_HANDLES and ease not in _STRAIGHT:
        raise ValueError(f"key(): ease must be one of {sorted(_EASE_HANDLES) + list(_STRAIGHT)}, got {ease!r}")
    frame = t2f(t)
    owner, attr, index = _split_path(target, data_path)
    if index is None:
        setattr(owner, attr, value)
    else:
        getattr(owner, attr)[index] = value
    if not owner.keyframe_insert(attr, index=-1 if index is None else index, frame=frame):
        raise RuntimeError(f"key(): Blender could not keyframe {data_path!r} on {target!r}")

    full_path = owner.path_from_id(attr)
    touched = []
    for fcurve in _fcurves(owner.id_data):
        if fcurve.data_path != full_path or (index is not None and fcurve.array_index != index):
            continue
        for point in fcurve.keyframe_points:
            if abs(point.co[0] - frame) < 1e-3:
                if ease in _STRAIGHT:
                    point.interpolation, point.easing = ease, "AUTO"
                else:
                    point.interpolation, point.easing = "BEZIER", ease
        touched.append(fcurve)
    if not touched:
        raise RuntimeError(f"key(): no F-curve found for {full_path!r} after keyframing")
    for fcurve in touched:
        _layout_handles(fcurve)
