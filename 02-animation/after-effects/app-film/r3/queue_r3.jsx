// Queues round 3 in Media Encoder, run on the round 3 project by ae_r3.ps1. Every render takes the next free version number, so nothing is ever overwritten.
var S = "<project>";
$.evalFile(new File(S + "moonapp_lib.jsx"));
try {
  var RESTYLE3 = new File(ROOT + "AE/Moonapp_Quran_Film_restyle3.aep"), STAMP_FILE = new File(S + "_restyle3_stamp.txt");
  // Round 3 itself, or a version of it built beside it in AE/ (Moonapp_Quran_Film_restyle3_<name>.aep, by build_r3_to.ps1). Only round 3 itself has a stamp.
  var OPEN = app.project.file, IS_R3 = !!(OPEN && OPEN.fsName == RESTYLE3.fsName);
  var IS_COPY = !!(OPEN && /^Moonapp_Quran_Film_restyle3_[A-Za-z0-9]+\.aep$/.test(OPEN.name) && OPEN.parent.fsName == new Folder(ROOT + "AE").fsName);
  if (!(IS_R3 || IS_COPY)) throw new Error("round 3 isn't the open project, so nothing was done");
  var main = byName("MOONAPP Film restyle3"), dir = new Folder(ROOT + "AE/previews"), v = 1, out;
  if (!dir.exists) dir.create();
  do { out = new File(dir.fsName + "/moonapp_preview_v" + v + ".mp4"); v++; } while (out.exists);
  var rq = app.project.renderQueue, full = typeof FULL_SIZE != "undefined" && FULL_SIZE;
  // The items an earlier run left behind go. Anything the user has queued stays as it is, and isn't sent.
  for (var i = rq.numItems; i >= 1; i--) {
    var was = rq.item(i), name = "";
    try { name = was.outputModule(1).file.name; } catch (e1) {}
    if (/^moonapp_preview_v\d+\.mp4$/.test(name)) { try { was.remove(); } catch (e2) { log("couldn't remove " + name + ": " + e2); } }
    else { try { was.render = false; } catch (e0) {} }
  }
  var item = rq.items.add(main), om = item.outputModule(1);
  om.applyTemplate("H.264 - Match Render Settings - 15 Mbps");
  om.file = out;
  // The film has its sound: the render carries it, or nothing is queued.
  try { om.setSettings({"Output Audio": "On"}); } catch (ea) { log("couldn't switch the audio on: " + ea); }
  var oa = om.getSettings(GetSettingsFormat.STRING);
  log("audio out: " + oa["Output Audio"] + ", " + oa["Audio Sample Rate"] + ", " + oa["Audio Channels"] + ", " + oa["Audio Bit Depth"]);
  if (oa["Output Audio"] == "Off") throw new Error("the render would have no sound, so nothing was queued");
  // Half size is for checking motion. The final is full size.
  if (!full) item.setSetting("Resolution", "Half");
  // No motion blur of any kind in a render: the user's instruction.
  item.setSetting("Motion Blur", "Off for All Layers");
  app.project.save();
  // This save is mine, so the next build shouldn't take it for the user's.
  if (IS_R3) { STAMP_FILE.encoding = "UTF-8"; STAMP_FILE.open("w"); STAMP_FILE.write(String(new File(RESTYLE3.fsName).modified.getTime())); STAMP_FILE.close(); }
  log("project " + OPEN.fsName);
  log("queue had " + rq.numItems + " items. Resolution " + item.getSetting("Resolution") + ", motion blur " + item.getSetting("Motion Blur") + ", can queue in AME: " + rq.canQueueInAME);
  rq.queueInAME(true);
  // A hidden instance quits straight after this script, and Media Encoder has to be up and holding the job by then.
  $.sleep(15000);
  log("queued " + out.fsName + ", " + Math.round(main.duration * main.frameRate) + " frames");
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
