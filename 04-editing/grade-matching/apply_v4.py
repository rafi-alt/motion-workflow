"""Writes the Lua that adds grade v4 "cinematic" as a new version on every clip (v3 stays as "v3 neutral"),
then exports the check frames.

    python -I -X utf8 apply_v4.py <sub>

Camera clips (Sony, phone): same five nodes and the same per-clip EXP and WB as v3f (grade_plan_v3f.json);
the look changes in three nodes:
  3 CON  more contrast (slope S around pivot P, in DaVinci Intermediate) plus a split tone: per-channel slope
         TINT around TINT_PIVOT, so the shadows go slightly cool and the tones above it slightly warm,
         with skin near the tint pivot nearly untouched
  4 HSV  saturation gamma (denser colour, more on the muted colours than on the strong ones)
  5 VIG  a deeper vignette
Drone (its own timeline, display space): v3's per-shot node 3 times a further slope K around DRONE_PIVOT, the
same kind of split tone, and saturation x DRONE_SAT. No vignette (it will be cropped).
Frames: camera markers -> resolve/frames/<sub>/; drone 20/50/80% -> resolve/frames/drone_<sub>/.
Also writes grade_plan_v4_<sub>.json with the look values.
"""
import json
import os
import sys

G = os.path.dirname(os.path.abspath(__file__))
C = 0.07329248
DRX = "<project>"
FRAMES = "<project>"
VERSION = "v4 cinematic"

# v4a (first pass): con 1.15 @ 0.31, tint (0.006, -0.001, -0.010) @ 0.42, HSV gain 1.0 gamma 0.92, vig -0.5,
# drone k 1.12 @ 0.40, tint (0.02, -0.004, -0.025) @ 0.60, sat x1.03. Too gentle on camera (shadows -0.015,
# highlights +0.02), gamma on S tinted the near-whites (+26%); the drone's deepest shadows crushed (0.05 -> 0.015).
# v4b ("A punchy"): con 1.22 @ 0.319, tint (0.008, -0.0015, -0.013) @ 0.46, HSV gain 1.03 gamma 0.97, vig -0.5,
# drone k 1.09 @ 0.36, tint (0.012, -0.003, -0.018) @ 0.60, sat x1.06. Shadows -0.025, highlights +0.04,
# colour x1.14, whites neutral; on a phone it still reads close to v3.
# v4c ("B cinematic"): v4b's contrast, 0.15 stop denser (con_trim), deeper vignette, clearer cool shadows,
# denser colour; drone 0.1 stop denser.
LOOK = {
    "con_slope": 1.22, "con_pivot": 0.319, "con_trim": -0.011,
    "tint": [0.012, -0.002, -0.020], "tint_pivot": 0.46,
    "hsv_gain": 1.06, "hsv_gamma": 0.97,
    "vig_stops": -0.75,
    "drone_k": 1.09, "drone_pivot": 0.36,
    "drone_tint": [0.015, -0.004, -0.025], "drone_tint_pivot": 0.60,
    "drone_sat": 1.08, "drone_exp": 0.969,
}

LUA = r'''local CLIPS = __CLIPS__
local DRONE = __DRONE__
local DRX = "__DRX__"
local VER = "__VER__"
local CON_S, CON_O = "__CS__", "__CO__"
local HSV_S, HSV_P = "__HS__", "__HP__"
local VIG_O = "__VO__"
local pm = resolve:GetProjectManager()
local p = pm:GetCurrentProject()
local set, miss, applied, fail, renamed = 0, 0, 0, 0, 0
local function hasv(it, name)
  local l = it:GetVersionNameList(0)
  if type(l) == "table" then for _, v in pairs(l) do if v == name then return true end end end
  return false
end
local function newver(it, keep)
  if not hasv(it, VER) then
    local cur = it:GetCurrentVersion()
    if keep and cur and cur.versionName ~= keep and not hasv(it, keep) then it:RenameVersionByName(cur.versionName, keep, 0); renamed = renamed + 1 end
    if keep and hasv(it, keep) then it:LoadVersionByName(keep, 0) end
    it:AddVersion(VER, 0)
  end
  it:LoadVersionByName(VER, 0)
  local g = it:GetNodeGraph()
  if g:GetNumNodes() ~= 5 or g:GetNodeLabel(5) ~= "VIG" then
    local ok = g:ApplyGradeFromDRX(DRX, 0)
    g = it:GetNodeGraph()
    applied = applied + 1
    if (not ok) or g:GetNumNodes() ~= 5 then print("DRX FAIL " .. it:GetName() .. " nodes " .. tostring(g:GetNumNodes())) end
  end
end
local cams, drone = {}, nil
for i = 1, p:GetTimelineCount() do
  local t = p:GetTimelineByIndex(i)
  if t:GetName():find("drone") then drone = t else cams[#cams + 1] = t end
end
for _, t in ipairs(cams) do
  for _, it in ipairs(t:GetItemListInTrack("video", 1)) do
    local name = it:GetName()
    local c = CLIPS[name]
    if not c then miss = miss + 1; print("NO PLAN " .. name)
    else
      newver(it, "v3 neutral")
      local a = it:SetCDL({NodeIndex = "1", Slope = "1 1 1", Offset = c.e, Power = "1 1 1", Saturation = "1"})
      local b = it:SetCDL({NodeIndex = "2", Slope = "1 1 1", Offset = c.wb, Power = "1 1 1", Saturation = "1"})
      local d = it:SetCDL({NodeIndex = "3", Slope = CON_S, Offset = CON_O, Power = "1 1 1", Saturation = "1"})
      local h = it:SetCDL({NodeIndex = "4", Slope = HSV_S, Offset = "0 0 0", Power = HSV_P, Saturation = "1"})
      local v = it:SetCDL({NodeIndex = "5", Slope = "1 1 1", Offset = VIG_O, Power = "1 1 1", Saturation = "1"})
      if a and b and d and h and v then set = set + 1 else fail = fail + 1; print("CDL FAIL " .. name) end
    end
  end
end
local dset = 0
if drone then
  for i, it in ipairs(drone:GetItemListInTrack("video", 1)) do
    local s = DRONE[i]
    if s then
      newver(it, "v3 neutral")
      local r1 = it:SetCDL({NodeIndex = "1", Slope = s.exp, Offset = "0 0 0", Power = "1 1 1", Saturation = "1"})
      local r2 = it:SetCDL({NodeIndex = "2", Slope = s.wb, Offset = "0 0 0", Power = "1 1 1", Saturation = "1"})
      local r3 = it:SetCDL({NodeIndex = "3", Slope = s.con, Offset = s.conoff, Power = "1 1 1", Saturation = s.sat})
      local r4 = it:SetCDL({NodeIndex = "4", Slope = s.hsv, Offset = "0 0 0", Power = "1 1 1", Saturation = "1"})
      local r5 = it:SetCDL({NodeIndex = "5", Slope = "1 1 1", Offset = "0 0 0", Power = "1 1 1", Saturation = "1"})
      if r1 and r2 and r3 and r4 and r5 then dset = dset + 1 else print("DRONE CDL FAIL " .. s.L) end
    end
  end
end
print("graded " .. set .. " | drone " .. dset .. " | drx applied " .. applied .. " | renamed " .. renamed .. " | cdl fails " .. fail .. " | no plan " .. miss)
pm:SaveProject()
local n, nf = 0, 0
for _, t in ipairs(cams) do
  p:SetCurrentTimeline(t)
  local tag = t:GetName():find("phone") and "P" or "S"
  for f, m in pairs(t:GetMarkers()) do
    local r = t:ExportFrame(f + math.floor(m.duration / 2), {outputType = "file", filePath = "__FRAMES__" .. tag .. "_" .. f .. ".png", maxDimension = 960})
    if r and r.success then n = n + 1 else nf = nf + 1 end
  end
end
if drone then
  p:SetCurrentTimeline(drone)
  for i, it in ipairs(drone:GetItemListInTrack("video", 1)) do
    local s = DRONE[i]
    local off = it:GetStart() - drone:GetStartFrame()
    local d = it:GetDuration()
    for _, q in ipairs({{"_1", 0.2}, {"", 0.5}, {"_3", 0.8}}) do
      local r = drone:ExportFrame(off + math.floor(d * q[2]), {outputType = "file", filePath = "__DFRAMES__" .. "D_" .. s.L .. q[1] .. ".png", maxDimension = 960})
      if r and r.success then n = n + 1 else nf = nf + 1 end
    end
  end
end
print("exported " .. n .. " failed " .. nf)
'''


def f(x):
    return f"{x:.6f}"


def trip(v):
    return " ".join(f(x) for x in v)


def main():
    sub = sys.argv[1]
    L = LOOK
    os.makedirs(os.path.join(FRAMES, sub), exist_ok=True)
    os.makedirs(os.path.join(FRAMES, "drone_" + sub), exist_ok=True)
    plan = json.load(open(os.path.join(G, "grade_plan_v3f.json"), encoding="utf-8"))
    rows = []
    for key in sorted(plan["clips"]):
        c = plan["clips"][key]
        e = C * c["exp_stops"]
        wb = [C * x for x in c["wb_stops"]]
        rows.append(f'["{c["file"]}"] = {{e = "{f(e)} {f(e)} {f(e)}", wb = "{trip(wb)}"}}')
    s, p, tp = L["con_slope"], L["con_pivot"], L["tint_pivot"]
    con_s = [s + t for t in L["tint"]]
    con_o = [p * (1 - s) - t * tp + L.get("con_trim", 0.0) for t in L["tint"]]
    vo = C * L["vig_stops"]
    d3 = json.load(open(os.path.join(G, "grade_plan_drone3.json"), encoding="utf-8"))
    k, pd, tpd = L["drone_k"], L["drone_pivot"], L["drone_tint_pivot"]
    drows, dplan = [], {}
    for letter in "ABCDEF":
        sh = d3["shots"][letter]
        s3, o3 = sh["slope"], sh["con_offset"]
        ds = [(k + t) * s3 for t in L["drone_tint"]]
        do = [(k + t) * o3 + pd * (1 - k) - t * tpd for t in L["drone_tint"]]
        sat = sh["sat"] * L["drone_sat"]
        e, wb, hs = sh["exp_gain"] * L.get("drone_exp", 1.0), sh["wb"], sh["hsv_gain"]
        dplan[letter] = {"slope": ds, "offset": do, "sat": sat}
        drows.append("{" + ", ".join([f'L = "{letter}"', f'exp = "{f(e)} {f(e)} {f(e)}"', f'wb = "{trip(wb)}"',
                                       f'con = "{trip(ds)}"', f'conoff = "{trip(do)}"', f'sat = "{f(sat)}"',
                                       f'hsv = "1 {f(hs)} 1"']) + "}")
    lua = (LUA.replace("__CLIPS__", "{\n  " + ",\n  ".join(rows) + "\n}")
           .replace("__DRONE__", "{" + ", ".join(drows) + "}")
           .replace("__DRX__", DRX).replace("__VER__", VERSION)
           .replace("__CS__", trip(con_s)).replace("__CO__", trip(con_o))
           .replace("__HS__", f"1 {L['hsv_gain']} 1").replace("__HP__", f"1 {L['hsv_gamma']} 1")
           .replace("__VO__", trip([vo] * 3))
           .replace("__DFRAMES__", FRAMES + "drone_" + sub + "/")
           .replace("__FRAMES__", FRAMES + sub + "/"))
    path = os.path.join(G, "resolve", "lua", f"apply_v4_{sub}.lua")
    open(path, "w", encoding="utf-8").write(lua)
    json.dump({"version": sub, "look": L, "con_slope_rgb": con_s, "con_offset_rgb": con_o, "vig_offset": vo,
               "drone": dplan, "clips_from": "grade_plan_v3f.json", "drone_from": "grade_plan_drone3.json"},
              open(os.path.join(G, f"grade_plan_v4_{sub}.json"), "w", encoding="utf-8"), indent=1)
    print(path)
    print(f"{len(rows)} clips | CON slope {trip(con_s)} offset {trip(con_o)} | HSV gamma {L['hsv_gamma']} | "
          f"VIG {L['vig_stops']} stops | drone k {k} sat x{L['drone_sat']}")


if __name__ == "__main__":
    main()
