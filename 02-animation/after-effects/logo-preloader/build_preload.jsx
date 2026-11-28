// Bag Brand — website preload, 3 s at 24 fps (72 frames), built from the gold-granite layered PSD.
// v4 story: the stone; two open hands (the crescents, hinged at their shared bottom tip) close on it in one clasp ("made to hold");
// light crosses the gold and ends on the setting; the symbol settles into its place in the word;
// then the name grows out of the stone: each letter rises from the baseline, rippling outward (T N, S E, &, L, E, M),
// so BR◆ND reads first and the held stone is the O.
// Brand rules kept: letters keep their exact spacing and never distort (vertical rise only, under a fixed baseline matte);
// symbol parts move like jewellery and rest exactly in register; nothing is redrawn; cream is the PSD's own dark-ground colour.
// Re-running rebuilds from scratch into a new project (any unsaved hand edits are saved to _backup first).
// The 60 fps BRAND-first version is kept as build_preload_v3_60fps.jsx.

(function () {
  var ROOT = "<project>";
  var PSD = ROOT + "logo/Bag Brand Logo Layers/logo/bag-brand-logo_layered_gold-granite.psd";
  var AEP = ROOT + "preload/AE/bag-brand_preload.aep";
  var LOG = new File(ROOT + "preload/AE/scripts/build_log.txt");
  function lg(s) { LOG.open("a"); LOG.encoding = "UTF-8"; LOG.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); LOG.close(); }
  LOG.open("w"); LOG.close();

  var FPS = 24, DUR = 3, W = 1920, H = 1080;
  function f(n) { return n / FPS; }

  // Geometry measured from the PSD (3992 x 411 canvas)
  var SYM = [3029, 205];          // stone centre = symbol centre
  var HINGE = [3029, 390];        // the crescents' shared bottom tip
  var LOGO_C = [1991, 202];       // centre of the whole lockup's ink
  var MATTE_Y = 363;              // baseline matte edge: below the S, & and N overshoots (lowest ink y 362)
  var RISE = 330;                 // letters start fully under the matte (tallest letter top y 40 + 330 > 363)
  var S0 = 1.0;                   // camera at start: 1 PSD px = 1 screen px (never above, stays sharp)
  var S1 = 1040 / 3932;           // final: lockup ink 1040 px wide
  var P1 = [W / 2 + S1 * (SYM[0] - LOGO_C[0]), H / 2 + S1 * (SYM[1] - LOGO_C[1])];

  var CHARCOAL = [75 / 255, 70 / 255, 70 / 255];      // #4B4646
  var CREAM = [236 / 255, 229 / 255, 219 / 255];      // #ECE5DB

  // Signature curves
  var SETTLE = [0.16, 1, 0.3, 1];    // things appearing, letters rising
  var CLASP = [0.5, 0, 0.25, 1];     // the two big moves: the clasp and the settle into the lockup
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
  function best(L) { L.quality = LayerQuality.BEST; try { L.samplingQuality = LayerSamplingQuality.BICUBIC; } catch (e) {} }

  var d = new Date(); function z(x) { return (x < 10 ? "0" : "") + x; }
  var STAMP = d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + "_" + z(d.getHours()) + z(d.getMinutes());
  try {
    app.beginSuppressDialogs();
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
    var LETTERS = ["M", "E", "L", "Ampersand", "S", "T", "N", "E2"];
    var need = ["Stroke left", "Stroke right", "Stone"].concat(LETTERS);
    for (var n = 0; n < need.length; n++) if (!src[need[n]]) throw new Error("missing PSD layer: " + need[n]);

    var fSrc = app.project.items.addFolder("_PSD source (linked — edit in Photoshop)");
    psdComp.parentFolder = fSrc;
    for (var it = 1; it <= app.project.numItems; it++) {
      var item = app.project.item(it);
      if (item instanceof FolderItem && item !== fSrc && item.parentFolder === app.project.rootFolder) item.parentFolder = fSrc;
    }
    var fComps = app.project.items.addFolder("Preload");

    // ---- LOGO comp: the lockup at PSD size; symbol and letters animate here ----
    var logo = app.project.items.addComp("LOGO — symbol + letters (PSD size, 24 fps)", 3992, 411, 1, DUR, FPS);
    logo.parentFolder = fComps;
    logo.motionBlur = true; logo.shutterAngle = 180; logo.shutterPhase = -90;
    logo.bgColor = CHARCOAL;

    // Letters: the agency's own per-letter layers, filled with the brand cream (the PSD's dark-ground colour)
    var matte = logo.layers.addSolid([1, 1, 1], "Baseline matte (letters rise from under this edge)", 3992, MATTE_Y + 200, 1, DUR);
    matte.transform.anchorPoint.setValue([1996, MATTE_Y + 200]);
    matte.transform.position.setValue([1996, MATTE_Y]);   // bottom edge sits at y 363
    matte.enabled = false;
    var L = {};
    for (var li = 0; li < LETTERS.length; li++) {
      var ly = logo.layers.add(src[LETTERS[li]]);
      ly.name = "Letter " + (LETTERS[li] == "E2" ? "E (BRAND)" : LETTERS[li] == "E" ? "E (MEL)" : LETTERS[li]);
      var fill = ly.Effects.addProperty("ADBE Fill"); fill.name = "Cream #ECE5DB";
      setFx(fill, "Color", CREAM);
      try { ly.setTrackMatte(matte, TrackMatteType.ALPHA); } catch (eTM) { lg("track matte failed on " + ly.name + ": " + eTM.message); }
      ly.motionBlur = true; best(ly);
      L[LETTERS[li]] = ly;
    }

    var sl = logo.layers.add(src["Stroke left"]); sl.name = "Stroke left";
    var sr = logo.layers.add(src["Stroke right"]); sr.name = "Stroke right";
    var st = logo.layers.add(src["Stone"]); st.name = "Stone";
    var symLayers = [sl, sr, st];
    for (var s = 0; s < symLayers.length; s++) {
      var Ls = symLayers[s], piv = (Ls === st) ? SYM : HINGE;
      Ls.transform.anchorPoint.setValue(piv); Ls.transform.position.setValue(piv);
      Ls.motionBlur = true; best(Ls);
    }

    // Beat 1 — the stone, still and alone (f0 – f10)
    ease(st.transform.opacity, f(0), 0, f(4), 100, SETTLE);
    ease(st.transform.scale, f(0), [96, 96], f(10), [100, 100], SETTLE);

    // Beat 2 — open hands: the crescents fade in open and widen a touch, ready to receive (f2 – f9) ...
    ease(sl.transform.opacity, f(2), 0, f(6), 100, SETTLE);
    ease(sl.transform.rotation, f(2), -28, f(8), -36, SETTLE);
    ease(sr.transform.opacity, f(3), 0, f(7), 100, SETTLE);
    ease(sr.transform.rotation, f(3), 28, f(9), 36, SETTLE);
    // ... then close in one clasp; both tips meet on the same frame, f17 (0.71 s)
    ease(sl.transform.rotation, f(8), -36, f(17), 0, CLASP);
    ease(sr.transform.rotation, f(9), 36, f(17), 0, CLASP);

    // Beat 3 — light, caused by the clasp: a narrow hot line across the gold (f17 – f27) ...
    var crescents = [sl, sr];
    for (var g = 0; g < crescents.length; g++) {
      var fx = crescents[g].Effects.addProperty("CC Light Sweep");
      fx.name = "Glint";
      setFx(fx, "Direction", 32);
      setFx(fx, "Shape", 3);              // Sharp
      setFx(fx, "Width", 18);
      setFx(fx, "Sweep Intensity", 30);
      setFx(fx, "Edge Intensity", 0);
      setFx(fx, "Edge Thickness", 0);
      setFx(fx, "Light Color", [1, 0.96, 0.86]);
      ease(fx.property("Center"), f(17), [SYM[0] - 170, SYM[1]], f(27), [SYM[0] + 170, SYM[1]], SWEEP);
    }
    // ... that ends on the setting: the bezel ring alone catches it (f22 – f30); the granite is never lit
    var bz = logo.layers.add(src["Stone"]); bz.name = "Bezel light (ring only, adds light)";
    bz.moveBefore(st);
    bz.transform.anchorPoint.setValue(SYM); bz.transform.position.setValue(SYM);
    bz.transform.scale.expression = 'thisComp.layer("Stone").transform.scale';
    bz.transform.opacity.expression = 'thisComp.layer("Stone").transform.opacity';
    best(bz);
    bz.blendingMode = BlendingMode.ADD;
    bz.inPoint = f(21); bz.outPoint = f(31);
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
    ease(bfx.property("Center"), f(22), [SYM[0] - 140, SYM[1]], f(30), [SYM[0] + 140, SYM[1]], SWEEP);

    // Beat 5 — the name grows out of the stone: each letter rises from the baseline, rippling outward, 1 frame apart
    // (T and N first, so BR◆ND reads before BAG &). 10 frames each, f41 – f56; letters only move vertically.
    var RIPPLE = { "T": 0, "N": 0, "S": 1, "E2": 1, "Ampersand": 2, "L": 3, "E": 4, "M": 5 };
    var START = 41, LEN = 10;
    for (var key in RIPPLE) {
      var lt = L[key], p0 = lt.transform.position.value, t0 = START + RIPPLE[key];
      ease(lt.transform.position, f(t0), [p0[0], p0[1] + RISE], f(t0 + LEN), [p0[0], p0[1]], SETTLE);
    }

    // ---- MAIN comp ----
    var main = app.project.items.addComp("BAG BRAND — Preload 1920x1080 24fps 3s", W, H, 1, DUR, FPS);
    main.parentFolder = fComps;
    main.bgColor = CHARCOAL;
    // 120° for the camera move: at 24 fps a 180° shutter smears the granite into streaks while the symbol settles
    main.motionBlur = true; main.shutterAngle = 120; main.shutterPhase = -60;

    var ground = main.layers.addSolid(CHARCOAL, "Ground — charcoal #4B4646", W, H, 1, DUR);
    ground.locked = true;

    var logoL = main.layers.add(logo);
    logoL.name = "LOGO (camera rig drives scale + position)";
    logoL.collapseTransformation = true;   // render the PSD layers at source resolution through the camera scale
    logoL.motionBlur = true; best(logoL);
    logoL.transform.anchorPoint.setValue(SYM);

    var cam = main.layers.addNull(DUR);
    cam.name = "CAMERA — Pull 0 = on the stone, 100 = full lockup";
    cam.transform.position.setValue([W / 2, H / 2]);
    var pull = cam.Effects.addProperty("ADBE Slider Control"); pull.name = "Pull";
    // Beat 4 — the symbol settles into its place in the word (f27 – f47)
    ease(pull.property("Slider"), f(27), 0, f(47), 100, CLASP);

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
    main.time = f(56);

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
