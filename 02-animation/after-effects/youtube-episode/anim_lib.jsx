// =====================================================================
// EP1 animation helpers. Comps run at 24 fps; every time is given in frames.
// Easing = the six graphs the user supplied, as cubic-bezier (x1, y1, x2, y2),
// converted to After Effects speed / influence per keyframe.
// =====================================================================
var FR = 24;
var CURVE = {
  G1: [0.40, 0.00, 0.00, 1.00],   // quick in-out, long settle: text + UI entrances
  G2: [0.64, 0.00, 0.99, 0.00],   // accelerates into the cut (x2 1.00 -> 0.99: AE needs influence > 0)
  G3: [0.01, 1.00, 0.36, 1.00],   // leaves at full speed and settles: entrance after a matched cut
  G4: [0.84, 0.00, 0.16, 1.00],   // steep in-out: big camera moves
  G5: [0.54, 0.00, 0.20, 1.00],   // gentle in-out: medium moves, slow pushes
  G6: [0.60, 0.00, 0.00, 1.00]    // "Flow": big reveals, long tail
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

// keys: [[frame, value], ...]; curves: one name for every segment, or an array (one per segment)
function ak(prop, keys, curves) {
  var i, idx = [];
  for (i = 0; i < keys.length; i++) prop.setValueAtTime(keys[i][0] / FR, keys[i][1]);
  for (i = 0; i < keys.length; i++) idx.push(prop.nearestKeyIndex(keys[i][0] / FR));
  var n = dimsOf(prop), num = numeric(prop), spatial = prop.isSpatial;
  function cv(s) { return CURVE[(curves instanceof Array) ? curves[s] : curves]; }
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
    var inE = i > 0 ? ease(keys[i - 1], keys[i], cv(i - 1), "in") : flat();
    var outE = i < keys.length - 1 ? ease(keys[i], keys[i + 1], cv(i), "out") : flat();
    prop.setInterpolationTypeAtKey(k, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
    try { prop.setTemporalContinuousAtKey(k, false); prop.setTemporalAutoBezierAtKey(k, false); } catch (e0) {}
    prop.setTemporalEaseAtKey(k, inE, outE);
    if (spatial) {
      var z = []; for (var m = 0; m < prop.keyValue(k).length; m++) z.push(0);
      try { prop.setSpatialAutoBezierAtKey(k, false); prop.setSpatialContinuousAtKey(k, false); prop.setSpatialTangentsAtKey(k, z, z); } catch (e1) {}
    }
  }
  return prop;
}

function clearKeys(prop) { while (prop.numKeys > 0) prop.removeKey(1); prop.expression = ""; }

// ---------- transform shortcuts ----------
function TR(l) { return l.property("ADBE Transform Group"); }
function POS(l) { return TR(l).property("ADBE Position"); }
function SCL(l) { return TR(l).property("ADBE Scale"); }
function OPA(l) { return TR(l).property("ADBE Opacity"); }
function ANC(l) { return TR(l).property("ADBE Anchor Point"); }
// move a layer's anchor to (x, y) in layer space without moving it on screen (unparented, scale 100)
function pivot(l, x, y) {
  var a = ANC(l).value, p = POS(l).value;
  ANC(l).setValue([x, y, 0].slice(0, a.length));
  POS(l).setValue([p[0] + (x - a[0]), p[1] + (y - a[1]), 0].slice(0, p.length));
}

// ---------- 2D camera: stacked nulls, no rotation ----------
// CAM 1 — Zoom   scales around the frame centre (SaaS zoom in / out)
// CAM 2 — Drift  slow constant push, so the frame never fully stops (extended ease between beats)
// CAM 3 — Pan    moves the design under the frame (offset in design px)
// content -> CAM 3 -> CAM 2 -> CAM 1
function camRig2D(comp, drift) {
  var W2 = comp.width / 2, H2 = comp.height / 2;
  function mk(nm, centre) {
    var n = comp.layers.addNull(); n.name = nm; n.label = 11; n.enabled = false;
    ANC(n).setValue(centre ? [W2, H2, 0] : [0, 0, 0]);
    POS(n).setValue(centre ? [W2, H2, 0] : [0, 0, 0]);
    return n;
  }
  var zoom = mk("CAM 1 — Zoom", true), dr = mk("CAM 2 — Drift", true), pan = mk("CAM 3 — Pan", false);
  dr.parent = zoom; pan.parent = dr;
  SCL(dr).expression = "value * (1 + " + (drift || 0.01) + " * time);";
  zoom.moveToBeginning(); dr.moveAfter(zoom); pan.moveAfter(dr);
  comp.motionBlur = true;
  return {zoom: zoom, drift: dr, pan: pan, centre: [W2, H2]};
}
function attach(rig, layer) { layer.parent = rig.pan; try { layer.motionBlur = true; } catch (e) {} }
// pan value that puts design point p at the frame centre
function panTo(rig, p) { return [rig.centre[0] - p[0], rig.centre[1] - p[1], 0]; }

// ---------- SaaS text reveal: each unit rises, un-blurs and fades in ----------
// based: 1 characters, 3 words, 4 lines. rise in px. ramp = % of the text that is in motion at once.
function textRise(layer, f0, f1, curve, based, rise, ramp) {
  var tp = layer.property("ADBE Text Properties");
  var an = tp.property("ADBE Text Animators").addProperty("ADBE Text Animator");
  an.name = "REVEAL — rise, blur, fade";
  var ap = an.property("ADBE Text Animator Properties");
  ap.addProperty("ADBE Text Position 3D").setValue([0, rise === undefined ? 28 : rise, 0]);
  ap.addProperty("ADBE Text Opacity").setValue(0);
  ap.addProperty("ADBE Text Blur").setValue([10, 10]);
  var sel = an.property("ADBE Text Selectors").addProperty("ADBE Text Selector");
  var adv = sel.property("ADBE Text Range Advanced");
  try { adv.property("ADBE Text Range Type2").setValue(based || 1); } catch (e) {}
  try { adv.property("ADBE Text Range Shape").setValue(2); } catch (e2) {}
  var r = ramp || 40;
  sel.property("ADBE Text Percent Start").setValue(0);
  sel.property("ADBE Text Percent End").setValue(r);
  ak(sel.property("ADBE Text Percent Offset"), [[f0, -r], [f1, 100]], curve || "G1");
  return an;
}

function circleShape(cx, cy, r) {
  var k = 0.5523 * r, s = new Shape();
  s.vertices = [[cx, cy - r], [cx + r, cy], [cx, cy + r], [cx - r, cy]];
  s.inTangents = [[-k, 0], [0, -k], [k, 0], [0, k]];
  s.outTangents = [[k, 0], [0, k], [-k, 0], [0, -k]];
  s.closed = true;
  return s;
}
function rectShape(x0, y0, x1, y1) {
  var s = new Shape(); s.vertices = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; s.closed = true; return s;
}
function addMask(layer, name, feather) {
  var m = layer.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
  m.name = name;
  if (feather) m.property("ADBE Mask Feather").setValue(feather);
  return m;
}
