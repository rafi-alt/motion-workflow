"""Which camera files the cut uses, for how long, and what a transcode would cost. Reads the 3:34 am auto-save (the user's latest trims).
No ffprobe on this PC: parses `ffmpeg -i` instead."""
import json, os, re, subprocess
J = r"<project>"
FF = r"D:/Editing/Apps/ShareX/ffmpeg.exe"
items = json.load(open(J + "/grade/_project_items_0334.json", encoding="utf-8"))
items = items["items"] if isinstance(items, dict) else items
index = {}
for d, _, files in os.walk(J + "/footage"):
    for f in files:
        index.setdefault(f.lower(), os.path.join(d, f).replace("\\", "/"))
uses = {}
for i in items:
    if i["kind"] != "V":
        continue
    p = index.get(i["file"].lower())
    if p:
        uses.setdefault(p, []).append((i["cin"], i["cout"], i["name"]))
tot_full = tot_used = 0
out = []
for p, u in sorted(uses.items()):
    err = subprocess.run([FF, "-hide_banner", "-i", p], capture_output=True, text=True, errors="replace").stderr
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", err)
    dur = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3)) if m else 0
    v = re.search(r"Stream #0:\d+.*?Video: (.*)", err)
    rot = re.search(r"rotation of ([-\d.]+)", err)
    tc = re.search(r"timecode\s*:\s*(\S+)", err)
    lo = min(c for c, _, _ in u); hi = max(o for _, o, _ in u)
    tot_full += dur; tot_used += hi - lo
    out.append({"file": os.path.basename(p), "path": p, "duration": dur, "used_from": lo, "used_to": hi, "uses": [n for _, _, n in u],
                "video": v.group(1)[:110] if v else "", "rotation": rot.group(1) if rot else None, "timecode": tc.group(1) if tc else None,
                "mb": os.path.getsize(p) / 1e6})
for r in out:
    print(f"{r['file']:24s} {r['duration']:7.2f}s used {r['used_from']:6.2f}-{r['used_to']:6.2f} {len(r['uses'])}x rot {r['rotation']} tc {r['timecode']} {r['mb']:7.1f}MB | {r['video'][:70]}")
print(f"files {len(out)}  full total {tot_full/60:.1f} min  used span total {tot_used/60:.2f} min")
print(f"ProRes 422 HQ at 1080x1920 59.94 (~440 Mb/s): full {tot_full*440/8/1000:.0f} GB")
json.dump(out, open(J + "/grade/_media_plan.json", "w", encoding="utf-8"), indent=1)
