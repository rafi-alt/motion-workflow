// Queues the round 3 film at full quality in Media Encoder, run on the round 3 project by ae_r3.ps1:
// full size on Best Settings, one H.264 at the highest bit rate AE offers (40 Mbps) for the iPad, and a QuickTime master from "High Quality".
// Both carry the sound. Every render takes the next free version number in AE/finals, so nothing is ever overwritten.
var S = "<project>";
$.evalFile(new File(S + "moonapp_lib.jsx"));
try {
  var RESTYLE3 = new File(ROOT + "AE/Moonapp_Quran_Film_restyle3.aep"), STAMP_FILE = new File(S + "_restyle3_stamp.txt");
  if (!(app.project.file && app.project.file.fsName == RESTYLE3.fsName)) throw new Error("round 3 isn't the open project, so nothing was done");
  var main = byName("MOONAPP Film restyle3"), dir = new Folder(ROOT + "AE/finals"), v = 1, mp4, mov;
  if (!dir.exists) dir.create();
  do { mp4 = new File(dir.fsName + "/moonapp_final_v" + v + ".mp4"); mov = new File(dir.fsName + "/moonapp_final_v" + v + ".mov"); v++; } while (mp4.exists || mov.exists);
  var rq = app.project.renderQueue;
  // The items an earlier run left behind go. Anything the user has queued stays as it is, and isn't sent.
  for (var i = rq.numItems; i >= 1; i--) {
    var was = rq.item(i), name = "";
    try { name = was.outputModule(1).file.name; } catch (e1) {}
    if (/^moonapp_(preview|final)_v\d+\.(mp4|mov)$/.test(name)) { try { was.remove(); } catch (e2) { log("couldn't remove " + name + ": " + e2); } }
    else { try { was.render = false; } catch (e0) {} }
  }
  var item = rq.items.add(main);
  item.applyTemplate("Best Settings");
  item.setSetting("Resolution", "Full");
  item.setSetting("Quality", "Best");
  // No motion blur of any kind in a render: the user's instruction.
  item.setSetting("Motion Blur", "Off for All Layers");
  var outs = [[item.outputModule(1), "H.264 - Match Render Settings - 40 Mbps", mp4], [item.outputModules.add(), "High Quality", mov]];
  for (i = 0; i < outs.length; i++) {
    var om = outs[i][0];
    om.applyTemplate(outs[i][1]);
    om.file = outs[i][2];
    // The film has its sound: every output carries it, or nothing is queued.
    try { om.setSettings({"Output Audio": "On"}); } catch (ea) { log("couldn't switch the audio on: " + ea); }
    var st = om.getSettings(GetSettingsFormat.STRING);
    log(outs[i][1] + ": " + st["Format"] + ", " + (st["Video Codec"] || "") + ", audio " + st["Output Audio"] + " " + st["Audio Sample Rate"] + " " + st["Audio Channels"] + " -> " + om.file.fsName);
    if (st["Output Audio"] == "Off") throw new Error("an output would have no sound, so nothing was queued");
  }
  app.project.save();
  // This save is mine, so the next build shouldn't take it for the user's.
  STAMP_FILE.encoding = "UTF-8"; STAMP_FILE.open("w"); STAMP_FILE.write(String(new File(RESTYLE3.fsName).modified.getTime())); STAMP_FILE.close();
  log("render: resolution " + item.getSetting("Resolution") + ", quality " + item.getSetting("Quality") + ", motion blur " + item.getSetting("Motion Blur") + ", can queue in AME: " + rq.canQueueInAME);
  rq.queueInAME(true);
  // A hidden instance quits straight after this script, and Media Encoder has to be up and holding the job by then.
  $.sleep(15000);
  log("queued " + Math.round(main.duration * main.frameRate) + " frames at " + main.width + " x " + main.height);
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
