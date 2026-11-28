-- Queue the v4 renders (look B, "v4 cinematic" version, the one loaded on every clip), ProRes 422, video only,
-- into grade/render_v4/<tag>:
--   Sony and phone timelines: every clip on its own, full length (mux_graded.py adds audio and timecode back)
--   drone timeline: one file for the whole timeline, drone_graded.mov, 1920x1080 at the timeline's 25 fps
-- ProRes 422 instead of HQ so the masters (about 31 GB) fit on D: without deleting anything.
-- Clears the old (finished v3) jobs from the queue first; that removes no files. Starts all three jobs.
local pm = resolve:GetProjectManager()
local p = pm:GetCurrentProject()
pm:SaveProject()
resolve:OpenPage("deliver")
p:DeleteAllRenderJobs()
local root = "<project>"
local jobs = {}
for i = 1, p:GetTimelineCount() do
  local t = p:GetTimelineByIndex(i)
  local name = t:GetName()
  local tag = "sony"
  if name:find("phone") then tag = "phone" elseif name:find("drone") then tag = "drone" end
  p:SetCurrentTimeline(t)
  local a = p:SetCurrentRenderMode(tag == "drone" and 1 or 0)
  local b = p:SetCurrentRenderFormatAndCodec("mov", "ProRes422")
  local set = {SelectAllFrames = true, TargetDir = root .. tag, ExportVideo = true, ExportAudio = false}
  if tag == "drone" then set.CustomName = "drone_graded"; set.FormatWidth = 1920; set.FormatHeight = 1080 end
  local c = p:SetRenderSettings(set)
  local j = p:AddRenderJob()
  print(tag .. " | " .. name .. " | mode " .. tostring(a) .. " codec " .. tostring(b) .. " settings " .. tostring(c) .. " job " .. tostring(j))
  if j then jobs[#jobs + 1] = j end
end
for _, r in ipairs(p:GetRenderJobList()) do
  print("JOB|" .. tostring(r.TimelineName) .. "|" .. tostring(r.TargetDir) .. "|" .. tostring(r.OutputFilename) .. "|mode " .. tostring(r.RenderMode) .. "|" .. tostring(r.FormatWidth) .. "x" .. tostring(r.FormatHeight) .. "|in " .. tostring(r.MarkIn) .. " out " .. tostring(r.MarkOut))
end
print("start " .. tostring(p:StartRendering(jobs[1], jobs[2], jobs[3])))
