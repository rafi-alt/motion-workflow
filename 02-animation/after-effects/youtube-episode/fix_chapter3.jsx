// Chapter 03 = the user's own Chapter 01 card, exactly, with the Chapter 03 words (same as Chapter 02).
// Replaces the earlier build_min3 version (TextEvo switched off + a mask reveal + re-keyed light), which was not
// the user's animation. The card's slot is longer (3.79 s, it sits over "…I close four things"), so the comp is
// lengthened and the two drifts that run to the comp's end carry on to the cut instead of freezing:
//   - ATMOS position (constant speed) is extended at the same speed;
//   - the CROSSHAIR null and the light form's shape keep their ease, spread to the new end.
// Nothing else is touched. Old comp -> ARCHIVE, renamed. One undo group, no save.
(function () {
  var LOG = new File("<project>");
  function lg(s) { LOG.open("a"); LOG.encoding = "UTF-8"; LOG.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); LOG.close(); }
  LOG.open("w"); LOG.close();
  app.beginUndoGroup("Chapter 03 = user's chapter card");
  try {
    var ch1 = null, old = null, main = null, arch = null, k, i;
    for (k = 1; k <= app.project.numItems; k++) {
      var it = app.project.item(k);
      if (it instanceof CompItem && it.comment == "v2 timeline" && it.name.indexOf("SCN — Chapter 01") == 0) ch1 = it;
      if (it instanceof CompItem && it.comment == "v2 min3" && it.name.indexOf("SCN — Chapter 03") == 0) old = it;
      if (it instanceof CompItem && it.name == "EP1 — MAIN (first minute)") main = it;
      if (it instanceof FolderItem && /ARCHIVE/i.test(it.name)) arch = it;
    }
    if (!ch1 || !old || !main) { lg("missing: ch1 " + !!ch1 + " old ch3 " + !!old + " main " + !!main); return; }
    var dur = old.duration, name3 = old.name, fold3 = old.parentFolder;
    var c = ch1.duplicate();
    c.name = name3; c.parentFolder = fold3; c.comment = "v2 min3";
    function setText(l, s) { var p = l.property("ADBE Text Properties").property("ADBE Text Document"), td = p.value; td.text = s; p.setValue(td); }
    setText(c.layer("INDEX"), "CHAPTER 03");
    setText(c.layer("TITLE"), "FOUR THINGS.\rBEFORE CALL TIME.");
    var oldD = c.duration;
    c.duration = dur;
    for (i = 1; i <= c.numLayers; i++) if (c.layer(i).outPoint >= oldD - 0.05) c.layer(i).outPoint = dur;

    // move a property's last key (sitting at the old end) to the new end, keeping its interpolation and ease
    function moveLast(q, v) {
      var n = q.numKeys; if (!n || Math.abs(q.keyTime(n) - oldD) > 0.02) return false;
      var val = (v !== undefined) ? v : q.keyValue(n);
      var inT = q.keyInInterpolationType(n), outT = q.keyOutInterpolationType(n);
      var inE = q.keyInTemporalEase(n), outE = q.keyOutTemporalEase(n), sp = null;
      try { if (q.isSpatial) sp = [q.keyInSpatialTangent(n), q.keyOutSpatialTangent(n)]; } catch (e) {}
      q.removeKey(n);
      var idx = q.addKey(dur);
      q.setValueAtKey(idx, val);
      q.setInterpolationTypeAtKey(idx, inT, outT);
      q.setTemporalEaseAtKey(idx, inE, outE);
      if (sp) try { q.setSpatialTangentsAtKey(idx, sp[0], sp[1]); } catch (e) {}
      return true;
    }
    var nul = c.layer("Null 31"), atm = c.layer("ATMOS — grainy light form"), moved = [];
    var np = nul.property("ADBE Transform Group").property("ADBE Position");
    if (np.dimensionsSeparated) {
      if (moveLast(nul.property("ADBE Transform Group").property("ADBE Position_0"))) moved.push("null X");
      if (moveLast(nul.property("ADBE Transform Group").property("ADBE Position_1"))) moved.push("null Y");
    } else if (moveLast(np)) moved.push("null");
    var ap = atm.property("ADBE Transform Group").property("ADBE Position");
    if (ap.numKeys == 2) {
      var a0 = ap.keyValue(1), a1 = ap.keyValue(2), t0 = ap.keyTime(1), f = (dur - t0) / (ap.keyTime(2) - t0);
      if (moveLast(ap, [a0[0] + (a1[0] - a0[0]) * f, a0[1] + (a1[1] - a0[1]) * f, a0.length > 2 ? a0[2] : 0])) moved.push("light position (same speed)");
    }
    var shp = atm.property("ADBE Root Vectors Group").property("form").property("ADBE Vectors Group").property("ADBE Vector Shape - Group").property("ADBE Vector Shape");
    if (moveLast(shp)) moved.push("light shape");

    var n = 0;
    for (i = 1; i <= main.numLayers; i++) if (main.layer(i).source == old) { main.layer(i).replaceSource(c, false); n++; }
    old.name = name3 + " (reveal version, replaced)"; old.comment = "v2 replaced";
    if (arch) old.parentFolder = arch;
    lg("chapter 03 = copy of " + ch1.name + "; " + oldD.toFixed(3) + " -> " + dur.toFixed(3) + " s; carried to the cut: " + moved.join(", ") + "; swapped in " + n + " MAIN layer(s); old comp archived");
  } catch (err) { lg("ERROR line " + err.line + ": " + err.message); }
  finally { app.endUndoGroup(); }
  lg("done — not saved");
})();
