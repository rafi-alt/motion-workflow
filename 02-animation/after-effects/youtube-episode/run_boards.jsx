// Opens the saved EP1 project (if it isn't already open) and builds the design boards.
// Does not save the project.
var AEP = new File("<project>");
var RUNLOG = new File("<project>");
function rl(s) { RUNLOG.open("a"); RUNLOG.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); RUNLOG.close(); }
RUNLOG.open("w"); RUNLOG.close();
rl("runner start, project: " + (app.project && app.project.file ? app.project.file.fsName : "none"));
try {
  if (!app.project || !app.project.file || app.project.file.fsName != AEP.fsName) app.open(AEP);
  $.evalFile(new File("<project>"));
  rl("design_boards returned");
} catch (e) { rl("ERROR line " + e.line + " in " + e.fileName + ": " + e); }
rl("runner end");
