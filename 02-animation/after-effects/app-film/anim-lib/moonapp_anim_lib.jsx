// Moonapp film animation helpers. Comps run at 30 fps and every time is given in frames.
// Easing = the graphs the user supplied, as cubic-bezier (x1, y1, x2, y2), converted to After Effects speed and influence per keyframe.
var FR = 30;
var CURVE = {
  // Their three graphs for this film
  B1: [0.66, 0.00, 0.99, 0.02],   // graph 1: builds up speed into the match cut (x2 1.00 -> 0.99: AE needs influence > 0)
  B2: [0.01, 0.98, 0.34, 1.00],   // graph 2: the next shot starts at that speed and settles (x1 0.00 -> 0.01, same reason)
  B3: [0.55, 0.00, 0.00, 1.00],   // graph 3: the verse expands
  // Their six graphs from the earlier video
  G1: [0.40, 0.00, 0.00, 1.00],   // quick in-out, long settle: text and UI entrances
  G2: [0.64, 0.00, 0.99, 0.00],   // accelerates away: exits
  G3: [0.01, 1.00, 0.36, 1.00],   // leaves at full speed and settles: things that land
  G4: [0.84, 0.00, 0.16, 1.00],   // steep in-out: big moves
  G5: [0.54, 0.00, 0.20, 1.00],   // gentle in-out: medium moves, fades
  G6: [0.60, 0.00, 0.00, 1.00],   // "Flow": big reveals, long tail
  // Read off the Strength keys of their TextEvo on the caption
  EVO: [0.068, 0.988, 0.36, 1.00]
};

function dimsOf(prop) {
  var t = prop.propertyValueType;
  if (t == PropertyValueType.TwoD) return 2;
  if (t == PropertyValueType.ThreeD) return 3;
  return 1;
}
function numeric(prop) {
  var t = prop.propertyValueType;
  return t == PropertyValueType.OneD || t == PropertyValueType.TwoD || t == PropertyValueType.ThreeD ||
         t == PropertyValueType.TwoD_SPATIAL || t == PropertyValueType.ThreeD_SPATIAL;
}

// keys: [[frame, value], ...]; curves: one name per segment. arcs: optional, per segment, how far the path bows sideways as a fraction of its length.
function ak(prop, keys, curves, arcs) {
  var i, idx = [];
  for (i = 0; i < keys.length; i++) prop.setValueAtTime(keys[i][0] / FR, keys[i][1]);
  for (i = 0; i < keys.length; i++) idx.push(prop.nearestKeyIndex(keys[i][0] / FR));
  var n = dimsOf(prop), num = numeric(prop), spatial = prop.isSpatial;
  function ease(a, b, c, side) {      // side "out" (leaving a) or "in" (arriving at b)
    var dt = (b[0] - a[0]) / FR, inf, slope;
    if (side == "out") { inf = c[0] * 100; slope = c[0] > 0 ? c[1] / c[0] : 0; }
    else { inf = (1 - c[2]) * 100; slope = (1 - c[2]) > 0 ? (1 - c[3]) / (1 - c[2]) : 0; }
    inf = Math.max(0.1, Math.min(100, inf));
    var out = [];
    if (!num) { out.push(new KeyframeEase(0, inf)); return out; }
    if (spatial) {
      var d2 = 0;
      for (var q = 0; q < a[1].length; q++) d2 += Math.pow(b[1][q] - a[1][q], 2);
      out.push(new KeyframeEase(slope * Math.sqrt(d2) / dt, inf));
      return out;
    }
    for (var d = 0; d < n; d++) {
      var dv = n == 1 ? (b[1] - a[1]) : (b[1][d] - a[1][d]);
      out.push(new KeyframeEase(slope * dv / dt, inf));
    }
    return out;
  }
  function flat() { var o = []; for (var d = 0; d < (spatial || !num ? 1 : n); d++) o.push(new KeyframeEase(0, 33.33)); return o; }
  for (i = 0; i < keys.length; i++) {
    var k = idx[i];
    var inE = i > 0 ? ease(keys[i - 1], keys[i], CURVE[curves[i - 1]], "in") : flat();
    var outE = i < keys.length - 1 ? ease(keys[i], keys[i + 1], CURVE[curves[i]], "out") : flat();
    prop.setInterpolationTypeAtKey(k, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
    try { prop.setTemporalContinuousAtKey(k, false); prop.setTemporalAutoBezierAtKey(k, false); } catch (e0) {}
    prop.setTemporalEaseAtKey(k, inE, outE);
    if (spatial) {
      var len = prop.keyValue(k).length, tin = [], tout = [], m;
      for (m = 0; m < len; m++) { tin.push(0); tout.push(0); }
      if (arcs && i > 0 && arcs[i - 1]) bow(keys[i - 1][1], keys[i][1], arcs[i - 1], tin, -1);
      if (arcs && i < keys.length - 1 && arcs[i]) bow(keys[i][1], keys[i + 1][1], arcs[i], tout, 1);
      try { prop.setSpatialAutoBezierAtKey(k, false); prop.setSpatialContinuousAtKey(k, false); prop.setSpatialTangentsAtKey(k, tin, tout); } catch (e1) {}
    }
  }
  return prop;
}
// A tangent pair that bows a straight move sideways, so it travels on a slight arc like a hand would.
function bow(a, b, arc, t, side) {
  var dx = b[0] - a[0], dy = b[1] - a[1];
  t[0] = side * dx / 3 - dy * arc;
  t[1] = side * dy / 3 + dx * arc;
}

// Reads like a timeline: new Tk().to(10, 0).to(22, 100, "G1").to(40, 100).on(prop). The curve named on a key is the one arriving at that key.
function Tk() { this.k = []; this.c = []; this.a = []; }
Tk.prototype.to = function (f, v, curve, arc) {
  var n = this.k.length;
  if (n) {
    if (f <= this.k[n - 1][0]) throw new Error("keys out of order: frame " + f + " after " + this.k[n - 1][0]);
    this.c.push(curve || "G5"); this.a.push(arc || 0);
  }
  this.k.push([f, v]);
  return this;
};
Tk.prototype.on = function (prop) {
  if (typeof KEYLOG != "undefined") {
    var l = prop.propertyGroup(prop.propertyDepth), s = l.containingComp.name + " | " + l.name + " | " + prop.name + " |";
    for (var i = 0; i < this.k.length; i++) s += (i ? " -" + this.c[i - 1] + (this.a[i - 1] ? "~arc" + this.a[i - 1] : "") + "-> " : " ") + this.k[i][0] + "f=" + roundV(this.k[i][1]);
    KEYLOG.push(s);
  }
  return ak(prop, this.k, this.c, this.a);
};
function roundV(v) { if (v instanceof Shape) return "(shape)"; if (v instanceof Array) { var o = []; for (var i = 0; i < v.length; i++) o.push(Math.round(v[i] * 10) / 10); return "[" + o.join(",") + "]"; } return Math.round(v * 100) / 100; }

function clearKeys(prop) { while (prop.numKeys > 0) prop.removeKey(1); prop.expression = ""; }
function S3(s) { return [s, s, 100]; }
function span(l, f0, f1) { l.inPoint = f0 / FR; l.outPoint = f1 / FR; }

// ---------- property shortcuts ----------
function strokeW(l, group) { return vecs(l.property("ADBE Root Vectors Group").property(group || "letters")).property("ADBE Vector Graphic - Stroke").property("ADBE Vector Stroke Width"); }
function blurR(l) { return fxp(l).property("ADBE Gaussian Blur 2").property("ADBE Gaussian Blur 2-0001"); }
function shadowDist(l) { return fxp(l).property("ADBE Drop Shadow").property("ADBE Drop Shadow-0004"); }
function shadowSoft(l) { return fxp(l).property("ADBE Drop Shadow").property("ADBE Drop Shadow-0005"); }

// ---------- text ----------
function animator(l, name, rise, fade) {
  var an = l.property("ADBE Text Properties").property("ADBE Text Animators").addProperty("ADBE Text Animator");
  an.name = name;
  var ap = an.property("ADBE Text Animator Properties");
  if (rise) ap.addProperty("ADBE Text Position 3D").setValue([0, rise, 0]);
  if (fade) ap.addProperty("ADBE Text Opacity").setValue(0);
  return an.property("ADBE Text Selectors").addProperty("ADBE Text Selector");
}
// Reads the user's TextEvo off their own layer, as plain values, so a rebuild always picks up whatever they've set on it.
function readEvo(src) {
  var fx = fxp(src).property("Pseudo/textevo"), an = src.property("ADBE Text Properties").property("ADBE Text Animators").property("TextEvo");
  var ap = an.property("ADBE Text Animator Properties"), o = {params: [], props: [], amount: an.property("ADBE Text Selectors").property(1).property("ADBE Text Expressible Amount").expression}, i, q;
  for (i = 1; i <= fx.numProperties; i++) {
    q = fx.property(i);
    if (q.propertyValueType != PropertyValueType.NO_VALUE && q.numKeys == 0) o.params.push([q.matchName, q.value]);
    if (q.matchName == "Pseudo/textevo-0014") o.rise = Math.abs(q.value);
  }
  // The group lists every property an animator could have. Only the ones with an expression are really on it.
  for (i = 1; i <= ap.numProperties; i++) { q = ap.property(i); if (q.canSetExpression && q.expressionEnabled) o.props.push([q.matchName, q.expression]); }
  return o;
}
// Their TextEvo on another text layer: the same effect, animator and expressions, so all its knobs stay live, and their 30-frame Strength move on their graph.
// Two changes they asked for: it comes up from below, and it steps by words. o.stagger: frames from the first word to the last, or o.delay: frames per word. o.up: a shorter rise, for text in a small space.
function textEvo(evo, l, f, o) {
  var i, delay = o.delay, words = l.property("ADBE Text Properties").property("ADBE Text Document").value.text.replace(/^\s+|\s+$/g, "").split(/\s+/).length;
  if (o.stagger !== undefined) delay = words > 1 ? o.stagger / (words - 1) : 0;
  // A script gets this effect as "Unknown Effect", and its expressions find it by name.
  fxp(l).addProperty("Pseudo/textevo").name = "TextEvo";
  var fx = fxp(l).property("Pseudo/textevo");
  for (i = 0; i < evo.params.length; i++) fx.property(evo.params[i][0]).setValue(evo.params[i][1]);
  fx.property("Pseudo/textevo-0014").setValue(o.up || evo.rise);
  fx.property("Pseudo/textevo-0002").setValue(delay);
  new Tk().to(f, 100).to(f + 30, 0, "EVO").on(fx.property("Pseudo/textevo-0001"));
  // Looked up each time: After Effects drops a held property reference as soon as a sibling is added beside it.
  var an = function () { return l.property("ADBE Text Properties").property("ADBE Text Animators").property("TextEvo"); };
  l.property("ADBE Text Properties").property("ADBE Text Animators").addProperty("ADBE Text Animator").name = "TextEvo";
  an().property("ADBE Text Selectors").addProperty("ADBE Text Expressible Selector").name = "textevo";
  an().property("ADBE Text Selectors").property("textevo").property("ADBE Text Range Type2").setValue(3);
  an().property("ADBE Text Selectors").property("textevo").property("ADBE Text Expressible Amount").expression = evo.amount;
  for (i = 0; i < evo.props.length; i++) an().property("ADBE Text Animator Properties").addProperty(evo.props[i][0]).expression = evo.props[i][1];
}
// One phrase lifts a touch as the pen goes under it, and settles back by f2.
function liftPhrase(l, a, b, f0, f1, f2, rise) {
  var sel = animator(l, "pen lift " + a, rise, false), adv = sel.property("ADBE Text Range Advanced");
  adv.property("ADBE Text Range Units").setValue(2);
  adv.property("ADBE Text Range Type2").setValue(1);
  sel.property("ADBE Text Index Start").setValue(a);
  sel.property("ADBE Text Index End").setValue(b);
  new Tk().to(f0, 0).to(f1, 100, "G1").to(f1 + 4, 100).to(f2, 0, "G5").on(adv.property("ADBE Text Selector Max Amount"));
}
// A slow, uneven sway around a value, so something holding still never quite freezes. The steps come from a fixed list, so two things never share a beat.
var STEPS = [31, 43, 27, 38, 35, 29, 41];
function sway(tk, f0, f1, base, amp, seed) {
  var i = seed, s = seed % 2 ? 1 : -1, f = f0 + STEPS[i % STEPS.length];
  while (f < f1) { tk.to(f, base + s * amp, "G5"); i++; s = -s; f += STEPS[i % STEPS.length]; }
  return tk;
}

// ---------- graph maths, for baking a curve onto a retime ----------
function cub(s, p1, p2) { var m = 1 - s; return 3 * m * m * s * p1 + 3 * m * s * s * p2 + s * s * s; }
function solve(target, p1, p2) { var a = 0, b = 1, s; for (var i = 0; i < 48; i++) { s = (a + b) / 2; if (cub(s, p1, p2) < target) a = s; else b = s; } return (a + b) / 2; }
function bezY(c, x) { return cub(solve(x, c[0], c[2]), c[1], c[3]); }   // eased progress at a fraction of the time
function bezX(c, y) { return cub(solve(y, c[1], c[3]), c[0], c[2]); }   // the fraction of the time at which a progress is reached
