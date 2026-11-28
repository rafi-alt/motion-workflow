-- Tries to switch the DaVinci output tone mapping off on the drone timeline only. Guards the project:
-- if the project-wide colour settings move, they are put back at once and the run says so.
local OUT = "<scratch>"
local KEYS = {"outputDRT", "inputDRT", "useInverseDRT", "colorSpaceOutput", "colorSpaceTimeline"}
local p = resolve:GetProjectManager():GetCurrentProject()
local tl = p:GetCurrentTimeline()
print("timeline " .. tl:GetName())
local before = {}
for _, k in ipairs(KEYS) do before[k] = p:GetSetting(k); print("PRJ before|" .. k .. "|" .. tostring(before[k]) .. "|tl " .. tostring(tl:GetSetting(k))) end
local clip = nil
for _, f in ipairs(p:GetMediaPool():GetRootFolder():GetSubFolderList()) do if f:GetName() == "drone" then clip = f:GetClipList()[1] end end
print("input " .. tostring(clip:SetClipProperty("Input Color Space", "Rec.709 Gamma 2.2")) .. " " .. tostring(clip:GetClipProperty("Input Color Space")))
print("tl set outputDRT None: " .. tostring(tl:SetSetting("outputDRT", "None")) .. " -> tl " .. tostring(tl:GetSetting("outputDRT")))
local moved = false
for _, k in ipairs(KEYS) do
  local now = p:GetSetting(k)
  if now ~= before[k] then moved = true; print("PRJ MOVED|" .. k .. "|" .. tostring(before[k]) .. " -> " .. tostring(now)) end
end
if moved then
  for _, k in ipairs(KEYS) do p:SetSetting(k, before[k]) end
  for _, k in ipairs(KEYS) do print("PRJ restored|" .. k .. "|" .. tostring(p:GetSetting(k))) end
else
  for _, fr in ipairs({{"A", 62}, {"C", 301}, {"F", 769}}) do
    local r = tl:ExportFrame(fr[2], {outputType = "file", filePath = OUT .. "tl_" .. fr[1] .. ".png", maxDimension = 960})
    print("frame " .. fr[1] .. " " .. tostring(r and r.success))
  end
end
