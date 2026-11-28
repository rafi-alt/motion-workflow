-- Drone footage into the grade: bin "drone", input Rec.709 Gamma 2.4 (it arrives graded, display-referred),
-- timeline "Hospital grade - drone" at 1920x1080 with the six shots as separate items (cuts found by scene
-- detection, frame 960 is black and left out), each with version "v3 neutral" and the 5-node template at
-- identity, then one frame per shot exported for measuring.
local DRX = "<project>"
local SRC = "<project>"
local OUT = "<project>"
local SHOTS = {{"A", 0, 124}, {"B", 124, 241}, {"C", 241, 362}, {"D", 362, 435}, {"E", 435, 579}, {"F", 579, 960}}
local pm = resolve:GetProjectManager()
local p = pm:GetCurrentProject()
local mp = p:GetMediaPool()
local root = mp:GetRootFolder()
local bin = nil
for _, f in ipairs(root:GetSubFolderList()) do if f:GetName() == "drone" then bin = f end end
if not bin then bin = mp:AddSubFolder(root, "drone") end
mp:SetCurrentFolder(bin)
local cl = bin:GetClipList()
local mpi = cl and cl[1]
if not mpi then local r = mp:ImportMedia({SRC}); mpi = r and r[1] end
print("clip " .. tostring(mpi and mpi:GetName()) .. " fps " .. tostring(mpi:GetClipProperty("FPS")) .. " frames " .. tostring(mpi:GetClipProperty("Frames")) .. " res " .. tostring(mpi:GetClipProperty("Resolution")))
print("input cs " .. tostring(mpi:SetClipProperty("Input Color Space", "Rec.709 Gamma 2.4")) .. " now " .. tostring(mpi:GetClipProperty("Input Color Space")))
local tl = nil
for i = 1, p:GetTimelineCount() do local t = p:GetTimelineByIndex(i); if t:GetName() == "Hospital grade - drone" then tl = t end end
if not tl then
  tl = mp:CreateEmptyTimeline("Hospital grade - drone")
  p:SetCurrentTimeline(tl)
  print("custom " .. tostring(tl:SetSetting("useCustomSettings", "1")) .. " w " .. tostring(tl:SetSetting("timelineResolutionWidth", "1920")) .. " h " .. tostring(tl:SetSetting("timelineResolutionHeight", "1080")))
  local infos = {}
  for _, s in ipairs(SHOTS) do infos[#infos + 1] = {mediaPoolItem = mpi, startFrame = s[2], endFrame = s[3] - 1} end
  local added = mp:AppendToTimeline(infos)
  print("appended " .. tostring(added and #added))
end
p:SetCurrentTimeline(tl)
print("timeline res " .. tostring(tl:GetSetting("timelineResolutionWidth")) .. "x" .. tostring(tl:GetSetting("timelineResolutionHeight")) .. " fps " .. tostring(tl:GetSetting("timelineFrameRate")) .. " start " .. tl:GetStartFrame())
local items = tl:GetItemListInTrack("video", 1)
for i, it in ipairs(items) do
  local sh = SHOTS[i]
  local cur = it:GetCurrentVersion()
  if cur and cur.versionName ~= "v3 neutral" then it:RenameVersionByName(cur.versionName, "v3 neutral", 0) end
  local g = it:GetNodeGraph()
  if g:GetNumNodes() ~= 5 or g:GetNodeLabel(5) ~= "VIG" then g:ApplyGradeFromDRX(DRX, 0); g = it:GetNodeGraph() end
  for n = 1, 5 do it:SetCDL({NodeIndex = tostring(n), Slope = "1 1 1", Offset = "0 0 0", Power = "1 1 1", Saturation = "1"}) end
  local off = it:GetStart() - tl:GetStartFrame()
  local mid = off + math.floor(it:GetDuration() / 2)
  local r = tl:ExportFrame(mid, {outputType = "file", filePath = OUT .. "D_" .. sh[1] .. ".png", maxDimension = 960})
  print("SHOT|" .. sh[1] .. "|start " .. off .. "|dur " .. it:GetDuration() .. "|src " .. tostring(it:GetSourceStartFrame()) .. "-" .. tostring(it:GetSourceEndFrame()) .. "|nodes " .. g:GetNumNodes() .. "|version " .. tostring(it:GetCurrentVersion().versionName) .. "|frame " .. tostring(r and r.success))
end
pm:SaveProject()
