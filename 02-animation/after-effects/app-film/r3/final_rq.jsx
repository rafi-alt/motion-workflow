// Sets up the full-quality render in a copy of the round 3 project for aerender, run by ae_r3.ps1:
// one render item, full size on Best Settings, motion blur off, two outputs with sound: a QuickTime master ("High Quality")
// and an H.264 at the highest bit rate AE offers (40 Mbps) for the iPad. Media Encoder replaced both with its own 10 Mbps H.264,
// so this render goes through AE's own renderer. The round 3 project itself isn't saved.
var S = "<project>";
$.evalFile(new File(S + "moonapp_lib.jsx"));
try {
  var RESTYLE3 = new File(ROOT + "AE/Moonapp_Quran_Film_restyle3.aep");
  if (!(app.project.file && app.project.file.fsName == RESTYLE3.fsName)) throw new Error("round 3 isn't the open project, so nothing was done");
  var main = byName("MOONAPP Film restyle3"), dir = new Folder(ROOT + "AE/finals"), v = 1, mp4, mov;
  if (!dir.exists) dir.create();
  do { mp4 = new File(dir.fsName + "/moonapp_final_v" + v + "_ipad.mp4"); mov = new File(dir.fsName + "/moonapp_final_v" + v + "_master.mov"); v++; } while (mp4.exists || mov.exists);
  var rq = app.project.renderQueue;
  for (var i = rq.numItems; i >= 1; i--) rq.item(i).remove();
  var item = rq.items.add(main);
  item.applyTemplate("Best Settings");
  item.setSetting("Resolution", "Full");
  item.setSetting("Quality", "Best");
  // No motion blur of any kind in a render: the user's instruction.
  item.setSetting("Motion Blur", "Off for All Layers");
  var outs = [[item.outputModule(1), "High Quality", mov], [item.outputModules.add(), "H.264 - Match Render Settings - 40 Mbps", mp4]];
  for (i = 0; i < outs.length; i++) {
    var om = outs[i][0];
    om.applyTemplate(outs[i][1]);
    om.file = outs[i][2];
    try { om.setSettings({"Output Audio": "On"}); } catch (ea) { log("couldn't switch the audio on: " + ea); }
    var st = om.getSettings(GetSettingsFormat.STRING);
    log(outs[i][1] + ": " + st["Format"] + ", audio " + st["Output Audio"] + " " + st["Audio Sample Rate"] + " " + st["Audio Channels"] + " -> " + om.file.fsName);
    if (st["Output Audio"] == "Off") throw new Error("an output would have no sound, so nothing was set up");
  }
  log("render: resolution " + item.getSetting("Resolution") + ", quality " + item.getSetting("Quality") + ", motion blur " + item.getSetting("Motion Blur"));
  var copy = new File("<scratch>");
  if (!copy.parent.exists) copy.parent.create();
  app.project.save(copy);
  log("saved the render copy " + copy.fsName);
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
