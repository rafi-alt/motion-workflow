// Puts the approved v2 boards back into the open project and retires v3:
// removes "00  DESIGN BOARDS (v3)" (any footage inside it is moved to the project root first),
// rebuilds "00  DESIGN BOARDS (v2)" from design_boards.jsx, opens its review reel and saves.
// A copy of the saved project is taken in AE/_backup before running.
var RLOG = new File("<project>");
function rr(s) { RLOG.open("a"); RLOG.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); RLOG.close(); }
RLOG.open("w"); RLOG.close();
try {
  rr("project: " + app.project.file.fsName);
  app.beginUndoGroup("Remove v3 design boards");
  for (var i = app.project.numItems; i >= 1; i--) {
    var it = app.project.item(i);
    if (!(it instanceof FolderItem) || it.name != "00  DESIGN BOARDS (v3)") continue;
    var keep = [];
    (function walk(fo) {
      for (var n = 1; n <= fo.numItems; n++) {
        var x = fo.item(n);
        if (x instanceof FolderItem) walk(x);
        else if (x instanceof FootageItem && !(x.mainSource instanceof SolidSource)) keep.push(x);
      }
    })(it);
    for (var k = 0; k < keep.length; k++) { keep[k].parentFolder = app.project.rootFolder; rr("kept footage: " + keep[k].name); }
    it.remove();
    rr("v3 folder removed");
  }
  app.endUndoGroup();
  $.evalFile(new File("<project>"));
  rr("v2 build returned: " + LOG[LOG.length - 1]);
  app.project.save();
  rr("project saved");
} catch (e) { rr("ERROR line " + e.line + ": " + e); }
