app.beginSuppressDialogs();
var out = new File("<project>"); out.open("w");
try {
for (var k = app.project.numItems; k >= 1; k--) { var it = app.project.item(k); if (it.name == "probe" || it.name == "Solids") it.remove(); }
var c = app.project.items.addComp("probe", 1920, 1080, 1, 5, 23.976);
var adj = c.layers.addSolid([1,1,1], "adj", 1920, 1080, 1, 5); adj.adjustmentLayer = true;
var lum = adj.Effects.addProperty("ADBE Lumetri");
function walk(g, d) { for (var i = 1; i <= g.numProperties; i++) { var p = g.property(i); var v = ""; try { if (p.propertyType == PropertyType.PROPERTY && p.propertyValueType != PropertyValueType.NO_VALUE && p.propertyValueType != PropertyValueType.CUSTOM_VALUE) v = " = " + p.value; } catch (e) { v = " (?)"; } out.writeln(new Array(d+1).join("  ") + i + " " + p.name + " [" + p.matchName + "]" + v); if (p.propertyType != PropertyType.PROPERTY && d < 3) walk(p, d+1); } }
walk(lum, 0);
out.writeln("saveFrameToPng: " + (typeof c.saveFrameToPng));
try { c.saveFrameToPng(1, new File("<project>")); out.writeln("png ok"); } catch (e) { out.writeln("png err " + e); }
c.remove();
} catch (e) { out.writeln("ERR line " + e.line + ": " + e); }
out.close();
app.endSuppressDialogs(false);
