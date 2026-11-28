// =====================================================================
// EP1 — DESIGN BOARDS, MINUTE 4 (static, for approval).
// Same method as the approved boards: each board borrows the structure of ONE client reference or an
// approved v2 board, and shows only what the script / the take says. Orange keeps its checklist meaning:
// where we are right now (the line being said, the step being done, the car still circling).
//   20  Four things, 2–4   — board 19 continued; ref 21's TODAY column becomes a fixed reading line
//   21  Street parking     — board 06 (rounded square, orange path) + ref 35 (blueprint grid, dashed curbs)
//   22  Handoff            — ref 20 (Wove numbered arc, 03 selected); the script's three lines
//   23  Paperwork          — ref 15 (big Helvetica spec column): a column addition that totals in words
//   24  Call sheet         — the frame is a z-folded sheet, one panel per thing he lists
// No eyebrow labels (RECREATION, HANDOFF, PAPERWORK…): every word on a board is one he says.
// Builds into "00  DESIGN BOARDS (v2) — minute 4". Touches nothing else. Nothing is saved.
// Stills: AE/boards/_v2_min4/.
// =====================================================================
$.evalFile(new File("<project>"));
W = 1920; H = 1080; M = 96; CW = 1920; CH = 1080; FPS = 24;
var OUT = ROOT + "AE/boards/_v2_min4/";
var BOARD_FOLDER = "00  DESIGN BOARDS (v2) — minute 4";
var P = {
  paper: hex("#E7E5E0"), card: hex("#EFEDE9"), ink: hex("#141413"), grey: hex("#8B8A85"),
  signal: hex("#F26A1F"), chalk: hex("#EDEBE6"), list: hex("#F2F2F1"), plan: hex("#EEEDEA"), desk: hex("#DFDDD8")
};
var F = {
  reg: "HelveticaNowDisplay-Regular", med: "HelveticaNowDisplay-Medium",
  mono: "AzeretMono-Regular", monoMed: "AzeretMono-Medium"
};
var DUR = 5, FOLDER, BOARDS = [];
var LOGF = new File(ROOT + "AE/scripts/boards_m4_log.txt");
LOGF.open("w"); LOGF.close();
log = function (s) { LOGF.open("a"); LOGF.encoding = "UTF-8"; LOGF.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); LOGF.close(); };

(function () {
  var hasUI = false;
  try { hasUI = (app.activeViewer != null) || (app.project.activeItem != null); } catch (e0) {}
  if (!hasUI) { log("skipped: no open viewer (not the user's window)"); return; }
  app.beginSuppressDialogs();
  app.beginUndoGroup("EP1 design boards — minute 4");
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
function fillBox(c, x, y, w, h, r, color, name, opacity) {
  var l = shapeLayer(c, name); var g = grp(l, "box");
  rectPath(g, x, y, w, h, r); addFill(g, color, opacity);
  return l;
}
function softShadow(l) {                                   // the call-sheet card's shadow (board 07)
  var sh = l.property("ADBE Effect Parade").addProperty("ADBE Drop Shadow");
  sh.property("ADBE Drop Shadow-0002").setValue(18); sh.property("ADBE Drop Shadow-0003").setValue(180);
  sh.property("ADBE Drop Shadow-0004").setValue(14); sh.property("ADBE Drop Shadow-0005").setValue(60);
}
function centreAnchor(l) { var r = l.sourceRectAtTime(0, false); l.property("ADBE Transform Group").property("ADBE Anchor Point").setValue([r.left + r.width / 2, r.top + r.height / 2]); }
function grid40(c, color, op) {                            // board 06's 40 px plan grid
  var grid = shapeLayer(c, "GRID 40px");
  var gv = grp(grid, "v"); pathShape(gv, [[0, 0], [0, H]], false); addStroke(gv, color, 1, op);
  var rv = vecs(gv).addProperty("ADBE Vector Filter - Repeater"); rv.property("ADBE Vector Repeater Copies").setValue(49);
  rv.property("ADBE Vector Repeater Transform").property("ADBE Vector Repeater Position").setValue([40, 0]);
  var gh = grp(grid, "h"); pathShape(gh, [[0, 20], [W, 20]], false); addStroke(gh, color, 1, op);
  var rh = vecs(gh).addProperty("ADBE Vector Filter - Repeater"); rh.property("ADBE Vector Repeater Copies").setValue(27);
  rh.property("ADBE Vector Repeater Transform").property("ADBE Vector Repeater Position").setValue([0, 40]);
  return grid;
}
// a rounded rectangle as a bezier path (so trim paths and pointOnPath() can run along it), starting at the
// middle of the top edge and going clockwise
function roundRectPath(g, x0, y0, x1, y1, r) {
  var k = 0.5523 * r, mx = (x0 + x1) / 2;
  var v = [[mx, y0], [x1 - r, y0], [x1, y0 + r], [x1, y1 - r], [x1 - r, y1], [x0 + r, y1], [x0, y1 - r], [x0, y0 + r], [x0 + r, y0]];
  var inT = [[0, 0], [0, 0], [0, -k], [0, 0], [k, 0], [0, 0], [0, k], [0, 0], [-k, 0]];
  var outT = [[0, 0], [k, 0], [0, 0], [0, k], [0, 0], [-k, 0], [0, 0], [0, -k], [0, 0]];
  return pathShape(g, v, true, inT, outT);
}

function build() {
  for (var i = app.project.numItems; i >= 1; i--) {
    var it = app.project.item(i);
    if (it instanceof FolderItem && it.name == BOARD_FOLDER) it.remove();
  }
  var before = {};
  for (var k = 1; k <= app.project.numItems; k++) before[app.project.item(k).id] = 1;
  FOLDER = folder(BOARD_FOLDER);
  b20_checklist();
  b21_parking();
  b22_handoff();
  b23_paperwork();
  b24_callSheet();
  var SOL = folder("solids", FOLDER);
  for (var n = 1; n <= app.project.numItems; n++) {
    var s = app.project.item(n);
    if (!before[s.id] && s instanceof FootageItem && s.mainSource instanceof SolidSource) s.parentFolder = SOL;
  }
  new Folder(OUT).create();
  for (var b = 0; b < BOARDS.length; b++) BOARDS[b].comp.saveFrameToPng(BOARDS[b].at, new File(OUT + BOARDS[b].file + ".png"));
  log("OK " + BOARDS.length + " boards, stills in " + OUT + " (not saved)");
}

// 20  Four things, 2–4 — board 19's list, now longer than the frame. The orange marker stays on one reading
//     line and the list moves under it; every item gets its one fact line (all four are from the take).
//     Here: the hold at the end — line four highlighted (the script: "the fourth line stays highlighted").
function b20_checklist() {
  var c = board("BOARD 20 — Four things 2–4 (checklist)", "20_four-things-2-4");
  bg(c, P.list, "BG");
  var s = 48, lead = 74, adv = 0.65 * s, R = 600;
  var x0 = Math.round((W - 39 * adv) / 2), x1 = x0 + 4 * adv, xf = x1 + 4 * adv;
  function y(row) { return R + (row - 8) * lead; }
  function L(str, x, row, col, nm) { return T(c, str, {font: F.mono, size: s, color: col, x: x, y: y(row), tracking: 0, name: nm}); }
  L("PRE-SHOOT", x0, 0, P.grey, "HEAD");
  L("[●] The money clears first.", x1, 2, P.grey, "ITEM 1");
  L("Paid in full before call time.", xf, 3, P.grey, "ITEM 1 fact");
  L("[●] Insurance covers the location.", x1, 4, P.grey, "ITEM 2");
  L("Every location gets its own COI.", xf, 5, P.grey, "ITEM 2 fact");
  L("[●] Access and parking.", x1, 6, P.grey, "ITEM 3");
  L("Monday: street parking only.", xf, 7, P.grey, "ITEM 3 fact");
  var line4 = "[●] The call time goes to everyone.";
  fillBox(c, x1 - 14, R - 46, line4.length * adv + 28, 66, 0, P.ink, "ITEM 4 highlight");
  L(line4, x1, 8, P.list, "ITEM 4 (highlighted)");
  L("In writing: crew, lead, client.", xf, 9, P.ink, "ITEM 4 fact");
  L("→", x0, 8, P.signal, "MARKER reading line");
  // the top of the list fades out as it scrolls up
  var fade = c.layers.addSolid(P.list, "FADE top", W, H, 1, DUR);
  var m = fade.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
  var sh = new Shape(); sh.vertices = [[-50, -400], [W + 50, -400], [W + 50, 120], [-50, 120]]; sh.closed = true;
  m.property("ADBE Mask Shape").setValue(sh); m.property("ADBE Mask Feather").setValue([0, 150]);
  grain(c, 2);
}

// 21  Street parking — board 06's plan: grid paper, rounded-square blocks, one orange path. Monday's location
//     is a dot in the middle block, the curbs are dashed (street parking), and the orange line is the crew
//     still circling the block. Caption in board 05's form: small label over one line.
function b21_parking() {
  var c = board("BOARD 21 — Street parking (Monday)", "21_street-parking");
  bg(c, P.plan, "BG plan");
  grid40(c, P.ink, 6);
  var cx = 1120, cy = 490, bw = 560, bh = 380, st = 136, r = 40;
  var bx = [cx - bw / 2 - st - bw, cx - bw / 2, cx + bw / 2 + st], by = [cy - bh / 2 - st - bh, cy - bh / 2, cy + bh / 2 + st];
  var blocks = shapeLayer(c, "BLOCKS");
  for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) {
    if (i == 0 && j == 2) continue;                        // an open lot bottom left: the caption sits there
    if (i == 1 && j == 1) continue;
    var g = grp(blocks, "block " + i + j); rectPath(g, bx[i], by[j], bw, bh, r); addStroke(g, P.ink, 2, 30);
  }
  var mid = shapeLayer(c, "BLOCK — Monday's location"), gm = grp(mid, "block");
  rectPath(gm, bx[1], by[1], bw, bh, r); addStroke(gm, P.ink, 2, 85);
  // curbs: dashed = street parking, all four sides of the block
  var curb = shapeLayer(c, "CURBS — street parking"), o = 16;
  var x0 = bx[1] - o, x1 = bx[1] + bw + o, y0 = by[1] - o, y1 = by[1] + bh + o;
  var sides = [[[x0 + r, y0], [x1 - r, y0]], [[x1, y0 + r], [x1, y1 - r]], [[x1 - r, y1], [x0 + r, y1]], [[x0, y1 - r], [x0, y0 + r]]];
  for (var q = 0; q < 4; q++) { var gc = grp(curb, "side " + (q + 1)); pathShape(gc, sides[q], false); addStroke(gc, P.ink, 2, 55, [22, 12]); }
  // the location
  var ring = shapeLayer(c, "LOCATION ring"), gr = grp(ring, "ring"); ellPath(gr, cx, cy + 90, 56); addStroke(gr, P.ink, 1, 60, [4, 5]);
  dot(c, cx, cy + 90, 16, P.ink, "LOCATION dot");
  // the crew, circling: one lap in the street around the block, the head is the dot
  var lap = shapeLayer(c, "CREW — circling the block"), gl = grp(lap, "lap");
  roundRectPath(gl, bx[1] - st / 2, by[1] - st / 2, bx[1] + bw + st / 2, by[1] + bh + st / 2, r + st / 2).name = "street";
  var tr = addTrim(gl); tr.property("ADBE Vector Trim Start").setValue(8); tr.property("ADBE Vector Trim End").setValue(70);
  addStroke(gl, P.signal, 3, 100);
  var head = dot(c, 0, 0, 16, P.signal, "CREW — dot");
  head.property("ADBE Transform Group").property("ADBE Position").expression =
    'var L = thisComp.layer("CREW — circling the block"); L.toComp(L.content("lap").content("street").path.pointOnPath(0.70));';
  // caption (board 05's form)
  T(c, "Monday", {font: F.reg, size: 28, color: P.grey, x: M, y: H - M - 104, tracking: 0, name: "LABEL"});
  T(c, "Street parking only.", {font: F.med, size: 72, color: P.ink, x: M - 4, y: H - M, tracking: -30, name: "CAPTION"});
  grain(c, 2);
}

// 22  Handoff — ref 20 (Wove): a numbered arc on the left, the selected number large, its line beside it.
//     The three steps are the script's own: Uploaded. Link sent. Opened by the editor. The third one ticks.
//     The dial turns one step per line; the orange dot is the step being done.
function b22_handoff() {
  var c = board("BOARD 22 — Handoff", "22_handoff");
  bg(c, P.list, "BG");
  var cx = -260, cy = 540, r = 980, step = 16, sel = 2;
  var steps = ["Uploaded.", "Link sent.", "Opened by the editor."];
  var arc = shapeLayer(c, "DIAL arc"), ga = grp(arc, "arc"); ellPath(ga, cx, cy, 2 * r); addStroke(ga, P.ink, 1.5, 22);
  var dial = c.layers.addNull(DUR); dial.name = "DIAL"; dial.label = 11;
  dial.property("ADBE Transform Group").property("ADBE Anchor Point").setValue([0, 0, 0]);
  dial.property("ADBE Transform Group").property("ADBE Position").setValue([cx, cy, 0]);
  var ticks = shapeLayer(c, "DIAL ticks"), gt = grp(ticks, "minor");
  for (var a = -60; a <= 100; a += 4) {
    var rad = a * Math.PI / 180, big = (a % step == 0 && a >= 0 && a <= 2 * step);
    ellPath(gt, cx + r * Math.cos(rad), cy + r * Math.sin(rad), big ? 10 : 4);
  }
  addFill(gt, P.ink, 35);
  // rotate the whole dial so step `sel` sits at 3 o'clock
  var rot = -sel * step;
  ticks.property("ADBE Transform Group").property("ADBE Anchor Point").setValue([cx, cy]);
  ticks.property("ADBE Transform Group").property("ADBE Position").setValue([cx, cy]);
  ticks.property("ADBE Transform Group").property("ADBE Rotate Z").setValue(rot);
  for (var i = 0; i < 3; i++) {
    var ang = i * step + rot, rr = ang * Math.PI / 180, k = Math.max(0, 1 - Math.abs(ang) / 14);
    var n = T(c, "0" + (i + 1), {font: F.mono, size: 120, color: k > 0.5 ? P.ink : P.grey, x: 0, y: 0, tracking: 0, name: "STEP 0" + (i + 1) + " number"});
    centreAnchor(n);
    n.property("ADBE Transform Group").property("ADBE Position").setValue([cx + (r + 120) * Math.cos(rr), cy + (r + 120) * Math.sin(rr)]);
    n.property("ADBE Transform Group").property("ADBE Rotate Z").setValue(ang);
    var sc = 42 + 58 * k; n.property("ADBE Transform Group").property("ADBE Scale").setValue([sc, sc]);
    n.property("ADBE Transform Group").property("ADBE Opacity").setValue(45 + 55 * k);
    if (k > 0.5) {
      var lb = T(c, "[●] " + steps[i], {font: F.mono, size: 36, color: P.ink, x: 0, y: 0, tracking: 0, name: "STEP 0" + (i + 1) + " line"});
      var lr = lb.sourceRectAtTime(0, false);
      lb.property("ADBE Transform Group").property("ADBE Anchor Point").setValue([0, lr.top + lr.height / 2]);
      lb.property("ADBE Transform Group").property("ADBE Position").setValue([cx + (r + 236) * Math.cos(rr), cy + (r + 236) * Math.sin(rr)]);
    }
  }
  dot(c, cx + r, cy, 18, P.signal, "POINTER — the step being done");
  T(c, "Marcos Rocha  →  Edit team", {font: F.reg, size: 30, color: P.grey, x: cx + r + 236, y: H - M, tracking: -10, name: "ROUTE"});
  grain(c, 2);
}

// 23  Paperwork — "Crew invoices, payroll, and that final number." Set as a column addition (ref 15's big
//     Helvetica column): the two things he names are the lines being added, the rule closes them, and the
//     total line holds the words, not a figure (no budgets on screen). The orange double rule is the
//     accountant's mark for a closed total: the one accent on the board.
function b23_paperwork() {
  var c = board("BOARD 23 — Paperwork adds up", "23_paperwork");
  bg(c, P.list, "BG");
  var s = 136, tk = -30, cap = 0.72 * s;
  function L(str, col, font, nm) { return T(c, str, {font: font || F.med, size: s, color: col, x: 0, y: 0, tracking: tk, name: nm}); }
  var l1 = L("Crew invoices", P.grey, 0, "ADD 1 — crew invoices");
  var l2 = L("Payroll", P.grey, 0, "ADD 2 — payroll");
  var l3 = L("Final number.", P.ink, 0, "TOTAL — final number");
  var pl = L("+", P.grey, F.reg, "ADD — plus");
  var w = Math.max(width(l1), width(l2), width(l3)), pw = width(pl), gap = Math.round(0.30 * s);
  var x0 = Math.round((W - (w + pw + gap)) / 2 + pw + gap);           // the column; the plus hangs left of it
  var b2off = Math.round(1.30 * s), ruleOff = Math.round(0.42 * s), b3off = Math.round(0.36 * s + cap), dbl = Math.round(0.34 * s), dgap = 12;
  var hgt = cap + b2off + ruleOff + b3off + dbl + dgap;
  var b1 = Math.round((H - hgt) / 2 + cap - 12);
  var b2 = b1 + b2off, ry = b2 + ruleOff, b3 = ry + b3off, d1 = b3 + dbl, d2 = d1 + dgap;
  function at(l, x, y) { l.property("ADBE Transform Group").property("ADBE Position").setValue([x, y]); }
  at(l1, x0, b1); at(l2, x0, b2); at(l3, x0, b3); at(pl, x0 - gap - pw, b2);
  hairline(c, [x0, ry], [x0 + w, ry], P.ink, 3, 100, undefined, undefined, "RULE — sum");
  hairline(c, [x0, d1], [x0 + w, d1], P.signal, 3, 100, undefined, undefined, "RULE — total, double 1");
  hairline(c, [x0, d2], [x0 + w, d2], P.signal, 3, 100, undefined, undefined, "RULE — total, double 2");
  log("23: column x " + x0 + " w " + Math.round(w) + ", plus w " + Math.round(pw) + ", baselines " + b1 + "/" + b2 + "/" + b3 + ", rules " + ry + "/" + d1 + "/" + d2);
  grain(c, 2);
}

// 24  Call sheet — "It should all magically unfold before them. Location, meals, clients, what to shoot, how
//     to shoot it." The frame is the sheet, z-folded into five panels, one per thing he lists. No card, no
//     header, no rules: the folds are drawn with paper tone only (lit faces, shaded faces, a bright mountain
//     crease, a dark valley crease). The words step down the sheet in the order he says them. In the scene
//     it arrives folded and opens one panel per word.
function b24_callSheet() {
  var c = board("BOARD 24 — It unfolds before them", "24_call-sheet");
  bg(c, P.desk, "BG desk");
  var items = ["Location", "Meals", "Clients", "What to\rshoot", "How to\rshoot it"];
  // each word sits one step lower than the last, in the order he says them: the sheet reads top-left to
  // bottom-right as it opens
  var n = items.length, pw = W / n, s = 80, pad = 44, cap = Math.round(0.72 * s), lead = Math.round(1.08 * s);
  var y0 = M + cap, yN = H - M - lead, step = (yN - y0) / (n - 1);
  var lit = [hex("#EDECE9"), hex("#F4F4F2")], shade = [hex("#E8E7E3"), hex("#DFDDD9")];
  for (var i = 0; i < n; i++) {
    var x = i * pw, face = (i % 2 == 0), nm = items[i].replace("\r", " ");
    var p = c.layers.addSolid(P.list, "PANEL " + (i + 1) + " — " + nm, Math.round(pw), H, 1, DUR);
    p.property("ADBE Transform Group").property("ADBE Position").setValue([x + pw / 2, H / 2]);
    var rp = p.property("ADBE Effect Parade").addProperty("ADBE Ramp");
    rp.property("ADBE Ramp-0001").setValue([0, H / 2]);
    rp.property("ADBE Ramp-0002").setValue(face ? lit[0] : shade[0]);
    rp.property("ADBE Ramp-0003").setValue([pw, H / 2]);
    rp.property("ADBE Ramp-0004").setValue(face ? lit[1] : shade[1]);
    var t = T(c, items[i], {font: F.med, size: s, color: P.ink, x: x + pad, y: Math.round(y0 + i * step), tracking: -20, leading: lead, name: "WORD " + (i + 1) + " — " + nm});
    log("24: " + nm + " width " + Math.round(t.sourceRectAtTime(1, false).width) + " of " + Math.round(pw - 2 * pad));
  }
  for (var k = 1; k < n; k++) {
    var peak = (k % 2 == 1);
    hairline(c, [k * pw, 0], [k * pw, H], peak ? hex("#FFFFFF") : P.ink, 1, peak ? 80 : 12, undefined, undefined, "CREASE " + k + (peak ? " — mountain" : " — valley"));
  }
  grain(c, 2);
}
