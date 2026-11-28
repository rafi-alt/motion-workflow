-- Prints the project's colour-management settings and the drone clip's input colour space.
local p = resolve:GetProjectManager():GetCurrentProject()
local all = p:GetSetting()
local keys = {}
for k, v in pairs(all) do
  local lk = k:lower()
  if lk:find("color") or lk:find("colour") or lk:find("drt") or lk:find("tone") or lk:find("gamut") or lk:find("gamma") or lk:find("rcm") or lk:find("hdr") or lk:find("lut") then keys[#keys + 1] = k end
end
table.sort(keys)
for _, k in ipairs(keys) do print("SET|" .. k .. "|" .. tostring(all[k])) end
local mp = p:GetMediaPool()
for _, f in ipairs(mp:GetRootFolder():GetSubFolderList()) do
  if f:GetName() == "drone" then
    local c = f:GetClipList()[1]
    print("DRONE|" .. tostring(c:GetClipProperty("Input Color Space")) .. "|gamma " .. tostring(c:GetClipProperty("Gamma")) .. "|data level " .. tostring(c:GetClipProperty("Data Level")))
  end
end
