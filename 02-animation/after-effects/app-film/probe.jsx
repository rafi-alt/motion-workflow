// Probe: exact property names for the effects and text settings the build uses.
$.evalFile(new File("<project>"));
try {
  var c = app.project.items.addComp("_probe", 200, 200, 1, 1, 30);
  var s = c.layers.addSolid([1, 1, 1], "s", 200, 200, 1, 1);
  var names = ["ADBE Gaussian Blur 2", "ADBE Linear Wipe", "ADBE Tint", "ADBE Camera Lens Blur", "ADBE Glo2", "ADBE HUE SATURATION"];
  for (var i = 0; i < names.length; i++) {
    try {
      var f = fxp(s).addProperty(names[i]);
      var o = [];
      for (var k = 1; k <= f.numProperties; k++) { var p = f.property(k); o.push(k + " " + p.matchName + " = " + p.name); }
      log(names[i] + ": " + o.join(" | "));
    } catch (e) { log(names[i] + " ERR " + e); }
  }
  try { var ks = []; for (var key in LineJoinType) ks.push(key + "=" + LineJoinType[key]); log("LineJoinType " + ks.join(", ")); } catch (e) { log("LineJoinType ERR " + e); }
  var t = c.layers.addText("x");
  var sp = t.property("ADBE Text Properties").property("ADBE Text Document"), td = sp.value;
  td.applyStroke = true; td.strokeWidth = 10; td.strokeColor = [0, 0, 0];
  log("join default " + td.lineJoinType + ", cap " + td.lineCapType);
  c.remove();
  for (var q = app.project.numItems; q >= 1; q--) { var it = app.project.item(q); if (it instanceof FootageItem && it.name == "s") it.remove(); }
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
