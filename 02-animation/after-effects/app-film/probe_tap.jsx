// Read-only: every value in the user's tap comp and on its layer in the film, so the animation can start from what they set.
$.evalFile(new File("<project>"));
function dump(p, indent) {
  for (var i = 1; i <= p.numProperties; i++) {
    var q = p.property(i);
    if (q.propertyType == PropertyType.PROPERTY) {
      var v = "";
      try {
        if (q.propertyValueType == PropertyValueType.NO_VALUE || q.propertyValueType == PropertyValueType.CUSTOM_VALUE || q.propertyValueType == PropertyValueType.SHAPE || q.propertyValueType == PropertyValueType.MASK || q.propertyValueType == PropertyValueType.TEXT_DOCUMENT || q.propertyValueType == PropertyValueType.MARKER || q.propertyValueType == PropertyValueType.LAYER_INDEX || q.propertyValueType == PropertyValueType.MASK_INDEX) continue;
        v = q.value; v = v instanceof Array ? "[" + v.join(", ") + "]" : String(v);
      } catch (e) { continue; }
      log(indent + q.name + " (" + q.matchName + ") = " + v + (q.numKeys ? " keys " + q.numKeys : "") + (q.expressionEnabled ? " expr" : ""));
    } else { log(indent + q.name + " (" + q.matchName + ")" + (q.enabled === false ? " OFF" : "")); dump(q, indent + "  "); }
  }
}
try {
  var c = byName("S01 Tap");
  for (var k = 1; k <= c.numLayers; k++) {
    var l = c.layer(k);
    log("=== " + l.name + " | in " + l.inPoint + " out " + l.outPoint + " | blend " + l.blendingMode + " | parent " + (l.parent ? l.parent.name : "none"));
    dump(l.property("ADBE Transform Group"), "  ");
    if (l.property("ADBE Root Vectors Group")) dump(l.property("ADBE Root Vectors Group"), "  ");
    dump(fxp(l), "  ");
  }
  var m = byName("MOONAPP Film").layer("S01 Tap");
  log("=== film layer " + m.name + " | start " + m.startTime + " in " + m.inPoint + " out " + m.outPoint + " | index " + m.index + " | comment '" + m.comment + "'");
  dump(m.property("ADBE Transform Group"), "  ");
  dump(fxp(m), "  ");
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
