// Read-only: every key, blend mode, effect and switch in the film as it stands right now, so hand work can be seen before anything is rebuilt. Saves nothing.
var S = "<project>";
$.evalFile(new File(S + "moonapp_lib.jsx"));
var keys = [], looks = [], seen = {}, total = 0;
function rv(v) {
  if (v instanceof Array) { var o = []; for (var i = 0; i < v.length; i++) o.push(Math.round(v[i] * 10) / 10); return "[" + o.join(",") + "]"; }
  return typeof v == "number" ? Math.round(v * 100) / 100 : "~";
}
function ease(a) { try { var o = []; for (var i = 0; i < a.length; i++) o.push(Math.round(a[i].influence * 10) / 10 + "/" + Math.round(a[i].speed * 10) / 10); return o.join(";"); } catch (e) { return "?"; } }
function walk(c, l, p, path) {
  for (var i = 1; i <= p.numProperties; i++) {
    var q = p.property(i);
    if (q.propertyType == PropertyType.PROPERTY) {
      if (q.matchName == "ADBE Marker") continue;
      var n = 0, ex = "";
      try { if (q.canVaryOverTime) n = q.numKeys; if (q.canSetExpression && q.expressionEnabled) ex = q.expression; } catch (e0) {}
      if (n > 0) {
        var s = c.name + " | " + l.name + " | " + q.name + " |", e = "";
        for (var k = 1; k <= n; k++) {
          s += " " + Math.round(q.keyTime(k) * 30) + "f=" + rv(q.keyValue(k));
          var ki = q.keyInInterpolationType(k), ko = q.keyOutInterpolationType(k);
          e += " " + (ki == KeyframeInterpolationType.BEZIER ? "" : (ki == KeyframeInterpolationType.LINEAR ? "L" : "H")) + (ko == KeyframeInterpolationType.BEZIER ? "" : (ko == KeyframeInterpolationType.LINEAR ? "L" : "H")) + "<" + ease(q.keyInTemporalEase(k)) + ">" + ease(q.keyOutTemporalEase(k));
        }
        keys.push(s + " @@" + path + "/" + q.matchName + " ##" + e);
        total += n;
      }
      if (ex) looks.push("  expr " + q.name + ": " + ex.replace(/[\r\n]+/g, " ").substr(0, 90));
    } else walk(c, l, q, path + "/" + q.matchName);
  }
}
function comps(c) {
  if (seen[c.id]) return;
  seen[c.id] = 1;
  looks.push("=== " + c.name + " | " + Math.round(c.duration * 30) + "f | " + c.width + "x" + c.height + " | fps " + c.frameRate + " | comment '" + c.comment + "' | mb " + c.motionBlur + " " + c.motionBlurSamplesPerFrame + "/" + c.motionBlurAdaptiveSampleLimit);
  for (var i = 1; i <= c.numLayers; i++) {
    var l = c.layer(i), fx = [], t = l.property("ADBE Transform Group"), un = [];
    var ef = l.property("ADBE Effect Parade");
    if (ef) for (var j = 1; j <= ef.numProperties; j++) fx.push(ef.property(j).name + (ef.property(j).enabled ? "" : " (off)"));
    for (var u = 1; u <= t.numProperties; u++) { var q = t.property(u); if (q.numKeys == 0 && !q.expressionEnabled) { try { un.push(q.name.charAt(0) + q.name.charAt(1) + rv(q.value)); } catch (e1) {} } }
    var mode = "";
    try { mode = String(l.blendingMode); } catch (e2) {}
    var mk = 0; try { mk = l.property("ADBE Mask Parade").numProperties; } catch (e3) {}
    looks.push(i + " " + l.name + " | " + (l.source ? (l.source.name || "") : "") + " | in " + Math.round(l.inPoint * 30) + " out " + Math.round(l.outPoint * 30) + " start " + Math.round(l.startTime * 30) + " | blend " + mode + " | on " + l.enabled + " | mb " + l.motionBlur + " | parent " + (l.parent ? l.parent.name : "-") + " | masks " + mk + " | fx [" + fx.join(", ") + "] | " + un.join(" ") + " | comment '" + l.comment + "'");
    walk(c, l, l, "");
    if (l.source instanceof CompItem) comps(l.source);
  }
}
function dumpTo(name, lines) { var f = new File(S + name); f.encoding = "UTF-8"; f.open("w"); f.write(lines.join("\n") + "\n"); f.close(); }
try {
  var m = byName("MOONAPP Film");
  log("project " + app.project.file.fsName + " | active item " + (app.project.activeItem ? app.project.activeItem.name : "none") + " | render queue items " + app.project.renderQueue.numItems + " | rendering " + app.project.renderQueue.rendering);
  comps(m);
  dumpTo("_now_keys.txt", keys);
  dumpTo("_now_layers.txt", looks);
  log("TOTAL " + total + " keys on " + keys.length + " properties. Project items " + app.project.numItems);
  var names = [];
  for (var i = 1; i <= app.project.numItems; i++) { var it = app.project.item(i); if (it instanceof CompItem && !seen[it.id]) names.push(it.name); }
  log("comps not in the film: " + names.join(" ; "));
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
