// Animates the scene comps that were still static: Diagram, Call sheet, List. Chapter 02 becomes an exact copy of
// the user's own Chapter 01 animation with the Chapter 02 words. Also re-times the Calendar exit to its new cut.
// Every part is its own undo step and skips itself if that comp already has keyframes. Nothing is saved or rendered.
// Lower third is left alone (its layer is switched off in MAIN).
//
// Cuts read from MAIN (24 fps) and the A-roll moves around them:
//   Diagram    33.708–39.542 (140 f)  before: slow push-in · after: slow push-in      -> push in G3, then drift in
//   Call sheet 41.333–47.042 (137 f)  card slides up like the Calendar · exit pushes in on "The Host",
//                                     accelerating (G2) straight into the List
//   List       47.042–51.750 (113 f)  enters still pushing in (G3), lines type on with the VO · after: slow push-in -> drift
//   Calendar   now ends at 18.125 -> the exit pull-out moves to end on that cut (the next A-roll pulls out 57 -> 50)
$.evalFile(new File("<project>"));
CURVE.LIN = [0.3333, 0.3333, 0.6667, 0.6667];

(function () {
  var LOGF = new File("<project>");
  function lg(s) { LOGF.open("a"); LOGF.encoding = "UTF-8"; LOGF.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); LOGF.close(); }
  var hasUI = false;
  try { hasUI = (app.activeViewer != null) || (app.project.activeItem != null); } catch (e0) {}
  if (!hasUI) { lg("skipped: no open viewer (not the user's window)"); return; }

  var main = null, k;
  for (k = 1; k <= app.project.numItems; k++) {
    var it = app.project.item(k);
    if (it instanceof CompItem && it.name == "EP1 — MAIN (first minute)") main = it;
  }
  function findComp(prefix) {
    for (var q = 1; q <= app.project.numItems; q++) {
      var c = app.project.item(q);
      if (c instanceof CompItem && c.comment == "v2 timeline" && c.name.indexOf(prefix) == 0) return c;
    }
    return null;
  }
  function keyed(comp) {
    var out = [];
    function scan(pg, path) {
      for (var q = 1; q <= pg.numProperties; q++) {
        var p = pg.property(q);
        if (!p) continue;
        if (p.propertyType == PropertyType.PROPERTY) { if (p.numKeys > 0) out.push(path + "/" + p.name); }
        else scan(p, path + "/" + p.name);
      }
    }
    for (var i = 1; i <= comp.numLayers; i++) scan(comp.layer(i), comp.layer(i).name);
    return out;
  }
  function run(label, fn) {
    app.beginUndoGroup(label);
    try { fn(); } catch (err) { var m = "?"; try { m = "line " + String(err.line) + ": " + String(err.message); } catch (x) {} lg(label + " — ERROR " + m); }
    app.endUndoGroup();
  }

  // ---------- helpers ----------
  function rigNull(c, name, x, y) {            // anchor = position, so children keep their values
    var n = c.layers.addNull(); n.name = name; n.label = 11;
    ANC(n).setValue([x, y, 0]); POS(n).setValue([x, y, 0]);
    var top = null; try { top = c.layer("FINISH grain"); } catch (e) {}
    if (top) n.moveAfter(top);
    return n;
  }
  function parentAll(c, parent, skip) {
    for (var i = 1; i <= c.numLayers; i++) {
      var L = c.layer(i);
      if (L == parent || /^(BG|FINISH|CAM —|CARD rig)/.test(L.name)) continue;
      if (skip && skip.test(L.name)) continue;
      L.parent = parent;
      try { L.motionBlur = true; } catch (e) {}
    }
  }
  function G(layer, nm) { return layer.property("ADBE Root Vectors Group").property(nm); }
  function G1st(layer) { return layer.property("ADBE Root Vectors Group").property(1); }
  // Trim Paths placed right under the group's path, so the stroke draws the trimmed path
  function trim(group, which, keys, curve) {
    var v = group.property("ADBE Vectors Group");
    var last = 0;
    for (var q = 1; q <= v.numProperties; q++) if (/^ADBE Vector Shape/.test(v.property(q).matchName)) last = q;
    var t = v.addProperty("ADBE Vector Filter - Trim");
    t.moveTo(last + 1);
    t = v.property(last + 1);
    ak(t.property(which == "start" ? "ADBE Vector Trim Start" : "ADBE Vector Trim End"), keys, curve);
    return t;
  }
  function drawOn(group, f0, f1, curve) { return trim(group, "end", [[f0, 0], [f1, 100]], curve); }
  function drawBack(group, f0, f1, curve) { return trim(group, "start", [[f0, 100], [f1, 0]], curve); }   // grows from the path's end
  function pop(layer, f0, dur) { ak(SCL(layer), [[f0, [0, 0, 100]], [f0 + dur, [100, 100, 100]]], "G3"); }
  function fadeIn(layer, f0, f1) { ak(OPA(layer), [[f0, 0], [f1, OPA(layer).value]], "G1"); }
  function rise(c, nm, f0, f1, px) { textRise(c.layer(nm), f0, f1, "G1", 1, px || 20, 40); }
  // characters rise out from behind the text's own baseline (mask in layer space)
  function baselineRise(layer, f0, f1, curve) {
    var r = layer.sourceRectAtTime(0, false);
    var m = addMask(layer, "CLIP — baseline", 0);
    m.property("ADBE Mask Shape").setValue(rectShape(r.left - 60, r.top - 80, r.left + r.width + 60, r.top + r.height + 6));
    textRise(layer, f0, f1, curve, 1, Math.round(r.height + 30), 40);
  }
  // typewriter: characters switch on left to right
  function typeOn(layer, f0, f1) {
    var an = layer.property("ADBE Text Properties").property("ADBE Text Animators").addProperty("ADBE Text Animator");
    an.name = "REVEAL — type on";
    an.property("ADBE Text Animator Properties").addProperty("ADBE Text Opacity").setValue(0);
    var sel = an.property("ADBE Text Selectors").addProperty("ADBE Text Selector");
    ak(sel.property("ADBE Text Percent Start"), [[f0, 0], [f1, 100]], "LIN");
  }
  function ready(prefix) {
    var c = findComp(prefix);
    if (!c) { lg(prefix + ": comp not found"); return null; }
    var kk = keyed(c);
    if (kk.length) { lg(c.name + ": already has keyframes, left alone (" + kk.length + ")"); return null; }
    c.frameRate = FR; c.motionBlur = true;
    return c;
  }

  // ---------- Chapter 02 = the user's Chapter 01, with the Chapter 02 words ----------
  run("Chapter 02 = copy of Chapter 01 animation", function () {
    var ch1 = findComp("SCN — Chapter 01"), ch2 = findComp("SCN — Chapter 02");
    if (!ch1 || !ch2) { lg("chapter comps not found"); return; }
    if (keyed(ch2).length) { lg("Chapter 02 already has keyframes, left alone"); return; }
    var name2 = ch2.name, folder2 = ch2.parentFolder;
    var title2 = ch2.layer("TITLE").property("ADBE Text Properties").property("ADBE Text Document").value.text;
    var index2 = ch2.layer("INDEX").property("ADBE Text Properties").property("ADBE Text Document").value.text;
    var dup = ch1.duplicate();
    ch2.name = name2 + " (static board, replaced)"; ch2.comment = "v2 replaced";
    for (var q = 1; q <= app.project.numItems; q++) {
      var f = app.project.item(q);
      if (f instanceof FolderItem && /ARCHIVE/i.test(f.name)) { ch2.parentFolder = f; break; }
    }
    dup.name = name2; dup.comment = "v2 timeline"; dup.parentFolder = folder2;
    function setText(layer, s) {
      var p = layer.property("ADBE Text Properties").property("ADBE Text Document"), td = p.value;
      td.text = s; p.setValue(td);
    }
    setText(dup.layer("TITLE"), title2);
    setText(dup.layer("INDEX"), index2);
    var users = ch2.usedIn, n = 0;
    for (var u = 0; u < users.length; u++)
      for (var i = 1; i <= users[u].numLayers; i++)
        if (users[u].layer(i).source == ch2) { users[u].layer(i).replaceSource(dup, false); n++; }
    lg("Chapter 02: duplicated Chapter 01 (keys, TextEvo, null, rule links), words set, swapped in " + n + " layer(s); old static comp renamed");
  });

  // ---------- Calendar: exit pull-out ends on the new cut ----------
  run("Calendar exit to new cut", function () {
    var cal = findComp("SCN — Calendar"); if (!cal) return;
    var cam = null; try { cam = cal.layer("CAM — Zoom (exit pull-out)"); } catch (e) {}
    if (!cam) { lg("Calendar: CAM null not found"); return; }
    var sp = SCL(cam), ml = null;
    for (var i = 1; i <= main.numLayers; i++) if (main.layer(i).source == cal) ml = main.layer(i);
    var fEnd = Math.round((ml.outPoint - ml.startTime) * FR);
    if (sp.numKeys != 2 || Math.round(sp.keyTime(1) * FR) != 40 || Math.round(sp.keyTime(2) * FR) != 83) { lg("Calendar: CAM keys were changed by hand, left alone"); return; }
    if (fEnd == 83) { lg("Calendar: cut unchanged"); return; }
    clearKeys(sp);
    ak(sp, [[fEnd - 43, [100, 100, 100]], [fEnd, [93, 93, 100]]], "G2");
    lg("Calendar: exit pull-out now " + (fEnd - 43) + " -> " + fEnd);
  });

  // ---------- Diagram: who is where ----------
  // VO (comp frames): local 13 · lead 26 · that you trust 32–42 · one person 63–69 · who owns everything 77–100 · outside the room 101–120
  run("Animate Diagram", function () {
    var c = ready("SCN — Diagram"); if (!c) return;
    var cam = rigNull(c, "CAM — Zoom", 960, 540);
    parentAll(c, cam);
    ak(SCL(cam), [[0, [94, 94, 100]], [30, [100, 100, 100]], [140, [102, 102, 100]]], ["G3", "LIN"]);
    fadeIn(c.layer("GRID 40px"), 0, 14);
    var cons = c.layer("CONSTRUCTION");
    drawOn(G(cons, "outer circle"), 2, 32, "G6");
    drawOn(G(cons, "axis"), 6, 30, "G5");
    drawOn(G(cons, "inner square"), 10, 34, "G6");
    drawOn(G(cons, "centre circle"), 14, 38, "G6");
    drawOn(G(c.layer("ROOM"), "room"), 8, 38, "G6");
    pop(c.layer("LEAD — dot"), 24, 12);                                   // "lead"
    pop(c.layer("CALLOUT end — lead"), 30, 10);
    drawBack(G(c.layer("CALLOUT — lead"), "leader"), 32, 50, "G5");      // leader grows from the dot out to the label
    rise(c, "LABEL — lead", 40, 56);
    // the producer travels the orange path, outside the room
    var pathL = c.layer("PRODUCER — path (outside the room)");
    var tr = drawOn(G(pathL, "path"), 66, 104, "G5");
    var dotL = c.layer("PRODUCER — dot");
    pop(dotL, 64, 10);
    POS(dotL).expression =
      'var L = thisComp.layer("' + pathL.name + '");\n' +
      'var g = L.content("path");\n' +
      'var t = clamp(g.content("' + tr.name + '").end / 100, 0.0001, 1);\n' +
      'var p = L.toComp(g.content(1).path.pointOnPath(t));\n' +
      'hasParent ? parent.fromComp(p) : p;';
    if (POS(dotL).expressionError) { lg("  producer dot expression: " + POS(dotL).expressionError + " — dot pops at the end instead"); POS(dotL).expression = ""; clearKeys(SCL(dotL)); pop(dotL, 100, 12); }
    pop(c.layer("CALLOUT end — producer"), 104, 10);
    drawBack(G(c.layer("CALLOUT — producer"), "leader"), 106, 122, "G5");
    rise(c, "LABEL — producer", 112, 128);
    lg("Diagram: done (" + c.frameRate + " fps)");
  });

  // ---------- Call sheet (RECREATION) ----------
  // VO: he's our DP 0 · he ran the set 17–30 · every call on set went through him 37–88 · I own the rest 99–114 · the money 124
  run("Animate Call sheet", function () {
    var c = ready("SCN — Call sheet"); if (!c) return;
    var cam = rigNull(c, "CAM — Zoom (push to the producer)", 544, 880);
    var rig = rigNull(c, "CARD rig — slide up", 960, 540);
    rig.parent = cam; rig.moveAfter(cam);
    parentAll(c, rig);
    ak(POS(rig), [[0, [960, 1540, 0]], [30, [960, 540, 0]]], "G3");
    ak(SCL(cam), [[100, [100, 100, 100]], [137, [120, 120, 100]]], "G2");   // accelerates into the cut to the List
    rise(c, "HEADER", 6, 22, 16);
    rise(c, "HEADER right", 8, 24, 16);                                     // RECREATION label is on screen from the start
    drawOn(G1st(c.layer("RULE head")), 6, 30, "G5");
    fadeIn(c.layer("TILE"), 6, 18);
    var dm = c.layer("TILE dot matrix"), root = dm.property("ADBE Root Vectors Group");
    for (var q = 1; q <= root.numProperties; q++)
      if (root.property(q).matchName == "ADBE Vector Filter - Repeater") { ak(root.property(q).property("ADBE Vector Repeater Copies"), [[10, 0], [28, 12]], "LIN"); break; }
    baselineRise(c.layer("NAME"), 8, 38, "G6");
    rise(c, "ROLE label", 16, 32, 16);
    rise(c, "ROLE", 18, 36);
    baselineRise(c.layer("DATE"), 12, 42, "G6");
    pop(c.layer("STATUS dot"), 30, 12);                                     // "he ran the set"
    rise(c, "STATUS", 32, 48, 16);
    rise(c, "DAY", 36, 52);
    rise(c, "CITY", 40, 56);
    drawOn(G1st(c.layer("RULE stats")), 46, 70, "G5");
    drawOn(G1st(c.layer("RULE stats divider")), 56, 76, "G5");
    rise(c, "STAT label 1", 54, 68, 16);
    rise(c, "STAT 1", 56, 74);
    rise(c, "STAT label 2", 62, 76, 16);
    rise(c, "STAT 2", 64, 82, 40);
    rise(c, "STAT label 3", 70, 84, 16);
    rise(c, "STAT 3", 72, 90, 40);
    lg("Call sheet: done (" + c.frameRate + " fps)");
  });

  // ---------- List: what the producer owns ----------
  // VO: the crew 0–3 · the insurance 12–14 · the paperwork 30 · and the call sheet 44–63 ("the money" was said just before the cut)
  run("Animate List", function () {
    var c = ready("SCN — List"); if (!c) return;
    var cam = rigNull(c, "CAM — Zoom", 960, 540);
    parentAll(c, cam);
    ak(SCL(cam), [[0, [90, 90, 100]], [30, [100, 100, 100]], [113, [102, 102, 100]]], ["G3", "LIN"]);
    typeOn(c.layer("HEAD"), 0, 10);
    typeOn(c.layer("META 1"), 4, 11);
    typeOn(c.layer("META 2"), 6, 14);
    typeOn(c.layer("COLUMN LABEL"), 8, 11);
    typeOn(c.layer("ITEM The money"), 6, 13);
    typeOn(c.layer("ITEM The crew"), 10, 16);
    typeOn(c.layer("ITEM The insurance"), 14, 22);
    typeOn(c.layer("ITEM The paperwork"), 29, 37);
    typeOn(c.layer("ITEM The call sheet"), 56, 65);
    lg("List: done (" + c.frameRate + " fps)");
  });
  lg("finished — not saved");
})();
