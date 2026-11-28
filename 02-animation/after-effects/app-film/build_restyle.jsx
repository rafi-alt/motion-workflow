// Lays out the restyled film at rest in its own project, next to the film rather than over it.
// It starts from the saved film and saves a copy, so the film and the user's own layers stay as they are. It refuses if the copy has been saved by hand since this last built it.
var S = "<project>";
$.evalFile(new File(S + "moonapp_lib.jsx"));
$.evalFile(new File(S + "arabic_data.jsx"));
$.evalFile(new File(S + "restyle_design.jsx"));

var RESTYLE = new File(ROOT + "AE/Moonapp_Quran_Film_restyle.aep");
var STAMP_FILE = new File(S + "_restyle_stamp.txt");

function checkNotHandEdited() {
  if (!RESTYLE.exists || !STAMP_FILE.exists) return;
  STAMP_FILE.encoding = "UTF-8"; STAMP_FILE.open("r"); var was = STAMP_FILE.read(); STAMP_FILE.close();
  if (String(RESTYLE.modified.getTime()) != was) throw new Error("REFUSED: " + RESTYLE.name + " was saved by someone else after the last build, so a rebuild would lose that work");
}
function stamp() {
  var now = new File(RESTYLE.fsName);
  STAMP_FILE.encoding = "UTF-8"; STAMP_FILE.open("w"); STAMP_FILE.write(String(now.modified.getTime())); STAMP_FILE.close();
}
function place(m, comp, from, to, under) {
  var l = m.layers.add(comp);
  l.name = comp.name; l.startTime = from / FPS; l.outPoint = to / FPS;
  l.moveBefore(under);
  return l;
}
// Their timeline with my two scene layers swapped: their tap, caption, gold flood and the plate come across untouched, keys and all.
function buildMaster(s) {
  var m = byName("MOONAPP Film").duplicate();
  m.name = "MOONAPP Film restyle"; m.parentFolder = RF.film;
  var gone = ["S03 Verse Breakdown", "S10 End"];
  for (var i = 0; i < gone.length; i++) m.layer(gone[i]).remove();
  var plate = m.layer("Blender intro (approved plate)");
  place(m, s.end, 1276, 1470, plate);
  place(m, s.together, 1108, 1276, plate);
  place(m, s.w[3], 932, 1108, plate);
  place(m, s.w[2], 768, 932, plate);
  place(m, s.w[1], 600, 768, plate);
  place(m, s.w[0], 408, 600, plate);
  place(m, s.highlight, 276, 408, plate);
  var left = [];
  for (var k = 1; k <= m.numLayers; k++) left.push(k + " " + m.layer(k).name);
  log("timeline: " + left.join(" | "));
  return m;
}

function main() {
  requireFilm();
  checkNotHandEdited();
  app.project.save(RESTYLE); // from here on the open project is the copy
  RF.film = folder("00 Film"); RF.scenes = folder("10 Restyle scenes"); RF.worlds = folder("06 Worlds");
  log("project depth " + app.project.bitsPerChannel + " bpc");
  RF.grain = imp(ROOT + "AE/assets/grain_2048.png", "grain_2048.png", folder("05 Textures"));
  RF.reading = imp(BRAND + "moonapp-reading.png", "moonapp-reading.png", folder("04 Brand"));
  RF.logo = imp(BRAND + "text-logo.png", "text-logo.png", folder("04 Brand"));
  VB = verseBox();
  log("verse box " + Math.round(VB.x1 - VB.x0) + " x " + Math.round(VB.y1 - VB.y0) + " centre " + Math.round(VB.cx) + "," + Math.round(VB.cy));
  buildMaster({
    highlight: sceneHighlight(),
    w: [sceneWord1(WORDS[0]), sceneWord2(WORDS[1]), sceneWord3(WORDS[2]), sceneWord4(WORDS[3])],
    together: sceneTogether(),
    end: sceneEnd()
  });
  var keyed = 0;
  for (var n = 1; n <= app.project.numItems; n++) {
    var it = app.project.item(n);
    if (it instanceof CompItem && it.parentFolder.name == "10 Restyle scenes") {
      for (var k = 1; k <= it.numLayers; k++) keyed += countKeys(it.layer(k));
    }
  }
  log("keys in the restyle scenes: " + keyed);
  app.project.save();
  stamp();
  log("built, saved " + RESTYLE.fsName);
}
function countKeys(p) {
  var n = 0;
  for (var i = 1; i <= p.numProperties; i++) {
    var q = p.property(i);
    if (q.propertyType == PropertyType.PROPERTY) { if (q.canVaryOverTime && q.numKeys > 0 && q.matchName != "ADBE Marker") n += q.numKeys; }
    else n += countKeys(q);
  }
  return n;
}

app.beginSuppressDialogs();
app.beginUndoGroup("Lay out the restyle");
try { main(); } catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
app.endUndoGroup();
app.endSuppressDialogs(false);
flushLog();
