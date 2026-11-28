// Audit: counts comps, layers and any keyframed property, and lists missing footage.
$.evalFile(new File("<project>"));
var nLayers = 0, nComps = 0;
try {
  var missing = [];
  for (var i = 1; i <= app.project.numItems; i++) {
    var it = app.project.item(i);
    if (it instanceof FootageItem && it.footageMissing) missing.push(it.name);
    if (it instanceof CompItem) {
      nComps++; nLayers += it.numLayers;
      log(it.name + ": " + it.numLayers + " layers, " + it.duration + " s, " + it.width + "x" + it.height + " @" + it.frameRate);
    }
  }
  var keyed = keyedProps();
  log("comps " + nComps + ", layers " + nLayers);
  log("keyframed properties: " + keyed.length + (keyed.length ? " -> " + keyed.join(" | ") : ""));
  log("missing footage: " + (missing.length ? missing.join(", ") : "none"));
  log("bits per channel " + app.project.bitsPerChannel + ", saved as " + (app.project.file ? app.project.file.fsName : "unsaved"));
  var m = byName("MOONAPP Film");
  if (m) {
    for (var q = m.numLayers; q >= 1; q--) { var l = m.layer(q); log("  " + l.name + "  in " + l.inPoint.toFixed(2) + "  out " + l.outPoint.toFixed(2)); }
    log("  markers " + m.markerProperty.numKeys);
  }
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
