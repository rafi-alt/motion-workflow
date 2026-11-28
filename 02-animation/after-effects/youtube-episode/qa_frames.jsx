app.beginSuppressDialogs();
var out = new File("<project>"); out.open("w");
try {
  var main = null;
  for (var i = 1; i <= app.project.numItems; i++) if (app.project.item(i).name.indexOf("EP1 — MAIN") == 0) main = app.project.item(i);
  var times = [1.5,8.5,9.9,10.2,10.6,11.6,12.2,12.4,13.4,14.6,17.6,19.2,20.4,21.8,22.4,34.4,35.4,36.8,38.6,39.4,40.0,41.2,43.4,45.2,45.5,46.6,48.0,49.6,50.1,54.6,55.3];
  for (var k = 0; k < times.length; k++) {
    var t = times[k];
    var f = new File("<project>" + ("000" + Math.round(t * 10)).slice(-4) + ".png");
    main.saveFrameToPng(t, f);
  }
  out.writeln("queued " + times.length);
} catch (e) { out.writeln("ERR " + e.line + " " + e); }
out.close();
app.endSuppressDialogs(false);
