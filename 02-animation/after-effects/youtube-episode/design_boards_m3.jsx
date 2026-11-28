// =====================================================================
// EP1 — DESIGN BOARDS, MINUTE 3 (static, for approval). Same v2 language and the minute-2 palette.
// Builds into its own folder "00  DESIGN BOARDS (v2) — minute 3" (re-running replaces only that folder).
// Touches no other comp. Nothing is saved. Stills go to AE/boards/_v2_min3/.
// The ad read flips to night (ink ground, paper type) so the sponsor break reads as its own segment;
// the story picks up again on paper. Same four colours throughout.
//   13  Lower third · Dayrate | dayrate.video     (script: lower third at the top of the ad)
//   14  One line missed · crew, gear, payroll, lunch
//   15  The calculator · frame for the screen recording (recording still to come; wireframe stands in)
//   16  Refund · 30 days
//   17  End card · $49 once • No subscription • dayrate.video   (script: end card)
//   18  Chapter 03 · Four things. Before call time.   (your chapter card, new title)
//   19  Four things · checklist (RECREATION), line one active
// Text rule: no decorative labels; only what the viewer needs to read the board.
// =====================================================================
$.evalFile(new File("<project>"));
W = 1920; H = 1080; M = 96; CW = 1920; CH = 1080; FPS = 24;
var OUT = ROOT + "AE/boards/_v2_min3/";
var BOARD_FOLDER = "00  DESIGN BOARDS (v2) — minute 3";
var P = {paper: hex("#E7E5E0"), ink: hex("#141413"), grey: hex("#8B8A85"), signal: hex("#F26A1F")};
var F = {
  reg: "HelveticaNowDisplay-Regular", med: "HelveticaNowDisplay-Medium", bold: "HelveticaNowDisplay-Bold",
  black: "HelveticaNowDisplay-Black", mono: "AzeretMono-Regular", monoMed: "AzeretMono-Medium"
};
var DUR = 5, FOLDER, AROLL, BOARDS = [];
var LOGF = new File(ROOT + "AE/scripts/boards_m3_log.txt");
LOGF.open("w"); LOGF.close();
log = function (s) { LOGF.open("a"); LOGF.encoding = "UTF-8"; LOGF.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); LOGF.close(); };

(function () {
  var hasUI = false;
  try { hasUI = (app.activeViewer != null) || (app.project.activeItem != null); } catch (e0) {}
  if (!hasUI) { log("skipped: no open viewer (not the user's window)"); return; }
  app.beginSuppressDialogs();
  app.beginUndoGroup("EP1 design boards — minute 3");
  try { build(); } catch (err) { var m = "?"; try { m = "line " + String(err.line) + ": " + String(err.message); } catch (x) {} log("FATAL " + m); }
  app.endUndoGroup();
  app.endSuppressDialogs(false);
})();

// ---------------------------------------------------------------------
function T(c, s, o) { o.size = o.size || 24; return txt(c, s, o); }
function rect(l) { return l.sourceRectAtTime(1, false); }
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
function outline(c, x, y, w, h, r, color, sw, name, opacity) {
  var l = shapeLayer(c, name); var g = grp(l, "box");
  rectPath(g, x, y, w, h, r); addStroke(g, color, sw, opacity === undefined ? 100 : opacity);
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
function findComp(name) {
  for (var i = 1; i <= app.project.numItems; i++) { var it = app.project.item(i); if (it instanceof CompItem && it.name == name) return it; }
  return null;
}
function setText(layer, s) {
  var p = layer.property("ADBE Text Properties").property("ADBE Text Document");
  var td = p.value; td.text = s; p.setValue(td);
}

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
  b14_missedLine();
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

// 13  Lower third — the sponsor ID sits where the minute-1 lower third sat (bottom left, 96 px in),
//     but as a paper pill: orange dot, name, hairline, address. Ink type on paper, no scrim needed.
function b13_lowerThird() {
  var c = board("BOARD 13 — Lower third · Dayrate", "13_lower-third");
  var plate = arollPlate(c, 208.2, 50);
  var x = 96, y = 966, h = 60;
  var name = T(c, "Dayrate", {font: F.med, size: 28, color: P.ink, x: x + 54, y: y + 40, tracking: -10, name: "LT name"});
  var nr = rect(name), dx = x + 54 + nr.left + nr.width + 22;
  var url = T(c, "dayrate.video", {font: F.mono, size: 22, color: P.ink, x: dx + 22, y: y + 39, tracking: 0, name: "LT url"});
  var ur = rect(url), w = dx + 22 + ur.left + ur.width + 28 - x;
  hairline(c, [dx, y + 18], [dx, y + h - 18], P.ink, 1.5, 40, undefined, undefined, "LT divider");
  dot(c, x + 30, y + h / 2, 12, P.signal, "LT dot");
  fillBox(c, x, y, w, h, h / 2, P.paper, "LT pill").moveBefore(plate);
}

// 14  One line missed — night. Four ledger lines; PAYROLL is the line that slips out, in orange,
//     tipping off its rule. (Payroll is one of the lines he names again as "forgotten".)
function b14_missedLine() {
  var c = board("BOARD 14 — One line missed", "14_missed-line");
  bg(c, P.ink, "BG night");
  var L = 176, R = 1744, top = 286, pitch = 140, words = ["CREW", "GEAR", "PAYROLL", "LUNCH"];
  for (var i = 0; i < words.length; i++) {
    var base = top + i * pitch;
    hairline(c, [L, base + 22], [R, base + 22], P.paper, 1.5, i == 2 ? 30 : 60, undefined, undefined, "RULE " + (i + 1));
    if (i == 2) continue;
    T(c, words[i], {font: F.med, size: 120, color: P.paper, x: L - 6, y: base, tracking: -20, name: "LINE " + words[i]});
  }
  // the missed line, mid-fall: slid out of its row to the right and dropping past the stack, tipping clockwise
  var miss = T(c, "PAYROLL", {font: F.med, size: 120, color: P.signal, x: 0, y: 0, tracking: -20, name: "LINE PAYROLL (missed)"});
  var r = rect(miss);
  tr(miss).property("ADBE Anchor Point").setValue([r.left + r.width / 2, r.top + r.height / 2]);
  pos(miss).setValue([1180, top + 3 * pitch + 190]);
  tr(miss).property("ADBE Rotate Z").setValue(9);
  grain(c, 3);
}

// 15  The calculator — night. The recording sits in a quiet window (address in the bar, nothing else).
//     A spotlight dims everything but the lines he is naming. Wireframe bars stand in for the recording.
function b15_calculator() {
  var c = board("BOARD 15 — The calculator (screen recording frame)", "15_calculator");
  bg(c, P.ink, "BG night");
  var wx = 260, wy = 132, ww = 1400, wh = 816, bar = 56;
  // wireframe stand-in for the recording
  var wf = shapeLayer(c, "WIREFRAME (stand-in for the recording)");
  var g = grp(wf, "bars"), lx = wx + 72, vx = wx + 620, y0 = wy + bar + 150, rp = 64;
  rectPath(g, lx, wy + bar + 56, 300, 52, 26);                                 // city picker
  var lw = [180, 150, 210, 120, 170, 140, 190], vw = [90, 110, 80, 100, 96, 84, 104];
  for (var i = 0; i < lw.length; i++) { rectPath(g, lx, y0 + i * rp, lw[i], 14, 7); rectPath(g, vx - vw[i], y0 + i * rp, vw[i], 14, 7); }
  rectPath(g, wx + 800, wy + bar + 56, 528, 600, 24);                          // summary panel
  addFill(g, P.grey, 22);
  var g2 = grp(wf, "summary");
  rectPath(g2, wx + 848, wy + bar + 120, 200, 14, 7); rectPath(g2, wx + 848, wy + bar + 170, 300, 64, 12);
  rectPath(g2, wx + 848, wy + bar + 300, 180, 14, 7); rectPath(g2, wx + 848, wy + bar + 350, 240, 40, 10);
  addFill(g2, P.grey, 45);
  // window: hairline frame, top bar with the address
  outline(c, wx, wy, ww, wh, 22, P.paper, 1.5, "WINDOW frame", 35);
  hairline(c, [wx, wy + bar], [wx + ww, wy + bar], P.paper, 1.5, 20, undefined, undefined, "WINDOW bar rule");
  var u = T(c, "dayrate.video", {font: F.mono, size: 18, color: P.paper, x: wx + ww / 2, y: wy + 35, tracking: 0, just: "C", name: "WINDOW address", opacity: 70});
  // spotlight: ink veil with a rounded hole round three lines (meals, payroll, tax in the real recording)
  var sx = lx - 28, sy = y0 + 3 * rp - 26, sw = vx - lx + 56, sh = 3 * rp - 10;
  var sp = shapeLayer(c, "SPOTLIGHT veil");
  var gs = grp(sp, "veil");
  rectPath(gs, wx, wy + bar, ww, wh - bar, 0); rectPath(gs, sx, sy, sw, sh, 18);
  var fl = addFill(gs, P.ink, 72);
  fl.property("ADBE Vector Fill Rule").setValue(2);                            // even-odd: the hole stays clear
  outline(c, sx, sy, sw, sh, 18, P.paper, 1.5, "SPOTLIGHT edge", 70);
  grain(c, 3);
}

// 16  Refund — night. The word he asks for, typed in the address font with an orange caret;
//     thirty dots under it are the thirty days.
function b16_refund() {
  var c = board("BOARD 16 — Refund · 30 days", "16_refund");
  bg(c, P.ink, "BG night");
  var word = T(c, "REFUND", {font: F.monoMed, size: 190, color: P.paper, x: W / 2 - 40, y: 520, tracking: -20, just: "C", name: "WORD refund"});
  var r = rect(word);
  fillBox(c, W / 2 - 40 + r.left + r.width + 26, 520 - 138, 22, 160, 3, P.signal, "CARET");
  var n = 30, d = 16, pitch = 38, x0 = W / 2 - ((n - 1) * pitch) / 2, yy = 680;
  var dots = shapeLayer(c, "DAYS (30)"); var gd = grp(dots, "dots");
  for (var i = 0; i < n; i++) ellPath(gd, x0 + i * pitch, yy, d);
  addFill(gd, P.paper);
  T(c, "30 DAYS", {font: F.mono, size: 22, color: P.grey, x: x0 - d / 2, y: yy + 62, tracking: 120, name: "DAYS label"});
  grain(c, 3);
}

// 17  End card — night. Price line above, the address big, an orange arrow down to the link.
function b17_endCard() {
  var c = board("BOARD 17 — End card · dayrate.video", "17_end-card");
  bg(c, P.ink, "BG night");
  T(c, "$49 once   •   No subscription", {font: F.reg, size: 40, color: P.grey, x: W / 2, y: 420, tracking: 0, just: "C", name: "LINE price"});
  T(c, "dayrate.video", {font: F.med, size: 172, color: P.paper, x: W / 2, y: 600, tracking: -30, just: "C", name: "URL"});
  var ar = shapeLayer(c, "ARROW down"); var ga = grp(ar, "arrow");
  pathShape(ga, [[W / 2, 700], [W / 2, 790]], false);
  pathShape(ga, [[W / 2 - 24, 766], [W / 2, 790], [W / 2 + 24, 766]], false);
  addStroke(ga, P.signal, 4, 100);
  grain(c, 3);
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

// 19  Four things — paper, RECREATION. A focus list: the line being said is large and ink with an
//     orange check; the lines still to come wait small and grey. One fact tag under the active line.
function b19_checklist() {
  var c = board("BOARD 19 — Four things (checklist, recreation)", "19_four-things");
  bg(c, P.paper, "BG paper");
  var L = 176, R = 1744;
  T(c, "RECREATION", {font: F.mono, size: 20, color: P.ink, x: R, y: 132, tracking: 100, just: "R", name: "TOP recreation"});
  // active line
  var ay = 400;                                   // the check takes the place of "01" on the active line
  var ck = shapeLayer(c, "LINE 1 check"); var gk = grp(ck, "tick");
  pathShape(gk, [[L + 20, ay - 26], [L + 36, ay - 10], [L + 64, ay - 42]], false); addStroke(gk, P.paper, 5, 100);
  var gc = grp(ck, "disc"); ellPath(gc, L + 42, ay - 26, 76); addFill(gc, P.signal);
  T(c, "The money clears first.", {font: F.med, size: 92, color: P.ink, x: L + 112, y: ay, tracking: -20, name: "LINE 1 text"});
  T(c, "PAID IN FULL BEFORE CALL TIME", {font: F.mono, size: 22, color: P.ink, x: L + 116, y: ay + 58, tracking: 60, name: "LINE 1 fact", opacity: 70});
  hairline(c, [L, ay + 110], [R, ay + 110], P.ink, 1.5, 100, undefined, undefined, "FOCUS rule");
  // the lines to come
  var next = ["Insurance covers the location.", "Access and parking.", "The call time goes to everyone."];
  for (var i = 0; i < next.length; i++) {
    var y = ay + 214 + i * 92;
    T(c, "0" + (i + 2), {font: F.mono, size: 22, color: P.grey, x: L, y: y, tracking: 40, name: "LINE " + (i + 2) + " index"});
    T(c, next[i], {font: F.reg, size: 50, color: P.grey, x: L + 112, y: y, tracking: -10, name: "LINE " + (i + 2) + " text"});
  }
  grain(c, 2);
}
