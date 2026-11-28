// Places the faceless B-roll on the main timeline (general lines only; the footage is from other shoots,
// so nothing that depicts the San Francisco days, no faces, no documents). B-roll sits under the GRADE
// layers so it gets the same S-Log3 -> Rec.709 grade as the A-roll, audio off, slow push on graph 5.
// Re-running replaces the B-roll layers it made before (layer comment "v2 broll").
$.evalFile(new File("<project>"));
var ROOTB = "<project>";
var BLOG = new File(ROOTB + "AE/scripts/broll_log.txt");
function bl(s) { BLOG.open("a"); BLOG.encoding = "UTF-8"; BLOG.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); BLOG.close(); }
BLOG.open("w"); BLOG.close();

// [file, source in (s), edit in (s), edit out (s), layer name]
var BROLL = [
  ["BTS Footage/C0165.MP4", 2.0, 25.375, 27.25, "B  softbox — but the founder's in a different city"],
  ["BTS Footage/C0246.MP4", 15.0, 27.25, 28.375, "B  tube lights — maybe it's in San Francisco"],
  ["BTS/BTS_CARD 02/PRIVATE/M4ROOT/CLIP/C1209.MP4", 2.0, 31.0, 33.0833333, "B  lens case — the fix is to just fly somebody out"]
];

app.beginUndoGroup("Place B-roll");
try { placeBroll(); } catch (err) { var m = "?"; try { m = "line " + String(err.line) + ": " + String(err.message); } catch (x) {} bl("ERROR " + m); }
app.endUndoGroup();

function placeBroll() {
  var main = null, footF = null, brF = null;
  for (var k = 1; k <= app.project.numItems; k++) {
    var it = app.project.item(k);
    if (it instanceof CompItem && it.name == "EP1 — MAIN (first minute)") main = it;
    if (it instanceof FolderItem && /^05\s+FOOTAGE/.test(it.name)) footF = it;
    if (it instanceof FolderItem && /^B-ROLL/.test(it.name)) brF = it;
  }
  if (!brF) { brF = app.project.items.addFolder("B-ROLL (faceless, other shoots)"); if (footF) brF.parentFolder = footF; }
  for (var i = main.numLayers; i >= 1; i--) if (main.layer(i).comment == "v2 broll") main.layer(i).remove();

  var grade1 = null;
  for (i = 1; i <= main.numLayers; i++) if (/^GRADE 01/.test(main.layer(i).name)) grade1 = main.layer(i);

  for (var b = BROLL.length - 1; b >= 0; b--) {
    var spec = BROLL[b], file = new File(ROOTB + spec[0]), item = null;
    for (k = 1; k <= app.project.numItems; k++) {
      var f = app.project.item(k);
      if (f instanceof FootageItem && f.file && f.file.fsName == file.fsName) item = f;
    }
    if (!item) { item = app.project.importFile(new ImportOptions(file)); item.parentFolder = brF; }
    var L = main.layers.add(item);
    L.name = spec[4]; L.comment = "v2 broll"; L.label = 9;
    L.audioEnabled = false;
    L.startTime = spec[2] - spec[1];
    L.inPoint = spec[2]; L.outPoint = spec[3];
    POS(L).setValue([main.width / 2, main.height / 2]);
    var f0 = Math.round(spec[2] * FR), f1 = Math.round(spec[3] * FR) - 1;
    ak(SCL(L), [[f0, [50, 50, 100]], [f1, [52.5, 52.5, 100]]], "G5");
    if (grade1) L.moveAfter(grade1);
    bl("placed " + spec[4] + "  " + spec[2].toFixed(3) + "–" + spec[3].toFixed(3) + "  src " + spec[1] + "s  (" + item.width + "x" + item.height + " @ " + item.frameRate.toFixed(3) + ")");
  }
  app.project.save();
  bl("saved");
  main.workAreaStart = 24.5; main.workAreaDuration = 9.5;
  main.openInViewer(); main.time = 25.5;
  PREVIEW = {start: 24.5, dur: 9.5, name: "broll_preview"};
  $.evalFile(new File(ROOTB + "AE/scripts/queue_ame.jsx"));
  bl("preview sent to Media Encoder");
}
