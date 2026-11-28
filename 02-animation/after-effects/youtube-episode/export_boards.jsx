// Export every comp in "00  DESIGN BOARDS (v3)" as one still (frame at 1s) through the
// render queue. render() is synchronous, so this also works in a headless (-noui) run.
// Uses the built-in "TIFF Sequence with Alpha" template (this install has no PNG template);
// the stills are converted to PNG afterwards. Other queued items are switched off for the
// render and restored after.
var BOARD_FOLDER = "00  DESIGN BOARDS (v3)";
var OUTDIR = "<project>";
var XLOG = new File("<project>");
function xl(s) { XLOG.open("a"); XLOG.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); XLOG.close(); }
XLOG.open("w"); XLOG.close();
xl("export start");
var FILES = {"00": "00_system", "01": "01_cold-open-no-team", "02": "02_cold-open-2500-miles", "03": "03_name-super",
             "04": "04_chapter-01", "05": "05_calendar", "06": "06_map", "07": "07_room", "08": "08_call-sheet",
             "09": "09_room-owned", "10": "10_chapter-02"};
(function () {
  new Folder(OUTDIR).create();
  var rq = app.project.renderQueue, was = [], mine = [];
  xl("render queue items: " + rq.numItems);
  for (var i = 1; i <= rq.numItems; i++) { var it0 = rq.item(i); if (it0.status == RQItemStatus.QUEUED) { was.push(it0); it0.render = false; } }
  xl("switched off " + was.length + " queued items");
  var folderItem = null;
  for (var k = 1; k <= app.project.numItems; k++) { var f = app.project.item(k); if (f instanceof FolderItem && f.name == BOARD_FOLDER) folderItem = f; }
  if (!folderItem) { xl("no board folder"); return; }
  xl("board folder items: " + folderItem.numItems);
  for (var n = 1; n <= folderItem.numItems; n++) {
    var c = folderItem.item(n);
    if (!(c instanceof CompItem)) continue;
    var m = c.name.match(/^BOARD (\d\d)/);
    if (!m || !FILES[m[1]]) continue;
    xl("add " + c.name);
    var it = rq.items.add(c);
    it.timeSpanStart = 1;
    it.timeSpanDuration = c.frameDuration;
    var om = it.outputModule(1);
    om.applyTemplate("TIFF Sequence with Alpha");
    om.file = new File(OUTDIR + FILES[m[1]] + "_[#####].tif");
    mine.push(it);
  }
  xl("queued " + mine.length + ", rendering");
  try { rq.render(); xl("render done"); } catch (e3) { xl("render error: " + e3); }
  for (var r = mine.length - 1; r >= 0; r--) try { mine[r].remove(); } catch (e4) {}
  for (var w = 0; w < was.length; w++) try { was[w].render = true; } catch (e5) {}
  xl("export end");
})();
