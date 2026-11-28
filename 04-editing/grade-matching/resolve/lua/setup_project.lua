-- Resolve project setup for the Hospital grade. Run in Workspace > Console through tools/gui/rlua.ps1.
-- 1 project settings: 1080x1920, 59.94, DaVinci colour management (DWG / Intermediate working space, Rec.709 Gamma 2.4 out, DaVinci tone mapping)
-- 2 import the ProRes transcodes, tag Sony clips S-Gamut3.Cine / S-Log3 and phone clips Rec.709
-- 3 build two timelines in cut order (full-length clips, so renders line up with Premiere), with a marker on each used range
local SHOTS = {{file = "RM20261116_6021.mov", path = "<project>", kind = "sony", uses = {{name = "6021 · A5", cin = 2.536, cout = 4.905, tl = 0.0, track = 1}}}, {file = "RM20261116_6014.mov", path = "<project>", kind = "sony", uses = {{name = "6014 · A4", cin = 1.668, cout = 5.372, tl = 2.369, track = 1}}}, {file = "RM20261116_6006.mov", path = "<project>", kind = "sony", uses = {{name = "6006 · A6", cin = 2.135, cout = 5.272, tl = 6.073, track = 1}}}, {file = "RM20261116_6004.mov", path = "<project>", kind = "sony", uses = {{name = "6004 · A3", cin = 1.735, cout = 4.805, tl = 9.209, track = 1}}}, {file = "RM20261116_5986.mov", path = "<project>", kind = "sony", uses = {{name = "5986 · C1", cin = 3.136, cout = 8.942, tl = 12.279, track = 1}}}, {file = "IMG_2376.mov", path = "<project>", kind = "phone", uses = {{name = "IMG_2376 · C1", cin = 1.001, cout = 4.004, tl = 12.279, track = 2}}}, {file = "RM20261116_5987.mov", path = "<project>", kind = "sony", uses = {{name = "5987 · C2", cin = 2.135, cout = 5.072, tl = 18.085, track = 1}}}, {file = "RM20261116_6056.mov", path = "<project>", kind = "sony", uses = {{name = "6056 · C2", cin = 0.5, cout = 2.436, tl = 19.086, track = 2}}}, {file = "RM20261116_6073.mov", path = "<project>", kind = "sony", uses = {{name = "6073 · S1", cin = 9.276, cout = 14.781, tl = 21.021, track = 1}, {name = "6073 · S2", cin = 29.763, cout = 33.634, tl = 26.526, track = 1}}}, {file = "RM20261116_6074.mov", path = "<project>", kind = "sony", uses = {{name = "6074 · S3a", cin = 7.374, cout = 10.611, tl = 30.397, track = 1}, {name = "6074 · S3b", cin = 10.611, cout = 11.445, tl = 33.634, track = 1}}}, {file = "RM20261116_6011.mov", path = "<project>", kind = "sony", uses = {{name = "6011 · A2", cin = 1.502, cout = 6.506, tl = 34.468, track = 1}}}, {file = "RM20261116_5881.mov", path = "<project>", kind = "sony", uses = {{name = "5881 · A2", cin = 3.003, cout = 3.637, tl = 36.503, track = 2}, {name = "5881 · C6a", cin = 5.005, cout = 5.772, tl = 115.615, track = 1}}}, {file = "RM20261116_5888.mov", path = "<project>", kind = "sony", uses = {{name = "5888 · A2", cin = 3.003, cout = 3.837, tl = 37.137, track = 2}}}, {file = "RM20261116_5799.mov", path = "<project>", kind = "sony", uses = {{name = "5799 · A2", cin = 1.001, cout = 1.668, tl = 37.971, track = 2}, {name = "5799 · C4", cin = 1.502, cout = 2.502, tl = 106.44, track = 1}}}, {file = "RM20261116_5929.mov", path = "<project>", kind = "sony", uses = {{name = "5929 · A1", cin = 3.77, cout = 9.843, tl = 39.473, track = 1}}}, {file = "RM20261116_6081.mov", path = "<project>", kind = "sony", uses = {{name = "6081 · A1", cin = 4.505, cout = 5.839, tl = 40.707, track = 2}}}, {file = "RM20261116_5931.mov", path = "<project>", kind = "sony", uses = {{name = "5931 · S0", cin = 3.47, cout = 4.404, tl = 45.545, track = 1}}}, {file = "RM20261116_5935.mov", path = "<project>", kind = "sony", uses = {{name = "5935 · B1", cin = 2.302, cout = 5.138, tl = 46.48, track = 1}}}, {file = "RM20261116_5940.mov", path = "<project>", kind = "sony", uses = {{name = "5940 · B3", cin = 1.435, cout = 4.705, tl = 56.156, track = 1}}}, {file = "RM20261116_5956.mov", path = "<project>", kind = "sony", uses = {{name = "5956 · B5", cin = 10.377, cout = 14.114, tl = 67.367, track = 1}}}, {file = "RM20261116_6034.mov", path = "<project>", kind = "sony", uses = {{name = "6034 · V1", cin = 23.724, cout = 32.833, tl = 78.812, track = 1}}}, {file = "RM20261116_5896.mov", path = "<project>", kind = "sony", uses = {{name = "5896 · C3", cin = 2.302, cout = 4.872, tl = 87.921, track = 1}, {name = "5896 · C3b", cin = 5.606, cout = 7.107, tl = 90.49, track = 1}}}, {file = "RM20261116_5905.mov", path = "<project>", kind = "sony", uses = {{name = "5905 · J1", cin = 1.869, cout = 9.309, tl = 91.992, track = 1}}}, {file = "RM20261116_5752.mov", path = "<project>", kind = "sony", uses = {{name = "5752 · J1", cin = 1.502, cout = 3.203, tl = 94.695, track = 2}}}, {file = "RM20261116_5754.mov", path = "<project>", kind = "sony", uses = {{name = "5754 · J1", cin = 3.403, cout = 5.305, tl = 96.396, track = 2}}}, {file = "RM20261116_6037.mov", path = "<project>", kind = "sony", uses = {{name = "6037 · C4", cin = 0.5, cout = 2.402, tl = 99.433, track = 1}}}, {file = "RM20261116_6050.mov", path = "<project>", kind = "sony", uses = {{name = "6050 · C4", cin = 1.001, cout = 2.002, tl = 101.335, track = 1}}}, {file = "RM20261116_6022.mov", path = "<project>", kind = "sony", uses = {{name = "6022 · C4", cin = 0.5, cout = 1.502, tl = 102.336, track = 1}}}, {file = "RM20261116_6045.mov", path = "<project>", kind = "sony", uses = {{name = "6045 · C4", cin = 0.801, cout = 2.703, tl = 103.337, track = 1}}}, {file = "RM20261116_5771.mov", path = "<project>", kind = "sony", uses = {{name = "5771 · C4", cin = 0.801, cout = 2.002, tl = 105.238, track = 1}}}, {file = "RM20261116_5796.mov", path = "<project>", kind = "sony", uses = {{name = "5796 · C4", cin = 1.001, cout = 3.103, tl = 107.441, track = 1}}}, {file = "RM20261116_5871.mov", path = "<project>", kind = "sony", uses = {{name = "5871 · C6a", cin = 1.001, cout = 3.003, tl = 109.543, track = 1}}}, {file = "RM20261116_5876.mov", path = "<project>", kind = "sony", uses = {{name = "5876 · C6a", cin = 2.502, cout = 4.505, tl = 111.545, track = 1}}}, {file = "RM20261116_5874.mov", path = "<project>", kind = "sony", uses = {{name = "5874 · C6a", cin = 0.801, cout = 1.668, tl = 113.547, track = 1}}}, {file = "RM20261116_5884.mov", path = "<project>", kind = "sony", uses = {{name = "5884 · C6a", cin = 0.5, cout = 1.702, tl = 114.414, track = 1}}}, {file = "RM20261116_5890.mov", path = "<project>", kind = "sony", uses = {{name = "5890 · C6a", cin = 2.002, cout = 3.57, tl = 116.383, track = 1}}}, {file = "RM20261116_5892.mov", path = "<project>", kind = "sony", uses = {{name = "5892 · C6b", cin = 2.002, cout = 4.304, tl = 117.951, track = 1}}}, {file = "RM20261116_5909.mov", path = "<project>", kind = "sony", uses = {{name = "5909 · J2", cin = 38.138, cout = 43.944, tl = 120.253, track = 1}}}, {file = "RM20261116_5911.mov", path = "<project>", kind = "sony", uses = {{name = "5911 · C7", cin = 20.454, cout = 26.526, tl = 126.059, track = 1}}}, {file = "RM20261116_5914.mov", path = "<project>", kind = "sony", uses = {{name = "5914 · K1", cin = 5.572, cout = 7.474, tl = 132.132, track = 1}, {name = "5914 · C8", cin = 7.474, cout = 11.144, tl = 134.034, track = 1}}}, {file = "RM20261116_5916.mov", path = "<project>", kind = "sony", uses = {{name = "5916 · C9a", cin = 1.435, cout = 4.605, tl = 137.704, track = 1}}}, {file = "RM20261116_5918.mov", path = "<project>", kind = "sony", uses = {{name = "5918 · C9b", cin = 1.635, cout = 5.906, tl = 140.874, track = 1}}}, {file = "RM20261116_6066.mov", path = "<project>", kind = "sony", uses = {{name = "6066 · C9b", cin = 0.801, cout = 3.003, tl = 140.874, track = 2}}}, {file = "RM20261116_5923.mov", path = "<project>", kind = "sony", uses = {{name = "5923 · C9b", cin = 3.003, cout = 5.072, tl = 143.076, track = 2}}}, {file = "RM20261116_5917.mov", path = "<project>", kind = "sony", uses = {{name = "5917 · C10", cin = 3.437, cout = 5.439, tl = 145.145, track = 1}}}, {file = "RM20261116_5922.mov", path = "<project>", kind = "sony", uses = {{name = "5922 · J5", cin = 1.168, cout = 7.007, tl = 147.147, track = 1}}}, {file = "RM20261116_5975.mov", path = "<project>", kind = "sony", uses = {{name = "5975 · D1", cin = 2.102, cout = 9.209, tl = 152.986, track = 1}}}, {file = "RM20261116_5913.mov", path = "<project>", kind = "sony", uses = {{name = "5913 · D1", cin = 14.514, cout = 16.25, tl = 155.522, track = 2}}}, {file = "RM20261116_6003.mov", path = "<project>", kind = "sony", uses = {{name = "6003 · D3", cin = 1.602, cout = 9.176, tl = 160.093, track = 1}}}, {file = "IMG_2392.mov", path = "<project>", kind = "phone", uses = {{name = "IMG_2392 · D3", cin = 0.033, cout = 1.201, tl = 161.328, track = 2}}}, {file = "IMG_2374.mov", path = "<project>", kind = "phone", uses = {{name = "IMG_2374 · E1", cin = 2.502, cout = 4.004, tl = 162.496, track = 2}}}, {file = "RM20261116_6044.mov", path = "<project>", kind = "sony", uses = {{name = "6044 · D3", cin = 1.635, cout = 2.703, tl = 163.997, track = 2}}}, {file = "RM20261116_6055.mov", path = "<project>", kind = "sony", uses = {{name = "6055 · D3", cin = 1.001, cout = 2.502, tl = 165.065, track = 2}}}, {file = "RM20261116_6026.mov", path = "<project>", kind = "sony", uses = {{name = "6026 · D4", cin = 3.136, cout = 6.607, tl = 167.667, track = 1}}}, {file = "RM20261116_5993.mov", path = "<project>", kind = "sony", uses = {{name = "5993 · D6", cin = 4.738, cout = 6.974, tl = 171.138, track = 1}}}}
local pm = resolve:GetProjectManager()
local p = pm:GetCurrentProject()
local mp = p:GetMediaPool()
local function say(s) print(s) end
local function set(k, v) local ok = p:SetSetting(k, v); say("SET " .. k .. " = " .. v .. " -> " .. tostring(ok) .. " (now " .. tostring(p:GetSetting(k)) .. ")") end
if p:GetTimelineCount() == 0 then
  set("timelineFrameRate", "59.94")
  set("timelineResolutionWidth", "1080")
  set("timelineResolutionHeight", "1920")
  set("timelineOutputResolutionWidth", "1080")
  set("timelineOutputResolutionHeight", "1920")
end
set("colorScienceMode", "davinciYRGBColorManagedv2")
set("isAutoColorManage", "0")
set("rcmPresetMode", "Custom")
set("separateColorSpaceAndGamma", "1")
set("colorSpaceTimeline", "DaVinci Wide Gamut")
set("colorSpaceTimelineGamma", "DaVinci Intermediate")
set("colorSpaceOutput", "Rec.709")
set("colorSpaceOutputGamma", "Gamma 2.4")
set("timelineWorkingLuminanceMode", "HDR 1000")
set("inputDRT", "None")
set("outputDRT", "DaVinci")
set("useInverseDRT", "1")
set("colorSpaceInput", "Rec.709")
set("colorSpaceInputGamma", "Gamma 2.4")
local root = mp:GetRootFolder()
local function bin(name)
  for _, f in ipairs(root:GetSubFolderList()) do if f:GetName() == name then return f end end
  return mp:AddSubFolder(root, name)
end
local items = {}
local sonyBin, phoneBin = bin("Sony S-Log3 (ProRes transcodes)"), bin("Phone Rec.709 (ProRes transcodes)")
for _, s in ipairs(SHOTS) do
  local b = (s.kind == "phone") and phoneBin or sonyBin
  mp:SetCurrentFolder(b)
  local found = nil
  for _, c in ipairs(b:GetClipList()) do if c:GetClipProperty("File Name") == s.file then found = c end end
  if not found then
    local r = mp:ImportMedia({s.path})
    found = r and r[1]
  end
  items[s.file] = found
  if not found then say("IMPORT FAILED " .. s.path) end
end
local tried = {}
local function tag(c, cs, g)
  local a = c:SetClipProperty("Input Color Space", cs)
  local b = c:SetClipProperty("Input Gamma", g)
  return a, b
end
local nS, nP = 0, 0
for _, s in ipairs(SHOTS) do
  local c = items[s.file]
  if c then
    if s.kind == "sony" then
      local a, b = tag(c, "Sony S-Gamut3.Cine", "Sony S-Log3")
      if not (a and b) then a, b = tag(c, "S-Gamut3.Cine", "S-Log3") end
      if a and b then nS = nS + 1 else say("TAG FAILED " .. s.file .. " " .. tostring(a) .. " " .. tostring(b)) end
    else
      local a, b = tag(c, "Rec.709", "Gamma 2.4")
      if a and b then nP = nP + 1 else say("TAG FAILED " .. s.file) end
    end
  end
end
say("tagged sony " .. nS .. ", phone " .. nP)
local first = items[SHOTS[1].file]
if first then say("first clip: " .. first:GetClipProperty("Input Color Space") .. " / " .. first:GetClipProperty("Input Gamma") .. " | " .. first:GetClipProperty("Resolution") .. " | fps " .. tostring(first:GetClipProperty("FPS")) .. " | " .. first:GetClipProperty("Video Codec") .. " | data " .. first:GetClipProperty("Data Level") .. " | frames " .. first:GetClipProperty("Frames")) end
local function timeline(name, kind)
  for i = 1, p:GetTimelineCount() do
    local t = p:GetTimelineByIndex(i)
    if t:GetName() == name then return t, false end
  end
  mp:SetCurrentFolder(root)
  local t = mp:CreateEmptyTimeline(name)
  return t, true
end
local function build(name, kind)
  local t, fresh = timeline(name, kind)
  if not t then say("TIMELINE FAILED " .. name); return end
  p:SetCurrentTimeline(t)
  if kind == "phone" and fresh then
    say("phone tl custom: " .. tostring(t:SetSetting("useCustomSettings", "1")) .. " fps " .. tostring(t:SetSetting("timelineFrameRate", "29.97")) .. " w " .. tostring(t:SetSetting("timelineResolutionWidth", "2160")) .. " h " .. tostring(t:SetSetting("timelineResolutionHeight", "3840")) .. " ow " .. tostring(t:SetSetting("timelineOutputResolutionWidth", "2160")) .. " oh " .. tostring(t:SetSetting("timelineOutputResolutionHeight", "3840")))
  end
  if fresh then
    local list = {}
    for _, s in ipairs(SHOTS) do if s.kind == kind and items[s.file] then list[#list + 1] = {mediaPoolItem = items[s.file]} end end
    local added = mp:AppendToTimeline(list)
    say(name .. ": appended " .. tostring(added and #added or 0) .. " of " .. #list)
  end
  local tis = t:GetItemListInTrack("video", 1)
  local fps = tonumber(t:GetSetting("timelineFrameRate")) or 59.94
  local k, marked = 1, 0
  for _, s in ipairs(SHOTS) do
    if s.kind == kind then
      local ti = tis[k]; k = k + 1
      if ti then
        for _, u in ipairs(s.uses) do
          local f0 = ti:GetStart() - t:GetStartFrame() + math.floor(u.cin * fps + 0.5)
          local dur = math.max(1, math.floor((u.cout - u.cin) * fps + 0.5))
          if t:AddMarker(f0, "Blue", u.name, "used in cut at " .. string.format("%.2f", u.tl) .. " s, V" .. u.track, dur) then marked = marked + 1 end
        end
      end
    end
  end
  say(name .. ": " .. #tis .. " clips on V1, " .. marked .. " used-range markers, fps " .. tostring(t:GetSetting("timelineFrameRate")) .. ", " .. tostring(t:GetSetting("timelineResolutionWidth")) .. "x" .. tostring(t:GetSetting("timelineResolutionHeight")))
end
build("Hospital grade - Sony", "sony")
build("Hospital grade - phone", "phone")
p:SetCurrentTimeline(p:GetTimelineByIndex(1))
say("saved: " .. tostring(pm:SaveProject()))
