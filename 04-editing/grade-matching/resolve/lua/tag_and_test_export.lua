local p = resolve:GetProjectManager():GetCurrentProject()
local mp = p:GetMediaPool()
local root = mp:GetRootFolder()
local n = {sony = 0, phone = 0, fail = 0}
for _, f in ipairs(root:GetSubFolderList()) do
  local isSony = f:GetName():find("Sony") ~= nil
  for _, c in ipairs(f:GetClipList()) do
    local ok = c:SetClipProperty("Input Color Space", isSony and "S-Gamut3.Cine/S-Log3" or "Rec.709 Gamma 2.4")
    if ok then if isSony then n.sony = n.sony + 1 else n.phone = n.phone + 1 end else n.fail = n.fail + 1; print("TAG FAIL " .. c:GetClipProperty("File Name")) end
  end
end
print("tagged sony " .. n.sony .. " phone " .. n.phone .. " failed " .. n.fail)
local t = p:GetTimelineByIndex(1)
p:SetCurrentTimeline(t)
print("timeline " .. t:GetName() .. " start " .. t:GetStartFrame())
local ti = t:GetItemListInTrack("video", 1)[1]
local off = ti:GetStart() - t:GetStartFrame() + 180
local r = t:ExportFrame(off, {outputType = "file", filePath = "<project>"})
print("export ok=" .. tostring(r and r.success) .. " err=" .. tostring(r and r.error) .. " size=" .. tostring(r and r.width) .. "x" .. tostring(r and r.height))
local g = ti:GetNodeGraph()
print("nodes on clip 1: " .. tostring(g and g:GetNumNodes()))
local tg = t:GetNodeGraph()
print("nodes on timeline graph: " .. tostring(tg and tg:GetNumNodes()))
local cdl = ti:GetCDL(1)
if cdl then print("cdl node1 slope=" .. tostring(cdl.Slope) .. " offset=" .. tostring(cdl.Offset) .. " power=" .. tostring(cdl.Power) .. " sat=" .. tostring(cdl.Saturation)) end
print("saved " .. tostring(resolve:GetProjectManager():SaveProject()))
