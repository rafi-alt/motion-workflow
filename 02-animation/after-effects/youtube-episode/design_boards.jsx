// =====================================================================
// EP1 — DESIGN BOARDS v2 (static, no animation). 1920 x 1080 @ 23.976.
// Built inside the open project, in folder "00  DESIGN BOARDS (v2)",
// as one undo step. Nothing is saved or closed by this script.
// Every board borrows the structure of one client reference and uses
// only facts from the script / source notes.
// =====================================================================
$.evalFile(new File("<project>"));

// design directly in Full HD
W = 1920; H = 1080; M = 96; CW = 1920; CH = 1080;
var OUT = ROOT + "AE/boards/";
var BOARD_FOLDER = "00  DESIGN BOARDS (v2)";

var P = {
  paper: hex("#E7E5E0"),   // Dieter Rams calendar ground
  card: hex("#EFEDE9"),    // Anna K. card
  ink: hex("#141413"),
  grey: hex("#8B8A85"),
  ring: hex("#C9C6BF"),
  signal: hex("#F26A1F"),  // the one accent
  maroon: hex("#6E1A24"),  // dot inside the chip (Dayrate map)
  tab: hex("#EEEEEC"),
  charcoal: hex("#1E1D1D"),    // Dayrate charcoal
  cell: hex("#2C2B2A"),
  chalk: hex("#EDEBE6")
};
var F = {
  reg: "HelveticaNowDisplay-Regular",
  med: "HelveticaNowDisplay-Medium",
  bold: "HelveticaNowDisplay-Bold",
  black: "HelveticaNowDisplay-Black",
  mono: "AzeretMono-Regular"
};
var DUR = 5;
var FOLDER, AROLL;
var BOARDS = [];

app.beginSuppressDialogs();
app.beginUndoGroup("EP1 design boards v2");
var LOGF = new File(ROOT + "AE/scripts/boards_log_v2.txt");
var T0 = new Date().getTime();
LOGF.open("w"); LOGF.close();
// write every line straight away, so a hang or crash still leaves a trail
log = function (s) {
  LOG.push(s);
  LOGF.open("a"); LOGF.writeln(((new Date().getTime() - T0) / 1000).toFixed(1) + "s  " + s); LOGF.close();
};
log("start");
try { buildBoards(); } catch (err) { try { log("FATAL line " + String(err.line) + ": " + String(err.message)); } catch (e2) { log("FATAL (could not describe error)"); } }
app.endUndoGroup();
log("end");
app.endSuppressDialogs(false);

// ---------------------------------------------------------------------
function T(c, s, o) { o.size = o.size || 24; return txt(c, s, o); }
function width(l) { return l.sourceRectAtTime(1, false).width; }
function bg(c, color, name) { return c.layers.addSolid(color, name || "BG", W, H, 1, DUR); }
function grain(c, amt) {
  var g = c.layers.addSolid([0.5, 0.5, 0.5], "FINISH grain", W, H, 1, DUR);
  g.adjustmentLayer = true;
  var n = g.property("ADBE Effect Parade").addProperty("ADBE Noise");
  n.property("ADBE Noise-0001").setValue(amt);
  try { n.property("ADBE Noise-0002").setValue(0); } catch (e) {}
  g.moveToBeginning();
}
function board(name, file) {
  log("build " + name);
  var c = app.project.items.addComp(name, W, H, 1, DUR, FPS);
  log("  comp added");
  c.parentFolder = FOLDER;
  log("  comp in folder");
  BOARDS.push({comp: c, file: file});
  return c;
}

function buildBoards() {
  // clean a previous run of this script + the zz_probe test comp
  for (var i = app.project.numItems; i >= 1; i--) {
    var it = app.project.item(i);
    if (it instanceof FolderItem && it.name == BOARD_FOLDER) it.remove();
    else if (it instanceof CompItem && it.name == "zz_probe") it.remove();
  }
  for (var j = app.project.numItems; j >= 1; j--) {
    var s = app.project.item(j);
    if (s instanceof FootageItem && s.mainSource instanceof SolidSource && s.name == "s" && s.width == 320 && s.usedIn.length == 0) s.remove();
  }
  var before = {};
  for (var k = 1; k <= app.project.numItems; k++) before[app.project.item(k).id] = 1;

  FOLDER = folder(BOARD_FOLDER);
  for (var a = 1; a <= app.project.numItems; a++) {
    var f = app.project.item(a);
    if (f instanceof FootageItem && f.file && f.file.name == "20261016_FX30524.MP4") { AROLL = f; break; }
  }
  if (!AROLL) { AROLL = app.project.importFile(new ImportOptions(new File(ROOT + "20261016_FX30524.MP4"))); AROLL.parentFolder = FOLDER; }

  b00_prism("BOARD H1 — Hook (Prism)", "H1_hook", 24.2, "in a city where you have", "NO TEAM", null);
  b00_prism("BOARD H2 — Hook (Prism)", "H2_hook", 27.4, "two shoots from", "2,500 MILES", null);
  b00_prism("BOARD H3 — Hook (Prism)", "H3_hook", 40.2, "here’s", "WHAT WORKED", null);
  b01_lowerThird();
  b02_nameSuper();
  b03_chapter(1, ["YOU DON’T NEED", "A PLANE TICKET"]);
  b04_calendar();
  b05_map();
  b06_room();
  b07_callSheet();
  b08_list();
  b03_chapter(2, ["SAME LEAD.", "TWO CREWS."]);

  // review reel: the boards in story order, 3 s each, a marker per board. Press Space to play.
  var ORDER = ["H1_hook", "01_lower-third", "H2_hook", "02_name-super", "H3_hook", "03_chapter-01",
               "04_calendar", "05_map", "06_diagram", "07_call-sheet", "08_list", "09_chapter-02"];
  var HOLD = 3, REEL = app.project.items.addComp("BOARDS — review reel (press Space)", W, H, 1, HOLD * ORDER.length, FPS);
  REEL.parentFolder = FOLDER;
  for (var q = 0; q < ORDER.length; q++) for (var z = 0; z < BOARDS.length; z++) if (BOARDS[z].file == ORDER[q]) {
    var rl = REEL.layers.add(BOARDS[z].comp);
    rl.startTime = q * HOLD; rl.inPoint = q * HOLD; rl.outPoint = (q + 1) * HOLD;
    REEL.markerProperty.setValueAtTime(q * HOLD, new MarkerValue(BOARDS[z].comp.name.replace(/^BOARD /, "")));
  }

  // new solids live with the boards
  var SOL = folder("solids", FOLDER);
  for (var n = 1; n <= app.project.numItems; n++) {
    var it2 = app.project.item(n);
    if (!before[it2.id] && it2 instanceof FootageItem && it2.mainSource instanceof SolidSource) it2.parentFolder = SOL;
  }
  for (var e = app.project.numItems; e >= 1; e--) { var ff = app.project.item(e); if (ff instanceof FolderItem && ff.name == "Solids" && ff.numItems == 0) ff.remove(); }

  new Folder(OUT).create();
  if (typeof BOARDS_NO_PNG == "undefined" || !BOARDS_NO_PNG) for (var b = 0; b < BOARDS.length; b++) {
    log("png " + BOARDS[b].file);
    BOARDS[b].comp.saveFrameToPng(1, new File(OUT + BOARDS[b].file + ".png"));
  }
  try { REEL.time = 0; REEL.openInViewer(); } catch (eV) {}
  log("OK " + BOARDS.length + " boards (not saved — project left open as-is)");
}

// A-roll still with the same live grade as the edit (frame at srcSec shows at t = 1)
function arollPlate(c, srcSec) {
  log("  plate: add " + (AROLL ? AROLL.name : "NO AROLL"));
  var L = c.layers.add(AROLL);
  log("  plate: added");
  L.name = "A-ROLL @ " + srcSec + "s";
  L.startTime = -srcSec + 1;
  L.audioEnabled = false;
  scl(L).setValue([50, 50, 100]);
  pos(L).setValue([W / 2, H / 2]);
  var fx = L.property("ADBE Effect Parade");
  var lv = fx.addProperty("ADBE Easy Levels2");
  lv.property("ADBE Easy Levels2-0003").setValue(0.25);
  lv.property("ADBE Easy Levels2-0004").setValue(0.79);
  lv.property("ADBE Easy Levels2-0005").setValue(0.92);
  log("  plate: levels done");
  var lu = fx.addProperty("ADBE Lumetri");
  log("  plate: lumetri added");
  var v = {"ADBE Lumetri-0012": 20, "ADBE Lumetri-0013": -14, "ADBE Lumetri-0016": -14, "ADBE Lumetri-0020": 118,
           "ADBE Lumetri-0007": 9, "ADBE Lumetri-0008": -5, "ADBE Lumetri-0051": -1.4, "ADBE Lumetri-0052": 42, "ADBE Lumetri-0054": 72};
  for (var k in v) try { lu.property(k).setValue(v[k]); } catch (e) {}
  return L;
}
function bottomScrim(c, h, op) {
  var s = c.layers.addSolid([0, 0, 0], "SCRIM bottom", W, H, 1, DUR);
  var m = s.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
  var sh = new Shape(); sh.vertices = [[-200, H - h], [W + 200, H - h], [W + 200, H + 200], [-200, H + 200]]; sh.closed = true;
  m.property("ADBE Mask Shape").setValue(sh);
  m.property("ADBE Mask Feather").setValue([0, h * 0.9]);
  opa(s).setValue(op);
  return s;
}

// ---------------------------------------------------------------------
// H1–H3  Hook — "Prism" (Aster): heavy white capitals in Difference so the picture
// turns inside out under them; small words sit tight above / below, also in Difference
// so they read as dark type on the white shirt. Big word sits across the chest.
function b00_prism(name, file, srcSec, before, big, after) {
  var c = board(name, file);
  log("  board returned");
  arollPlate(c, srcSec);
  log("  plate done");
  var cy = 712;
  log("  big text");
  var b = T(c, big, {font: F.black, size: 196, color: [1, 1, 1], x: W / 2, y: cy, tracking: -20, just: "C", name: "BIG — " + big});
  var r = b.sourceRectAtTime(1, false);
  var k = Math.min(1, (W - 2 * M) / r.width);
  if (k < 1) scl(b).setValue([k * 100, k * 100, 100]);
  b.blendingMode = BlendingMode.DIFFERENCE;
  log("  big text done");
  var top = cy + r.top * k, bottom = cy + (r.top + r.height) * k;
  if (before) { var s1 = T(c, before, {font: F.med, size: 40, color: [1, 1, 1], x: W / 2, y: top - 24, tracking: -10, just: "C", name: "SMALL — " + before}); s1.blendingMode = BlendingMode.DIFFERENCE; }
  if (after) { var s2 = T(c, after, {font: F.med, size: 40, color: [1, 1, 1], x: W / 2, y: bottom + 58, tracking: -10, just: "C", name: "SMALL — " + after}); s2.blendingMode = BlendingMode.DIFFERENCE; }
  return c;
}

// 01  Lower third — Anna K. "● ACTIVE NOW" status line (required by the script's cold-open fix)
function b01_lowerThird() {
  var c = board("BOARD 01 — Lower third (cold open)", "01_lower-third");
  arollPlate(c, 23.0);
  bottomScrim(c, 320, 40);
  dot(c, M + 7, H - M - 7, 14, P.signal, "DOT signal");
  T(c, "FILMED THE WEEK OF OCT 12", {font: F.med, size: 20, color: P.chalk, x: M + 30, y: H - M, tracking: 120, name: "STATUS"});
  return c;
}

// 02  Name super — Anna K. name / role / place ↗
function b02_nameSuper() {
  var c = board("BOARD 02 — Name super", "02_name-super");
  arollPlate(c, 41.0);
  bottomScrim(c, 360, 45);
  var x = M, nb = H - M - 92;
  T(c, "The Host", {font: F.reg, size: 56, color: P.chalk, x: x - 3, y: nb, tracking: -20, name: "NAME"});
  T(c, "PRODUCER", {font: F.med, size: 18, color: P.chalk, x: x, y: nb + 46, tracking: 140, opacity: 80, name: "ROLE"});
  var pl = T(c, "Virginia", {font: F.reg, size: 24, color: P.chalk, x: x, y: nb + 86, tracking: 0, name: "PLACE"});
  var ar = shapeLayer(c, "ARROW ↗");
  var g = grp(ar, "a");
  pathShape(g, [[0, 12], [12, 0]], false); pathShape(g, [[3, 0], [12, 0], [12, 9]], false);
  addStroke(g, P.chalk, 1.5, 70);
  pos(ar).setValue([x + width(pl) + 14, nb + 86 - 15]);
  return c;
}

// 03 / 09  Chapter card — Flux poster: charcoal, grainy light form, one vertical + one horizontal rule, crosshair
function b03_chapter(n, lines) {
  var c = board("BOARD 0" + (n == 1 ? 3 : 9) + " — Chapter 0" + n, (n == 1 ? "03" : "09") + "_chapter-0" + n);
  bg(c, hex("#121212"), "BG");
  var blob = shapeLayer(c, "ATMOS — grainy light form");
  var gr = grp(blob, "form");
  pathShape(gr, [[620, 330], [1420, 250], [1560, 560], [880, 720]], true,
    [[-160, 140], [-260, -40], [120, -180], [240, 120]], [[160, -140], [260, 40], [-120, 180], [-240, -120]]);
  addFill(gr, hex("#BDBBB6"));
  var gb = blob.property("ADBE Effect Parade").addProperty("ADBE Gaussian Blur 2");
  gb.property("ADBE Gaussian Blur 2-0001").setValue(120);
  try { gb.property("ADBE Gaussian Blur 2-0003").setValue(0); } catch (e) {}
  tr(blob).property("ADBE Rotate Z").setValue(-14);
  tr(blob).property("ADBE Anchor Point").setValue([1090, 490]); pos(blob).setValue([1130, 470]);
  opa(blob).setValue(62);
  var vx = 672, hy = 784;
  hairline(c, [vx, 0], [vx, hy - 40], P.chalk, 1, 18, undefined, undefined, "RULE vertical top");
  hairline(c, [vx, hy + 40], [vx, H], P.chalk, 1, 18, undefined, undefined, "RULE vertical bottom");
  hairline(c, [0, hy], [vx - 40, hy], P.chalk, 1, 18, undefined, undefined, "RULE horizontal left");
  hairline(c, [vx + 40, hy], [W, hy], P.chalk, 1, 18, undefined, undefined, "RULE horizontal right");
  var ch = shapeLayer(c, "CROSSHAIR");
  var cg = grp(ch, "+");
  pathShape(cg, [[vx - 16, hy], [vx + 16, hy]], false); pathShape(cg, [[vx, hy - 16], [vx, hy + 16]], false);
  addStroke(cg, P.chalk, 1, 55);
  var size = 92, lead = 88, x = vx + 52;
  var base1 = hy - 52 - lead * (lines.length - 1);
  T(c, lines.join("\r"), {font: F.med, size: size, color: P.chalk, x: x, y: base1, tracking: -10, leading: lead, name: "TITLE"});
  T(c, "CHAPTER 0" + n, {font: F.med, size: 18, color: P.chalk, x: M, y: hy - 24, tracking: 140, opacity: 70, name: "INDEX"});
  grain(c, 7);
  return c;
}

// 04  Calendar — Dieter Rams calendar: October 2026; filled = before, orange = the two shoot days, rings = after
function b04_calendar() {
  var c = board("BOARD 04 — Calendar (two shoots)", "04_calendar");
  bg(c, P.paper, "BG paper");
  var L = 176;
  var num = T(c, "12–13", {font: F.bold, size: 250, color: P.ink, x: L - 12, y: 470, tracking: -30, name: "DATE"});
  var right = L - 12 + width(num);
  T(c, "OCTOBER", {font: F.reg, size: 52, color: P.ink, x: L, y: 604, tracking: 10, name: "MONTH"});
  T(c, "2026", {font: F.reg, size: 52, color: P.grey, x: L, y: 668, tracking: 10, name: "YEAR"});
  T(c, "Mon — Tue", {font: F.reg, size: 52, color: P.ink, x: right, y: 668, tracking: 0, just: "R", name: "WEEKDAYS"});
  var d = 72, pitch = 92, gx = 1100, gy = 330;
  T(c, "SAN FRANCISCO", {font: F.reg, size: 20, color: P.grey, x: L, y: gy + 4 * pitch + d, tracking: 260, name: "PLACE"});
  var days = ["M", "T", "W", "T", "F", "S", "S"];
  for (var k = 0; k < 7; k++) T(c, days[k], {font: F.reg, size: 24, color: P.grey, x: gx + k * pitch + d / 2, y: gy - 30, just: "C", name: "DAY " + (k + 1) + " " + days[k]});
  var done = shapeLayer(c, "DOTS before (1–11)"), shoot = shapeLayer(c, "DOTS shoot days (12–13)"), after = shapeLayer(c, "DOTS after (14–31)");
  var gd = grp(done, "d"), gs = grp(shoot, "s"), ga = grp(after, "a");
  for (var day = 1; day <= 31; day++) {           // Oct 1 2026 is a Thursday
    var idx = day + 2, col = idx % 7, row = Math.floor(idx / 7);
    var cx = gx + col * pitch + d / 2, cy = gy + row * pitch + d / 2;
    if (day < 12) ellPath(gd, cx, cy, d);
    else if (day <= 13) ellPath(gs, cx, cy, d);
    else ellPath(ga, cx, cy, d - 3);
  }
  addFill(gd, P.ink); addFill(gs, P.signal); addStroke(ga, P.ring, 3, 100);
  grain(c, 2.5);
  return c;
}

// 05  Map — Dayrate dark dot-matrix (whole cells only), chips, lit-cell route, "2,3m." number language
function b05_map() {
  var c = board("BOARD 05 — Map (2,500 miles)", "05_map");
  bg(c, P.charcoal, "BG charcoal");
  var x0 = 430, x1 = 1830, kx = (x1 - x0) / 59, ky = kx * 1.25, y0 = 150;
  function Pj(lon, lat) { return [x0 + (lon + 125) * kx, y0 + (49.5 - lat) * ky]; }
  var US = [[-124.7,48.4],[-123.0,49.0],[-95.2,49.0],[-89.6,48.0],[-84.8,46.5],[-82.4,45.3],[-82.5,42.0],[-79.0,43.3],[-76.5,44.2],[-74.7,45.0],[-71.5,45.0],[-70.0,46.7],[-69.2,47.4],[-67.8,47.1],[-67.0,44.8],[-70.2,43.6],[-70.6,42.6],[-70.0,41.8],[-71.8,41.3],[-74.0,40.5],[-74.0,39.0],[-75.5,38.4],[-76.0,37.0],[-75.5,35.3],[-77.9,34.0],[-79.3,33.0],[-80.9,32.0],[-81.4,30.4],[-80.0,26.8],[-80.4,25.2],[-81.8,25.9],[-82.7,27.6],[-83.0,29.1],[-84.3,30.0],[-86.5,30.4],[-88.5,30.4],[-89.6,30.2],[-89.2,29.1],[-91.0,29.2],[-93.8,29.7],[-95.0,29.3],[-97.2,27.6],[-97.4,25.9],[-99.5,27.5],[-101.4,29.8],[-103.1,29.0],[-104.5,29.6],[-106.5,31.8],[-108.2,31.3],[-111.1,31.3],[-114.8,32.5],[-117.1,32.5],[-118.5,34.0],[-120.6,34.6],[-121.9,36.6],[-122.5,37.8],[-123.8,39.8],[-124.4,42.0],[-124.0,46.3]];
  var poly = []; for (var i = 0; i < US.length; i++) poly.push(Pj(US[i][0], US[i][1]));
  function inside(px, py) {
    var r = false;
    for (var a = 0, b = poly.length - 1; a < poly.length; b = a++) {
      var xi = poly[a][0], yi = poly[a][1], xj = poly[b][0], yj = poly[b][1];
      if (((yi > py) != (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi) + xi)) r = !r;
    }
    return r;
  }
  var PITCH = 22, SQ = 15, ox = 420, oy = 140;
  var cols = Math.ceil((x1 - ox + 30) / PITCH), rows = Math.ceil((H - oy) / PITCH);
  function cellC(cx, cy) { return [ox + cx * PITCH + SQ / 2, oy + cy * PITCH + SQ / 2]; }
  var field = shapeLayer(c, "MAP — dot matrix (whole cells)");
  for (var ry = 0; ry < rows; ry++) {
    var run = -1;
    for (var rx = 0; rx <= cols; rx++) {
      var ctr = cellC(rx, ry);
      var ins = rx < cols && inside(ctr[0], ctr[1]);
      if (ins && run < 0) run = rx;
      if (!ins && run >= 0) {
        var g = grp(field, "row " + ry + " @" + run);
        rectPath(g, ox + run * PITCH, oy + ry * PITCH, SQ, SQ, 1.5);
        var rep = vecs(g).addProperty("ADBE Vector Filter - Repeater");
        rep.property("ADBE Vector Repeater Copies").setValue(rx - run);
        rep.property("ADBE Vector Repeater Transform").property("ADBE Vector Repeater Position").setValue([PITCH, 0]);
        addFill(g, P.cell);
        run = -1;
      }
    }
  }
  function cellOf(p) { return [Math.round((p[0] - ox - SQ / 2) / PITCH), Math.round((p[1] - oy - SQ / 2) / PITCH)]; }
  var SFc = cellOf(Pj(-122.42, 37.77)), VAc = cellOf(Pj(-78.6, 37.5));
  var A = cellC(VAc[0], VAc[1]), B = cellC(SFc[0], SFc[1]), K = [(A[0] + B[0]) / 2, A[1] - 300];
  var seen = {}, route = shapeLayer(c, "ROUTE — lit cells VA → SF");
  var rg = grp(route, "cells");
  for (var t = 0; t <= 1.0001; t += 0.004) {
    var px = (1 - t) * (1 - t) * A[0] + 2 * (1 - t) * t * K[0] + t * t * B[0];
    var py = (1 - t) * (1 - t) * A[1] + 2 * (1 - t) * t * K[1] + t * t * B[1];
    var cc = cellOf([px, py]), key = cc[0] + "_" + cc[1];
    if (seen[key]) continue; seen[key] = 1;
    rectPath(rg, ox + cc[0] * PITCH, oy + cc[1] * PITCH, SQ, SQ, 1.5);
  }
  addFill(rg, P.signal, 45);
  function chip(cell, label, nm) {
    var x = ox + cell[0] * PITCH + SQ / 2 - 32, y = oy + cell[1] * PITCH + SQ / 2 - 32;  // 64px square centred on the city cell
    box(c, x, y, 64, 64, P.signal, "CHIP square — " + nm);
    dot(c, x + 32, y + 32, 18, P.maroon, "CHIP dot — " + nm);
    var tl = T(c, label, {font: F.med, size: 28, color: P.ink, x: x + 64 + 26, y: y + 42, tracking: -10, name: "CHIP text — " + nm});
    var tb = box(c, x + 64, y, width(tl) + 52, 64, P.tab, "CHIP tab — " + nm);
    tb.moveAfter(tl);
  }
  chip(SFc, "San Francisco", "SF");
  chip(VAc, "Virginia", "VA");
  T(c, "Distance", {font: F.reg, size: 28, color: P.chalk, x: M, y: H - M - 136, tracking: 0, opacity: 85, name: "LABEL"});
  T(c, "2,500 mi.", {font: F.med, size: 140, color: P.chalk, x: M - 6, y: H - M, tracking: -40, name: "NUMBER"});
  grain(c, 3);
  return c;
}

// 06  Who is where — blueprint (orange line around the rounded square) + Linear-style callouts
function b06_room() {
  var c = board("BOARD 06 — Diagram (who is where)", "06_diagram");
  bg(c, hex("#EEEDEA"), "BG paper");
  var grid = shapeLayer(c, "GRID 40px");
  var gv = grp(grid, "v"); pathShape(gv, [[0, 0], [0, H]], false); addStroke(gv, P.ink, 1, 6);
  var rv = vecs(gv).addProperty("ADBE Vector Filter - Repeater"); rv.property("ADBE Vector Repeater Copies").setValue(49);
  rv.property("ADBE Vector Repeater Transform").property("ADBE Vector Repeater Position").setValue([40, 0]);
  var gh = grp(grid, "h"); pathShape(gh, [[0, 20], [W, 20]], false); addStroke(gh, P.ink, 1, 6);
  var rh = vecs(gh).addProperty("ADBE Vector Filter - Repeater"); rh.property("ADBE Vector Repeater Copies").setValue(27);
  rh.property("ADBE Vector Repeater Transform").property("ADBE Vector Repeater Position").setValue([0, 40]);

  var cx = 960, cy = 540, s = 440, r = 110;
  var cons = shapeLayer(c, "CONSTRUCTION");
  var o1 = grp(cons, "outer circle"); ellPath(o1, cx, cy, 760); addStroke(o1, P.ink, 1, 18);
  var o2 = grp(cons, "axis"); pathShape(o2, [[cx - 520, cy], [cx + 520, cy]], false); addStroke(o2, P.ink, 1, 30, [6, 8]);
  var o3 = grp(cons, "inner square"); rectPath(o3, cx - 80, cy - 80, 160, 160, 0); addStroke(o3, P.ink, 1, 40);
  var o4 = grp(cons, "centre circle"); ellPath(o4, cx, cy, 56); addStroke(o4, P.ink, 1, 60, [4, 5]);
  var room = shapeLayer(c, "ROOM");
  var rg = grp(room, "room"); rectPath(rg, cx - s / 2, cy - s / 2, s, s, r); addStroke(rg, P.ink, 2, 70);
  dot(c, cx, cy, 16, P.ink, "LEAD — dot");
  // the producer's path: in from the left edge, around the room's top-right corner, always outside
  var k = 0.5523, R2 = r + 34, top = cy - s / 2 - 34, right = cx + s / 2 + 34;
  var path = shapeLayer(c, "PRODUCER — path (outside the room)");
  var pg = grp(path, "path");
  pathShape(pg, [[-40, top], [right - R2, top], [right, top + R2], [right, cy + 120]], false,
    [[0, 0], [0, 0], [0, -R2 * k], [0, 0]], [[0, 0], [R2 * k, 0], [0, 0], [0, 0]]);
  addStroke(pg, P.signal, 3, 100);
  dot(c, right, cy + 120, 16, P.signal, "PRODUCER — dot");
  function callout(from, to, label, just, nm) {
    var l = shapeLayer(c, "CALLOUT — " + nm);
    var g = grp(l, "leader");
    pathShape(g, [from, to], false, [[0, 0], [0, (from[1] - to[1]) * 0.6]], [[(to[0] - from[0]) * 0.5, 0], [0, 0]]);
    addStroke(g, P.ink, 1.2, 60);
    dot(c, to[0], to[1], 7, P.ink, "CALLOUT end — " + nm);
    T(c, label, {font: F.reg, size: 26, color: hex("#5E5D58"), x: from[0] + (just == "R" ? -14 : 14), y: from[1] + 9, just: just, name: "LABEL — " + nm});
  }
  callout([cx - 430, cy + 300], [cx - 12, cy + 12], "On-set lead", "R", "lead");
  callout([cx + 520, cy + 300], [right + 10, cy + 128], "Producer", "L", "producer");
  grain(c, 2);
  return c;
}

// 07  Call sheet — Anna K. profile card (RECREATION), only sourced fields (Monday's shoot)
function b07_callSheet() {
  var c = board("BOARD 07 — Call sheet (recreation)", "07_call-sheet");
  bg(c, hex("#DFDDD8"), "BG");
  var X = 260, Y = 96, CWd = 1400, CHd = 888;
  var card = box(c, X, Y, CWd, CHd, P.card, "CARD", 28);
  var sh = card.property("ADBE Effect Parade").addProperty("ADBE Drop Shadow");
  sh.property("ADBE Drop Shadow-0002").setValue(18); sh.property("ADBE Drop Shadow-0003").setValue(180);
  sh.property("ADBE Drop Shadow-0004").setValue(14); sh.property("ADBE Drop Shadow-0005").setValue(60);
  var px = X + 72, pr = X + CWd - 72;
  T(c, "CALL SHEET", {font: F.med, size: 18, color: P.ink, x: px, y: Y + 76, tracking: 140, name: "HEADER"});
  T(c, "RECREATION", {font: F.med, size: 18, color: P.ink, x: pr, y: Y + 76, tracking: 140, just: "R", name: "HEADER right"});
  hairline(c, [px, Y + 104], [pr, Y + 104], P.ink, 1, 25, undefined, undefined, "RULE head");
  // left: dot-matrix tile (no photo of anyone), name, role
  var tx = px, ty = Y + 144, ts = 252;
  box(c, tx, ty, ts, ts, hex("#D2CFC9"), "TILE");
  var dm = shapeLayer(c, "TILE dot matrix"); var dg = grp(dm, "dots");
  ellPath(dg, tx + 30, ty + 30, 6);
  var r1 = vecs(dg).addProperty("ADBE Vector Filter - Repeater"); r1.property("ADBE Vector Repeater Copies").setValue(12);
  r1.property("ADBE Vector Repeater Transform").property("ADBE Vector Repeater Position").setValue([17.5, 0]);
  addFill(dg, P.ink);
  var r2 = dm.property("ADBE Root Vectors Group").addProperty("ADBE Vector Filter - Repeater"); r2.property("ADBE Vector Repeater Copies").setValue(12);
  r2.property("ADBE Vector Repeater Transform").property("ADBE Vector Repeater Position").setValue([0, 17.5]);
  T(c, "Marcos Rocha.", {font: F.reg, size: 92, color: P.ink, x: px - 4, y: ty + ts + 104, tracking: -30, name: "NAME"});
  T(c, "ON-SET LEAD", {font: F.med, size: 18, color: P.ink, x: px, y: ty + ts + 154, tracking: 140, name: "ROLE label"});
  T(c, "Director of photography", {font: F.reg, size: 28, color: P.ink, x: px, y: ty + ts + 196, tracking: 0, name: "ROLE"});
  // right: the date as the hero number + status
  var rx = X + 860;
  T(c, "12", {font: F.reg, size: 230, color: P.ink, x: pr + 6, y: ty + 190, tracking: -20, just: "R", name: "DATE"});
  dot(c, rx + 8, ty + 251, 14, P.signal, "STATUS dot");
  T(c, "ON SET", {font: F.med, size: 18, color: P.ink, x: rx + 30, y: ty + 258, tracking: 140, name: "STATUS"});
  T(c, "Monday, October", {font: F.reg, size: 28, color: P.ink, x: rx + 30, y: ty + 302, tracking: 0, name: "DAY"});
  T(c, "San Francisco", {font: F.reg, size: 28, color: P.grey, x: rx + 30, y: ty + 340, tracking: 0, name: "CITY"});
  // bottom stats
  var by = Y + CHd - 200;
  hairline(c, [px, by], [pr, by], P.ink, 1, 25, undefined, undefined, "RULE stats");
  hairline(c, [X + CWd / 2, by], [X + CWd / 2, Y + CHd - 40], P.ink, 1, 25, undefined, undefined, "RULE stats divider");
  T(c, "PRODUCER", {font: F.med, size: 18, color: P.ink, x: px, y: by + 52, tracking: 140, name: "STAT label 1"});
  T(c, "The Host — remote", {font: F.reg, size: 34, color: P.ink, x: px, y: by + 120, tracking: -10, name: "STAT 1"});
  T(c, "ON SET", {font: F.med, size: 18, color: P.ink, x: X + CWd / 2 + 48, y: by + 52, tracking: 140, name: "STAT label 2"});
  T(c, "03", {font: F.reg, size: 60, color: P.ink, x: X + CWd / 2 + 46, y: by + 130, tracking: -10, name: "STAT 2"});
  T(c, "CAMERAS", {font: F.med, size: 18, color: P.ink, x: X + CWd / 2 + 300, y: by + 52, tracking: 140, name: "STAT label 3"});
  T(c, "02", {font: F.reg, size: 60, color: P.ink, x: X + CWd / 2 + 298, y: by + 130, tracking: -10, name: "STAT 3"});
  grain(c, 2);
  return c;
}

// 08  Outside the room — STOW coffee list: mono, bracket bullets, one column label; block centred
function b08_list() {
  var c = board("BOARD 08 — Outside the room (list)", "08_list");
  bg(c, hex("#F2F2F1"), "BG");
  var s = 48, lead = 74, adv = 0.65 * s;               // Azeret Mono advance = 650/1000 em
  var x0 = Math.round((W - 28 * adv) / 2), y0 = 224;    // widest line = 28 columns
  var x1 = x0 + 4 * adv, x2 = x0 + 10 * adv;
  function L(str, x, row, nm) { return T(c, str, {font: F.mono, size: s, color: P.ink, x: x, y: y0 + row * lead, tracking: 0, name: nm}); }
  L("The Host", x0, 0, "HEAD");
  L("[↗] VIRGINIA", x1, 2, "META 1");
  L("[→] 2,500 MILES", x1, 3, "META 2");
  var items = ["The money", "The crew", "The insurance", "The paperwork", "The call sheet"];
  for (var i = 0; i < items.length; i++) L("[●] " + items[i], x2, 5 + i, "ITEM " + items[i]);
  L("OWNS", x0, 5, "COLUMN LABEL");
  grain(c, 2);
  return c;
}
