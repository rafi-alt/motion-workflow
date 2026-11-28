"""Write grade/resolve/lua/setup_project.lua: Resolve project settings, media import, timelines in cut order.

Cut order and used ranges come from the 3:34 am Premiere auto-save (the user's latest trims).
"""
import json, os
J = r"<project>"
items = json.load(open(J + "/grade/_project_items_0334.json", encoding="utf-8"))
items = items["items"] if isinstance(items, dict) else items
plan = {r["file"].lower(): r for r in json.load(open(J + "/grade/_media_plan.json", encoding="utf-8"))}
vids = sorted([i for i in items if i["kind"] == "V" and i["file"].lower() in plan], key=lambda i: (i["start"], i["track"]))
order, uses = [], {}
for n, i in enumerate(vids, 1):
    f = i["file"]
    if f not in uses:
        order.append(f)
        uses[f] = []
    uses[f].append({"name": i["name"].replace('"', ""), "cin": round(i["cin"], 4), "cout": round(i["cout"], 4), "tl": round(i["start"], 3), "track": i["track"] + 1})
def lua(v):
    if isinstance(v, dict):
        return "{" + ", ".join(f'{k} = {lua(x)}' for k, x in v.items()) + "}"
    if isinstance(v, list):
        return "{" + ", ".join(lua(x) for x in v) + "}"
    if isinstance(v, str):
        return '"' + v.replace("\\", "/") + '"'
    return repr(v)
shots = []
for f in order:
    base = os.path.splitext(f)[0]
    phone = f.upper().startswith("IMG_")
    shots.append({"file": base + ".mov", "path": J + "/grade/transcodes/" + base + ".mov", "kind": "phone" if phone else "sony", "uses": uses[f]})
data = lua(shots)
src = open(J + "/grade/resolve/lua/setup_project.template.lua", encoding="utf-8").read().replace("__SHOTS__", data)
open(J + "/grade/resolve/lua/setup_project.lua", "w", encoding="utf-8").write(src)
print(len(shots), "clips,", sum(len(s["uses"]) for s in shots), "uses; lua chars", len(src))
