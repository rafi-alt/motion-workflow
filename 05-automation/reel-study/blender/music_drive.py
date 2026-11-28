"""Drive Blender animation from a song: synced LFOs and note-hit envelopes, baked to keyframes.

Built 18 Nov 2026 from the measurements of Yanick Dusseault's "Wobbles" reel
(reels/d__u__s__s__o_____l__a__b__s_Deo3kxCzNfi/notes.md). Defaults are the reel's measured numbers.

Two kinds of motion, kept apart on purpose:
  - Driven (an LFO): a sine at a tempo-synced rate with a constant amplitude that never decays
    while the gate is open. When the gate closes it glides to rest, closing 18% of the gap a frame (no overshoot).
  - Triggered (a note): an envelope per hit: 3 frames of anticipation the other way, a 2-frame drop,
    a 1-frame hold, then a release that moves 4% on its first frame and then closes 40% of the gap a frame.
Everything is baked as one keyframe per frame, so overlapping hits add up and the result is deterministic.

Use inside Blender (Text Editor, `blender -b file.blend --python music_drive.py`, or the Blender MCP):
    import importlib.util, sys
    spec = importlib.util.spec_from_file_location("music_drive", r"<code>/reels-library\\tools\\blender\\music_drive.py")
    md = importlib.util.module_from_spec(spec); spec.loader.exec_module(md)
    fps = bpy.context.scene.render.fps
    notes = md.read_midi(r"D:\\path\\song.mid")                        # [(seconds, note, velocity, channel)]
    hits = [md.sec_to_frame(t, fps) for t, n, v, ch in notes if n == 38]  # snare, say
    bone = rig.pose.bones["body"]
    md.bake_hits(bone, "location", 2, hits, height=0.12, start=1, end=600)
    md.bake_lfo(bone, "location", 1, bpm=140, fps=fps, rate_bars=3/16, amplitude=0.08 * 0.12 / 0.16,
                start=1, end=600, gates=[(330, 370)], low_before=hits, lead=1.5)

Pure Python plus bpy; read_midi needs nothing installed.
"""

import math
import struct

# ---------------------------------------------------------------- timing

def frames_per_bar(bpm, fps, beats_per_bar=4):
    return beats_per_bar * 60.0 / bpm * fps


def lfo_period_frames(rate_bars, bpm, fps, beats_per_bar=4):
    """Period of a tempo-synced LFO. Ableton's synced rates are in bars: 3/16 bar at 140 BPM, 24 fps = 7.71 frames."""
    return rate_bars * frames_per_bar(bpm, fps, beats_per_bar)


def sec_to_frame(t, fps, first_frame=1):
    return first_frame + t * fps


# ---------------------------------------------------------------- MIDI (format 0/1, note-ons only)

def _varlen(data, i):
    v = 0
    while True:
        b = data[i]; i += 1
        v = (v << 7) | (b & 0x7F)
        if not b & 0x80:
            return v, i


def read_midi(path):
    """Return [(seconds, note, velocity, channel)] for every note-on, honouring the tempo map."""
    data = open(path, "rb").read()
    if data[:4] != b"MThd":
        raise ValueError(f"{path}: not a standard MIDI file")
    hlen = struct.unpack(">I", data[4:8])[0]
    fmt, ntrk, div = struct.unpack(">HHH", data[8:14])
    if div & 0x8000:
        raise ValueError("SMPTE time division is not supported")
    i = 8 + hlen
    events, tempos = [], [(0, 500000)]
    for _ in range(ntrk):
        if data[i:i + 4] != b"MTrk":
            raise ValueError("bad track chunk")
        tlen = struct.unpack(">I", data[i + 4:i + 8])[0]
        j, end, tick, status = i + 8, i + 8 + tlen, 0, 0
        while j < end:
            dt, j = _varlen(data, j)
            tick += dt
            b = data[j]
            if b & 0x80:
                status = b; j += 1
            if status == 0xFF:
                kind = data[j]; ln, j = _varlen(data, j + 1)
                if kind == 0x51 and ln == 3:
                    tempos.append((tick, int.from_bytes(data[j:j + 3], "big")))
                j += ln
            elif status in (0xF0, 0xF7):
                ln, j = _varlen(data, j); j += ln
            else:
                hi = status & 0xF0
                n = 1 if hi in (0xC0, 0xD0) else 2
                d = data[j:j + n]; j += n
                if hi == 0x90 and d[1] > 0:
                    events.append((tick, d[0], d[1], status & 0x0F))
        i = end
    tempos.sort()

    def tick_to_sec(t):
        sec, last_tick, us = 0.0, 0, 500000
        for tt, tempo in tempos:
            if tt >= t:
                break
            sec += (tt - last_tick) * us / div / 1e6
            last_tick, us = tt, tempo
        return sec + (t - last_tick) * us / div / 1e6

    return sorted((tick_to_sec(t), n, v, ch) for t, n, v, ch in events)


# ---------------------------------------------------------------- shapes (pure functions of the frame)

def hit_envelope(k, height=1.0, rise=0.04, drop=0.20, pre=3, attack=2, hold=1,
                 release_first=0.04, release_rate=0.40, release_len=12):
    """Offset at k frames from a hit (k=0 is the note). Fractions are of `height`.

    Measured on the reel: +4% over 3 frames before, -20% reached 1 frame after the note
    (a 2-frame drop from the anticipation peak), 1 frame held, about 8 frames back.
    """
    up, down = rise * height, -drop * height
    if k <= -pre or k >= 1 + hold + release_len:
        return 0.0
    if k <= -1:                                     # anticipation: ease in-out up to the peak at k = -1
        u = (k + pre) / (pre - 1)
        return up * (0.5 - 0.5 * math.cos(math.pi * u))
    if k <= -1 + attack:                            # the drop: cubic ease-in from the peak to the bottom
        u = (k + 1) / attack
        return up + (down - up) * u ** 3
    if k <= -1 + attack + hold:
        return down
    j = k - (-1 + attack + hold)                     # release frames 1, 2, ...
    rem = (1 - release_first) * (1 - release_rate) ** (j - 1)
    return down * rem


def lfo_value(f, period, amplitude, phase=0.0):
    """Sine with its low point at frame `phase` (and every period after)."""
    return -amplitude * math.cos(2 * math.pi * (f - phase) / period)


def gate_gain(f, gates, close_rate=0.18):
    """1 inside any gate; after a gate closes, decays by `close_rate` of the gap a frame (measured 18%). 0 before."""
    g = 0.0
    for a, b in gates:
        if a <= f <= b:
            return 1.0
        if f > b:
            g = max(g, (1 - close_rate) ** (f - b))
    return g


# ---------------------------------------------------------------- baking into Blender

def _owner_and_path(target, data_path):
    """Return the ID that owns the F-curve and the full data path (pose bones live on the armature object)."""
    import bpy
    if isinstance(target, bpy.types.PoseBone):
        return target.id_data, f'pose.bones["{target.name}"].{data_path}'
    return target, data_path


def _fcurve(owner, full, index, frame):
    """Find or create the F-curve. Works with legacy actions (Blender 4.x) and slotted actions (4.4+, 5.x)."""
    owner.keyframe_insert(data_path=full, index=index, frame=frame)  # lets Blender make the action, slot and curve
    ad = owner.animation_data
    act = ad.action
    if hasattr(act, "fcurves"):                     # legacy API (removed in Blender 5.0)
        return act.fcurves.find(full, index=index)
    from bpy_extras import anim_utils
    cb = anim_utils.action_get_channelbag_for_slot(act, ad.action_slot)
    return cb.fcurves.find(full, index=index)


def _bake(target, data_path, index, values, start):
    owner, full = _owner_and_path(target, data_path)
    base = getattr(target, data_path)[index] if index >= 0 else getattr(target, data_path)
    fc = _fcurve(owner, full, index, start)
    # replace existing keys in range, then write one key per frame
    for kp in [kp for kp in fc.keyframe_points if start <= kp.co.x <= start + len(values) - 1]:
        fc.keyframe_points.remove(kp)
    pts = fc.keyframe_points
    n0 = len(pts)
    pts.add(len(values))
    for i, v in enumerate(values):
        kp = pts[n0 + i]
        kp.co = (start + i, base + v)
        kp.interpolation = "LINEAR"
    fc.update()
    return fc


def bake_hits(target, data_path, index, hit_frames, height, start, end, **shape):
    """Sum one hit envelope per hit frame onto target.data_path[index], one key per frame from start to end."""
    vals = []
    for f in range(start, end + 1):
        vals.append(sum(hit_envelope(f - h, height, **shape) for h in hit_frames if -6 < f - h < 30))
    return _bake(target, data_path, index, vals, start)


def bake_lfo(target, data_path, index, bpm, fps, rate_bars, amplitude, start, end,
             gates=None, low_before=None, lead=1.5, phase=None, close_rate=0.18, beats_per_bar=4):
    """Bake a tempo-synced sine. Its low point lands `lead` frames before the first hit in `low_before`
    (measured 1-2 frames before each hat hit), unless `phase` is given. `gates` = [(first, last)] frames it runs;
    None means always on."""
    period = lfo_period_frames(rate_bars, bpm, fps, beats_per_bar)
    if phase is None:
        phase = (low_before[0] - lead) if low_before else start
    gates = gates or [(start, end)]
    vals = [lfo_value(f, period, amplitude, phase) * gate_gain(f, gates, close_rate) for f in range(start, end + 1)]
    return _bake(target, data_path, index, vals, start)
