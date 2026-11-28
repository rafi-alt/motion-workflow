-- List every project setting, render format and codec, so later scripts use exact keys and names.
local pm = resolve:GetProjectManager()
local p = pm:GetCurrentProject()
local s = p:GetSetting()
local keys = {}
for k in pairs(s) do keys[#keys + 1] = k end
table.sort(keys)
for _, k in ipairs(keys) do print("SET " .. k .. " = " .. tostring(s[k])) end
for k, v in pairs(p:GetRenderFormats()) do print("FORMAT " .. tostring(k) .. " = " .. tostring(v)) end
for _, ext in ipairs({"mov", "mxf", "mp4"}) do
  for k, v in pairs(p:GetRenderCodecs(ext) or {}) do print("CODEC " .. ext .. " | " .. tostring(k) .. " = " .. tostring(v)) end
end
