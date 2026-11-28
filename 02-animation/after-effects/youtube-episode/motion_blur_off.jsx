// EP1: no motion blur anywhere. Clears the comp switch and every layer switch, because the render template
// "On for Checked Layers" reads the layer switches even when the comp switch is off. Safe to re-run.
(function () {
  var LOGF = new File("<project>");
  LOGF.open("w"); LOGF.close();
  function lg(s) { LOGF.open("a"); LOGF.encoding = "UTF-8"; LOGF.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); LOGF.close(); }
  var BLUR_FX = /^(CC Force Motion Blur|ADBE OFMotionBlur|Pixel Motion Blur)$/;
  app.beginUndoGroup("EP1 motion blur off");
  try {
    var p = app.project, i, j, k, comps = 0, sw = 0, lay = 0, fxOff = 0, fail = 0;
    for (i = 1; i <= p.numItems; i++) {
      var c = p.item(i);
      if (!(c instanceof CompItem)) continue;
      comps++;
      if (c.motionBlur) { c.motionBlur = false; sw++; }
      for (j = 1; j <= c.numLayers; j++) {
        var L = c.layer(j), wasLocked = L.locked;
        try {
          if (wasLocked) L.locked = false;
          if (L.motionBlur) { L.motionBlur = false; lay++; }
          var fx = L.property("ADBE Effect Parade");
          if (fx) for (k = 1; k <= fx.numProperties; k++) {
            if (BLUR_FX.test(fx.property(k).matchName) && fx.property(k).enabled) { fx.property(k).enabled = false; fxOff++; lg("effect off: " + c.name + " / " + L.name + " / " + fx.property(k).name); }
          }
          if (wasLocked) L.locked = true;
        } catch (e1) { fail++; lg("could not change: " + c.name + " / " + L.name + " — " + e1.message); }
      }
    }
    lg(comps + " comps; comp switches off " + sw + "; layer switches off " + lay + "; blur effects off " + fxOff + "; failures " + fail);
    // audit
    var leftC = 0, leftL = 0;
    for (i = 1; i <= p.numItems; i++) {
      var a = p.item(i);
      if (!(a instanceof CompItem)) continue;
      if (a.motionBlur) leftC++;
      for (j = 1; j <= a.numLayers; j++) if (a.layer(j).motionBlur) leftL++;
    }
    lg("audit: comps still on " + leftC + ", layers still on " + leftL);
    lg("render queue items: " + p.renderQueue.numItems);
    for (i = 1; i <= p.renderQueue.numItems; i++) {
      var s = "?";
      try { s = p.renderQueue.item(i).getSetting("Motion Blur"); } catch (e2) {}
      lg("  queue " + i + " " + p.renderQueue.item(i).comp.name + " motion blur setting " + s);
    }
    lg("done");
  } catch (err) { lg("FATAL line " + err.line + ": " + err.message); }
  app.endUndoGroup();
})();
