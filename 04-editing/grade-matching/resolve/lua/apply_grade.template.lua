local CLIPS = __CLIPS__
local OUTDIR = "__OUTDIR__"
local p = resolve:GetProjectManager():GetCurrentProject()
local set, miss = 0, 0
for i = 1, p:GetTimelineCount() do
  local t = p:GetTimelineByIndex(i)
  for _, it in ipairs(t:GetItemListInTrack("video", 1)) do
    local name = it:GetName()
    local c = CLIPS[name]
    if c then
      local a = it:SetCDL({NodeIndex = "1", Slope = "1 1 1", Offset = c.o, Power = "1 1 1", Saturation = c.s})
      local b = it:SetCDL({NodeIndex = "2", Slope = "__LOOK_SLOPE__", Offset = "__LOOK_OFFSET__", Power = "1 1 1", Saturation = "__LOOK_SAT__"})
      if a and b then set = set + 1 else print("CDL FAIL " .. name) end
    elseif not name:find("IMG_") then
      miss = miss + 1; print("NO PLAN " .. name)
    end
  end
end
print("graded " .. set .. " clips, missing " .. miss)
resolve:GetProjectManager():SaveProject()
local n = 0
for i = 1, p:GetTimelineCount() do
  local t = p:GetTimelineByIndex(i)
  p:SetCurrentTimeline(t)
  local tag = t:GetName():find("phone") and "P" or "S"
  local mk = t:GetMarkers()
  for f, m in pairs(mk) do
    local r = t:ExportFrame(f + math.floor(m.duration / 2), {outputType = "file", filePath = "<project>" .. OUTDIR .. "/" .. tag .. "_" .. f .. ".png", maxDimension = 960})
    if r and r.success then n = n + 1 end
  end
end
print("exported " .. n)
