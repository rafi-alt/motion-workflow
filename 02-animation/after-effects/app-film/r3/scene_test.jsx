// Builds one scene's animated picture on its own, in a throwaway copy of the project, so a scene can be tried without touching anything else. See test_scene.ps1.
// R3_SCENE is set by the runner. The film stays as it is: this saves to <scratch>
var S = "<project>";
$.evalFile(new File(S + "moonapp_lib.jsx"));
$.evalFile(new File(S + "arabic_data.jsx"));
$.evalFile(new File(S + "moonapp_anim_lib.jsx"));
$.evalFile(new File(S + "r3/layers.jsx"));
$.evalFile(new File(S + "r3/r04_lines.jsx"));
$.evalFile(new File(S + "r3/r3_lib.jsx"));
$.evalFile(new File(S + "r3/r3_anim.jsx"));
$.evalFile(new File(S + "r3/r3_timeline.jsx"));
$.evalFile(new File(S + "r3/camera_rig.jsx"));   // a scene in CAM_SCENE_RIG carries the R3 camera in its own comp, so the test shows what the film will
var R3_TEST_DIR = "<scratch>";
var KEYLOG = [];
flushLog = function () {
  var f = new File(R3_TEST_DIR + R3_SCENE + ".log"); f.encoding = "UTF-8"; f.open("w"); f.write(LOG.join("\n") + "\nDONE\n"); f.close();
  var k = new File(R3_TEST_DIR + R3_SCENE + "_keys.txt"); k.encoding = "UTF-8"; k.open("w"); k.write(KEYLOG.join("\n") + "\n"); k.close();
};
var R3_NAMES = {r03: "R03 Highlight", r04: "R04 al-hamdu", r05: "R05 lillahi", r06: "R06 rabbi", r07: "R07 al-alamin", r08: "R08 Together", r10: "R10 End"};

app.beginSuppressDialogs();
app.beginUndoGroup("Scene test");
try {
  requireFilm();
  app.project.save(new File(R3_TEST_DIR + R3_SCENE + ".aep"));
  r3Folders();
  var FN = "anim" + R3_SCENE.toUpperCase();
  var c = r3Picture(R3_SCENE, R3_NAMES[R3_SCENE]);
  var L = R3.lastLayers;
  if (new File(S + "r3/anim_" + R3_SCENE + ".jsx").exists) {
    $.evalFile(new File(S + "r3/anim_" + R3_SCENE + ".jsx"));
    if (typeof $.global[FN] != "function") throw new Error(FN + " is not defined by anim_" + R3_SCENE + ".jsx");
    $.global[FN](c, L);
  } else log("no anim_" + R3_SCENE + ".jsx yet, built at rest");
  sceneDefault(c, R3_SCENE);
  // The shared grain goes on in the test so the look can be judged, as it will sit over the scene in the film.
  var gr = c.layers.add(r3Item(ROOT + "AE/assets/grain_2048.png")); gr.name = "grain (test only)"; gr.blendingMode = BlendingMode.OVERLAY; opa(gr).setValue(10);
  noMotionBlur();
  app.project.save();
  log("ok: " + c.name + ", " + c.numLayers + " layers, " + KEYLOG.length + " keyed tracks");
} catch (e) { log("ERR line " + e.line + " in " + (e.fileName || "?") + ": " + e.toString()); }
app.endUndoGroup();
app.endSuppressDialogs(false);
flushLog();
