"""Shared pieces for the pilot build: frame-accurate decode, framing, paint-out, grade, push-in.
Coordinates: source pixels of the 2688x1512 DJI frame unless named otherwise. Output is 1920x1080.
"""
import json, math, os, subprocess
import cv2, numpy as np

FPS = 60000 / 1001
OW, OH = 1920, 1080
EYE = 0.33                     # eye line, fraction of frame height
PUSH = 0.04                    # push-in across each shot: 1.00x -> 1.04x
TIGHT = 1.154                  # T framing is this much tighter than W (26% -> 30% face)
PROJ = r"<project>"
REV = os.path.join(PROJ, "review")
# delivered masters: <project>'s naming, 11 Nov;
# in Masters\ since 15 Nov, next to KV outro review\, Phone copies\ and Superseded\)
DELIVER = os.path.dirname(PROJ)
MASTERS = os.path.join(DELIVER, "Masters")
MASTER_SUFFIX = "_project kite"
master_path = lambda video: os.path.join(MASTERS, f"{video}{MASTER_SUFFIX}.mp4")
# which video this process works on: MHSP_VIDEO=01 (the pilot, review/pilot) .. 11 (review/videos/<NN>)
VID = os.environ.get("MHSP_VIDEO", "01")
PILOT = os.path.join(REV, "pilot") if VID == "01" else os.path.join(REV, "videos", VID)  # this video's folder
EDL_PATH = os.path.join(PILOT, "edl_saizuddin.json" if VID == "01" else "edl.json")
FFBIN = r"<scratch>"
FFMPEG = os.path.join(FFBIN, "ffmpeg.exe")
YUNET = r"<scratch>"
_clips = {c["id"]: c for c in json.load(open(os.path.join(REV, "clips.json"), encoding="utf-8"))}


def clip_path(cid):
    c = _clips[cid]
    return os.path.join(PROJ, "footage", c["day"], c["file"])


# 22 Nov: optional patched frames. MHSP_PATCH names a JSON file {clip id: {"frame0": k0, "frames": n, "file": path}};
# frames k0 .. k0+n-1 of that clip are then read from the patch file (lossless RGB, 2688x1512, its frame 0 = k0)
# instead of the clip. Unset (the default) changes nothing. Used for 09's card line (0680, 2:02-2:11).
_PATCH = json.load(open(os.environ["MHSP_PATCH"], encoding="utf-8")) if os.environ.get("MHSP_PATCH") else {}


def read_frames(cid, frame0, count, crop=None, scale=None, step=1):
    """Yield BGR frames frame0, frame0+step, ... (count decoded frames before stepping).
    Frame k has pts k/FPS; seeking a quarter frame early makes the first output frame exactly k.
    crop = (x, y, w, h) in source pixels (even values); scale = (w, h) after crop."""
    p = _PATCH.get(cid)
    n_out = -(-count // step)
    ks = [frame0 + i * step for i in range(n_out)]
    hit = [i for i, k in enumerate(ks) if p and p["frame0"] <= k < p["frame0"] + p["frames"]]
    if not hit:
        yield from _read_raw(clip_path(cid), cid, frame0, count, crop, scale, step)
        return
    i0, i1 = hit[0], hit[-1]
    patched = _read_raw(p["file"], None, ks[i0] - p["frame0"], (i1 - i0) * step + 1, crop, scale, step)
    for i, fr in enumerate(_read_raw(clip_path(cid), cid, frame0, count, crop, scale, step)):
        yield next(patched) if i0 <= i <= i1 else fr


def _read_raw(path, cid, frame0, count, crop=None, scale=None, step=1):
    W, H = 2688, 1512
    vf = []
    if cid and _clips[cid]["video"].split()[2] == "60/1":  # DJI Mimo export: conform 60.00 -> 59.94 (drops 1 in 1001)
        vf.append("fps=60000/1001")
    if crop:
        x, y, w, h = crop
        vf.append(f"crop={w}:{h}:{x}:{y}")
        W, H = w, h
    if step > 1:
        vf.append(f"select='not(mod(n\\,{step}))'")
    if scale:
        W, H = scale
        vf.append(f"scale={W}:{H}:flags=area+accurate_rnd+full_chroma_int:in_color_matrix=bt709:in_range=tv")
    else:
        vf.append("scale=flags=bicubic+accurate_rnd+full_chroma_int:in_color_matrix=bt709:in_range=tv")
    vf.append("format=bgr24")
    cmd = [FFMPEG, "-v", "error", "-ss", f"{max(0.0, (frame0 - 0.25) / FPS):.6f}", "-i", path,
           "-an", "-frames:v", str(-(-count // step)), "-vf", ",".join(vf), "-fps_mode", "passthrough",
           "-f", "rawvideo", "-pix_fmt", "bgr24", "pipe:1"]
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, bufsize=W * H * 3 * 2)
    n = W * H * 3
    try:
        while True:
            buf = p.stdout.read(n)
            if len(buf) < n:
                break
            yield np.frombuffer(buf, np.uint8).reshape(H, W, 3)
    finally:
        p.stdout.close()
        p.wait()


def _smooth(x, sigma):
    if sigma <= 0:
        return x
    r = int(3 * sigma + 0.5)
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    return np.convolve(np.pad(x, (r, r), mode="edge"), k / k.sum(), mode="valid")


class Track:
    """Undo an in-camera digital zoom. Per frame: x_ref = s * x + t (frame px -> reference px), modelled as a
    zoom about one fixed centre with no rotation. Static stretches are held at their median scale so they
    can't jitter; the zoom itself is lightly smoothed; slow drift is kept as a heavily smoothed residual."""

    def __init__(self, path):
        rows = json.load(open(path))["rows"]
        self.f0 = rows[0]["frame"]
        s = np.array([r["s"] for r in rows]); tx = np.array([r["tx"] for r in rows]); ty = np.array([r["ty"] for r in rows])
        s_pre, s_post = np.median(s[:60]), np.median(s[-60:])
        if abs(s_pre - s_post) < 0.005:
            sc = np.full_like(s, np.median(s))
        else:
            far_pre = np.nonzero(np.abs(s - s_pre) > 0.004)[0]
            far_post = np.nonzero(np.abs(s - s_post) > 0.004)[0]
            a, b = max(far_pre[0] - 4, 0), min(far_post[-1] + 4, len(s) - 1)
            sc = s.copy(); sc[:a] = s_pre; sc[b + 1:] = s_post
            sc = _smooth(sc, 2.5)
        k = 1 - s
        cx = float((k * tx).sum() / max((k * k).sum(), 1e-9)); cy = float((k * ty).sum() / max((k * k).sum(), 1e-9))
        rx = _smooth(tx - k * cx, 30); ry = _smooth(ty - k * cy, 30)
        self.s, self.tx, self.ty = sc, (1 - sc) * cx + rx, (1 - sc) * cy + ry
        self.centre = (cx, cy)
        ref = json.load(open(path)).get("refined")
        if ref:  # dense (ECC) per-frame values through the zoom: the in-camera zoom steps unevenly, so no smoothing
            i0, i1 = ref[0]["frame"] - self.f0, ref[-1]["frame"] - self.f0
            P = np.array([[r["s"], r["tx"], r["ty"]] for r in ref])
            M = np.c_[self.s, self.tx, self.ty]
            d_pre, d_post = P[:6].mean(0) - M[i0:i0 + 6].mean(0), P[-6:].mean(0) - M[i1 - 5:i1 + 1].mean(0)
            M[:i0] += d_pre  # static stretch before: shift onto the dense estimate's level
            n_after = len(M) - i1 - 1
            if n_after > 0:  # after: start at the dense level, ease back to the model (anchored on the reference)
                M[i1 + 1:] += d_post * np.clip(1 - np.arange(1, n_after + 1) / 60, 0, 1)[:, None]
            M[i0:i1 + 1] = P
            self.s, self.tx, self.ty = M[:, 0], M[:, 1], M[:, 2]

    def A(self, frame):
        i = min(max(frame - self.f0, 0), len(self.s) - 1)
        return np.float32([[self.s[i], 0, self.tx[i]], [0, self.s[i], self.ty[i]]])


def load_track(cid):
    p = os.path.join(PILOT, "setup", f"track_{cid}.json")
    return Track(p) if os.path.exists(p) else None


def read_shot(cid, frame0, count, crop, track=None):
    """Yield the shot's crop region, in reference coordinates when the clip has a zoom track."""
    if track is None:
        yield from read_frames(cid, frame0, count, crop=crop)
        return
    x, y, w, h = crop
    for i, fr in enumerate(read_frames(cid, frame0, count)):
        A = track.A(frame0 + i)
        s, tx, ty = float(A[0, 0]), float(A[0, 2]), float(A[1, 2])
        M = np.float32([[1 / s, 0, (x - tx) / s], [0, 1 / s, (y - ty) / s]])  # crop px -> frame px
        yield cv2.warpAffine(fr, M, (w, h), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)


def framing(face, size, scale=None):
    """face = dict(cx, eye, fh) as fractions of the source frame. Returns crop (x, y, w, h) in source px.
    W follows the locked standard (face 26%, centred, eyes at 33%, no crop wider than the source);
    T is 15.4% tighter around the same face centre and eye line.
    scale: a fixed crop width as a fraction of the source, for a setup where the standard can't hold (room B: the
    face is already large in the source, so W at 26% would come out tighter than T's 0.735 floor)."""
    cx, eye, fh = face["cx"], face["eye"], face["fh"]
    c = max(0.60, min(1.0, fh / 0.26, 2 * min(cx, 1 - cx), min(eye / EYE, (1 - eye) / (1 - EYE))))
    if size == "T":
        c = max(c / TIGHT, 0.735)  # 0.735 keeps the 1.04x push inside 1.0x scaling (2688*0.735/1.04 > 1900)
    if scale:
        c = scale
    w = int(round(2688 * c / 16)) * 16
    h = int(round(w * 9 / 16 / 2)) * 2
    x = int(round(min(max(cx * 2688 - w / 2, 0), 2688 - w) / 2)) * 2
    y = int(round(min(max(eye * 1512 - EYE * h, 0), 1512 - h) / 2)) * 2
    return (x, y, w, h)


def ease_inout(u):  # cubic-bezier(0.65, 0, 0.35, 1), the "move" curve
    return bezier(0.65, 0.0, 0.35, 1.0, u)


def ease_out(u):    # cubic-bezier(0.16, 1, 0.3, 1), entrances
    return bezier(0.16, 1.0, 0.3, 1.0, u)


def ease_in(u):     # cubic-bezier(0.7, 0, 0.84, 0), exits
    return bezier(0.7, 0.0, 0.84, 0.0, u)


def bezier(x1, y1, x2, y2, u):
    u = min(max(float(u), 0.0), 1.0)
    if u in (0.0, 1.0):
        return u
    lo, hi = 0.0, 1.0
    for _ in range(40):  # solve x(s) = u
        s = (lo + hi) / 2
        x = 3 * (1 - s) ** 2 * s * x1 + 3 * (1 - s) * s * s * x2 + s ** 3
        lo, hi = (s, hi) if x < u else (lo, s)
    s = (lo + hi) / 2
    return 3 * (1 - s) ** 2 * s * y1 + 3 * (1 - s) * s * s * y2 + s ** 3


def push_zoom(i, frames):
    """Zoom for frame i of a shot (frames = picture length without tail); holds at 1.04 in the tail."""
    return 1.0 + PUSH * ease_inout(i / max(frames - 1, 1))


def warp_matrix(crop, z):
    """Affine map output pixel -> crop pixel (for WARP_INVERSE_MAP), zooming about (0.5, EYE)."""
    _, _, w, h = crop
    a, c = w / (OW * z), h / (OH * z)
    b, d = w * (0.5 - 0.5 / z), h * (EYE - EYE / z)
    return np.float32([[a, 0, 0.5 * a - 0.5 + b], [0, c, 0.5 * c - 0.5 + d]])


def to_output(pt, crop, z):
    """Source pixel -> output pixel."""
    x, y, w, h = crop
    un = 0.5 + ((pt[0] - x) / w - 0.5) * z
    vn = EYE + ((pt[1] - y) / h - EYE) * z
    return un * OW, vn * OH


def render_plate(crop_img, crop, z, lut):
    """crop_img: the decoded crop region (already painted out). Returns graded 1920x1080 BGR."""
    s = crop[2] / (OW * z)
    if s > 1.1:  # light anti-alias before the downscale (suit fabric is fine-patterned)
        crop_img = cv2.GaussianBlur(crop_img, (0, 0), 0.45 * math.sqrt(s * s - 1))
    out = cv2.warpAffine(crop_img, warp_matrix(crop, z), (OW, OH), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP,
                         borderMode=cv2.BORDER_REFLECT)
    return cv2.LUT(out, lut)


class PaintOut:
    """Static clean-wall patch for one camera setup, laid over each frame with a feathered edge,
    per-frame exposure matching and fresh grain (so the patch never sits still on moving noise)."""

    def __init__(self, setup_dir, cid):
        f = os.path.join(setup_dir, f"patch_{cid}.npz")
        self.box = None
        if not os.path.exists(f):  # nothing to paint out in this setup
            return
        d = np.load(f)
        self.box = tuple(int(v) for v in d["box"])          # x0, y0, x1, y1 in source px
        self.patch = d["patch"].astype(np.float32)          # clean wall from the median frame
        self.alpha = d["alpha"].astype(np.float32)[..., None]
        self.zone = d["zone"].astype(bool)                  # wall ring around the fixtures, for exposure
        self.ref = d["ref"].astype(np.float32)              # median-frame mean of the zone, per channel
        self.grain_sd = d["grain_sd"].astype(np.float32)
        self.rng = np.random.default_rng(11)
        # the median frame (fixtures in place) inside the box, to find whatever comes in front of the wall
        mf = os.path.join(setup_dir, f"median_{cid}.jpg")
        x0, y0, x1, y1 = self.box
        self.med = cv2.imread(mf)[y0:y1, x0:x1].astype(np.float32) if os.path.exists(mf) else None

    @staticmethod
    def occluder(region, med):
        """0-1 matte of anything in front of the wall (the speaker's head, a hand, a phone), so the patch goes only
        where the wall shows. 18 Nov: in 09 (Nov17_0680, the app demo) he leans left and his hair crossed the AC
        controller; the patch, laid over every frame, cut a wall-coloured notch out of his head.
        A pixel counts when it differs from the median frame by over 45 levels; the opening drops thin or small
        differences (the fixtures' edges as the camera drifts a few px, the controller's display text), the closing
        fills holes in hair, and a 1 px grow and 1.5 px feather keep the hair edge soft. Clean shots of 0680 and
        0684 give 0 px; the head in 0680 207-216 s gives up to 16% of the box."""
        r = cv2.GaussianBlur(region, (0, 0), 1.2)
        m = cv2.GaussianBlur(med, (0, 0), 1.2)
        core = (np.abs(r - m).max(axis=2) > 45).astype(np.uint8)
        core = cv2.morphologyEx(core, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
        if not core.any():
            return None
        core = cv2.morphologyEx(core, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
        core = cv2.dilate(core, np.ones((3, 3), np.uint8))
        return np.clip(cv2.GaussianBlur(core.astype(np.float32), (0, 0), 1.5), 0, 1)

    def apply(self, img, crop):
        """img: decoded crop region (writable copy). crop: its (x, y, w, h) in source px."""
        if self.box is None:
            return img
        x0, y0, x1, y1 = self.box
        cx, cy = crop[0], crop[1]
        ax0, ay0 = max(x0, cx), max(y0, cy)
        ax1, ay1 = min(x1, cx + crop[2]), min(y1, cy + crop[3])
        if ax0 >= ax1 or ay0 >= ay1:
            return img
        region = img[ay0 - cy:ay1 - cy, ax0 - cx:ax1 - cx].astype(np.float32)
        sl = (slice(ay0 - y0, ay1 - y0), slice(ax0 - x0, ax1 - x0))
        zone = self.zone[sl]
        pz = self.patch[sl]
        g = cv2.GaussianBlur(self.rng.standard_normal(region.shape).astype(np.float32), (0, 0), 0.6)
        g *= self.grain_sd / max(float(g.std()), 1e-6)
        # Match the live wall around the patch with a smooth offset field rather than one flat gain: light on
        # the wall can change across the patch within a shot (09, 01:04-01:19: a flat gain left a lighter box).
        # The offset is live minus median on the wall ring around the fixtures, spread inwards by normalised
        # blur; ring pixels that differ a lot (a hand or phone in front of the wall) are left out.
        d = region - pz
        ok = (zone & (np.abs(d).max(axis=2) < 30)).astype(np.float32)
        if ok.sum() > 200:
            num = cv2.GaussianBlur(d * ok[..., None], (0, 0), 30)
            den = cv2.GaussianBlur(ok, (0, 0), 30)[..., None]
            mean = (d * ok[..., None]).sum(axis=(0, 1)) / ok.sum()
            corr = np.where(den > 0.02, num / np.maximum(den, 1e-6), mean)
            fill = pz + np.clip(corr, -40, 40) + g
        else:
            gain = region[zone].mean(axis=0) / self.ref if zone.any() else np.ones(3, np.float32)
            fill = pz * np.clip(gain, 0.9, 1.1) + g
        a = self.alpha[sl]
        if self.med is not None:
            occ = self.occluder(region, self.med[sl])
            if occ is not None:
                a = a * (1 - occ[..., None])
        img[ay0 - cy:ay1 - cy, ax0 - cx:ax1 - cx] = np.clip(region * (1 - a) + fill * a + 0.5, 0, 255).astype(np.uint8)
        return img


def make_lut(p):
    """Per-channel 8-bit LUT from the clip's grade parameters (wall balance, level, soft mid lift)."""
    v = np.arange(256, dtype=np.float32) / 255.0
    xs = np.array(p["curve_x"], np.float32)
    ys = np.array(p["curve_y"], np.float32)
    lut = np.zeros((256, 1, 3), np.uint8)
    for ch in range(3):  # B, G, R
        f = np.clip(v * p["wb"][ch] * p["level"], 0, 1)
        lut[:, 0, ch] = np.clip(np.interp(f, xs, ys) * 255 + 0.5, 0, 255).astype(np.uint8)
    return lut
