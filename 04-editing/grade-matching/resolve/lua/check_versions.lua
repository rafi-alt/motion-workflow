-- Lists every timeline with its item count, frame rate, and how many items are on version "v3 neutral";
-- names any item that is not, and any render jobs already queued.
local p = resolve:GetProjectManager():GetCurrentProject()
for i = 1, p:GetTimelineCount() do
  local t = p:GetTimelineByIndex(i)
  local items = t:GetItemListInTrack("video", 1) or {}
  local n3, other = 0, {}
  for _, it in ipairs(items) do
    local v = it:GetCurrentVersion()
    if v and v.versionName == "v3 neutral" then n3 = n3 + 1 else other[#other + 1] = it:GetName() .. "=" .. tostring(v and v.versionName) end
  end
  print("TL|" .. i .. "|" .. t:GetName() .. "|items " .. #items .. "|v3 " .. n3 .. "|fps " .. tostring(t:GetSetting("timelineFrameRate")) .. "|" .. tostring(t:GetSetting("timelineResolutionWidth")) .. "x" .. tostring(t:GetSetting("timelineResolutionHeight")) .. "|drt " .. tostring(t:GetSetting("outputDRT")) .. "|space " .. tostring(t:GetSetting("colorSpaceTimeline")) .. "|not v3: " .. table.concat(other, ", "))
end
for _, r in ipairs(p:GetRenderJobList() or {}) do print("JOB|" .. tostring(r.JobId) .. "|" .. tostring(r.TimelineName) .. "|" .. tostring(r.TargetDir)) end
print("current " .. p:GetCurrentTimeline():GetName())
