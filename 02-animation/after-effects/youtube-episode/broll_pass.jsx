// =====================================================================
// EP1 — talking-head review pass on the main timeline. One undo group; refuses to run twice or if the cut moved.
//   fumble   "The biggest mistake I see with producers that are—" + its restart: first attempt removed, all later
//            layers ripple back by the same amount, the comp gets shorter.
//   clipped  "before a shoot…" began on "-fore": head opened 4 frames (the "Okay, back to it" layer keeps the picture).
//            "the crew heard…" began on the tail of "that way": head closed 5 frames, under the list graphic.
//   b-roll   faceless, under GRADE 01, same push as the others; the graphics above are trimmed or split to show it.
//   relief   graphics out early so "Three people on set total" and "No behind the scenes…" play on the A-roll.
// Nothing here is saved; the project is saved separately after the frames are checked.
// =====================================================================
(function () {
  var ROOTP = "<project>";
  var LOGF = new File(ROOTP + "AE/scripts/broll_pass_log.txt");
  LOGF.open("w"); LOGF.close();
  function lg(s) { LOGF.open("a"); LOGF.encoding = "UTF-8"; LOGF.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); LOGF.close(); }
  var TAG = "v3 review pass", FUMBLE = 67 / 24;       // 396.56 -> 399.352, in the silence before the clean restart

  app.beginUndoGroup("EP1 review pass — fumble, clipped words, b-roll");
  try { run(); } catch (err) { var m = "?"; try { m = "line " + String(err.line) + ": " + String(err.message); } catch (x) {} lg("FATAL " + m); }
  app.endUndoGroup();

  function run() {
    var main = null, brF = null, k, i;
    for (k = 1; k <= app.project.numItems; k++) {
      var it = app.project.item(k);
      if (it instanceof CompItem && it.id === 10) main = it;
      if (it instanceof FolderItem && /^B-ROLL/.test(it.name)) brF = it;
    }
    if (!main) { lg("main comp not found"); return; }
    for (i = 1; i <= main.numLayers; i++) if (main.layer(i).comment == TAG) { lg("already applied: nothing done"); return; }
    function find(re, inAt) {
      for (var n = 1; n <= main.numLayers; n++) {
        var l = main.layer(n);
        if (re.test(l.name) && Math.abs(l.inPoint - inAt) < 0.01) return l;
      }
      throw new Error("layer moved or missing: " + re + " at " + inAt);
    }
    // every target is looked up first, so a cut that has moved stops the pass before anything changes
    var a83 = find(/^A\s+253\.84/, 155.333), a84 = find(/^A\s+262\.52/, 156.375);
    var a61 = find(/^A\s+98\.55/, 45.375), a62 = find(/^A\s+106\.55/, 50.083);
    var a96 = find(/^A\s+396\.56/, 231.875);
    var callS = find(/^SCN .*Call sheet .*Marcos/, 41.333), mon = find(/^SCN .*Crew .*Monday$/, 60.542), tue = find(/^SCN .*Crew .*Tuesday$/, 77.25);
    var street = find(/^SCN .*Street parking/, 184.042), four4 = find(/^SCN .*Four things, 2.4$/, 191.375);
    var grade01 = null;
    for (i = 1; i <= main.numLayers; i++) if (/^GRADE 01/.test(main.layer(i).name)) grade01 = main.layer(i);
    if (!grade01) throw new Error("GRADE 01 not found");
    var oldDur = main.duration;

    // ---- b-roll times all sit before the fumble, so they are placed first
    function addB(rel, srcIn, a, b, nm) {
      var f = new File(ROOTP + rel), item = null, q;
      for (q = 1; q <= app.project.numItems; q++) { var fi = app.project.item(q); if (fi instanceof FootageItem && fi.file && fi.file.fsName == f.fsName) item = fi; }
      if (!item) { item = app.project.importFile(new ImportOptions(f)); if (brF) item.parentFolder = brF; }
      var L = main.layers.add(item);
      L.name = nm; L.comment = TAG; L.label = 9; L.audioEnabled = false;
      L.startTime = a - srcIn; L.inPoint = a; L.outPoint = b;
      var S = L.property("ADBE Transform Group").property("ADBE Scale");
      S.setValueAtTime(a, [50, 50, 100]); S.setValueAtTime(b - 1 / 24, [51.5, 51.5, 100]);
      for (q = 1; q <= S.numKeys; q++) {
        var ei = [new KeyframeEase(0, 85), new KeyframeEase(0, 85), new KeyframeEase(0, 85)], eo = [new KeyframeEase(0, 40), new KeyframeEase(0, 40), new KeyframeEase(0, 40)];
        S.setInterpolationTypeAtKey(q, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
        S.setTemporalEaseAtKey(q, ei, eo);
      }
      L.moveAfter(grade01);
      lg("b-roll " + a.toFixed(3) + "-" + b.toFixed(3) + "  src " + srcIn + "  " + nm + "  (" + item.width + "x" + item.height + ")");
    }
    function split(L, a, b) { var D = L.duplicate(); L.outPoint = a; D.inPoint = b; return D; }

    callS.outPoint = 43.75;
    addB("BTS Footage/C0161.MP4", 12.0, 43.75, 45.375, "B  hands on the grid \u2014 every call on set went through him");
    mon.outPoint = 65.375;
    var tue2 = split(tue, 79.75, 81.75); tue2.outPoint = 85.9167;
    addB("BTS/BTS_CARD 02/PRIVATE/M4ROOT/CLIP/C1211.MP4", 17.5, 79.75, 81.75, "B  hands on the camera \u2014 ran camera, audio and teleprompter");
    split(street, 186.125, 188.0);
    addB("BTS/BTS_CARD 02/PRIVATE/M4ROOT/CLIP/C1085.MP4", 5.0, 186.125, 188.0, "B  crew at the kerb \u2014 someone has to know that before the crew");
    four4.inPoint = 194.25;
    addB("BTS Footage/C0227.MP4", 3.0, 191.375, 194.25, "B  hands typing \u2014 the call time goes to everyone, in writing");

    // ---- clipped words
    a84.inPoint = 156.375 - 4 / 24;                    // under a83, which stays on top: picture unchanged, sound opens on "be-"
    if (a84.index < a83.index) a84.moveAfter(a83);
    a62.inPoint = 50.0833 + 5 / 24; a61.outPoint = a62.inPoint;
    lg("clipped words: 84 in " + a84.inPoint.toFixed(3) + ", 62 in " + a62.inPoint.toFixed(3));

    // ---- the fumble: head of a96 closes by FUMBLE, then everything after it ripples back
    var cut = 231.875, moved = 0, whole = [];
    a96.startTime = a96.startTime - FUMBLE;
    a96.inPoint = cut;
    a96.name = "A  399.35  The biggest mistake\u2026 Everyone has to be on the same page.";
    for (i = 1; i <= main.numLayers; i++) {
      var Lx = main.layer(i);
      if (Lx === a96) continue;
      if (Lx.inPoint >= cut - 0.001) { Lx.startTime = Lx.startTime - FUMBLE; moved++; }
      else if (Lx.outPoint >= oldDur - 0.5 / 24) whole.push(Lx);
    }
    var END = oldDur - FUMBLE;
    main.duration = END;
    for (i = 0; i < whole.length; i++) whole[i].outPoint = END;
    main.workAreaStart = 0; main.workAreaDuration = END;
    lg("fumble: " + FUMBLE.toFixed(3) + " s out at " + cut + "; " + moved + " layers rippled; " + whole.length + " whole-comp layers; comp " + oldDur.toFixed(3) + " -> " + END.toFixed(3));
    a96.comment = a96.comment;
    // the marker that says this pass ran (and stops it running twice)
    a62.comment = TAG;
    lg("done \u2014 not saved");
  }
})();
