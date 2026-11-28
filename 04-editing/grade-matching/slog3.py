"""Develop Sony S-Log3 / S-Gamut3.Cine frames to Rec.709 for viewing, with numpy only.

This is a viewing transform for planning and checking, not the final grade:
S-Log3 code values -> scene-linear -> S-Gamut3.Cine to Rec.709 primaries -> exposure -> filmic tone curve -> gamma 2.4.
"""
import subprocess

import numpy as np

FF = r"D:/Editing/Apps/ShareX/ffmpeg.exe"

# S-Gamut3.Cine -> Rec.709 primaries, linear light (Sony's published matrix)
M = np.array([[1.6269474099, -0.3576752126, -0.2692721973],
              [-0.1785155272, 1.4179409274, -0.2394254002],
              [-0.0444361150, -0.2345989972, 1.2790351122]])
LUMA = np.array([0.2126, 0.7152, 0.0722])


def frame_sony(path, t, w=540, h=960):
    """One frame of a Sony clip as recorded: R'G'B' in 0..1 of the full 10-bit range, upright."""
    cmd = [FF, "-v", "error", "-ss", f"{t:.3f}", "-i", path, "-frames:v", "1",
           "-vf", f"scale={w}:{h}:in_color_matrix=bt709:in_range=pc:out_range=pc:flags=bicubic,format=rgb48le",
           "-f", "rawvideo", "-"]
    raw = subprocess.run(cmd, capture_output=True).stdout
    if len(raw) != w * h * 6:
        return None
    return np.frombuffer(raw, np.uint16).reshape(h, w, 3).astype(np.float64) / 65535.0


def frame_display(path, t, w=540, h=960):
    """One frame of a clip that is already display-ready (iPhone, animation, stills): R'G'B' 0..1, upright."""
    cmd = [FF, "-v", "error", "-ss", f"{t:.3f}", "-i", path, "-frames:v", "1",
           "-vf", f"scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},format=rgb24", "-f", "rawvideo", "-"]
    raw = subprocess.run(cmd, capture_output=True).stdout
    if len(raw) != w * h * 3:
        return None
    return np.frombuffer(raw, np.uint8).reshape(h, w, 3).astype(np.float64) / 255.0


def slog3_to_linear(x):
    cv = x * 1023.0
    hi = (10.0 ** ((cv - 420.0) / 261.5)) * (0.18 + 0.01) - 0.01
    lo = (cv - 95.0) * 0.01125 / (171.2102946929 - 95.0)
    return np.where(cv >= 171.2102946929, hi, lo)


def to_scene(img):
    """Recorded S-Log3 / S-Gamut3.Cine values -> scene-linear with Rec.709 primaries."""
    return slog3_to_linear(img) @ M.T


def tone(x):
    """Filmic curve on scene-linear values (Narkowicz fit), then display gamma 2.4."""
    x = np.maximum(x, 0.0) * 0.6
    y = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)
    return np.clip(y, 0.0, 1.0) ** (1.0 / 2.4)


def develop(img, stops=0.0, wb=(1.0, 1.0, 1.0), sat=1.12):
    lin = to_scene(img) * (2.0 ** stops) * np.array(wb)
    out = tone(lin)
    g = out @ LUMA
    return np.clip(g[..., None] + (out - g[..., None]) * sat, 0.0, 1.0)
