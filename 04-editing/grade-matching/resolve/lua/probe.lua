-- Dump what this Resolve can do: settings keys, render formats and codecs, current library.
local OUT = "<project>"
local out = io.open(OUT, "w")
local function w(...)
  local t = {}
  for i = 1, select("#", ...) do t[#t + 1] = tostring(select(i, ...)) end
  out:write(table.concat(t, " ") .. "\n")
end
local function dump(name, tbl)
  w("== " .. name)
  if type(tbl) ~= "table" then w(tostring(tbl)); return end
  local keys = {}
  for k in pairs(tbl) do keys[#keys + 1] = k end
  table.sort(keys, function(a, b) return tostring(a) < tostring(b) end)
  for _, k in ipairs(keys) do
    local v = tbl[k]
    if type(v) == "table" then
      local parts = {}
      for kk, vv in pairs(v) do parts[#parts + 1] = tostring(kk) .. ":" .. tostring(vv) end
      v = "{" .. table.concat(parts, ", ") .. "}"
    end
    w(tostring(k), "=", tostring(v))
  end
end
local ok, err = pcall(function()
  local pm = resolve:GetProjectManager()
  local proj = pm:GetCurrentProject()
  w("version", resolve:GetVersionString(), "product", resolve:GetProductName(), "project", proj:GetName())
  dump("current database", pm:GetCurrentDatabase())
  dump("project settings", proj:GetSetting())
  dump("render formats", proj:GetRenderFormats())
  dump("mov codecs", proj:GetRenderCodecs("mov"))
  dump("mxf codecs", proj:GetRenderCodecs("mxf"))
  dump("render settings now", proj:GetCurrentRenderFormatAndCodec())
end)
if not ok then w("ERROR", err) end
out:close()
print("probe written: " .. tostring(ok))
