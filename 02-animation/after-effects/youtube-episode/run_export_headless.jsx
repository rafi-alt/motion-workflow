// Headless export only (AfterFX.exe -noui -s ...): open the saved project, render the
// board PNGs through the render queue, close without saving.
var AEP = new File("<project>");
var RUNLOG = new File("<project>");
function rl(s) { RUNLOG.open("a"); RUNLOG.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); RUNLOG.close(); }
RUNLOG.open("w"); RUNLOG.close();
rl("headless export start");
try {
  app.beginSuppressDialogs();
  if (!app.project || !app.project.file || app.project.file.fsName != AEP.fsName) app.open(AEP);
  app.endSuppressDialogs(false);
  rl("project open: " + app.project.file.fsName);
  $.evalFile(new File("<project>"));
  rl("export returned");
  app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES);
  rl("project closed without saving");
} catch (e) { rl("ERROR line " + e.line + " in " + e.fileName + ": " + e); }
rl("runner end");
