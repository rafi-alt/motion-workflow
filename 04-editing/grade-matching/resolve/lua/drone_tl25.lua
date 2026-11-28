-- Rebuilds the drone timeline at the footage's own 25 fps so every shot starts and ends on its exact frame
-- (on the 59.94 project rate Resolve rounded the cut points by a frame). Same 1920x1080, same six shots,
-- end frames exclusive.
local DRX = "<project>"
local OUT = "<project>"
local SHOTS = {{"A", 0, 124}, {"B", 124, 241}, {"C", 241, 362}, {"D", 362, 435}, {"E", 435, 579}, {"F", 579, 960}}
local pm = resolve:GetProjectManager()
local p = pm:GetCurrentProject()
local mp = p:GetMediaPool()
local mpi = nil
for _, f in ipairs(mp:GetRootFolder():GetSubFolderList()) do if f:GetName() == "drone" then mpi = f:GetClipList()[1] end end
for i = p:GetTimelineCount(), 1, -1 do
  local t = p:GetTimelineByIndex(i)
  if t:GetName():find("drone") then print("delete old " .. t:GetName() .. " " .. tostring(mp:DeleteTimelines({t}))) end
end
local tl = mp:CreateEmptyTimeline("Hospital grade - drone")
p:SetCurrentTimeline(tl)
print("custom " .. tostring(tl:SetSetting("useCustomSettings", "1")))
print("fps " .. tostring(tl:SetSetting("timelineFrameRate", "25")) .. " now " .. tostring(tl:GetSetting("timelineFrameRate")))
print("res " .. tostring(tl:SetSetting("timelineResolutionWidth", "1920")) .. " " .. tostring(tl:SetSetting("timelineResolutionHeight", "1080")))
local infos = {}
for _, s in ipairs(SHOTS) do infos[#infos + 1] = {mediaPoolItem = mpi, startFrame = s[2], endFrame = s[3]} end
print("appended " .. tostring(#(mp:AppendToTimeline(infos) or {})))
print("timeline res " .. tostring(tl:GetSetting("timelineResolutionWidth")) .. "x" .. tostring(tl:GetSetting("timelineResolutionHeight")) .. " fps " .. tostring(tl:GetSetting("timelineFrameRate")) .. " start " .. tl:GetStartFrame())
for i, it in ipairs(tl:GetItemListInTrack("video", 1)) do
  local sh = SHOTS[i]
  local cur = it:GetCurrentVersion()
  if cur and cur.versionName ~= "v3 neutral" then it:RenameVersionByName(cur.versionName, "v3 neutral", 0) end
  local g = it:GetNodeGraph()
  if g:GetNumNodes() ~= 5 or g:GetNodeLabel(5) ~= "VIG" then g:ApplyGradeFromDRX(DRX, 0); g = it:GetNodeGraph() end
  for n = 1, 5 do it:SetCDL({NodeIndex = tostring(n), Slope = "1 1 1", Offset = "0 0 0", Power = "1 1 1", Saturation = "1"}) end
  local off = it:GetStart() - tl:GetStartFrame()
  local r = tl:ExportFrame(off + math.floor(it:GetDuration() / 2), {outputType = "file", filePath = OUT .. "D_" .. sh[1] .. ".png", maxDimension = 960})
  print("SHOT|" .. sh[1] .. "|start " .. off .. "|dur " .. it:GetDuration() .. "|src " .. tostring(it:GetSourceStartFrame()) .. "-" .. tostring(it:GetSourceEndFrame()) .. "|nodes " .. g:GetNumNodes() .. "|" .. tostring(it:GetCurrentVersion().versionName) .. "|frame " .. tostring(r and r.success))
end
pm:SaveProject()
