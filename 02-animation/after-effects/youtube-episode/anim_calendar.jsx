// Animates ONLY "SCN — Calendar · Oct 12–13" (the user asked for this one comp).
// Inside that comp it adds: one zoom null, text reveal animators, one clip mask on DATE, and keyframes.
// It touches no other comp (the card's slide-up in MAIN is the user's and stays as it is), does not save, does not render.
// It refuses to run if the comp already has keyframes (the user's own animation) or in a windowless AE.
//
// Timing, in this comp's frames at 24 fps (MAIN 14.333 s = frame 0; the user's card slide lands at frame 30):
//   VO  "Monday" 8 · "and Tuesday" 16–29 · "Two different companies" 33–60 · "two different clients" 65–84 · cut 83
//   DATE 12–13      rises out from behind its baseline, per character   6 → 36   G6 (big reveal, 30 frames)
//   OCTOBER / 2026 / Mon — Tue / SAN FRANCISCO   rise, un-blur, fade    12 → 42  G1
//   M T W T F S S   rise + fade, one frame apart                       8 → 28   G3
//   dots 1–11       pop in, reading order, one frame apart             10 → 32  G3
//   12, 13 (orange) pop in on "Tuesday"                                 22, 26   G3
//   rings 14–31     pop in, one frame apart                            32 → 61  G3
//   exit            content pulls out 100 → 93, accelerating into the cut,
//                   so it carries on into the A-roll's pull-out (60 → 50) after the cut   40 → 83  G2
$.evalFile(new File("<project>"));
(function () {
  var LOGF = new File("<project>");
  function lg(s) { LOGF.open("a"); LOGF.encoding = "UTF-8"; LOGF.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); LOGF.close(); }
  var hasUI = false;
  try { hasUI = (app.activeViewer != null) || (app.project.activeItem != null); } catch (e0) {}
  if (!hasUI) { lg("skipped: no open viewer (not the user's window)"); return; }

  var comp = null, k, i;
  for (k = 1; k <= app.project.numItems; k++) {
    var it = app.project.item(k);
    if (it instanceof CompItem && it.comment == "v2 timeline" && it.name.indexOf("SCN — Calendar") == 0) comp = it;
  }
  if (!comp) { lg("calendar comp not found"); return; }

  // never overwrite animation the user has already made in here
  var found = [];
  function scan(pg, path) {
    for (var q = 1; q <= pg.numProperties; q++) {
      var p = pg.property(q);
      if (!p) continue;
      if (p.propertyType == PropertyType.PROPERTY) { if (p.numKeys > 0) found.push(path + "/" + p.name); }
      else scan(p, path + "/" + p.name);
    }
  }
  for (i = 1; i <= comp.numLayers; i++) scan(comp.layer(i), comp.layer(i).name);
  if (found.length) { lg("comp already has keyframes, nothing changed: " + found.join(" | ")); return; }
  lg("comp: " + comp.name);

  app.beginUndoGroup("Animate Calendar");
  try {
    comp.frameRate = FR;
    comp.motionBlur = true;
    lg("frame rate " + comp.frameRate);

    // zoom null: anchor = position = frame centre, so children keep their values and scale around the centre
    var cam = comp.layers.addNull();
    cam.name = "CAM — Zoom (exit pull-out)"; cam.label = 11;
    ANC(cam).setValue([comp.width / 2, comp.height / 2, 0]);
    POS(cam).setValue([comp.width / 2, comp.height / 2, 0]);
    cam.moveAfter(comp.layer("FINISH grain"));
    var heads = [], dots = {};
    for (i = 1; i <= comp.numLayers; i++) {
      var L = comp.layer(i);
      if (L == cam || /^(BG|FINISH)/.test(L.name)) continue;
      L.parent = cam;
      try { L.motionBlur = true; } catch (e1) {}
      if (/^DAY \d/.test(L.name)) heads.push(L);
      if (/^DOTS before/.test(L.name)) dots.before = L;
      if (/^DOTS shoot/.test(L.name)) dots.shoot = L;
      if (/^DOTS after/.test(L.name)) dots.after = L;
    }
    ak(SCL(cam), [[40, [100, 100, 100]], [83, [93, 93, 100]]], "G2");
    lg("CAM: 100 -> 93, frames 40 -> 83, G2");

    // DATE: characters rise out from behind the baseline (clip mask in layer space; the layer itself does not move)
    var date = comp.layer("DATE");
    var r = date.sourceRectAtTime(0, false);
    var m = addMask(date, "CLIP — baseline", 0);
    m.property("ADBE Mask Shape").setValue(rectShape(r.left - 60, r.top - 80, r.left + r.width + 60, r.top + r.height + 6));
    textRise(date, 6, 36, "G6", 1, Math.round(r.height + 30), 40);
    lg("DATE: rise " + Math.round(r.height + 30) + " px behind baseline, 6 -> 36, G6");

    var TXT = [["MONTH", 12, 30, 28], ["YEAR", 15, 33, 28], ["WEEKDAYS", 18, 38, 28], ["PLACE", 22, 42, 20]];
    for (i = 0; i < TXT.length; i++) {
      textRise(comp.layer(TXT[i][0]), TXT[i][1], TXT[i][2], "G1", 1, TXT[i][3], 40);
      lg(TXT[i][0] + ": " + TXT[i][1] + " -> " + TXT[i][2] + ", G1");
    }

    // weekday letters, left to right
    heads.sort(function (a, b) { return POS(a).value[0] - POS(b).value[0]; });
    for (i = 0; i < heads.length; i++) {
      var f0 = 8 + i, p = POS(heads[i]).value;
      ak(POS(heads[i]), [[f0, [p[0], p[1] + 20, p[2]]], [f0 + 14, [p[0], p[1], p[2]]]], "G3");
      ak(OPA(heads[i]), [[f0, 0], [f0 + 10, 100]], "G1");
    }
    lg("weekday letters: " + heads.length + ", from frame 8");

    // dots: every ellipse grows from 0 to its own size, in reading order (row, then column)
    function ellipses(layer) {
      var g = layer.property("ADBE Root Vectors Group").property(1).property("ADBE Vectors Group"), out = [];
      for (var q = 1; q <= g.numProperties; q++) if (g.property(q).matchName == "ADBE Vector Shape - Ellipse") out.push(g.property(q));
      out.sort(function (a, b) {
        var pa = a.property("ADBE Vector Ellipse Position").value, pb = b.property("ADBE Vector Ellipse Position").value;
        return Math.abs(pa[1] - pb[1]) > 1 ? pa[1] - pb[1] : pa[0] - pb[0];
      });
      return out;
    }
    function pop(layer, starts, dur) {
      var e = ellipses(layer);
      for (var q = 0; q < e.length; q++) {
        var sz = e[q].property("ADBE Vector Ellipse Size"), v = sz.value;
        ak(sz, [[starts(q), [0, 0]], [starts(q) + dur, [v[0], v[1]]]], "G3");
      }
      return e.length;
    }
    lg("dots 1–11: " + pop(dots.before, function (q) { return 10 + q; }, 12));
    lg("dots 12–13: " + pop(dots.shoot, function (q) { return [22, 26][q]; }, 16));
    lg("rings 14–31: " + pop(dots.after, function (q) { return 32 + q; }, 12));
    lg("done — not saved");
  } catch (err) { var msg = "?"; try { msg = "line " + String(err.line) + ": " + String(err.message); } catch (x) {} lg("ERROR " + msg); }
  app.endUndoGroup();
})();
