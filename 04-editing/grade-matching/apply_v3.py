"""Writes the Lua that puts grade v3 on every clip, then exports the check frames.

    python -I -X utf8 apply_v3.py <plan_json> <frames_subfolder>

Per clip: keep its old grade as version "v2 warm", switch to version "v3 neutral", give it the hand-built
5-node tree from the template DRX if it lacks it (EXP, WB, CON, HSV SAT, VIG), then write the numbers:
  1 EXP      offset = C * exposure stops on all channels
  2 WB       offset = C * stops per channel
  3 CON      slope s, offset pivot * (1 - s)
  4 HSV SAT  channel 2 (saturation) only: slope = gain, power = gamma
  5 VIG      offset = C * stops, outside the inverted soft oval
Prints the path of the generated Lua; run it with tools/gui/rlua.ps1.
"""
import json
import os
import sys

G = os.path.dirname(os.path.abspath(__file__))
C = 0.07329248
DRX = "<project>"
FRAMES = "<project>"

LUA = r'''local CLIPS = __CLIPS__
local DRX = "__DRX__"
local CON_S, CON_O = "__CS__", "__CO__"
local HSV_S, HSV_P = "__HS__", "__HP__"
local VIG_O = "__VO__"
local p = resolve:GetProjectManager():GetCurrentProject()
local set, miss, applied, fail = 0, 0, 0, 0
local function hasv(it, name)
  local l = it:GetVersionNameList(0)
  if type(l) == "table" then for _, v in pairs(l) do if v == name then return true end end end
  return false
end
for i = 1, p:GetTimelineCount() do
  local t = p:GetTimelineByIndex(i)
  for _, it in ipairs(t:GetItemListInTrack("video", 1)) do
    local name = it:GetName()
    local c = CLIPS[name]
    if not c then miss = miss + 1; print("NO PLAN " .. name)
    else
      if not hasv(it, "v3 neutral") then
        local cur = it:GetCurrentVersion()
        if cur and cur.versionName ~= "v2 warm" then it:RenameVersionByName(cur.versionName, "v2 warm", 0) end
        it:AddVersion("v3 neutral", 0)
      end
      it:LoadVersionByName("v3 neutral", 0)
      local g = it:GetNodeGraph()
      if g:GetNumNodes() ~= 5 or g:GetNodeLabel(5) ~= "VIG" then
        local ok = g:ApplyGradeFromDRX(DRX, 0)
        g = it:GetNodeGraph()
        applied = applied + 1
        if (not ok) or g:GetNumNodes() ~= 5 then print("DRX FAIL " .. name .. " nodes " .. tostring(g:GetNumNodes())) end
      end
      local a = it:SetCDL({NodeIndex = "1", Slope = "1 1 1", Offset = c.e, Power = "1 1 1", Saturation = "1"})
      local b = it:SetCDL({NodeIndex = "2", Slope = "1 1 1", Offset = c.wb, Power = "1 1 1", Saturation = "1"})
      local d = it:SetCDL({NodeIndex = "3", Slope = CON_S, Offset = CON_O, Power = "1 1 1", Saturation = "1"})
      local h = it:SetCDL({NodeIndex = "4", Slope = HSV_S, Offset = "0 0 0", Power = HSV_P, Saturation = "1"})
      local v = it:SetCDL({NodeIndex = "5", Slope = "1 1 1", Offset = VIG_O, Power = "1 1 1", Saturation = "1"})
      if a and b and d and h and v then set = set + 1 else fail = fail + 1; print("CDL FAIL " .. name) end
    end
  end
end
print("graded " .. set .. " | drx applied " .. applied .. " | cdl fails " .. fail .. " | no plan " .. miss)
resolve:GetProjectManager():SaveProject()
local n, nf = 0, 0
for i = 1, p:GetTimelineCount() do
  local t = p:GetTimelineByIndex(i)
  p:SetCurrentTimeline(t)
  local tag = t:GetName():find("phone") and "P" or "S"
  local mk = t:GetMarkers()
  for f, m in pairs(mk) do
    local r = t:ExportFrame(f + math.floor(m.duration / 2), {outputType = "file", filePath = "__FRAMES__" .. tag .. "_" .. f .. ".png", maxDimension = 960})
    if r and r.success then n = n + 1 else nf = nf + 1 end
  end
end
print("exported " .. n .. " failed " .. nf)
'''


def f(x):
    return f"{x:.6f}"


def main():
    plan = json.load(open(os.path.join(G, sys.argv[1]), encoding="utf-8"))
    sub = sys.argv[2]
    os.makedirs(os.path.join(G, "resolve", "frames", sub), exist_ok=True)
    con, hsv, vig = plan["con"], plan["hsv"], plan["vig"]
    s = con["slope"]
    co = con["pivot"] * (1 - s)
    rows = []
    for key in sorted(plan["clips"]):
        c = plan["clips"][key]
        e = C * c["exp_stops"]
        wb = [C * x for x in c["wb_stops"]]
        rows.append(f'["{c["file"]}"] = {{e = "{f(e)} {f(e)} {f(e)}", wb = "{f(wb[0])} {f(wb[1])} {f(wb[2])}"}}')
    vo = C * vig["stops"]
    lua = (LUA.replace("__CLIPS__", "{\n  " + ",\n  ".join(rows) + "\n}")
           .replace("__DRX__", DRX)
           .replace("__CS__", f"{s} {s} {s}").replace("__CO__", f"{f(co)} {f(co)} {f(co)}")
           .replace("__HS__", f"1 {hsv['gain']} 1").replace("__HP__", f"1 {hsv['gamma']} 1")
           .replace("__VO__", f"{f(vo)} {f(vo)} {f(vo)}")
           .replace("__FRAMES__", FRAMES + sub + "/"))
    path = os.path.join(G, "resolve", "lua", f"apply_v3_{plan['version']}.lua")
    open(path, "w", encoding="utf-8").write(lua)
    print(path)
    print(f"{len(rows)} clips | CON slope {s} offset {co:+.4f} | HSV gain {hsv['gain']} gamma {hsv['gamma']} | VIG {vig['stops']} stops = offset {vo:+.5f}")


if __name__ == "__main__":
    main()
