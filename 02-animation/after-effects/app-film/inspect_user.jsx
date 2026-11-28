// Read-only: what is in the project right now, and exactly what the tap comp and its layer in the film hold. Changes nothing.
$.evalFile(new File("<project>"));
function blendName(b) { for (var k in BlendingMode) if (BlendingMode[k] == b) return k; return String(b); }
function layerLine(l) {
  var fx = fxp(l), names = [];
  if (fx) for (var i = 1; i <= fx.numProperties; i++) names.push(fx.property(i).name + (fx.property(i).enabled ? "" : " (off)"));
  var src = ""; try { src = l.source ? " source=" + l.source.name : ""; } catch (e) {}
  return "   " + l.index + " " + l.name + src + " | start " + l.startTime.toFixed(3) + " in " + l.inPoint.toFixed(3) + " out " + l.outPoint.toFixed(3) + " | blend " + blendName(l.blendingMode) + " | on " + l.enabled + " | fx [" + names.join(", ") + "]" + (l.adjustmentLayer ? " | adjustment" : "") + (l.parent ? " | parent " + l.parent.name : "");
}
function keysOf(l) {
  function walk(p, path) {
    for (var i = 1; i <= p.numProperties; i++) {
      var q = p.property(i);
      if (q.propertyType == PropertyType.PROPERTY) {
        if (q.canVaryOverTime && q.numKeys > 0 && q.matchName != "ADBE Marker") {
          var s = "      " + path + q.name + ":";
          for (var k = 1; k <= q.numKeys; k++) { var v = q.keyValue(k); s += " " + (q.keyTime(k) * FPS).toFixed(1) + "f=" + (v instanceof Array ? "[" + v.join(",") + "]" : (typeof v == "number" ? v.toFixed(2) : "?")); }
          log(s);
        }
        if (q.canSetExpression && q.expressionEnabled) log("      " + path + q.name + " expr: " + q.expression);
      } else walk(q, path + q.name + "/");
    }
  }
  walk(l, "");
}
try {
  log("project file " + app.project.file.fsName);
  for (var i = 1; i <= app.project.numItems; i++) {
    var it = app.project.item(i);
    if (it instanceof CompItem) log(it.name + " | comment '" + it.comment + "' | folder " + it.parentFolder.name + " | " + it.numLayers + " layers | " + it.duration.toFixed(3) + " s");
  }
  for (var j = 1; j <= app.project.numItems; j++) {
    var c = app.project.item(j);
    if (!(c instanceof CompItem)) continue;
    if (c.name.indexOf("S01 Tap") >= 0) {
      log("=== " + c.name + " (comment '" + c.comment + "') motionBlur " + c.motionBlur);
      for (var k = 1; k <= c.numLayers; k++) { log(layerLine(c.layer(k))); keysOf(c.layer(k)); }
    }
    if (c.name.indexOf("MOONAPP Film") >= 0) {
      log("=== " + c.name + " (comment '" + c.comment + "')");
      for (var m = 1; m <= c.numLayers; m++) { log(layerLine(c.layer(m))); keysOf(c.layer(m)); }
    }
  }
  log("=== every keyed property outside this script's comps");
  var ke = keyedProps();
  var seen = {};
  for (var q = 0; q < ke.length; q++) { var compName = ke[q].split(" > ")[0]; var it2 = byName(compName); if (it2 && it2.comment == "moonapp anim") continue; seen[compName] = (seen[compName] || 0) + 1; if (compName.indexOf("BG ") != 0) log("  " + ke[q]); }
  for (var nm in seen) log("  count " + nm + ": " + seen[nm]);
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
