// EP1 review pass, second follow-up: the join at 50.29 took "the" off "the crew heard". Frame 1204 keeps "the" and loses "way".
(function () {
  var LOGF = new File("<project>");
  LOGF.open("w"); LOGF.close();
  function lg(s) { LOGF.open("a"); LOGF.encoding = "UTF-8"; LOGF.writeln(new Date().toTimeString().substr(0, 8) + "  " + s); LOGF.close(); }
  app.beginUndoGroup("EP1 review pass — restore 'the'");
  try {
    var main = null, k;
    for (k = 1; k <= app.project.numItems; k++) if (app.project.item(k) instanceof CompItem && app.project.item(k).id === 10) main = app.project.item(k);
    function A(re) { for (var n = 1; n <= main.numLayers; n++) if (re.test(main.layer(n).name)) return main.layer(n); throw new Error("no " + re); }
    var cut = 1204 / 24, a = A(/^A\s+98\.55/), b = A(/^A\s+106\.55/), end = 55.25;
    a.outPoint = cut;
    b.inPoint = cut; b.outPoint = end;
    lg(a.name + " " + a.inPoint.toFixed(3) + "-" + a.outPoint.toFixed(3));
    lg(b.name + " " + b.inPoint.toFixed(3) + "-" + b.outPoint.toFixed(3) + " src at in " + (b.inPoint - b.startTime).toFixed(3));
    lg("done");
  } catch (err) { lg("FATAL line " + err.line + ": " + err.message); }
  app.endUndoGroup();
})();
