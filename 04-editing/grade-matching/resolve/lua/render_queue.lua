-- Queue the graded renders: every clip on its own, full length, ProRes 422 HQ, video only.
-- Sony timeline -> grade/render/sony, phone timeline -> grade/render/phone. Starts both jobs.
local pm = resolve:GetProjectManager()
local p = pm:GetCurrentProject()
pm:SaveProject()
resolve:OpenPage("deliver")
p:DeleteAllRenderJobs()
local root = "<project>"
local jobs = {}
for i = 1, p:GetTimelineCount() do
  local t = p:GetTimelineByIndex(i)
  local tag = t:GetName():find("phone") and "phone" or "sony"
  p:SetCurrentTimeline(t)
  local a = p:SetCurrentRenderMode(0)
  local b = p:SetCurrentRenderFormatAndCodec("mov", "ProRes422HQ")
  local c = p:SetRenderSettings({SelectAllFrames = true, TargetDir = root .. tag, ExportVideo = true, ExportAudio = false})
  local j = p:AddRenderJob()
  print(tag .. " mode " .. tostring(a) .. " codec " .. tostring(b) .. " settings " .. tostring(c) .. " job " .. tostring(j))
  if j then jobs[#jobs + 1] = j end
end
local fmt = p:GetCurrentRenderFormatAndCodec()
print("format " .. tostring(fmt.format) .. " / " .. tostring(fmt.codec))
for _, j in ipairs(jobs) do
  local s = p:GetRenderJobStatus(j)
  print("queued " .. j .. " " .. tostring(s.JobStatus))
end
local list = p:GetRenderJobList()
for _, r in ipairs(list) do
  print("JOB " .. tostring(r.TimelineName) .. " | " .. tostring(r.TargetDir) .. " | " .. tostring(r.OutputFilename) .. " | " .. tostring(r.RenderMode) .. " | in " .. tostring(r.MarkIn) .. " out " .. tostring(r.MarkOut))
end
print("start " .. tostring(p:StartRendering(jobs[1], jobs[2])))
