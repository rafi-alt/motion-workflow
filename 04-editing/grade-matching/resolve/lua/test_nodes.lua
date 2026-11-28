-- Proves the hand-built template on the current clip before it is saved: frames with every node neutral,
-- then with an exaggerated vignette (node 5) and exaggerated saturation moves (node 4, HSV, channel 2 only).
local OUT = "__OUT__"
local p = resolve:GetProjectManager():GetCurrentProject()
local t = p:GetCurrentTimeline()
local it = t:GetCurrentVideoItem()
local mk = t:GetMarkers()
local keys = {}
for f in pairs(mk) do keys[#keys + 1] = f end
table.sort(keys)
local mid = keys[1] + math.floor(mk[keys[1]].duration / 2)
print("clip " .. it:GetName() .. " version " .. tostring(it:GetCurrentVersion().versionName) .. " frame " .. mid)
local function cdl(n, slope, offset, power)
  return it:SetCDL({NodeIndex = tostring(n), Slope = slope, Offset = offset, Power = power, Saturation = "1"})
end
local function ex(name)
  local r = t:ExportFrame(mid, {outputType = "file", filePath = OUT .. name .. ".png", maxDimension = 960})
  print(name .. " " .. tostring(r and r.success) .. " " .. tostring(r and r.error))
end
for n = 1, 5 do cdl(n, "1 1 1", "0 0 0", "1 1 1") end
ex("id")
cdl(5, "1 1 1", "-0.15 -0.15 -0.15", "1 1 1"); ex("vig")
cdl(5, "1 1 1", "0 0 0", "1 1 1")
cdl(4, "1 1 1", "0 0 0", "1 0.6 1"); ex("hsv_gamma")
cdl(4, "1 1.3 1", "0 0 0", "1 1 1"); ex("hsv_gain")
cdl(4, "1 1 1", "0 0 0", "1 1 1")
print("nodes back to neutral")
