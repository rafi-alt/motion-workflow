local OUTDIR = "__OUTDIR__"
local p = resolve:GetProjectManager():GetCurrentProject()
local n, fails = 0, 0
for i = 1, p:GetTimelineCount() do
  local t = p:GetTimelineByIndex(i)
  p:SetCurrentTimeline(t)
  local tag = t:GetName():find("phone") and "P" or "S"
  local mk = t:GetMarkers()
  local keys = {}
  for f in pairs(mk) do keys[#keys + 1] = f end
  table.sort(keys)
  for _, f in ipairs(keys) do
    local m = mk[f]
    local mid = f + math.floor(m.duration / 2)
    local path = "<project>" .. OUTDIR .. "/" .. tag .. "_" .. f .. ".png"
    local r = t:ExportFrame(mid, {outputType = "file", filePath = path, maxDimension = 960})
    if r and r.success then n = n + 1 else fails = fails + 1; print("FAIL " .. m.name .. " " .. tostring(r and r.error)) end
    print("MAP|" .. tag .. "_" .. f .. "|" .. m.name .. "|" .. m.note)
  end
end
print("exported " .. n .. " failed " .. fails)
