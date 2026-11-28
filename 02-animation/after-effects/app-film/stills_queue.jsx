// Queues stills into a copy of the saved project, so aerender can render them in its own process and the open After Effects stays free. Run through ar_stills.ps1.
// Reads <scratch> one "comp name|time in seconds|output name" per line. Anything the user has queued stays as it is, and isn't rendered.
$.evalFile(new File("<project>"));
try {
  requireFilm();
  var f = new File("<scratch>");
  f.encoding = "UTF-8"; f.open("r");
  var lines = f.read().split(/\r?\n/); f.close();
  var rq = app.project.renderQueue, theirs = rq.numItems, was = [], i;
  for (i = 1; i <= theirs; i++) { was.push(rq.item(i).render); try { rq.item(i).render = false; } catch (e0) {} }
  var outDir = new Folder("<scratch>");
  if (!outDir.exists) outDir.create();
  var n = 0;
  for (var k = 0; k < lines.length; k++) {
    if (!lines[k]) continue;
    var p = lines[k].split("|"), comp = byName(p[0]);
    if (!comp) { log("no comp " + p[0]); continue; }
    var it = rq.items.add(comp);
    // A span running past the comp's end, even by a hair, stops After Effects with a modal warning.
    it.timeSpanStart = Math.min(parseFloat(p[1]), comp.duration - 1 / comp.frameRate); it.timeSpanDuration = 1 / comp.frameRate;
    var om = it.outputModule(1);
    om.applyTemplate("TIFF Sequence with Alpha");
    om.file = new File(outDir.fsName + "/" + p[2] + "_[#].tif");
    n++;
  }
  app.project.save();
  var copy = new File("<scratch>");
  if (copy.exists) copy.remove();
  var ok = app.project.file.copy(copy.fsName);
  for (i = rq.numItems; i > theirs; i--) rq.item(i).remove();
  for (i = 1; i <= theirs; i++) { try { rq.item(i).render = was[i - 1]; } catch (e1) {} }
  app.project.save();
  log("queued " + n + " stills in a copy: " + ok);
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
