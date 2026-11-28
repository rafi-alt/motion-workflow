// Read-only: what the outro rebuild leans on. The background comps' lengths, layers and keys, and the names of the effect and text properties it needs.
$.evalFile(new File("<project>"));
function names(p, indent) { for (var i = 1; i <= p.numProperties; i++) { var q = p.property(i); log(indent + q.name + " | " + q.matchName); if (q.propertyType != PropertyType.PROPERTY) names(q, indent + "  "); } }
function keysOf(q) { var s = []; for (var i = 1; i <= q.numKeys; i++) s.push(Math.round(q.keyTime(i) * 30)); return s.join(","); }
try {
  var bgs = ["BG Forest", "BG Forest wide", "BG Night"];
  for (var b = 0; b < bgs.length; b++) {
    var c = byName(bgs[b]);
    log("=== " + c.name + " | " + (c.duration * 30) + " frames | comment '" + c.comment + "' | " + c.width + "x" + c.height + " | used in " + c.usedIn.length);
    for (var k = 1; k <= c.numLayers; k++) {
      var l = c.layer(k), r = "";
      try { var rc = l.sourceRectAtTime(0, false); r = " rect " + [rc.left, rc.top, rc.width, rc.height].join(","); } catch (e0) {}
      log(k + " " + l.name + " | pos " + pos(l).value.toString() + " keys [" + keysOf(pos(l)) + "] | opa keys [" + keysOf(opa(l)) + "] | scale " + scl(l).value[0] + " | out " + (l.outPoint * 30) + r);
    }
  }
  var st = byName("BG Night").layer("stars").property("ADBE Root Vectors Group").property("sparkles");
  log("stars fill opacity keys [" + keysOf(vecs(st).property("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Opacity")) + "]");

  var t = app.project.items.addComp("_probe", 200, 200, 1, 1, 30), s = t.layers.addSolid([1, 1, 1], "x", 200, 200, 1);
  var tile = fxp(s).addProperty("ADBE Tile"); log("--- Motion Tile"); names(tile, "  ");
  var tx = t.layers.addText("ab cd");
  var an = tx.property("ADBE Text Properties").property("ADBE Text Animators").addProperty("ADBE Text Animator");
  var sel = an.property("ADBE Text Selectors").addProperty("ADBE Text Selector");
  log("--- text selector"); names(sel, "  ");
  t.remove();
  log("--- master flags: motionBlur " + byName("MOONAPP Film").motionBlur + ", shutterAngle " + byName("MOONAPP Film").shutterAngle + ", phase " + byName("MOONAPP Film").shutterPhase);
  var m = byName("MOONAPP Film");
  for (var i = 1; i <= m.numLayers; i++) log(i + " " + m.layer(i).name + " | motionBlur " + m.layer(i).motionBlur + " | in " + (m.layer(i).inPoint * 30) + " out " + (m.layer(i).outPoint * 30));
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
