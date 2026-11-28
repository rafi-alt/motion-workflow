-- Labels the template's five nodes the way the tutorial names them, if this build's API allows it.
local p = resolve:GetProjectManager():GetCurrentProject()
local it = p:GetCurrentTimeline():GetCurrentVideoItem()
local g = it:GetNodeGraph()
print("clip " .. it:GetName() .. " version " .. tostring(it:GetCurrentVersion().versionName) .. " nodes " .. tostring(g:GetNumNodes()))
local names = {"EXP", "WB", "CON", "HSV SAT", "VIG"}
for i, n in ipairs(names) do
  local ok, res = pcall(function() return g:SetNodeLabel(i, n) end)
  print(i .. " set " .. tostring(ok) .. " " .. tostring(res) .. " label now " .. tostring(g:GetNodeLabel(i)))
end
