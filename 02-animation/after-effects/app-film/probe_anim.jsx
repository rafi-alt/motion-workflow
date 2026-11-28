// Read-only: the geometry the animation script needs. Changes nothing in the project.
$.evalFile(new File("<project>"));
$.evalFile(new File("<project>"));
try {
  var ids = ["1:2:m", "1:2:4", "1:2:3", "1:2:2", "1:2:1"];
  for (var i = 0; i < ids.length; i++) { var d = ARABIC.verse[ids[i]]; log(ids[i] + " cx " + d.cx + " cy " + d.cy + " w " + d.w + " h " + d.h + " stroke " + d.stroke + " contours " + d.c.length); }
  for (var r in ARABIC.root) { var L = ARABIC.root[r], s = r + ":"; for (var j = 0; j < L.length; j++) { s += " [" + j + " w " + L[j].w + " h " + L[j].h; for (var kk in L[j]) if (kk != "c" && kk != "w" && kk != "h") s += " " + kk + "=" + L[j][kk]; s += "]"; } log(s); }
  var names = ["moonapp-normal.png", "moonapp-smile.png", "moonapp-reading.png", "text-logo.png", "chain_band.png", "bg_forest.png", "grain_2048.png"];
  for (var n = 0; n < names.length; n++) { var it = byName(names[n]); log(names[n] + " " + (it ? it.width + "x" + it.height : "missing")); }
  var c = byName("S04 Word 1 al-hamdu");
  var want = ["meaning", "note", "translit", "translit sticker", "root label", "moonapp peeking", "panel", "chain lit", "hero word", "row word 1"];
  for (var w = 0; w < want.length; w++) { var l = c.layer(want[w]); if (l) { var q = pos(l).value, a = anc(l).value, sc = scl(l).value; log(want[w] + " pos " + q[0] + "," + q[1] + " anc " + a[0] + "," + a[1] + " scale " + sc[0]); if (l instanceof TextLayer) { var rr = l.sourceRectAtTime(0, false); log("   rect " + rr.left + "," + rr.top + " " + rr.width + "x" + rr.height); } } }
  log("render templates: " + app.project.renderQueue.numItems + " queued; AME " + app.project.renderQueue.canQueueInAME);
  log("shutter " + c.shutterAngle + " phase " + c.shutterPhase + " samples " + c.motionBlurSamplesPerFrame + " adaptive " + c.motionBlurAdaptiveSampleLimit);
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
