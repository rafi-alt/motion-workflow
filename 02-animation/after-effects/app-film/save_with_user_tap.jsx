// Saves the open project and keeps a copy, so the user's tap edits are on disk before anything else runs.
$.evalFile(new File("<project>"));
try {
  var AEP = new File(ROOT + "AE/Moonapp_Quran_Film.aep"), BAK = new File(ROOT + "AE/_backup/Moonapp_Quran_Film.with_user_tap_20261101.aep");
  if (!(app.project.file && app.project.file.fsName == AEP.fsName)) throw new Error("open " + AEP.fsName + " first");
  app.project.save(AEP);
  if (!BAK.exists) { if (!AEP.copy(BAK)) throw new Error("backup copy failed"); }
  log("saved; backup " + (BAK.exists ? BAK.length : "missing") + " bytes, project " + AEP.length + " bytes");
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
