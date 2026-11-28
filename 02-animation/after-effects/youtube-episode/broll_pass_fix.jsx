// EP1 review pass, follow-up: setting inPoint on the A-roll layers (negative start time) moved their outPoint, so the
// three ends are set back; the kerb shot starts earlier because C1085 is only 6.5 s long.
(function () {
  var LOGF = new File("<project>");
  LOGF.open("w"); LOGF.close();
  function lg(s) { LOGF.open("a"); LOGF.encoding = "UTF-8"; LOGF.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); LOGF.close(); }
  app.beginUndoGroup("EP1 review pass — fix ends");
  try {
    var main = null, k;
    for (k = 1; k <= app.project.numItems; k++) if (app.project.item(k) instanceof CompItem && app.project.item(k).id === 10) main = app.project.item(k);
    function A(re) { for (var n = 1; n <= main.numLayers; n++) if (re.test(main.layer(n).name)) return main.layer(n); throw new Error("no " + re); }
    var l;
    l = A(/^A\s+106\.55/); l.outPoint = 55.25; lg(l.name + " " + l.inPoint.toFixed(3) + "-" + l.outPoint.toFixed(3) + " stretch " + l.stretch);
    l = A(/^A\s+262\.52/); l.outPoint = 160.1667; lg(l.name + " " + l.inPoint.toFixed(3) + "-" + l.outPoint.toFixed(3) + " stretch " + l.stretch);
    l = A(/^A\s+399\.35/); l.outPoint = 242.2083; lg(l.name + " " + l.inPoint.toFixed(3) + "-" + l.outPoint.toFixed(3) + " stretch " + l.stretch);
    var b = A(/^B\s+crew at the kerb/), a = 186.125, e = 188.0, S = b.property("ADBE Transform Group").property("ADBE Scale"), q;
    while (S.numKeys) S.removeKey(1);
    b.startTime = a - 4.6; b.inPoint = a; b.outPoint = e;
    S.setValueAtTime(a, [50, 50, 100]); S.setValueAtTime(e - 1 / 24, [51.5, 51.5, 100]);
    for (q = 1; q <= S.numKeys; q++) {
      S.setInterpolationTypeAtKey(q, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
      S.setTemporalEaseAtKey(q, [new KeyframeEase(0, 85), new KeyframeEase(0, 85), new KeyframeEase(0, 85)], [new KeyframeEase(0, 40), new KeyframeEase(0, 40), new KeyframeEase(0, 40)]);
    }
    lg(b.name + " " + b.inPoint.toFixed(3) + "-" + b.outPoint.toFixed(3));
    // audit: every layer ordered sanely
    var bad = 0;
    for (k = 1; k <= main.numLayers; k++) { var x = main.layer(k); if (x.outPoint <= x.inPoint || x.outPoint > main.duration + 0.01 || x.inPoint < -0.01) { bad++; lg("BAD " + k + " " + x.name + " " + x.inPoint + "-" + x.outPoint); } }
    lg("audit: " + bad + " bad of " + main.numLayers + " — done");
  } catch (err) { lg("FATAL line " + err.line + ": " + err.message); }
  app.endUndoGroup();
})();
