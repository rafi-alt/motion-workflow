// Adds ONLY the three faceless B-roll layers to "EP1 — MAIN (first minute)" in the open After Effects window.
// Touches nothing else: no comp rebuilds, no frame-rate changes, no keyframes on other layers, no save, no render.
// Safe to run from File > Scripts > Run Script File. Re-running replaces only the layers it added (comment "v2 broll").
// When sent from outside, it refuses to act in a windowless AE (Media Encoder's hidden renderer).
(function () {
  var ROOTB = "<project>";
  var LOGF = new File(ROOTB + "AE/scripts/broll_live_log.txt");
  function lg(s) { LOGF.open("a"); LOGF.encoding = "UTF-8"; LOGF.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); LOGF.close(); }
  var hasUI = false;
  try { hasUI = (app.activeViewer != null) || (app.project.activeItem != null); } catch (e0) {}
  if (!hasUI) { lg("skipped: this After Effects has no open viewer (not the user's window)"); return; }

  // [file, source in (s), edit in (s), edit out (s), layer name, lift]
  var BROLL = [
    ["BTS Footage/C0165.MP4", 2.0, 25.375, 27.25, "B  softbox — but the founder's in a different city", false],
    ["BTS Footage/C0246.MP4", 15.0, 27.25, 28.375, "B  tube lights — maybe it's in San Francisco", false],
    ["BTS/BTS_CARD 02/PRIVATE/M4ROOT/CLIP/C1209.MP4", 2.0, 31.0, 33.0833333, "B  lens case — the fix is to just fly somebody out", true]
  ];
  app.beginUndoGroup("Add B-roll (3 clips)");
  try {
    var main = null, footF = null, brF = null, k, i;
    for (k = 1; k <= app.project.numItems; k++) {
      var it = app.project.item(k);
      if (it instanceof CompItem && it.name == "EP1 — MAIN (first minute)") main = it;
      if (it instanceof FolderItem && /^05\s+FOOTAGE/.test(it.name)) footF = it;
      if (it instanceof FolderItem && /^B-ROLL/.test(it.name)) brF = it;
    }
    if (!main) { lg("main comp not found"); return; }
    if (!brF) { brF = app.project.items.addFolder("B-ROLL (faceless, other shoots)"); if (footF) brF.parentFolder = footF; }
    for (i = main.numLayers; i >= 1; i--) if (main.layer(i).comment == "v2 broll") main.layer(i).remove();
    var grade1 = null;
    for (i = 1; i <= main.numLayers; i++) if (/^GRADE 01/.test(main.layer(i).name)) grade1 = main.layer(i);
    for (var b = BROLL.length - 1; b >= 0; b--) {
      var s = BROLL[b], file = new File(ROOTB + s[0]), item = null;
      for (k = 1; k <= app.project.numItems; k++) {
        var f = app.project.item(k);
        if (f instanceof FootageItem && f.file && f.file.fsName == file.fsName) item = f;
      }
      if (!item) { item = app.project.importFile(new ImportOptions(file)); item.parentFolder = brF; }
      var L = main.layers.add(item);
      L.name = s[4]; L.comment = "v2 broll"; L.label = 9; L.audioEnabled = false;
      L.startTime = s[2] - s[1]; L.inPoint = s[2]; L.outPoint = s[3];
      var t = L.property("ADBE Transform Group");
      t.property("ADBE Scale").setValue([50, 50, 100]);          // UHD source -> fills 1920 x 1080
      t.property("ADBE Position").setValue([main.width / 2, main.height / 2]);
      if (s[5]) {                                                  // under-exposed clip: lift before the shared grade
        var lv = L.property("ADBE Effect Parade").addProperty("ADBE Easy Levels2");
        lv.name = "MATCH — lift (under-exposed clip)";
        lv.property("ADBE Easy Levels2-0004").setValue(0.8);
        lv.property("ADBE Easy Levels2-0005").setValue(1.15);
      }
      if (grade1) L.moveAfter(grade1);                            // under the grade, above the A-roll
      lg("added " + s[4] + "  " + s[2].toFixed(3) + "–" + s[3].toFixed(3));
    }
    lg("done — not saved; save from After Effects");
  } catch (err) { var m = "?"; try { m = "line " + String(err.line) + ": " + String(err.message); } catch (x) {} lg("ERROR " + m); }
  app.endUndoGroup();
})();
