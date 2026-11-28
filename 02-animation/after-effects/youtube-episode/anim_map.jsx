// One-scene animation preview: SCN — Map (edit 18.13–21.83, "the entire time I was at my desk here in Virginia").
// Rebuilds the map timeline comp fresh from BOARD 05 (so re-runs start clean), switches the main comp and
// the map comp to 24 fps (all main-comp cut points snapped to the 24 fps grid), animates the map on the
// user's six curves, adds the match-cut pushes on the A-roll either side, saves, and renders a preview.
$.evalFile(new File("<project>"));
var ROOTP = "<project>";
var ALOG = new File(ROOTP + "AE/scripts/anim_map_log.txt");
function al(s) { ALOG.open("a"); ALOG.encoding = "UTF-8"; ALOG.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); ALOG.close(); }
ALOG.open("w"); ALOG.close();

app.beginUndoGroup("Animate the map scene");
try { run(); } catch (err) { var msg = "?"; try { msg = "line " + String(err.line) + ": " + String(err.message); } catch (x) {} al("ERROR " + msg); }
app.endUndoGroup();

function run() {
  var main = null, board = null, old = null;
  for (var k = 1; k <= app.project.numItems; k++) {
    var it = app.project.item(k);
    if (!(it instanceof CompItem)) continue;
    if (it.name == "EP1 — MAIN (first minute)") main = it;
    if (it.name.indexOf("BOARD 05 ") == 0) board = it;
    if (it.comment == "v2 timeline" && it.name.indexOf("SCN — Map") == 0) old = it;
  }
  if (!main || !board || !old) { al("missing main/board/map: " + !!main + " " + !!board + " " + !!old); return; }

  // ---- 24 fps, cut points on the 24 fps grid ----
  main.frameRate = FR;
  function g(t) { return Math.round(t * FR) / FR; }
  for (var i = 1; i <= main.numLayers; i++) {
    var L = main.layer(i), a = g(L.inPoint), b = g(L.outPoint);
    if (L.source instanceof CompItem && Math.abs(L.startTime - L.inPoint) < 0.001) L.startTime = a;
    else L.inPoint = a;
    L.outPoint = b;
  }
  al("main at " + main.frameRate + " fps, cut points snapped");

  // ---- fresh map comp from the approved board ----
  var mapL = null;
  for (i = 1; i <= main.numLayers; i++) if (main.layer(i).source == old) mapL = main.layer(i);
  var c = board.duplicate();
  c.name = old.name; c.comment = old.comment; c.parentFolder = old.parentFolder;
  c.frameRate = FR; c.duration = old.duration;
  for (i = 1; i <= c.numLayers; i++) { c.layer(i).inPoint = 0; c.layer(i).outPoint = c.duration; }
  mapL.replaceSource(c, false);
  old.remove();
  var T0 = mapL.inPoint;                                  // edit time of local frame 0
  function lf(edit) { return Math.round((edit - T0) * FR); }
  al("map comp rebuilt, starts at " + T0.toFixed(4) + "  Virginia@" + lf(20.96) + "f  entire@" + lf(19.00) + "f  length " + Math.round((mapL.outPoint - T0) * FR) + "f");

  function Ly(n) { var l = c.layer(n); if (!l) throw new Error("no layer " + n); return l; }
  function rectOf(l) { return l.sourceRectAtTime(0, false); }
  function sv(l, s) { return SCL(l).value.length == 3 ? [s, s, 100] : [s, s]; }
  function sx(l, s) { return SCL(l).value.length == 3 ? [s, 100, 100] : [s, 100]; }

  // chips: pivots on their own centre (square) and left edge (tab) before parenting
  al('step: chips');
  var chip = {};
  var names = ["SF", "VA"];
  for (var q = 0; q < 2; q++) {
    var nm = names[q], sq = Ly("CHIP square — " + nm), tb = Ly("CHIP tab — " + nm);
    al('  chip ' + nm + ' layers ok');
    var r = rectOf(sq), rt = rectOf(tb);
    al('  rect ' + r.left + ',' + r.top + ',' + r.width + ',' + r.height + '  tab ' + rt.left + ',' + rt.width);
    pivot(sq, r.left + r.width / 2, r.top + r.height / 2);
    pivot(tb, rt.left, rt.top + rt.height / 2);
    chip[nm] = {sq: sq, tb: tb, dot: Ly("CHIP dot — " + nm), tx: Ly("CHIP text — " + nm), c: [r.left + r.width / 2, r.top + r.height / 2]};
  }
  var SF = chip.SF.c, VA = chip.VA.c;
  al("SF " + SF.join(",") + "  VA " + VA.join(","));

  // ---- camera rig: everything on the map rides the stacked nulls; ground, grain and the distance read-out stay put ----
  al('step: rig');
  var rig = camRig2D(c, 0.01);
  al('step: attach');
  for (i = 1; i <= c.numLayers; i++) {
    var y = c.layer(i);
    if (y == rig.zoom || y == rig.drift || y == rig.pan) continue;
    if (/^(BG|FINISH|LABEL|NUMBER)/.test(y.name)) continue;
    attach(rig, y);
  }
  al('step: camera keys');
  var focus = [SF[0] + 140, SF[1]];
  // f0 the cut lands mid-push and keeps pushing in (G3 carries the A-roll's push across the cut),
  // f22-52 the 30-frame zoom-out reveal (G6), long hold on the drift, last 10 frames accelerate into the next cut (G2).
  ak(SCL(rig.zoom), [[0, sv(rig.zoom, 215)], [16, sv(rig.zoom, 245)], [22, sv(rig.zoom, 245)], [52, sv(rig.zoom, 100)],
                     [78, sv(rig.zoom, 100)], [88, sv(rig.zoom, 114)]], ["G3", "G1", "G6", "G1", "G2"]);
  ak(POS(rig.pan), [[0, panTo(rig, focus)], [22, panTo(rig, focus)], [52, [0, 0, 0]]], ["G1", "G6"]);

  // ---- dot field opens out from San Francisco ----
  al('step: field');
  var field = Ly("MAP — dot matrix (whole cells)");
  var fm = addMask(field, "REVEAL from SF", [160, 160]);
  ak(fm.property("ADBE Mask Shape"), [[0, circleShape(SF[0], SF[1], 110)], [40, circleShape(SF[0], SF[1], 1750)]], "G6");

  // ---- SF chip lands with the cut ----
  al('step: SF chip');
  ak(SCL(chip.SF.sq), [[0, sv(chip.SF.sq, 0)], [8, sv(chip.SF.sq, 100)]], "G1");
  ak(SCL(chip.SF.dot), [[3, sv(chip.SF.dot, 0)], [10, sv(chip.SF.dot, 100)]], "G1");
  ak(SCL(chip.SF.tb), [[5, sx(chip.SF.tb, 0)], [17, sx(chip.SF.tb, 100)]], "G1");
  textRise(chip.SF.tx, 7, 21, "G1", 1, 14, 40);

  // ---- route lights up SF -> Virginia, landing on "Virginia" ----
  al('step: route');
  var route = Ly("ROUTE — lit cells VA → SF");
  var rm = addMask(route, "DRAW SF -> VA", [36, 0]);
  var fV = lf(20.96);
  ak(rm.property("ADBE Mask Shape"), [[20, rectShape(SF[0] - 40, 250, SF[0] - 20, 640)], [fV - 2, rectShape(SF[0] - 40, 250, VA[0] + 40, 640)]], "G5");

  // ---- distance read-out (screen-fixed): label rises, number counts up with the route ----
  al('step: readout');
  textRise(Ly("LABEL"), 24, 38, "G1", 3, 20, 60);
  var num = Ly("NUMBER");
  textRise(num, 26, 42, "G1", 1, 24, 40);
  var sl = num.property("ADBE Effect Parade").addProperty("ADBE Slider Control");
  sl.name = "COUNT";
  ak(sl.property(1), [[26, 0], [fV - 2, 2500]], "G5");
  num.property("ADBE Text Properties").property("ADBE Text Document").expression =
    'var v = Math.round(effect("COUNT")(1)); var s = String(v);\n' +
    'if (s.length > 3) s = s.substr(0, s.length - 3) + "," + s.substr(s.length - 3);\ns + " mi.";';

  // ---- Virginia chip lands on the word ----
  al('step: VA chip');
  ak(SCL(chip.VA.sq), [[fV - 5, sv(chip.VA.sq, 0)], [fV + 5, sv(chip.VA.sq, 100)]], "G1");
  ak(SCL(chip.VA.dot), [[fV - 2, sv(chip.VA.dot, 0)], [fV + 6, sv(chip.VA.dot, 100)]], "G1");
  ak(SCL(chip.VA.tb), [[fV, sx(chip.VA.tb, 0)], [fV + 12, sx(chip.VA.tb, 100)]], "G1");
  textRise(chip.VA.tx, fV + 2, fV + 16, "G1", 1, 14, 40);
  al("map animated");

  // ---- match cuts on the A-roll either side ----
  var before = null, after = null;
  for (i = 1; i <= main.numLayers; i++) {
    var n2 = main.layer(i).name;
    if (/^A\s+47\.70\s/.test(n2)) before = main.layer(i);
    if (/^A\s+58\.35\s/.test(n2)) after = main.layer(i);
  }
  function mf(t) { return Math.round(t * FR); }
  if (before) {               // "two different clients" pushes in, accelerating into the cut
    var p1 = SCL(before); clearKeys(p1);
    var bi = mf(before.inPoint), bo = mf(before.outPoint) - 1;
    ak(p1, [[bi, [50, 50, 100]], [bo - 7, [51, 51, 100]], [bo, [55, 55, 100]]], ["G5", "G2"]);
  }
  if (after) {                // the map's push carries across the cut: keeps pushing in, settles, then a slow drift
    var p2 = SCL(after); clearKeys(p2);
    var ai = mf(after.inPoint), ao = mf(after.outPoint) - 1;
    ak(p2, [[ai, [50, 50, 100]], [ai + 14, [53.5, 53.5, 100]], [ao, [54.5, 54.5, 100]]], ["G3", "G5"]);
  }
  al("A-roll match cuts: " + (before ? before.name.substr(0, 12) : "none") + " / " + (after ? after.name.substr(0, 12) : "none"));

  app.project.save();
  al("saved");

  // ---- preview: rendered by Media Encoder (the native renderer hangs on this project) ----
  main.workAreaStart = 16.5; main.workAreaDuration = 6.0;
  main.openInViewer(); main.time = 18.2;
  PREVIEW = {start: 16.5, dur: 6.0, name: "map_scene_preview"};
  $.evalFile(new File(ROOTP + "AE/scripts/queue_ame.jsx"));
  al("preview sent to Media Encoder");
}
