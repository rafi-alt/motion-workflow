// Read-only: how the user's hand animation is built (the solid and shape layer at the cut, TextEvo on the caption), and whether anything else in the animated comps changed since the last build.
var S = "<project>";
$.evalFile(new File(S + "moonapp_lib.jsx"));
function rv(v) { if (v instanceof Array) { var o = []; for (var i = 0; i < v.length; i++) o.push(Math.round(v[i] * 1000) / 1000); return "[" + o.join(",") + "]"; } return typeof v == "number" ? Math.round(v * 1000) / 1000 : String(v); }
function tree(p, ind, depth) {
  for (var i = 1; i <= p.numProperties; i++) {
    var q = p.property(i), v = "";
    if (q.propertyType == PropertyType.PROPERTY) {
      try { if (q.propertyValueType != PropertyValueType.CUSTOM_VALUE && q.propertyValueType != PropertyValueType.NO_VALUE && q.propertyValueType != PropertyValueType.SHAPE && q.propertyValueType != PropertyValueType.TEXT_DOCUMENT) v = rv(q.value); } catch (e) {}
      log(ind + q.name + " = " + v + (q.numKeys ? " (" + q.numKeys + " keys)" : "") + (q.expressionEnabled ? " [expr]" : ""));
    } else { log(ind + q.name + " | " + q.matchName); if (depth > 0) tree(q, ind + "  ", depth - 1); }
  }
}
try {
  var m = byName("MOONAPP Film");
  for (var i = 1; i <= m.numLayers; i++) { var l = m.layer(i); log(i + " " + l.name + " in " + Math.round(l.inPoint * 30) + " out " + Math.round(l.outPoint * 30) + " on " + l.enabled + " blend " + l.blendingMode + " matte " + l.isTrackMatte + "/" + l.hasTrackMatte + " adj " + l.adjustmentLayer + " mb " + l.motionBlur); }

  var sol = m.layer("Black Solid 1"), mk = sol.property("ADBE Mask Parade").property(1), sh = mk.property("ADBE Mask Shape").value;
  log("--- solid " + sol.source.width + "x" + sol.source.height + " colour " + rv(sol.source.mainSource.color) + " | mask mode " + mk.maskMode + " inverted " + mk.inverted + " feather " + rv(mk.property("ADBE Mask Feather").value) + " opacity " + mk.property("ADBE Mask Opacity").value);
  var vs = []; for (i = 0; i < sh.vertices.length; i++) vs.push(rv(sh.vertices[i])); log("mask vertices " + vs.join(" "));
  log("fill: "); tree(sol.property("ADBE Effect Parade"), "  ", 2);
  var shp = m.layer("Shape Layer 2");
  log("--- shape layer 2"); tree(shp.property("ADBE Root Vectors Group"), "  ", 5); tree(shp.property("ADBE Effect Parade"), "  ", 2);

  // The last build's print, with the caption put back the way that build left it. If this matches the stamp, nothing else in the animated comps has been touched by hand.
  var n = 0, sum = 0, h = 7, cap = byName("S02 Caption");
  function mix(s) { s = String(s); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1000000007; }
  function walk(p) {
    for (var i = 1; i <= p.numProperties; i++) {
      var q = p.property(i);
      if (q.propertyType == PropertyType.PROPERTY) { if (q.canVaryOverTime && q.numKeys > 0 && q.matchName != "ADBE Marker") { n += q.numKeys; sum += q.keyTime(1) + q.keyTime(q.numKeys); } }
      else walk(q);
    }
  }
  function look(c, l) {
    var isCite = c == cap, isCapLayer = c == m && l.name == "S02 Caption";
    if (!isCite) walk(l);
    mix(l.name); mix(l.enabled); mix((isCite ? 0 : l.inPoint).toFixed(3)); mix((isCite ? 5 : (isCapLayer ? 13.5 : l.outPoint)).toFixed(3));
    if (l instanceof AVLayer || l instanceof ShapeLayer || l instanceof TextLayer) mix(l.blendingMode);
    var fx = l.property("ADBE Effect Parade");
    if (fx) for (var i = 1; i <= fx.numProperties; i++) { if (isCite && fx.property(i).name == "TextEvo") continue; mix(fx.property(i).matchName); mix(fx.property(i).enabled); }
    var t = l.property("ADBE Transform Group");
    for (var j = 1; j <= t.numProperties; j++) {
      var q = t.property(j);
      if (isCite && (q.matchName == "ADBE Position" || q.matchName == "ADBE Opacity")) continue;
      if (q.numKeys == 0 && !q.expressionEnabled && q.value !== undefined) mix(q.value);
    }
  }
  for (var k = 1; k <= app.project.numItems; k++) {
    var it = app.project.item(k);
    if (it instanceof CompItem) for (var y = 1; y <= it.numLayers; y++) if (it.comment == "moonapp anim" || it.layer(y).comment == "moonapp anim") look(it, it.layer(y));
  }
  n += 10; sum += 0 + 20 / 30 + 0 + 149 / 30 + 0 + 149 / 30;
  log("--- print with the caption as built: " + n + ":" + sum.toFixed(2) + "|" + h);
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
