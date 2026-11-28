// =====================================================================
// EP1 — MINUTE 3 on the main timeline: the Dayrate ad read + "four things", item one.
// Additive: every layer / comp / folder it makes carries the comment "v2 min3"; re-running replaces only those.
// Starts where minute 2's last A-roll ends. MAIN gets longer; the layers that span the whole comp (grades,
// grain, Null 30) follow the new end. Nothing is saved or rendered; check stills go to AE/boards/_min3_frames/.
//
// Built from the approved redo boards 13–19 (design_boards_m3b.jsx): same layout, type, colour and copy.
// Light version on the timeline. The four ad scenes are also built on night ground ("dark alt") and stored,
// unplaced, in 02 SCENES / "Dayrate ad — dark alt (not used)" — same layers and timing, so either swaps in.
//
// No move repeats minutes 1–2 (cards up from the bottom, rise-blur-fade type, line draw-ons, type-on lists,
// pull-out exits). New here, each on the word that it shows:
//   lower third   the dot pops, the name and address wipe out of it; the wipe closes back into the dot
//   budget        the ledger is already ruled; each tick grows down and its word comes up from behind the rule.
//                 On "miss" PAYROLL and the last three take-home columns cut to orange; on "pocket" the
//                 three columns fall out, one after another (gravity)
//   calculator    the window opens down from its title bar; one card docks from the right per line of the read:
//                 the market selection snaps to San Francisco, the DP rate rolls in (odometer), meals / payroll /
//                 tax slot into their rows, the client-view toggle flips on "one click"
//   refund        the input pill opens out of the send button, "refund" is typed behind the caret, the thirty
//                 day ticks grow left to right; the button is pressed and the whole field is sent up
//   end card      $49 assembles (tracking closes up), the address bar lands, the arrow drops and keeps nudging
//   chapter 03    your chapter card exactly (as Chapter 02), only the words changed; its drifts carry on to the cut
//   checklist     mono lines decode into place, the orange marker steps onto the line being said, the bracket
//                 ticks on "first", and the fact line is inserted under it (the lines below step down)
// A-roll moves keep the edit language of minutes 1–2 (push, punch, drift).
// One palette: paper #E7E5E0, ink #141413, grey #8B8A85, orange #F26A1F (+ the boards' card / window tones).
// =====================================================================
$.evalFile(new File("<project>"));
$.evalFile(new File("<project>"));
CURVE.LIN = [0.3333, 0.3333, 0.6667, 0.6667];

(function () {
  var LOGF = new File(ROOT + "AE/scripts/build_min3_log.txt");
  LOGF.open("w"); LOGF.close();
  function lg(s) { LOGF.open("a"); LOGF.encoding = "UTF-8"; LOGF.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); LOGF.close(); }
  var hasUI = false;
  try { hasUI = (app.activeViewer != null) || (app.project.activeItem != null); } catch (e0) {}
  if (!hasUI) { lg("skipped: no open viewer (not the user's window)"); return; }

  var TAG = "v2 min3";
  var P = {
    paper: hex("#E7E5E0"), card: hex("#EFEDE9"), ink: hex("#141413"), grey: hex("#8B8A85"), signal: hex("#F26A1F"),
    charcoal: hex("#1E1D1D"), cell: hex("#2C2B2A"), chalk: hex("#EDEBE6"), list: hex("#F2F2F1"), light: hex("#4A4947")
  };
  // fg = type and lines; card = filled surfaces; onFg = type sitting on an fg-filled control; knobOn = toggle knob when on
  var LIGHT = {name: "light", sfx: "", bg: P.paper, fg: P.ink, sub: P.grey, card: P.card, onFg: P.chalk, knobOn: P.card, rule: 28, grain: 2, shadow: true};
  var DARK = {name: "night", sfx: " (dark alt)", bg: P.ink, fg: P.paper, sub: P.grey, card: P.cell, onFg: P.ink, knobOn: P.ink, rule: 32, grain: 3, shadow: false};
  var F = {
    reg: "HelveticaNowDisplay-Regular", med: "HelveticaNowDisplay-Medium", bold: "HelveticaNowDisplay-Bold",
    mono: "AzeretMono-Regular", monoMed: "AzeretMono-Medium"
  };
  var OUT = ROOT + "AE/boards/_min3_frames/";
  var SHOTS = [];

  // The cut, in A-roll source seconds. Word times from a verbatim re-transcription (edit/work/a0.wav,
  // hesitations kept), every cut in the quietest stretch of its gap. Removed: "Every shoot I run," (false start),
  // the long pause after "Day Rate.", "What you— so you—", the restarts of "before a shoot…" (the clean
  // "producing remotely" take is used), "Number one. Both of these budgets…" take 1, "Okay." and "Let me wind back."
  var CLIPS = [
    {id: "D1",  i: 206.74, o: 209.36, s: 50, t: "Every shoot I run starts as a budget."},
    {id: "D2",  i: 209.36, o: 214.30, s: 50, t: "Crew, gear, payroll, lunch. If you miss one line…"},
    {id: "D3a", i: 214.36, o: 215.70, s: 50, t: "So, I built Day Rate."},
    {id: "D3b", i: 216.26, o: 221.20, s: 62, t: "It's the budget calculator… I price my own jobs with it."},
    {id: "D4",  i: 223.36, o: 242.40, s: 50, t: "what you do is you pick your city… a clean estimate."},
    {id: "D5",  i: 242.40, o: 250.30, s: 50, t: "Use it on your next quote… No questions asked."},
    {id: "D6",  i: 250.30, o: 253.30, s: 50, t: "Go to dayrate.video. Link is down below."},
    {id: "D7",  i: 253.84, o: 254.90, s: 62, t: "Okay, back to it."},
    {id: "D8",  i: 262.52, o: 266.30, s: 50, t: "before a shoot that I'm producing remotely, I close four things."},
    {id: "D9",  i: 284.57, o: 291.10, s: 50, t: "Number one, the money clears first… before the first call time."},
    {id: "D10", i: 291.10, o: 294.35, s: 62, t: "I don't front crew pay for a client, and you shouldn't either."}
  ];

  app.beginUndoGroup("EP1 minute 3 — ad read + four things");
  try { build(); } catch (err) { var m = "?"; try { m = "line " + String(err.line) + ": " + String(err.message); } catch (x) {} lg("FATAL " + m); }
  app.endUndoGroup();

  try {
    var od = new Folder(OUT); od.create();
    var old = od.getFiles("*.png"); for (var o = 0; o < old.length; o++) old[o].remove();
    for (var s = 0; s < SHOTS.length; s++) SHOTS[s][0].saveFrameToPng(SHOTS[s][1], new File(OUT + SHOTS[s][2] + ".png"));
    lg("stills: " + SHOTS.length + " in " + OUT);
  } catch (e9) { lg("stills failed: " + String(e9.message)); }

  // ===================================================================
  function build() {
    var main = null, scenesF = null, ovlF = null, AROLL = null, chap2 = null, k, i, q;
    for (k = 1; k <= app.project.numItems; k++) {
      var it = app.project.item(k);
      if (it instanceof CompItem && it.name == "EP1 — MAIN (first minute)") main = it;
      if (it instanceof FolderItem && /^02\s+SCENES$/.test(it.name)) scenesF = it;
      if (it instanceof FolderItem && /^03\s+OVERLAYS$/.test(it.name)) ovlF = it;
      if (it instanceof FootageItem && it.file && it.file.name == "20261016_FX30524.MP4") AROLL = it;
      if (it instanceof CompItem && it.comment == "v2 timeline" && it.name.indexOf("SCN — Chapter 02") == 0) chap2 = it;
    }
    if (!main || !scenesF || !ovlF || !AROLL || !chap2) {
      lg("missing: main " + !!main + " scenes " + !!scenesF + " overlays " + !!ovlF + " aroll " + !!AROLL + " chapter 02 " + !!chap2); return;
    }

    // ---- re-run: remove only what this script made before
    for (i = main.numLayers; i >= 1; i--) if (main.layer(i).comment == TAG) main.layer(i).remove();
    for (k = app.project.numItems; k >= 1; k--) { var c0 = app.project.item(k); if (c0 instanceof CompItem && c0.comment == TAG) c0.remove(); }
    for (k = app.project.numItems; k >= 1; k--) { var f0 = app.project.item(k); if (f0 instanceof FolderItem && f0.comment == TAG && f0.numItems == 0) f0.remove(); }
    for (k = app.project.numItems; k >= 1; k--) {
      var s0 = app.project.item(k);
      if (s0 instanceof FootageItem && s0.mainSource instanceof SolidSource && s0.usedIn.length == 0 && /^(BG (paper|night|light|list)|FINISH grain|FOCUS — blur|BLUR|DIM|SCRIM bottom)$/.test(s0.name)) s0.remove();
    }
    var altF = app.project.items.addFolder("Dayrate ad — dark alt (not used)"); altF.parentFolder = scenesF; altF.comment = TAG;

    // ---- edit points (frame-snapped), starting where minute 2's last A-roll ends
    var fps = main.frameRate;
    function fr(t) { return Math.round(t * fps) / fps; }
    var e0 = 0, lastA = null;
    for (i = 1; i <= main.numLayers; i++) { var a = main.layer(i); if (/^A\s+\d/.test(a.name) && a.outPoint > e0) { e0 = a.outPoint; lastA = a; } }
    e0 = fr(e0);
    var t = e0, c, C;
    for (c = 0; c < CLIPS.length; c++) { C = CLIPS[c]; C.ein = t; C.eout = fr(t + Math.round((C.o - C.i) * fps) / fps); t = C.eout; }
    var END = t;
    function clip(id) { for (var n = 0; n < CLIPS.length; n++) if (CLIPS[n].id == id) return CLIPS[n]; throw new Error("no clip " + id); }
    function E(src) {
      var best = null;
      for (var n = 0; n < CLIPS.length; n++) if (src >= CLIPS[n].i - 0.0001 && src < CLIPS[n].o) best = CLIPS[n];
      if (!best) throw new Error("source time not in the cut: " + src);
      return best.ein + (src - best.i);
    }
    lg("minute 3: " + e0.toFixed(3) + " -> " + END.toFixed(3) + " (" + (END - e0).toFixed(2) + " s)");
    for (c = 0; c < CLIPS.length; c++) lg("  " + CLIPS[c].id + "  src " + CLIPS[c].i.toFixed(2) + "–" + CLIPS[c].o.toFixed(2) + "  edit " + CLIPS[c].ein.toFixed(3) + "–" + CLIPS[c].eout.toFixed(3) + "  @" + CLIPS[c].s + "  " + CLIPS[c].t);

    // ---- MAIN gets longer; whole-comp layers follow
    var oldDur = main.duration;
    if (END > oldDur + 0.001) {
      main.duration = END;
      for (i = 1; i <= main.numLayers; i++) {
        var Lx = main.layer(i);
        if (Lx.comment != TAG && Lx.outPoint >= oldDur - 0.5 / fps) { try { Lx.outPoint = END; lg("extended to the new end: " + Lx.name); } catch (ex) { lg("could not extend " + Lx.name); } }
      }
    }
    main.workAreaDuration = END - main.workAreaStart;

    // ---- A-roll
    var refBase = null, refPunch = null, grade02 = null;
    for (i = 1; i <= main.numLayers; i++) {
      var nm = main.layer(i).name;
      if (/^A\s+98\.55/.test(nm)) refBase = main.layer(i);
      if (/^A\s+113\.40/.test(nm)) refPunch = main.layer(i);
      if (/^GRADE 02/.test(nm)) grade02 = main.layer(i);
    }
    var prev = lastA;
    for (c = 0; c < CLIPS.length; c++) {
      C = CLIPS[c];
      var L = main.layers.add(AROLL);
      L.name = "A  " + C.i.toFixed(2) + "  " + C.t; L.comment = TAG;
      L.startTime = C.ein - C.i; L.inPoint = C.ein; L.outPoint = C.eout;
      var ref = C.s == 62 ? (refPunch || refBase) : refBase;
      if (ref) { ANC(L).setValue(ANC(ref).value); POS(L).setValue(POS(ref).value); L.label = ref.label; try { L.motionBlur = ref.motionBlur; } catch (eb) {} }
      SCL(L).setValue([C.s, C.s, 100]);
      if (prev) L.moveAfter(prev);
      prev = L; C.layer = L;
    }
    function sv(v) { return [v, v, 100]; }
    function kfInf(prop, list) {
      var n = dimsOf(prop), qq, d;
      for (qq = 0; qq < list.length; qq++) prop.setValueAtTime(list[qq][0], list[qq][1]);
      for (qq = 0; qq < list.length; qq++) {
        var ix = prop.nearestKeyIndex(list[qq][0]), ei = [], eo = [];
        for (d = 0; d < n; d++) { ei.push(new KeyframeEase(0, list[qq][2])); eo.push(new KeyframeEase(0, list[qq][3])); }
        prop.setInterpolationTypeAtKey(ix, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
        prop.setTemporalEaseAtKey(ix, ei, eo);
      }
    }
    function push(C, punch) {
      var S = C.s, list = [[C.ein, sv(S), 33, 6], [C.ein + 18 / fps, sv(S * 1.035), 85, 40]];
      if (punch) list.push([C.eout - 8 / fps, sv(S * 1.0505), 50, 80], [C.eout, sv(S * 1.11355), 6, 33]);
      else list.push([C.eout - 6 / fps, sv(S * 1.0505), 85, 40]);
      kfInf(SCL(C.layer), list);
    }
    function drift(C) { kfInf(SCL(C.layer), [[C.ein, sv(C.s), 85, 40], [C.eout - 6 / fps, sv(C.s * 1.015), 85, 40]]); }
    push(clip("D1"), false);
    push(clip("D3a"), false);
    drift(clip("D3b"));
    push(clip("D5"), false);
    drift(clip("D7"));
    drift(clip("D10"));

    // ---- graphic timing in MAIN
    var linesIn = clip("D2").ein, linesOut = clip("D2").eout;
    var ltIn = fr(E(214.40)), ltOut = fr(E(221.15));
    var calcIn = clip("D4").ein, calcOut = clip("D4").eout;
    var refIn = fr(E(244.62)), refOut = clip("D5").eout;
    var endIn = clip("D6").ein, endOut = clip("D6").eout;
    var chIn = clip("D8").ein, chOut = clip("D8").eout;
    var ckIn = clip("D9").ein, ckOut = clip("D9").eout;

    // ---- scenes: light (placed) and night (stored)
    var budget = buildBudget(LIGHT, scenesF, linesIn, linesOut, E);
    var calc = buildCalc(LIGHT, scenesF, calcIn, calcOut, E);
    var refund = buildRefund(LIGHT, scenesF, refIn, refOut, E);
    var endc = buildEnd(LIGHT, scenesF, endIn, endOut, E);
    buildBudget(DARK, altF, linesIn, linesOut, E);
    buildCalc(DARK, altF, calcIn, calcOut, E);
    buildRefund(DARK, altF, refIn, refOut, E);
    buildEnd(DARK, altF, endIn, endOut, E);
    var lt = buildLT(ovlF, ltIn, ltOut, E);
    var ch3 = buildChapter3(chap2, scenesF, chOut - chIn);
    var ck = buildChecklist(scenesF, ckIn, ckOut, E);

    function place(comp, tIn, tOut) {
      var Lp = main.layers.add(comp); Lp.comment = TAG;
      Lp.startTime = tIn; Lp.inPoint = tIn; Lp.outPoint = tOut;
      if (grade02) Lp.moveBefore(grade02);
      return Lp;
    }
    place(budget, linesIn, linesOut);
    place(calc, calcIn, calcOut);
    place(refund, refIn, refOut);
    place(endc, endIn, endOut);
    place(ch3, chIn, chOut);
    place(ck, ckIn, ckOut);
    var Plt = place(lt, ltIn, ltOut); try { Plt.collapseTransformation = true; } catch (ec) {}
    lg("placed: budget " + linesIn.toFixed(3) + ", lower third " + ltIn.toFixed(3) + "–" + ltOut.toFixed(3) + ", calculator " + calcIn.toFixed(3) +
       ", refund " + refIn.toFixed(3) + ", end card " + endIn.toFixed(3) + ", chapter 03 " + chIn.toFixed(3) + ", checklist " + ckIn.toFixed(3) + "–" + ckOut.toFixed(3));

    var MT = [[clip("D1").ein + 0.8, "M01_budget-aroll"], [ltIn + 1.6, "M02_lower-third"], [ltIn + 4.0, "M03_lower-third-punch"],
              [refIn - 0.8, "M04_use-it-aroll"], [clip("D7").ein + 0.4, "M05_back-to-it"], [END - 0.5, "M06_end"]];
    for (q = 0; q < MT.length; q++) SHOTS.push([main, fr(MT[q][0]), MT[q][1]]);
    lg("done — not saved");
  }

  // ===================================================================
  // shared helpers
  function scene(name, dur, fold, th) {
    var c = app.project.items.addComp(name, 1920, 1080, 1, dur, 24);
    c.parentFolder = fold; c.comment = TAG; c.motionBlur = true; c.bgColor = th ? th.bg : P.paper;
    return c;
  }
  function bgSolid(c, color, name) { var l = c.layers.addSolid(color, name, 1920, 1080, 1, c.duration); l.moveToEnd(); return l; }
  function grainL(c, amt) {
    var g = c.layers.addSolid([0.5, 0.5, 0.5], "FINISH grain", 1920, 1080, 1, c.duration);
    g.adjustmentLayer = true;
    var n = g.property("ADBE Effect Parade").addProperty("ADBE Noise");
    n.property("ADBE Noise-0001").setValue(amt);
    try { n.property("ADBE Noise-0002").setValue(0); } catch (e) {}
    g.moveToBeginning();
    return g;
  }
  function T(c, s, o) { o.size = o.size || 24; return txt(c, s, o); }
  function RC(l) { return l.sourceRectAtTime(0, false); }
  function root(l) { return l.property("ADBE Root Vectors Group"); }
  function holdKeys(prop, list) {                      // [[frame, value]] stepped
    var q;
    for (q = 0; q < list.length; q++) prop.setValueAtTime(list[q][0] / FR, list[q][1]);
    for (q = 0; q < list.length; q++) { var ix = prop.nearestKeyIndex(list[q][0] / FR); prop.setInterpolationTypeAtKey(ix, KeyframeInterpolationType.HOLD, KeyframeInterpolationType.HOLD); }
  }
  function blurFx(l, v) {
    var b = l.property("ADBE Effect Parade").addProperty("ADBE Gaussian Blur 2");
    b.property("ADBE Gaussian Blur 2-0001").setValue(v || 0);
    try { b.property("ADBE Gaussian Blur 2-0003").setValue(1); } catch (e) {}
    return b.property("ADBE Gaussian Blur 2-0001");
  }
  // a rectangular mask given in comp coordinates, for an unparented layer (anchor/position aware)
  function compMask(l, name, feather) {
    var m = addMask(l, name, feather || 0);
    var a = ANC(l).value, p = POS(l).value;
    return {
      shape: m.property("ADBE Mask Shape"),
      at: function (x0, y0, x1, y1) { return rectShape(x0 - p[0] + a[0], y0 - p[1] + a[1], x1 - p[0] + a[0], y1 - p[1] + a[1]); }
    };
  }
  function fillBox(c, x, y, w, h, r, color, name, opacity) {
    var l = shapeLayer(c, name); var g = grp(l, "box");
    rectPath(g, x, y, w, h, r); addFill(g, color, opacity);
    return l;
  }
  function outlineL(c, x, y, w, h, r, color, sw, name, opacity) {
    var l = shapeLayer(c, name); var g = grp(l, "box");
    rectPath(g, x, y, w, h, r); addStroke(g, color, sw, opacity === undefined ? 100 : opacity);
    return l;
  }
  function centreNull(c, name) {
    var n = c.layers.addNull(c.duration); n.name = name; n.label = 11;
    ANC(n).setValue([960, 540, 0]); POS(n).setValue([960, 540, 0]);
    return n;
  }
  function mb(l) { try { l.motionBlur = true; } catch (e) {} return l; }
  function shot(c, f, nm) { SHOTS.push([c, Math.max(0, Math.min(c.duration - 1 / 24, Math.round(f) / 24)), nm]); }
  function originNull(c, name) {
    var n = c.layers.addNull(c.duration); n.name = name; n.label = 11;
    ANC(n).setValue([0, 0, 0]); POS(n).setValue([0, 0, 0]);
    return n;
  }
  function gxf(g) { return g.property("ADBE Vector Transform Group"); }
  function softShadow(l) {                                 // the call-sheet card's shadow (board 07)
    var sh = l.property("ADBE Effect Parade").addProperty("ADBE Drop Shadow");
    sh.property("ADBE Drop Shadow-0002").setValue(18); sh.property("ADBE Drop Shadow-0003").setValue(180);
    sh.property("ADBE Drop Shadow-0004").setValue(14); sh.property("ADBE Drop Shadow-0005").setValue(60);
  }
  function outlineText(l, color, w) {                      // stroke only, no fill: the line that isn't there
    var p = l.property("ADBE Text Properties").property("ADBE Text Document");
    var td = p.value; td.applyFill = false; td.applyStroke = true; td.strokeColor = color; td.strokeWidth = w; p.setValue(td);
  }
  function textLen(l) { return l.property("ADBE Text Properties").property("ADBE Text Document").value.text.length; }
  // right edge of a string's ink when set at x = 0; (prefix + "0") − "0" = where the glyph after the prefix starts
  function inkRight(c, s, o) {
    var t = T(c, s, {font: o.font, size: o.size, tracking: o.tracking || 0, color: [0, 0, 0], x: 0, y: 0, name: "tmp measure"});
    var r = t.sourceRectAtTime(0, false), v = r.left + r.width;
    t.remove();
    return v;
  }
  // where glyph k of str starts: ink right of str[0..k] minus the ink right of glyph k alone (keeps the real kerning)
  function originIn(c, str, k, o) { return k ? inkRight(c, str.substr(0, k + 1), o) - inkRight(c, str.charAt(k), o) : 0; }
  // a text animator holding one property and no selector (so it acts on every character); returns that property
  function textAnim(l, name, prop, v) {
    var an = l.property("ADBE Text Properties").property("ADBE Text Animators").addProperty("ADBE Text Animator");
    an.name = name;
    an.property("ADBE Text Animator Properties").addProperty(prop).setValue(v);
    return l.property("ADBE Text Properties").property("ADBE Text Animators").property(name).property("ADBE Text Animator Properties").property(prop);
  }
  // mono decode: each character appears scrambled, left to right, and locks `lag` frames later (n frames per pass)
  function decode(l, f0, n, lag) {
    var names = ["DECODE — appear", "DECODE — scramble"], props = ["ADBE Text Opacity", "ADBE Text Character Offset"], vals = [0, 9], q;
    for (q = 0; q < 2; q++) {
      var an = l.property("ADBE Text Properties").property("ADBE Text Animators").addProperty("ADBE Text Animator");
      an.name = names[q];
      an.property("ADBE Text Animator Properties").addProperty(props[q]).setValue(vals[q]);
      an.property("ADBE Text Selectors").addProperty("ADBE Text Selector");
    }
    var A = l.property("ADBE Text Properties").property("ADBE Text Animators");
    A.property(names[1]).property("ADBE Text Animator Properties").property(props[1]).expression = "posterizeTime(15); Math.round(random(3, 24))";
    for (q = 0; q < 2; q++) {
      var s = A.property(names[q]).property("ADBE Text Selectors").property(1);
      try { s.property("ADBE Text Range Advanced").property("ADBE Text Range Shape").setValue(1); } catch (e1) {}
      try { s.property("ADBE Text Range Advanced").property("ADBE Text Selector Smoothness").setValue(0); } catch (e2) {}
      s.property("ADBE Text Percent End").setValue(100);
      ak(s.property("ADBE Text Percent Start"), [[f0 + q * lag, 0], [f0 + q * lag + n, 100]], "LIN");
    }
    return f0 + lag + n;
  }

  // ===================================================================
  // BUDGET (board 14) — the ledger is already ruled. As he names each line its tick grows down and the word comes
  // up from behind its rule. On "miss" PAYROLL becomes an orange outline (a cut, not a blend) and the last three
  // TAKE-HOME columns turn orange with it; on "pocket" those three fall out, one after another, accelerating.
  function buildBudget(th, fold, tIn, tOut, E) {
    var fEnd = (tOut - tIn) * FR;
    var c = scene("SCN — Ad · Budget, one line missed" + th.sfx, tOut - tIn, fold, th);
    bgSolid(c, th.bg, "BG " + th.name);
    function FC(src) { return (E(src) - tIn) * FR; }
    var L = 176, end = 1100, s = 104, lead = 112, y0 = 300, RISE = 120, i;
    T(c, "Budget", {font: F.med, size: s, color: th.sub, x: L - 4, y: y0, tracking: -20, name: "HEAD budget"});
    var words = ["Crew", "Gear", "Payroll", "Lunch"], onsets = [209.56, 210.04, 210.50, 211.14];
    var fMiss = Math.round(FC(211.90)), fFall = Math.round(FC(212.94)) - 2, missWord = null, missTick = null;
    for (i = 0; i < 4; i++) {
      var yb = y0 + (i + 1) * lead, f = Math.max(0, Math.round(FC(onsets[i])) - 3);
      hairline(c, [L, yb + 20], [end, yb + 20], th.fg, 1, th.rule, undefined, undefined, "RULE " + words[i]);
      var tk = fillBox(c, L, yb - 74, 4, 78, 0, th.fg, "TICK " + words[i]);
      ANC(tk).setValue([L + 2, yb - 74]); POS(tk).setValue([L + 2, yb - 74]);
      ak(SCL(tk), [[f, [100, 0, 100]], [f + 6, [100, 100, 100]]], "G1");
      var w = T(c, words[i], {font: F.med, size: s, color: th.fg, x: L + 20, y: yb, tracking: -20, name: "LINE " + words[i]});
      // clipped at the rule while it rises; opened up after it lands so descenders show
      holdKeys(addMask(w, "BEHIND the rule", 0).property("ADBE Mask Shape"), [[0, rectShape(-60, -160, 1000, 19)], [f + 11, rectShape(-60, -160, 1000, 60)]]);
      ak(textAnim(w, "RISE — from behind the rule", "ADBE Text Position 3D", [0, RISE, 0]), [[f + 1, [0, RISE, 0]], [f + 10, [0, 0, 0]]], "G3");
      mb(w); mb(tk);
      if (i == 2) { missWord = w; missTick = tk; }
    }
    var b3 = y0 + 3 * lead;
    missWord.outPoint = fMiss / FR; missTick.outPoint = fMiss / FR;
    var o = T(c, "Payroll", {font: F.med, size: s, color: P.signal, x: L + 20, y: b3, tracking: -20, name: "LINE Payroll — missed (outline)"});
    outlineText(o, P.signal, 2); o.inPoint = fMiss / FR;
    var ot = outlineL(c, L, b3 - 74, 4, 78, 0, P.signal, 1.5, "TICK Payroll — missed (outline)"); ot.inPoint = fMiss / FR;
    // TAKE-HOME: 14 x 11 dots; the dot-matrix fills two columns a frame once LUNCH is in
    var gx = 1196, gyTop = 344, d = 16, pitch = 40, cols = 14, rows = 11, keep = cols - 3, col, row;
    var fGrid = Math.round(FC(211.14)) + 4;
    var lab = T(c, "TAKE-HOME", {font: F.med, size: 18, color: th.fg, x: gx, y: gyTop - 26, tracking: 140, name: "TAKE-HOME label"});
    ak(OPA(lab), [[fGrid - 2, 0], [fGrid + 4, 100]], "G1");
    var dl = shapeLayer(c, "TAKE-HOME dots (last three columns = the missed line's share)");
    for (col = 0; col < cols; col++) {
      var gcol = grp(dl, "col " + (col + 1));
      for (row = 0; row < rows; row++) ellPath(gcol, gx + d / 2 + col * pitch, gyTop + d / 2 + row * pitch, d);
      addFill(gcol, th.fg);
    }
    for (col = 0; col < cols; col++) {
      var G = root(dl).property("col " + (col + 1));
      holdKeys(gxf(G).property("ADBE Vector Group Opacity"), [[0, 0], [fGrid + Math.floor(col / 2), 100]]);
      if (col < keep) continue;
      holdKeys(G.property("ADBE Vectors Group").property("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color"), [[0, th.fg], [fMiss, P.signal]]);
      var fk = fFall + (cols - 1 - col) * 4;                // the rightmost column goes first
      ak(gxf(G).property("ADBE Vector Position"), [[fk, [0, 0]], [fk + 14, [0, 820]]], "G2");
    }
    mb(dl);
    grainL(c, th.grain);
    if (th == LIGHT) { shot(c, fGrid + 9, "B1_budget-lines"); shot(c, fMiss + 6, "B2_budget-miss"); shot(c, fFall + 11, "B3_budget-fall"); shot(c, fEnd - 4, "B4_budget-held"); }
    else shot(c, fMiss + 6, "N1_budget-dark");
    lg("budget (" + th.name + "): lines " + Math.round(FC(onsets[0])) + "/" + Math.round(FC(onsets[1])) + "/" + Math.round(FC(onsets[2])) + "/" + Math.round(FC(onsets[3])) +
       ", grid " + fGrid + ", miss " + fMiss + ", fall " + fFall + " of " + Math.round(fEnd));
    return c;
  }

  // ===================================================================
  // CALCULATOR (board 15) — a dark product window holds the screen recording (stand-in label until it's dropped
  // in: parent it to the WINDOW null). The window opens down from its title bar. One card docks from the right per
  // line of the read: MARKET (selection snaps to San Francisco), DP (the rate rolls in), ADDED FOR YOU (meals,
  // payroll, tax slot into their rows on the words), CLIENT VIEW (the toggle flips on "one click").
  function buildCalc(th, fold, tIn, tOut, E) {
    var fEnd = (tOut - tIn) * FR;
    var c = scene("SCN — Ad · The calculator (stand-in)" + th.sfx, tOut - tIn, fold, th);
    bgSolid(c, th.bg, "BG " + th.name);
    function FC(src) { return (E(src) - tIn) * FR; }
    var i, q;
    // ---- window
    var wx = 96, wy = 128, ww = 1096, wh = 802, bar = 56;
    var win = originNull(c, "WINDOW — parent the screen recording to this");
    var body = shapeLayer(c, "WINDOW body"), gb = grp(body, "body");
    rectPath(gb, wx, wy, ww, wh, 22); addFill(gb, P.charcoal);
    if (th.shadow) softShadow(body);
    var chrome = shapeLayer(c, "WINDOW bar");
    var gl = grp(chrome, "lights"); for (i = 0; i < 3; i++) ellPath(gl, wx + 32 + i * 22, wy + bar / 2, 12); addFill(gl, P.light);
    var gf = grp(chrome, "address field"); rectPath(gf, wx + ww / 2 - 180, wy + 12, 360, 32, 16); addFill(gf, P.charcoal);
    var gq = grp(chrome, "bar (square bottom)"); rectPath(gq, wx, wy + bar - 22, ww, 22, 0); addFill(gq, P.cell);
    var gr = grp(chrome, "bar"); rectPath(gr, wx, wy, ww, bar, 22); addFill(gr, P.cell);
    var addr = T(c, "dayrate.video", {font: F.mono, size: 18, color: P.chalk, x: wx + ww / 2, y: wy + 34, tracking: 0, just: "C", opacity: 70, name: "WINDOW address"});
    var slot = T(c, "SCREEN RECORDING  ·  DEMO JOB", {font: F.mono, size: 18, color: P.chalk, x: wx + ww / 2, y: wy + bar + (wh - bar) / 2 + 6, tracking: 140, just: "C", opacity: 30, name: "STAND-IN — the screen recording goes here (demo job)"});
    var wk = [body, chrome, addr, slot], edge = null;
    if (!th.shadow) { edge = outlineL(c, wx, wy, ww, wh, 22, P.paper, 1, "WINDOW edge", 14); wk.push(edge); }
    for (i = 0; i < wk.length; i++) { wk[i].parent = win; mb(wk[i]); }
    var br = root(body).property("body").property("ADBE Vectors Group").property("ADBE Vector Shape - Rect");
    ak(br.property("ADBE Vector Rect Size"), [[2, [ww, bar]], [20, [ww, wh]]], "G6");
    ak(br.property("ADBE Vector Rect Position"), [[2, [wx + ww / 2, wy + bar / 2]], [20, [wx + ww / 2, wy + wh / 2]]], "G6");
    ak(OPA(body), [[0, 0], [4, 100]], "G1"); ak(OPA(chrome), [[0, 0], [4, 100]], "G1");
    ak(OPA(addr), [[2, 0], [8, 70]], "G1"); ak(OPA(slot), [[16, 0], [24, 30]], "G1");
    if (edge) ak(OPA(edge), [[18, 0], [24, 100]], "G1");
    // ---- cards
    var cx = 1240, cw = 584, px = cx + 36, pr = cx + cw - 36;
    function card(y, h, nm) { return outlineL(c, cx, y, cw, h, 32, th.fg, 2, "CARD " + nm); }
    function label(s, x, y, just, nm) { return T(c, s, {font: F.mono, size: 20, color: th.fg, x: x, y: y, tracking: 100, just: just, name: "LABEL " + nm}); }
    function dock(nm, shown, carried, f) {                  // shown: fade in with the dock; carried: only ride along
      var n = originNull(c, "CARD " + nm + " — docks"), all = shown.concat(carried);
      for (q = 0; q < all.length; q++) { all[q].parent = n; mb(all[q]); }
      ak(POS(n), [[f, [140, 0, 0]], [f + 14, [0, 0, 0]]], "G3");
      for (q = 0; q < shown.length; q++) ak(OPA(shown[q]), [[f, 0], [f + 7, OPA(shown[q]).value]], "G1");
      return n;
    }
    // 1 market — "pick your city … San Francisco"
    var fCard1 = Math.max(0, Math.round(FC(224.08)) - 3), fPick = Math.round(FC(224.88)) - 1;
    var c1 = card(128, 160, "market"), l1 = label("MARKET", px, 184, "L", "market");
    var trk = outlineL(c, px, 208, 512, 56, 28, th.fg, 2, "MARKET track");
    var tcx = px + 4 + 126;
    var thumb = fillBox(c, px + 4, 212, 252, 48, 24, th.fg, "MARKET thumb — San Francisco");
    ANC(thumb).setValue([tcx, 236]); POS(thumb).setValue([tcx, 236]);
    var sfOff = T(c, "San Francisco", {font: F.reg, size: 24, color: th.fg, x: tcx, y: 245, tracking: -10, just: "C", name: "MARKET San Francisco"});
    var sfOn = T(c, "San Francisco", {font: F.med, size: 24, color: th.onFg, x: tcx, y: 245, tracking: -10, just: "C", name: "MARKET San Francisco (selected)"});
    var ny = T(c, "New York", {font: F.reg, size: 24, color: th.fg, x: px + 384, y: 245, tracking: -10, just: "C", name: "MARKET New York"});
    dock("1 market", [c1, l1, trk, sfOff, ny], [thumb, sfOn], fCard1);
    ak(SCL(thumb), [[fPick, [40, 100, 100]], [fPick + 8, [100, 100, 100]]], "G3");
    ak(OPA(thumb), [[fPick, 0], [fPick + 3, 100]], "G1");
    sfOff.outPoint = (fPick + 2) / FR; sfOn.inPoint = (fPick + 2) / FR;
    // 2 the DP line — "loads in those rates": $1,450 rolls in, digit by digit
    var fRate = Math.round(FC(227.38)), fCard2 = fRate - 6;
    var c2 = card(312, 210, "DP"), l2a = label("DP", px, 368, "L", "DP"), l2b = label("PER DAY", pr, 368, "R", "per day");
    var fo = {font: F.reg, size: 140, tracking: -30}, rx = px - 6, by = 488, LD = 122, str = "$1,450", org = [], strips = [], di = 0;
    for (i = 0; i < str.length; i++) org.push(Math.round(originIn(c, str, i, fo) * 10) / 10);
    var cur = T(c, "$", {font: F.reg, size: 140, color: th.fg, x: rx + org[0], y: by, tracking: -30, name: "DP rate $"});
    var com = T(c, ",", {font: F.reg, size: 140, color: th.fg, x: rx + org[2], y: by, tracking: -30, name: "DP rate ,"});
    for (i = 0; i < str.length; i++) {
      var ch = str.charAt(i);
      if (!/[0-9]/.test(ch)) continue;
      var n = Number(ch) == 0 ? 10 : Number(ch), ss = "";
      for (var j = 0; j <= n; j++) ss += String(j % 10) + (j < n ? "\r" : "");
      var sp = T(c, ss, {font: F.reg, size: 140, color: th.fg, x: rx + org[i], y: by, tracking: -30, leading: LD, name: "DP rate digit " + ch + " (rolls 0 → " + ch + ")"});
      addMask(sp, "ONE DIGIT window — cap height to baseline", [0, 10]).property("ADBE Mask Shape").setValue(rectShape(-40, -108, 150, 8));
      var f0 = fCard2 + 4 + di * 3;                          // rolls while the card settles, so the zeros barely show
      ak(textAnim(sp, "ROLL", "ADBE Text Position 3D", [0, 0, 0]), [[f0, [0, 0, 0]], [f0 + 20 + di * 2, [0, -n * LD, 0]]], "G6");
      strips.push(sp); di++;
    }
    dock("2 DP", [c2, l2a, l2b, cur, com].concat(strips), [], fCard2);
    // 3 the lines people forget — each row drops in on its word
    var fCard3 = Math.round(FC(230.42)) - 4;
    var c3 = card(546, 250, "added"), l3 = label("ADDED FOR YOU", px, 602, "L", "added");
    var rowsN = ["Meals", "Payroll", "Tax"], rowT = [232.94, 233.40, 233.82], carried3 = [];
    for (var r = 0; r < 3; r++) {
      var yl = 624 + r * 52, fr0 = Math.round(FC(rowT[r])) - 2;
      var hr = hairline(c, [px, yl], [pr, yl], th.fg, 1, 25, undefined, undefined, "ADDED rule " + (r + 1));
      holdKeys(OPA(hr), [[0, 0], [fr0, 100]]);
      var rt = T(c, rowsN[r], {font: F.reg, size: 30, color: th.fg, x: px, y: yl + 38, tracking: -10, name: "ADDED " + rowsN[r]});
      addMask(rt, "ROW band", 0).property("ADBE Mask Shape").setValue(rectShape(-20, -36, 560, 16));
      ak(textAnim(rt, "SLOT — drops into the row", "ADBE Text Position 3D", [0, -48, 0]), [[fr0, [0, -48, 0]], [fr0 + 8, [0, 0, 0]]], "G3");
      var rd = dot(c, pr - 6, yl + 27, 12, rowsN[r] == "Payroll" ? P.signal : th.fg, "ADDED " + rowsN[r] + " dot");
      addMask(rd, "ROW band", 0).property("ADBE Mask Shape").setValue(rectShape(-12, -25, 12, 25));
      ak(gxf(root(rd).property("dot")).property("ADBE Vector Position"), [[fr0 + 2, [0, -40]], [fr0 + 10, [0, 0]]], "G3");
      carried3.push(hr, rt, rd);
    }
    dock("3 added", [c3, l3], carried3, fCard3);
    // 4 the client view — docks on "before you send it", flips on "one click"
    var fCard4 = Math.round(FC(238.20)) - 4, fFlip = Math.round(FC(239.90)) - 1;
    var c4 = card(820, 110, "client"), l4 = T(c, "Client view", {font: F.reg, size: 34, color: th.fg, x: px, y: 887, tracking: -10, name: "CLIENT view"});
    var tx = pr - 104, ty = 851, tg = shapeLayer(c, "TOGGLE client view");
    var gk = grp(tg, "knob"); ellPath(gk, tx + 24, ty + 24, 32); addFill(gk, th.fg);
    var gon = grp(tg, "track on"); rectPath(gon, tx, ty, 104, 48, 24); addFill(gon, th.fg, 0);
    var goff = grp(tg, "track off"); rectPath(goff, tx + 1, ty + 1, 102, 46, 23); addStroke(goff, th.fg, 2, 100);
    dock("4 client view", [c4, l4, tg], [], fCard4);
    var K = root(tg).property("knob"), KV = K.property("ADBE Vectors Group");
    ak(gxf(K).property("ADBE Vector Position"), [[fFlip, [0, 0]], [fFlip + 8, [56, 0]]], "G4");
    ak(KV.property("ADBE Vector Shape - Ellipse").property("ADBE Vector Ellipse Size"), [[fFlip, [32, 32]], [fFlip + 8, [38, 38]]], "G4");
    holdKeys(KV.property("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color"), [[0, th.fg], [fFlip + 3, th.knobOn]]);
    ak(root(tg).property("track on").property("ADBE Vectors Group").property("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Opacity"), [[fFlip + 1, 0], [fFlip + 5, 100]], "G1");
    grainL(c, th.grain);
    var fRows = Math.round(FC(233.82)) + 12;
    if (th == LIGHT) {
      shot(c, 9, "C1_calc-open"); shot(c, fPick + 10, "C2_calc-market"); shot(c, fRate + 12, "C3_calc-rate-rolling");
      shot(c, fRate + 40, "C4_calc-rate"); shot(c, fRows, "C5_calc-rows"); shot(c, fFlip + 14, "C6_calc-client-view");
    } else shot(c, fRows, "N2_calc-dark");
    lg("calculator (" + th.name + "): cards " + fCard1 + "/" + fCard2 + "/" + fCard3 + "/" + fCard4 + ", pick SF " + fPick + ", rate " + fRate +
       ", rows " + (Math.round(FC(rowT[0])) - 2) + "/" + (Math.round(FC(rowT[1])) - 2) + "/" + (Math.round(FC(rowT[2])) - 2) + ", flip " + fFlip + " of " + Math.round(fEnd) +
       "; digit origins " + org.join(", "));
    return c;
  }

  // ===================================================================
  // REFUND (board 16) — one input field. The pill opens out of the send button, "refund" is typed behind the
  // orange caret on the word, the thirty day ticks grow left to right on "30", and at the end the button is
  // pressed and the whole field is sent up and out, into the end card.
  function buildRefund(th, fold, tIn, tOut, E) {
    var fEnd = (tOut - tIn) * FR;
    var c = scene("SCN — Ad · Refund" + th.sfx, tOut - tIn, fold, th);
    bgSolid(c, th.bg, "BG " + th.name);
    function FC(src) { return (E(src) - tIn) * FR; }
    var x = 440, y = 380, w = 1040, h = 160, cy = y + h / 2, bx = x + w - 84, i, f;
    var grpN = centreNull(c, "FIELD — sent up at the end");
    var pill = shapeLayer(c, "PILL"), gp = grp(pill, "pill"); rectPath(gp, x, y, w, h, h / 2); addFill(gp, th.card);
    if (th.shadow) softShadow(pill);
    var lab = T(c, "SUBJECT", {font: F.mono, size: 20, color: th.sub, x: x + 72, y: cy + 7, tracking: 100, name: "PILL label"});
    var wo = {font: F.med, size: 88, tracking: -20}, wx0 = x + 268, caretX = [wx0 + 2];
    for (i = 1; i <= 6; i++) caretX.push(wx0 + inkRight(c, "refund".substr(0, i), wo) + 10);
    var word = T(c, "refund", {font: F.med, size: 88, color: th.fg, x: wx0, y: cy + 30, tracking: -20, name: "PILL word (typed)"});
    var an = word.property("ADBE Text Properties").property("ADBE Text Animators").addProperty("ADBE Text Animator");
    an.name = "TYPE — one letter at a time";
    an.property("ADBE Text Animator Properties").addProperty("ADBE Text Opacity").setValue(0);
    an.property("ADBE Text Selectors").addProperty("ADBE Text Selector");
    var sel = word.property("ADBE Text Properties").property("ADBE Text Animators").property("TYPE — one letter at a time").property("ADBE Text Selectors").property(1);
    try { sel.property("ADBE Text Range Advanced").property("ADBE Text Range Shape").setValue(1); } catch (e1) {}
    try { sel.property("ADBE Text Range Advanced").property("ADBE Text Selector Smoothness").setValue(0); } catch (e2) {}
    sel.property("ADBE Text Percent End").setValue(100);
    var fOpen = 3, fCaret = fOpen + 13, fType = Math.max(fCaret + 2, Math.round(FC(245.46))), step = 3, fDone = fType + 5 * step, fPress = Math.round(fEnd) - 18;
    var st = [[0, 0]], ck = [[0, [caretX[0], 0]]];
    for (i = 1; i <= 6; i++) { st.push([fType + (i - 1) * step, i / 6 * 100]); ck.push([fType + (i - 1) * step, [caretX[i], 0]]); }
    holdKeys(sel.property("ADBE Text Percent Start"), st);
    var caret = shapeLayer(c, "CARET"), gc = grp(caret, "caret"); rectPath(gc, 0, cy - 46, 6, 92, 0); addFill(gc, P.signal);
    holdKeys(POS(caret), ck);
    var bl = [[0, 0]], on = true;                          // blinks while it waits, solid while typing, gone once sent
    for (f = fCaret; f < fType; f += 12) { bl.push([f, on ? 100 : 0]); on = !on; }
    bl.push([fType, 100]); on = true;
    for (f = fDone + 12; f < fPress; f += 12) { on = !on; bl.push([f, on ? 100 : 0]); }
    bl.push([fPress, 0]);
    holdKeys(OPA(caret), bl);
    // send button (the arrow group first, so it draws on top)
    var sb = shapeLayer(c, "SEND button"), ga = grp(sb, "arrow");
    pathShape(ga, [[bx, cy + 20], [bx, cy - 20]], false); pathShape(ga, [[bx - 16, cy - 4], [bx, cy - 20], [bx + 16, cy - 4]], false);
    addStroke(ga, th.onFg, 3.5, 100);
    var gd = grp(sb, "disc"); ellPath(gd, bx, cy, 104); addFill(gd, th.fg);
    ANC(sb).setValue([bx, cy]); POS(sb).setValue([bx, cy]);
    // the pill opens out of the button
    var rr = root(pill).property("pill").property("ADBE Vectors Group").property("ADBE Vector Shape - Rect");
    ak(rr.property("ADBE Vector Rect Size"), [[fOpen, [h, h]], [fOpen + 16, [w, h]]], "G6");
    ak(rr.property("ADBE Vector Rect Position"), [[fOpen, [x + w - h / 2, cy]], [fOpen + 16, [x + w / 2, cy]]], "G6");
    ak(OPA(pill), [[0, 0], [fOpen, 100]], "G1");
    ak(SCL(sb), [[0, [0, 0, 100]], [7, [100, 100, 100]], [fPress, [100, 100, 100]], [fPress + 3, [90, 90, 100]], [fPress + 8, [100, 100, 100]]], ["G3", "LIN", "G1", "G3"]);
    ak(OPA(lab), [[fOpen + 10, 0], [fOpen + 16, 100]], "G1");
    // thirty days, thirty ticks
    var mx = x + 16, my = 620, sw = 6, gap = (1008 - 30 * sw) / 29, fTk = Math.round(FC(246.72)) - 6;
    var seg = shapeLayer(c, "DAYS (30)");
    for (i = 0; i < 30; i++) { var gs = grp(seg, "day " + (i + 1)); rectPath(gs, mx + i * (sw + gap), my, sw, 56, 2); addFill(gs, th.fg); }
    for (i = 0; i < 30; i++) {
      var X = gxf(root(seg).property(i + 1)), foot = [mx + i * (sw + gap) + sw / 2, my + 56];
      X.property("ADBE Vector Anchor").setValue(foot); X.property("ADBE Vector Position").setValue(foot);
      var fi = fTk + Math.round(i * 0.6);
      ak(X.property("ADBE Vector Scale"), [[fi, [100, 0]], [fi + 6, [100, 100]]], "G1");
    }
    var dl = T(c, "30 DAYS", {font: F.mono, size: 20, color: th.fg, x: mx, y: my + 108, tracking: 140, name: "DAYS label"});
    ak(OPA(dl), [[fTk + 12, 0], [fTk + 20, 100]], "G1");
    var kids = [pill, lab, word, caret, sb, seg, dl];
    for (i = 0; i < kids.length; i++) { kids[i].parent = grpN; mb(kids[i]); }
    ak(POS(grpN), [[fEnd - 11, [960, 540, 0]], [fEnd, [960, -260, 0]]], "G2");     // sent
    grainL(c, th.grain);
    if (th == LIGHT) { shot(c, fCaret + 3, "R1_refund-open"); shot(c, fType + 7, "R2_refund-typing"); shot(c, fTk + 26, "R3_refund-days"); shot(c, fEnd - 5, "R4_refund-sent"); }
    else shot(c, fTk + 26, "N3_refund-dark");
    lg("refund (" + th.name + "): open " + fOpen + ", typing " + fType + "–" + fDone + ", days " + fTk + ", press " + fPress + ", sent " + Math.round(fEnd - 11) + "–" + Math.round(fEnd));
    return c;
  }

  // ===================================================================
  // END CARD (board 17) — $49 assembles as its tracking closes up, the terms come in above it, the address bar
  // lands on "dayrate.video", and on "link is down below" the orange arrow drops in and keeps nudging down.
  function buildEnd(th, fold, tIn, tOut, E) {
    var fEnd = (tOut - tIn) * FR;
    var c = scene("SCN — Ad · End card" + th.sfx, tOut - tIn, fold, th);
    bgSolid(c, th.bg, "BG " + th.name);
    function FC(src) { return (E(src) - tIn) * FR; }
    var base = 900;
    var price = T(c, "$49", {font: F.reg, size: 360, color: th.fg, x: 160, y: base, tracking: -40, name: "PRICE"});
    try { ak(textAnim(price, "ASSEMBLE — tracking closes", "ADBE Text Tracking Amount", 160), [[0, 160], [20, 0]], "G6"); }
    catch (et) { lg("end card: tracking animator not available (" + String(et.message) + ")"); }
    ak(OPA(price), [[0, 0], [6, 100]], "G1");
    var terms = T(c, "Once  ·  No subscription", {font: F.reg, size: 36, color: th.sub, x: 176, y: base - 312, tracking: -10, name: "PRICE terms"});
    ak(OPA(terms), [[8, 0], [18, 100]], "G1");
    var u = T(c, "dayrate.video", {font: F.med, size: 44, color: th.fg, x: 0, y: 0, tracking: -10, name: "ADDRESS"});
    var ur = RC(u), cwid = ur.width + 88, right = 1656, cxl = right - cwid;
    POS(u).setValue([cxl + 44 - ur.left, base - 44 + 16]);
    var cap = outlineL(c, cxl, base - 88, cwid, 88, 44, th.fg, 2, "ADDRESS bar");
    var nl = c.layers.addNull(c.duration); nl.name = "ADDRESS — lands"; nl.label = 11;
    ANC(nl).setValue([cxl + cwid / 2, base - 44, 0]); POS(nl).setValue([cxl + cwid / 2, base - 44, 0]);
    u.parent = nl; cap.parent = nl; mb(u); mb(cap);
    var fAd = Math.max(4, Math.round(FC(250.70)) - 2);
    ak(SCL(nl), [[fAd, [106, 106, 100]], [fAd + 10, [100, 100, 100]]], "G3");
    ak(OPA(u), [[fAd, 0], [fAd + 3, 100]], "G1"); ak(OPA(cap), [[fAd, 0], [fAd + 3, 100]], "G1");
    var ar = shapeLayer(c, "ARROW down"), ga = grp(ar, "arrow"), ax = 1712;
    pathShape(ga, [[ax, base - 82], [ax, base - 6]], false); pathShape(ga, [[ax - 22, base - 28], [ax, base - 6], [ax + 22, base - 28]], false);
    addStroke(ga, P.signal, 4, 100);
    var fAr = Math.round(FC(252.32)) - 4;
    ak(OPA(ar), [[fAr, 0], [fAr + 4, 100]], "G1");
    ak(POS(ar), [[fAr, [0, -30]], [fAr + 10, [0, 0]]], "G3");
    POS(ar).expression = "var t0 = " + ((fAr + 10) / FR).toFixed(3) + ";\ntime < t0 ? value : value + [0, 8 * Math.pow(Math.max(0, Math.sin((time - t0) * Math.PI * 1.6)), 2)];";
    mb(ar); mb(price);
    grainL(c, th.grain);
    if (th == LIGHT) { shot(c, 9, "E1_end-assemble"); shot(c, fAd + 12, "E2_end-address"); shot(c, fAr + 16, "E3_end-arrow"); }
    else shot(c, fAr + 16, "N4_end-dark");
    lg("end card (" + th.name + "): price 0–20, address " + fAd + ", arrow " + fAr + " of " + Math.round(fEnd));
    return c;
  }

  // ===================================================================
  // LOWER THIRD (board 13) — the minute-1 status line: orange dot, caps, divider, address in mono, over the
  // board's bottom scrim. The dot pops on "built"; on "Day Rate" the name and address wipe out of it; at the
  // end the wipe closes back into the dot and the dot goes.
  function buildLT(fold, tIn, tOut, E) {
    var dur = tOut - tIn, fEnd = dur * FR, i;
    var c = scene("OVL — Lower third · Dayrate", dur, fold, LIGHT);
    function FC(src) { return (E(src) - tIn) * FR; }
    var M = 96, by = 1080 - M;
    var scr = c.layers.addSolid([0, 0, 0], "SCRIM bottom", 1920, 1080, 1, dur);
    addMask(scr, "fade up", [0, 288]).property("ADBE Mask Shape").setValue(rectShape(-200, 1080 - 320, 2120, 1280));
    var dt = dot(c, M + 7, by - 7, 14, P.signal, "LT dot");
    var nm = T(c, "DAYRATE", {font: F.med, size: 20, color: P.chalk, x: M + 30, y: by, tracking: 120, name: "LT name"});
    var nr = RC(nm), dx = M + 30 + nr.left + nr.width + 22;
    var dv = hairline(c, [dx, by - 17], [dx, by + 3], P.chalk, 1, 45, undefined, undefined, "LT divider");
    var ad = T(c, "dayrate.video", {font: F.mono, size: 20, color: P.chalk, x: dx + 22, y: by, tracking: 0, opacity: 80, name: "LT address"});
    var arr = RC(ad), xEnd = dx + 22 + arr.left + arr.width + 16;
    var fPop = Math.max(0, Math.round(FC(214.50)) - 2), fW = Math.max(fPop + 6, Math.round(FC(215.14)) - 4), fC = Math.round(fEnd) - 18;
    ak(SCL(dt), [[fPop, [0, 0, 100]], [fPop + 7, [100, 100, 100]], [fEnd - 6, [100, 100, 100]], [fEnd, [0, 0, 100]]], ["G3", "LIN", "G2"]);
    var x0 = M + 18, txts = [nm, dv, ad];
    for (i = 0; i < txts.length; i++) {
      var m = compMask(txts[i], "WIPE — out of the dot", [10, 0]);
      var k0 = m.at(x0, by - 40, x0 + 1, by + 20), k1 = m.at(x0, by - 40, xEnd, by + 20);
      ak(m.shape, [[fW, k0], [fW + 16, k1], [fC, k1], [fC + 12, k0]], ["G6", "LIN", "G4"]);
    }
    ak(OPA(scr), [[Math.max(0, fPop - 2), 0], [fPop + 8, 40], [fEnd - 10, 40], [fEnd, 0]], ["G1", "LIN", "G1"]);
    shot(c, fPop + 6, "T1_lt-dot"); shot(c, fW + 8, "T2_lt-wipe"); shot(c, fW + 30, "T3_lt-held");
    lg("lower third: dot " + fPop + ", wipe " + fW + "–" + (fW + 16) + ", close " + fC + ", end " + Math.round(fEnd));
    return c;
  }

  // ===================================================================
  // CHAPTER 03 — your chapter card exactly (it's Chapter 02, itself a copy of your Chapter 01): light form, rules,
  // crosshair, index slide, TextEvo letters, 120 -> 100 settle. Only the words change. The slot is longer than your
  // card, so the comp is lengthened and the drifts that run to its end carry on to the cut instead of freezing
  // (the light's position at the same speed; the null and the light's shape keep their ease, spread to the end).
  // Same as AE/scripts/fix_chapter3.jsx, which applied this to the saved project on 2026-10-31.
  function buildChapter3(src, fold, dur) {
    var c = src.duplicate();
    c.name = "SCN — Chapter 03 · Four things. Before call time."; c.parentFolder = fold; c.comment = TAG;
    function setText(l, s) { var p = l.property("ADBE Text Properties").property("ADBE Text Document"); var td = p.value; td.text = s; p.setValue(td); }
    setText(c.layer("INDEX"), "CHAPTER 03");
    setText(c.layer("TITLE"), "FOUR THINGS.\rBEFORE CALL TIME.");
    var oldD = c.duration, i;
    c.duration = dur;
    for (i = 1; i <= c.numLayers; i++) if (c.layer(i).outPoint >= oldD - 0.05) c.layer(i).outPoint = dur;
    function moveLast(q, v) {
      var n = q.numKeys; if (!n || Math.abs(q.keyTime(n) - oldD) > 0.02) return false;
      var val = (v !== undefined) ? v : q.keyValue(n);
      var inT = q.keyInInterpolationType(n), outT = q.keyOutInterpolationType(n);
      var inE = q.keyInTemporalEase(n), outE = q.keyOutTemporalEase(n), sp = null;
      try { if (q.isSpatial) sp = [q.keyInSpatialTangent(n), q.keyOutSpatialTangent(n)]; } catch (e) {}
      q.removeKey(n);
      var idx = q.addKey(dur);
      q.setValueAtKey(idx, val); q.setInterpolationTypeAtKey(idx, inT, outT); q.setTemporalEaseAtKey(idx, inE, outE);
      if (sp) try { q.setSpatialTangentsAtKey(idx, sp[0], sp[1]); } catch (e) {}
      return true;
    }
    var nul = c.layer("Null 31"), atm = c.layer("ATMOS — grainy light form"), moved = [];
    var np = nul.property("ADBE Transform Group").property("ADBE Position");
    if (np.dimensionsSeparated) {
      if (moveLast(nul.property("ADBE Transform Group").property("ADBE Position_0"))) moved.push("null X");
      if (moveLast(nul.property("ADBE Transform Group").property("ADBE Position_1"))) moved.push("null Y");
    } else if (moveLast(np)) moved.push("null");
    var ap = POS(atm);
    if (ap.numKeys == 2) {
      var a0 = ap.keyValue(1), a1 = ap.keyValue(2), t0 = ap.keyTime(1), f = (dur - t0) / (ap.keyTime(2) - t0);
      if (moveLast(ap, [a0[0] + (a1[0] - a0[0]) * f, a0[1] + (a1[1] - a0[1]) * f, a0.length > 2 ? a0[2] : 0])) moved.push("light position");
    }
    if (moveLast(atm.property("ADBE Root Vectors Group").property("form").property("ADBE Vectors Group").property("ADBE Vector Shape - Group").property("ADBE Vector Shape"))) moved.push("light shape");
    shot(c, 20, "H1_chapter-letters"); shot(c, 40, "H2_chapter-settled"); shot(c, dur * FR - 12, "H3_chapter-held");
    lg("chapter 03: your card, " + oldD.toFixed(2) + " -> " + dur.toFixed(2) + " s, carried to the cut: " + moved.join(", "));
    return c;
  }

  // ===================================================================
  // FOUR THINGS (board 19, RECREATION) — board 08's mono list. The lines decode into place (scrambled letters
  // lock left to right); on "the money" the orange marker steps onto line one and it turns ink; its bracket ticks
  // on "first"; on "paid in full" the lines below step down one row and the fact decodes into the gap.
  // Lines 2–4 stay grey and unticked here: they are said in minute 4.
  function buildChecklist(fold, tIn, tOut, E) {
    var fEnd = (tOut - tIn) * FR;
    var c = scene("SCN — Four things (RECREATION)", tOut - tIn, fold, {bg: P.list});
    bgSolid(c, P.list, "BG list");
    function FC(src) { return (E(src) - tIn) * FR; }
    var s = 48, lead = 74, i, mo = {font: F.mono, size: s};
    var adv = (inkRight(c, "0000000000", mo) - inkRight(c, "0", mo)) / 9;
    var x0 = Math.round((1920 - 39 * adv) / 2), y0 = 330, x1 = x0 + 4 * adv;
    function row(r) { return y0 + r * lead; }
    function Ln(str, x, r, col, nm) { return T(c, str, {font: F.mono, size: s, color: col, x: x, y: row(r), tracking: 0, name: nm}); }
    function dec(l, f0) { return decode(l, f0, Math.max(8, Math.round(textLen(l) * 0.5)), 5); }
    T(c, "RECREATION", {font: F.mono, size: 20, color: P.ink, x: 1744, y: 132, tracking: 100, just: "R", name: "TOP recreation"});
    var head = Ln("PRE-SHOOT", x0, 0, P.ink, "HEAD");
    var it1 = Ln("[ ] The money clears first.", x1, 2, P.grey, "ITEM 1");
    it1.property("ADBE Effect Parade").addProperty("ADBE Fill");
    var rest = [Ln("[ ] Insurance covers the location.", x1, 3, P.grey, "ITEM 2"),
                Ln("[ ] Access and parking.", x1, 4, P.grey, "ITEM 3"),
                Ln("[ ] The call time goes to everyone.", x1, 5, P.grey, "ITEM 4")];
    var fSettled = dec(head, 0);
    fSettled = Math.max(fSettled, dec(it1, 3));
    for (i = 0; i < 3; i++) fSettled = Math.max(fSettled, dec(rest[i], 6 + 3 * i));
    // "the money": the marker steps in, line one goes ink
    var fNow = Math.round(FC(285.32)) - 2;
    holdKeys(it1.property("ADBE Effect Parade").property("ADBE Fill").property("ADBE Fill-0002"), [[0, P.grey], [fNow, P.ink]]);
    var mk = Ln("→", x0, 2, P.signal, "MARKER — the line being said");
    holdKeys(OPA(mk), [[0, 0], [fNow, 100]]);
    holdKeys(POS(mk), [[0, [x0 - 2 * adv, row(2)]], [fNow + 2, [x0 - adv, row(2)]], [fNow + 4, [x0, row(2)]]]);
    // "first": the bracket ticks
    var fTick = Math.round(FC(286.10)) - 1;
    var it1b = Ln("[●] The money clears first.", x1, 2, P.ink, "ITEM 1 — ticked");
    it1.outPoint = fTick / FR; it1b.inPoint = fTick / FR;
    // "paid in full": the lines below make room, the fact decodes in
    var fIns = Math.round(FC(288.06)) - 8, fFact = fIns + 5;
    for (i = 0; i < 3; i++) ak(POS(rest[i]), [[fIns, [x1, row(3 + i)]], [fIns + 6, [x1, row(4 + i)]]], "G4");
    var fact = Ln("Paid in full before call time.", x1 + 4 * adv, 3, P.ink, "ITEM 1 — fact");
    var fFactDone = dec(fact, fFact);
    for (i = 1; i <= c.numLayers; i++) mb(c.layer(i));
    grainL(c, 2);
    shot(c, 8, "K1_four-decode"); shot(c, fNow + 6, "K2_four-marker"); shot(c, fTick + 4, "K3_four-ticked"); shot(c, fIns + 3, "K4_four-insert"); shot(c, fFactDone + 8, "K5_four-fact");
    lg("checklist: mono advance " + adv.toFixed(2) + " (board 31.2), x0 " + x0 + ", decoded by " + fSettled + ", marker " + fNow + ", tick " + fTick +
       ", insert " + fIns + ", fact " + fFact + "–" + fFactDone + ", end " + Math.round(fEnd));
    return c;
  }
})();
