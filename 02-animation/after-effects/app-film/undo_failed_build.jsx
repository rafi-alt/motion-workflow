// One-off: takes back the build that stopped halfway, and shows the film's layers and the comps' print before and after, so it can be compared with the stamp.
var S = "<project>";
$.evalFile(new File(S + "moonapp_lib.jsx"));
var TAG = "moonapp anim", HANDS_OFF = "S02 Caption";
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
function print() { return printOf(function (c, l) { return (c.comment == TAG || l.comment == TAG) && c.name != HANDS_OFF && l.name != HANDS_OFF; }); }
function list() { var c = byName("MOONAPP Film"), o = []; for (var i = 1; i <= c.numLayers; i++) o.push(c.layer(i).name); return o.join(" | "); }
try {
  log("before: " + print() + "  " + list());
  app.executeCommand(16);
  log("after:  " + print() + "  " + list());
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
