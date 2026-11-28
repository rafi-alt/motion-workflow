// Opens the project in After Effects (UI) and shows the design boards: a review reel with
// every board back to back, 3 s each, opened in the viewer at full resolution. Press Space to play.
// The reel lives in the boards folder; nothing else in the project is touched.
var RLOG = new File("<project>");
function rvl(s) { RLOG.open("a"); RLOG.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); RLOG.close(); }
RLOG.open("w"); RLOG.close();
try { (function () {
  rvl("start");
  var AEP = new File("<project>");
  var BOARD_FOLDER = "00  DESIGN BOARDS (v3)", REEL = "BOARDS — review reel (press Space)", HOLD = 3;
  if (!app.project || !app.project.file || app.project.file.fsName != AEP.fsName) app.open(AEP);
  var folderItem = null;
  for (var k = 1; k <= app.project.numItems; k++) { var f = app.project.item(k); if (f instanceof FolderItem && f.name == BOARD_FOLDER) folderItem = f; }
  rvl("project: " + app.project.file.fsName);
  if (!folderItem) { rvl("no board folder"); return; }
  var boards = [], reel = null;
  for (var n = 1; n <= folderItem.numItems; n++) {
    var c = folderItem.item(n);
    if (!(c instanceof CompItem)) continue;
    if (c.name == REEL) reel = c;
    else if (/^BOARD \d\d/.test(c.name)) boards.push(c);
  }
  boards.sort(function (a, b) { return a.name < b.name ? -1 : 1; });
  if (!boards.length) { rvl("no boards"); return; }
  app.beginUndoGroup("Board review reel");
  if (reel) reel.remove();
  var b0 = boards[0];
  reel = app.project.items.addComp(REEL, b0.width, b0.height, 1, HOLD * boards.length, b0.frameRate);
  reel.parentFolder = folderItem;
  reel.bgColor = [0.078, 0.078, 0.075];
  for (var i = 0; i < boards.length; i++) {
    var l = reel.layers.add(boards[i]);
    l.startTime = i * HOLD;
    l.inPoint = i * HOLD;
    l.outPoint = (i + 1) * HOLD;
    reel.markerProperty.setValueAtTime(i * HOLD, new MarkerValue(boards[i].name.replace(/^BOARD /, "")));
  }
  app.endUndoGroup();
  reel.resolutionFactor = [1, 1];
  reel.time = 0;
  reel.openInViewer();
  rvl("reel open: " + boards.length + " boards, " + reel.duration + " s");
})(); } catch (e) { rvl("ERROR line " + e.line + ": " + e); }
