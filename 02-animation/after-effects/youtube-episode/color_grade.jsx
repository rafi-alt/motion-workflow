// EP1 colour pass: every B-roll clip is matched into the A-roll's log range, then one look runs over all footage.
// Graphics sit above the grade layers and stay as they are. Safe to re-run.
(function () {
  var LOGF = new File("<project>");
  LOGF.open("w"); LOGF.close();
  function lg(s) { LOGF.open("a"); LOGF.encoding = "UTF-8"; LOGF.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); LOGF.close(); }
  var ROOT = "<project>";
  var MATCH = {
    C0133: {ib: 0.203, iw: 0.697, g: 1.489, wb: [1.001, 0.997, 1.030]},
    C0165: {ib: 0.131, iw: 0.767, g: 1.217, wb: [1.003, 0.999, 0.999]},
    C0227: {ib: 0.190, iw: 0.731, g: 0.919, wb: [0.975, 1.001, 1.070]},
    C0246: {ib: 0.134, iw: 0.806, g: 1.401, wb: [0.989, 1.001, 1.022]},
    C1085: {ib: 0.110, iw: 0.571, g: 1.136, wb: [0.999, 1.000, 0.998]},
    C1173: {ib: 0.153, iw: 0.620, g: 0.594, wb: [0.998, 1.000, 1.005]},
    C1184: {ib: 0.098, iw: 0.550, g: 0.862, wb: [0.991, 1.002, 1.002]},
    C1200: {ib: 0.116, iw: 0.542, g: 0.533, wb: [0.991, 1.001, 1.013]},
    C1208: {ib: 0.104, iw: 0.529, g: 1.221, wb: [0.984, 1.003, 1.017]},
    C1209: {ib: 0.112, iw: 0.595, g: 1.261, wb: [0.996, 1.001, 1.004]},
    C1211: {ib: 0.117, iw: 0.573, g: 0.923, wb: [0.991, 1.002, 1.009]},
    C1222: {ib: 0.094, iw: 0.631, g: 2.115, wb: [0.969, 1.009, 1.007]},
    C1231: {ib: 0.103, iw: 0.875, g: 1.462, wb: [0.992, 1.002, 1.009]}
  };
  var OB = 0.315, OW = 0.72;
  var G01 = {"Contrast": 24, "Highlights": -36, "Shadows": 8, "Whites": 2, "Blacks": -6, "Saturation": 120}, G02 = {"Temperature": 4, "Tint": -3, "Faded Film": 4, "Vibrance": 8, "SatLook": 92, "Amount": -1.2, "Midpoint": 42, "Feather": 72}, CB = [-8, -1, 9, 3, 0, -3, 6, 2, -7], GRAIN = 1.6;

  function lum(fx, name, v, nth) {
    var hit = 0, i;
    for (i = 1; i <= fx.numProperties; i++) if (fx.property(i).name === name && ++hit === (nth || 1)) { fx.property(i).setValue(v); return; }
    throw new Error("no Lumetri property " + name);
  }
  function findFootage(name) { for (var i = 1; i <= app.project.numItems; i++) if (app.project.item(i) instanceof FootageItem && app.project.item(i).name === name) return app.project.item(i); return null; }

  app.beginUndoGroup("EP1 colour grade");
  try {
    var main = null, k;
    for (k = 1; k <= app.project.numItems; k++) if (app.project.item(k) instanceof CompItem && app.project.item(k).id === 10) main = app.project.item(k);

    // swap the grid shot: it showed the side of a head. Hand on the camera instead.
    for (k = 1; k <= main.numLayers; k++) {
      var g = main.layer(k);
      if (/^B\s/.test(g.name) && g.source.name === "C0161.MP4") {
        var old = g.source, it = findFootage("C1173.MP4");
        if (!it) {
          it = app.project.importFile(new ImportOptions(new File(ROOT + "BTS/BTS_CARD 02/PRIVATE/M4ROOT/CLIP/C1173.MP4")));
          it.parentFolder = old.parentFolder;
        }
        var a = g.inPoint, e = g.outPoint, S = g.property("ADBE Transform Group").property("ADBE Scale"), q;
        g.replaceSource(it, false);
        while (S.numKeys) S.removeKey(1);
        g.startTime = a - 20.25; g.inPoint = a; g.outPoint = e;
        S.setValueAtTime(a, [50, 50, 100]); S.setValueAtTime(e - 1 / 24, [51.5, 51.5, 100]);
        for (q = 1; q <= S.numKeys; q++) {
          S.setInterpolationTypeAtKey(q, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
          S.setTemporalEaseAtKey(q, [new KeyframeEase(0, 85), new KeyframeEase(0, 85), new KeyframeEase(0, 85)], [new KeyframeEase(0, 40), new KeyframeEase(0, 40), new KeyframeEase(0, 40)]);
        }
        g.name = "B  hand on the camera — every call on set went through him";
        g.audioEnabled = false;
        lg("swapped to C1173: " + g.inPoint.toFixed(3) + "-" + g.outPoint.toFixed(3) + " src 20.25");
      }
    }

    // match
    var done = 0;
    for (k = 1; k <= main.numLayers; k++) {
      var L = main.layer(k);
      if (!/^B\s/.test(L.name)) continue;
      var n = L.source.name.replace(".MP4", ""), m = MATCH[n];
      if (!m) { lg("NO MATCH for " + n); continue; }
      var fx = L.property("ADBE Effect Parade"), i;
      for (i = fx.numProperties; i >= 1; i--) if (/^MATCH/.test(fx.property(i).name)) fx.property(i).remove();
      var wb = fx.addProperty("ADBE Pro Levels2");
      wb.name = "MATCH — neutral (white balance)";
      wb.property("ADBE Pro Levels2-0013").setValue(m.wb[0]);
      wb.property("ADBE Pro Levels2-0020").setValue(m.wb[1]);
      wb.property("ADBE Pro Levels2-0027").setValue(m.wb[2]);
      var lv = fx.addProperty("ADBE Easy Levels2");
      lv.name = "MATCH — exposure and range";
      lv.property("ADBE Easy Levels2-0003").setValue(m.ib);
      lv.property("ADBE Easy Levels2-0004").setValue(m.iw);
      lv.property("ADBE Easy Levels2-0005").setValue(m.g);
      lv.property("ADBE Easy Levels2-0006").setValue(OB);
      lv.property("ADBE Easy Levels2-0007").setValue(OW);
      done++;
    }
    lg("matched " + done + " B-roll layers");

    // look
    var g1, g2, gr;
    for (k = 1; k <= main.numLayers; k++) {
      if (/^GRADE 01/.test(main.layer(k).name)) g1 = main.layer(k);
      if (/^GRADE 02/.test(main.layer(k).name)) g2 = main.layer(k);
      if (/^FINISH/.test(main.layer(k).name)) gr = main.layer(k);
    }
    var t = g1.property("ADBE Effect Parade").property(2);
    lum(t, "Contrast", G01.Contrast); lum(t, "Highlights", G01.Highlights); lum(t, "Shadows", G01.Shadows);
    lum(t, "Whites", G01.Whites); lum(t, "Blacks", G01.Blacks); lum(t, "Saturation", G01.Saturation);
    var fx2 = g2.property("ADBE Effect Parade"), look = fx2.property(1);
    lum(look, "Temperature", G02.Temperature); lum(look, "Tint", G02.Tint); lum(look, "Faded Film", G02["Faded Film"]);
    lum(look, "Vibrance", G02.Vibrance); lum(look, "Saturation", G02.SatLook, 2);
    lum(look, "Amount", G02.Amount); lum(look, "Midpoint", G02.Midpoint); lum(look, "Feather", G02.Feather);
    var cb = null;
    for (k = 1; k <= fx2.numProperties; k++) if (fx2.property(k).matchName === "ADBE Color Balance 2") cb = fx2.property(k);
    if (!cb) { cb = fx2.addProperty("ADBE Color Balance 2"); cb.name = "Split — teal shadows, warm highlights"; }
    for (k = 1; k <= 9; k++) cb.property(k).setValue(CB[k - 1]);
    cb.property(10).setValue(1);
    gr.property("ADBE Effect Parade").property(1).property("ADBE Noise-0001").setValue(GRAIN);
    gr.enabled = true;
    // grain is part of the footage grade: it sits under every graphic, so motion graphics stay untouched
    gr.moveBefore(g2);
    lg("grain #" + gr.index + ", GRADE 02 #" + g2.index + ", GRADE 01 #" + g1.index);
    lg("look set — done");
  } catch (err) { lg("FATAL line " + err.line + ": " + err.message); }
  app.endUndoGroup();
})();
