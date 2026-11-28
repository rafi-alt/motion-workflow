// Read-only, run on the round 3 project by ae_r3.ps1. Measures what the user asked for instead of assuming it: nothing linear, no motion blur anywhere, their own layers exactly as they are in the film, and the live TextEvo on every text.
var S = "<project>";
$.evalFile(new File(S + "moonapp_lib.jsx"));
var seen = {}, total = 0, bad = 0, used = [];
function typeName(t) { return t == KeyframeInterpolationType.LINEAR ? "LINEAR" : (t == KeyframeInterpolationType.HOLD ? "HOLD" : "BEZIER"); }
function walk(c, l, p) {
  for (var i = 1; i <= p.numProperties; i++) {
    var q = p.property(i);
    if (q.propertyType == PropertyType.PROPERTY) {
      if (!q.canVaryOverTime || q.numKeys == 0 || q.matchName == "ADBE Marker") continue;
      for (var k = 1; k <= q.numKeys; k++) {
        total++;
        var a = q.keyInInterpolationType(k), b = q.keyOutInterpolationType(k);
        if (a != KeyframeInterpolationType.BEZIER || b != KeyframeInterpolationType.BEZIER) { bad++; if (bad <= 30) log("NOT BEZIER " + c.name + " > " + l.name + " > " + q.name + " key " + k + " at f" + Math.round(q.keyTime(k) * 30) + ": in " + typeName(a) + ", out " + typeName(b)); }
      }
    } else walk(c, l, q);
  }
}
function comps(c) {
  if (seen[c.id]) return;
  seen[c.id] = 1; used.push(c);
  var before = total;
  for (var i = 1; i <= c.numLayers; i++) {
    var l = c.layer(i);
    walk(c, l, l);
    if (l.source instanceof CompItem) comps(l.source);
  }
  log(c.name + ": " + (total - before) + " keys");
}
function rv(v) { if (v instanceof Array) { var o = []; for (var i = 0; i < v.length; i++) o.push(Math.round(v[i] * 1000) / 1000); return "[" + o.join(",") + "]"; } return typeof v == "number" ? Math.round(v * 1000) / 1000 : String(v); }
// A print of one layer: its timing, switches, blend, effects, and every key with its value and its ease.
function printOf(l) {
  var s = [l.name, l.inPoint.toFixed(3), l.outPoint.toFixed(3), l.startTime.toFixed(3), l.enabled, l.blendingMode, l.hasTrackMatte, l.isTrackMatte];
  function tree(p) {
    for (var i = 1; i <= p.numProperties; i++) {
      var q = p.property(i);
      if (q.propertyType == PropertyType.PROPERTY) {
        if (q.propertyValueType == PropertyValueType.NO_VALUE || q.propertyValueType == PropertyValueType.CUSTOM_VALUE) continue;
        var t = q.propertyValueType == PropertyValueType.SHAPE || q.propertyValueType == PropertyValueType.TEXT_DOCUMENT;
        if (!t) { try { s.push(q.matchName + "=" + rv(q.value)); } catch (e) {} }
        if (q.canSetExpression && q.expressionEnabled) s.push("expr " + q.expression);
        if (q.canVaryOverTime) for (var k = 1; k <= q.numKeys; k++) {
          s.push(q.matchName + "@" + q.keyTime(k).toFixed(3));
          if (!t) s.push(rv(q.keyValue(k)));
          try { var e0 = q.keyInTemporalEase(k), e1 = q.keyOutTemporalEase(k); s.push(rv(e0[0].speed) + "," + rv(e0[0].influence) + "," + rv(e1[0].speed) + "," + rv(e1[0].influence)); } catch (e2) {}
        }
      } else tree(q);
    }
  }
  tree(l);
  return s.join("|");
}
try {
  var m = byName("MOONAPP Film restyle3"), f = byName("MOONAPP Film");
  comps(m);
  log("TOTAL " + total + " keys in the comps the film uses, " + bad + " not Bezier");
  var i, k, on = [], layersOn = [], motion = [], MOTION = /motion|directional|OFMotion|Pixel Motion|Force Motion|Time Blend|Echo/i, nComps = 0, nLayers = 0;
  for (i = 1; i <= app.project.numItems; i++) {
    var c = app.project.item(i);
    if (!(c instanceof CompItem)) continue;
    nComps++;
    if (c.motionBlur) on.push(c.name);
    for (k = 1; k <= c.numLayers; k++) {
      var l = c.layer(k); nLayers++;
      try { if (l.motionBlur) layersOn.push(c.name + " > " + l.name); } catch (e3) {}
      var fx = l.property("ADBE Effect Parade");
      if (!fx) continue;
      for (var j = 1; j <= fx.numProperties; j++) if (MOTION.test(fx.property(j).matchName) || MOTION.test(fx.property(j).name)) motion.push(c.name + " > " + l.name + " > " + fx.property(j).name);
    }
  }
  log(nComps + " comps, " + nLayers + " layers. Motion blur on: comps " + on.length + " " + on.join(" ; ") + ", layers " + layersOn.length + " " + layersOn.join(" ; ") + ", motion-type effects " + motion.length + " " + motion.join(" ; "));
  // The user's own layers against the film's: every value, key and ease.
  var theirs = ["Shape Layer 2", "Black Solid 1", "S02 Caption", "S01 Tap", "Blender intro (approved plate)"], same = 0;
  for (i = 0; i < theirs.length; i++) {
    var a = printOf(m.layer(theirs[i])), b = printOf(f.layer(theirs[i]));
    if (a == b) { same++; log("same as the film: " + theirs[i] + " (" + a.length + " characters of print)"); } else { log("DIFFERENT: " + theirs[i]); var x = a.split("|"), y = b.split("|"); for (k = 0; k < x.length; k++) if (x[k] != y[k]) { log("  first difference: " + x[k] + " vs " + y[k]); break; } }
  }
  log("their layers unchanged: " + same + " of " + theirs.length);
  log("order: " + (function () { var o = []; for (var n = 1; n <= m.numLayers; n++) o.push(n + " " + m.layer(n).name + " " + Math.round(m.layer(n).inPoint * 30) + "-" + Math.round(m.layer(n).outPoint * 30)); return o.join(" | "); })());
  // Text with no TextEvo in the film's comps, to look at by hand.
  var noEvo = [], evo = 0;
  for (i = 0; i < used.length; i++) for (k = 1; k <= used[i].numLayers; k++) {
    var t = used[i].layer(k);
    if (!(t instanceof TextLayer)) continue;
    if (t.property("ADBE Effect Parade").property("Pseudo/textevo")) evo++; else noEvo.push(used[i].name + " > " + t.name);
  }
  log("text with TextEvo: " + evo + ". Without: " + noEvo.length + " " + noEvo.join(" ; "));
  // Reading time of every text, in frames: from when its last word has landed to when it starts to leave, or its picture starts to be wiped away. The rule is 90.
  var rows = [], vc = byName("R3 Verse");
  for (i = 0; i < used.length; i++) for (k = 1; k <= used[i].numLayers; k++) {
    var tx = used[i].layer(k);
    if (!(tx instanceof TextLayer)) continue;
    var sfx = tx.property("ADBE Effect Parade").property("Pseudo/textevo");
    if (!sfx || !sfx.property("Pseudo/textevo-0001").numKeys) continue;
    var fi = Math.round(sfx.property("Pseudo/textevo-0001").keyTime(1) * 30), str = tx.property("ADBE Text Properties").property("ADBE Text Document").value.text.replace(/^\s+|\s+$/g, "");
    var land = Math.round(fi + sfx.property("Pseudo/textevo-0002").value * (str.split(/\s+/).length - 1) + 8);
    var op = tx.property("ADBE Transform Group").property("ADBE Opacity"), fo = Math.round(tx.outPoint * 30);
    for (var q = 1; q < op.numKeys; q++) if (op.keyValue(q + 1) < op.keyValue(q)) { fo = Math.round(op.keyTime(q) * 30); break; }
    for (var n = 1; n <= vc.numLayers; n++) if (vc.layer(n).source == used[i]) fo = Math.min(fo, Math.round(vc.layer(n).outPoint * 30) - (/ text$/.test(used[i].name) ? 0 : 36));
    fo = Math.min(fo, 1470);
    rows.push({r: fo - land, s: (fo - land) + " f  " + used[i].name + " > " + tx.name + " '" + str.replace(/[\r\n]+/g, " ").substring(0, 44) + "' lands " + land + ", leaves " + fo});
  }
  rows.sort(function (a, b) { return a.r - b.r; });
  for (i = 0; i < rows.length; i++) log(rows[i].s);
} catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
flushLog();
