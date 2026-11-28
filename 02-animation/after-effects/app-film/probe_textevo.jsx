// Read-only: everything on the user's citation layer, TextEvo and its text animators in full, so the same animation can go onto the other text. Saves nothing.
var S = "<project>";
$.evalFile(new File(S + "moonapp_lib.jsx"));
var out = [];
function rv(v) {
  if (v instanceof Array) { var o = []; for (var i = 0; i < v.length; i++) o.push(Math.round(v[i] * 1000) / 1000); return "[" + o.join(",") + "]"; }
  return typeof v == "number" ? Math.round(v * 1000) / 1000 : (typeof v == "string" ? v : "~");
}
function ease(a) { var o = []; for (var i = 0; i < a.length; i++) o.push(Math.round(a[i].influence * 10) / 10 + "/" + Math.round(a[i].speed * 10) / 10); return o.join(";"); }
function walk(p, pad) {
  for (var i = 1; i <= p.numProperties; i++) {
    var q = p.property(i), line = pad + i + " " + q.name + " [" + q.matchName + "]";
    if (q.propertyType == PropertyType.PROPERTY) {
      var v = "", extra = "";
      try { if (q.propertyValueType != PropertyValueType.NO_VALUE) v = rv(q.value); } catch (e0) { v = "?"; }
      try {
        if (q.canVaryOverTime && q.numKeys > 0) for (var k = 1; k <= q.numKeys; k++) extra += " | key " + Math.round(q.keyTime(k) * 30) + "f=" + rv(q.keyValue(k)) + " in " + q.keyInInterpolationType(k) + "<" + ease(q.keyInTemporalEase(k)) + "> out " + q.keyOutInterpolationType(k) + "<" + ease(q.keyOutTemporalEase(k)) + ">";
        if (q.canSetExpression && q.expressionEnabled) extra += " | EXPR: " + q.expression.replace(/[\r\n]+/g, " // ");
      } catch (e1) { extra += " | ?" + e1; }
      out.push(line + " = " + v + extra);
    } else { out.push(line + (q.enabled === false ? " (off)" : "")); walk(q, pad + "  "); }
  }
}
try {
  var c = byName("S02 Caption"), l = c.layer("citation"), d = l.property("ADBE Text Properties").property("ADBE Text Document").value;
  out.push("comp " + c.name + " " + c.width + "x" + c.height + " dur " + c.duration + " mb " + c.motionBlur);
  out.push("text '" + d.text + "' font " + d.font + " size " + d.fontSize + " fill " + rv(d.fillColor) + " tracking " + d.tracking + " justification " + d.justification);
  out.push("layer in " + l.inPoint * 30 + " out " + l.outPoint * 30 + " start " + l.startTime * 30 + " mb " + l.motionBlur + " threeD " + l.threeDLayer + " adj " + l.adjustmentLayer);
  walk(l, "");
  var f = new File(S + "_textevo.txt"); f.encoding = "UTF-8"; f.open("w"); f.write(out.join("\n") + "\n"); f.close();
  log(out.length + " lines. Pseudo/textevo addable: " + l.property("ADBE Effect Parade").canAddProperty("Pseudo/textevo"));
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
