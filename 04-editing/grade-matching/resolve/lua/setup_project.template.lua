-- Resolve project setup for the Hospital grade. Run in Workspace > Console through tools/gui/rlua.ps1.
-- 1 project settings: 1080x1920, 59.94, DaVinci colour management (DWG / Intermediate working space, Rec.709 Gamma 2.4 out, DaVinci tone mapping)
-- 2 import the ProRes transcodes, tag Sony clips S-Gamut3.Cine / S-Log3 and phone clips Rec.709
-- 3 build two timelines in cut order (full-length clips, so renders line up with Premiere), with a marker on each used range
local SHOTS = __SHOTS__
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
