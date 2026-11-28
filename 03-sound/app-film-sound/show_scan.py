import json, sys
r = json.load(open(r"<scratch>", encoding="utf-8"))
CUT = ["Botanica v4\\Botanica v4\\Botanica v4\\", "Botanica v4\\Botanica v4\\",
       "bitanica\\Botanica v5\\Botanica v5\\Botanica v5\\", "Filmkid SFX Pack - Whoosh （Filmkid）\\"]
def short(p):
    for a in CUT:
        p = p.replace(a, "")
    return p
want = sys.argv[1] if len(sys.argv) > 1 else "main"
for e in sorted(r, key=lambda e: (short(e["rel"]).rsplit("\\", 1)[0], e["tonal"])):
    s = short(e["rel"])
    is_btn = any(k in s for k in ["Button", "Pop\\", "Granular 🍃"])
    if (want == "main" and is_btn) or (want == "btn" and not is_btn):
        continue
    print(f"{e['tonal']:5.3f} {e['period']:5.2f} {e['lt_ex']:5.1f} {e['dur']:7.2f}  {s[:92]}")
