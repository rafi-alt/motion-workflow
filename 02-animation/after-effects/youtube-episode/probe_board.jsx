var o = new File("<project>");
function w(s) { o.open("a"); o.writeln(s); o.close(); }
o.open("w"); o.close();
w("items " + app.project.numItems);
for (var i = 1; i <= app.project.numItems; i++) { var it = app.project.item(i); if (it.name.indexOf("BOARD") >= 0 || it.name.indexOf("DESIGN") >= 0) w("  existing: " + it.name + " | " + it.typeName); }
try {
  var c = app.project.items.addComp("zz_probe2", 1920, 1080, 1, 5, 23.976);
  w("comp ok " + c.id);
  var f = null;
  for (var j = 1; j <= app.project.numItems; j++) if (app.project.item(j).name == "00  DESIGN BOARDS (v2)") f = app.project.item(j);
  w("folder " + (f ? f.typeName : "none"));
  if (f) { c.parentFolder = f; w("parent ok"); }
  c.remove(); w("removed");
} catch (e) { w("ERR " + e.line + " " + e); }
w("done");
