// Puts the approved v2 designs on the main timeline, "EP1 — MAIN (first minute)".
// Each v2 board is duplicated into a timeline comp:
//   scenes   = full-frame boards, in "02  SCENES";
//   overlays = boards with their A-roll plate removed, in "03  OVERLAYS", placed with collapse
//              transformations on, so the hooks' Difference blend acts on the graded A-roll below.
// The previous scene/overlay layers leave the main comp and their comps move to
// "99  ARCHIVE — pre-v2 scenes" (nothing is deleted). Static for now: hard in/out on the spoken
// words (edit times from edit/work/transcript.json); the animation pass comes next.
// Re-running replaces the v2 timeline comps it made before (marked by their comment).
var PLOG = new File("<project>");
function pl(s) { PLOG.open("a"); PLOG.encoding = "UTF-8"; PLOG.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); PLOG.close(); }
PLOG.open("w"); PLOG.close();

var TAG = "v2 timeline";
var BOARDS_FOLDER = "00  DESIGN BOARDS (v2)", ARCHIVE = "99  ARCHIVE — pre-v2 scenes";

app.beginUndoGroup("Put the v2 designs on the timeline");
try { placeV2(); } catch (e) { pl("ERROR line " + e.line + ": " + e); }
app.endUndoGroup();

function placeV2() {
  var main = null, F = {};
  for (var k = 1; k <= app.project.numItems; k++) {
    var it = app.project.item(k);
    if (it instanceof CompItem && it.name == "EP1 — MAIN (first minute)") main = it;
    if (it instanceof FolderItem && it.parentFolder == app.project.rootFolder) F[it.name.replace(/\s+/g, " ")] = it;
  }
  var boards = F["00 DESIGN BOARDS (v2)"], scenes = F["02 SCENES"], overlays = F["03 OVERLAYS"], subs = F["04 SUB-COMPS"];
  if (!main || !boards || !scenes || !overlays) { pl("missing: main " + !!main + " boards " + !!boards + " scenes " + !!scenes + " overlays " + !!overlays); return; }
  var arch = F[ARCHIVE.replace(/\s+/g, " ")] || app.project.items.addFolder(ARCHIVE);
  var fps = main.frameRate;
  function fr(t) { return Math.round(t * fps) / fps; }
  function clip(src) {                                   // the edit's A-roll layer for a source time label
    for (var i = 1; i <= main.numLayers; i++) if (new RegExp("^A\\s+" + src.replace(".", "\\.") + "\\s").test(main.layer(i).name)) return main.layer(i);
    throw new Error("no A-roll clip " + src);
  }

  // 1. the old scene / overlay layers leave the main comp
  for (var i = main.numLayers; i >= 1; i--) {
    var L = main.layer(i);
    if (L.source instanceof CompItem && /^(SCN|OVL) — /.test(L.source.name)) { pl("removed layer: " + L.name); L.remove(); }
  }
  // 2. old comps to the archive; v2 comps from an earlier run of this script are deleted
  var folders = [scenes, overlays]; if (subs) folders.push(subs);
  for (var f = 0; f < folders.length; f++) for (var n = folders[f].numItems; n >= 1; n--) {
    var c = folders[f].item(n);
    if (!(c instanceof CompItem)) continue;
    if (c.comment == TAG) { pl("deleted earlier v2 comp: " + c.name); c.remove(); }
    else { c.parentFolder = arch; pl("archived: " + c.name); }
  }

  // 3. the v2 designs, in story order: [board, kind, comp name, edit in, edit out]
  var SPEC = [
    ["BOARD 01", "ovl", "OVL — Lower third · Filmed the week of Oct 12", fr(0.083), fr(3.77)],
    ["BOARD H1", "ovl", "OVL — Hook H1 · NO TEAM", fr(1.05), fr(2.95)],                 // "in a city where you have no team"
    ["BOARD H2", "ovl", "OVL — Hook H2 · 2,500 MILES", fr(3.77), clip("26.90").outPoint],  // "two shoots from 2,500 miles away"
    ["BOARD H3", "ovl", "OVL — Hook H3 · WHAT WORKED", fr(6.40), fr(7.40)],               // "here's what worked"
    ["BOARD 02", "ovl", "OVL — Name super · The Host", fr(7.40), clip("39.45").outPoint],
    ["BOARD 03", "scn", "SCN — Chapter 01 · You don’t need a plane ticket", clip("39.45").outPoint, clip("43.95").inPoint],
    ["BOARD 04", "scn", "SCN — Calendar · Oct 12–13", clip("43.95").inPoint, clip("43.95").outPoint],
    ["BOARD 05", "scn", "SCN — Map · 2,500 mi.", clip("53.25").inPoint, clip("53.25").outPoint],
    ["BOARD 06", "scn", "SCN — Diagram · Who is where", clip("71.10").inPoint, clip("71.10").outPoint],
    ["BOARD 07", "scn", "SCN — Call sheet · Marcos Rocha (RECREATION)", fr(41.35), clip("90.95").outPoint],   // "the lead was Marcos…"
    ["BOARD 08", "scn", "SCN — List · What the producer owns", clip("98.55").inPoint, clip("98.55").outPoint],
    ["BOARD 09", "scn", "SCN — Chapter 02 · Same lead. Two crews.", clip("106.55").outPoint, clip("111.80").inPoint]
  ];
  var finish = null;
  for (var q = 1; q <= main.numLayers; q++) if (/^FINISH/.test(main.layer(q).name)) finish = main.layer(q);

  // add bottom-up so the final stack reads top-down in story order, under the finishing grain
  for (var s = SPEC.length - 1; s >= 0; s--) {
    var sp = SPEC[s], board = null;
    for (var b = 1; b <= boards.numItems; b++) if (boards.item(b) instanceof CompItem && boards.item(b).name.indexOf(sp[0] + " ") == 0) board = boards.item(b);
    if (!board) { pl("no board " + sp[0]); continue; }
    var d = board.duplicate();
    d.name = sp[2]; d.comment = TAG;
    d.parentFolder = sp[1] == "scn" ? scenes : overlays;
    var span = sp[4] - sp[3];
    d.duration = Math.max(span + 1, 2);                  // 1 s tail for the animation pass
    for (var j = d.numLayers; j >= 1; j--) {
      var y = d.layer(j);
      if (sp[1] == "ovl" && y.source instanceof FootageItem && y.source.mainSource instanceof FileSource) { y.remove(); continue; }   // the board's A-roll plate
      y.inPoint = 0; y.outPoint = d.duration;
    }
    var P = main.layers.add(d);
    P.startTime = sp[3]; P.outPoint = sp[4];
    if (sp[1] == "ovl") P.collapseTransformation = true;
    if (finish) P.moveAfter(finish);
    pl("placed " + sp[2] + "  " + sp[3].toFixed(3) + "–" + sp[4].toFixed(3) + (sp[1] == "ovl" ? "  (collapsed)" : ""));
  }
  main.time = 0;
  main.openInViewer();
  pl("done: " + main.numLayers + " layers in main");
}
