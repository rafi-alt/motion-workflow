// Sends the preload comp to Adobe Media Encoder as an H.264 preview (never AE's native renderer).
// Set PREVIEW_NAME before evaluating this file.
(function () {
  var ROOT = "<project>";
  var LOG = new File(ROOT + "AE/scripts/queue_log.txt");
  function lg(s) { LOG.open("a"); LOG.encoding = "UTF-8"; LOG.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); LOG.close(); }
  LOG.open("w"); LOG.close();
  try {
    var main = null;
    for (var k = 1; k <= app.project.numItems; k++) {
      var it = app.project.item(k);
      if (it instanceof CompItem && /^BAG BRAND — Preload/.test(it.name)) main = it;
    }
    if (!main) throw new Error("preload comp not found");
    var rq = app.project.renderQueue;
    for (var i = rq.numItems; i >= 1; i--) rq.item(i).remove();
    var item = rq.items.add(main);
    item.timeSpanStart = 0; item.timeSpanDuration = main.duration;
    try { item.applyTemplate("Best Settings"); } catch (e1) { lg("render template: " + e1.message); }
    var om = item.outputModule(1);
    om.applyTemplate("H.264 - Match Render Settings - 15 Mbps");
    new Folder(ROOT + "previews").create();
    var out = new File(ROOT + "previews/" + PREVIEW_NAME + ".mp4");
    if (out.exists) out.remove();
    om.file = out;
    app.project.save();
    lg("queued " + main.name + " -> " + out.fsName + " canQueueInAME=" + rq.canQueueInAME);
    rq.queueInAME(true);
    lg("sent to Media Encoder");
  } catch (err) { var m = "?"; try { m = "line " + String(err.line) + ": " + String(err.message); } catch (x) {} lg("ERROR " + m); }
})();
