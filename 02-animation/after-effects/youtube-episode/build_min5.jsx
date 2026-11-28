// =====================================================================
// EP1 — MINUTE 5 on the main timeline: the close. Remote crew, the telephone game, one person in the room,
// the payoff, the sign-off.
// Additive: every layer / comp / folder it makes carries the comment "v2 min5"; re-running replaces only those.
// Starts where minute 4's last A-roll ends. MAIN gets longer; the layers that span the whole comp (grades,
// grain, Null 30) follow the new end. Nothing is saved or rendered (previews go through Media Encoder).
//
// Built from boards 25–28 (design_boards_m5.jsx): same layout, type, colour and copy.
// No move repeats minutes 1–4. New here, each on the word that it shows:
//   telephone   the message travels hop by hop as a dot, the line drawing behind it; each hop is weaker than the
//               last (orange, then a dashed copy, then dots that run out before they reach the client); a person
//               fills in when the message reaches them (the crew only grey). "Telephone game" arrives garbled
//               (its letters in a random order).
//   same page   on "Everyone": the relay lines fade, the three people slide onto one line, the caption garbles
//               out; on "on the same page" one orange line runs from the producer and branches up to each of
//               them in turn, filling each one in; "Same page" lands whole, the orange stop when the last is reached
//   one person  board 05's map, as minute 1 left it (route lit). "Someone on a plane": the route goes out cell by
//               cell back to Virginia, then Virginia dims; "one person you trust": a push in on San Francisco and
//               his line converges into place (tracking closes)
//   payoff      a panel slides in and pushes him right; his "you keep" lines cut on line by line, his "I keep the
//               train on the tracks" lines run in along their line from the left and brake into place
//   sign-off    the minute-1 name super (unchanged) on "My name is The Host", held to the end;
//               a fade to black with the sound
// B-roll (faceless, from other shoots, general lines only) sits under GRADE 01:
//   "with a remote crew…" a crew member prepping the camera · "presentable and professional in front of your
//   clients" the camera set up, monitor on.
// No label text anywhere: every word on screen is one he says, or board 06's own "Producer" / "On-set lead".
// One palette: plan #EEEDEA, charcoal #1E1D1D, ink #141413, grey #8B8A85, chalk #EDEBE6, orange #F26A1F.
// =====================================================================
$.evalFile(new File("<project>"));
$.evalFile(new File("<project>"));
CURVE.LIN = [0.3333, 0.3333, 0.6667, 0.6667];

(function () {
  var LOGF = new File(ROOT + "AE/scripts/build_min5_log.txt");
  LOGF.open("w"); LOGF.close();
  function lg(s) { LOGF.open("a"); LOGF.encoding = "UTF-8"; LOGF.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); LOGF.close(); }
  var hasUI = false;
  try { hasUI = (app.activeViewer != null) || (app.project.activeItem != null); } catch (e0) {}
  if (!hasUI) { lg("skipped: no open viewer (not the user's window)"); return; }

  var TAG = "v2 min5";
  var P = {
    ink: hex("#141413"), grey: hex("#8B8A85"), signal: hex("#F26A1F"), chalk: hex("#EDEBE6"), plan: hex("#EEEDEA"),
    charcoal: hex("#1E1D1D"), cell: hex("#2C2B2A"), maroon: hex("#6E1A24"), tab: hex("#EEEEEC"), label: hex("#5E5D58"),
    dimSq: hex("#4A4946"), dimDot: hex("#2C2B2A"), dimTab: hex("#363533")
  };
  var F = {reg: "HelveticaNowDisplay-Regular", med: "HelveticaNowDisplay-Medium", bold: "HelveticaNowDisplay-Bold", mono: "AzeretMono-Regular"};

  // The cut, in A-roll source seconds (verbatim word times from edit/work/a0.wav, onsets checked against the
  // audio level; every cut in a quiet gap). Removed: the alternate takes of "the biggest mistake", "Let's skip
  // that line" / "Hang on." / "Teleprompter." and their retakes, the silence before "So you keep the client",
  // and the false start "Thanks for watching." before "My name is".
  var CLIPS = [
    {id: "G1", i: 375.80, o: 378.55, s: 50, t: "With a remote crew, you don't want to burden them."},
    {id: "G2", i: 399.35, o: 409.70, s: 50, t: "The biggest mistake… Everyone has to be on the same page."}, // 399.35 skips the false start "…with producers that are—"
    {id: "G4", i: 445.90, o: 454.46, s: 62, t: "If your team isn't in the city… in front of your clients."},
    {id: "G5", i: 461.40, o: 465.45, s: 50, t: "So you keep the client and the creative, I keep the train on the tracks."},
    {id: "G6", i: 466.56, o: 470.80, s: 50, t: "My name is The Host. Thanks for watching… the next one."}
  ];

  app.beginUndoGroup("EP1 minute 5 — telephone game, one person, the payoff, sign-off");
  try { build(); } catch (err) { var m = "?"; try { m = "line " + String(err.line) + ": " + String(err.message); } catch (x) {} lg("FATAL " + m); }
  app.endUndoGroup();

  // ===================================================================
  function build() {
    var main = null, scenesF = null, AROLL = null, superC = null, k, i, q;
    for (k = 1; k <= app.project.numItems; k++) {
      var it = app.project.item(k);
      if (it instanceof CompItem && it.name == "EP1 — MAIN (first minute)") main = it;
      if (it instanceof CompItem && it.name == "OVL — Name super · The Host") superC = it;
      if (it instanceof FolderItem && /^02\s+SCENES$/.test(it.name)) scenesF = it;
      if (it instanceof FootageItem && it.file && it.file.name == "20261016_FX30524.MP4") AROLL = it;
    }
    if (!main || !scenesF || !AROLL || !superC) { lg("missing: main " + !!main + " scenes " + !!scenesF + " aroll " + !!AROLL + " name super " + !!superC); return; }

    // ---- re-run: remove only what this script made before
    for (i = main.numLayers; i >= 1; i--) if (main.layer(i).comment == TAG) main.layer(i).remove();
    for (k = app.project.numItems; k >= 1; k--) { var c0 = app.project.item(k); if (c0 instanceof CompItem && c0.comment == TAG) c0.remove(); }
    for (k = app.project.numItems; k >= 1; k--) { var f0 = app.project.item(k); if (f0 instanceof FolderItem && f0.comment == TAG && f0.numItems == 0) f0.remove(); }
    for (k = app.project.numItems; k >= 1; k--) {
      var s0 = app.project.item(k);
      if (s0 instanceof FootageItem && s0.mainSource instanceof SolidSource && s0.usedIn.length == 0 && /^(BG (plan|charcoal)|FINISH grain|PANEL — .*|FADE — to black)$/.test(s0.name)) s0.remove();
    }
    var fold = app.project.items.addFolder("Minute 5 — telephone game, one person, the payoff"); fold.parentFolder = scenesF; fold.comment = TAG;

    // ---- edit points (frame-snapped), starting where minute 4's last A-roll ends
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
    lg("minute 5: " + e0.toFixed(3) + " -> " + END.toFixed(3) + " (" + (END - e0).toFixed(2) + " s)");
    for (c = 0; c < CLIPS.length; c++) lg("  " + CLIPS[c].id + "  src " + CLIPS[c].i.toFixed(2) + "–" + CLIPS[c].o.toFixed(2) + "  edit " + CLIPS[c].ein.toFixed(3) + "–" + CLIPS[c].eout.toFixed(3) + "  @" + CLIPS[c].s + "  " + CLIPS[c].t);

    // ---- MAIN's length follows the cut; whole-comp layers (they start at 0 and run to the end) follow it
    var oldDur = main.duration, whole = [];
    for (i = 1; i <= main.numLayers; i++) {
      var Lx = main.layer(i);
      if (Lx.comment != TAG && !/^A\s+\d/.test(Lx.name) && Lx.inPoint <= 0.001 && Lx.outPoint >= oldDur - 0.5 / fps) whole.push(Lx);
    }
    if (END > oldDur) main.duration = END;
    for (i = 0; i < whole.length; i++) { try { whole[i].outPoint = END; } catch (ex) { lg("could not move the end of " + whole[i].name); } }
    if (END < oldDur) main.duration = END;
    lg("whole-comp layers now end at " + END.toFixed(3) + ": " + whole.length);
    main.workAreaDuration = END - main.workAreaStart;

    // ---- A-roll
    var refBase = null, refPunch = null, grade02 = null, grade01 = null, superOld = null;
    for (i = 1; i <= main.numLayers; i++) {
      var nm = main.layer(i).name;
      if (/^A\s+98\.55/.test(nm)) refBase = main.layer(i);
      if (/^A\s+113\.40/.test(nm)) refPunch = main.layer(i);
      if (/^GRADE 02/.test(nm)) grade02 = main.layer(i);
      if (/^GRADE 01/.test(nm)) grade01 = main.layer(i);
      if (main.layer(i).source == superC) superOld = main.layer(i);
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
    push(clip("G1"));
    push(clip("G2"));
    drift(clip("G4"));
    drift(clip("G6"));
    // G5: the payoff panel pushes him 300 px right (board 28), in step with the panel
    var g5 = clip("G5"), p5 = POS(g5.layer).value, f5 = Math.round(g5.ein * FR);
    ak(POS(g5.layer), [[f5, [p5[0], p5[1]]], [f5 + 12, [p5[0] + 300, p5[1]]]], "G5");

    // ---- graphic timing in MAIN
    var phIn = fr(E(402.90)), phOut = clip("G2").eout;
    var mpIn = fr(E(447.28)), mpOut = fr(E(451.72));
    var pyIn = g5.ein, pyOut = g5.eout;
    var ph = buildPhone(fold, phIn, phOut, E);
    var mp = buildMap(fold, mpIn, mpOut, E);
    var py = buildPayoff(fold, pyIn, pyOut, E);
    function place(comp, tStart, tIn, tOut) {
      var Lp = main.layers.add(comp); Lp.comment = TAG;
      Lp.startTime = tStart; Lp.inPoint = tIn; Lp.outPoint = tOut;
      if (grade02) Lp.moveBefore(grade02);
      return Lp;
    }
    place(ph, phIn, phIn, phOut);
    place(mp, mpIn, mpIn, mpOut);
    place(py, pyIn, pyIn, pyOut);
    lg("placed: telephone/same page " + phIn.toFixed(3) + "–" + phOut.toFixed(3) + "; map " + mpIn.toFixed(3) + "–" + mpOut.toFixed(3) + "; payoff " + pyIn.toFixed(3) + "–" + pyOut.toFixed(3));

    // ---- sign-off: the minute-1 name super, unchanged; the name rises as he says it, then it holds to the end
    var g6 = clip("G6");
    var NS = main.layers.add(superC); NS.comment = TAG; NS.name = "OVL — Name super · The Host (sign-off)";
    NS.startTime = g6.ein - 0.25;
    NS.timeRemapEnabled = true;                           // play it as it is, then hold a frame where everything is on
    var tmr = NS.property("ADBE Time Remapping"), hold = superC.duration - 2 / superC.frameRate;
    tmr.setValueAtTime(NS.startTime + hold, hold);        // (removing AE's own keys would switch remapping off)
    tmr.setValueAtKey(tmr.numKeys, hold);
    for (var tk = 1; tk <= tmr.numKeys; tk++) tmr.setInterpolationTypeAtKey(tk, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
    NS.inPoint = g6.ein; NS.outPoint = END;
    if (superOld) NS.moveBefore(superOld); else NS.moveToBeginning();
    lg("name super " + NS.inPoint.toFixed(3) + "–" + NS.outPoint.toFixed(3) + " (comp t 0 at " + NS.startTime.toFixed(3) + ", held from " + hold.toFixed(3) + ")");

    // ---- the end: picture and sound fade out together, four frames of black
    var fEnd = Math.round(END * FR), fA = fEnd - 22;
    var fade = main.layers.addSolid([0, 0, 0], "FADE — to black", main.width, main.height, 1, main.duration);
    fade.comment = TAG; fade.inPoint = fA / FR; fade.outPoint = END;
    ak(OPA(fade), [[fA, 0], [fEnd - 4, 100]], "G5");
    fade.moveToBeginning();
    var lev = g6.layer.property("ADBE Audio Group").property("ADBE Audio Levels");
    ak(lev, [[fA, [0, 0]], [fEnd - 4, [-48, -48]]], "G5");
    lg("fade " + (fA / FR).toFixed(3) + "–" + END.toFixed(3));

    // ---- B-roll: faceless, other shoots, general lines only; under GRADE 01 so it gets the A-roll's grade
    var BR = [
      {f: "BTS/BTS_CARD 02/PRIVATE/M4ROOT/CLIP/C1208.MP4", src: 0.75, a: fr(E(376.26)), b: clip("G1").eout, nm: "B  crew member prepping the camera — with a remote crew, you don't want to burden them"},
      {f: "BTS/BTS_CARD 02/PRIVATE/M4ROOT/CLIP/C1184.MP4", src: 5.40, a: fr(E(451.72)), b: clip("G4").eout, nm: "B  camera set up, monitor on — presentable and professional in front of your clients"}
    ];
    var brF = null;
    for (k = 1; k <= app.project.numItems; k++) { var bf = app.project.item(k); if (bf instanceof FolderItem && /^B-ROLL/.test(bf.name)) brF = bf; }
    for (q = BR.length - 1; q >= 0; q--) {
      var bs = BR[q], bfile = new File(ROOT + bs.f), bitem = null;
      for (k = 1; k <= app.project.numItems; k++) { var fi = app.project.item(k); if (fi instanceof FootageItem && fi.file && fi.file.fsName == bfile.fsName) bitem = fi; }
      if (!bitem) { bitem = app.project.importFile(new ImportOptions(bfile)); if (brF) bitem.parentFolder = brF; }
      var BL = main.layers.add(bitem);
      BL.name = bs.nm; BL.comment = TAG; BL.label = 9; BL.audioEnabled = false;
      BL.startTime = bs.a - bs.src; BL.inPoint = bs.a; BL.outPoint = bs.b;
      var sb = bs.s || 50;
      POS(BL).setValue(bs.p || [main.width / 2, main.height / 2]);
      kfInf(SCL(BL), [[bs.a, sv(sb), 85, 40], [bs.b - 1 / fps, sv(sb * 1.03), 85, 40]]);
      if (grade01) BL.moveAfter(grade01);
      lg("b-roll " + bs.a.toFixed(3) + "–" + bs.b.toFixed(3) + "  src " + bs.src + "s  " + bs.nm + "  (" + bitem.width + "x" + bitem.height + " @ " + bitem.frameRate.toFixed(3) + ")");
    }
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
  function holdKeys(prop, list) {                      // [[frame, value]] stepped
    var q;
    for (q = 0; q < list.length; q++) prop.setValueAtTime(list[q][0] / FR, list[q][1]);
    for (q = 0; q < list.length; q++) { var ix = prop.nearestKeyIndex(list[q][0] / FR); prop.setInterpolationTypeAtKey(ix, KeyframeInterpolationType.HOLD, KeyframeInterpolationType.HOLD); }
  }
  function linKeys(prop, list) {
    var q;
    for (q = 0; q < list.length; q++) prop.setValueAtTime(list[q][0] / FR, list[q][1]);
    for (q = 0; q < list.length; q++) { var ix = prop.nearestKeyIndex(list[q][0] / FR); prop.setInterpolationTypeAtKey(ix, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR); }
  }
  function mb(l) { try { l.motionBlur = true; } catch (e) {} return l; }
  function originNull(c, name) {
    var n = c.layers.addNull(c.duration); n.name = name; n.label = 11;
    ANC(n).setValue([0, 0, 0]); POS(n).setValue([0, 0, 0]);
    return n;
  }
  function fillFx(l, col) {
    l.property("ADBE Effect Parade").addProperty("ADBE Fill");
    var p = l.property("ADBE Effect Parade").property("ADBE Fill").property("ADBE Fill-0002");
    p.setValue(col);
    return p;
  }
  function inkW(l) { var r = l.sourceRectAtTime(0, false); return r.left + r.width; }
  function setSize(l, s, lead) {
    var p = l.property("ADBE Text Properties").property("ADBE Text Document"), td = p.value;
    td.fontSize = s; if (lead) { td.autoLeading = false; td.leading = lead; }
    p.setValue(td);
  }
  // an opacity animator whose selector takes the characters in a random order
  function garble(l, anName, seed) {
    var an = l.property("ADBE Text Properties").property("ADBE Text Animators").addProperty("ADBE Text Animator");
    an.name = anName;
    an.property("ADBE Text Animator Properties").addProperty("ADBE Text Opacity").setValue(0);
    an.property("ADBE Text Selectors").addProperty("ADBE Text Selector");
    var s = l.property("ADBE Text Properties").property("ADBE Text Animators").property(anName).property("ADBE Text Selectors").property(1);
    var adv = s.property("ADBE Text Range Advanced");
    try { adv.property("ADBE Text Range Shape").setValue(1); } catch (e1) {}
    try { adv.property("ADBE Text Randomize Order").setValue(1); } catch (e2) {}
    try { adv.property("ADBE Text Random Seed").setValue(seed); } catch (e3) {}
    return s;
  }
  function grid40(c) {
    var grid = shapeLayer(c, "GRID 40px");
    var gv = grp(grid, "v"); pathShape(gv, [[0, 0], [0, 1080]], false); addStroke(gv, P.ink, 1, 6);
    var rv = vecs(gv).addProperty("ADBE Vector Filter - Repeater"); rv.property("ADBE Vector Repeater Copies").setValue(49);
    rv.property("ADBE Vector Repeater Transform").property("ADBE Vector Repeater Position").setValue([40, 0]);
    var gh = grp(grid, "h"); pathShape(gh, [[0, 20], [1920, 20]], false); addStroke(gh, P.ink, 1, 6);
    var rh = vecs(gh).addProperty("ADBE Vector Filter - Repeater"); rh.property("ADBE Vector Repeater Copies").setValue(27);
    rh.property("ADBE Vector Repeater Transform").property("ADBE Vector Repeater Position").setValue([0, 40]);
    return grid;
  }

  // ===================================================================
  // TELEPHONE GAME → SAME PAGE (boards 25, 26). Board 06's plan: the producer is outside the room.
  // "this telephone game": the message leaves the producer as an orange dot and reaches the on-set lead, who fills
  // in. "Your crew doesn't know everything": a dashed copy reaches the crew, who only fill grey. "The client
  // doesn't know what's going on": dots run out two-thirds of the way; the client stays an empty ring.
  // "Everyone has to be on the same page": the relay fades, the people slide onto one line, and one orange line
  // runs from the producer and branches up to each of them in turn; each fills in as it is reached.
  function buildPhone(fold, tIn, tOut, E) {
    var c = scene("SCN — Telephone game → Same page", tOut - tIn, fold, P.plan);
    bgSolid(c, P.plan, "BG plan");
    function FC(src) { return Math.round((E(src) - tIn) * FR); }
    var dur = Math.round(c.duration * FR), q;
    grid40(c);
    var room = shapeLayer(c, "ROOM"), rg = grp(room, "room");
    rectPath(rg, 380, 240, 1040, 560, 110); addStroke(rg, P.ink, 2, 70);
    var PR = [1540, 640];
    var f1 = FC(403.18) - 1, a1 = f1 + 12;              // "telephone game"
    var f2 = FC(404.24) - 1, a2 = f2 + 10;              // "Your crew"
    var f3 = FC(405.78) - 1, e3 = f3 + 16;              // "The client"
    var fE = FC(407.46) - 1;                            // "Everyone"
    var fB0 = FC(408.34), fB1 = FC(408.88) + 1;         // "be on the same page"
    var fS = FC(408.70) - 1;                            // "same"

    // the one line to everyone: a "reach" length runs along the main line, each branch draws once it is passed
    var xs = {lead: 1160, crew: 900, client: 640}, yP = 470, drop = 170, run = PR[0] - 640;
    var bus = shapeLayer(c, "LINE — one line to everyone");
    bus.property("ADBE Effect Parade").addProperty("ADBE Slider Control").name = "reach";
    var segs = [["main", [PR, [638.5, 640]]], ["to the lead", [[xs.lead, 640], [xs.lead, yP]]], ["to your crew", [[xs.crew, 640], [xs.crew, yP]]], ["to the client", [[xs.client, 640], [xs.client, yP]]]];
    for (q = 0; q < segs.length; q++) { var gs = grp(bus, segs[q][0]); pathShape(gs, segs[q][1], false); addTrim(gs); addStroke(gs, P.signal, 3, 100); }
    function busTrim(nm) { return bus.property("ADBE Root Vectors Group").property(nm).property("ADBE Vectors Group").property("ADBE Vector Filter - Trim").property("ADBE Vector Trim End"); }
    busTrim("main").expression = 'clamp(effect("reach")(1) / ' + run + ', 0, 1) * 100;';
    busTrim("to the lead").expression = 'clamp((effect("reach")(1) - ' + (PR[0] - xs.lead) + ') / ' + drop + ', 0, 1) * 100;';
    busTrim("to your crew").expression = 'clamp((effect("reach")(1) - ' + (PR[0] - xs.crew) + ') / ' + drop + ', 0, 1) * 100;';
    busTrim("to the client").expression = 'clamp((effect("reach")(1) - ' + (PR[0] - xs.client) + ') / ' + drop + ', 0, 1) * 100;';
    var reach = bus.property("ADBE Effect Parade").property("reach").property("ADBE Slider Control-0001");
    ak(reach, [[fB0, 0], [fB1, run + drop]], "G5");
    function reached(x) {                                // first frame the branch touches the person's dot
      var thr = (PR[0] - x) + drop - 8;
      for (var f = fB0; f <= fB1 + 2; f++) if (reach.valueAtTime(f / FR, false) >= thr) return f;
      return fB1;
    }
    var rL = reached(xs.lead), rC = reached(xs.crew), rK = reached(xs.client);

    // the relay: one hop per hand-off, a gentle bow from a to b; a "progress" slider draws it and carries the dot
    function hop(a, b, color, w, op, dash, nm) {
      var l = shapeLayer(c, "HOP — " + nm);
      l.property("ADBE Effect Parade").addProperty("ADBE Slider Control").name = "progress";
      var g = grp(l, "hop");
      var dx = b[0] - a[0], dy = b[1] - a[1], len = Math.sqrt(dx * dx + dy * dy), nx = dy / len, ny = -dx / len;
      if (ny > 0) { nx = -nx; ny = -ny; }
      var qp = [(a[0] + b[0]) / 2 + nx * 0.18 * len, (a[1] + b[1]) / 2 + ny * 0.18 * len];
      pathShape(g, [a, b], false, [[0, 0], [(qp[0] - b[0]) * 2 / 3, (qp[1] - b[1]) * 2 / 3]], [[(qp[0] - a[0]) * 2 / 3, (qp[1] - a[1]) * 2 / 3], [0, 0]]).name = "path";
      addTrim(g);
      addStroke(g, color, w, op, dash);
      if (dash && dash[0] <= 3) {
        var st = vecs(g).property("ADBE Vector Graphic - Stroke");
        st.property("ADBE Vector Stroke Line Cap").setValue(2);
        st.property("ADBE Vector Stroke Dashes").property("ADBE Vector Stroke Dash 1").setValue(0.1);
      }
      l.property("ADBE Root Vectors Group").property("hop").property("ADBE Vectors Group").property("ADBE Vector Filter - Trim").property("ADBE Vector Trim End").expression = 'effect("progress")(1);';
      return {l: l, nm: l.name, p: l.property("ADBE Effect Parade").property("progress").property("ADBE Slider Control-0001")};
    }
    var S = {lead: [1180, 400], crew: [840, 590], client: [540, 380]};
    var H1 = hop(PR, S.lead, P.signal, 3, 100, null, "1 producer to lead (his words)");
    var H2 = hop(S.lead, S.crew, P.ink, 2, 55, [16, 10], "2 lead to crew (a copy)");
    var H3 = hop(S.crew, S.client, P.ink, 2, 35, [3, 12], "3 crew to client (never arrives)");
    ak(H1.p, [[f1, 0], [a1, 100]], "G5");
    ak(H2.p, [[f2, 0], [a2, 100]], "G5");
    ak(H3.p, [[f3, 0], [e3, 66]], "G6");
    var hops = [H1, H2, H3];
    for (q = 0; q < 3; q++) ak(OPA(hops[q].l), [[fE, 100], [fE + 6, 0]], "G1");

    // people: a ring = hasn't got the message; the fill appears where the message lands
    function person(k, nm, at, to, labWhere, fillCol) {
      var N = originNull(c, "PERSON — " + nm);
      var ring = shapeLayer(c, "PERSON — " + nm + " (ring)"), gr = grp(ring, "ring"); ellPath(gr, at[0], at[1], 15); addStroke(gr, P.ink, 2, 45);
      var fill = dot(c, at[0], at[1], 16, fillCol, "PERSON — " + nm + " (fill)");
      var lab = T(c, nm, {font: F.reg, size: 28, color: P.label, x: at[0], y: labWhere == "below" ? at[1] + 52 : at[1] - 30, tracking: -10, just: "C", name: "LABEL — " + nm});
      ring.parent = N; fill.parent = N; lab.parent = N;
      ak(POS(N), [[fE, [0, 0, 0]], [fE + 14, [to[0] - at[0], to[1] - at[1], 0]]], "G5");
      mb(ring); mb(fill); mb(lab);
      return {N: N, ring: ring, fill: fill, lab: lab};
    }
    var pl = person("lead", "On-set lead", S.lead, [xs.lead, yP], "above", P.ink);
    var pc = person("crew", "Your crew", S.crew, [xs.crew, yP], "below", P.grey);
    var pk = person("client", "The client", S.client, [xs.client, yP], "above", P.ink);
    // lead: filled by the orange message
    holdKeys(OPA(pl.fill), [[0, 0], [a1, 100]]); ak(SCL(pl.fill), [[a1, [75, 75, 100]], [a1 + 4, [100, 100, 100]]], "G3");
    holdKeys(OPA(pl.ring), [[0, 100], [a1 + 4, 0]]);
    // crew: the copy only fills them grey; the one line fills them in
    holdKeys(OPA(pc.fill), [[0, 0], [a2, 100]]); ak(SCL(pc.fill), [[a2, [69, 69, 100]], [a2 + 4, [100, 100, 100]]], "G3");
    holdKeys(OPA(pc.ring), [[0, 100], [a2 + 4, 0]]);
    linKeys(fillFx(pc.fill, P.grey), [[rC, P.grey], [rC + 4, P.ink]]);
    holdKeys(OPA(pc.lab), [[0, 0], [f2, 100]]);
    ak(POS(pc.lab), [[fE, [S.crew[0], S.crew[1] + 52]], [fE + 14, [S.crew[0], S.crew[1] - 30]]], "G5");
    // client: never reached by the relay; filled when the one line arrives
    holdKeys(OPA(pk.fill), [[0, 0], [rK, 100]]); ak(SCL(pk.fill), [[rK, [62, 62, 100]], [rK + 4, [100, 100, 100]]], "G3");
    holdKeys(OPA(pk.ring), [[0, 100], [rK + 4, 0]]);
    holdKeys(OPA(pk.lab), [[0, 0], [f3, 100]]);

    // the message itself, riding each hop
    function messenger(H, d, col, nm) {
      var m = dot(c, 0, 0, d, col, "MESSAGE — " + nm);
      POS(m).expression = 'var L = thisComp.layer("' + H.nm + '"); var p = clamp(L.effect("progress")(1) / 100, 0.001, 0.999); L.toComp(L.content("hop").content("path").path.pointOnPath(p));';
      return mb(m);
    }
    var m1 = messenger(H1, 12, P.signal, "his words");
    var m2 = messenger(H2, 11, P.ink, "a copy");
    var m3 = messenger(H3, 10, P.ink, "dots that run out");
    holdKeys(OPA(m1), [[0, 0], [f1, 100], [a1, 0]]);
    holdKeys(OPA(m2), [[0, 0], [f2, 70], [a2, 0]]);
    linKeys(OPA(m3), [[f3 - 1, 0], [f3, 45], [e3 - 8, 45], [e3, 0]]);

    // the producer, outside the room (on top of where both lines start)
    dot(c, PR[0], PR[1], 16, P.signal, "PRODUCER — dot (outside the room)");
    T(c, "Producer", {font: F.reg, size: 28, color: P.label, x: PR[0], y: PR[1] + 52, tracking: -10, just: "C", name: "LABEL — Producer"});

    // captions, where boards 05 / 21 put theirs: one arrives garbled, the other whole
    var cap1 = T(c, "Telephone game", {font: F.med, size: 72, color: P.ink, x: 92, y: 984, tracking: -30, name: "CAPTION — Telephone game"});
    var gi = garble(cap1, "GARBLE — in", 3);
    linKeys(gi.property("ADBE Text Percent Start"), [[f1, 0], [f1 + 8, 100]]);
    var go = garble(cap1, "GARBLE — out", 11);
    go.property("ADBE Text Percent End").setValue(0);
    linKeys(go.property("ADBE Text Percent End"), [[fE, 0], [fE + 6, 100]]);
    var cap2 = T(c, "Same page", {font: F.med, size: 72, color: P.ink, x: 92, y: 984, tracking: -30, name: "CAPTION — Same page"});
    holdKeys(OPA(cap2), [[0, 0], [fS, 100]]);
    var stop = T(c, ".", {font: F.med, size: 72, color: P.signal, x: 92 + inkW(cap2), y: 984, tracking: -30, name: "CAPTION — orange stop"});
    holdKeys(OPA(stop), [[0, 0], [rK, 100]]);
    grainL(c, 2);
    lg("telephone: hop 1 " + f1 + "–" + a1 + ", hop 2 " + f2 + "–" + a2 + ", hop 3 " + f3 + "–" + e3 + ", everyone " + fE + ", line " + fB0 + "–" + fB1 + " (lead " + rL + ", crew " + rC + ", client " + rK + "), same page " + fS + ", end " + dur);
    return c;
  }

  // ===================================================================
  // ONE PERSON IN THE ROOM (board 27). Board 05's map as minute 1 left it: the route lit, both cities lit.
  // "you don't need someone on a plane": the route goes out cell by cell, from San Francisco back to Virginia;
  // then Virginia dims. "You need just one person": a push in on San Francisco; his line converges into place.
  function buildMap(fold, tIn, tOut, E) {
    var c = scene("SCN — One person you trust in the room (map)", tOut - tIn, fold, P.charcoal);
    bgSolid(c, P.charcoal, "BG charcoal");
    function FC(src) { return Math.round((E(src) - tIn) * FR); }
    var dur = Math.round(c.duration * FR), i, q;
    var x0 = 430, x1 = 1830, kx = (x1 - x0) / 59, ky = kx * 1.25, y0 = 150;
    function Pj(lon, lat) { return [x0 + (lon + 125) * kx, y0 + (49.5 - lat) * ky]; }
    var US = [[-124.7,48.4],[-123.0,49.0],[-95.2,49.0],[-89.6,48.0],[-84.8,46.5],[-82.4,45.3],[-82.5,42.0],[-79.0,43.3],[-76.5,44.2],[-74.7,45.0],[-71.5,45.0],[-70.0,46.7],[-69.2,47.4],[-67.8,47.1],[-67.0,44.8],[-70.2,43.6],[-70.6,42.6],[-70.0,41.8],[-71.8,41.3],[-74.0,40.5],[-74.0,39.0],[-75.5,38.4],[-76.0,37.0],[-75.5,35.3],[-77.9,34.0],[-79.3,33.0],[-80.9,32.0],[-81.4,30.4],[-80.0,26.8],[-80.4,25.2],[-81.8,25.9],[-82.7,27.6],[-83.0,29.1],[-84.3,30.0],[-86.5,30.4],[-88.5,30.4],[-89.6,30.2],[-89.2,29.1],[-91.0,29.2],[-93.8,29.7],[-95.0,29.3],[-97.2,27.6],[-97.4,25.9],[-99.5,27.5],[-101.4,29.8],[-103.1,29.0],[-104.5,29.6],[-106.5,31.8],[-108.2,31.3],[-111.1,31.3],[-114.8,32.5],[-117.1,32.5],[-118.5,34.0],[-120.6,34.6],[-121.9,36.6],[-122.5,37.8],[-123.8,39.8],[-124.4,42.0],[-124.0,46.3]];
    var poly = []; for (i = 0; i < US.length; i++) poly.push(Pj(US[i][0], US[i][1]));
    function inside(px, py) {
      var r = false;
      for (var a = 0, b = poly.length - 1; a < poly.length; b = a++) {
        var xi = poly[a][0], yi = poly[a][1], xj = poly[b][0], yj = poly[b][1];
        if (((yi > py) != (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi) + xi)) r = !r;
      }
      return r;
    }
    var PITCH = 22, SQ = 15, ox = 420, oy = 140;
    var cols = Math.ceil((x1 - ox + 30) / PITCH), rows = Math.ceil((1080 - oy) / PITCH);
    function cellC(cx, cy) { return [ox + cx * PITCH + SQ / 2, oy + cy * PITCH + SQ / 2]; }
    var onMap = [];
    var field = shapeLayer(c, "MAP — dot matrix (whole cells)"); onMap.push(field);
    for (var ry = 0; ry < rows; ry++) {
      var runS = -1;
      for (var rx = 0; rx <= cols; rx++) {
        var ctr = cellC(rx, ry), ins = rx < cols && inside(ctr[0], ctr[1]);
        if (ins && runS < 0) runS = rx;
        if (!ins && runS >= 0) {
          var g = grp(field, "row " + ry + " @" + runS);
          rectPath(g, ox + runS * PITCH, oy + ry * PITCH, SQ, SQ, 1.5);
          var rep = vecs(g).addProperty("ADBE Vector Filter - Repeater");
          rep.property("ADBE Vector Repeater Copies").setValue(rx - runS);
          rep.property("ADBE Vector Repeater Transform").property("ADBE Vector Repeater Position").setValue([PITCH, 0]);
          addFill(g, P.cell);
          runS = -1;
        }
      }
    }
    function cellOf(p) { return [Math.round((p[0] - ox - SQ / 2) / PITCH), Math.round((p[1] - oy - SQ / 2) / PITCH)]; }
    var SFc = cellOf(Pj(-122.42, 37.77)), VAc = cellOf(Pj(-78.6, 37.5));
    var A = cellC(VAc[0], VAc[1]), B = cellC(SFc[0], SFc[1]), K = [(A[0] + B[0]) / 2, A[1] - 300];
    // the route's cells, Virginia first (board 05's arc)
    var seen = {}, cells = [];
    for (var tt = 0; tt <= 1.0001; tt += 0.004) {
      var px = (1 - tt) * (1 - tt) * A[0] + 2 * (1 - tt) * tt * K[0] + tt * tt * B[0];
      var py = (1 - tt) * (1 - tt) * A[1] + 2 * (1 - tt) * tt * K[1] + tt * tt * B[1];
      var cc = cellOf([px, py]), key = cc[0] + "_" + cc[1];
      if (seen[key]) continue; seen[key] = 1; cells.push(cc);
    }
    var ghost = shapeLayer(c, "ROUTE — ghost (no plane)"), gg = grp(ghost, "cells"); onMap.push(ghost);
    for (i = 0; i < cells.length; i++) rectPath(gg, ox + cells[i][0] * PITCH, oy + cells[i][1] * PITCH, SQ, SQ, 1.5);
    addFill(gg, P.chalk, 9);
    var lit = shapeLayer(c, "ROUTE — lit (minute 1), going out"); onMap.push(lit);
    for (i = 0; i < cells.length; i++) { var gc = grp(lit, "cell " + i); rectPath(gc, ox + cells[i][0] * PITCH, oy + cells[i][1] * PITCH, SQ, SQ, 1.5); addFill(gc, P.signal, 45); }
    var fR0 = FC(448.52), fR1 = FC(449.30), N = cells.length;
    for (i = 0; i < N; i++) {                          // San Francisco's end first, back to Virginia
      var fo = fR0 + Math.round((N - 1 - i) * (fR1 - fR0) / Math.max(1, N - 1));
      var go = lit.property("ADBE Root Vectors Group").property("cell " + i).property("ADBE Vector Transform Group").property("ADBE Vector Group Opacity");
      holdKeys(go, [[0, 100], [fo, 50], [fo + 1, 0]]);
    }
    // chips (board 05): both lit; Virginia dims once the route has gone back to it
    var fD = fR1 - 1;
    function chip(cell, label, nm, dims) {
      var x = ox + cell[0] * PITCH + SQ / 2 - 32, y = oy + cell[1] * PITCH + SQ / 2 - 32;
      var sq = box(c, x, y, 64, 64, P.signal, "CHIP square — " + nm);
      var dt = dot(c, x + 32, y + 32, 18, P.maroon, "CHIP dot — " + nm);
      var tl = T(c, label, {font: F.med, size: 28, color: P.ink, x: x + 64 + 26, y: y + 42, tracking: -10, name: "CHIP text — " + nm});
      var tb = box(c, x + 64, y, inkW(tl) + 52, 64, P.tab, "CHIP tab — " + nm);
      tb.moveAfter(tl);
      onMap.push(sq, dt, tb, tl);
      if (dims) {
        linKeys(fillFx(sq, P.signal), [[fD, P.signal], [fD + 10, P.dimSq]]);
        linKeys(fillFx(dt, P.maroon), [[fD, P.maroon], [fD + 10, P.dimDot]]);
        linKeys(fillFx(tb, P.tab), [[fD, P.tab], [fD + 10, P.dimTab]]);
        linKeys(fillFx(tl, P.ink), [[fD, P.ink], [fD + 10, P.grey]]);
      }
    }
    chip(SFc, "San Francisco", "SF", false);
    chip(VAc, "Virginia", "VA", true);
    // "You need just one person": the map pushes in on San Francisco (the line below stays put)
    var cam = originNull(c, "MAP — push in on San Francisco");
    ANC(cam).setValue([B[0], B[1], 0]); POS(cam).setValue([B[0], B[1], 0]);
    for (i = 0; i < onMap.length; i++) { onMap[i].parent = cam; mb(onMap[i]); }
    var fP = FC(449.64);
    ak(SCL(cam), [[fP, [100, 100, 100]], [Math.min(dur, fP + 40), [106, 106, 100]]], "G5");
    // his line, where "2,500 mi." sat: it converges into place (the tracking closes) from "one person"
    var line = T(c, "One person you trust\rin the room.", {font: F.med, size: 100, color: P.chalk, x: 92, y: 0, tracking: -30, leading: 96, name: "LINE — one person you trust in the room"});
    var w100 = line.sourceRectAtTime(0, false).width, s = Math.min(100, Math.floor(100 * 840 / w100)), lead = Math.round(s * 0.96);
    setSize(line, s, lead);
    POS(line).setValue([92, 984 - lead]);
    var an = line.property("ADBE Text Properties").property("ADBE Text Animators").addProperty("ADBE Text Animator");
    an.name = "CONVERGE";
    an.property("ADBE Text Animator Properties").addProperty("ADBE Text Tracking Amount");
    an.property("ADBE Text Selectors").addProperty("ADBE Text Selector");
    var tra = line.property("ADBE Text Properties").property("ADBE Text Animators").property("CONVERGE").property("ADBE Text Animator Properties").property("ADBE Text Tracking Amount");
    var fL = FC(450.12) - 2;
    ak(tra, [[fL, 5], [fL + 16, 0]], "G3");             // a slight close-up of the spacing (50 spread it across the map)
    ak(OPA(line), [[fL, 0], [fL + 8, 100]], "G1");
    grainL(c, 3);
    lg("map: " + N + " route cells out " + fR0 + "–" + fR1 + ", Virginia dims " + fD + ", push " + fP + ", line " + fL + " (" + s + " px), end " + dur);
    return c;
  }

  // ===================================================================
  // THE PAYOFF (board 28). Transparent over the A-roll: the panel slides in from the left as the A-roll layer
  // in MAIN moves 300 px right (same frames, same curve). "you keep the client and the creative" cuts on line by
  // line; "I keep the train on the tracks" runs in along its line from the left and brakes into place.
  function buildPayoff(fold, tIn, tOut, E) {
    var c = scene("SCN — You keep the client, I keep the train", tOut - tIn, fold, P.charcoal);
    function FC(src) { return Math.round((E(src) - tIn) * FR); }
    var dur = Math.round(c.duration * FR), k;
    var pw = 860, mx = 84;
    var panel = c.layers.addSolid(P.charcoal, "PANEL — you keep / I keep", pw, 1080, 1, c.duration);
    ak(POS(panel), [[0, [-pw / 2, 540]], [12, [pw / 2, 540]]], "G5"); mb(panel);
    var A = ["YOU KEEP", "THE CLIENT", "AND THE", "CREATIVE."], tA = [461.86, 462.18, 462.74, 463.02];
    var B = ["I KEEP", "THE TRAIN", "ON THE", "TRACKS."], tB = [463.86, 464.16, 464.42, 464.58];
    // size exactly as board 28: the wider block fills the panel's inner width, capped by the frame's height
    var s = 100, inner = pw - 2 * mx;
    var ma = T(c, A.join("\r"), {font: F.bold, size: s, color: P.chalk, x: mx, y: 0, tracking: -20, leading: s, name: "tmp"});
    var mb2 = T(c, B.join("\r"), {font: F.bold, size: s, color: P.signal, x: mx, y: 0, tracking: -20, leading: s, name: "tmp"});
    s = Math.floor(s * inner / Math.max(ma.sourceRectAtTime(0, false).width, mb2.sourceRectAtTime(0, false).width));
    ma.remove(); mb2.remove();
    var lead = Math.round(s * 0.88), cap = Math.round(0.72 * s), gap = Math.round(s * 0.5), hgt = cap + 7 * lead + gap;
    if (hgt > 1080 - 2 * 96) { s = Math.floor(s * (1080 - 2 * 96) / hgt); lead = Math.round(s * 0.88); cap = Math.round(0.72 * s); gap = Math.round(s * 0.5); hgt = cap + 7 * lead + gap; }
    var y1 = Math.round((1080 - hgt) / 2 + cap), fa = [], fb = [];
    for (k = 0; k < 4; k++) {
      var la = T(c, A[k], {font: F.bold, size: s, color: P.chalk, x: mx, y: y1 + k * lead, tracking: -20, name: "YOU KEEP — " + A[k]});
      var f = FC(tA[k]) - 1; fa.push(f);
      holdKeys(OPA(la), [[0, 0], [f, 100]]);
    }
    for (k = 0; k < 4; k++) {
      var yb = y1 + (4 + k) * lead + gap;
      var lb = T(c, B[k], {font: F.bold, size: s, color: P.signal, x: mx, y: yb, tracking: -20, name: "I KEEP — " + B[k]});
      var g = FC(tB[k]) - 2; fb.push(g);
      holdKeys(OPA(lb), [[0, 0], [g, 100]]);
      ak(POS(lb), [[g, [mx - pw, yb]], [g + 8, [mx, yb]]], "G3");
      mb(lb);
    }
    grainL(c, 2);
    lg("payoff: caps " + s + " px, lead " + lead + ", you keep " + fa.join("/") + ", I keep " + fb.join("/") + ", end " + dur);
    return c;
  }
})();
