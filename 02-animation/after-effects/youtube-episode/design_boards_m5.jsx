// =====================================================================
// EP1 — DESIGN BOARDS, MINUTE 5 (static, for approval). The closing ~31 s.
// Same method as the approved boards: each board borrows the structure of ONE client reference or an
// approved v2 board, and shows only words he says or true facts. Orange keeps its meaning: the one thing
// that is right / being done.
//   25  Telephone game  — board 06's room plan: the producer is outside, so the message is relayed
//                         Producer → On-set lead → Your crew → The client, weaker every hop.
//   26  Same page       — no relay: everyone on one line, one orange line from the producer to all three.
//   27  One person      — board 05's map again: the plane route is only a ghost now, Virginia is dim,
//                         San Francisco is lit. His line sits where "2,500 mi." sat.
//   28  The payoff      — host's own YouTube ref #04: dark panel, full-height caps stack; him beside it.
// The sign-off reuses board 02 (name super) on "My name is The Host" — no new board.
// No eyebrow labels, no blank form rows. Builds into "00  DESIGN BOARDS (v2) — minute 5".
// Touches nothing else. Nothing is saved. Stills: AE/boards/_v2_min5/ (exported through Media Encoder).
// =====================================================================
$.evalFile(new File("<project>"));
W = 1920; H = 1080; M = 96; CW = 1920; CH = 1080; FPS = 24;
var OUT = ROOT + "AE/boards/_v2_min5/";
var BOARD_FOLDER = "00  DESIGN BOARDS (v2) — minute 5";
var P = {
  paper: hex("#E7E5E0"), ink: hex("#141413"), grey: hex("#8B8A85"), signal: hex("#F26A1F"), chalk: hex("#EDEBE6"),
  list: hex("#F2F2F1"), desk: hex("#DFDDD8"), sheet: hex("#F7F7F5"), plan: hex("#EEEDEA"),
  charcoal: hex("#1E1D1D"), cell: hex("#2C2B2A"), maroon: hex("#6E1A24"), tab: hex("#EEEEEC")
};
var F = {
  reg: "HelveticaNowDisplay-Regular", med: "HelveticaNowDisplay-Medium", bold: "HelveticaNowDisplay-Bold",
  mono: "AzeretMono-Regular"
};
var DUR = 5, FOLDER, AROLL, BOARDS = [];
var LOGF = new File(ROOT + "AE/scripts/boards_m5_log.txt");
LOGF.open("w"); LOGF.close();
log = function (s) { LOGF.open("a"); LOGF.encoding = "UTF-8"; LOGF.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); LOGF.close(); };

(function () {
  var hasUI = false;
  try { hasUI = (app.activeViewer != null) || (app.project.activeItem != null); } catch (e0) {}
  if (!hasUI) { log("skipped: no open viewer (not the user's window)"); return; }
  app.beginSuppressDialogs();
  app.beginUndoGroup("EP1 design boards — minute 5");
  try { build(); } catch (err) { var m = "?"; try { m = "line " + String(err.line) + ": " + String(err.message); } catch (x) {} log("FATAL " + m); }
  app.endUndoGroup();
  app.endSuppressDialogs(false);
})();

// ---------------------------------------------------------------------
function T(c, s, o) { o.size = o.size || 24; return txt(c, s, o); }
function rect(l) { return l.sourceRectAtTime(1, false); }
function width(l) { var r = rect(l); return r.left + r.width; }
function bg(c, color, name) { return c.layers.addSolid(color, name || "BG", W, H, 1, DUR); }
function grain(c, amt) {
  var g = c.layers.addSolid([0.5, 0.5, 0.5], "FINISH grain", W, H, 1, DUR);
  g.adjustmentLayer = true;
  var n = g.property("ADBE Effect Parade").addProperty("ADBE Noise");
  n.property("ADBE Noise-0001").setValue(amt);
  try { n.property("ADBE Noise-0002").setValue(0); } catch (e) {}
  g.moveToBeginning();
}
function board(name, file, at) {
  var c = app.project.items.addComp(name, W, H, 1, DUR, FPS);
  c.parentFolder = FOLDER;
  BOARDS.push({comp: c, file: file, at: at || 1});
  log("build " + name);
  return c;
}
function softShadow(l, op) {                               // the call-sheet card's shadow (board 07)
  var sh = l.property("ADBE Effect Parade").addProperty("ADBE Drop Shadow");
  sh.property("ADBE Drop Shadow-0002").setValue(op || 18); sh.property("ADBE Drop Shadow-0003").setValue(180);
  sh.property("ADBE Drop Shadow-0004").setValue(14); sh.property("ADBE Drop Shadow-0005").setValue(60);
}
function setSize(l, s) { var p = l.property("ADBE Text Properties").property("ADBE Text Document"), td = p.value; td.fontSize = s; p.setValue(td); }

function build() {
  for (var i = app.project.numItems; i >= 1; i--) {
    var it = app.project.item(i);
    if (it instanceof FolderItem && it.name == BOARD_FOLDER) it.remove();
  }
  var before = {};
  for (var k = 1; k <= app.project.numItems; k++) before[app.project.item(k).id] = 1;
  FOLDER = folder(BOARD_FOLDER);
  for (var a = 1; a <= app.project.numItems; a++) {
    var f = app.project.item(a);
    if (f instanceof FootageItem && f.file && f.file.name == "20261016_FX30524.MP4") { AROLL = f; break; }
  }
  if (!AROLL) { log("no A-roll footage item"); }
  b25_telephone();
  b26_samePage();
  b27_onePerson();
  b28_payoff();
  var SOL = folder("solids", FOLDER);
  for (var n = 1; n <= app.project.numItems; n++) {
    var s = app.project.item(n);
    if (!before[s.id] && s instanceof FootageItem && s.mainSource instanceof SolidSource) s.parentFolder = SOL;
  }
  log("OK " + BOARDS.length + " boards (not saved; stills go through Media Encoder)");
}

// 25 / 26 share board 06's plan (minute 1, "who is where"): plan paper, 40 px grid, the rounded room in ink, the
// producer outside it in orange, grey Helvetica labels. Words: Producer / On-set lead (board 06's own labels),
// Your crew / The client (his lines). The caption sits where boards 05 / 21 put theirs.
function ROOM() { return {x0: 380, y0: 240, x1: 1420, y1: 800, r: 110, P: [1540, 640]}; }
function planBase(c) {
  bg(c, P.plan, "BG plan");
  var grid = shapeLayer(c, "GRID 40px");
  var gv = grp(grid, "v"); pathShape(gv, [[0, 0], [0, H]], false); addStroke(gv, P.ink, 1, 6);
  var rv = vecs(gv).addProperty("ADBE Vector Filter - Repeater"); rv.property("ADBE Vector Repeater Copies").setValue(49);
  rv.property("ADBE Vector Repeater Transform").property("ADBE Vector Repeater Position").setValue([40, 0]);
  var gh = grp(grid, "h"); pathShape(gh, [[0, 20], [W, 20]], false); addStroke(gh, P.ink, 1, 6);
  var rh = vecs(gh).addProperty("ADBE Vector Filter - Repeater"); rh.property("ADBE Vector Repeater Copies").setValue(27);
  rh.property("ADBE Vector Repeater Transform").property("ADBE Vector Repeater Position").setValue([0, 40]);
  var R = ROOM(), room = shapeLayer(c, "ROOM"), rg = grp(room, "room");
  rectPath(rg, R.x0, R.y0, R.x1 - R.x0, R.y1 - R.y0, R.r); addStroke(rg, P.ink, 2, 70);
  dot(c, R.P[0], R.P[1], 16, P.signal, "PRODUCER — dot (outside the room)");
  label(c, "Producer", R.P[0], R.P[1], "below");
  return R;
}
function label(c, s, x, y, where) {
  var o = {font: F.reg, size: 28, color: hex("#5E5D58"), x: x, y: where == "below" ? y + 52 : y - 30, tracking: -10, just: "C", name: "LABEL — " + s};
  return T(c, s, o);
}
// a person: filled = has the whole message; a ring = doesn't
function person(c, x, y, fill, nm) {
  if (fill) return dot(c, x, y, 16, fill, "PERSON — " + nm);
  var l = shapeLayer(c, "PERSON — " + nm + " (ring)"), g = grp(l, "ring"); ellPath(g, x, y, 15); addStroke(g, P.ink, 2, 45);
  return l;
}
// one hop of the message: a gentle bow from a to b; trimEnd < 100 = it never quite arrives
function hop(c, a, b, color, w, op, dash, trimEnd, nm) {
  // one smooth arc: a quadratic bow (control point lifted off the middle), written as cubic tangents
  var l = shapeLayer(c, "HOP — " + nm), g = grp(l, "hop");
  var dx = b[0] - a[0], dy = b[1] - a[1], len = Math.sqrt(dx * dx + dy * dy), nx = dy / len, ny = -dx / len;
  if (ny > 0) { nx = -nx; ny = -ny; }                        // always bow upwards
  var q = [(a[0] + b[0]) / 2 + nx * 0.18 * len, (a[1] + b[1]) / 2 + ny * 0.18 * len];
  pathShape(g, [a, b], false, [[0, 0], [(q[0] - b[0]) * 2 / 3, (q[1] - b[1]) * 2 / 3]], [[(q[0] - a[0]) * 2 / 3, (q[1] - a[1]) * 2 / 3], [0, 0]]);
  if (trimEnd < 100) addTrim(g).property("ADBE Vector Trim End").setValue(trimEnd);
  addStroke(g, color, w, op, dash);
  if (dash && dash[0] <= 3) {                               // the dotted hop: round dots, not short dashes
    var st = vecs(g).property("ADBE Vector Graphic - Stroke");
    st.property("ADBE Vector Stroke Line Cap").setValue(2);
    st.property("ADBE Vector Stroke Dashes").property("ADBE Vector Stroke Dash 1").setValue(0.1);
  }
  return l;
}
function caption(c, s, stop) {
  var t = T(c, s, {font: F.med, size: 72, color: P.ink, x: M - 4, y: H - M, tracking: -30, name: "CAPTION — " + s});
  if (stop) T(c, ".", {font: F.med, size: 72, color: P.signal, x: M - 4 + width(t), y: H - M, tracking: -30, name: "CAPTION — orange stop"});
}

// 25  Telephone game — the producer is outside the room, so the message goes in second-hand and is passed on:
//     Producer → On-set lead → Your crew → The client. Every hop is weaker than the last (his orange line, then a
//     dashed copy, then dots that never reach the client), and the people know less down the chain (filled,
//     grey, an empty ring).
function b25_telephone() {
  var c = board("BOARD 25 — Telephone game", "25_telephone-game");
  var R = planBase(c);
  var L = [1180, 400], C = [840, 590], K = [540, 380];
  hop(c, R.P, L, P.signal, 3, 100, null, 100, "1 producer to lead (his words)");
  hop(c, L, C, P.ink, 2, 55, [16, 10], 100, "2 lead to crew (a copy)");
  hop(c, C, K, P.ink, 2, 35, [3, 12], 66, "3 crew to client (never arrives)");
  person(c, L[0], L[1], P.ink, "on-set lead"); label(c, "On-set lead", L[0], L[1], "above");
  person(c, C[0], C[1], P.grey, "your crew"); label(c, "Your crew", C[0], C[1], "below");
  person(c, K[0], K[1], null, "the client"); label(c, "The client", K[0], K[1], "above");
  caption(c, "Telephone game", false);
  grain(c, 2);
}

// 26  Same page — "Everyone has to be on the same page." No relay: everyone stands on one line, and one orange line
//     from the producer reaches all three at once (minute 4: "The call time goes to everyone. In writing: crew,
//     lead, client."). Everyone is filled now. The caption takes the place of "Telephone game".
function b26_samePage() {
  var c = board("BOARD 26 — Same page", "26_same-page");
  var R = planBase(c);
  var y = 470, bus = R.P[1], xs = [640, 900, 1160], names = ["On-set lead", "Your crew", "The client"];
  var l = shapeLayer(c, "LINE — one line to everyone"), g = grp(l, "bus");
  pathShape(g, [R.P, [xs[0], bus]], false);
  for (var i = 0; i < 3; i++) pathShape(g, [[xs[i], bus], [xs[i], y]], false);
  addStroke(g, P.signal, 3, 100);
  for (var j = 0; j < 3; j++) { person(c, xs[j], y, P.ink, names[j].toLowerCase()); label(c, names[j], xs[j], y, "above"); }
  caption(c, "Same page", true);
  grain(c, 2);
}

// 27  One person you trust in the room — board 05 again (Dayrate dot matrix). "You don't need someone on a plane":
//     the route's lit cells are only a ghost now; Virginia goes dim; San Francisco stays lit. His line takes the
//     place of "2,500 mi." (same corner, same type). No "Distance" label.
function b27_onePerson() {
  var c = board("BOARD 27 — One person in the room (map)", "27_one-person");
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
  var lowest = 0;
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
        if (ox + run * PITCH < 1100) lowest = Math.max(lowest, oy + ry * PITCH + SQ);   // map's lowest cell left of x 1100
        run = -1;
      }
    }
  }
  function cellOf(p) { return [Math.round((p[0] - ox - SQ / 2) / PITCH), Math.round((p[1] - oy - SQ / 2) / PITCH)]; }
  var SFc = cellOf(Pj(-122.42, 37.77)), VAc = cellOf(Pj(-78.6, 37.5));
  var A = cellC(VAc[0], VAc[1]), B = cellC(SFc[0], SFc[1]), K = [(A[0] + B[0]) / 2, A[1] - 300];
  // the route: the same cells board 05 lit, now only a ghost (no plane)
  var seen = {}, route = shapeLayer(c, "ROUTE — ghost (no plane)");
  var rg = grp(route, "cells");
  for (var t = 0; t <= 1.0001; t += 0.004) {
    var px = (1 - t) * (1 - t) * A[0] + 2 * (1 - t) * t * K[0] + t * t * B[0];
    var py = (1 - t) * (1 - t) * A[1] + 2 * (1 - t) * t * K[1] + t * t * B[1];
    var cc = cellOf([px, py]), key = cc[0] + "_" + cc[1];
    if (seen[key]) continue; seen[key] = 1;
    rectPath(rg, ox + cc[0] * PITCH, oy + cc[1] * PITCH, SQ, SQ, 1.5);
  }
  addFill(rg, P.chalk, 9);
  function chip(cell, label, nm, lit) {
    var x = ox + cell[0] * PITCH + SQ / 2 - 32, y = oy + cell[1] * PITCH + SQ / 2 - 32;
    // the dim chip is drawn opaque in darker tones (an opacity fade lets the map cells show through it)
    box(c, x, y, 64, 64, lit ? P.signal : hex("#4A4946"), "CHIP square — " + nm);
    dot(c, x + 32, y + 32, 18, lit ? P.maroon : hex("#2C2B2A"), "CHIP dot — " + nm);
    var tl = T(c, label, {font: F.med, size: 28, color: lit ? P.ink : P.grey, x: x + 64 + 26, y: y + 42, tracking: -10, name: "CHIP text — " + nm});
    var tb = box(c, x + 64, y, width(tl) + 52, 64, lit ? P.tab : hex("#363533"), "CHIP tab — " + nm);
    tb.moveAfter(tl);
  }
  chip(VAc, "Virginia", "VA", false);
  chip(SFc, "San Francisco", "SF", true);
  // his line, where "2,500 mi." sat; sized so the first line stays off the map
  var line = T(c, "One person you trust\rin the room.", {font: F.med, size: 100, color: P.chalk, x: M - 4, y: 0, tracking: -30, leading: 96, name: "LINE — one person you trust in the room"});
  var w100 = rect(line).width, s = Math.min(100, Math.floor(100 * 840 / w100));
  setSize(line, s);
  var tdv = line.property("ADBE Text Properties").property("ADBE Text Document"), td = tdv.value; td.leading = Math.round(s * 0.96); tdv.setValue(td);
  pos(line).setValue([M - 4, H - M - Math.round(s * 0.96)]);
  var r = rect(line);
  log("27: line size " + s + ", box x " + Math.round(M - 4 + r.left) + "–" + Math.round(M - 4 + r.left + r.width) + ", y " + Math.round(H - M - s * 0.96 + r.top) + "–" + Math.round(H - M - s * 0.96 + r.top + r.height) + "; map's lowest cell left of x 1100 ends at y " + lowest);
  grain(c, 3);
}

// 28  The payoff — host's own YouTube ref #04: a dark panel on the left, a full-height stack of bold capitals,
//     the last lines in the accent; him on the right. "So you keep the client and the creative. I keep the train on
//     the tracks." Broken by phrase (never mid-phrase) so the type can be poster-sized; tight caps leading as in
//     the ref. Who keeps what is the colour: chalk = you, orange = him (the one accent).
function b28_payoff() {
  var c = board("BOARD 28 — You keep the client, I keep the train", "28_payoff");
  var pw = 860, shift = 300, mx = 84;
  var plate = arollPlate(c, 462.5);
  pos(plate).setValue([W / 2 + shift, H / 2]);
  var panel = c.layers.addSolid(P.charcoal, "PANEL", pw, H, 1, DUR);
  pos(panel).setValue([pw / 2, H / 2]);
  var s = 100, inner = pw - 2 * mx;
  var a = T(c, "YOU KEEP\rTHE CLIENT\rAND THE\rCREATIVE.", {font: F.bold, size: s, color: P.chalk, x: mx, y: 0, tracking: -20, leading: s, name: "LINES — you keep the client and the creative"});
  var b = T(c, "I KEEP\rTHE TRAIN\rON THE\rTRACKS.", {font: F.bold, size: s, color: P.signal, x: mx, y: 0, tracking: -20, leading: s, name: "LINES — I keep the train on the tracks"});
  s = Math.floor(s * inner / Math.max(rect(a).width, rect(b).width));
  var lead = Math.round(s * 0.88), cap = Math.round(0.72 * s), gap = Math.round(s * 0.5);
  var hgt = cap + 7 * lead + gap;
  if (hgt > H - 2 * M) { s = Math.floor(s * (H - 2 * M) / hgt); lead = Math.round(s * 0.88); cap = Math.round(0.72 * s); gap = Math.round(s * 0.5); hgt = cap + 7 * lead + gap; }
  var ls = [a, b];
  for (var i = 0; i < 2; i++) { var p = ls[i].property("ADBE Text Properties").property("ADBE Text Document"), td = p.value; td.fontSize = s; td.leading = lead; p.setValue(td); }
  var y1 = Math.round((H - hgt) / 2 + cap);
  pos(a).setValue([mx, y1]);
  pos(b).setValue([mx, y1 + 4 * lead + gap]);
  log("28: caps " + s + " px, lead " + lead + ", block y " + (y1 - cap) + "–" + (y1 - cap + hgt) + ", panel " + pw + ", plate shift " + shift);
  grain(c, 2);
}

// A-roll still with the same live grade as the edit (frame at srcSec shows at t = 1) — as design_boards.jsx
function arollPlate(c, srcSec) {
  var L = c.layers.add(AROLL);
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
  var lu = fx.addProperty("ADBE Lumetri");
  var v = {"ADBE Lumetri-0012": 20, "ADBE Lumetri-0013": -14, "ADBE Lumetri-0016": -14, "ADBE Lumetri-0020": 118,
           "ADBE Lumetri-0007": 9, "ADBE Lumetri-0008": -5, "ADBE Lumetri-0051": -1.4, "ADBE Lumetri-0052": 42, "ADBE Lumetri-0054": 72};
  for (var k in v) try { lu.property(k).setValue(v[k]); } catch (e) {}
  return L;
}
