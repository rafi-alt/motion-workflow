// Links the four chapter-card rules to the CROSSHAIR layer with path expressions, so the lines follow the
// crosshair wherever it moves (position, scale, parenting, keyframes). Only the four RULE layers' paths change.
// Acts on the active comp if it has a CROSSHAIR + RULE layers, else on the timeline "SCN — Chapter 01" comp.
// Refuses to run in a windowless AE (Media Encoder's hidden renderer).
(function () {
  var LOGF = new File("<project>");
  function lg(s) { LOGF.open("a"); LOGF.encoding = "UTF-8"; LOGF.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); LOGF.close(); }
  var hasUI = false;
  try { hasUI = (app.activeViewer != null) || (app.project.activeItem != null); } catch (e0) {}
  if (!hasUI) { lg("skipped: no open viewer (not the user's window)"); return; }

  function hasRig(c) { try { return c instanceof CompItem && c.layer("CROSSHAIR") && c.layer("RULE vertical top"); } catch (e) { return false; } }
  var comp = hasRig(app.project.activeItem) ? app.project.activeItem : null;
  if (!comp) for (var k = 1; k <= app.project.numItems; k++) {
    var it = app.project.item(k);
    if (it instanceof CompItem && it.comment == "v2 timeline" && it.name.indexOf("SCN — Chapter 01") == 0 && hasRig(it)) comp = it;
  }
  if (!comp) { lg("no comp with CROSSHAIR + RULE layers"); return; }
  lg("comp: " + comp.name + (comp == app.project.activeItem ? " (active)" : " (timeline Chapter 01)"));

  var GAP = 40;
  // centre of the crosshair, in comp space, then into this rule's own layer space
  var head =
    'var c = thisComp.layer("CROSSHAIR");\n' +
    'var r = c.sourceRectAtTime(time, false);\n' +
    'var p = fromComp(c.toComp([r.left + r.width / 2, r.top + r.height / 2]));\n' +
    'var g = ' + GAP + ', W = thisComp.width, H = thisComp.height;\n' +
    'var o = fromComp([0, 0]), e = fromComp([W, H]);\n';
  var RULES = {
    "RULE vertical top":     'createPath([[p[0], o[1]], [p[0], p[1] - g]], [], [], false);',
    "RULE vertical bottom":  'createPath([[p[0], p[1] + g], [p[0], e[1]]], [], [], false);',
    "RULE horizontal left":  'createPath([[o[0], p[1]], [p[0] - g, p[1]]], [], [], false);',
    "RULE horizontal right": 'createPath([[p[0] + g, p[1]], [e[0], p[1]]], [], [], false);'
  };
  app.beginUndoGroup("Link rules to crosshair");
  try {
    for (var name in RULES) {
      var L = comp.layer(name);
      if (!L) { lg("missing " + name); continue; }
      var path = L.property("ADBE Root Vectors Group").property(1).property("ADBE Vectors Group").property("ADBE Vector Shape - Group").property("ADBE Vector Shape");
      if (path.numKeys) lg("  note: " + name + " path had " + path.numKeys + " keyframes; the expression now drives it");
      path.expression = head + RULES[name];
      lg("linked " + name + (path.expressionError ? "  EXPRESSION ERROR: " + path.expressionError : ""));
    }
  } catch (err) { var m = "?"; try { m = "line " + String(err.line) + ": " + String(err.message); } catch (x) {} lg("ERROR " + m); }
  app.endUndoGroup();
})();
