-- Saves the hand-built 5-node tree (EXP, WB, CON, HSV SAT, VIG) as a gallery still and a DRX, so every clip
-- can get the same structure; the per-clip numbers go in afterwards with SetCDL.
local p = resolve:GetProjectManager():GetCurrentProject()
local t = p:GetCurrentTimeline()
local it = t:GetCurrentVideoItem()
local g = it:GetNodeGraph()
local labels = ""
for i = 1, g:GetNumNodes() do labels = labels .. i .. "=" .. tostring(g:GetNodeLabel(i)) .. " " end
print("clip " .. it:GetName() .. " version " .. tostring(it:GetCurrentVersion().versionName) .. " | " .. labels)
local still = t:GrabStill()
print("still " .. tostring(still))
local album = p:GetGallery():GetCurrentStillAlbum()
print("label " .. tostring(album:SetLabel(still, "v3 neutral template")))
print("export " .. tostring(album:ExportStills({still}, "<project>", "v3_template", "drx")))
resolve:GetProjectManager():SaveProject()
