-- Sets the drone timeline's own working colour space to Rec.709 Gamma 2.2 (the footage arrives as a finished
-- Rec.709 picture, so slope/offset should act like display gain/lift, not log exposure). Guards the project
-- settings and puts them back if they move. Exports the three test frames at identity.
local OUT = "<scratch>"
local KEYS = {"outputDRT", "inputDRT", "useInverseDRT", "colorSpaceOutput", "colorSpaceTimeline"}
local p = resolve:GetProjectManager():GetCurrentProject()
local tl = p:GetCurrentTimeline()
print("timeline " .. tl:GetName())
local before = {}
for _, k in ipairs(KEYS) do before[k] = p:GetSetting(k) end
print("tl set space: " .. tostring(tl:SetSetting("colorSpaceTimeline", "Rec.709 Gamma 2.2")) .. " -> tl " .. tostring(tl:GetSetting("colorSpaceTimeline")) .. " | drt " .. tostring(tl:GetSetting("outputDRT")) .. " | out " .. tostring(tl:GetSetting("colorSpaceOutput")))
local moved = false
for _, k in ipairs(KEYS) do
  local now = p:GetSetting(k)
  if now ~= before[k] then moved = true; print("PRJ MOVED|" .. k .. "|" .. tostring(before[k]) .. " -> " .. tostring(now)) end
end
if moved then
  for _, k in ipairs(KEYS) do p:SetSetting(k, before[k]) end
  for _, k in ipairs(KEYS) do print("PRJ restored|" .. k .. "|" .. tostring(p:GetSetting(k))) end
else
  print("project unchanged")
  for _, fr in ipairs({{"A", 62}, {"C", 301}, {"F", 769}}) do
    local r = tl:ExportFrame(fr[2], {outputType = "file", filePath = OUT .. "ws_" .. fr[1] .. ".png", maxDimension = 960})
    print("frame " .. fr[1] .. " " .. tostring(r and r.success))
  end
end
