// One-off, for when the only hand edits to the animated comps are ones the user has told this script to replace. Check them first with dump_now.jsx and a diff against the last build's dump.
// Rewrites the stamp to the comps as they stand, with the same print as animate_film.jsx, so the next rebuild can go ahead. Saves nothing else.
var S = "<project>";
$.evalFile(new File(S + "moonapp_lib.jsx"));
var TAG = "moonapp anim", HANDS_OFF = "S02 Caption", STAMP = new File(S + "_anim_fingerprint.txt");
function printOf(wanted) {
  var n = 0, sum = 0, h = 7;
  function mix(s) { s = String(s); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1000000007; }
  function walk(p) {
    for (var i = 1; i <= p.numProperties; i++) {
      var q = p.property(i);
      if (q.propertyType == PropertyType.PROPERTY) { if (q.canVaryOverTime && q.numKeys > 0 && q.matchName != "ADBE Marker") { n += q.numKeys; sum += q.keyTime(1) + q.keyTime(q.numKeys); } }
      else walk(q);
    }
  }
  function look(l) {
    walk(l);
    mix(l.name); mix(l.enabled); mix(l.inPoint.toFixed(3)); mix(l.outPoint.toFixed(3));
    if (l instanceof AVLayer || l instanceof ShapeLayer || l instanceof TextLayer) mix(l.blendingMode);
    var fx = fxp(l); if (fx) for (var i = 1; i <= fx.numProperties; i++) { mix(fx.property(i).matchName); mix(fx.property(i).enabled); }
    var t = l.property("ADBE Transform Group");
    for (var j = 1; j <= t.numProperties; j++) { var q = t.property(j); if (q.numKeys == 0 && !q.expressionEnabled && q.value !== undefined) mix(q.value); }
  }
  for (var k = 1; k <= app.project.numItems; k++) {
    var it = app.project.item(k);
    if (it instanceof CompItem) for (var l = 1; l <= it.numLayers; l++) if (wanted(it, it.layer(l))) look(it.layer(l));
  }
  return n + ":" + sum.toFixed(2) + "|" + h;
}
try {
  STAMP.open("r"); var was = STAMP.read(); STAMP.close();
  var now = printOf(function (c, l) { return (c.comment == TAG || l.comment == TAG) && c.name != HANDS_OFF && l.name != HANDS_OFF; });
  STAMP.encoding = "UTF-8"; STAMP.open("w"); STAMP.write(now); STAMP.close();
  log("stamp was " + was + ", now " + now);
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
