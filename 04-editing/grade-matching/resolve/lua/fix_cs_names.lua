local p = resolve:GetProjectManager():GetCurrentProject()
local mp = p:GetMediaPool()
local function set(k, v) local ok = p:SetSetting(k, v); print("SET " .. k .. " = " .. v .. " -> " .. tostring(ok) .. " (now " .. tostring(p:GetSetting(k)) .. ")"); return ok end
set("separateColorSpaceAndGamma", "0")
for _, v in ipairs({"DaVinci WG/Intermediate", "DaVinci Wide Gamut/Intermediate", "DaVinci WG"}) do if set("colorSpaceTimeline", v) then break end end
for _, v in ipairs({"Rec.709 Gamma 2.4"}) do set("colorSpaceOutput", v) end
set("colorSpaceInput", "Rec.709 Gamma 2.4")
print("timeline gamma now " .. tostring(p:GetSetting("colorSpaceTimelineGamma")) .. ", output gamma " .. tostring(p:GetSetting("colorSpaceOutputGamma")))
local root = mp:GetRootFolder()
local sony, phone
for _, f in ipairs(root:GetSubFolderList()) do
  if f:GetName():find("Sony") then sony = f end
  if f:GetName():find("Phone") then phone = f end
end
local c = sony:GetClipList()[1]
print("before: " .. c:GetClipProperty("File Name") .. " ics=" .. tostring(c:GetClipProperty("Input Color Space")) .. " ig=" .. tostring(c:GetClipProperty("Input Gamma")))
for _, v in ipairs({"S-Gamut3.Cine/S-Log3", "Sony S-Gamut3.Cine/S-Log3", "S-Gamut3.Cine S-Log3"}) do
  local ok = c:SetClipProperty("Input Color Space", v)
  print("try ics " .. v .. " -> " .. tostring(ok) .. " now " .. tostring(c:GetClipProperty("Input Color Space")))
  if ok then break end
end
local pc = phone:GetClipList()[1]
print("phone before: " .. pc:GetClipProperty("File Name") .. " ics=" .. tostring(pc:GetClipProperty("Input Color Space")))
