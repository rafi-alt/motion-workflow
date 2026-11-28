local p = resolve:GetProjectManager():GetCurrentProject()
local t = p:GetCurrentTimeline()
local src = t:GetCurrentVideoItem()
local g = src:GetNodeGraph()
print("source " .. src:GetName() .. " nodes " .. g:GetNumNodes())
print("labels " .. tostring(g:SetNodeLabel(1, "Balance")) .. " " .. tostring(g:SetNodeLabel(2, "Look")) .. " " .. tostring(g:SetNodeLabel(3, "Spare")))
local targets = {}
for _, it in ipairs(t:GetItemListInTrack("video", 1)) do if it:GetUniqueId() ~= src:GetUniqueId() then targets[#targets + 1] = it end end
print("copy to " .. #targets .. ": " .. tostring(src:CopyGrades(targets)))
local bad = 0
for _, it in ipairs(t:GetItemListInTrack("video", 1)) do
  local gg = it:GetNodeGraph()
  if gg:GetNumNodes() ~= 3 then bad = bad + 1; print("NODES " .. it:GetName() .. " = " .. gg:GetNumNodes()) end
end
print("items without 3 nodes: " .. bad)
local ph
for i = 1, p:GetTimelineCount() do if p:GetTimelineByIndex(i):GetName():find("phone") then ph = p:GetTimelineByIndex(i) end end
local pt = ph:GetItemListInTrack("video", 1)
print("cross-timeline copy to phone items: " .. tostring(src:CopyGrades(pt)))
for _, it in ipairs(pt) do print("phone " .. it:GetName() .. " nodes " .. it:GetNodeGraph():GetNumNodes()) end
print("saved " .. tostring(resolve:GetProjectManager():SaveProject()))
