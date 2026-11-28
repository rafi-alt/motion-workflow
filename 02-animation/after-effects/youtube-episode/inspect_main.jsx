// Read-only: dumps the main comp's layers (transforms, effects, switches) and the project folders.
var ILOG = new File("<project>");
ILOG.open("w"); ILOG.encoding = "UTF-8";
function il(s) { ILOG.writeln(s); }
try {
  var main = null, folders = [];
  for (var k = 1; k <= app.project.numItems; k++) {
    var it = app.project.item(k);
    if (it instanceof CompItem && it.name == "EP1 — MAIN (first minute)") main = it;
    if (it instanceof FolderItem && it.parentFolder == app.project.rootFolder) folders.push(it);
  }
  il("ROOT FOLDERS");
  for (var f = 0; f < folders.length; f++) {
    il("  [" + folders[f].name + "]  " + folders[f].numItems + " items");
    for (var n = 1; n <= folders[f].numItems; n++) {
      var x = folders[f].item(n);
      il("     " + (x instanceof CompItem ? "comp " : x instanceof FolderItem ? "fold " : "item ") + x.name + (x instanceof CompItem ? "  (" + x.duration.toFixed(2) + "s, used in " + x.usedIn.length + ")" : ""));
    }
  }
  il("MAIN  " + main.width + "x" + main.height + "  " + main.frameRate + "  " + main.duration);
  for (var i = 1; i <= main.numLayers; i++) {
    var l = main.layer(i), t = l.property("ADBE Transform Group");
    var s = "  " + i + "  " + l.name + "  [" + l.inPoint.toFixed(2) + "–" + l.outPoint.toFixed(2) + "] start " + l.startTime.toFixed(3);
    s += "  pos " + t.property("ADBE Position").value.toString() + "  scl " + t.property("ADBE Scale").value.toString() + "  anc " + t.property("ADBE Anchor Point").value.toString();
    if (t.property("ADBE Scale").numKeys) s += "  (scale keys " + t.property("ADBE Scale").numKeys + ")";
    if (l.parent) s += "  parent=" + l.parent.name;
    s += "  blend " + l.blendingMode + (l.adjustmentLayer ? "  ADJ" : "") + (l.enabled ? "" : "  OFF") + (l.collapseTransformation ? "  COLLAPSE" : "");
    if (l.source) s += "  src=" + l.source.name;
    il(s);
    var fx = l.property("ADBE Effect Parade");
    for (var e = 1; fx && e <= fx.numProperties; e++) {
      var ef = fx.property(e), vals = [];
      for (var p = 1; p <= ef.numProperties; p++) {
        var pr = ef.property(p);
        try { if (pr.propertyValueType != PropertyValueType.NO_VALUE && pr.propertyValueType != PropertyValueType.CUSTOM_VALUE) { var v = pr.value; if (typeof v == "number" && v != 0) vals.push(pr.matchName.replace(ef.matchName + "-", "") + "=" + (Math.round(v * 1000) / 1000)); } } catch (e2) {}
      }
      il("       fx " + ef.matchName + " '" + ef.name + "'  " + vals.join(" "));
    }
  }
} catch (err) { il("ERROR line " + err.line + ": " + err); }
ILOG.close();
