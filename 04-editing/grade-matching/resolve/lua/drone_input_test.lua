-- Tries several input colour spaces on the drone clip and exports the same three frames for each, so the one
-- that passes the finished Rec.709 picture through the project's DaVinci tone mapping closest to unchanged can
-- be picked by measurement. Leaves the clip on Rec.709 Gamma 2.4 (as it was) at the end.
local OUT = "<scratch>"
local CANDS = {"Rec.709 Gamma 2.4", "Rec.709 Gamma 2.2", "Rec.709 (Scene)", "sRGB", "Rec.709-A"}
local FR = {{"A", 62}, {"C", 301}, {"F", 769}}
local p = resolve:GetProjectManager():GetCurrentProject()
local mp = p:GetMediaPool()
local clip = nil
for _, f in ipairs(mp:GetRootFolder():GetSubFolderList()) do if f:GetName() == "drone" then clip = f:GetClipList()[1] end end
local tl = p:GetCurrentTimeline()
print("timeline " .. tl:GetName())
for i, cs in ipairs(CANDS) do
  local ok = clip:SetClipProperty("Input Color Space", cs)
  local now = clip:GetClipProperty("Input Color Space")
  local res = ""
  if now == cs then
    for _, fr in ipairs(FR) do
      local r = tl:ExportFrame(fr[2], {outputType = "file", filePath = OUT .. "cs" .. i .. "_" .. fr[1] .. ".png", maxDimension = 960})
      res = res .. fr[1] .. "=" .. tostring(r and r.success) .. " "
    end
  end
  print("CS|" .. i .. "|" .. cs .. "|set " .. tostring(ok) .. "|now " .. tostring(now) .. "|" .. res)
end
print("restore " .. tostring(clip:SetClipProperty("Input Color Space", "Rec.709 Gamma 2.4")) .. " " .. tostring(clip:GetClipProperty("Input Color Space")))
