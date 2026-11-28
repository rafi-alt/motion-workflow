// Opens the main edit comp (folder "01 MAIN") in the viewer and the Timeline, playhead at 0.
// Lists what the folder holds in main_log.txt. Changes nothing in the project.
var MLOG = new File("<project>");
function ml(s) { MLOG.open("a"); MLOG.writeln(s); MLOG.close(); }
MLOG.open("w"); MLOG.close();
try { (function () {
  var main = null;
  for (var k = 1; k <= app.project.numItems; k++) { var f = app.project.item(k); if (f instanceof FolderItem && /^01\s+MAIN/.test(f.name)) main = f; }
  if (!main) { ml("no 01 MAIN folder"); return; }
  var best = null;
  for (var n = 1; n <= main.numItems; n++) {
    var c = main.item(n);
    ml((c instanceof CompItem ? "COMP  " : "ITEM  ") + c.name + (c instanceof CompItem ? "  |  " + c.width + "x" + c.height + "  " + c.frameRate.toFixed(3) + " fps  " + c.duration.toFixed(2) + " s  " + c.numLayers + " layers" : ""));
    if (c instanceof CompItem && (!best || c.duration > best.duration)) best = c;
  }
  if (!best) { ml("no comp in 01 MAIN"); return; }
  best.time = 0;
  best.openInViewer();
  ml("OPENED  " + best.name);
  for (var i = 1; i <= best.numLayers; i++) {
    var l = best.layer(i);
    ml("  " + i + "  " + l.name + "  [" + l.inPoint.toFixed(2) + "–" + l.outPoint.toFixed(2) + "]" + (l.enabled ? "" : "  (off)"));
  }
})(); } catch (e) { ml("ERROR line " + e.line + ": " + e); }
