// Headless board build (AfterFX.exe -noui -s ...): opens the saved project, rebuilds
// "00  DESIGN BOARDS (v3)", saves the project in place, then renders the board stills
// through the render queue (export_boards.jsx) and closes without saving again.
// Only the board folder changes. A copy of the project is taken in AE/_backup before running.
var AEP = new File("<project>");
var RUNLOG = new File("<project>");
var BOARDS_NO_PNG = true;   // saveFrameToPng is asynchronous and gets cut off when a headless AE quits
function rl(s) { RUNLOG.open("a"); RUNLOG.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); RUNLOG.close(); }
RUNLOG.open("w"); RUNLOG.close();
rl("headless runner start");
try {
  app.beginSuppressDialogs();
  if (!app.project || !app.project.file || app.project.file.fsName != AEP.fsName) app.open(AEP);
  app.endSuppressDialogs(false);
  rl("project open: " + app.project.file.fsName);
  $.evalFile(new File("<project>"));
  rl("design_boards returned");
  app.project.save();
  rl("project saved");
  $.evalFile(new File("<project>"));
  rl("export returned");
  app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES);
  rl("project closed");
} catch (e) { rl("ERROR line " + e.line + " in " + e.fileName + ": " + e); }
rl("runner end");
