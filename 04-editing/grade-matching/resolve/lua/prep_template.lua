-- Grade v3 prep: Rec.709 Gamma 2.2 output (the tutorial's pick for online delivery on Windows), then the
-- template clip (first Sony clip): keep its grade as version "v2 warm", start version "v3 neutral", reset it
-- to one node, and park the playhead on it in the Color page.
local pm = resolve:GetProjectManager()
local p = pm:GetCurrentProject()
local before = p:GetSetting("colorSpaceOutput")
local got = nil
for _, n in ipairs({"Rec.709 Gamma 2.2", "Rec.709 (Gamma 2.2)", "Gamma 2.2"}) do
  if p:SetSetting("colorSpaceOutput", n) and p:GetSetting("colorSpaceOutput") == n then got = n; break end
end
if not got then p:SetSetting("colorSpaceOutput", before) end
print("output: " .. tostring(p:GetSetting("colorSpaceOutput")) .. " | 2.2 accepted as: " .. tostring(got))
local tl = nil
for i = 1, p:GetTimelineCount() do local t = p:GetTimelineByIndex(i); if not t:GetName():find("phone") then tl = t end end
p:SetCurrentTimeline(tl)
resolve:OpenPage("color")
local it = tl:GetItemListInTrack("video", 1)[1]
print("template clip: " .. it:GetName() .. " start " .. tostring(it:GetStart()))
local cur = it:GetCurrentVersion()
print("current version: " .. tostring(cur and cur.versionName))
if cur and cur.versionName ~= "v2 warm" and cur.versionName ~= "v3 neutral" then print("rename: " .. tostring(it:RenameVersionByName(cur.versionName, "v2 warm", 0))) end
print("add: " .. tostring(it:AddVersion("v3 neutral", 0)))
print("load: " .. tostring(it:LoadVersionByName("v3 neutral", 0)))
local g = it:GetNodeGraph()
print("reset: " .. tostring(g:ResetAllGrades()) .. " nodes " .. tostring(g:GetNumNodes()))
print("tc: " .. tostring(tl:SetCurrentTimecode(tl:GetStartTimecode())) .. " now " .. tostring(tl:GetCurrentTimecode()))
local v = it:GetVersionNameList(0)
local s = ""
if type(v) == "table" then for _, x in pairs(v) do s = s .. tostring(x) .. ";" end end
print("versions: " .. s)
pm:SaveProject()
