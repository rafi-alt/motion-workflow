// =====================================================================
// EP1 — DESIGN BOARDS, MINUTE 3 · REDO (static, for approval).
// The first pass read as generic kinetic type and placeholder UI. This pass follows the method that
// got v2 approved: every board borrows the structure of ONE client reference and shows only facts
// from the script / source notes. The ad gets one object that runs through it (a product surface on
// paper), and orange keeps one meaning inside the ad: the line people miss, and what it costs.
//   13  Lower third        — board 01 (minute-1 status line): dot + caps, no pill
//   14  Budget / missed    — host board 15 (IWC spec sheet) + Dayrate ref 19 (dot-matrix money)
//   15  Calculator         — Dayrate refs 16/17 (Aeonik panel cards, segmented control, toggle) beside the recording
//   16  Refund             — host refs 32 + 36 (type + caret in a single input pill) + Dayrate ref 18 (segment meter)
//   17  End card           — board 05 ("Distance / 2,500 mi.") + host ref 33 (address bar)
//   18  Chapter 03         — your chapter card, new title
//   19  Four things        — board 08 (mono [•] list) + host ref 21 (TODAY marker column), RECREATION
// Builds into "00  DESIGN BOARDS (v2) — minute 3 (redo)". Touches nothing else. Nothing is saved.
// Stills: AE/boards/_v2_min3_redo/.
// =====================================================================
$.evalFile(new File("<project>"));
W = 1920; H = 1080; M = 96; CW = 1920; CH = 1080; FPS = 24;
var OUT = ROOT + "AE/boards/_v2_min3_redo/";
var BOARD_FOLDER = "00  DESIGN BOARDS (v2) — minute 3 (redo)";
var P = {
  paper: hex("#E7E5E0"), card: hex("#EFEDE9"), ink: hex("#141413"), grey: hex("#8B8A85"),
  ring: hex("#C9C6BF"), signal: hex("#F26A1F"), charcoal: hex("#1E1D1D"), cell: hex("#2C2B2A"),
  chalk: hex("#EDEBE6"), list: hex("#F2F2F1")
};
var F = {
  reg: "HelveticaNowDisplay-Regular", med: "HelveticaNowDisplay-Medium", bold: "HelveticaNowDisplay-Bold",
  black: "HelveticaNowDisplay-Black", mono: "AzeretMono-Regular", monoMed: "AzeretMono-Medium"
};
var DUR = 5, FOLDER, AROLL, BOARDS = [];
var LOGF = new File(ROOT + "AE/scripts/boards_m3b_log.txt");
LOGF.open("w"); LOGF.close();
log = function (s) { LOGF.open("a"); LOGF.encoding = "UTF-8"; LOGF.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); LOGF.close(); };

(function () {
  var hasUI = false;
  try { hasUI = (app.activeViewer != null) || (app.project.activeItem != null); } catch (e0) {}
  if (!hasUI) { log("skipped: no open viewer (not the user's window)"); return; }
  app.beginSuppressDialogs();
  app.beginUndoGroup("EP1 design boards — minute 3 (redo)");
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
function outline(c, x, y, w, h, r, color, sw, name, opacity, dash) {
  var l = shapeLayer(c, name); var g = grp(l, "box");
  rectPath(g, x, y, w, h, r); addStroke(g, color, sw, opacity === undefined ? 100 : opacity, dash);
  return l;
}
function softShadow(l) {                                   // the call-sheet card's shadow (board 07)
  var sh = l.property("ADBE Effect Parade").addProperty("ADBE Drop Shadow");
  sh.property("ADBE Drop Shadow-0002").setValue(18); sh.property("ADBE Drop Shadow-0003").setValue(180);
  sh.property("ADBE Drop Shadow-0004").setValue(14); sh.property("ADBE Drop Shadow-0005").setValue(60);
}
function bottomScrim(c, h, op) {                           // board 01's scrim
  var s = c.layers.addSolid([0, 0, 0], "SCRIM bottom", W, H, 1, DUR);
  var m = s.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
  var sh = new Shape(); sh.vertices = [[-200, H - h], [W + 200, H - h], [W + 200, H + 200], [-200, H + 200]]; sh.closed = true;
  m.property("ADBE Mask Shape").setValue(sh);
  m.property("ADBE Mask Feather").setValue([0, h * 0.9]);
  opa(s).setValue(op);
  return s;
}
function arollPlate(c, srcSec, scale) {
  var L = c.layers.add(AROLL);
  L.name = "A-ROLL @ " + srcSec + "s"; L.startTime = -srcSec + 1; L.audioEnabled = false;
  scl(L).setValue([scale || 50, scale || 50, 100]); pos(L).setValue([W / 2, H / 2]);
  var fx = L.property("ADBE Effect Parade");
  var lv = fx.addProperty("ADBE Easy Levels2");
  lv.property("ADBE Easy Levels2-0003").setValue(0.25); lv.property("ADBE Easy Levels2-0004").setValue(0.79); lv.property("ADBE Easy Levels2-0005").setValue(0.92);
  var lu = fx.addProperty("ADBE Lumetri");
  var v = {"ADBE Lumetri-0012": 20, "ADBE Lumetri-0013": -14, "ADBE Lumetri-0016": -14, "ADBE Lumetri-0020": 118,
           "ADBE Lumetri-0007": 9, "ADBE Lumetri-0008": -5, "ADBE Lumetri-0051": -1.4, "ADBE Lumetri-0052": 42, "ADBE Lumetri-0054": 72};
  for (var k in v) try { lu.property(k).setValue(v[k]); } catch (e) {}
  return L;
}
function findComp(name) {
  for (var i = 1; i <= app.project.numItems; i++) { var it = app.project.item(i); if (it instanceof CompItem && it.name == name) return it; }
  return null;
}
function setText(layer, s) {
  var p = layer.property("ADBE Text Properties").property("ADBE Text Document");
  var td = p.value; td.text = s; p.setValue(td);
}
function outlineText(layer, color, w) {                    // stroke only, no fill: a line that isn't there
  var p = layer.property("ADBE Text Properties").property("ADBE Text Document");
  var td = p.value; td.applyFill = false; td.applyStroke = true; td.strokeColor = color; td.strokeWidth = w; p.setValue(td);
}
// ON: filled track, knob right. OFF: outline track, knob left (board 10's toggle).
function toggle(c, x, y, isOn, nm, knob) {
  var l = shapeLayer(c, "TOGGLE " + nm + (isOn ? " ON" : " OFF"));
  var gk = grp(l, "knob"); ellPath(gk, isOn ? x + 104 - 24 : x + 24, y + 24, isOn ? 38 : 32); addFill(gk, isOn ? knob : P.ink);
  var gp = grp(l, "track");
  if (isOn) { rectPath(gp, x, y, 104, 48, 24); addFill(gp, P.ink); }
  else { rectPath(gp, x + 1, y + 1, 102, 46, 23); addStroke(gp, P.ink, 2, 100); }
  return l;
}
function rnd(i) { var s = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); }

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
  b13_lowerThird();
  b14_budget();
  b15_calculator();
  b16_refund();
  b17_endCard();
  b18_chapter();
  b19_checklist();
  var SOL = folder("solids", FOLDER);
  for (var n = 1; n <= app.project.numItems; n++) {
    var s = app.project.item(n);
    if (!before[s.id] && s instanceof FootageItem && s.mainSource instanceof SolidSource) s.parentFolder = SOL;
  }
  new Folder(OUT).create();
  for (var b = 0; b < BOARDS.length; b++) BOARDS[b].comp.saveFrameToPng(BOARDS[b].at, new File(OUT + BOARDS[b].file + ".png"));
  log("OK " + BOARDS.length + " boards, stills in " + OUT + " (not saved)");
}

// 13  Lower third — the minute-1 status line, unchanged in form: orange dot, caps, then the address in mono.
function b13_lowerThird() {
  var c = board("BOARD 13 — Lower third · Dayrate", "13_lower-third");
  arollPlate(c, 208.2, 50);
  bottomScrim(c, 320, 40);
  dot(c, M + 7, H - M - 7, 14, P.signal, "DOT signal");
  var nm = T(c, "DAYRATE", {font: F.med, size: 20, color: P.chalk, x: M + 30, y: H - M, tracking: 120, name: "NAME"});
  var dx = M + 30 + width(nm) + 22;
  hairline(c, [dx, H - M - 17], [dx, H - M + 3], P.chalk, 1, 45, undefined, undefined, "DIVIDER");
  T(c, "dayrate.video", {font: F.mono, size: 20, color: P.chalk, x: dx + 22, y: H - M, tracking: 0, opacity: 80, name: "ADDRESS"});
  grain(c, 2);
}

// 14  Budget — host board 15 (IWC spec sheet): a grey heading, then the lines big and tight, each with a
//     tick and a hairline. PAYROLL is the missed line: outlined, not filled. Right: Dayrate ref 19's
//     dot-matrix money as TAKE-HOME; the missed line's share drops out of it in orange.
function b14_budget() {
  var c = board("BOARD 14 — Budget · one line missed", "14_budget");
  bg(c, P.paper, "BG paper");
  var L = 176, end = 1100, s = 104, lead = 112, y0 = 300;
  T(c, "Budget", {font: F.med, size: s, color: P.grey, x: L - 4, y: y0, tracking: -20, name: "HEAD budget"});
  var words = ["Crew", "Gear", "Payroll", "Lunch"];
  for (var i = 0; i < words.length; i++) {
    var yb = y0 + (i + 1) * lead, miss = (i == 2);
    var t = T(c, words[i], {font: F.med, size: s, color: P.ink, x: L + 20, y: yb, tracking: -20, name: "LINE " + words[i] + (miss ? " (missed)" : "")});
    if (miss) {
      outlineText(t, P.signal, 2);
      outline(c, L, yb - 74, 4, 78, 0, P.signal, 1.5, "TICK " + words[i] + " (missed)");
    } else fillBox(c, L, yb - 74, 4, 78, 0, P.ink, "TICK " + words[i]);
    hairline(c, [L, yb + 20], [end, yb + 20], P.ink, 1, 28, undefined, undefined, "RULE " + words[i]);
  }
  // take-home: 14 x 11 dots, the last three columns (the missed line's share) in orange, falling out
  var gx = 1196, gyTop = 344, d = 16, pitch = 40, cols = 14, rows = 11;
  T(c, "TAKE-HOME", {font: F.med, size: 18, color: P.ink, x: gx, y: gyTop - 26, tracking: 140, name: "TAKE-HOME label"});
  var held = shapeLayer(c, "TAKE-HOME dots"), gh = grp(held, "kept");
  var gone = shapeLayer(c, "TAKE-HOME dots — out of your pocket"), go = grp(gone, "lost");
  for (var col = 0; col < cols; col++) for (var row = 0; row < rows; row++) {
    var cx = gx + d / 2 + col * pitch, cy = gyTop + d / 2 + row * pitch;
    if (col < cols - 3) { ellPath(gh, cx, cy, d); continue; }
    var k = col - (cols - 3);                               // whole columns drop, the last one furthest
    ellPath(go, cx, cy + [36, 104, 212][k], d);
  }
  addFill(gh, P.ink); addFill(go, P.signal);
  grain(c, 2);
}

// 15  Calculator — the recording sits in a dark product window (Dayrate is a dark-mode app); to its right,
//     Dayrate refs 16/17's panel cards pick up what he says, one card per line of the read. Only script facts:
//     market SF / NYC, a DP at $1,450 a day, meals / payroll / tax added on their own, the client view.
function b15_calculator() {
  var c = board("BOARD 15 — Calculator (recording + cards)", "15_calculator");
  bg(c, P.paper, "BG paper");
  // window
  var wx = 96, wy = 128, ww = 1096, wh = 802, bar = 56;
  var win = fillBox(c, wx, wy, ww, wh, 22, P.charcoal, "WINDOW"); softShadow(win);
  fillBox(c, wx, wy, ww, bar, 22, P.cell, "WINDOW bar");
  fillBox(c, wx, wy + bar - 22, ww, 22, 0, P.cell, "WINDOW bar (square bottom)");
  for (var i = 0; i < 3; i++) dot(c, wx + 32 + i * 22, wy + bar / 2, 12, hex("#4A4947"), "WINDOW light " + (i + 1));
  fillBox(c, wx + ww / 2 - 180, wy + 12, 360, 32, 16, P.charcoal, "WINDOW address field");
  T(c, "dayrate.video", {font: F.mono, size: 18, color: P.chalk, x: wx + ww / 2, y: wy + 34, tracking: 0, just: "C", opacity: 70, name: "WINDOW address"});
  T(c, "SCREEN RECORDING  ·  DEMO JOB", {font: F.mono, size: 18, color: P.chalk, x: wx + ww / 2, y: wy + bar + (wh - bar) / 2 + 6, tracking: 140, just: "C", opacity: 30, name: "RECORDING goes here"});
  // cards
  var cx = 1240, cw = 584, px = cx + 36, pr = cx + cw - 36;
  function card(y, h, nm) { return outline(c, cx, y, cw, h, 32, P.ink, 2, "CARD " + nm); }
  function label(s, x, y, just, nm) { return T(c, s, {font: F.mono, size: 20, color: P.ink, x: x, y: y, tracking: 100, just: just, name: "LABEL " + nm}); }
  // 1 market
  card(128, 160, "market"); label("MARKET", px, 184, "L", "market");
  outline(c, px, 208, 512, 56, 28, P.ink, 2, "MARKET track");
  fillBox(c, px + 4, 212, 252, 48, 24, P.ink, "MARKET thumb (San Francisco)");
  T(c, "San Francisco", {font: F.med, size: 24, color: P.chalk, x: px + 4 + 126, y: 245, tracking: -10, just: "C", name: "MARKET San Francisco"});
  T(c, "New York", {font: F.reg, size: 24, color: P.ink, x: px + 384, y: 245, tracking: -10, just: "C", name: "MARKET New York"});
  // 2 the DP line
  card(312, 210, "DP"); label("DP", px, 368, "L", "DP"); label("PER DAY", pr, 368, "R", "per day");
  T(c, "$1,450", {font: F.reg, size: 140, color: P.ink, x: px - 6, y: 488, tracking: -30, name: "DP rate"});
  // 3 the lines that go in on their own
  card(546, 250, "added"); label("ADDED FOR YOU", px, 602, "L", "added");
  var rows = ["Meals", "Payroll", "Tax"];
  for (var r = 0; r < rows.length; r++) {
    var yl = 624 + r * 52;
    hairline(c, [px, yl], [pr, yl], P.ink, 1, 25, undefined, undefined, "ADDED rule " + (r + 1));
    T(c, rows[r], {font: F.reg, size: 30, color: P.ink, x: px, y: yl + 38, tracking: -10, name: "ADDED " + rows[r]});
    dot(c, pr - 6, yl + 27, 12, rows[r] == "Payroll" ? P.signal : P.ink, "ADDED " + rows[r] + " dot");
  }
  // 4 the client view
  card(820, 110, "client"); T(c, "Client view", {font: F.reg, size: 34, color: P.ink, x: px, y: 887, tracking: -10, name: "CLIENT view"});
  toggle(c, pr - 104, 851, true, "client view", P.card);
  grain(c, 2);
}

// 16  Refund — host refs 36 + 32: one input pill, the word typed behind an orange caret, a send button.
//     Under it Dayrate ref 18's segment meter: thirty days, thirty segments.
function b16_refund() {
  var c = board("BOARD 16 — Refund · 30 days", "16_refund");
  bg(c, P.paper, "BG paper");
  var x = 440, y = 380, w = 1040, h = 160, cy = y + h / 2;
  var pill = fillBox(c, x, y, w, h, h / 2, P.card, "PILL"); softShadow(pill);
  T(c, "SUBJECT", {font: F.mono, size: 20, color: P.grey, x: x + 72, y: cy + 7, tracking: 100, name: "PILL label"});
  var word = T(c, "refund", {font: F.med, size: 88, color: P.ink, x: x + 268, y: cy + 30, tracking: -20, name: "PILL word"});
  fillBox(c, x + 268 + width(word) + 10, cy - 46, 6, 92, 0, P.signal, "CARET");
  var bx = x + w - 84;
  dot(c, bx, cy, 104, P.ink, "SEND button");
  var ar = shapeLayer(c, "SEND arrow"), ga = grp(ar, "a");
  pathShape(ga, [[bx, cy + 20], [bx, cy - 20]], false); pathShape(ga, [[bx - 16, cy - 4], [bx, cy - 20], [bx + 16, cy - 4]], false);
  addStroke(ga, P.chalk, 3.5, 100);
  var mx = x + 16, my = 620, sw = 6, gap = (1008 - 30 * 6) / 29;
  var seg = shapeLayer(c, "DAYS (30)"), gs = grp(seg, "segments");
  for (var i = 0; i < 30; i++) rectPath(gs, mx + i * (sw + gap), my, sw, 56, 2);
  addFill(gs, P.ink);
  T(c, "30 DAYS", {font: F.mono, size: 20, color: P.ink, x: mx, y: my + 108, tracking: 140, name: "DAYS label"});
  grain(c, 2);
}

// 17  End card — board 05's number layout (small label over a big figure, bottom left) and an address bar
//     bottom right on the same baseline; the orange arrow points down to the link.
function b17_endCard() {
  var c = board("BOARD 17 — End card · $49 once", "17_end-card");
  bg(c, P.paper, "BG paper");
  var base = 900;
  T(c, "$49", {font: F.reg, size: 360, color: P.ink, x: 160, y: base, tracking: -40, name: "PRICE"});
  T(c, "Once  ·  No subscription", {font: F.reg, size: 36, color: P.grey, x: 176, y: base - 312, tracking: -10, name: "PRICE terms"});
  var u = T(c, "dayrate.video", {font: F.med, size: 44, color: P.ink, x: 0, y: 0, tracking: -10, name: "ADDRESS"});
  var ur = rect(u), cw = ur.width + 88, right = 1656, cxl = right - cw;
  pos(u).setValue([cxl + 44 - ur.left, base - 44 + 16]);
  outline(c, cxl, base - 88, cw, 88, 44, P.ink, 2, "ADDRESS bar");
  var ar = shapeLayer(c, "ARROW down"), ga = grp(ar, "arrow"), ax = 1712;
  pathShape(ga, [[ax, base - 82], [ax, base - 6]], false); pathShape(ga, [[ax - 22, base - 28], [ax, base - 6], [ax + 22, base - 28]], false);
  addStroke(ga, P.signal, 4, 100);
  grain(c, 2);
}

// 18  Chapter 03 — your chapter card, copied as is; only the title and the index change.
function b18_chapter() {
  var src = findComp("SCN — Chapter 02 · Same lead. Two crews.");
  if (!src) { log("chapter 02 comp not found — board 18 skipped"); return; }
  var c = src.duplicate();
  c.name = "BOARD 18 — Chapter 03 · Four things"; c.parentFolder = FOLDER; c.comment = "";
  for (var i = 1; i <= c.numLayers; i++) {
    var L = c.layer(i);
    if (L.name == "TITLE") setText(L, "FOUR THINGS.\rBEFORE CALL TIME.");
    if (L.name == "INDEX") setText(L, "CHAPTER 03");
  }
  BOARDS.push({comp: c, file: "18_chapter-03", at: 2.6});
  log("build " + c.name);
}

// 19  Four things — board 08's mono list (same size, leading and bracket bullets), with host ref 21's
//     left column that marks today's line: an orange arrow on the line being said. Said = [●] ink; to come = [ ] grey.
function b19_checklist() {
  var c = board("BOARD 19 — Four things (checklist, recreation)", "19_four-things");
  bg(c, P.list, "BG");
  var s = 48, lead = 74, adv = 0.65 * s;
  var x0 = Math.round((W - 39 * adv) / 2), y0 = 330, x1 = x0 + 4 * adv;
  function L(str, x, row, col, nm) { return T(c, str, {font: F.mono, size: s, color: col, x: x, y: y0 + row * lead, tracking: 0, name: nm}); }
  T(c, "RECREATION", {font: F.mono, size: 20, color: P.ink, x: 1744, y: 132, tracking: 100, just: "R", name: "TOP recreation"});
  L("PRE-SHOOT", x0, 0, P.ink, "HEAD");
  L("→", x0, 2, P.signal, "MARKER now");
  L("[●] The money clears first.", x1, 2, P.ink, "ITEM 1 (said)");
  L("Paid in full before call time.", x1 + 4 * adv, 3, P.ink, "ITEM 1 fact");
  L("[ ] Insurance covers the location.", x1, 4, P.grey, "ITEM 2");
  L("[ ] Access and parking.", x1, 5, P.grey, "ITEM 3");
  L("[ ] The call time goes to everyone.", x1, 6, P.grey, "ITEM 4");
  grain(c, 2);
}
