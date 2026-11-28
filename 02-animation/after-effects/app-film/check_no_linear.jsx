// Read-only: walks every comp the film uses and reports any keyframe that isn't Bezier on both sides. "Nothing linear" is measured here rather than assumed.
var S = "<project>";
$.evalFile(new File(S + "moonapp_lib.jsx"));
var total = 0, bad = 0, flat = 0, seen = {};
function typeName(t) { return t == KeyframeInterpolationType.LINEAR ? "LINEAR" : (t == KeyframeInterpolationType.HOLD ? "HOLD" : "BEZIER"); }
function walk(c, l, p) {
  for (var i = 1; i <= p.numProperties; i++) {
    var q = p.property(i);
    if (q.propertyType == PropertyType.PROPERTY) {
      if (!q.canVaryOverTime || q.numKeys == 0 || q.matchName == "ADBE Marker") continue;
      for (var k = 1; k <= q.numKeys; k++) {
        total++;
        var a = q.keyInInterpolationType(k), b = q.keyOutInterpolationType(k);
        if (a != KeyframeInterpolationType.BEZIER || b != KeyframeInterpolationType.BEZIER) { bad++; if (bad <= 40) log("NOT BEZIER " + c.name + " > " + l.name + " > " + q.name + " key " + k + " at f" + Math.round(q.keyTime(k) * 30) + ": in " + typeName(a) + ", out " + typeName(b)); }
      }
    } else walk(c, l, q);
  }
}
function comps(c) {
  if (seen[c.id]) return;
  seen[c.id] = 1;
  var before = total;
  for (var i = 1; i <= c.numLayers; i++) {
    var l = c.layer(i);
    walk(c, l, l);
    if (l.source instanceof CompItem) comps(l.source);
  }
  log(c.name + ": " + (total - before) + " keys");
}
try {
  comps(byName("MOONAPP Film"));
  log("TOTAL " + total + " keys, " + bad + " not Bezier");
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
