// Lifts the under-exposed flight-case B-roll before the shared grade (Levels on the layer itself), saves, previews in AME.
var LF = new File("<project>");
function ll(s) { LF.open("a"); LF.encoding = "UTF-8"; LF.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); LF.close(); }
try {
  var main = null;
  for (var k = 1; k <= app.project.numItems; k++) if (app.project.item(k) instanceof CompItem && app.project.item(k).name == "EP1 — MAIN (first minute)") main = app.project.item(k);
  app.beginUndoGroup("Lift lens-case B-roll");
  for (var i = 1; i <= main.numLayers; i++) {
    var L = main.layer(i);
    if (L.comment != "v2 broll" || L.name.indexOf("lens case") < 0) continue;
    var fx = L.property("ADBE Effect Parade");
    while (fx.numProperties) fx.property(1).remove();
    var lv = fx.addProperty("ADBE Easy Levels2"); lv.name = "MATCH — lift (under-exposed clip)";
    lv.property("ADBE Easy Levels2-0004").setValue(0.8);
    lv.property("ADBE Easy Levels2-0005").setValue(1.15);
    ll("lifted " + L.name);
  }
  app.endUndoGroup();
  app.project.save(); ll("saved");
  PREVIEW = {start: 30.8, dur: 2.6, name: "broll_case_check"};
  $.evalFile(new File("<project>"));
  ll("check sent to Media Encoder");
} catch (err) { var m = "?"; try { m = "line " + String(err.line) + ": " + String(err.message); } catch (x) {} ll("ERROR " + m); }
