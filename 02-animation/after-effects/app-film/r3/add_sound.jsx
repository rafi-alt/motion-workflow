// Puts the film's sound into the round 3 project as it stands, without a rebuild, run by ae_r3.ps1. It only adds or updates the two sound layers.
// Its save moves the build's stamp on only when the stamp was current, so a save by the user still stops the next build.
var S = "<project>";
$.evalFile(new File(S + "moonapp_lib.jsx"));
$.evalFile(new File(S + "r3/sound.jsx"));
app.beginSuppressDialogs();
try {
  var RESTYLE3 = new File(ROOT + "AE/Moonapp_Quran_Film_restyle3.aep"), STAMP_FILE = new File(S + "_restyle3_stamp.txt");
  if (!(app.project.file && app.project.file.fsName == RESTYLE3.fsName)) throw new Error("round 3 isn't the open project, so nothing was done");
  STAMP_FILE.encoding = "UTF-8"; STAMP_FILE.open("r"); var was = STAMP_FILE.read(); STAMP_FILE.close();
  var before = new File(RESTYLE3.fsName).modified.getTime(), mine = String(before) == was, m = byName("MOONAPP Film restyle3");
  if (!m) throw new Error("no MOONAPP Film restyle3 in the project, so nothing was done");
  r3Sound(m);
  $.sleep(1100);
  app.project.save();
  // A save can come back without writing (it did once, while Media Encoder's own After Effects held the project), so the file's time has to move.
  if (new File(RESTYLE3.fsName).modified.getTime() == before) throw new Error("the save didn't write the file, so the sound isn't in the project");
  if (mine) { STAMP_FILE.open("w"); STAMP_FILE.write(String(new File(RESTYLE3.fsName).modified.getTime())); STAMP_FILE.close(); log("saved, stamp moved on"); }
  else log("saved; someone else had saved the project since the last build, so the stamp stays and the next build still refuses");
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
app.endSuppressDialogs(false);
flushLog();
