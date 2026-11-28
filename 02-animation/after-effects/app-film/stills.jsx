// Renders design stills through the render queue as TIFF frames (no video, so Media Encoder isn't needed).
// Reads <scratch> one "comp name|time in seconds|output name" per line.
$.evalFile(new File("<project>"));
try {
  requireFilm();
  var f = new File("<scratch>");
  f.encoding = "UTF-8"; f.open("r");
  var lines = f.read().split(/\r?\n/); f.close();
  var rq = app.project.renderQueue;
  for (var i = rq.numItems; i >= 1; i--) rq.item(i).remove();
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
  var t0 = new Date().getTime();
  rq.render();
  log("rendered " + n + " stills in " + ((new Date().getTime() - t0) / 1000) + " s");
  var off = {};
  off[RQItemStatus.DONE] = 0;
  for (var q = 1; q <= rq.numItems; q++) if (rq.item(q).status != RQItemStatus.DONE) log("not done: " + rq.item(q).comp.name + " " + rq.item(q).outputModule(1).file.name + " status " + rq.item(q).status + " (DONE is " + RQItemStatus.DONE + ", ERR_STOPPED " + RQItemStatus.ERR_STOPPED + ", USER_STOPPED " + RQItemStatus.USER_STOPPED + ", QUEUED " + RQItemStatus.QUEUED + ")");
  for (var j = rq.numItems; j >= 1; j--) rq.item(j).remove();
  app.project.save();
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
