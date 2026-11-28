// =====================================================================
// EP1 — MINUTE 2 on the main timeline: trimmed A-roll + four animated scenes.
// Additive: every layer / comp it makes carries the comment "v2 min2"; re-running replaces only those.
// Minute-1 layers are not touched, except: MAIN gets longer, and the layers that spanned the whole comp
// (grades, grain, Null 30) are extended to the new end so minute 2 is graded too. The work area is
// extended to the new end. Nothing is saved or rendered; check stills go to AE/boards/_min2_frames/.
//
// Motion follows minute 1:
//   cards slide up from the bottom (G1, 30 f) like the calendar; content settles with G3;
//   scenes leave with a pull-out that accelerates into the cut (G2) and the next A-roll settles
//   57 -> 50 (G3), as after the calendar; A-roll pushes 1.035 in 18 f, drifts to 1.0505,
//   punches to 1.1136 in 8 f into a cut; punch-in layers sit at 62 and drift 1.5 %.
// One palette for every minute-2 scene: paper #E7E5E0, ink #141413, grey #8B8A85, orange #F26A1F.
// =====================================================================
$.evalFile(new File("<project>"));
$.evalFile(new File("<project>"));
CURVE.LIN = [0.3333, 0.3333, 0.6667, 0.6667];

(function () {
  var LOGF = new File(ROOT + "AE/scripts/build_min2_log.txt");
  LOGF.open("w"); LOGF.close();
  function lg(s) { LOGF.open("a"); LOGF.encoding = "UTF-8"; LOGF.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); LOGF.close(); }
  var hasUI = false;
  try { hasUI = (app.activeViewer != null) || (app.project.activeItem != null); } catch (e0) {}
  if (!hasUI) { lg("skipped: no open viewer (not the user's window)"); return; }

  var TAG = "v2 min2";
  var P = {
    paper: hex("#E7E5E0"), ink: hex("#141413"), grey: hex("#8B8A85"), signal: hex("#F26A1F"), white: [1, 1, 1]
  };
  var F = {
    reg: "HelveticaNowDisplay-Regular", med: "HelveticaNowDisplay-Medium", bold: "HelveticaNowDisplay-Bold",
    black: "HelveticaNowDisplay-Black", mono: "AzeretMono-Regular", monoMed: "AzeretMono-Medium"
  };
  var OUT = ROOT + "AE/boards/_min2_frames/";
  var SHOTS = [];

  // The cut, in A-roll source seconds: word times from edit/work/transcript.json, then every cut moved into
  // the quietest 20 ms of the gap (measured on edit/work/a0.wav), so no word tail or onset is clipped.
  // Removed: the fumbled first "Monday" take, Tuesday take 1, "We already had filmed this with a client
  // before, and", "basically just", the false starts before "Now, to me", "Lean is a decision." take 1,
  // and the long pauses. Kept: "Again," and "So," (no gap to cut in; both read naturally).
  var CLIPS = [
    {id: "L1",   i: 124.62, o: 130.86, s: 50, t: "Monday was a CEO interview, two cameras, a teleprompter…"},
    {id: "L2",   i: 137.86, o: 139.91, s: 62, t: "Tuesday was a little bit smaller."},
    {id: "L3",   i: 142.06, o: 147.84, s: 50, t: "we just needed three pickup shots in the same building… The job was"},
    {id: "L5",   i: 148.41, o: 150.30, s: 50, t: "to match what was already cut."},
    {id: "L6",   i: 150.50, o: 162.10, s: 50, t: "So, Tuesday got two people. Again, my buddy Marcos…"},
    {id: "L8",   i: 169.34, o: 171.40, s: 50, t: "Now, to me, I don't see that as cutting corners."},
    {id: "L9",   i: 171.40, o: 176.74, s: 62, t: "A pickup has one job, which is to match the footage…"},
    {id: "L10",  i: 176.74, o: 181.40, s: 50, t: "You just need the same people who shot it last time…"},
    {id: "L11",  i: 186.86, o: 189.50, s: 62, t: "Lean is a decision, not a budget problem."},   // drops the false start "Lean is—" (186.20–186.68)
    {id: "L12a", i: 190.22, o: 197.62, s: 50, t: "So, that covers who's in the room… They go sideways the week before."},
    {id: "L12b", i: 197.62, o: 198.95, s: 50, t: "quick break from our sponsor."}
  ];

  app.beginUndoGroup("EP1 minute 2 — trims + animated scenes");
  try { build(); } catch (err) { var m = "?"; try { m = "line " + String(err.line) + ": " + String(err.message); } catch (x) {} lg("FATAL " + m); }
  app.endUndoGroup();

  // check stills (after the undo group, so they are not part of it)
  try {
    var od = new Folder(OUT); od.create();
    var old = od.getFiles("*.png"); for (var o = 0; o < old.length; o++) old[o].remove();
    for (var s = 0; s < SHOTS.length; s++) SHOTS[s][0].saveFrameToPng(SHOTS[s][1], new File(OUT + SHOTS[s][2] + ".png"));
    lg("stills: " + SHOTS.length + " in " + OUT);
  } catch (e9) { lg("stills failed: " + String(e9.message)); }

  // ===================================================================
  function build() {
    var main = null, scenesF = null, ovlF = null, AROLL = null, cal1 = null, k, i, q;
    for (k = 1; k <= app.project.numItems; k++) {
      var it = app.project.item(k);
      if (it instanceof CompItem && it.name == "EP1 — MAIN (first minute)") main = it;
      if (it instanceof FolderItem && /^02\s+SCENES$/.test(it.name)) scenesF = it;
      if (it instanceof FolderItem && /^03\s+OVERLAYS$/.test(it.name)) ovlF = it;
      if (it instanceof FootageItem && it.file && it.file.name == "20261016_FX30524.MP4") AROLL = it;
      if (it instanceof CompItem && it.comment == "v2 timeline" && it.name.indexOf("SCN — Calendar · Oct 12") == 0) cal1 = it;
    }
    if (!main || !scenesF || !ovlF || !AROLL || !cal1) {
      lg("missing: main " + !!main + " scenes " + !!scenesF + " overlays " + !!ovlF + " aroll " + !!AROLL + " calendar " + !!cal1); return;
    }

    // ---- re-run: remove only what this script made before
    for (i = main.numLayers; i >= 1; i--) if (main.layer(i).comment == TAG) main.layer(i).remove();
    for (k = app.project.numItems; k >= 1; k--) { var c0 = app.project.item(k); if (c0 instanceof CompItem && c0.comment == TAG) c0.remove(); }
    for (k = app.project.numItems; k >= 1; k--) {
      var s0 = app.project.item(k);
      if (s0 instanceof FootageItem && s0.mainSource instanceof SolidSource && s0.usedIn.length == 0 && /^(BG paper|FINISH grain)$/.test(s0.name)) s0.remove();
    }

    // ---- edit points (frame-snapped), starting where minute 1's last A-roll ends
    var fps = main.frameRate;
    function fr(t) { return Math.round(t * fps) / fps; }
    var e0 = 0, lastA = null;
    function later(L) { return /^v2 min[3-9]/.test(L.comment); }   // minute 3+ clips sit after ours: never start from them
    for (i = 1; i <= main.numLayers; i++) { var a = main.layer(i); if (/^A\s+\d/.test(a.name) && !later(a) && a.outPoint > e0) e0 = a.outPoint; }
    for (i = main.numLayers; i >= 1; i--) if (/^A\s+\d/.test(main.layer(i).name) && !later(main.layer(i))) { lastA = main.layer(i); break; }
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
    lg("minute 2: " + e0.toFixed(3) + " -> " + END.toFixed(3) + " (" + (END - e0).toFixed(2) + " s)");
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
    main.workAreaDuration = Math.min(main.duration - main.workAreaStart, Math.max(main.workAreaDuration, END - main.workAreaStart));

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

    // ---- graphic timing in MAIN
    var crewIn1 = clip("L1").ein, crewOut1 = clip("L1").eout;
    var crewIn2 = fr(E(151.24)), crewOut2 = clip("L6").eout, T2 = 7.0;          // second visit: comp time 7 s
    var cutIn = clip("L3").ein, cutOut = fr(E(150.64));                           // cut back to the face on "Tuesday"
    var h4In = clip("L11").ein, h4Out = clip("L11").eout;
    var calIn = fr(E(194.04)), calOut = clip("L12a").eout;

    // ---- A-roll moves (the user's minute-1 values)
    function sv(v) { return [v, v, 100]; }
    function kfInf(prop, list) {                       // [seconds, value, in influence, out influence], speed 0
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
    function settle(C, t0, punch) {                    // after a scene's pull-out: 1.14 -> 1 (G3, 28 f)
      var S = C.s, f0 = t0 * FR, keys = [[f0, sv(S * 1.14)], [f0 + 28, sv(S)]], cv = ["G3"];
      if (punch) { keys.push([C.eout * FR - 8, sv(S * 1.0505)], [C.eout * FR, sv(S * 1.11355)]); cv.push("G5", "G2"); }
      else if (C.eout * FR - 6 > f0 + 30) { keys.push([C.eout * FR - 6, sv(S * 1.012)]); cv.push("G5"); }
      ak(SCL(C.layer), keys, cv);
    }
    push(clip("L1"), false);
    settle(clip("L2"), clip("L2").ein, true);            // out of the crew panel, punch into the cut scene
    settle(clip("L6"), cutOut, false);                   // out of the cut scene
    settle(clip("L8"), clip("L8").ein, false);           // out of the crew panel
    push(clip("L9"), false);
    push(clip("L10"), true);                             // punch into the hook
    drift(clip("L11"));
    push(clip("L12a"), false);
    settle(clip("L12b"), clip("L12b").ein, false);       // out of the calendar

    // ---- scenes
    var crew = buildCrew(scenesF, crewIn1, crewOut1, crewIn2, crewOut2, T2, E);
    var cut = buildCut(scenesF, cutIn, cutOut, E);
    var h4 = buildH4(ovlF, clip("L11"), E);
    var cal2 = buildCal2(cal1, scenesF, calIn, calOut, E);

    // ---- placement: above the grades, like the minute-1 scenes
    function place(comp, tIn, tOut, st) {
      var Lp = main.layers.add(comp); Lp.comment = TAG;
      Lp.startTime = st; Lp.inPoint = tIn; Lp.outPoint = tOut;
      if (grade02) Lp.moveBefore(grade02);
      return Lp;
    }
    function slideUp(Lp, tIn) {                          // the user's calendar entrance: 1629 -> 540, G1, 30 f
      var v = POS(Lp).value, z = v.length > 2 ? [0] : [];
      ak(POS(Lp), [[tIn * FR, [960, 1629].concat(z)], [tIn * FR + 30, [960, 540].concat(z)]], "G1");
    }
    var P1 = place(crew, crewIn1, crewOut1, crewIn1); P1.name = "SCN — Crew · Monday"; slideUp(P1, crewIn1);
    var P2 = place(cut, cutIn, cutOut, cutIn);
    var P3 = place(crew, crewIn2, crewOut2, crewIn2 - T2); P3.name = "SCN — Crew · Tuesday"; slideUp(P3, crewIn2);
    var P4 = place(h4, h4In, h4Out, h4In); try { P4.collapseTransformation = true; } catch (ec) {}
    var o4 = OPA(P4), bl = [100, 0, 100, 0, 100, 0];      // strobe out, as on hook H1
    for (q = 0; q < bl.length; q++) o4.setValueAtTime(h4Out - (8 - q) / fps, bl[q]);
    for (q = 1; q <= o4.numKeys; q++) o4.setInterpolationTypeAtKey(q, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
    var P5 = place(cal2, calIn, calOut, calIn); slideUp(P5, calIn);
    lg("placed: crew " + crewIn1.toFixed(3) + "–" + crewOut1.toFixed(3) + " and " + crewIn2.toFixed(3) + "–" + crewOut2.toFixed(3) +
       ", cut " + cutIn.toFixed(3) + "–" + cutOut.toFixed(3) + ", hook " + h4In.toFixed(3) + "–" + h4Out.toFixed(3) + ", calendar " + calIn.toFixed(3) + "–" + calOut.toFixed(3));

    // ---- stills of MAIN at the joins
    var MT = [[crewIn1 + 0.6, "M01_crew-slide"], [crewIn1 + 4.5, "M02_crew-mon"], [clip("L2").ein + 0.6, "M03_tuesday-aroll"],
              [cutIn + 0.25, "M04_cut-in"], [cutOut + 0.3, "M05_after-cut"], [crewIn2 + 0.5, "M06_crew2-slide"],
              [clip("L9").ein + 1, "M07_punch"], [h4In + 2.4, "M08_hook"], [calIn + 2.2, "M09_week-before"], [END - 0.4, "M10_end"]];
    for (q = 0; q < MT.length; q++) SHOTS.push([main, fr(MT[q][0]), MT[q][1]]);
    lg("done — not saved");
  }

  // ===================================================================
  // shared helpers
  function scene(name, dur, fold) {
    var c = app.project.items.addComp(name, 1920, 1080, 1, dur, 24);
    c.parentFolder = fold; c.comment = TAG; c.motionBlur = true; c.bgColor = P.paper;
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
  function camNull(c, name) {
    var n = c.layers.addNull(c.duration); n.name = name; n.label = 11;
    ANC(n).setValue([960, 540, 0]); POS(n).setValue([960, 540, 0]);
    return n;
  }
  function parentAll(c, cam) {
    for (var i = 1; i <= c.numLayers; i++) {
      var L = c.layer(i);
      if (L == cam || /^(BG|FINISH)/.test(L.name)) continue;
      if (L.parent) continue;
      L.parent = cam;
      try { L.motionBlur = true; } catch (e) {}
    }
  }
  function T(c, s, o) { o.size = o.size || 24; return txt(c, s, o); }
  function G1st(layer) { return layer.property("ADBE Root Vectors Group").property(1); }
  function trimOn(group, which, keys, curve) {         // Trim Paths right under the group's path
    var v = group.property("ADBE Vectors Group"), last = 0;
    for (var q = 1; q <= v.numProperties; q++) if (/^ADBE Vector Shape/.test(v.property(q).matchName)) last = q;
    var tp = v.addProperty("ADBE Vector Filter - Trim");
    tp.moveTo(last + 1);
    tp = v.property(last + 1);
    ak(tp.property(which == "start" ? "ADBE Vector Trim Start" : "ADBE Vector Trim End"), keys, curve);
    return tp;
  }
  function drawOn(group, f0, f1, curve) { return trimOn(group, "end", [[f0, 0], [f1, 100]], curve); }
  function popL(layer, f0, dur) { ak(SCL(layer), [[f0, [0, 0, 100]], [f0 + dur, [100, 100, 100]]], "G3"); }
  function rise(layer, f0, px, dur) { textRise(layer, f0, f0 + (dur || 28), "G3", 1, px || 36, 40); }
  function baselineRise(layer, f0, f1, curve) {        // characters rise out from behind the text's own baseline
    var r = layer.sourceRectAtTime(0, false);
    var m = addMask(layer, "CLIP — baseline", 0);
    m.property("ADBE Mask Shape").setValue(rectShape(r.left - 60, r.top - 80, r.left + r.width + 60, r.top + r.height + 6));
    textRise(layer, f0, f1, curve, 1, Math.round(r.height + 30), 40);
  }
  function maskSweep(layer, x0, x1, y0, y1, f0, f1, curve) {
    var m = addMask(layer, "REVEAL — sweep", 0);
    ak(m.property("ADBE Mask Shape"), [[f0, rectShape(x0, y0, x0 + 1, y1)], [f1, rectShape(x0, y0, x1, y1)]], curve);
  }
  function outlineL(c, x, y, w, h, r, color, sw, name, dash) {
    var l = shapeLayer(c, name); var g = grp(l, "box");
    rectPath(g, x, y, w, h, r); addStroke(g, color, sw, 100, dash);
    return l;
  }
  function holdKeys(prop, list) {                      // [[frame, value]] stepped
    var q;
    for (q = 0; q < list.length; q++) prop.setValueAtTime(list[q][0] / FR, list[q][1]);
    for (q = 0; q < list.length; q++) { var ix = prop.nearestKeyIndex(list[q][0] / FR); prop.setInterpolationTypeAtKey(ix, KeyframeInterpolationType.HOLD, KeyframeInterpolationType.HOLD); }
  }
  // time (0–1) at which a cubic-bezier ease reaches progress p
  function tAt(cv, p) {
    function bz(s) { var u = 1 - s; return [3 * u * u * s * cv[0] + 3 * u * s * s * cv[2] + s * s * s, 3 * u * u * s * cv[1] + 3 * u * s * s * cv[3] + s * s * s]; }
    var lo = 0, hi = 1;
    for (var n = 0; n < 40; n++) { var m = (lo + hi) / 2; if (bz(m)[1] < p) lo = m; else hi = m; }
    return bz((lo + hi) / 2)[0];
  }

  // ===================================================================
  // CREW PANEL — one comp, shown twice: Monday (comp 0 s) and Tuesday (comp 7 s).
  // Toggles switch on as each person is named; the count ticks with them.
  function buildCrew(fold, in1, out1, in2, out2, T2, E) {
    var fEnd2 = T2 * FR + (out2 - in2) * FR;
    var c = scene("SCN — Crew · Same lead (RECREATION)", Math.ceil(fEnd2 / FR) + 1, fold);
    bgSolid(c, P.paper, "BG paper");
    var X0 = 64, X1 = 1856, Lx = 128, Rx = 1792, i, r;
    outlineL(c, X0, 44, X1 - X0, 1140, 76, P.ink, 2, "PANEL outline");
    var rec = T(c, "RECREATION", {font: F.mono, size: 22, color: P.ink, x: Rx, y: 126, tracking: 100, just: "R", name: "TOP recreation"});
    var title = T(c, "Same lead", {font: F.reg, size: 96, color: P.ink, x: Lx - 4, y: 248, tracking: -10, name: "TITLE"});
    var tr0 = title.sourceRectAtTime(0, false);
    var stop = dot(c, Lx - 4 + tr0.left + tr0.width + 18, 248 - 9, 18, P.signal, "TITLE stop");

    var cy = 292, ch = 240, cw = 816, gap = 32;
    var cards = [{x: Lx, day: "MONDAY", sub: "CEO interview", nm: "MON"}, {x: Lx + cw + gap, day: "TUESDAY", sub: "3 pickup interviews", nm: "TUE"}];
    for (i = 0; i < 2; i++) {
      var k = cards[i], x = k.x;
      k.box = outlineL(c, x, cy, cw, ch, 48, P.ink, 2, "CARD " + k.nm);
      k.dayL = T(c, k.day, {font: F.med, size: 30, color: P.ink, x: x + 44, y: cy + 70, tracking: 20, name: "CARD " + k.nm + " day"});
      k.subL = T(c, k.sub, {font: F.reg, size: 28, color: P.grey, x: x + 44, y: cy + 110, tracking: 0, name: "CARD " + k.nm + " scope"});
      k.lab = T(c, "ON SET", {font: F.mono, size: 22, color: P.ink, x: x + 44, y: cy + ch - 44, tracking: 40, name: "CARD " + k.nm + " label"});
      k.cnt = T(c, "00", {font: F.med, size: 150, color: P.ink, x: x + cw - 44, y: cy + ch - 40, tracking: -30, just: "R", name: "CARD " + k.nm + " count"});
      var sl = k.cnt.property("ADBE Effect Parade").addProperty("ADBE Slider Control"); sl.name = "COUNT";
      k.cnt.property("ADBE Text Properties").property("ADBE Text Document").expression =
        'var v = Math.round(effect("COUNT")(1));\n(v < 10 ? "0" : "") + v;';
    }

    var ty = 632, rh = 86, tx1 = 1508, tx2 = 1668;
    var hMon = T(c, "MON", {font: F.monoMed, size: 24, color: P.ink, x: tx1 + 52, y: ty - 22, tracking: 40, just: "C", name: "TABLE head MON"});
    var hTue = T(c, "TUE", {font: F.monoMed, size: 24, color: P.ink, x: tx2 + 52, y: ty - 22, tracking: 40, just: "C", name: "TABLE head TUE"});
    var ROWS = [["MARCOS ROCHA", "DP · SET LEAD", true], ["JENNIFER GONZALEZ-ARIAS", "SECOND CAMERA", false],
                ["MORGAN ELLIS", "BEHIND THE SCENES", false], ["ERIKA STAUD", "SECOND CAMERA · LIGHTS", false]];
    var rules = [];
    for (r = 0; r <= ROWS.length; r++) rules.push(hairline(c, [Lx, ty + r * rh], [Rx, ty + r * rh], P.ink, 1.5, 100, undefined, undefined, "TABLE rule " + r));
    var R = [];
    for (r = 0; r < ROWS.length; r++) {
      var yb = ty + r * rh + 54, fnt = ROWS[r][2] ? F.monoMed : F.mono;
      R.push({
        name: T(c, ROWS[r][0], {font: fnt, size: 28, color: P.ink, x: Lx, y: yb, tracking: 0, name: "ROW " + (r + 1) + " name"}),
        role: T(c, ROWS[r][1], {font: fnt, size: 28, color: P.ink, x: 720, y: yb, tracking: 0, name: "ROW " + (r + 1) + " role"}),
        mon: toggle(c, tx1, ty + r * rh + 19, "ROW " + (r + 1) + " MON"),
        tue: toggle(c, tx2, ty + r * rh + 19, "ROW " + (r + 1) + " TUE")
      });
    }
    grainL(c, 2);
    var cam = camNull(c, "CAM — Zoom");
    cam.moveAfter(c.layer("FINISH grain"));
    parentAll(c, cam);

    // ---- Monday (comp frames = MAIN time - in1)
    function F1(src) { return (E(src) - in1) * FR; }
    baselineRise(title, 6, 36, "G6");
    popL(stop, 24, 14);
    rise(rec, 10, 30, 24);
    drawOn(G1st(cards[0].box), 6, 34, "G1"); drawOn(G1st(cards[1].box), 10, 38, "G1");
    rise(cards[0].dayL, 12); rise(cards[1].dayL, 16);
    var fCEO = Math.max(20, F1(125.44));
    rise(cards[0].subL, fCEO, 30);
    rise(cards[0].lab, fCEO + 4, 30);
    rise(hMon, 18, 30); rise(hTue, 20, 30);
    for (r = 0; r < 4; r++) drawOn(G1st(rules[r]), 14 + 3 * r, 38 + 3 * r, "G1");
    for (r = 0; r < 3; r++) { rise(R[r].name, 20 + 4 * r, 30); rise(R[r].role, 22 + 4 * r, 30); R[r].mon.appear(26 + 3 * r); R[r].tue.appear(28 + 3 * r); }
    var fM = F1(126.34), fJ = F1(126.70), fG = F1(128.10);     // "two cameras" … "someone shooting behind the scenes"
    R[0].mon.flip(fM); R[1].mon.flip(fJ); R[2].mon.flip(fG);
    baselineRise(cards[0].cnt, fM, fM + 22, "G3");
    holdKeys(cards[0].cnt.property("ADBE Effect Parade").property("COUNT").property(1), [[0, 0], [fM, 1], [fJ + 4, 2], [fG + 4, 3]]);

    // ---- Tuesday (comp frames = T2 + MAIN time - in2)
    var b2 = T2 * FR;
    function F2(src) { return b2 + (E(src) - in2) * FR; }
    rise(cards[1].subL, b2 + 8, 30); rise(cards[1].lab, b2 + 12, 30);
    var fMT = F2(152.60), fE0 = F2(157.04), fET = F2(158.42);   // "Marcos" … "Erica" … "second camera"
    R[0].tue.flip(fMT);
    baselineRise(cards[1].cnt, fMT, fMT + 22, "G3");
    holdKeys(cards[1].cnt.property("ADBE Effect Parade").property("COUNT").property(1), [[0, 0], [fMT, 1], [fET + 4, 2]]);
    drawOn(G1st(rules[4]), fE0 - 6, fE0 + 18, "G1");
    rise(R[3].name, fE0 - 2, 30); rise(R[3].role, fE0, 30);
    R[3].mon.appear(fE0 + 4); R[3].tue.appear(fE0 + 6);
    R[3].tue.flip(fET);

    // ---- camera: Monday pull-out into the cut, back to 100, slow push on Tuesday, pull-out into the cut
    var fE1 = (out1 - in1) * FR, fE2 = fEnd2, cs = SCL(cam);
    ak(cs, [[fE1 - 22, [100, 100, 100]], [fE1, [86, 86, 100]], [fE1 + 1, [100, 100, 100]], [b2 + 30, [100, 100, 100]],
            [fE2 - 22, [104, 104, 100]], [fE2, [90, 90, 100]]], ["G2", "LIN", "LIN", "G5", "G2"]);
    var hx = cs.nearestKeyIndex(fE1 / FR);
    cs.setInterpolationTypeAtKey(hx, cs.keyInInterpolationType(hx), KeyframeInterpolationType.HOLD);

    var fr2 = [12, 30, 60, 100, 128, 146, b2 + 12, b2 + 30, fMT + 14, fE0 + 20, fET + 16, fE2 - 30, fE2 - 4];
    for (i = 0; i < fr2.length; i++) SHOTS.push([c, Math.round(fr2[i]) / FR, "C" + (i < 10 ? "0" : "") + i + "_crew_f" + Math.round(fr2[i])]);
    lg("crew: Monday flips " + [fM, fJ, fG].join(", ") + "; Tuesday flips " + [fMT, fET].join(", ") + " (comp frames)");
    return c;

    function toggle(cc, x, y, name) {
      var l = shapeLayer(cc, "TOGGLE " + name);
      var gk = grp(l, "knob"); ellPath(gk, x + 24, y + 24, 32); addFill(gk, P.ink);          // knob first: draws on top
      var gt = grp(l, "track"); rectPath(gt, x + 1, y + 1, 102, 46, 23); addFill(gt, P.ink, 0); addStroke(gt, P.ink, 2, 100);
      ANC(l).setValue([x + 52, y + 24]); POS(l).setValue([x + 52, y + 24]);
      function kn() { return l.property("ADBE Root Vectors Group").property("knob").property("ADBE Vectors Group"); }
      function tk() { return l.property("ADBE Root Vectors Group").property("track").property("ADBE Vectors Group"); }
      return {
        appear: function (f) { ak(OPA(l), [[f, 0], [f + 10, 100]], "G1"); ak(SCL(l), [[f, [70, 70, 100]], [f + 14, [100, 100, 100]]], "G3"); },
        flip: function (f) {                             // OFF -> ON: knob slides right and grows, track fills, knob turns paper
          var el = kn().property("ADBE Vector Shape - Ellipse");
          ak(el.property("ADBE Vector Ellipse Position"), [[f, [x + 24, y + 24]], [f + 12, [x + 80, y + 24]]], "G3");
          ak(el.property("ADBE Vector Ellipse Size"), [[f, [32, 32]], [f + 12, [38, 38]]], "G3");
          ak(kn().property("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color"), [[f + 2, P.ink], [f + 10, P.paper]], "G1");
          ak(tk().property("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Opacity"), [[f, 0], [f + 8, 100]], "G1");
        }
      };
    }
  }

  // ===================================================================
  // THE CUT — an edit timeline of last month's footage with three empty slots. The playhead runs,
  // the three pickups drop into their slots in orange, then turn ink: they match. Orange markers stay.
  function buildCut(fold, tIn, tOut, E) {
    var fEnd = (tOut - tIn) * FR;
    var c = scene("SCN — Cut · Three pickups", Math.ceil(fEnd / FR) + 1, fold);
    bgSolid(c, P.paper, "BG paper");
    var X0 = 160, X1 = 1760, TY = 452, TH = 136, RR = 14, WY = 668, RY = 392, q, k;
    var widths = [164, 228, 120, 188, 96, 148, 216, 132, 136, 100], SL = {2: 0, 5: 1, 8: 2};
    var items = [], x = X0;
    for (q = 0; q < widths.length; q++) { items.push({x: x, w: widths[q], slot: SL[q] === undefined ? -1 : SL[q], q: q}); x += widths[q] + 8; }

    // ruler
    var ruler = shapeLayer(c, "RULER line"); var gr = grp(ruler, "line");
    pathShape(gr, [[X0, RY], [X1, RY]], false); addStroke(gr, P.ink, 1.5, 100);
    var ticks = shapeLayer(c, "RULER ticks");
    var gm = grp(ticks, "minor"); pathShape(gm, [[X0, RY], [X0, RY - 10]], false); addStroke(gm, P.grey, 1.5, 100);
    var rp = vecs(gm).addProperty("ADBE Vector Filter - Repeater");
    rp.property("ADBE Vector Repeater Copies").setValue(41);
    rp.property("ADBE Vector Repeater Transform").property("ADBE Vector Repeater Position").setValue([40, 0]);
    var gM = grp(ticks, "major"); pathShape(gM, [[X0, RY], [X0, RY - 22]], false); addStroke(gM, P.ink, 1.5, 100);
    var rM = vecs(gM).addProperty("ADBE Vector Filter - Repeater");
    rM.property("ADBE Vector Repeater Copies").setValue(9);
    rM.property("ADBE Vector Repeater Transform").property("ADBE Vector Repeater Position").setValue([200, 0]);

    // waveform: one bar every 8 px, louder in the middle of each clip
    function rnd(n) { var s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); }
    var bars = [];
    for (var b = 0; b < 200; b++) {
      var bx = 164 + 8 * b, host = null;
      for (q = 0; q < items.length; q++) if (bx >= items[q].x + 3 && bx <= items[q].x + items[q].w - 3) host = items[q];
      if (!host) continue;
      var u = (bx - host.x) / host.w, env = Math.pow(Math.sin(Math.PI * u), 0.7);
      bars.push({x: bx, h: Math.round(3 + 34 * env * (0.25 + 0.75 * rnd(b))), slot: host.slot});
    }
    var waveCut = shapeLayer(c, "WAVE — last month"), gw = grp(waveCut, "bars");
    for (q = 0; q < bars.length; q++) if (bars[q].slot < 0) rectPath(gw, bars[q].x - 2, WY - bars[q].h, 4, 2 * bars[q].h, 2);
    addFill(gw, P.grey);

    var clips = [], slots = [], picks = [], inks = [], waves = [], marks = [];
    for (q = 0; q < items.length; q++) {
      var it = items[q];
      if (it.slot < 0) {
        var l = shapeLayer(c, "CLIP " + (q + 1)); var g = grp(l, "clip");
        rectPath(g, it.x, TY, it.w, TH, RR); addFill(g, P.ink);
        ANC(l).setValue([it.x, TY + TH / 2]); POS(l).setValue([it.x, TY + TH / 2]);
        clips.push({l: l, q: q});
      } else {
        var so = shapeLayer(c, "SLOT " + (it.slot + 1)); var gs = grp(so, "slot");
        rectPath(gs, it.x + 1, TY + 1, it.w - 2, TH - 2, RR - 1); addStroke(gs, P.ink, 2, 100, [10, 8]);
        slots.push({l: so, it: it});
      }
    }
    for (k = 0; k < slots.length; k++) {
      var si = slots[k].it, cx = si.x + si.w / 2;
      var wv = shapeLayer(c, "WAVE — pickup " + (k + 1)), gv = grp(wv, "bars");
      for (q = 0; q < bars.length; q++) if (bars[q].slot == k) rectPath(gv, bars[q].x - 2, WY - bars[q].h, 4, 2 * bars[q].h, 2);
      addFill(gv, P.grey);
      ANC(wv).setValue([cx, WY]); POS(wv).setValue([cx, WY]);
      waves.push(wv);
      var pk = shapeLayer(c, "PICKUP " + (k + 1)), gp = grp(pk, "pickup");
      rectPath(gp, si.x, TY, si.w, TH, RR); addFill(gp, P.signal);
      ANC(pk).setValue([cx, TY + TH / 2]); POS(pk).setValue([cx, TY + TH / 2]);
      picks.push(pk);
      var ik = shapeLayer(c, "PICKUP " + (k + 1) + " · ink"), gi = grp(ik, "ink");   // wipes over the orange: no in-between colour
      rectPath(gi, si.x, TY, si.w, TH, RR); addFill(gi, P.ink);
      inks.push(ik);
      marks.push(dot(c, cx, 356, 14, P.signal, "MARKER " + (k + 1)));
    }
    var ph = shapeLayer(c, "PLAYHEAD");
    var gl = grp(ph, "line"); pathShape(gl, [[0, 360], [0, 724]], false); addStroke(gl, P.ink, 2, 100);
    var gh = grp(ph, "head"); rectPath(gh, -9, 336, 18, 26, 5); addFill(gh, P.ink);
    POS(ph).setValue([X0, 0]);
    grainL(c, 2);
    var cam = camNull(c, "CAM — Zoom");
    cam.moveAfter(c.layer("FINISH grain"));
    parentAll(c, cam);

    // ---- animation (comp frames = MAIN time - tIn)
    function FC(src) { return (E(src) - tIn) * FR; }
    ak(SCL(cam), [[0, [90, 90, 100]], [30, [100, 100, 100]], [fEnd - 16, [103, 103, 100]], [fEnd, [95, 95, 100]]], ["G3", "G5", "G2"]);
    drawOn(G1st(ruler), 0, 24, "G1");
    maskSweep(ticks, X0 - 4, X1 + 4, RY - 30, RY + 4, 2, 30, "G1");
    for (k = 0; k < clips.length; k++) { var f = 4 + 2 * clips[k].q; ak(SCL(clips[k].l), [[f, [0, 100, 100]], [f + 14, [100, 100, 100]]], "G3"); }
    maskSweep(waveCut, X0 - 4, X1 + 4, WY - 60, WY + 60, 6, 34, "G1");
    var fSl = Math.max(16, FC(143.02));                        // "pickup shots"
    for (k = 0; k < slots.length; k++) drawOn(G1st(slots[k].l), fSl + 6 * k, fSl + 6 * k + 16, "G1");
    var fa = FC(144.46), fs = FC(147.08), SW = 40;            // playhead shows on "same building", runs on "The job was"
    ak(POS(ph), [[fa, [X0, -24]], [fa + 14, [X0, 0]], [fs, [X0, 0]], [fs + SW, [X1, 0]]], ["G3", "LIN", "G5"]);
    ak(OPA(ph), [[fa, 0], [fa + 8, 100]], "G1");
    var lands = [];
    for (k = 0; k < slots.length; k++) {                        // each pickup drops as the playhead reaches its slot
      var s2 = slots[k].it, px = s2.x + s2.w / 2, py = TY + TH / 2;
      var f0 = fs + SW * tAt(CURVE.G5, (s2.x - X0) / (X1 - X0)) - 1, land = f0 + 10;
      lands.push(Math.round(land));
      ak(POS(picks[k]), [[f0, [px, py - 120]], [land, [px, py]]], "G3");
      ak(OPA(picks[k]), [[f0, 0], [f0 + 3, 100]], "G1");
      ak(OPA(slots[k].l), [[land - 2, 100], [land + 4, 0]], "G1");
      ak(SCL(waves[k]), [[land - 2, [100, 0, 100]], [land + 10, [100, 100, 100]]], "G3");
    }
    var fShift = Math.max(lands[lands.length - 1] + 3, FC(149.50) - 4);   // "already cut": ink wipes across each pickup, left to right
    for (k = 0; k < picks.length; k++) {
      var s3 = slots[k].it;
      maskSweep(inks[k], s3.x - 2, s3.x + s3.w + 2, TY - 4, TY + TH + 4, fShift + 3 * k, fShift + 3 * k + 12, "G1");
      popL(marks[k], fShift + 4 + 3 * k, 12);
    }
    var fr3 = [6, 20, 40, fa + 16, fs + 10, fs + 18, fs + 24, fShift + 6, fShift + 18, fEnd - 2];
    for (k = 0; k < fr3.length; k++) SHOTS.push([c, Math.round(fr3[k]) / FR, "T" + (k < 10 ? "0" : "") + k + "_cut_f" + Math.round(fr3[k])]);
    lg("cut: slots draw from " + Math.round(fSl) + ", playhead " + Math.round(fs) + "–" + Math.round(fs + SW) + ", pickups land " + lands.join(", ") + ", end " + Math.round(fEnd));
    return c;
  }

  // ===================================================================
  // HOOK H4 — Prism, same as H1–H3: white caps in Difference, small words above and below, rise 100 px G3 30 f
  function buildH4(fold, C11, E) {
    var c = app.project.items.addComp("OVL — Hook H4 · A DECISION", 1920, 1080, 1, C11.eout - C11.ein, 24);
    c.parentFolder = fold; c.comment = TAG;
    var cy = 712;
    var big = T(c, "A DECISION", {font: F.black, size: 196, color: P.white, x: 960, y: cy, tracking: -20, just: "C", name: "BIG — A DECISION"});
    var r = big.sourceRectAtTime(0, false), k = Math.min(1, (1920 - 2 * 96) / r.width);
    if (k < 1) SCL(big).setValue([k * 100, k * 100, 100]);
    var top = cy + r.top * k, bottom = cy + (r.top + r.height) * k;
    var s1 = T(c, "lean is", {font: F.med, size: 40, color: P.white, x: 960, y: top - 24, tracking: -10, just: "C", name: "SMALL — lean is"});
    var s2 = T(c, "not a budget problem.", {font: F.med, size: 40, color: P.white, x: 960, y: bottom + 58, tracking: -10, just: "C", name: "SMALL — not a budget problem"});
    var L = [s1, big, s2];
    for (var i = 0; i < L.length; i++) L[i].blendingMode = BlendingMode.DIFFERENCE;
    function FH(src) { return Math.max(0, (E(src) - C11.ein) * FR); }
    function up(l, f) { var p = POS(l).value; l.inPoint = f / FR; ak(POS(l), [[f, [p[0], p[1] + 100]], [f + 30, [p[0], p[1]]]], "G3"); }
    up(s1, FH(187.04) - 2);                 // "Lean is" (clean take)
    up(big, FH(187.68) - 10);               // "a decision"
    up(s2, FH(188.32) - 4);                 // "not a budget problem"
    return c;
  }

  // ===================================================================
  // CALENDAR, THE WEEK BEFORE — the minute-1 calendar comes back fully built; the date rolls
  // 12–13 -> 5–11, Mon — Tue -> Mon — Sun, and an orange ring draws round the week of Oct 5–11.
  function buildCal2(cal1, fold, tIn, tOut, E) {
    var c = cal1.duplicate();
    c.name = "SCN — Calendar · The week before"; c.comment = TAG; c.parentFolder = fold;
    var i, q;
    for (i = 1; i <= c.numLayers; i++) {                 // the copy starts fully built: no reveals, no keys
      var L = c.layer(i);
      try { var ans = L.property("ADBE Text Properties").property("ADBE Text Animators");
            for (q = ans.numProperties; q >= 1; q--) if (ans.property(q).name == "REVEAL — rise, blur, fade") ans.property(q).remove(); } catch (e1) {}
      try { var ms = L.property("ADBE Mask Parade");
            for (q = ms.numProperties; q >= 1; q--) if (ms.property(q).name == "CLIP — baseline") ms.property(q).remove(); } catch (e2) {}
    }
    function freeze(pg, tt) {
      for (var n = 1; n <= pg.numProperties; n++) {
        var p = pg.property(n); if (!p) continue;
        if (p.propertyType == PropertyType.PROPERTY) {
          if (p.numKeys > 0) { var v = p.valueAtTime(tt, false); while (p.numKeys > 0) p.removeKey(1); try { p.setValue(v); } catch (e3) {} }
        } else freeze(p, tt);
      }
    }
    for (i = 1; i <= c.numLayers; i++) freeze(c.layer(i), 2.75);
    var cam = null, date = null, wk = null, before = null, after = null;
    for (i = 1; i <= c.numLayers; i++) {
      var nm = c.layer(i).name;
      if (/^CAM/.test(nm)) cam = c.layer(i);
      if (nm == "DATE") date = c.layer(i);
      if (nm == "WEEKDAYS") wk = c.layer(i);
      if (/^DOTS before/.test(nm)) before = c.layer(i);
      if (/^DOTS after/.test(nm)) after = c.layer(i);
    }
    SCL(cam).setValue([100, 100, 100]);

    function setText(l, s) { var tp = l.property("ADBE Text Properties").property("ADBE Text Document"); var td = tp.value; td.text = s; tp.setValue(td); }
    var date2 = date.duplicate(); date2.name = "DATE — 5–11"; setText(date2, "5–11");
    var wk2 = wk.duplicate(); wk2.name = "WEEKDAYS — Mon — Sun"; setText(wk2, "Mon — Sun");
    function clipBoth(a, b) {                              // one window for the outgoing and incoming text
      var ra = a.sourceRectAtTime(0, false), rb = b.sourceRectAtTime(0, false);
      var l0 = Math.min(ra.left, rb.left) - 60, r0 = Math.max(ra.left + ra.width, rb.left + rb.width) + 60;
      var t0 = Math.min(ra.top, rb.top) - 8, b0 = Math.max(ra.top + ra.height, rb.top + rb.height) + 8;
      var L2 = [a, b];
      for (var n = 0; n < 2; n++) addMask(L2[n], "CLIP — roll", 0).property("ADBE Mask Shape").setValue(rectShape(l0, t0, r0, b0));
      return Math.round(b0 - t0 + 16);
    }
    function textOut(l, f0, f1, curve, h) {               // characters rise out of the window, left to right
      var an = l.property("ADBE Text Properties").property("ADBE Text Animators").addProperty("ADBE Text Animator");
      an.name = "EXIT — rise out";
      var ap = an.property("ADBE Text Animator Properties");
      ap.addProperty("ADBE Text Position 3D").setValue([0, -h, 0]);
      ap.addProperty("ADBE Text Opacity").setValue(0);
      var sel = an.property("ADBE Text Selectors").addProperty("ADBE Text Selector");
      var adv = sel.property("ADBE Text Range Advanced");
      try { adv.property("ADBE Text Range Type2").setValue(1); } catch (e4) {}
      try { adv.property("ADBE Text Range Shape").setValue(3); } catch (e5) {}   // ramp down
      sel.property("ADBE Text Percent Start").setValue(0);
      sel.property("ADBE Text Percent End").setValue(40);
      ak(sel.property("ADBE Text Percent Offset"), [[f0, -40], [f1, 100]], curve);
    }
    var hD = clipBoth(date, date2), hW = clipBoth(wk, wk2);

    // ring round the week of Oct 5–11 (row 2 of the grid)
    var g = before.property("ADBE Root Vectors Group").property(1).property("ADBE Vectors Group"), el = [];
    for (q = 1; q <= g.numProperties; q++) if (g.property(q).matchName == "ADBE Vector Shape - Ellipse") el.push(g.property(q));
    el.sort(function (a, b) { var pa = a.property("ADBE Vector Ellipse Position").value, pb = b.property("ADBE Vector Ellipse Position").value; return Math.abs(pa[1] - pb[1]) > 1 ? pa[1] - pb[1] : pa[0] - pb[0]; });
    var rowY = el[4].property("ADBE Vector Ellipse Position").value[1], d = el[4].property("ADBE Vector Ellipse Size").value[0], xs = [];
    for (q = 0; q < el.length; q++) { var pv = el[q].property("ADBE Vector Ellipse Position").value; if (Math.abs(pv[1] - rowY) < 1) xs.push(pv[0]); }
    var minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs), pad = 14;
    var ring = shapeLayer(c, "WEEK ring — Oct 5–11"), gr = grp(ring, "ring");
    rectPath(gr, minX - d / 2 - pad, rowY - d / 2 - pad, maxX - minX + d + 2 * pad, d + 2 * pad, (d + 2 * pad) / 2);
    addStroke(gr, P.signal, 3, 100);
    ring.moveBefore(after);
    ring.parent = cam; ring.motionBlur = true;

    // ---- animation (comp frames = MAIN time - tIn)
    function FK(src) { return (E(src) - tIn) * FR; }
    var fR = FK(195.10), fEnd = (tOut - tIn) * FR;             // "the week before"
    textOut(date, fR - 2, fR + 24, "G1", hD);                  // old and new move together: a rolling counter
    textRise(date2, fR - 2, fR + 24, "G1", 1, hD, 40);
    textOut(wk, fR + 2, fR + 26, "G1", hW);
    textRise(wk2, fR + 2, fR + 26, "G1", 1, hW, 40);
    drawOn(G1st(ring), fR + 8, fR + 32, "G1");
    ak(SCL(cam), [[fEnd - 28, [100, 100, 100]], [fEnd, [82, 82, 100]]], "G2");   // as the minute-1 calendar leaves
    var fr4 = [8, fR + 6, fR + 16, fR + 34, fEnd - 14, fEnd - 1];
    for (i = 0; i < fr4.length; i++) SHOTS.push([c, Math.round(fr4[i]) / FR, "K" + i + "_cal_f" + Math.round(fr4[i])]);
    lg("calendar: roll at " + Math.round(fR) + ", ring " + Math.round(fR + 8) + "–" + Math.round(fR + 32) + ", end " + Math.round(fEnd));
    return c;
  }
})();
