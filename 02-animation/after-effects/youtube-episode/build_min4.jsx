// =====================================================================
// EP1 — MINUTE 4 on the main timeline: "four things" items 2–4, the handoff, the paperwork, the take.
// Additive: every layer / comp / folder it makes carries the comment "v2 min4"; re-running replaces only those.
// Starts where minute 3's last A-roll ends. MAIN gets longer; the layers that span the whole comp (grades,
// grain, Null 30) follow the new end. Nothing is saved or rendered; check stills go to AE/boards/_min4_frames/.
//
// Built from boards 20–24 (design_boards_m4.jsx): same layout, type, colour and copy.
// No move repeats minutes 1–3. New here, each on the word that it shows:
//   checklist    the orange marker holds one reading line and the list scrolls under it; the rows around the
//                line being said open to make room; lines that are done dim; each bracket's dot pops in on
//                the line's last word; each fact line appears word by word as he says it; line four is
//                highlighted at the end (an ink bar wipes across, the type turns to paper as it passes)
//   parking      the plan loads block by block out from Monday's location and creeps in; the curbs dash on
//                side by side; the caption grows up from its baseline; the crew (orange) keeps lapping the block
//   handoff      a dial turns one step per line (Wove arc): uploaded, link sent, opened by the editor — the third ticks
//   paperwork    a column addition: each line rises out of its own baseline on its word, the column re-centres
//                as it grows, the sum rule draws, the two lines go grey, the total drops out from under the rule
//                and the orange double rule closes it
//   call sheet   the frame is a z-folded sheet; it opens one panel per thing he lists, each panel swinging out
//                from the crease (a 2D squash that clears from shade to paper), the word printed on it
// B-roll (faceless, from other shoots, general lines only — same rule as minute 1) sits under GRADE 01:
//   "I carry an annual policy…" camera rig · "after the footage gets delivered" footage on a monitor ·
//   "you fixed the small stuff…" a hand on the lens · "the crew never has to think about anything else" a crew
//   member's back, eyes on the monitor.
// No label text anywhere (no RECREATION / HANDOFF / LOCATION stamps): every word on screen is one he says.
// A-roll keeps the edit language of minutes 1–3 (push, punch, drift); jump cuts change scale.
// One palette: list #F2F2F1, paper #E7E5E0, plan #EEEDEA, desk #DFDDD8, ink #141413, grey #8B8A85, orange #F26A1F.
// =====================================================================
$.evalFile(new File("<project>"));
$.evalFile(new File("<project>"));
CURVE.LIN = [0.3333, 0.3333, 0.6667, 0.6667];

(function () {
  var LOGF = new File(ROOT + "AE/scripts/build_min4_log.txt");
  LOGF.open("w"); LOGF.close();
  function lg(s) { LOGF.open("a"); LOGF.encoding = "UTF-8"; LOGF.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); LOGF.close(); }
  var hasUI = false;
  try { hasUI = (app.activeViewer != null) || (app.project.activeItem != null); } catch (e0) {}
  if (!hasUI) { lg("skipped: no open viewer (not the user's window)"); return; }

  var TAG = "v2 min4";
  var P = {
    paper: hex("#E7E5E0"), card: hex("#EFEDE9"), ink: hex("#141413"), grey: hex("#8B8A85"), signal: hex("#F26A1F"),
    list: hex("#F2F2F1"), plan: hex("#EEEDEA"), desk: hex("#DFDDD8")
  };
  var F = {reg: "HelveticaNowDisplay-Regular", med: "HelveticaNowDisplay-Medium", mono: "AzeretMono-Regular"};
  var OUT = ROOT + "AE/boards/_min4_frames/";
  var SHOTS = [];

  // The cut, in A-roll source seconds (verbatim word times from edit/work/a0.wav; every cut in the quietest
  // stretch of its gap). Removed: the false start "And number three.", the fumbled first take of "luckily both
  // shoots…" (and its first "Luckily"), "Now after the— now after the…" take 1, most of the pause before
  // "Crew invoices", and the first "It should all".
  var CLIPS = [
    {id: "F1", i: 294.35, o: 303.85, s: 50, t: "Number two. Insurance covers the location… A COI."},
    {id: "F2", i: 303.85, o: 305.76, s: 62, t: "No certificate, no shoot."},
    {id: "F3", i: 307.70, o: 324.30, s: 50, t: "Number three. Access and parking… Crew, lead and the client."},
    {id: "F4", i: 334.33, o: 343.60, s: 50, t: "luckily both shoots… started cutting right away."},
    {id: "F5", i: 348.97, o: 352.10, s: 62, t: "Now after the footage gets delivered, it's paperwork again."},
    {id: "F6", i: 352.80, o: 361.15, s: 50, t: "Crew invoices, payroll… while it's still small."},
    {id: "F7", i: 361.15, o: 365.50, s: 62, t: "My job is to make sure the crew never has to think about anything else."},
    {id: "F8", i: 367.80, o: 373.92, s: 50, t: "it should all magically unfold… how to shoot it."}
  ];

  app.beginUndoGroup("EP1 minute 4 — four things 2–4, handoff, paperwork");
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
    var main = null, scenesF = null, AROLL = null, k, i, q;
    for (k = 1; k <= app.project.numItems; k++) {
      var it = app.project.item(k);
      if (it instanceof CompItem && it.name == "EP1 — MAIN (first minute)") main = it;
      if (it instanceof FolderItem && /^02\s+SCENES$/.test(it.name)) scenesF = it;
      if (it instanceof FootageItem && it.file && it.file.name == "20261016_FX30524.MP4") AROLL = it;
    }
    if (!main || !scenesF || !AROLL) { lg("missing: main " + !!main + " scenes " + !!scenesF + " aroll " + !!AROLL); return; }

    // ---- re-run: remove only what this script made before
    for (i = main.numLayers; i >= 1; i--) if (main.layer(i).comment == TAG) main.layer(i).remove();
    for (k = app.project.numItems; k >= 1; k--) { var c0 = app.project.item(k); if (c0 instanceof CompItem && c0.comment == TAG) c0.remove(); }
    for (k = app.project.numItems; k >= 1; k--) { var f0 = app.project.item(k); if (f0 instanceof FolderItem && f0.comment == TAG && f0.numItems == 0) f0.remove(); }
    for (k = app.project.numItems; k >= 1; k--) {
      var s0 = app.project.item(k);
      if (s0 instanceof FootageItem && s0.mainSource instanceof SolidSource && s0.usedIn.length == 0 && /^(BG (paper|list|plan|desk)|FINISH grain|FADE top|PANEL \d — .*)$/.test(s0.name)) s0.remove();
    }
    var fold = app.project.items.addFolder("Minute 4 — four things 2–4, handoff, paperwork"); fold.parentFolder = scenesF; fold.comment = TAG;

    // ---- edit points (frame-snapped), starting where minute 3's last A-roll ends
    var fps = main.frameRate;
    function fr(t) { return Math.round(t * fps) / fps; }
    // minute 3's last clip (D10, source 291.10–294.35) ends where minute 4 starts; a first run of this script
    // stretched it to the comp end along with the whole-comp layers — put it back
    for (i = 1; i <= main.numLayers; i++) {
      var d10 = main.layer(i);
      if (d10.comment == "v2 min3" && /^A\s+291\.10/.test(d10.name)) d10.outPoint = fr(d10.inPoint + Math.round((294.35 - 291.10) * fps) / fps);
    }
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
    lg("minute 4: " + e0.toFixed(3) + " -> " + END.toFixed(3) + " (" + (END - e0).toFixed(2) + " s)");
    for (c = 0; c < CLIPS.length; c++) lg("  " + CLIPS[c].id + "  src " + CLIPS[c].i.toFixed(2) + "–" + CLIPS[c].o.toFixed(2) + "  edit " + CLIPS[c].ein.toFixed(3) + "–" + CLIPS[c].eout.toFixed(3) + "  @" + CLIPS[c].s + "  " + CLIPS[c].t);

    // ---- MAIN gets longer; whole-comp layers follow
    var oldDur = main.duration;
    if (END > oldDur + 0.001) {
      main.duration = END;
      for (i = 1; i <= main.numLayers; i++) {
        var Lx = main.layer(i);
        if (Lx.comment != TAG && !/^A\s+\d/.test(Lx.name) && Lx.outPoint >= oldDur - 0.5 / fps) { try { Lx.outPoint = END; lg("extended to the new end: " + Lx.name); } catch (ex) { lg("could not extend " + Lx.name); } }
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
    function push(C) {
      var S = C.s;
      kfInf(SCL(C.layer), [[C.ein, sv(S), 33, 6], [C.ein + 18 / fps, sv(S * 1.035), 85, 40], [C.eout - 6 / fps, sv(S * 1.0505), 85, 40]]);
    }
    function drift(C) { kfInf(SCL(C.layer), [[C.ein, sv(C.s), 85, 40], [C.eout - 6 / fps, sv(C.s * 1.015), 85, 40]]); }
    push(clip("F1"));
    drift(clip("F2"));
    push(clip("F4"));
    drift(clip("F5"));
    push(clip("F6"));
    push(clip("F7"));
    drift(clip("F8"));

    // ---- graphic timing in MAIN
    var ckIn = clip("F1").ein, ckOut = clip("F3").eout;
    var W = [[ckIn, fr(E(297.15))], [fr(E(300.45)), clip("F2").ein], [clip("F3").ein, fr(E(310.35))], [fr(E(317.70)), ckOut]];
    var pkIn = fr(E(310.35)), pkOut = fr(E(317.70));
    var hoIn = fr(E(336.75)), hoOut = clip("F4").eout;
    var paIn = clip("F6").ein, paOut = fr(E(356.55));
    var csIn = fr(E(370.24)), csOut = clip("F8").eout;

    var ck = buildChecklist(fold, ckIn, ckOut, E);
    var pk = buildParking(fold, pkIn, pkOut, E);
    var ho = buildHandoff(fold, hoIn, hoOut, E);
    var pa = buildPaper(fold, paIn, paOut, E);
    var cs = buildCallSheet(fold, csIn, csOut, E);

    function place(comp, tStart, tIn, tOut) {
      var Lp = main.layers.add(comp); Lp.comment = TAG;
      Lp.startTime = tStart; Lp.inPoint = tIn; Lp.outPoint = tOut;
      if (grade02) Lp.moveBefore(grade02);
      return Lp;
    }
    for (q = 0; q < W.length; q++) place(ck, ckIn, W[q][0], W[q][1]);
    place(pk, pkIn, pkIn, pkOut);
    place(ho, hoIn, hoIn, hoOut);
    place(pa, paIn, paIn, paOut);
    place(cs, csIn, csIn, csOut);
    lg("placed: checklist " + W[0][0].toFixed(3) + "–" + W[0][1].toFixed(3) + ", " + W[1][0].toFixed(3) + "–" + W[1][1].toFixed(3) + ", " +
       W[2][0].toFixed(3) + "–" + W[2][1].toFixed(3) + ", " + W[3][0].toFixed(3) + "–" + W[3][1].toFixed(3) + "; parking " + pkIn.toFixed(3) + "–" + pkOut.toFixed(3) +
       "; handoff " + hoIn.toFixed(3) + "–" + hoOut.toFixed(3) + "; paperwork " + paIn.toFixed(3) + "–" + paOut.toFixed(3) + "; call sheet " + csIn.toFixed(3) + "–" + csOut.toFixed(3));

    // ---- B-roll: faceless, other shoots, general lines only; under GRADE 01 so it gets the A-roll's grade
    var BR = [
      {f: "BTS/BTS_CARD 02/PRIVATE/M4ROOT/CLIP/C1200.MP4", src: 2.0, a: fr(E(297.15)), b: fr(E(300.45)), nm: "B  camera rig — I carry an annual policy"},
      {f: "BTS/BTS_CARD 02/PRIVATE/M4ROOT/CLIP/C1222.MP4", src: 1.6, a: clip("F5").ein, b: fr(E(350.64)), lift: true, nm: "B  footage on a monitor — after the footage gets delivered"},
      // a crew member walks across the top third from 0.9 s: framed in on the thumb and focus ring, below that band
      {f: "BTS Footage/C0133.MP4", src: 0.0, a: fr(E(358.56)), b: clip("F6").eout, s: 75, p: [975, 270], nm: "B  hand on the lens — you fixed the small stuff"},
      {f: "BTS/BTS_CARD 02/PRIVATE/M4ROOT/CLIP/C1231.MP4", src: 1.0, a: fr(E(363.14)), b: clip("F7").eout, nm: "B  eyes on the monitor — the crew never has to think about anything else"}
    ];
    var grade01 = null, brF = null;
    for (i = 1; i <= main.numLayers; i++) if (/^GRADE 01/.test(main.layer(i).name)) grade01 = main.layer(i);
    for (k = 1; k <= app.project.numItems; k++) { var bf = app.project.item(k); if (bf instanceof FolderItem && /^B-ROLL/.test(bf.name)) brF = bf; }
    for (q = BR.length - 1; q >= 0; q--) {
      var bs = BR[q], bfile = new File(ROOT + bs.f), bitem = null;
      for (k = 1; k <= app.project.numItems; k++) { var fi = app.project.item(k); if (fi instanceof FootageItem && fi.file && fi.file.fsName == bfile.fsName) bitem = fi; }
      if (!bitem) { bitem = app.project.importFile(new ImportOptions(bfile)); if (brF) bitem.parentFolder = brF; }
      var BL = main.layers.add(bitem);
      BL.name = bs.nm; BL.comment = TAG; BL.label = 9; BL.audioEnabled = false;
      BL.startTime = bs.a - bs.src; BL.inPoint = bs.a; BL.outPoint = bs.b;
      var s0 = bs.s || 50;                                                                // 50 = UHD -> 1080 full frame
      POS(BL).setValue(bs.p || [main.width / 2, main.height / 2]);
      kfInf(SCL(BL), [[bs.a, sv(s0), 85, 40], [bs.b - 1 / fps, sv(s0 * 1.03), 85, 40]]);  // a slow push
      if (bs.lift) {                                                                       // under-exposed clip: same lift as minute 1
        var lv = BL.property("ADBE Effect Parade").addProperty("ADBE Easy Levels2");
        lv.name = "MATCH — lift (under-exposed clip)";
        lv.property("ADBE Easy Levels2-0004").setValue(0.8);
        lv.property("ADBE Easy Levels2-0005").setValue(1.15);
      }
      if (grade01) BL.moveAfter(grade01);
      lg("b-roll " + bs.a.toFixed(3) + "–" + bs.b.toFixed(3) + "  src " + bs.src + "s  " + bs.nm + "  (" + bitem.width + "x" + bitem.height + " @ " + bitem.frameRate.toFixed(3) + ")");
    }

    var MT = [[E(298.6), "M01_annual-policy"], [E(304.9), "M02_no-certificate-punch"], [E(335.6), "M03_luckily"], [E(350.6), "M04_paperwork-again"],
              [E(358.6), "M05_both-wrapped"], [E(363.4), "M06_my-job-punch"], [E(368.4), "M07_unfold"], [END - 0.3, "M08_end"]];
    for (q = 0; q < MT.length; q++) SHOTS.push([main, fr(MT[q][0]), MT[q][1]]);
    lg("done — not saved");
  }

  // ===================================================================
  // shared helpers
  function scene(name, dur, fold, bgc) {
    var c = app.project.items.addComp(name, 1920, 1080, 1, dur, 24);
    c.parentFolder = fold; c.comment = TAG; c.motionBlur = true; c.bgColor = bgc;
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
  function ROT(l) { return TR(l).property("ADBE Rotate Z"); }
  function holdKeys(prop, list) {                      // [[frame, value]] stepped
    var q;
    for (q = 0; q < list.length; q++) prop.setValueAtTime(list[q][0] / FR, list[q][1]);
    for (q = 0; q < list.length; q++) { var ix = prop.nearestKeyIndex(list[q][0] / FR); prop.setInterpolationTypeAtKey(ix, KeyframeInterpolationType.HOLD, KeyframeInterpolationType.HOLD); }
  }
  function linKeys(prop, list) { for (var q = 0; q < list.length; q++) prop.setValueAtTime(list[q][0] / FR, list[q][1]); }
  function fillBox(c, x, y, w, h, r, color, name, opacity) {
    var l = shapeLayer(c, name); var g = grp(l, "box");
    rectPath(g, x, y, w, h, r); addFill(g, color, opacity);
    return l;
  }
  function mb(l) { try { l.motionBlur = true; } catch (e) {} return l; }
  function shot(c, f, nm) { SHOTS.push([c, Math.max(0, Math.min(c.duration - 1 / 24, Math.round(f) / 24)), nm]); }
  function originNull(c, name) {
    var n = c.layers.addNull(c.duration); n.name = name; n.label = 11;
    ANC(n).setValue([0, 0, 0]); POS(n).setValue([0, 0, 0]);
    return n;
  }
  function softShadow(l) {                                 // the call-sheet card's shadow (board 07)
    var sh = l.property("ADBE Effect Parade").addProperty("ADBE Drop Shadow");
    sh.property("ADBE Drop Shadow-0002").setValue(18); sh.property("ADBE Drop Shadow-0003").setValue(180);
    sh.property("ADBE Drop Shadow-0004").setValue(14); sh.property("ADBE Drop Shadow-0005").setValue(60);
  }
  function inkRight(c, s, o) {
    var t = T(c, s, {font: o.font, size: o.size, tracking: o.tracking || 0, color: [0, 0, 0], x: 0, y: 0, name: "tmp measure"});
    var r = t.sourceRectAtTime(0, false), v = r.left + r.width;
    t.remove();
    return v;
  }
  // move a text layer's anchor to the middle of its ink without moving it on screen
  function centreText(l) {
    var r = l.sourceRectAtTime(0, false), a = [r.left + r.width / 2, r.top + r.height / 2], p = POS(l).value;
    ANC(l).setValue(a); POS(l).setValue([p[0] + a[0], p[1] + a[1]]);
    return l;
  }
  function fillFx(l, col) {
    l.property("ADBE Effect Parade").addProperty("ADBE Fill");
    var p = l.property("ADBE Effect Parade").property("ADBE Fill").property("ADBE Fill-0002");
    p.setValue(col);
    return p;
  }
  function selector(l, anName, prop, v) {
    var an = l.property("ADBE Text Properties").property("ADBE Text Animators").addProperty("ADBE Text Animator");
    an.name = anName;
    an.property("ADBE Text Animator Properties").addProperty(prop).setValue(v);
    an.property("ADBE Text Selectors").addProperty("ADBE Text Selector");
    var s = l.property("ADBE Text Properties").property("ADBE Text Animators").property(anName).property("ADBE Text Selectors").property(1);
    try { s.property("ADBE Text Range Advanced").property("ADBE Text Range Shape").setValue(1); } catch (e1) {}
    s.property("ADBE Text Percent End").setValue(100);
    return s;
  }
  // the line appears word by word, each word on the frame he says it (times in source seconds)
  function byWord(l, str, times, FC) {
    var s = selector(l, "ON THE WORD", "ADBE Text Opacity", 0);
    try { s.property("ADBE Text Range Advanced").property("ADBE Text Selector Smoothness").setValue(0); } catch (e2) {}
    var words = str.split(" "), n = 0, keys = [[0, 0]], last = 0;
    for (var w = 0; w < words.length; w++) {
      n += words[w].length + (w < words.length - 1 ? 1 : 0);
      var f = Math.max(last + 1, FC(times[w]) - 1); last = f;
      keys.push([f, 100 * n / str.length]);
    }
    holdKeys(s.property("ADBE Text Percent Start"), keys);
    return last;
  }
  // the type grows up out of its baseline, left to right
  function growUp(l, f0, n) {
    var s = selector(l, "GROW — from the baseline", "ADBE Text Scale 3D", [100, 0, 100]);
    try { s.property("ADBE Text Range Advanced").property("ADBE Text Selector Smoothness").setValue(100); } catch (e2) {}
    ak(s.property("ADBE Text Percent Start"), [[f0, 0], [f0 + n, 100]], "G1");
  }

  // ===================================================================
  // FOUR THINGS, 2–4 (board 20). Continues board 19. The marker holds the reading line (y = R);
  // the list scrolls under it in four phases (item 1 → 2 → 3 → 4 on the reading line). Rows above the line
  // being said dim; rows below step down one more row to leave room for its fact line.
  function buildChecklist(fold, tIn, tOut, E) {
    var c = scene("SCN — Four things, 2–4", tOut - tIn, fold, P.list);
    bgSolid(c, P.list, "BG list");
    function FC(src) { return Math.round((E(src) - tIn) * FR); }
    var s = 48, lead = 74, R = 600, MV = 10, FD = 8, mo = {font: F.mono, size: s}, i, p;
    var adv = (inkRight(c, "0000000000", mo) - inkRight(c, "0", mo)) / 9;
    var x0 = Math.round((1920 - 39 * adv) / 2), x1 = x0 + 4 * adv, xf = x1 + 4 * adv;
    var fP = [0, FC(294.70) - 3, FC(308.26) - 3, FC(318.52) - 3], act = [2, 4, 6, 8];
    function Y(row, ph) { return R + (row - act[ph]) * lead; }
    var I = P.ink, G = P.grey;
    // name, text, x, row in each phase, colour changes [phase, colour], first colour, tick (source s), word times
    var EL = [
      {nm: "HEAD", s: "PRE-SHOOT", x: x0, rs: [0, 0, 0, 0], c0: I, cc: [[1, G]]},
      {nm: "ITEM 1", s: "[●] The money clears first.", x: x1, rs: [2, 2, 2, 2], c0: I, cc: [[1, G]]},
      {nm: "ITEM 1 — fact", s: "Paid in full before call time.", x: xf, rs: [3, 3, 3, 3], c0: I, cc: [[1, G]]},
      {nm: "ITEM 2", s: "[ ] Insurance covers the location.", x: x1, rs: [4, 4, 4, 4], c0: G, cc: [[1, I], [2, G]], tick: 296.58},
      {nm: "ITEM 2 — fact", s: "Every location gets its own COI.", x: xf, rs: [5, 5, 5, 5], c0: I, cc: [[2, G]], words: [300.70, 300.96, 301.72, 301.92, 302.08, 303.06]},
      {nm: "ITEM 3", s: "[ ] Access and parking.", x: x1, rs: [5, 6, 6, 6], c0: G, cc: [[2, I], [3, G]], tick: 309.62},
      {nm: "ITEM 3 — fact", s: "Monday: street parking only.", x: xf, rs: [7, 7, 7, 7], c0: I, cc: [[3, G]], words: [310.42, 311.80, 311.96, 312.10]},
      {nm: "ITEM 4", s: "[ ] The call time goes to everyone.", x: x1, rs: [6, 7, 8, 8], c0: G, cc: [[3, I]], tick: 320.30},
      {nm: "ITEM 4 — fact", s: "In writing: crew, lead, client.", x: xf, rs: [9, 9, 9, 9], c0: I, cc: [], words: [320.64, 321.06, 321.66, 322.26, 323.28]}
    ];
    var fHi = FC(323.58), item4 = null, item4Dot = null, logW = [];
    for (i = 0; i < EL.length; i++) {
      var e = EL[i];
      var l = T(c, e.s, {font: F.mono, size: s, color: e.c0, x: e.x, y: Y(e.rs[0], 0), tracking: 0, name: e.nm});
      var col = [[0, e.c0]], cur = e.c0;
      for (var q = 0; q < e.cc.length; q++) { var fc = fP[e.cc[q][0]]; col.push([fc, cur], [fc + FD, e.cc[q][1]]); cur = e.cc[q][1]; }
      linKeys(fillFx(l, e.c0), col);
      if (e.tick) {                                      // the dot pops into the bracket on the line's last word
        var d = T(c, "●", {font: F.mono, size: s, color: e.c0, x: e.x + adv, y: Y(e.rs[0], 0), tracking: 0, name: e.nm + " — tick"});
        centreText(d); d.parent = l;
        var fT = FC(e.tick);
        ak(SCL(d), [[fT, [0, 0, 100]], [fT + 5, [100, 100, 100]]], "G3");
        var dcol = col.slice(0);
        if (e.nm == "ITEM 4") { dcol.push([fHi, I], [fHi + 1, P.list]); item4Dot = d; }
        linKeys(fillFx(d, e.c0), dcol);
        logW.push(e.nm + " tick " + fT);
      }
      if (e.words) logW.push(e.nm + " " + byWord(l, e.s, e.words, FC));
      POS(l).setValue([e.x, Y(e.rs[0], 0)]);
      var keys = [];
      for (p = 1; p < 4; p++) keys.push([fP[p], [e.x, Y(e.rs[p - 1], p - 1)]], [fP[p] + MV, [e.x, Y(e.rs[p], p)]]);
      ak(POS(l), keys, "G5"); mb(l);
      if (e.nm == "ITEM 4") item4 = l;
    }
    T(c, "→", {font: F.mono, size: s, color: P.signal, x: x0, y: R, tracking: 0, name: "MARKER — the reading line"});
    // "the fourth line stays highlighted": an ink bar wipes across, the type turns to paper where it has passed
    var line4 = EL[7].s, bw = line4.length * adv + 28;
    var bar = fillBox(c, x1 - 14, R - 46, bw, 66, 0, P.ink, "ITEM 4 — highlight");
    ANC(bar).setValue([x1 - 14, R - 13]); POS(bar).setValue([x1 - 14, R - 13]);
    ak(SCL(bar), [[fHi, [0, 100, 100]], [fHi + 8, [100, 100, 100]]], "G1");
    var hi = T(c, line4.replace("[ ]", "[●]"), {font: F.mono, size: s, color: P.list, x: x1, y: R, tracking: 0, name: "ITEM 4 — on the highlight"});
    var hm = addMask(hi, "WIPE", 0).property("ADBE Mask Shape");
    ak(hm, [[fHi, rectShape(-14, -46, -14, 20)], [fHi + 8, rectShape(-14, -46, bw - 14, 20)]], "G1");
    // the top of the list fades as it scrolls up
    var fade = c.layers.addSolid(P.list, "FADE top", 1920, 1080, 1, c.duration);
    var m = addMask(fade, "top", [0, 150]);
    m.property("ADBE Mask Shape").setValue(rectShape(-50, -400, 1970, 120));
    grainL(c, 2);
    var f2s = FC(297.15), f3s = FC(307.70), f4s = FC(317.70);
    shot(c, 4, "K01_list-return"); shot(c, fP[1] + 5, "K02_scroll-to-2"); shot(c, FC(296.58) + 6, "K03_tick-2");
    shot(c, FC(301.95), "K04_coi-by-word"); shot(c, FC(303.40), "K05_coi-done"); shot(c, fP[2] + 6, "K06_scroll-to-3");
    shot(c, FC(309.62) + 6, "K07_tick-3"); shot(c, fP[3] + 12, "K08_on-4"); shot(c, FC(322.40), "K09_recipients");
    shot(c, fHi + 4, "K10_highlight-wipe"); shot(c, Math.round(c.duration * FR) - 2, "K11_hold");
    lg("checklist: adv " + adv.toFixed(2) + ", x0 " + x0 + ", phases " + fP.join("/") + ", highlight " + fHi + "; " + logW.join(", ") + "; windows at " + f2s + "/" + f3s + "/" + f4s);
    return c;
  }

  // ===================================================================
  // STREET PARKING (board 21). The plan loads block by block out from Monday's location and creeps in;
  // "street parking only": the curbs dash on, side by side, and the caption grows up from its baseline;
  // "the crew is circling around the block": the orange line keeps lapping the block, the dot at its head.
  function buildParking(fold, tIn, tOut, E) {
    var c = scene("SCN — Street parking (Monday)", tOut - tIn, fold, P.plan);
    bgSolid(c, P.plan, "BG plan");
    function FC(src) { return Math.round((E(src) - tIn) * FR); }
    var dur = Math.round(c.duration * FR), i, j, q;
    var cx = 1120, cy = 490, bw = 560, bh = 380, st = 136, r = 40, lx = cx, ly = cy + 90;
    var plan = originNull(c, "PLAN — creep in");
    ANC(plan).setValue([lx, ly, 0]); POS(plan).setValue([lx, ly, 0]);
    function onPlan(l) { l.parent = plan; return l; }
    // grid (board 06)
    var grid = shapeLayer(c, "GRID 40px");
    var gv = grp(grid, "v"); pathShape(gv, [[0, 0], [0, 1080]], false); addStroke(gv, P.ink, 1, 6);
    var rv = vecs(gv).addProperty("ADBE Vector Filter - Repeater"); rv.property("ADBE Vector Repeater Copies").setValue(49);
    rv.property("ADBE Vector Repeater Transform").property("ADBE Vector Repeater Position").setValue([40, 0]);
    var gh = grp(grid, "h"); pathShape(gh, [[0, 20], [1920, 20]], false); addStroke(gh, P.ink, 1, 6);
    var rh = vecs(gh).addProperty("ADBE Vector Filter - Repeater"); rh.property("ADBE Vector Repeater Copies").setValue(27);
    rh.property("ADBE Vector Repeater Transform").property("ADBE Vector Repeater Position").setValue([0, 40]);
    onPlan(grid);
    // blocks: the middle one first, then outwards
    var bx = [cx - bw / 2 - st - bw, cx - bw / 2, cx + bw / 2 + st], by = [cy - bh / 2 - st - bh, cy - bh / 2, cy + bh / 2 + st];
    var order = [[1, 1, 2], [0, 1, 4], [2, 1, 5], [1, 0, 6], [1, 2, 7], [0, 0, 9], [2, 0, 10], [2, 2, 11]];
    for (q = 0; q < order.length; q++) {
      i = order[q][0]; j = order[q][1];
      var mid = (i == 1 && j == 1);
      var bl = shapeLayer(c, mid ? "BLOCK — Monday's location" : "BLOCK " + i + j), g = grp(bl, "block");
      rectPath(g, bx[i], by[j], bw, bh, r); addStroke(g, P.ink, 2, mid ? 85 : 30);
      var fb = order[q][2];
      holdKeys(OPA(bl), [[0, 0], [fb, 50], [fb + 1, 100]]);
      onPlan(bl);
    }
    // curbs (street parking): one side after another on "street parking only"
    var fSt = FC(311.80) - 1, o = 16;
    var curb = shapeLayer(c, "CURBS — street parking");
    var X0 = bx[1] - o, X1 = bx[1] + bw + o, Y0 = by[1] - o, Y1 = by[1] + bh + o;
    var sides = [[[X0 + r, Y0], [X1 - r, Y0]], [[X1, Y0 + r], [X1, Y1 - r]], [[X1 - r, Y1], [X0 + r, Y1]], [[X0, Y1 - r], [X0, Y0 + r]]];
    for (q = 0; q < 4; q++) { var gc = grp(curb, "side " + (q + 1)); pathShape(gc, sides[q], false); addStroke(gc, P.ink, 2, 55, [22, 12]); }
    for (q = 0; q < 4; q++) {
      var go = curb.property("ADBE Root Vectors Group").property("side " + (q + 1)).property("ADBE Vector Transform Group").property("ADBE Vector Group Opacity");
      holdKeys(go, [[0, 0], [fSt + 2 * q, 100]]);
    }
    onPlan(curb);
    // the location
    var ring = shapeLayer(c, "LOCATION ring"), gr = grp(ring, "ring"); ellPath(gr, lx, ly, 56); addStroke(gr, P.ink, 1, 60, [4, 5]);
    holdKeys(OPA(ring), [[0, 0], [3, 100]]); onPlan(ring);
    var ld = dot(c, lx, ly, 16, P.ink, "LOCATION dot");
    ak(SCL(ld), [[0, [0, 0, 100]], [5, [100, 100, 100]]], "G3"); onPlan(ld);
    // the crew, circling: a lap counter drives the trim (a tail behind the head) and the head dot
    var lap = shapeLayer(c, "CREW — circling the block");
    lap.property("ADBE Effect Parade").addProperty("ADBE Slider Control").name = "lap";
    var gl = grp(lap, "lap");
    var k2 = 0.5523 * (r + st / 2), R2 = r + st / 2, a0 = bx[1] - st / 2, b0 = by[1] - st / 2, a1 = bx[1] + bw + st / 2, b1 = by[1] + bh + st / 2, mx = (a0 + a1) / 2;
    pathShape(gl, [[mx, b0], [a1 - R2, b0], [a1, b0 + R2], [a1, b1 - R2], [a1 - R2, b1], [a0 + R2, b1], [a0, b1 - R2], [a0, b0 + R2], [a0 + R2, b0]], true,
      [[0, 0], [0, 0], [0, -k2], [0, 0], [k2, 0], [0, 0], [0, k2], [0, 0], [-k2, 0]],
      [[0, 0], [k2, 0], [0, 0], [0, k2], [0, 0], [-k2, 0], [0, 0], [0, -k2], [0, 0]]).name = "street";
    addTrim(gl);
    addStroke(gl, P.signal, 3, 100);
    var trim = lap.property("ADBE Root Vectors Group").property("lap").property("ADBE Vectors Group").property("ADBE Vector Filter - Trim");
    trim.property("ADBE Vector Trim Start").setValue(0);
    trim.property("ADBE Vector Trim End").expression = 'var h = effect("lap")(1); Math.min(0.32, h) * 100;';
    trim.property("ADBE Vector Trim Offset").expression = 'var h = effect("lap")(1); (h - Math.min(0.32, h)) * 360;';
    var fLap = FC(314.30), lapP = lap.property("ADBE Effect Parade").property("lap").property("ADBE Slider Control-0001");
    ak(lapP, [[fLap, 0], [dur + 40, 3]], "G5");
    onPlan(lap);
    var head = dot(c, 0, 0, 16, P.signal, "CREW — head");
    POS(head).expression = 'var L = thisComp.layer("CREW — circling the block"); var h = L.effect("lap")(1); L.toComp(L.content("lap").content("street").path.pointOnPath(h - Math.floor(h)));';
    holdKeys(OPA(head), [[0, 0], [fLap, 100]]);
    mb(head); mb(lap);
    ak(SCL(plan), [[0, [100, 100, 100]], [dur, [103, 103, 100]]], "LIN");
    // caption (board 05's form)
    var lb = T(c, "Monday", {font: F.reg, size: 28, color: P.grey, x: 96, y: 1080 - 96 - 104, tracking: 0, name: "LABEL"});
    growUp(lb, FC(310.42) - 1, 8);
    var cap = T(c, "Street parking only.", {font: F.med, size: 72, color: P.ink, x: 92, y: 1080 - 96, tracking: -30, name: "CAPTION"});
    growUp(cap, fSt, 12);
    grainL(c, 2);
    shot(c, 2, "P01_load"); shot(c, 8, "P02_loaded"); shot(c, fSt + 5, "P03_caption-grow"); shot(c, fSt + 16, "P04_parking");
    shot(c, fLap + 14, "P05_lap-start"); shot(c, FC(315.6), "P06_circling"); shot(c, dur - 2, "P07_end");
    lg("parking: monday " + (FC(310.42) - 1) + ", street " + fSt + ", lap " + fLap + "–" + dur);
    return c;
  }

  // ===================================================================
  // HANDOFF (board 22). Ref 20's numbered arc. The dial turns in to step 01 and then one step per
  // line; the steps are the script's own (uploaded, link sent, opened by the editor) and the third one ticks on
  // "confirmed". Number size, colour and the line's opacity follow each step's angle to the pointer.
  function buildHandoff(fold, tIn, tOut, E) {
    var c = scene("SCN — Handoff", tOut - tIn, fold, P.list);
    bgSolid(c, P.list, "BG list");
    function FC(src) { return Math.round((E(src) - tIn) * FR); }
    var cx = -260, cy = 540, r = 980, step = 16, i, a;
    var steps = ["[●] Uploaded.", "[●] Link sent.", "[ ] Opened by the editor."];
    var arc = shapeLayer(c, "DIAL arc"), ga = grp(arc, "arc"); ellPath(ga, cx, cy, 2 * r); addStroke(ga, P.ink, 1.5, 22);
    var dial = originNull(c, "DIAL"); POS(dial).setValue([cx, cy, 0]);
    var ticks = shapeLayer(c, "DIAL ticks"), gt = grp(ticks, "ticks");
    for (a = -96; a <= 128; a += 4) { var rad = a * Math.PI / 180, big = (a % step == 0 && a >= 0 && a <= 2 * step); ellPath(gt, cx + r * Math.cos(rad), cy + r * Math.sin(rad), big ? 10 : 4); }
    addFill(gt, P.ink, 35);
    ticks.parent = dial; mb(ticks);
    var mo36 = {font: F.mono, size: 36}, adv36 = (inkRight(c, "0000000000", mo36) - inkRight(c, "0", mo36)) / 9;
    var gi = "[" + P.grey[0] + "," + P.grey[1] + "," + P.grey[2] + ",1]", ii = "[" + P.ink[0] + "," + P.ink[1] + "," + P.ink[2] + ",1]";
    var tickDot = null;
    for (i = 0; i < 3; i++) {
      var B = i * step, rr = B * Math.PI / 180, ka = 'var a = thisComp.layer("DIAL").transform.rotation + ' + B + '; ';
      var n = T(c, "0" + (i + 1), {font: F.mono, size: 120, color: P.ink, x: 0, y: 0, tracking: 0, name: "STEP 0" + (i + 1) + " — number"});
      var nr = n.sourceRectAtTime(0, false); ANC(n).setValue([nr.left + nr.width / 2, nr.top + nr.height / 2]);
      POS(n).setValue([cx + (r + 120) * Math.cos(rr), cy + (r + 120) * Math.sin(rr)]); ROT(n).setValue(B);
      fillFx(n, P.ink).expression = ka + 'var k = Math.max(0, 1 - Math.abs(a) / 14); linear(k, 0, 1, ' + gi + ', ' + ii + ');';
      SCL(n).expression = ka + 'var k = Math.max(0, 1 - Math.abs(a) / 14); var s = 42 + 58 * k; [s, s];';
      OPA(n).expression = ka + 'var k = Math.max(0, 1 - Math.abs(a) / 14); 45 + 55 * k;';
      n.parent = dial; mb(n);
      var ln = T(c, steps[i], {font: F.mono, size: 36, color: P.ink, x: 0, y: 0, tracking: 0, name: "STEP 0" + (i + 1) + " — line"});
      var lr = ln.sourceRectAtTime(0, false); ANC(ln).setValue([0, lr.top + lr.height / 2]);
      POS(ln).setValue([cx + r + 236, cy]);
      if (i == 2) {                                      // the third line's dot, placed while the line is level
        tickDot = T(c, "●", {font: F.mono, size: 36, color: P.ink, x: cx + r + 236 + adv36, y: cy - (lr.top + lr.height / 2), tracking: 0, name: "STEP 03 — tick"});
        centreText(tickDot); tickDot.parent = ln;
      }
      POS(ln).setValue([cx + (r + 236) * Math.cos(rr), cy + (r + 236) * Math.sin(rr)]); ROT(ln).setValue(B);
      OPA(ln).expression = ka + 'var k = Math.max(0, 1 - Math.abs(a) / 9); 100 * k * k;';
      ln.parent = dial; mb(ln);
    }
    var fIn = 0, f2 = FC(339.44) - 6, f3 = FC(340.64) - 4, fTk = FC(341.34);
    ak(TR(dial).property("ADBE Rotate Z"), [[fIn, 30], [fIn + 22, 0], [f2, 0], [f2 + 14, -step], [f3, -step], [f3 + 14, -2 * step]], ["G6", "LIN", "G4", "LIN", "G4"]);
    ak(SCL(tickDot), [[fTk, [0, 0, 100]], [fTk + 5, [100, 100, 100]]], "G3");
    dot(c, cx + r, cy, 18, P.signal, "POINTER — the step being done");
    T(c, "Marcos Rocha  →  Edit team", {font: F.reg, size: 30, color: P.grey, x: cx + r + 236, y: 1080 - 96, tracking: -10, name: "ROUTE"});
    grainL(c, 2);
    shot(c, 6, "H01_turn-in"); shot(c, 26, "H02_uploaded"); shot(c, f2 + 7, "H03_turning"); shot(c, f2 + 18, "H04_link-sent");
    shot(c, f3 + 18, "H05_opened"); shot(c, fTk + 8, "H06_ticked"); shot(c, Math.round(c.duration * FR) - 2, "H07_end");
    lg("handoff: step 2 " + f2 + ", step 3 " + f3 + ", tick " + fTk + ", end " + Math.round(c.duration * FR));
    return c;
  }

  // ===================================================================
  // PAPERWORK (board 23). "Crew invoices, payroll, and that final number." A column addition that totals in
  // words. Each line rises out of its own baseline on its word; the column re-centres as it grows; on "and
  // that" the sum rule draws and the two lines go grey; on "final" the total drops out from under the rule; on
  // "number" the orange double rule closes it.
  function buildPaper(fold, tIn, tOut, E) {
    var c = scene("SCN — Paperwork adds up", tOut - tIn, fold, P.list);
    bgSolid(c, P.list, "BG list");
    function FC(src) { return Math.round((E(src) - tIn) * FR); }
    var s = 136, tk = -30, cap = 0.72 * s, dur = Math.round(c.duration * FR);
    function L(str, font, nm) { return T(c, str, {font: font || F.med, size: s, color: P.ink, x: 0, y: 0, tracking: tk, name: nm}); }
    function wd(l) { var r = l.sourceRectAtTime(0, false); return r.left + r.width; }
    var l1 = L("Crew invoices", 0, "ADD 1 — crew invoices"), l2 = L("Payroll", 0, "ADD 2 — payroll");
    var l3 = L("Final number.", 0, "TOTAL — final number"), pl = L("+", F.reg, "ADD — plus");
    var w = Math.max(wd(l1), wd(l2), wd(l3)), pw = wd(pl), gap = Math.round(0.30 * s);
    var x0 = Math.round((1920 - (w + pw + gap)) / 2 + pw + gap);
    var b2off = Math.round(1.30 * s), ruleOff = Math.round(0.42 * s), b3off = Math.round(0.36 * s + cap), dbl = Math.round(0.34 * s), dgap = 12;
    var hgt = cap + b2off + ruleOff + b3off + dbl + dgap;
    var b1 = Math.round((1080 - hgt) / 2 + cap - 12), b2 = b1 + b2off, ry = b2 + ruleOff, b3 = ry + b3off, d1 = b3 + dbl, d2 = d1 + dgap;
    POS(l1).setValue([x0, b1]); POS(l2).setValue([x0, b2]); POS(l3).setValue([x0, b3]); POS(pl).setValue([x0 - gap - pw, b2]);
    function rule(y, col, nm) {
      var l = shapeLayer(c, nm), g = grp(l, "rule");
      pathShape(g, [[x0, y], [x0 + w, y]], false);
      addTrim(g); addStroke(g, col, 3, 100);
      return {l: l, end: l.property("ADBE Root Vectors Group").property("rule").property("ADBE Vectors Group").property("ADBE Vector Filter - Trim").property("ADBE Vector Trim End")};
    }
    var rS = rule(ry, P.ink, "RULE — sum"), rD1 = rule(d1, P.signal, "RULE — total, double 1"), rD2 = rule(d2, P.signal, "RULE — total, double 2");
    // the column stays centred while it grows
    var col = originNull(c, "COLUMN — stays centred");
    var all = [l1, l2, l3, pl, rS.l, rD1.l, rD2.l], i;
    for (i = 0; i < all.length; i++) { all[i].parent = col; mb(all[i]); }
    var off1 = Math.round(540 - (b1 - cap / 2)), off2 = Math.round(540 - (b1 - cap + b2 + 0.21 * s) / 2);
    var fC = FC(353.00), fP = FC(354.20), fA = FC(355.02), fF = FC(355.34), fN = FC(355.64);
    ak(POS(col), [[0, [0, off1, 0]], [fP - 3, [0, off1, 0]], [fP + 7, [0, off2, 0]], [fA - 1, [0, off2, 0]], [fA + 9, [0, 0, 0]]], ["LIN", "G5", "LIN", "G5"]);
    // a line rises out of its own baseline: the glyphs move inside a mask that stays put
    var lift = Math.round(cap + 0.32 * s + 12);
    function riseFromBaseline(l, f0, n) {
      addMask(l, "baseline", 0).property("ADBE Mask Shape").setValue(rectShape(-60, -cap - 80, w + 60, Math.round(0.30 * s)));
      selector(l, "RISE", "ADBE Text Position 3D", [0, lift, 0]);
      var v = l.property("ADBE Text Properties").property("ADBE Text Animators").property("RISE").property("ADBE Text Animator Properties").property("ADBE Text Position 3D");
      ak(v, [[f0, [0, lift, 0]], [f0 + n, [0, 0, 0]]], "G1");
    }
    riseFromBaseline(l1, fC - 2, 9);
    riseFromBaseline(pl, fP - 3, 9);
    riseFromBaseline(l2, fP - 2, 9);
    // "and that": the sum rule draws; what's been added goes grey
    ak(rS.end, [[fA - 1, 0], [fA + 7, 100]], "G1");
    linKeys(fillFx(l1, P.ink), [[fA + 1, P.ink], [fA + 9, P.grey]]);
    linKeys(fillFx(l2, P.ink), [[fA + 1, P.ink], [fA + 9, P.grey]]);
    linKeys(fillFx(pl, P.ink), [[fA + 1, P.ink], [fA + 9, P.grey]]);
    // "final": the total drops out from under the rule
    addMask(l3, "under the rule", 0).property("ADBE Mask Shape").setValue(rectShape(-60, ry - b3 + 3, w + 60, Math.round(0.30 * s)));
    var drop = -(b3 - ry) - 6;
    selector(l3, "DROP", "ADBE Text Position 3D", [0, drop, 0]);
    ak(l3.property("ADBE Text Properties").property("ADBE Text Animators").property("DROP").property("ADBE Text Animator Properties").property("ADBE Text Position 3D"),
       [[fF - 2, [0, drop, 0]], [fF + 7, [0, 0, 0]]], "G1");
    // "number": the orange double rule closes the total
    ak(rD1.end, [[fN - 1, 0], [fN + 7, 100]], "G1");
    ak(rD2.end, [[fN + 1, 0], [fN + 9, 100]], "G1");
    grainL(c, 2);
    shot(c, fC + 3, "S01_crew-invoices"); shot(c, fP + 4, "S02_plus-payroll"); shot(c, fA + 5, "S03_sum-rule");
    shot(c, fF + 4, "S04_total-drops"); shot(c, fN + 5, "S05_double-rule"); shot(c, dur - 2, "S06_end");
    lg("paperwork: x0 " + x0 + " w " + Math.round(w) + ", crew " + fC + ", payroll " + fP + ", and " + fA + ", final " + fF + ", number " + fN + ", end " + dur + ", offsets " + off1 + "/" + off2);
    return c;
  }

  // ===================================================================
  // CALL SHEET (board 24). "Location, meals, clients, what to shoot, how to shoot it." The frame is a sheet
  // z-folded into five panels. It opens one panel per word: the panel swings out from its crease (a 2D squash
  // anchored on the crease, the word printed on it squashing with it) and clears from shade to paper as it
  // comes flat. The words step down the sheet in the order he says them. The sheet's open edge throws a soft
  // shadow on the desk until the last panel covers it.
  function buildCallSheet(fold, tIn, tOut, E) {
    var c = scene("SCN — It unfolds before them (call sheet)", tOut - tIn, fold, P.desk);
    bgSolid(c, P.desk, "BG desk");
    function FC(src) { return Math.round((E(src) - tIn) * FR); }
    var sheet = app.project.items.addComp("CALL SHEET — z-fold", 1920, 1080, 1, c.duration, 24);
    sheet.parentFolder = fold; sheet.comment = TAG; sheet.motionBlur = true;
    var items = ["Location", "Meals", "Clients", "What to\rshoot", "How to\rshoot it"], times = [370.38, 371.06, 371.82, 372.40, 373.08];
    var n = items.length, pw = 1920 / n, s = 80, pad = 44, cap = Math.round(0.72 * s), lead = Math.round(1.08 * s);
    var y0 = 96 + cap, yN = 1080 - 96 - lead, step = (yN - y0) / (n - 1), OP = 10, i, fo = [];
    var lit = [hex("#EDECE9"), hex("#F4F4F2")], shade = [hex("#E8E7E3"), hex("#DFDDD9")];
    for (i = 0; i < n; i++) {
      var x = i * pw, face = (i % 2 == 0), nm = items[i].replace("\r", " ");
      var p = sheet.layers.addSolid(P.list, "PANEL " + (i + 1) + " — " + nm, Math.round(pw), 1080, 1, c.duration);
      var rp = p.property("ADBE Effect Parade").addProperty("ADBE Ramp");
      rp.property("ADBE Ramp-0001").setValue([0, 540]); rp.property("ADBE Ramp-0002").setValue(face ? lit[0] : shade[0]);
      rp.property("ADBE Ramp-0003").setValue([pw, 540]); rp.property("ADBE Ramp-0004").setValue(face ? lit[1] : shade[1]);
      ANC(p).setValue([0, 540]); POS(p).setValue([x, 540]);              // hinge on the left crease
      var wl = T(sheet, items[i], {font: F.med, size: s, color: P.ink, x: x + pad, y: Math.round(y0 + i * step), tracking: -20, leading: lead, name: "WORD " + (i + 1) + " — " + nm});
      var sh = sheet.layers.addSolid(P.ink, "PANEL " + (i + 1) + " — shade while it turns", Math.round(pw), 1080, 1, c.duration);
      ANC(sh).setValue([0, 540]); POS(sh).setValue([x, 540]);
      wl.parent = p; sh.parent = p;
      var f0 = Math.max(0, FC(times[i]) - 3); fo.push(f0);
      ak(SCL(p), [[f0, [i ? 0 : 8, 100, 100]], [f0 + OP, [100, 100, 100]]], "G1");
      ak(OPA(sh), [[f0, 34], [f0 + OP, 0]], "G1");
      if (i) {                                                            // the crease shows once the panel opens off it
        var peak = (i % 2 == 1);
        var cr = hairline(sheet, [x, 0], [x, 1080], peak ? hex("#FFFFFF") : P.ink, 1, peak ? 80 : 12, undefined, undefined, "CREASE " + i + (peak ? " — mountain" : " — valley"));
        holdKeys(OPA(cr), [[0, 0], [f0 + 2, 100]]);
      }
      mb(p);
    }
    var SL = c.layers.add(sheet); SL.name = "CALL SHEET — z-fold";
    var ds = SL.property("ADBE Effect Parade").addProperty("ADBE Drop Shadow");
    ds.property("ADBE Drop Shadow-0002").setValue(22); ds.property("ADBE Drop Shadow-0003").setValue(90);
    ds.property("ADBE Drop Shadow-0004").setValue(8); ds.property("ADBE Drop Shadow-0005").setValue(40);
    grainL(c, 2);
    var end = Math.round(c.duration * FR);
    shot(c, 4, "C01_location-opening"); shot(c, fo[1] + 5, "C02_meals-opening"); shot(c, fo[2] + 12, "C03_clients");
    shot(c, fo[3] + 5, "C04_what-to-shoot-opening"); shot(c, fo[4] + 5, "C05_last-opening"); shot(c, end - 2, "C06_end");
    lg("call sheet: panels " + fo.join("/") + ", end " + end);
    return c;
  }
})();
