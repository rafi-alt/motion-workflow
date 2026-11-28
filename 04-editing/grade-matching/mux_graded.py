"""Finish the graded renders from Resolve into files Premiere can relink to.

    python -I -X utf8 mux_graded.py [--render DIR] [--out DIR] [--delete-render] [--only NAME ...]

Resolve renders video only, named <source>_<suffix>.mov, into grade/<render>/sony and grade/<render>/phone
(default grade/render). For each one this writes grade/<out>/<source>.mov (default grade/graded) with
  - the graded picture, stream-copied (Sony) or every second frame re-wrapped to 29.97 (phone: the phone
    timeline in Resolve ran at 59.94, so each phone frame was rendered twice),
  - the clip's own audio and start timecode from the ProRes transcode it was graded from,
  - Rec.709 colour tags,
and checks that the frame count matches the transcode, so in and out points in Premiere stay put.
grade/<render>/drone/drone_graded.mov (the six drone shots, rendered as one file) becomes
grade/<out>/drone_graded.mov: stream-copied, Rec.709 tags, the source's start timecode, 960 frames (the
source's 961st frame is black and was left out); no audio, the source's audio track is digital silence.
--delete-render removes each raw render once its finished file has been written and its frame count
checked (the picture is a stream copy, so nothing is lost). Nothing is played.
"""
import os
import re
import subprocess
import sys

FF = r"D:/Editing/Apps/ShareX/ffmpeg.exe"
G = os.path.dirname(os.path.abspath(__file__))


def arg(name, default):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default


RENDER = os.path.join(G, arg("--render", "render"))
TRANS = os.path.join(G, "transcodes")
OUT = os.path.join(G, arg("--out", "graded"))
DELETE = "--delete-render" in sys.argv
DRONE_SRC = os.path.join(os.path.dirname(G), "footage", "drone", "drone.mp4")
DRONE_FRAMES = 960
TAGS = ["-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709"]
BSF = ["-bsf:v", "prores_metadata=color_primaries=bt709:color_trc=bt709:colorspace=bt709"]


def probe(path):
    r = subprocess.run([FF, "-hide_banner", "-i", path], capture_output=True, text=True, encoding="utf-8", errors="replace")
    return r.stderr


def frames(path):
    r = subprocess.run([FF, "-hide_banner", "-i", path, "-map", "0:v:0", "-c", "copy", "-f", "null", "-"],
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    m = re.findall(r"frame=\s*(\d+)", r.stderr)
    return int(m[-1]) if m else -1


def timecode(info):
    m = re.search(r"timecode\s*:\s*([\d:;]+)", info)
    return m.group(1) if m else None


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode:
        print(r.stderr[-1500:])
    return r.returncode == 0


def finish(part, dst, src, want):
    """Keep the part file only if it has the right frame count; then drop the raw render if asked."""
    got = frames(part)
    if got != want:
        return got, False
    os.replace(part, dst)
    if DELETE:
        os.remove(src)
    return got, True


def drone(done, bad):
    src = os.path.join(RENDER, "drone", "drone_graded.mov")
    if not os.path.exists(src):
        return done
    dst = os.path.join(OUT, "drone_graded.mov")
    part = dst[:-4] + ".part.mov"
    tc = timecode(probe(DRONE_SRC))
    cmd = [FF, "-y", "-v", "error", "-i", src, "-map", "0:v:0", "-c", "copy"] + BSF + TAGS
    if tc:
        cmd += ["-timecode", tc]
    cmd += ["-movflags", "+write_colr", "-f", "mov", part]
    ok = run(cmd)
    got, kept = finish(part, dst, src, DRONE_FRAMES) if ok else (-1, False)
    if kept:
        print(f"ok   {'drone_graded':18s} drone frames {got:6d}  tc {tc}  audio no (source track is silent)")
        return done + 1
    bad.append("drone_graded")
    print(f"FAIL drone_graded frames {got} want {DRONE_FRAMES}")
    return done


def main():
    only = None
    if "--only" in sys.argv:
        only = set(a for a in sys.argv[sys.argv.index("--only") + 1:] if not a.startswith("--"))
    os.makedirs(OUT, exist_ok=True)
    done, bad = 0, []
    for kind in ("sony", "phone"):
        folder = os.path.join(RENDER, kind)
        if not os.path.isdir(folder):
            continue
        for f in sorted(os.listdir(folder)):
            if not f.lower().endswith(".mov"):
                continue
            base = re.sub(r"_[0-9A-Fa-f]{8}$", "", os.path.splitext(f)[0])
            if only and base not in only:
                continue
            src = os.path.join(folder, f)
            tr = os.path.join(TRANS, base + ".mov")
            dst = os.path.join(OUT, base + ".mov")
            part = dst[:-4] + ".part.mov"
            info_t = probe(tr)
            tc = timecode(info_t)
            has_audio = "Audio:" in info_t
            want = frames(tr)
            # Resolve renders individual clips at the clip's own rate (the phone clips came out 29.97 from the
            # 59.94 timeline), so normally the frame counts already match and the picture is stream-copied.
            got_render = frames(src)
            if got_render == want:
                cmd = [FF, "-y", "-v", "error", "-i", src, "-i", tr, "-map", "0:v:0"] + (["-map", "1:a:0"] if has_audio else []) + \
                      ["-c", "copy"] + BSF + TAGS
            elif got_render == 2 * want:
                # a 59.94 render of 29.97 media: keep frames 0, 2, 4 ... and re-encode (frame selection needs decoding)
                cmd = [FF, "-y", "-v", "error", "-i", src, "-i", tr, "-map", "0:v:0"] + (["-map", "1:a:0"] if has_audio else []) + \
                      ["-vf", "select=not(mod(n\\,2)),setpts=N/(30000/1001)/TB", "-r", "30000/1001", "-fps_mode", "cfr",
                       "-c:v", "prores_ks", "-profile:v", "3", "-vendor", "apl0", "-pix_fmt", "yuv422p10le", "-c:a", "copy"] + TAGS
            else:
                bad.append(base)
                print(f"FAIL {base:18s} {kind:5s} render has {got_render} frames, transcode {want}")
                continue
            if tc:
                cmd += ["-timecode", tc]
            cmd += ["-movflags", "+write_colr", "-f", "mov", part]
            ok = run(cmd)
            got, kept = finish(part, dst, src, want) if ok else (-1, False)
            if kept:
                done += 1
                print(f"ok   {base:18s} {kind:5s} frames {got:6d}  tc {tc}  audio {'yes' if has_audio else 'no'}")
            else:
                bad.append(base)
                print(f"FAIL {base:18s} {kind:5s} frames {got} want {want}")
    if not only or "drone_graded" in only:
        done = drone(done, bad)
    print(f"\n{done} written to {OUT}; failed: {bad or 'none'}" + ("; raw renders of the written files deleted" if DELETE else ""))


if __name__ == "__main__":
    main()
