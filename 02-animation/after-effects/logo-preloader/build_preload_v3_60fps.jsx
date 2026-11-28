// Bag Brand — website preload, 3 s, built from the gold-granite layered PSD.
// Idea (v3): the stone; two open hands (the crescents, hinged at their shared bottom tip) close on it in one clasp ("made to hold");
// light runs across the gold and ends on the setting; the word BRAND appears around it, so the held stone is the O;
// then the camera pulls back to reveal BAG &.
// Brand rules kept: letters never animate (the wordmark fades in whole and only ever scales with the camera);
// symbol parts move like jewellery and rest exactly in register; nothing is redrawn or recoloured.
// Re-running rebuilds from scratch into a new project.

(function () {
  var ROOT = "<project>";
  var PSD = ROOT + "logo/Bag Brand Logo Layers/logo/bag-brand-logo_layered_gold-granite.psd";
  var AEP = ROOT + "preload/AE/bag-brand_preload.aep";
  var LOG = new File(ROOT + "preload/AE/scripts/build_log.txt");
  function lg(s) { LOG.open("a"); LOG.encoding = "UTF-8"; LOG.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); LOG.close(); }
  LOG.open("w"); LOG.close();

  var FPS = 60, DUR = 3, W = 1920, H = 1080;
  function f(n) { return n / FPS; }

  // Geometry measured from the PSD (3992 x 411 canvas)
  var SYM = [3029, 205];          // stone centre = symbol centre
  var HINGE = [3029, 390];        // the crescents' shared bottom tip
  var LOGO_C = [1991, 202];       // centre of the whole lockup's ink
  var S0 = 0.92;                  // camera at start: just under 1:1 (stays sharp); frames exactly S T ◆ N E inside 5 % safe
  var S1 = 1040 / 3932;           // final: lockup ink 1040 px wide
  var P1 = [W / 2 + S1 * (SYM[0] - LOGO_C[0]), H / 2 + S1 * (SYM[1] - LOGO_C[1])];

  // Colours (brand)
  var CHARCOAL = [75 / 255, 70 / 255, 70 / 255];   // #4B4646

  // Signature curves
  var SETTLE = [0.16, 1, 0.3, 1];    // things appearing
  var CLASP = [0.5, 0, 0.25, 1];     // the two big moves: the clasp and the pull
  var SWEEP = [0.45, 0, 0.55, 1];    // light crossing the gold

  function ease(prop, t0, v0, t1, v1, bz) {
    prop.setValueAtTime(t0, v0); prop.setValueAtTime(t1, v1);
    var k0 = prop.nearestKeyIndex(t0), k1 = prop.nearestKeyIndex(t1);
    var dt = t1 - t0, spatial = (prop.propertyValueType == PropertyValueType.TwoD_SPATIAL || prop.propertyValueType == PropertyValueType.ThreeD_SPATIAL);
    var a = (v0 instanceof Array) ? v0 : [v0], b = (v1 instanceof Array) ? v1 : [v1];
    var avg = [];
    if (spatial) { var d = 0; for (var i = 0; i < a.length; i++) d += Math.pow(b[i] - a[i], 2); avg = [Math.sqrt(d) / dt]; }
    else for (var j = 0; j < a.length; j++) avg.push((b[j] - a[j]) / dt);
    function mk(av, x, y) { var infl = Math.max(0.1, Math.min(100, x * 100)); return new KeyframeEase(x > 0 ? av * y / x : 0, infl); }
    var outE = [], inE = [];
    for (var m = 0; m < avg.length; m++) { outE.push(mk(avg[m], bz[0], bz[1])); inE.push(mk(avg[m], 1 - bz[2], 1 - bz[3])); }
    // keep the incoming ease of k0 and outgoing ease of k1 untouched
    var tries = [outE.length, 3, 2, 1];
    for (var q = 0; q < tries.length; q++) {
      try {
        var n = tries[q], o = [], ii = [];
        for (var r = 0; r < n; r++) { o.push(outE[Math.min(r, outE.length - 1)]); ii.push(inE[Math.min(r, inE.length - 1)]); }
        prop.setTemporalEaseAtKey(k0, prop.keyInTemporalEase(k0), o);
        prop.setTemporalEaseAtKey(k1, ii, prop.keyOutTemporalEase(k1));
        return;
      } catch (e) { if (q == tries.length - 1) lg("ease failed on " + prop.name + ": " + e.message); }
    }
  }
  function setFx(fx, name, val) { try { fx.property(name).setValue(val); } catch (e) { lg("  fx prop '" + name + "' not set: " + e.message); } }

  var d = new Date(); function z(x) { return (x < 10 ? "0" : "") + x; }
  var STAMP = d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + "_" + z(d.getHours()) + z(d.getMinutes());
  try {
    app.beginSuppressDialogs();
    // keep any unsaved changes made by hand in the open project before rebuilding
    if (app.project && app.project.file && app.project.dirty) {
      new Folder(app.project.file.parent.fsName + "/_backup").create();
      app.project.save(new File(app.project.file.parent.fsName + "/_backup/unsaved-hand-edits_" + STAMP + ".aep"));
      lg("open project had unsaved changes; saved them to _backup first");
    }
    app.newProject();
    app.project.bitsPerChannel = 16;   // smoother gold gradients and glint
    lg("new project, 16 bpc");

    // ---- Import the PSD as a composition (full-canvas layers, in register) ----
    var io = new ImportOptions(new File(PSD));
    io.importAs = ImportAsType.COMP;
    var psdComp = app.project.importFile(io);
    lg("imported PSD comp: " + psdComp.name + " " + psdComp.width + "x" + psdComp.height);

    var src = {};
    function collect(comp) {
      for (var i = 1; i <= comp.numLayers; i++) {
        var L = comp.layer(i);
        if (L.source instanceof CompItem) collect(L.source);
        else if (L.source) src[L.name] = L.source;
      }
    }
    collect(psdComp);
    var have = []; for (var k in src) have.push(k); lg("PSD layers: " + have.join(", "));
    var need = ["Wordmark cream (for dark grounds)", "Stroke left", "Stroke right", "Stone"];
    for (var n = 0; n < need.length; n++) if (!src[need[n]]) throw new Error("missing PSD layer: " + need[n]);

    var fSrc = app.project.items.addFolder("_PSD source (linked — edit in Photoshop)");
    psdComp.parentFolder = fSrc;
    for (var it = 1; it <= app.project.numItems; it++) {
      var item = app.project.item(it);
      if (item instanceof FolderItem && item !== fSrc && item.parentFolder === app.project.rootFolder) item.parentFolder = fSrc;
    }
    var fComps = app.project.items.addFolder("Preload");

    // ---- LOGO comp: the lockup at PSD size; the symbol animates here ----
    var logo = app.project.items.addComp("LOGO — symbol animation (PSD size)", 3992, 411, 1, DUR, FPS);
    logo.parentFolder = fComps;
    logo.motionBlur = true; logo.shutterAngle = 180; logo.shutterPhase = -90;
    logo.bgColor = CHARCOAL;

    var wm = logo.layers.add(src["Wordmark cream (for dark grounds)"]); wm.name = "Wordmark (cream) — fades in whole, never per letter";
    var sl = logo.layers.add(src["Stroke left"]); sl.name = "Stroke left";
    var sr = logo.layers.add(src["Stroke right"]); sr.name = "Stroke right";
    var st = logo.layers.add(src["Stone"]); st.name = "Stone";
    // layers.add puts each new layer on top, so order is Stone, Stroke right, Stroke left, Wordmark (as in the PSD)

    var symLayers = [sl, sr, st];
    for (var s = 0; s < symLayers.length; s++) {
      var Ls = symLayers[s], piv = (Ls === st) ? SYM : HINGE;
      Ls.transform.anchorPoint.setValue(piv); Ls.transform.position.setValue(piv);
      Ls.motionBlur = true;
    }
    var all = [wm, sl, sr, st];
    for (var a = 0; a < all.length; a++) { all[a].quality = LayerQuality.BEST; try { all[a].samplingQuality = LayerSamplingQuality.BICUBIC; } catch (e2) {} }

    // Beat 1 — the stone, still and alone (0 – 0.40 s). No spin: a round stone in a round bezel only swims.
    ease(st.transform.opacity, f(0), 0, f(10), 100, SETTLE);
    ease(st.transform.scale, f(0), [96, 96], f(24), [100, 100], SETTLE);

    // Beat 2 — open hands: the crescents fade in already open and widen a touch, ready to receive (0.10 – 0.37 s)
    ease(sl.transform.opacity, f(6), 0, f(16), 100, SETTLE);
    ease(sl.transform.rotation, f(6), -28, f(20), -36, SETTLE);
    ease(sr.transform.opacity, f(8), 0, f(18), 100, SETTLE);
    ease(sr.transform.rotation, f(8), 28, f(22), 36, SETTLE);
    // ...then close in one clasp; both tips meet on the same frame, f42 (0.70 s)
    ease(sl.transform.rotation, f(20), -36, f(42), 0, CLASP);
    ease(sr.transform.rotation, f(22), 36, f(42), 0, CLASP);

    // Beat 3 — light, caused by the clasp: a narrow hot line across the gold (f42 – f66) ...
    var sweepTargets = [sl, sr];
    for (var g = 0; g < sweepTargets.length; g++) {
      var fx = sweepTargets[g].Effects.addProperty("CC Light Sweep");
      fx.name = "Glint";
      setFx(fx, "Direction", 32);
      setFx(fx, "Shape", 3);              // Sharp
      setFx(fx, "Width", 18);
      setFx(fx, "Sweep Intensity", 30);
      setFx(fx, "Edge Intensity", 0);
      setFx(fx, "Edge Thickness", 0);
      setFx(fx, "Light Color", [1, 0.96, 0.86]);
      ease(fx.property("Center"), f(42), [SYM[0] - 170, SYM[1]], f(66), [SYM[0] + 170, SYM[1]], SWEEP);
    }
    // ... that ends on the setting: the bezel ring alone catches it (f60 – f70); the granite is never lit
    var bz = logo.layers.add(src["Stone"]); bz.name = "Bezel light (ring only, adds light)";
    bz.moveBefore(st);
    bz.transform.anchorPoint.setValue(SYM); bz.transform.position.setValue(SYM);
    bz.transform.scale.expression = 'thisComp.layer("Stone").transform.scale';
    bz.transform.opacity.expression = 'thisComp.layer("Stone").transform.opacity';
    bz.quality = LayerQuality.BEST; try { bz.samplingQuality = LayerSamplingQuality.BICUBIC; } catch (e4) {}
    bz.blendingMode = BlendingMode.ADD;
    bz.inPoint = f(56); bz.outPoint = f(74);
    function ringMask(r, mode) {
      var k = 0.5523 * r, cx = 3028.5, cy = 204, m = bz.Masks.addProperty("ADBE Mask Atom"), sh = new Shape();
      sh.vertices = [[cx, cy - r], [cx + r, cy], [cx, cy + r], [cx - r, cy]];
      sh.inTangents = [[-k, 0], [0, -k], [k, 0], [0, k]];
      sh.outTangents = [[k, 0], [0, k], [-k, 0], [0, -k]];
      sh.closed = true; m.property("ADBE Mask Shape").setValue(sh); m.maskMode = mode;
      m.property("ADBE Mask Feather").setValue([1, 1]);
    }
    ringMask(73, MaskMode.ADD); ringMask(62.5, MaskMode.SUBTRACT);
    var bfx = bz.Effects.addProperty("CC Light Sweep"); bfx.name = "Glint on the setting";
    setFx(bfx, "Direction", 32);
    setFx(bfx, "Shape", 3);
    setFx(bfx, "Width", 8);
    setFx(bfx, "Sweep Intensity", 35);
    setFx(bfx, "Edge Intensity", 0);
    setFx(bfx, "Edge Thickness", 0);
    setFx(bfx, "Light Color", [1, 0.96, 0.86]);
    setFx(bfx, "Light Reception", 3);       // Cutout: this layer carries only the light, added on top of the real stone
    // starts and ends 140 px out so the band is fully off the ring whenever this layer switches on or off (no pop)
    ease(bfx.property("Center"), f(58), [SYM[0] - 140, SYM[1]], f(72), [SYM[0] + 140, SYM[1]], SWEEP);

    // Beat 4 — the name: BRAND appears whole and still around the held stone (0.90 – 1.17 s); BAG & is revealed by the pull
    ease(wm.transform.opacity, f(54), 0, f(70), 100, SETTLE);

    // ---- MAIN comp ----
    var main = app.project.items.addComp("BAG BRAND — Preload 1920x1080 60fps 3s", W, H, 1, DUR, FPS);
    main.parentFolder = fComps;
    main.bgColor = CHARCOAL;
    main.motionBlur = true; main.shutterAngle = 180; main.shutterPhase = -90;

    var ground = main.layers.addSolid(CHARCOAL, "Ground — charcoal #4B4646", W, H, 1, DUR);
    ground.locked = true;

    var logoL = main.layers.add(logo);
    logoL.name = "LOGO (camera rig drives scale + position)";
    logoL.collapseTransformation = true;   // render the PSD layers at source resolution through the camera scale
    logoL.motionBlur = true; logoL.quality = LayerQuality.BEST;
    try { logoL.samplingQuality = LayerSamplingQuality.BICUBIC; } catch (e3) {}
    logoL.transform.anchorPoint.setValue(SYM);

    var cam = main.layers.addNull(DUR);
    cam.name = "CAMERA — Pull 0 = on the stone, 100 = full lockup";
    cam.transform.position.setValue([W / 2, H / 2]);
    cam.enabled = true;
    var pull = cam.Effects.addProperty("ADBE Slider Control"); pull.name = "Pull";
    var pv = pull.property("Slider");
    // a true freeze on BRAND (f70 – f80), then the pull (1.33 – 2.17 s); the lockup then holds still for 0.82 s
    ease(pv, f(80), 0, f(130), 100, CLASP);

    var PULL = 'thisComp.layer("' + cam.name + '").effect("Pull")("Slider")/100';
    logoL.transform.scale.expression =
      '// camera zoom, exponential so the pull feels even\n' +
      'var p = ' + PULL + ';\n' +
      'var s = ' + S0 + ' * Math.pow(' + S1 + ' / ' + S0 + ', p) * 100;\n[s, s];';
    logoL.transform.position.expression =
      '// the stone travels from frame centre to its place in BRAND\n' +
      'var p = clamp(' + PULL + ', 0, 1);\n' +
      'var a = [' + (W / 2) + ', ' + (H / 2) + '], b = [' + P1[0] + ', ' + P1[1] + '];\n' +
      'add(a, mul(sub(b, a), p));';

    main.workAreaStart = 0; main.workAreaDuration = DUR;
    main.openInViewer();
    main.time = f(130);

    var aep = new File(AEP); new Folder(aep.parent.fsName).create();
    if (aep.exists) { new Folder(aep.parent.fsName + "/_backup").create(); aep.copy(aep.parent.fsName + "/_backup/bag-brand_preload_" + STAMP + ".aep"); }
    app.project.save(aep);
    lg("OK saved " + aep.fsName + "  P1=" + P1.join(",") + "  S1=" + S1);
    app.endSuppressDialogs(false);
  } catch (err) {
    var m = "?"; try { m = "line " + String(err.line) + ": " + String(err.message); } catch (x) {}
    lg("ERROR " + m);
    try { app.endSuppressDialogs(false); } catch (y) {}
  }
})();
