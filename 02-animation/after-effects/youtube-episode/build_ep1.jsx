// =====================================================================
// EP1 — "How to Run a Shoot in a City Where You Have No Team"
// First-minute build. Run from After Effects (File > Scripts > Run Script File)
// or via AfterFX.exe -s "$.evalFile(...)".
//
// Layout rules used by every scene
//   * 12-column grid (colX), 5% margins, one shared left edge per block
//   * hierarchy per block: eyebrow (mono caps) -> dominant element -> supporting detail
//   * one signal-orange accent per scene
//   * camera: stacked nulls  Track (XY) -> Orbit (rotation) -> Dolly (Z) -> Camera
// =====================================================================
$.evalFile(new File("<project>"));

app.beginSuppressDialogs();
var LOGFILE = new File(ROOT + "AE/scripts/build_log.txt");
try { build(); } catch (e) { log("FATAL line " + e.line + ": " + e.toString()); }
LOGFILE.open("w"); LOGFILE.writeln(LOG.join("\n")); LOGFILE.close();
app.endSuppressDialogs(false);

function build() {
  // Discard an untitled scratch project or a previous build of this file (it is regenerated from source).
  if (app.project && (app.project.file == null || app.project.file.name == "EP1_First-Minute.aep")) app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES);
  if (!app.project || app.project.numItems > 0) app.newProject();
  app.project.bitsPerChannel = 16;

  var F_MAIN = folder("01  MAIN");
  var F_SCN = folder("02  SCENES");
  var F_OVL = folder("03  OVERLAYS");
  var F_SUB = folder("04  SUB-COMPS");
  var F_FOOT = folder("05  FOOTAGE");
  var F_AROLL = folder("A-ROLL", F_FOOT);
  var F_BROLL = folder("B-ROLL (faceless, other shoots)", F_FOOT);
  var F_SOLID = folder("06  SOLIDS");

  var aroll = app.project.importFile(new ImportOptions(new File(ROOT + "20261016_FX30524.MP4")));
  aroll.parentFolder = F_AROLL;

  var brollIdx = readIndex();
  function importBroll(n) {
    var it = app.project.importFile(new ImportOptions(new File(ROOT + brollIdx[n])));
    it.parentFolder = F_BROLL;
    it.name = "BROLL " + n + "  " + it.name;
    return it;
  }

  // ---------- edit decision list (source seconds from the word-level transcript) ----------
  var CUTS = [
    {i: 21.85, o: 26.90, f: "wide",  n: "Your client needs a shoot… Last week I produced two shoots"},
    {i: 26.90, o: 28.20, f: "tight", n: "from 2,500 miles away."},
    {i: 39.45, o: 43.05, f: "wide",  n: "Here's what worked and what I'd sort out earlier next time."},
    {card: 1, s: 2.25},
    {i: 43.95, o: 47.40, f: "wide",  n: "We had two founder shoots in San Francisco, Monday and Tuesday."},
    {i: 47.70, o: 50.20, f: "wide",  n: "Two different companies, two different clients,"},
    {i: 53.25, o: 56.90, f: "wide",  n: "the entire time I was at my desk here in Virginia for both."},
    {i: 58.35, o: 61.90, f: "wide",  n: "If you run an agency, you know the spot. You sold the project to the client,"},
    {i: 61.95, o: 66.75, f: "tight", n: "but the founder's in a different city… but your team isn't."},
    {i: 67.45, o: 70.36, f: "wide",  n: "Most people think that the fix is to just fly somebody out."},
    {i: 70.36, o: 70.98, f: "tight", n: "It isn't."},
    {i: 71.10, o: 76.95, f: "wide",  n: "The fix is one local lead that you trust and one person who owns everything outside the room."},
    {i: 90.95, o: 98.45, f: "wide",  n: "On both days the lead was Marcos, he's our DP… every call on set went through him."},
    {i: 98.55, o: 103.25, f: "wide", n: "I own the rest, the money, the crew, the insurance, the paperwork, and the call sheet."},
    {i: 106.55, o: 109.45, f: "tight", n: "the crew heard one voice on set, but it wasn't me."},
    {card: 2, s: 2.25},
    {i: 111.80, o: 113.25, f: "wide",  n: "So here's the first decision that mattered."},
    {i: 113.40, o: 117.45, f: "tight", n: "Same city, same lead, two days in a row, two different crew sizes."}
  ];
  var acc = 0;
  for (var c = 0; c < CUTS.length; c++) {
    var len = CUTS[c].card ? CUTS[c].s : (CUTS[c].o - CUTS[c].i);
    CUTS[c].start = snap(acc);
    acc = snap(acc + len);
    CUTS[c].end = acc;
  }
  var TOTAL = acc;
  function T(src) {
    for (var k = 0; k < CUTS.length; k++) {
      var q = CUTS[k];
      if (!q.card && src >= q.i - 0.001 && src <= q.o + 0.001) return snap(q.start + (src - q.i));
    }
    log("T(): source " + src + " not in any cut");
    return 0;
  }
  function cardStart(n) { for (var k = 0; k < CUTS.length; k++) if (CUTS[k].card == n) return CUTS[k].start; }

  // ---------- main comp ----------
  var main = mkComp("EP1 — MAIN (first minute)", TOTAL, COL.ink, F_MAIN);
  main.motionBlur = true;

  // graphic windows on the main timeline (for match-cut pushes on the A-roll)
  var GFX = [
    [cardStart(1), cardStart(1) + 2.25], [T(43.95), T(56.90)], [T(71.10), T(76.95)],
    [T(92.70), T(98.45)], [T(98.55), T(103.25)], [cardStart(2), cardStart(2) + 2.25]
  ];
  var F1 = 1 / FPS;
  for (var a = CUTS.length - 1; a >= 0; a--) {
    var q = CUTS[a];
    if (q.card) continue;
    var L = main.layers.add(aroll);
    L.name = "A  " + q.i.toFixed(2) + "  " + q.n.substr(0, 48);
    layerTime(L, q.start, q.end, q.i);
    var face = [W * 0.48, H * 0.30];              // footage pixels (UHD source)
    tr(L).property("ADBE Anchor Point").setValue(face);
    pos(L).setValue([face[0] * K, face[1] * K]);
    var z = (q.f == "tight" ? 1.24 : 1.0) * K * 100;
    var ks = [], cur = z;
    // entry: a graphic just cut out on a forward push -> keep moving forward
    var entered = false;
    for (var g = 0; g < GFX.length; g++) if (Math.abs(GFX[g][1] - q.start) < F1 * 1.5) entered = true;
    if (entered) {
      ks.push({t: q.start, v: [cur, cur, 100], kind: "enter"});
      cur = z * 1.035;
      ks.push({t: q.start + 18 * F1, v: [cur, cur, 100], kind: "arrive"});
    } else {
      ks.push({t: q.start, v: [cur, cur, 100], kind: "hold"});
    }
    // exits: a graphic starts inside / at the end of this cut -> push into it
    var exitT = null;
    for (var g2i = 0; g2i < GFX.length; g2i++) {
      var gs = GFX[g2i][0];
      if (gs > q.start + 20 * F1 && gs <= q.end + F1 * 0.5) exitT = gs;
    }
    var endT = exitT === null ? q.end : exitT;
    // slow push through the shot (extended ease keeps it moving)
    var pushTo = cur * 1.015;
    ks.push({t: endT - 8 * F1, v: [pushTo, pushTo, 100], kind: exitT === null ? "arrive" : "exitStart"});
    if (exitT !== null) { var pz = pushTo * 1.06; ks.push({t: exitT, v: [pz, pz, 100], kind: "exitEnd"}); }
    easedKeys(scl(L), ks);
  }

  // ---------- grade (footage only; graphics sit above) ----------
  var g1 = mainSolid(main, [1, 1, 1], "GRADE 01 — S-Log3 → Rec.709 (technical)");
  g1.adjustmentLayer = true;
  var lv = g1.property("ADBE Effect Parade").addProperty("ADBE Easy Levels2");
  lv.name = "Log expand (levels) — measured: blacks ~14, whites ~200";
  lv.property("ADBE Easy Levels2-0003").setValue(0.25);
  lv.property("ADBE Easy Levels2-0004").setValue(0.79);
  lv.property("ADBE Easy Levels2-0005").setValue(0.92);
  lumetri(g1, {
    "ADBE Lumetri-0012": 20, "ADBE Lumetri-0013": -14, "ADBE Lumetri-0014": 4,
    "ADBE Lumetri-0015": 4, "ADBE Lumetri-0016": -14, "ADBE Lumetri-0020": 122
  }, "Tone (or swap Input LUT to the Sony S-Log3 LUT and zero Levels)");
  var g2 = mainSolid(main, [1, 1, 1], "GRADE 02 — Look: warm, dense, cinematic");
  g2.adjustmentLayer = true;
  lumetri(g2, {
    "ADBE Lumetri-0007": 9, "ADBE Lumetri-0008": -5, "ADBE Lumetri-0028": 2, "ADBE Lumetri-0030": 10,
    "ADBE Lumetri-0031": 94, "ADBE Lumetri-0033": 12, "ADBE Lumetri-0051": -1.6, "ADBE Lumetri-0052": 42, "ADBE Lumetri-0054": 72
  }, "Look");
  g1.moveToBeginning(); g2.moveToBeginning();

  // ---------- scenes ----------
  placeScene(main, chapterCard(1, ["You don’t need", "a plane ticket."], "One person in the room", F_SCN), cardStart(1), 2.25);
  placeScene(main, chapterCard(2, ["Same lead.", "Two crews."], "Two days, two crew sizes", F_SCN), cardStart(2), 2.25);

  var rel;
  function R(from) { var b = T(from); return function (s) { return snap(T(s) - b); }; }

  rel = R(21.95);
  placeScene(main, superBlock("OVL — Lower third  filmed the week of", "Filmed the week of Oct 12", null, 0.35, T(26.85) - T(21.95), F_OVL), T(21.95), T(26.85) - T(21.95));

  rel = R(39.45);
  placeScene(main, superBlock("OVL — Name super", "The Host", "PRODUCER", 0.15, T(43.05) - T(39.45), F_OVL), T(39.45), T(43.05) - T(39.45));

  rel = R(43.95);
  placeScene(main, mapScene(rel, T(56.90) - T(43.95), F_SCN), T(43.95), T(56.90) - T(43.95));

  rel = R(71.10);
  placeScene(main, roomDiagram("intro", rel, T(76.95) - T(71.10), F_SCN), T(71.10), T(76.95) - T(71.10));

  rel = R(92.70);
  placeScene(main, callSheet(rel, T(98.45) - T(92.70), F_SCN, F_SUB), T(92.70), T(98.45) - T(92.70));

  rel = R(98.55);
  placeScene(main, roomDiagram("owned", rel, T(103.25) - T(98.55), F_SCN), T(98.55), T(103.25) - T(98.55));

  // ---------- finish ----------
  var grain = mainSolid(main, [0.5, 0.5, 0.5], "FINISH — Film grain");
  grain.adjustmentLayer = true;
  var nz = grain.property("ADBE Effect Parade").addProperty("ADBE Noise");
  nz.property("ADBE Noise-0001").setValue(2.6);
  try { nz.property("ADBE Noise-0002").setValue(0); } catch (e) {}
  grain.moveToBeginning();

  for (var m = 0; m < CUTS.length; m++) {
    main.markerProperty.setValueAtTime(CUTS[m].start, new MarkerValue(CUTS[m].card ? ("CHAPTER CARD 0" + CUTS[m].card) : CUTS[m].n));
  }
  for (var it = 1; it <= app.project.numItems; it++) {
    var item = app.project.item(it);
    if (item instanceof FootageItem && item.mainSource instanceof SolidSource) item.parentFolder = F_SOLID;
  }
  for (var j = app.project.numItems; j >= 1; j--) {
    var fi = app.project.item(j);
    if (fi instanceof FolderItem && fi.name == "Solids" && fi.numItems == 0) fi.remove();
  }
  main.openInViewer();
  app.project.save(new File(ROOT + "AE/EP1_First-Minute.aep"));
  log("OK total " + TOTAL.toFixed(2) + "s, items " + app.project.numItems);
}

// ---------------------------------------------------------------------
function readIndex() {
  var f = new File(ROOT + "edit/work/broll/index.txt");
  var map = {};
  f.open("r");
  while (!f.eof) { var p = f.readln().split("|"); if (p.length == 3) map[p[0]] = p[2]; }
  f.close();
  return map;
}

function placeScene(main, comp, t0, dur) {
  if (!comp) return null;
  var l = main.layers.add(comp);
  l.startTime = snap(t0);
  l.outPoint = snap(t0 + dur);
  l.moveToBeginning();
  return l;
}

// =====================================================================
// OVERLAYS ON THE TALKING HEAD
// =====================================================================

// Lower-third block: signal rule -> name/line (Helvetica Medium) -> optional role (mono). Bottom-left, one left edge.
function superBlock(name, line, role, t0, dur, parent) {
  var c = mkComp(name, dur, COL.ink, parent);
  var x = colX(0), base = H - M - (role ? 64 : 0);
  var rule = hairline(c, [x, base - 104], [x + 120, base - 104], COL.signal, 4, 100, t0, t0 + 0.45, "RULE signal");
  var l = txt(c, line, {font: FONT.medium, size: 72, color: COL.paper, x: x, y: base, tracking: -10, name: "LINE " + line});
  riseReveal(c, l, t0 + 0.1, 0.7);
  var all = [rule, l];
  if (role) {
    var r = txt(c, role, {font: FONT.mono, size: 30, color: COL.paper, x: x, y: base + 64, tracking: 80, opacity: 70, name: "ROLE " + role});
    typeOn(r, role, t0 + 0.4, 40);
    all.push(r);
  }
  for (var i = 0; i < all.length; i++) fadeOut(all[i], dur - 0.4, 0.3);
  layoutNull(c);
  return c;
}

// ----- Chapter card. One block on the 4th column: eyebrow -> two-line title -> rule.
function chapterCard(n, lines, chapterName, parent) {
  var dur = 2.25;
  var c = mkComp("SCN — Chapter 0" + n + "  " + lines.join(" "), dur, COL.ink, parent);
  solid(c, COL.ink, "BG ink");

  var blob = shapeLayer(c, "ATMOS — blurred light form");
  var bg = grp(blob, "form");
  pathShape(bg, [[2300, 420], [3500, 760], [3150, 1500], [2350, 1180]], true,
    [[-380, 120], [-160, -260], [320, 160], [180, 300]], [[380, -120], [160, 260], [-320, -160], [-180, -300]]);
  addFill(bg, hex("#D9D6CF"));
  var gb = blob.property("ADBE Effect Parade").addProperty("ADBE Gaussian Blur 2");
  gb.property("ADBE Gaussian Blur 2-0001").setValue(280);
  try { gb.property("ADBE Gaussian Blur 2-0003").setValue(0); } catch (e) {}
  blob.property("ADBE Effect Parade").addProperty("ADBE Noise").property("ADBE Noise-0001").setValue(22);
  opa(blob).setValue(30);

  var x = colX(4);
  var size = 300, lead = 290;
  var base2 = H * 0.66;                       // baseline of the last title line
  var base1 = base2 - lead * (lines.length - 1);
  var capTop = base1 - size * 0.72;
  var eb = txt(c, "CHAPTER 0" + n, {font: FONT.mono, size: 34, color: COL.paper, x: x, y: capTop - 90, tracking: 80, opacity: 70, name: "EYEBROW chapter"});
  typeOn(eb, "CHAPTER 0" + n, 0.12, 40);
  var ed = dot(c, x - 44, capTop - 102, 16, COL.signal, "EYEBROW dot");
  keys(scl(ed), [[0.1, [0, 0, 100]], [0.4, [100, 100, 100]]]);
  for (var i = 0; i < lines.length; i++) {
    var l = txt(c, lines[i], {font: FONT.light, size: size, color: COL.paper, x: x - 12, y: base1 + i * lead, tracking: -45, name: "TITLE line " + (i + 1)});
    riseReveal(c, l, 0.2 + i * 0.12, 0.85);
  }
  hairline(c, [x, base2 + 110], [W - M, base2 + 110], COL.paper, 2, 22, 0.35, 1.1, "RULE under title");

  make3D(c);
  pos(blob).expression = 'value + [0, 0, 1800]';
  layoutNull(c);
  var rig = camRig(c, "chapter " + n);
  var Z = rig.zoom;
  camShots(rig, [{t: 0, at: [W * 0.55, H * 0.53], z: Z * 0.04}]);
  return c;
}

// ----- Map. Two zones on the grid: map in columns 0–8, data column 9–12
//       (eyebrow -> 2,500 mi -> rule -> spec rows). Camera tours SF, follows the arc, lands wide.
function mapScene(rel, dur, parent) {
  var c = mkComp("SCN — Map  Virginia → San Francisco", dur, COL.ink, parent);
  solid(c, COL.ink, "BG ink");

  var mapL = colX(0), mapR = colX(8) + 120;
  var kx = (mapR - mapL) / 58, ky = kx * 1.22;
  var mapTop = (H - 24.5 * ky) / 2;
  function P(lon, lat) { return [mapL + (lon + 125) * kx, mapTop + (49.5 - lat) * ky]; }
  var US = [[-124.7,48.4],[-123.0,49.0],[-95.2,49.0],[-89.6,48.0],[-84.8,46.5],[-82.4,45.3],[-82.5,42.0],[-79.0,43.3],[-76.5,44.2],[-74.7,45.0],[-71.5,45.0],[-70.0,46.7],[-69.2,47.4],[-67.8,47.1],[-67.0,44.8],[-70.2,43.6],[-70.6,42.6],[-70.0,41.8],[-71.8,41.3],[-74.0,40.5],[-74.0,39.0],[-75.5,38.4],[-76.0,37.0],[-75.5,35.3],[-77.9,34.0],[-79.3,33.0],[-80.9,32.0],[-81.4,30.4],[-80.0,26.8],[-80.4,25.2],[-81.8,25.9],[-82.7,27.6],[-83.0,29.1],[-84.3,30.0],[-86.5,30.4],[-88.5,30.4],[-89.6,30.2],[-89.2,29.1],[-91.0,29.2],[-93.8,29.7],[-95.0,29.3],[-97.2,27.6],[-97.4,25.9],[-99.5,27.5],[-101.4,29.8],[-103.1,29.0],[-104.5,29.6],[-106.5,31.8],[-108.2,31.3],[-111.1,31.3],[-114.8,32.5],[-117.1,32.5],[-118.5,34.0],[-120.6,34.6],[-121.9,36.6],[-122.5,37.8],[-123.8,39.8],[-124.4,42.0],[-124.0,46.3]];
  var poly = [];
  for (var i = 0; i < US.length; i++) poly.push(P(US[i][0], US[i][1]));

  var STEP = 30, SQ = 13, ox = mapL - 20, oy = mapTop - 40;
  var field = shapeLayer(c, "MAP — dot field (repeaters, masked by US outline)");
  var fg = grp(field, "dots");
  rectPath(fg, ox - SQ / 2, oy - SQ / 2, SQ, SQ, 1);
  addFill(fg, COL.dotOff);
  var r1 = vecs(fg).addProperty("ADBE Vector Filter - Repeater");
  r1.property("ADBE Vector Repeater Copies").setValue(Math.ceil((mapR - mapL + 80) / STEP));
  r1.property("ADBE Vector Repeater Transform").property("ADBE Vector Repeater Position").setValue([STEP, 0]);
  var rows = field.property("ADBE Root Vectors Group").addProperty("ADBE Vector Filter - Repeater");
  rows.property("ADBE Vector Repeater Copies").setValue(Math.ceil((24.5 * ky + 80) / STEP));
  rows.property("ADBE Vector Repeater Transform").property("ADBE Vector Repeater Position").setValue([0, STEP]);
  var mk = field.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
  var ms = new Shape(); ms.vertices = poly; ms.closed = true;
  mk.property("ADBE Mask Shape").setValue(ms);
  keys(opa(field), [[0, 55], [0.3, 100]]);

  function snapDot(p) { return [ox + Math.round((p[0] - ox) / STEP) * STEP, oy + Math.round((p[1] - oy) / STEP) * STEP]; }
  var SF = snapDot(P(-122.42, 37.77));
  var VA = snapDot(P(-78.6, 37.5));
  var tSF = rel(45.54), tArc = rel(54.12);

  var ctrl = [(SF[0] + VA[0]) / 2, SF[1] - 520];
  var arc = shapeLayer(c, "ARC — Virginia to San Francisco");
  var ag = grp(arc, "arc");
  pathShape(ag, [VA, SF], false, [[0, 0], [(ctrl[0] - SF[0]) * 2 / 3, (ctrl[1] - SF[1]) * 2 / 3]], [[(ctrl[0] - VA[0]) * 2 / 3, (ctrl[1] - VA[1]) * 2 / 3], [0, 0]]);
  addStroke(ag, COL.signal, 4, 100);
  keys(addTrim(ag).property("ADBE Vector Trim End"), [[tArc, 0], [tArc + 1.6, 100]], "inout");

  // marker: lit square + compact chip (signal square w/ ink dot + paper tab), centred on the square's row
  function marker(p, label, t) {
    var sq = box(c, p[0] - 12, p[1] - 12, 24, 24, COL.signal, "LIT — " + label);
    keys(opa(sq), [[t, 0], [t + 0.1, 100]]);
    var halo = shapeLayer(c, "HALO — " + label);
    var hg = grp(halo, "ring"); rectPath(hg, -36, -36, 72, 72, 2); addStroke(hg, COL.signal, 2, 100);
    pos(halo).setValue(p);
    keys(scl(halo), [[t, [40, 40, 100]], [t + 0.9, [260, 260, 100]]]);
    keys(opa(halo), [[t, 100], [t + 0.9, 0]]);
    var h = 76, x = p[0] + 44, y = p[1] - h / 2;
    var cs = box(c, x, y, h, h, COL.signal, "CHIP square — " + label);
    var cd = dot(c, x + h / 2, y + h / 2, 20, COL.ink, "CHIP dot — " + label);
    var tw = 70 + label.length * 27;
    var tab = box(c, x + h, y, tw, h, COL.paper, "CHIP tab — " + label);
    var tx = txt(c, label, {font: FONT.regular, size: 44, color: COL.ink, x: x + h + 30, y: y + h / 2 + 16, tracking: -10, name: "CHIP text — " + label});
    tr(tab).property("ADBE Anchor Point").setValue([x + h, y + h / 2]); pos(tab).setValue([x + h, y + h / 2]);
    keys(scl(tab), [[t + 0.12, [0, 100, 100]], [t + 0.5, [100, 100, 100]]]);
    var parts = [cs, cd, tab, tx];
    for (var k = 0; k < parts.length; k++) keys(opa(parts[k]), [[t + 0.1 + k * 0.03, 0], [t + 0.35 + k * 0.03, 100]]);
  }
  marker(SF, "San Francisco", tSF);
  marker(VA, "Virginia", tArc - 0.1);

  // data column (cols 9–12): eyebrow -> number -> rule -> spec rows, one left edge
  var xr = colX(9) - 60;
  var top = mapTop + 40;
  var numY = H / 2 + 110;
  var num = txt(c, "0", {font: FONT.light, size: 300, color: COL.paper, x: xr - 14, y: numY, tracking: -50, name: "COUNTER miles"});
  num.property("ADBE Text Properties").property("ADBE Text Document").expression =
    'var t0=' + tArc.toFixed(3) + ', t1=' + (tArc + 1.5).toFixed(3) + ';\n' +
    'var v=Math.round(ease(time,t0,t1,0,2500));\nvar s=String(v); s.length>3 ? s.substr(0,s.length-3)+","+s.substr(s.length-3) : s;';
  var unit = txt(c, "mi", {font: FONT.light, size: 120, color: COL.paper, x: xr + 770, y: numY, tracking: -20, opacity: 60, name: "COUNTER unit"});
  keys(opa(num), [[tArc - 0.2, 0], [tArc + 0.2, 100]]);
  keys(opa(unit), [[tArc - 0.2, 0], [tArc + 0.2, 60]]);
  make3D(c);
  layoutNull(c);
  var rig = camRig(c, "map tour");
  var Z = rig.zoom;
  camShots(rig, [
    {t: 0, at: [W / 2, H / 2], z: 0},
    {t: tSF - 0.3, at: [SF[0] + 520, SF[1]], z: Z * 0.34},      // to San Francisco as it's named
    {t: tArc - 0.7, at: [VA[0] + 160, VA[1]], z: Z * 0.3},      // across to Virginia before the arc leaves
    {t: tArc + 0.8, at: [W / 2, H / 2], z: Z * 0.02}            // pull back: arc + distance in one frame
  ]);
  return c;
}

// ----- Diagram (two modes, same drawing so the second reads as a continuation)
//   intro : the room draws, the lead appears inside, the producer travels the orbit outside.
//   owned : drawing already in place; five nodes appear on the producer's orbit as each is named,
//           each tied back to the producer. One-word labels only — the drawing carries the idea.
function roomDiagram(mode, rel, dur, parent) {
  var intro = mode == "intro";
  var c = mkComp("SCN — Diagram  the room" + (intro ? "" : " (what the producer owns)"), dur, COL.paper, parent);
  solid(c, COL.paper, "BG paper");
  var grid = shapeLayer(c, "GRID 96px");
  var gg = grp(grid, "v");
  pathShape(gg, [[-960, -600], [-960, H + 600]], false);
  addStroke(gg, COL.ink, 1.5, 7);
  var rv = vecs(gg).addProperty("ADBE Vector Filter - Repeater");
  rv.property("ADBE Vector Repeater Copies").setValue(61);
  rv.property("ADBE Vector Repeater Transform").property("ADBE Vector Repeater Position").setValue([96, 0]);
  var gh = grp(grid, "h");
  pathShape(gh, [[-960, -576], [W + 960, -576]], false);
  addStroke(gh, COL.ink, 1.5, 7);
  var rh = vecs(gh).addProperty("ADBE Vector Filter - Repeater");
  rh.property("ADBE Vector Repeater Copies").setValue(36);
  rh.property("ADBE Vector Repeater Transform").property("ADBE Vector Repeater Position").setValue([0, 96]);
  if (intro) keys(opa(grid), [[0, 0], [0.5, 100]]);

  var cx = colX(3) + 120, cy = H / 2, side = 760, R = 740, A_PROD = -0.55;
  var t = intro ? {orbit: rel(74.32), room: rel(71.34), label: rel(71.6), cross: rel(72.0), lead: rel(72.78), prod: rel(74.58)}
                : {orbit: -1, room: -1, label: -1, cross: -1, lead: -1, prod: -1};

  var orbit = shapeLayer(c, "ORBIT — outside the room");
  var og = grp(orbit, "orbit");
  ellPath(og, cx, cy, R * 2);
  addStroke(og, COL.ink, 2, 40, [10, 14]);
  if (intro) keys(addTrim(og).property("ADBE Vector Trim End"), [[t.orbit, 0], [t.orbit + 1.2, 100]], "inout");

  var room = shapeLayer(c, "ROOM");
  var rg = grp(room, "room");
  rectPath(rg, cx - side / 2, cy - side / 2, side, side, 120);
  addStroke(rg, COL.ink, 4, 100);
  if (intro) keys(addTrim(rg).property("ADBE Vector Trim End"), [[t.room, 0], [t.room + 1.0, 100]], "inout");
  var rl = txt(c, "THE ROOM", {font: FONT.mono, size: 34, color: COL.ink, x: cx - side / 2, y: cy - side / 2 - 40, tracking: 80, opacity: 70, name: "LABEL the room"});
  if (intro) typeOn(rl, "THE ROOM", t.label, 40);

  var cross = shapeLayer(c, "ROOM — crosshair");
  var xg = grp(cross, "+");
  pathShape(xg, [[cx - 70, cy], [cx + 70, cy]], false);
  pathShape(xg, [[cx, cy - 70], [cx, cy + 70]], false);
  addStroke(xg, COL.ink, 2, 45);
  if (intro) keys(opa(cross), [[t.cross, 0], [t.cross + 0.4, 100]]);
  var lead = dot(c, cx, cy, 44, COL.ink, "LEAD — ink dot");
  if (intro) keys(scl(lead), [[t.lead, [0, 0, 100]], [t.lead + 0.4, [100, 100, 100]]]);

  var prod = dot(c, cx, cy, 44, COL.signal, "PRODUCER — signal dot");
  var px = cx + Math.cos(A_PROD) * R, py = cy + Math.sin(A_PROD) * R;
  if (intro) {
    pos(prod).expression =
      'var t0=' + t.prod.toFixed(3) + ', t1=' + (t.prod + 1.3).toFixed(3) + ';\n' +
      'var a=ease(time,t0,t1,-2.6,' + A_PROD + ');\n[' + cx + '+Math.cos(a)*' + R + ',' + cy + '+Math.sin(a)*' + R + ', 0];';
    keys(scl(prod), [[t.prod - 0.05, [0, 0, 100]], [t.prod + 0.3, [100, 100, 100]]]);
  } else {
    pos(prod).setValue([px, py]);
  }

  // legend: two entries, name + role, one left edge
  var xr = colX(8) + 100;
  function entry(y, color, name, role, when) {
    var d = dot(c, xr + 18, y - 26, 36, color, "LEGEND dot — " + name);
    var n = txt(c, name, {font: FONT.medium, size: 84, color: COL.ink, x: xr + 80, y: y, tracking: -20, name: "LEGEND name — " + name});
    var r = txt(c, role, {font: FONT.mono, size: 32, color: COL.ink, x: xr + 80, y: y + 76, tracking: 80, opacity: 60, name: "LEGEND role — " + name});
    if (when !== null) {
      keys(scl(d), [[when, [0, 0, 100]], [when + 0.35, [100, 100, 100]]]);
      riseReveal(c, n, when + 0.05, 0.6);
      typeOn(r, role, when + 0.3, 40);
    }
  }
  if (intro) {
    entry(cy - 120, COL.ink, "On-set lead", "IN THE ROOM", t.lead);
    hairline(c, [xr, cy + 20], [W - M, cy + 20], COL.ink, 2, 20, t.prod - 0.2, t.prod + 0.3, "RULE legend");
    entry(cy + 200, COL.signal, "Producer", "OUTSIDE THE ROOM", t.prod + 0.2);
  } else {
    entry(cy - 120, COL.ink, "Marcos Rocha", "ON-SET LEAD · DP", null);
    hairline(c, [xr, cy + 20], [W - M, cy + 20], COL.ink, 2, 20, undefined, undefined, "RULE legend");
    entry(cy + 200, COL.signal, "The Host", "PRODUCER · REMOTE", null);

    // five nodes on the orbit, tied to the producer, appearing on each named item
    // nodes sit on the producer's side of the orbit so every tie stays outside the room
    var nodes = [
      {s: "MONEY", t: rel(99.82), a: -1.2},
      {s: "CREW", t: rel(100.36), a: -1.75},
      {s: "INSURANCE", t: rel(100.82), a: 0.1},
      {s: "PAPERWORK", t: rel(101.50), a: 0.65},
      {s: "CALL SHEET", t: rel(102.58), a: 1.15}
    ];
    for (var i = 0; i < nodes.length; i++) {
      var nd = nodes[i];
      var nx = cx + Math.cos(nd.a) * R, ny = cy + Math.sin(nd.a) * R;
      var tie = hairline(c, [px, py], [nx, ny], COL.signal, 2, 70, nd.t - 0.05, nd.t + 0.35, "TIE — " + nd.s);
      var nn = shapeLayer(c, "NODE — " + nd.s);
      var ng = grp(nn, "node");
      ellPath(ng, 0, 0, 30);
      addFill(ng, COL.paper);
      addStroke(ng, COL.ink, 4, 100);
      pos(nn).setValue([nx, ny]);
      keys(scl(nn), [[nd.t + 0.25, [0, 0, 100]], [nd.t + 0.55, [100, 100, 100]]]);
      var out = 64, lx = cx + Math.cos(nd.a) * (R + out), ly = cy + Math.sin(nd.a) * (R + out) + 12;
      var lab = txt(c, nd.s, {font: FONT.mono, size: 34, color: COL.ink, x: lx, y: ly, tracking: 80, just: Math.cos(nd.a) >= 0 ? "L" : "R", name: "NODE label — " + nd.s});
      typeOn(lab, nd.s, nd.t + 0.3, 40);
    }
  }

  make3D(c);
  layoutNull(c);
  var rig = camRig(c, intro ? "diagram" : "diagram — owned");
  var Z = rig.zoom;
  if (intro) {
    // tight on the room while it draws, then pull out as each legend entry lands
    camShots(rig, [
      {t: 0, at: [cx, cy], z: Z * 0.45},                          // tight on the room while it draws
      {t: t.lead - 0.3, at: [W / 2 - 150, cy], z: Z * 0.12},       // ease out as the lead lands
      {t: t.prod + 0.1, at: [W / 2, cy], z: 0}                     // full layout as the producer orbits
    ]);
  } else {
    // continues from the intro's last frame; small push toward the orbit while the nodes land, whole layout stays in frame
    camShots(rig, [
      {t: 0, at: [W / 2, cy], z: Z * 0.02},
      {t: rel(99.82) - 0.3, at: [W / 2 - 120, cy], z: Z * 0.1}    // lean into the orbit as the nodes land
    ]);
  }
  return c;
}

// ----- Call sheet: paper document in 3D (RECREATION stamp on the sheet), camera pushes to the lead's row,
//       depth of field focuses on the Track null.
function callSheet(rel, dur, parent, sub) {
  var DW = 2000, DH = 2600;
  var doc = app.project.items.addComp("SUB — Call sheet document (RECREATION)", DW, DH, 1, dur, FPS);
  doc.parentFolder = sub;
  doc.bgColor = COL.paper;
  doc.layers.addSolid(hex("#F3F1EC"), "PAPER", DW, DH, 1, dur);
  var X = 150, Y = 220;
  txt(doc, "Call Sheet", {font: FONT.medium, size: 150, color: COL.ink, x: X, y: Y + 120, tracking: -30, name: "TITLE"});
  box(doc, DW - X - 330, Y + 40, 330, 64, COL.signal, "RECREATION stamp");
  txt(doc, "RECREATION", {font: FONT.mono, size: 30, color: COL.ink, x: DW - X - 165, y: Y + 83, tracking: 80, just: "C", name: "RECREATION stamp text"});
  box(doc, X, Y + 190, DW - 2 * X, 4, COL.ink, "RULE head");
  // Every value below is in the script / source notes (Monday's shoot). No client names or addresses.
  var rows = [
    ["SHOOT", "CEO interview"],
    ["DATE", "Monday, October 12"],
    ["CITY", "San Francisco"],
    ["ON-SET LEAD", "Marcos Rocha — DP"],
    ["PRODUCER", "The Host — remote"],
    ["ON SET", "3 people"],
    ["CAMERAS", "2 + teleprompter"],
    ["PARKING", "Street only"]
  ];
  var ry = Y + 330, step = 150, LBX = X + 520, leadRowY = 0;
  for (var i = 0; i < rows.length; i++) {
    var y = ry + i * step;
    txt(doc, rows[i][0], {font: FONT.mono, size: 32, color: rows[i][0] == "ON-SET LEAD" ? COL.ink : COL.graphite, x: LBX - 40, y: y, tracking: 40, just: "R", name: "LABEL " + rows[i][0]});
    txt(doc, rows[i][1], {font: FONT.regular, size: 58, color: COL.ink, x: LBX, y: y + 4, tracking: -10, name: "VALUE " + rows[i][0]});
    box(doc, X, y + 52, DW - 2 * X, 2, hex("#CFCDC7"), "RULE row " + (i + 1));
    if (rows[i][0] == "ON-SET LEAD") leadRowY = y;
  }
  var hlt = box(doc, X - 30, leadRowY - 62, DW - 2 * X + 60, 104, COL.signal, "HIGHLIGHT lead row");
  tr(hlt).property("ADBE Anchor Point").setValue([X - 30, leadRowY - 10]);
  pos(hlt).setValue([X - 30, leadRowY - 10]);
  keys(scl(hlt), [[rel(93.28), [0, 100, 100]], [rel(93.28) + 0.5, [100, 100, 100]]]);
  opa(hlt).setValue(88);
  for (var k = 1; k <= doc.numLayers; k++) if (doc.layer(k).name == "LABEL ON-SET LEAD") { hlt.moveAfter(doc.layer(k)); break; }
  for (var n = 0; n < 4; n++) box(doc, X, ry + rows.length * step + 120 + n * 46, [1500, 1380, 1460, 900][n], 14, hex("#DEDCD6"), "NOTES line " + (n + 1));

  var c = mkComp("SCN — Call sheet (3D, rack focus)", dur, COL.ink, parent);
  solid(c, COL.ink, "BG ink");
  var glow = shapeLayer(c, "BG LIGHT — soft pool");
  var gg = grp(glow, "pool"); ellPath(gg, W * 0.55, H * 0.45, 2600); addFill(gg, hex("#3A3934"));
  glow.property("ADBE Effect Parade").addProperty("ADBE Gaussian Blur 2").property("ADBE Gaussian Blur 2-0001").setValue(500);
  var D = c.layers.add(doc);
  D.threeDLayer = true; D.motionBlur = true;
  D.name = "DOCUMENT (3D)";
  pos(D).setValue([W / 2, H / 2 + 200, 0]);
  tr(D).property("ADBE Rotate Z").setValue(-3);
  var sh = D.property("ADBE Effect Parade").addProperty("ADBE Drop Shadow");
  sh.property("ADBE Drop Shadow-0002").setValue(55);
  sh.property("ADBE Drop Shadow-0004").setValue(60);
  sh.property("ADBE Drop Shadow-0005").setValue(120);

  layoutNull(c);
  var rig = camRig(c, "call sheet");
  autoFocus(rig, 220, 130);
  var Z = rig.zoom;
  var docTop = H / 2 + 200 - DH / 2;
  var leadWorldY = docTop + leadRowY;
  var th = rel(93.28);
  camShots(rig, [
    {t: 0, at: [W / 2, docTop + 700], z: -Z * 0.04},
    {t: th - 0.4, at: [W / 2 - 120, leadWorldY], z: Z * 0.3}     // to the lead's row as "Marcos" lands
  ]);
  return c;
}
