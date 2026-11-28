// =====================================================================
// EP1 — DESIGN BOARDS, MINUTE 2 (static, for approval). Same v2 language as design_boards.jsx:
// each board borrows the structure of one client reference; only facts from the script are used.
// Builds into its own folder "00  DESIGN BOARDS (v2) — minute 2" (re-running replaces only that folder).
// Touches no other comp. Nothing is saved. Stills go to AE/boards/_v2_min2/.
//   10  Crew panel (RECREATION)  — ref 17 "Aeonik Fono" smart-home panel: two day cards, a crew table with toggles
//   11  match.                   — ref 22 "reformr": tilted dashed grid, two frames, one heavy wordmark. No other text.
// Text rule (user, minute 2): no decorative or extra labels; only what the viewer needs to read the board.
//   H4  Hook (Prism)             — same system as H1–H3
//   12  Calendar, the week before — same Dieter Rams calendar as board 04, focus moved to Oct 5–11
// =====================================================================
$.evalFile(new File("<project>"));
W = 1920; H = 1080; M = 96; CW = 1920; CH = 1080; FPS = 24;
var OUT = ROOT + "AE/boards/_v2_min2/";
var BOARD_FOLDER = "00  DESIGN BOARDS (v2) — minute 2";
var P = {
  paper: hex("#E7E5E0"), ink: hex("#141413"), grey: hex("#8B8A85"), ring: hex("#C9C6BF"),
  signal: hex("#F26A1F"), chalk: hex("#EDEBE6"),
  sage: hex("#E6EAE3"),          // ref 17 ground
  canvas: hex("#E8E8E6")         // ref 22 ground
};
var F = {
  reg: "HelveticaNowDisplay-Regular", med: "HelveticaNowDisplay-Medium", bold: "HelveticaNowDisplay-Bold",
  black: "HelveticaNowDisplay-Black", mono: "AzeretMono-Regular", monoMed: "AzeretMono-Medium"
};
var DUR = 5, FOLDER, AROLL, BOARDS = [];
var LOGF = new File(ROOT + "AE/scripts/boards_m2_log.txt");
LOGF.open("w"); LOGF.close();
log = function (s) { LOGF.open("a"); LOGF.encoding = "UTF-8"; LOGF.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); LOGF.close(); };

(function () {
  var hasUI = false;
  try { hasUI = (app.activeViewer != null) || (app.project.activeItem != null); } catch (e0) {}
  if (!hasUI) { log("skipped: no open viewer (not the user's window)"); return; }
  app.beginSuppressDialogs();
  app.beginUndoGroup("EP1 design boards — minute 2");
  try { build(); } catch (err) { var m = "?"; try { m = "line " + String(err.line) + ": " + String(err.message); } catch (x) {} log("FATAL " + m); }
  app.endUndoGroup();
  app.endSuppressDialogs(false);
})();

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
  var c = app.project.items.addComp(name, W, H, 1, DUR, FPS);
  c.parentFolder = FOLDER;
  BOARDS.push({comp: c, file: file});
  log("build " + name);
  return c;
}
function outline(c, x, y, w, h, r, color, sw, name, dash) {
  var l = shapeLayer(c, name); var g = grp(l, "box");
  rectPath(g, x, y, w, h, r); addStroke(g, color, sw, 100, dash);
  return l;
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

function build() {
  for (var i = app.project.numItems; i >= 1; i--) {
    var it = app.project.item(i);
    if (it instanceof FolderItem && it.name == BOARD_FOLDER) it.remove();
  }
  for (var j = app.project.numItems; j >= 1; j--) {   // solids left over from an earlier, interrupted run of this script
    var s0 = app.project.item(j);
    if (s0 instanceof FootageItem && s0.mainSource instanceof SolidSource && s0.usedIn.length == 0 && /^BG (sage|canvas)$/.test(s0.name)) s0.remove();
  }
  var before = {};
  for (var k = 1; k <= app.project.numItems; k++) before[app.project.item(k).id] = 1;
  FOLDER = folder(BOARD_FOLDER);
  for (var a = 1; a <= app.project.numItems; a++) {
    var f = app.project.item(a);
    if (f instanceof FootageItem && f.file && f.file.name == "20261016_FX30524.MP4") { AROLL = f; break; }
  }
  b10_crew();
  b11_match();
  bH4_hook();
  b12_weekBefore();
  var SOL = folder("solids", FOLDER);
  for (var n = 1; n <= app.project.numItems; n++) {
    var s = app.project.item(n);
    if (!before[s.id] && s instanceof FootageItem && s.mainSource instanceof SolidSource) s.parentFolder = SOL;
  }
  new Folder(OUT).create();
  for (var b = 0; b < BOARDS.length; b++) BOARDS[b].comp.saveFrameToPng(1, new File(OUT + BOARDS[b].file + ".png"));
  log("OK " + BOARDS.length + " boards, stills in " + OUT + " (not saved)");
}

// 10  Crew panel — ref 17: phone-panel outline, big title, two rounded cards with label/value pairs
//     ("TIMER ON OFF" becomes "BTS ON OFF"), then a ruled table with ON/OFF toggles. RECREATION.
function b10_crew() {
  var c = board("BOARD 10 — Crew panel (recreation)", "10_crew-panel");
  bg(c, P.sage, "BG sage");
  var X0 = 64, X1 = 1856, L = 128, R = 1792;
  outline(c, X0, 44, X1 - X0, 1140, 76, P.ink, 2, "PANEL outline");
  T(c, "RECREATION", {font: F.mono, size: 22, color: P.ink, x: R, y: 126, tracking: 100, just: "R", name: "TOP recreation"});
  var title = T(c, "Same lead", {font: F.reg, size: 96, color: P.ink, x: L - 4, y: 248, tracking: -10, name: "TITLE"});
  var tr0 = title.sourceRectAtTime(1, false);
  dot(c, L - 4 + tr0.left + tr0.width + 18, 248 - 9, 18, P.signal, "TITLE stop");   // the orange full stop, as on "match."

  // two cards: the day and the job top-left, how many people on set bottom-right
  var cy = 292, ch = 240, cw = 816, gap = 32;
  var cards = [
    {x: L, day: "MONDAY", sub: "CEO interview", onset: "03", nm: "MON"},
    {x: L + cw + gap, day: "TUESDAY", sub: "3 pickup interviews", onset: "02", nm: "TUE"}
  ];
  for (var i = 0; i < cards.length; i++) {
    var k = cards[i], x = k.x;
    outline(c, x, cy, cw, ch, 48, P.ink, 2, "CARD " + k.nm);
    T(c, k.day, {font: F.med, size: 30, color: P.ink, x: x + 44, y: cy + 70, tracking: 20, name: "CARD " + k.nm + " day"});
    T(c, k.sub, {font: F.reg, size: 28, color: P.grey, x: x + 44, y: cy + 110, tracking: 0, name: "CARD " + k.nm + " scope"});
    T(c, "ON SET", {font: F.mono, size: 22, color: P.ink, x: x + 44, y: cy + ch - 44, tracking: 40, name: "CARD " + k.nm + " label"});
    T(c, k.onset, {font: F.med, size: 150, color: P.ink, x: x + cw - 44, y: cy + ch - 40, tracking: -30, just: "R", name: "CARD " + k.nm + " count"});
  }

  // table: names and roles (crew get credited), a toggle per day
  var ty = 632, rh = 86, tx1 = 1508, tx2 = 1668;
  T(c, "MON", {font: F.monoMed, size: 24, color: P.ink, x: tx1 + 52, y: ty - 22, tracking: 40, just: "C", name: "TABLE head MON"});
  T(c, "TUE", {font: F.monoMed, size: 24, color: P.ink, x: tx2 + 52, y: ty - 22, tracking: 40, just: "C", name: "TABLE head TUE"});
  var rows = [
    ["MARCOS ROCHA", "DP · SET LEAD", true, true, true],
    ["JENNIFER GONZALEZ-ARIAS", "SECOND CAMERA", true, false, false],
    ["MORGAN ELLIS", "BEHIND THE SCENES", true, false, false],
    ["ERIKA STAUD", "SECOND CAMERA · LIGHTS", false, true, false]
  ];
  for (var r = 0; r <= rows.length; r++) hairline(c, [L, ty + r * rh], [R, ty + r * rh], P.ink, 1.5, 100, undefined, undefined, "TABLE rule " + r);
  for (r = 0; r < rows.length; r++) {
    var w = rows[r], yb = ty + r * rh + 54, fnt = w[4] ? F.monoMed : F.mono;
    T(c, w[0], {font: fnt, size: 28, color: P.ink, x: L, y: yb, tracking: 0, name: "ROW " + (r + 1) + " name"});
    T(c, w[1], {font: fnt, size: 28, color: P.ink, x: 720, y: yb, tracking: 0, name: "ROW " + (r + 1) + " role"});
    toggle(c, tx1, ty + r * rh + 19, w[2], "ROW " + (r + 1) + " MON");
    toggle(c, tx2, ty + r * rh + 19, w[3], "ROW " + (r + 1) + " TUE");
  }
  grain(c, 2);
  // ON: filled track, knob right. OFF: outline track, knob left. Shape and position carry the state, not colour.
  function toggle(c2, x, y, isOn, nm) {
    var l = shapeLayer(c2, "TOGGLE " + nm + (isOn ? " ON" : " OFF"));
    // knob first: the first group in a shape layer draws on top
    var gk = grp(l, "knob"); ellPath(gk, isOn ? x + 104 - 24 : x + 24, y + 24, isOn ? 38 : 32); addFill(gk, isOn ? P.sage : P.ink);
    var gp = grp(l, "track");
    if (isOn) { rectPath(gp, x, y, 104, 48, 24); addFill(gp, P.ink); }
    else { rectPath(gp, x + 1, y + 1, 102, 46, 23); addStroke(gp, P.ink, 2, 100); }
  }
}

// 11  match. — ref 22: canvas paper, tilted dashed grid, one heavy wordmark with small mono tags around it,
//     short mono caps blocks in the open cells. Two 16:9 frames (last month / Tuesday) sit behind the word.
function b11_match() {
  var c = board("BOARD 11 — Match (pickup)", "11_match");
  bg(c, P.canvas, "BG canvas");
  var tilt = c.layers.addNull(); tilt.name = "TILT"; tilt.label = 11;
  tr(tilt).property("ADBE Anchor Point").setValue([W / 2, H / 2, 0]); pos(tilt).setValue([W / 2, H / 2]);
  var kids = [];
  var grid = shapeLayer(c, "GRID dashed");
  var gv = grp(grid, "v"); pathShape(gv, [[-360, -400], [-360, 1500]], false); addStroke(gv, P.ink, 1, 28, [3, 6]);
  var rv = vecs(gv).addProperty("ADBE Vector Filter - Repeater"); rv.property("ADBE Vector Repeater Copies").setValue(19);
  rv.property("ADBE Vector Repeater Transform").property("ADBE Vector Repeater Position").setValue([152, 0]);
  var gh = grp(grid, "h"); pathShape(gh, [[-400, -310], [2320, -310]], false); addStroke(gh, P.ink, 1, 28, [3, 6]);
  var rh = vecs(gh).addProperty("ADBE Vector Filter - Repeater"); rh.property("ADBE Vector Repeater Copies").setValue(13);
  rh.property("ADBE Vector Repeater Transform").property("ADBE Vector Repeater Position").setValue([0, 152]);
  kids.push(grid);
  // the two frames: last month (dashed) and Tuesday (solid), a hair out of register
  var fw = 880, fh = 495, fx = W / 2 - fw / 2, fy = 548 - fh / 2;
  kids.push(outline(c, fx - 26, fy - 18, fw, fh, 0, P.ink, 1.5, "FRAME last month (dashed)", [6, 6]));
  kids.push(outline(c, fx, fy, fw, fh, 0, P.ink, 1.5, "FRAME Tuesday"));
  var word = T(c, "match", {font: F.black, size: 250, color: P.ink, x: W / 2 - 24, y: 630, tracking: -40, just: "C", name: "WORDMARK"});
  var r = word.sourceRectAtTime(1, false);
  var stop = dot(c, W / 2 - 24 + r.left + r.width + 30, 630 - 18, 38, P.signal, "WORDMARK stop");
  kids.push(word, stop);
  for (var i = 0; i < kids.length; i++) kids[i].parent = tilt;
  tr(tilt).property("ADBE Rotate Z").setValue(-3.5);
  grain(c, 7);
}

// H4  Hook — Prism, same as H1–H3: heavy white caps in Difference across the chest, small words above and below
function bH4_hook() {
  var c = board("BOARD H4 — Hook (Prism)", "H4_hook");
  arollPlate(c, 187.0, 62);          // the script asks for a punch-in on this line: preview at that framing
  var cy = 712;
  var b = T(c, "A DECISION", {font: F.black, size: 196, color: [1, 1, 1], x: W / 2, y: cy, tracking: -20, just: "C", name: "BIG — A DECISION"});
  var r = b.sourceRectAtTime(1, false);
  var k = Math.min(1, (W - 2 * M) / r.width);
  if (k < 1) scl(b).setValue([k * 100, k * 100, 100]);
  b.blendingMode = BlendingMode.DIFFERENCE;
  var top = cy + r.top * k, bottom = cy + (r.top + r.height) * k;
  var s1 = T(c, "lean is", {font: F.med, size: 40, color: [1, 1, 1], x: W / 2, y: top - 24, tracking: -10, just: "C", name: "SMALL — lean is"}); s1.blendingMode = BlendingMode.DIFFERENCE;
  var s2 = T(c, "not a budget problem.", {font: F.med, size: 40, color: [1, 1, 1], x: W / 2, y: bottom + 58, tracking: -10, just: "C", name: "SMALL — not a budget problem"}); s2.blendingMode = BlendingMode.DIFFERENCE;
}

// 12  Calendar, the week before — board 04 again; the week of Oct 5–11 is ringed, the shoot days stay orange
function b12_weekBefore() {
  var c = board("BOARD 12 — Calendar (the week before)", "12_week-before");
  bg(c, P.paper, "BG paper");
  var L = 176;
  var num = T(c, "5–11", {font: F.bold, size: 250, color: P.ink, x: L - 12, y: 470, tracking: -30, name: "DATE"});
  var right = L - 12 + width(num);
  T(c, "OCTOBER", {font: F.reg, size: 52, color: P.ink, x: L, y: 604, tracking: 10, name: "MONTH"});
  T(c, "2026", {font: F.reg, size: 52, color: P.grey, x: L, y: 668, tracking: 10, name: "YEAR"});
  T(c, "Mon — Sun", {font: F.reg, size: 52, color: P.ink, x: Math.max(right, L + 470), y: 668, tracking: 0, just: "R", name: "WEEKDAYS"});
  var d = 72, pitch = 92, gx = 1100, gy = 330;
  T(c, "THE WEEK BEFORE", {font: F.reg, size: 20, color: P.grey, x: L, y: gy + 4 * pitch + d, tracking: 260, name: "PLACE"});
  var days = ["M", "T", "W", "T", "F", "S", "S"];
  for (var k = 0; k < 7; k++) T(c, days[k], {font: F.reg, size: 24, color: P.grey, x: gx + k * pitch + d / 2, y: gy - 30, just: "C", name: "DAY " + (k + 1) + " " + days[k]});
  var done = shapeLayer(c, "DOTS before (1–11)"), shoot = shapeLayer(c, "DOTS shoot days (12–13)"), after = shapeLayer(c, "DOTS after (14–31)");
  var gd = grp(done, "d"), gs = grp(shoot, "s"), ga = grp(after, "a");
  for (var day = 1; day <= 31; day++) {           // Oct 1 2026 is a Thursday, so Oct 5 is a Monday
    var idx = day + 2, col = idx % 7, row = Math.floor(idx / 7);
    var cx = gx + col * pitch + d / 2, cy = gy + row * pitch + d / 2;
    if (day < 12) ellPath(gd, cx, cy, d);
    else if (day <= 13) ellPath(gs, cx, cy, d);
    else ellPath(ga, cx, cy, d - 3);
  }
  addFill(gd, P.ink); addFill(gs, P.signal); addStroke(ga, P.ring, 3, 100);
  // ring around the week of Oct 5–11 (row 1)
  var pad = 14, rowY = gy + pitch - pad;
  var wk = shapeLayer(c, "WEEK BEFORE ring"); var gw = grp(wk, "ring");
  rectPath(gw, gx - pad, rowY, 6 * pitch + d + 2 * pad, d + 2 * pad, (d + 2 * pad) / 2);
  addStroke(gw, P.signal, 3, 100);
  grain(c, 2.5);
}
