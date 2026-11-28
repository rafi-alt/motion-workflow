// Read-only: compares a cloned TextEvo with the user's own, property by property, and samples what the selector returns over time.
var S = "<project>";
$.evalFile(new File(S + "moonapp_lib.jsx"));
var out = [];
function rv(v) {
  if (v instanceof Array) { var o = []; for (var i = 0; i < v.length; i++) o.push(Math.round(v[i] * 1000) / 1000); return "[" + o.join(",") + "]"; }
  return typeof v == "number" ? Math.round(v * 1000) / 1000 : (typeof v == "string" ? v : "~");
}
function showLayer(c, name, times) {
  var l = c.layer(name), an = l.property("ADBE Text Properties").property("ADBE Text Animators"), i, q;
  out.push("=== " + c.name + " > " + name + " in " + l.inPoint * 30 + " out " + l.outPoint * 30 + " animators " + an.numProperties);
  var fx = l.property("ADBE Effect Parade");
  for (i = 1; i <= fx.numProperties; i++) out.push("  effect " + i + " " + fx.property(i).name + " [" + fx.property(i).matchName + "] on " + fx.property(i).enabled);
  var ev = fx.property("Pseudo/textevo");
  if (ev) {
    var st = ev.property("Pseudo/textevo-0001"), s = "  Strength keys " + st.numKeys + ":";
    for (i = 1; i <= st.numKeys; i++) s += " " + Math.round(st.keyTime(i) * 30) + "f=" + rv(st.keyValue(i));
    out.push(s);
    out.push("  Delay " + rv(ev.property("Pseudo/textevo-0002").value) + " Direction " + rv(ev.property("Pseudo/textevo-0003").value) + " PosY " + rv(ev.property("Pseudo/textevo-0014").value) + " Opacity " + rv(ev.property("Pseudo/textevo-0038").value) + " Blur " + rv(ev.property("Pseudo/textevo-0047").value));
  }
  for (var a = 1; a <= an.numProperties; a++) {
    var A = an.property(a), sels = A.property("ADBE Text Selectors"), ap = A.property("ADBE Text Animator Properties");
    out.push("  animator " + a + " " + A.name + " enabled " + A.enabled + " selectors " + sels.numProperties + " props " + ap.numProperties);
    for (i = 1; i <= sels.numProperties; i++) {
      var se = sels.property(i);
      out.push("    selector " + se.name + " [" + se.matchName + "] enabled " + se.enabled);
      for (var j = 1; j <= se.numProperties; j++) {
        q = se.property(j);
        if (q.propertyType != PropertyType.PROPERTY) continue;
        var ex = "";
        try { if (q.canSetExpression) ex = " exprOn " + q.expressionEnabled + " err '" + q.expressionError + "' len " + q.expression.length; } catch (e0) {}
        out.push("      " + q.name + " [" + q.matchName + "] = " + rv(q.value) + ex);
        if (q.matchName == "ADBE Text Expressible Amount") for (var t = 0; t < times.length; t++) out.push("        at " + times[t] + "f: " + rv(q.valueAtTime(times[t] / 30, false)));
      }
    }
    for (i = 1; i <= ap.numProperties; i++) {
      q = ap.property(i);
      var on = false; try { on = q.canSetExpression && q.expressionEnabled; } catch (e1) {}
      if (on) out.push("    prop " + q.name + " [" + q.matchName + "] = " + rv(q.value) + " err '" + q.expressionError + "' expr: " + q.expression.substr(0, 70).replace(/[\r\n]+/g, " "));
    }
  }
}
try {
  var b = byName("S03 Verse Breakdown"), cap = byName("S02 Caption");
  showLayer(cap, "citation", [0, 2, 6, 12, 30, 50]);
  showLayer(b, "W1 note", [470, 472, 474, 478, 484, 490, 500, 520]);
  showLayer(b, "W1 meaning", [450, 452, 454, 458, 470]);
  var f = new File(S + "_evo_probe.txt"); f.encoding = "UTF-8"; f.open("w"); f.write(out.join("\n") + "\n"); f.close();
  log(out.length + " lines");
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
