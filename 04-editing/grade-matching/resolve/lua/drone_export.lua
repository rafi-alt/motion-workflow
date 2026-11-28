-- Exports three frames per drone shot (20%, 50%, 80% through it) into frames/<SUB>/ as D_<shot>_1, D_<shot>,
-- D_<shot>_3. SUB is replaced by the caller before the run.
local SUB = "__SUB__"
local OUT = "<project>" .. SUB .. "/"
local L = {"A", "B", "C", "D", "E", "F"}
local p = resolve:GetProjectManager():GetCurrentProject()
local tl = p:GetCurrentTimeline()
print("timeline " .. tl:GetName() .. " drt " .. tostring(tl:GetSetting("outputDRT")))
for i, it in ipairs(tl:GetItemListInTrack("video", 1)) do
  local off = it:GetStart() - tl:GetStartFrame()
  local d = it:GetDuration()
  local res = ""
  for _, s in ipairs({{"_1", 0.2}, {"", 0.5}, {"_3", 0.8}}) do
    local f = off + math.floor(d * s[2])
    local r = tl:ExportFrame(f, {outputType = "file", filePath = OUT .. "D_" .. L[i] .. s[1] .. ".png", maxDimension = 960})
    res = res .. f .. "=" .. tostring(r and r.success) .. " "
  end
  print("SHOT|" .. L[i] .. "|" .. res)
end
