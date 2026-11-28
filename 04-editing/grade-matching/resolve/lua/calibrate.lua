local p = resolve:GetProjectManager():GetCurrentProject()
local t
for i = 1, p:GetTimelineCount() do if p:GetTimelineByIndex(i):GetName():find("Sony") then t = p:GetTimelineByIndex(i) end end
p:SetCurrentTimeline(t)
local it = t:GetItemListInTrack("video", 1)[1]
print("item " .. it:GetName())
local base = it:GetStart() - t:GetStartFrame() + 223
for _, st in ipairs({-1, 0, 1}) do
  local o = string.format("%.5f", st * 0.07329248)
  local ok = it:SetCDL({NodeIndex = "1", Slope = "1 1 1", Offset = o .. " " .. o .. " " .. o, Power = "1 1 1", Saturation = "1"})
  local r = t:ExportFrame(base, {outputType = "file", filePath = "<project>" .. st .. ".png"})
  local c = it:GetCDL(1)
  print("stop " .. st .. " setcdl " .. tostring(ok) .. " export " .. tostring(r and r.success) .. " offset now " .. tostring(c.Offset))
end
it:SetCDL({NodeIndex = "1", Slope = "1 1 1", Offset = "0 0 0", Power = "1 1 1", Saturation = "1"})
