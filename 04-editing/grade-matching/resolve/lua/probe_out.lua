-- Which output colour space names this project accepts (restores the current one), and clip versions.
local p = resolve:GetProjectManager():GetCurrentProject()
local before = p:GetSetting("colorSpaceOutput")
for _, n in ipairs({"Rec.709 Gamma 2.2", "Rec.709-A", "sRGB", "Rec.709 (Scene)"}) do
  local ok = p:SetSetting("colorSpaceOutput", n)
  print(n .. " -> " .. tostring(ok) .. " now " .. tostring(p:GetSetting("colorSpaceOutput")))
end
p:SetSetting("colorSpaceOutput", before)
print("restored " .. tostring(p:GetSetting("colorSpaceOutput")))
local it = p:GetCurrentTimeline():GetCurrentVideoItem()
local cur = it:GetCurrentVersion()
local names = it:GetVersionNameList(0)
local s = ""
if type(names) == "table" then for _, v in pairs(names) do s = s .. tostring(v) .. ";" end end
print("versions local: " .. s .. " current: " .. tostring(cur and cur.versionName) .. " type " .. tostring(cur and cur.versionType))
