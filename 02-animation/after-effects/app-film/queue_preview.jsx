// Queues the film in Media Encoder. Every render takes the next free version number, so nothing is ever overwritten.
$.evalFile(new File("<project>"));
try {
  requireFilm();
  var main = byName("MOONAPP Film"), dir = new Folder(ROOT + "AE/previews"), v = 1, out;
  if (!dir.exists) dir.create();
  do { out = new File(dir.fsName + "/moonapp_preview_v" + v + ".mp4"); v++; } while (out.exists);
  var rq = app.project.renderQueue, full = typeof FULL_SIZE != "undefined" && FULL_SIZE;
  // The items this script left behind on earlier runs go. Anything the user has queued stays as it is, and isn't sent.
  for (var i = rq.numItems; i >= 1; i--) {
    var was = rq.item(i), name = "";
    try { name = was.outputModule(1).file.name; } catch (e1) {}
    if (/^moonapp_preview_v\d+\.mp4$/.test(name)) { try { was.remove(); } catch (e2) { log("couldn't remove " + name + ": " + e2); } }
    else { try { was.render = false; } catch (e0) {} }
  }
  var item = rq.items.add(main), om = item.outputModule(1);
  om.applyTemplate("H.264 - Match Render Settings - 15 Mbps");
  om.file = out;
  // Half size is for checking motion. The final is full size.
  if (!full) item.setSetting("Resolution", "Half");
  // No motion blur of any kind in a render: the user's instruction.
  item.setSetting("Motion Blur", "Off for All Layers");
  app.project.save();
  log("queue had " + rq.numItems + " items. Resolution " + item.getSetting("Resolution") + ", motion blur " + item.getSetting("Motion Blur") + ", can queue in AME: " + rq.canQueueInAME);
  rq.queueInAME(true);
  // A hidden instance quits straight after this script, and Media Encoder has to be up and holding the job by then.
  $.sleep(15000);
  log("queued " + out.fsName + ", " + Math.round(main.duration * main.frameRate) + " frames");
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
