-- Which grading calls exist in this Resolve (free) console: node graph, gallery stills, DRX, versions.
local pm = resolve:GetProjectManager()
local p = pm:GetCurrentProject()
print("cs=" .. tostring(p:GetSetting("colorScienceMode")) .. " tl=" .. tostring(p:GetSetting("colorSpaceTimeline")) .. " out=" .. tostring(p:GetSetting("colorSpaceOutput")) .. " sep=" .. tostring(p:GetSetting("separateColorSpaceAndGamma")) .. " drt=" .. tostring(p:GetSetting("outputDRT")) .. " lum=" .. tostring(p:GetSetting("timelineWorkingLuminanceMode")))
local tl = p:GetCurrentTimeline()
local it = tl:GetCurrentVideoItem()
print("timeline=" .. tl:GetName() .. " item=" .. tostring(it and it:GetName()))
local g = it:GetNodeGraph()
local function has(o, k) local ok, v = pcall(function() return o[k] end); return ok and v ~= nil end
local s = "graph:"
for _, k in ipairs({"GetNumNodes", "SetLUT", "GetLUT", "SetNodeEnabled", "GetNodeLabel", "SetNodeLabel", "GetToolsInNode", "ApplyGradeFromDRX", "ResetAllGrades", "SetNodeCacheMode"}) do s = s .. " " .. k .. "=" .. tostring(has(g, k)) end
print(s)
s = "timeline:"
for _, k in ipairs({"GrabStill", "GrabAllStills", "ApplyGradeFromDRX", "GetNodeGraph", "SetCurrentTimecode", "ExportFrame"}) do s = s .. " " .. k .. "=" .. tostring(has(tl, k)) end
print(s)
s = "item:"
for _, k in ipairs({"CopyGrades", "ExportLUT", "AddVersion", "LoadVersionByName", "GetCurrentVersion", "GetVersionNameList", "SetCDL", "AssignToColorGroup", "GetColorGroup", "SetClipEnabled"}) do s = s .. " " .. k .. "=" .. tostring(has(it, k)) end
print(s)
local gal = p:GetGallery()
s = "gallery=" .. tostring(gal ~= nil)
if gal then for _, k in ipairs({"GetCurrentStillAlbum", "GetGalleryStillAlbums", "GetGalleryPowerGradeAlbums", "CreateGalleryStillAlbum"}) do s = s .. " " .. k .. "=" .. tostring(has(gal, k)) end end
print(s)
local alb = gal and gal:GetCurrentStillAlbum()
s = "album=" .. tostring(alb ~= nil)
if alb then for _, k in ipairs({"GetStills", "ExportStills", "ImportStills", "DeleteStills", "GetLabel"}) do s = s .. " " .. k .. "=" .. tostring(has(alb, k)) end end
print(s)
print("nodes=" .. tostring(g:GetNumNodes()) .. " labels=" .. tostring(g:GetNodeLabel(1)) .. "," .. tostring(g:GetNodeLabel(2)) .. "," .. tostring(g:GetNodeLabel(3)))
local tools = g:GetToolsInNode(1)
local ts = ""
if type(tools) == "table" then for _, v in pairs(tools) do ts = ts .. tostring(v) .. ";" end end
print("tools in node 1: " .. ts)
