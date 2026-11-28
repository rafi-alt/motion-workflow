// Builds round 3 of the restyle in its own project, next to the film rather than over it.
// It starts from the saved film and saves a copy, so the film and the user's own layers stay as they are. It refuses if the copy has been saved by hand since this last built it.
var S = "<project>";
$.evalFile(new File(S + "moonapp_lib.jsx"));
$.evalFile(new File(S + "arabic_data.jsx"));
$.evalFile(new File(S + "moonapp_anim_lib.jsx"));
$.evalFile(new File(S + "r3/layers.jsx"));
$.evalFile(new File(S + "r3/r04_lines.jsx"));
$.evalFile(new File(S + "r3/r3_lib.jsx"));
$.evalFile(new File(S + "r3/r3_anim.jsx"));
$.evalFile(new File(S + "r3/r3_timeline.jsx"));
$.evalFile(new File(S + "r3/verse.jsx"));
$.evalFile(new File(S + "r3/sound.jsx"));

// R3_OUT, when a runner sets it, builds to another file instead (a test, or a version beside the one the user has open); that file has no stamp.
var RESTYLE3 = new File(typeof R3_OUT != "undefined" ? R3_OUT : ROOT + "AE/Moonapp_Quran_Film_restyle3.aep");
var STAMPED = typeof R3_OUT == "undefined";
var STAMP_FILE = new File(S + "_restyle3_stamp.txt");
var KEYLOG = [];

// The scenes on the film's timeline, in master frames. The cut to the end stays at 1276 and the film at 1470: the user's gold flood is timed to them.
var SCENES = [
  {comp: "R03 Highlight", frame: "r03", a: 276, b: 408},
  {comp: "R04 al-hamdu", frame: "r04", a: 408, b: 600},
  {comp: "R05 lillahi", frame: "r05", a: 600, b: 768},
  {comp: "R06 rabbi", frame: "r06", a: 768, b: 932},
  {comp: "R07 al-alamin", frame: "r07", a: 932, b: 1108},
  {comp: "R08 Together", frame: "r08", a: 1108, b: 1276},
  {comp: "R10 End", frame: "r10", a: 1276, b: 1470}
];

function checkNotHandEdited() {
  if (!STAMPED || !RESTYLE3.exists || !STAMP_FILE.exists) return;
  STAMP_FILE.encoding = "UTF-8"; STAMP_FILE.open("r"); var was = STAMP_FILE.read(); STAMP_FILE.close();
  if (String(RESTYLE3.modified.getTime()) != was) throw new Error("REFUSED: " + RESTYLE3.name + " was saved by someone else after the last build, so a rebuild would lose that work");
}
function stamp() {
  if (!STAMPED) return;
  var now = new File(RESTYLE3.fsName);
  STAMP_FILE.encoding = "UTF-8"; STAMP_FILE.open("w"); STAMP_FILE.write(String(now.modified.getTime())); STAMP_FILE.close();
}
// Their timeline with my two comps swapped in: their tap, caption, gold flood and the plate come across untouched, keys and all.
function buildMaster(verse, end) {
  var m = byName("MOONAPP Film").duplicate();
  m.name = "MOONAPP Film restyle3"; m.parentFolder = R3.film;
  var gone = ["S03 Verse Breakdown", "S10 End"], i;
  for (i = 0; i < gone.length; i++) m.layer(gone[i]).remove();
  var plate = m.layer("Blender intro (approved plate)");
  var place = function (comp, a, b) { var l = m.layers.add(comp); l.name = comp.name; l.startTime = 0; l.inPoint = a / FPS; l.outPoint = b / FPS; l.moveBefore(plate); return l; };
  place(end, T6, END);
  place(verse, AT_HAND, T6);
  var left = [];
  for (var k = 1; k <= m.numLayers; k++) left.push(k + " " + m.layer(k).name);
  log("timeline: " + left.join(" | "));
  return m;
}
function fontCheck() {
  for (var k in R3_FONT) {
    var got = app.fonts.getFontsByPostScriptName(R3_FONT[k]);
    log("font " + R3_FONT[k] + ": " + (got && got.length ? "found, family " + got[0].familyName + " / " + got[0].styleName : "NOT FOUND"));
  }
  var r = app.fonts.getFontsByPostScriptName(R3_ROMAN);
  log("font " + R3_ROMAN + ": " + (r && r.length ? "found" : "NOT FOUND"));
}
function writeKeys() {
  var f = new File(S + "_restyle3_keys.txt"); f.encoding = "UTF-8"; f.open("w"); f.write(KEYLOG.join("\n") + "\n"); f.close();
}

app.beginSuppressDialogs();
app.beginUndoGroup("Build round 3");
// At the top level of the script, not in a function: each scene's file is run just before its scene is built, and its helpers stay its own that way.
var R3B = {t0: new Date().getTime(), pics: {}};
try {
  requireFilm();
  checkNotHandEdited();
  app.project.save(RESTYLE3); // from here on the open project is the copy
  log("project depth " + app.project.bitsPerChannel + " bpc, linear blending " + app.project.linearBlending + ", working space '" + app.project.workingSpace + "'");
  fontCheck();
  r3Folders();
  // The approved frames stay in the project, still, to check against.
  R3.prefix = "(at rest) ";
  for (R3B.i = 0; R3B.i < SCENES.length; R3B.i++) r3Frame(R3.prefix + SCENES[R3B.i].comp, SCENES[R3B.i].frame, SCENES[R3B.i].b - SCENES[R3B.i].a, R3.rest);
  R3.prefix = "";
  log("rest comps done, " + ((new Date().getTime() - R3B.t0) / 1000).toFixed(0) + " s");
  for (R3B.i = 0; R3B.i < SCENES.length; R3B.i++) {
    R3B.s = SCENES[R3B.i];
    R3B.file = new File(S + "r3/anim_" + R3B.s.frame + ".jsx");
    R3B.comp = r3Picture(R3B.s.frame, R3B.s.comp);
    R3B.comp.workAreaStart = (R3B.s.a - 8) / FPS; R3B.comp.workAreaDuration = Math.min(R3B.s.b - R3B.s.a + 40, R3_LEN - R3B.s.a + 8) / FPS;
    R3B.L = R3.lastLayers;
    if (R3B.file.exists) {
      $.evalFile(R3B.file);
      $.global["anim" + R3B.s.frame.toUpperCase()](R3B.comp, R3B.L);
    } else log("no anim_" + R3B.s.frame + ".jsx yet, built at rest");
    sceneDefault(R3B.comp, R3B.s.frame);   // camera pass 3: a scene in CAM_SCENE_RIG gets the camera in its own comp
    R3B.pics[R3B.s.frame] = R3B.comp;
    log(R3B.s.comp + ": " + R3B.comp.numLayers + " layers, " + ((new Date().getTime() - R3B.t0) / 1000).toFixed(0) + " s so far");
  }
  R3B.verse = buildVerseComp(R3B.pics);
  log("R3 Verse: " + R3B.verse.numLayers + " layers, " + ((new Date().getTime() - R3B.t0) / 1000).toFixed(0) + " s so far");
  r3GrainOn(R3B.pics.r10, T6, END, 36);
  R3B.master = buildMaster(R3B.verse, R3B.pics.r10);
  // The sound goes on last, and a problem with it doesn't stop the build.
  try { r3Sound(R3B.master); } catch (es) { log("SOUND NOT ADDED: " + es.toString()); }
  noMotionBlur();
  app.project.save();
  stamp();
  writeKeys();
  log("built, " + KEYLOG.length + " keyed tracks, saved " + RESTYLE3.fsName + " in " + ((new Date().getTime() - R3B.t0) / 1000).toFixed(0) + " s");
} catch (e) { log("ERR line " + e.line + " in " + (e.fileName || "?") + ": " + e.toString()); }
app.endUndoGroup();
app.endSuppressDialogs(false);
flushLog();
