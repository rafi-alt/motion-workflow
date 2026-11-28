// Read-only: samples animated properties and compares them with the graph they should follow, so "on the user's graphs" is measured rather than assumed.
var S = "<project>";
$.evalFile(new File(S + "moonapp_lib.jsx"));
$.evalFile(new File(S + "moonapp_anim_lib.jsx"));
function check(comp, layerName, getProp, curveName, f0, f1, v0, v1, pick) {
  var l = comp.layer(layerName), p = getProp(l), worst = 0, c = CURVE[curveName];
  for (var i = 1; i < 12; i++) {
    var x = i / 12, f = f0 + (f1 - f0) * x, want = v0 + (v1 - v0) * bezY(c, x), got = p.valueAtTime(f / FPS, true);
    if (pick !== undefined) got = got[pick];
    worst = Math.max(worst, Math.abs(got - want) / Math.abs(v1 - v0));
  }
  log(curveName + " " + comp.name + " > " + layerName + " " + p.name + " " + f0 + "-" + f1 + ": worst error " + (worst * 100).toFixed(2) + "% of the move");
}
try {
  var m = byName("MOONAPP Film"), b = byName("S03 Verse Breakdown"), e = byName("S10 End"), T6 = 1276;
  check(m, "S03 Verse Breakdown", scl, "B1", T6 - 26, T6, 100, 240, 0);
  check(m, "S03 Verse Breakdown", pos, "B1", T6 - 26, T6, 400, 812, 1);
  check(b, "push warm", opa, "G5", T6 - 18, T6 - 3, 15, 100);
  check(b, "push light", opa, "B1", T6 - 18, T6 - 1, 0, 75);
  check(b, "light over the cut", opa, "B1", T6 - 7, T6 - 1, 0, 100);
  check(e, "moonapp reading", scl, "B2", 0, 30, 13, 37.7, 0);
  check(e, "light at the cut", scl, "G5", 0, 36, 100, 33, 0);
  check(e, "halo warm", scl, "G5", 0, 36, 330, 100, 0);
  check(e, "halo gold", opa, "G1", 0, 36, 70, 46);
  check(e, "sunburst", scl, "G6", 18, 60, 88, 100, 0);
} catch (e0) { log("ERR line " + e0.line + ": " + e0.toString()); }
flushLog();
