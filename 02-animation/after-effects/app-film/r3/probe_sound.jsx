// Lists what the round 3 project holds of the film's sound: every comp named as the master with its layers, the sound footage and the Sound folder. Changes nothing.
var S = "<project>";
$.evalFile(new File(S + "moonapp_lib.jsx"));
try {
  var n = 0, i, k, it;
  for (i = 1; i <= app.project.numItems; i++) {
    it = app.project.item(i);
    if (it instanceof CompItem && it.name == "MOONAPP Film restyle3") {
      n++; var o = [];
      for (k = 1; k <= it.numLayers; k++) o.push(k + " " + it.layer(k).name + (it.layer(k).hasAudio ? " (audio on " + it.layer(k).audioEnabled + ")" : ""));
      log("master #" + n + ", id " + it.id + ": " + o.join(" | "));
    }
    if (it instanceof FootageItem && /moonapp_sound/.test(it.name)) log("footage " + it.name + ", id " + it.id + ", in " + it.parentFolder.name + ", used in " + it.usedIn.length + " comps, missing " + it.footageMissing);
    if (it instanceof FolderItem && it.name == "Sound") log("folder Sound, " + it.numItems + " items");
  }
  log(app.project.numItems + " items; file " + app.project.file.fsName + ", modified " + String(new File(app.project.file.fsName).modified.getTime()));
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
