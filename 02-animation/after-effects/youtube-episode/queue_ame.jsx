// Sends a preview of the main comp to Adobe Media Encoder (never the native AE renderer: it hangs on this project).
// Set PREVIEW = {start, dur, name} before evaluating this file.
var QLOG = new File("<project>");
function ql(s) { QLOG.open("a"); QLOG.encoding = "UTF-8"; QLOG.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); QLOG.close(); }
QLOG.open("w"); QLOG.close();
try {
  var main = null;
  for (var k = 1; k <= app.project.numItems; k++) if (app.project.item(k) instanceof CompItem && app.project.item(k).name == "EP1 — MAIN (first minute)") main = app.project.item(k);
  var rq = app.project.renderQueue;
  for (var i = rq.numItems; i >= 1; i--) rq.item(i).remove();
  var item = rq.items.add(main);
  item.timeSpanStart = PREVIEW.start; item.timeSpanDuration = PREVIEW.dur;
  var om = item.outputModule(1);
  om.applyTemplate("H.264 - Match Render Settings - 15 Mbps");
  new Folder("<project>").create();
  var out = new File("<project>" + PREVIEW.name + ".mp4");
  if (out.exists) out.remove();
  om.file = out;
  ql("queued " + main.name + " " + PREVIEW.start + "s +" + PREVIEW.dur + "s at " + main.frameRate + " fps -> " + out.fsName);
  ql("canQueueInAME " + rq.canQueueInAME);
  rq.queueInAME(true);
  ql("sent to Media Encoder");
} catch (err) { var m = "?"; try { m = "line " + String(err.line) + ": " + String(err.message); } catch (x) {} ql("ERROR " + m); }
