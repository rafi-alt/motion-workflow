// =====================================================================
// Field Notes — shared design system + helpers for the EP1 build.
// Comps are Full HD (1920 x 1080). Design values are authored on a 3840 x 2160 grid and every
// comp's content hangs off one "LAYOUT @ 50%" null (setParentWithJump), so the grid stays exact.
// =====================================================================

var FPS = 23.976;
var W = 3840, H = 2160;            // design units
var K = 0.5, CW = 1920, CH = 1080;  // delivery comps
var MOVE = 30;                      // big moves: 30 frames
var M = 192;               // 5% outer margin
var ROOT = "<project>";

function hex(h) {
  h = h.replace("#", "");
  return [parseInt(h.substr(0, 2), 16) / 255, parseInt(h.substr(2, 2), 16) / 255, parseInt(h.substr(4, 2), 16) / 255];
}

var COL = {
  ink: hex("#0E0E0D"),
  ink2: hex("#171716"),
  paper: hex("#ECEAE5"),
  graphite: hex("#7D7C77"),
  dotOff: hex("#262624"),
  signal: hex("#E2561B")
};

var FONT = {
  light: "HelveticaNowDisplay-Light",
  regular: "HelveticaNowDisplay-Regular",
  medium: "HelveticaNowDisplay-Medium",
  mono: "AzeretMono-Regular",
  monoLight: "AzeretMono-Light"
};

// Type scale (px at UHD)
var TS = {micro: 30, label: 38, body: 56, sub: 120, head: 220, display: 360, poster: 560};

var LOG = [];
function log(s) { LOG.push(s); }

function snap(t) { return Math.round(t * FPS) / FPS; }

// ---------- project helpers ----------
function folder(name, parent) {
  var f = app.project.items.addFolder(name);
  if (parent) f.parentFolder = parent;
  return f;
}

function mkComp(name, dur, bg, parent) {
  var c = app.project.items.addComp(name, CW, CH, 1, Math.max(dur, 1 / FPS), FPS);
  c.bgColor = bg || COL.ink;
  if (parent) c.parentFolder = parent;
  return c;
}

// Scene solid: design-sized, centred on the design grid (hangs off the layout null).
function solid(comp, color, name, dur) {
  var l = comp.layers.addSolid(color, name, W, H, 1, dur || comp.duration);
  pos(l).setValue([W / 2, H / 2]);
  return l;
}
// Main-comp solid (adjustment layers): comp-sized, no layout null.
function mainSolid(comp, color, name) {
  return comp.layers.addSolid(color, name, CW, CH, 1, comp.duration);
}

// ---------- keyframes with designed easing ----------
// Expo-out feel: leaves fast (low outgoing influence), settles slowly (high incoming influence).
function easeCount(prop) {
  var t = prop.propertyValueType;
  if (t == PropertyValueType.TwoD) return 2;
  if (t == PropertyValueType.ThreeD) return 3;
  return 1;
}

function keys(prop, list, style) {
  // list: [[time, value], ...]
  for (var i = 0; i < list.length; i++) prop.setValueAtTime(snap(list[i][0]), list[i][1]);
  var n = easeCount(prop);
  var outInf = 22, inInf = 88; // default: expo-out
  if (style == "inout") { outInf = 70; inInf = 70; }
  if (style == "in") { outInf = 75; inInf = 20; }
  for (var k = 1; k <= prop.numKeys; k++) {
    var ein = [], eout = [];
    for (var d = 0; d < n; d++) { ein.push(new KeyframeEase(0, inInf)); eout.push(new KeyframeEase(0, outInf)); }
    try { prop.setTemporalEaseAtKey(k, ein, eout); } catch (e) {}
  }
  return prop;
}

function hold(prop, list) {
  for (var i = 0; i < list.length; i++) prop.setValueAtTime(snap(list[i][0]), list[i][1]);
  for (var k = 1; k <= prop.numKeys; k++) prop.setInterpolationTypeAtKey(k, KeyframeInterpolationType.HOLD);
}

function tr(layer) { return layer.property("ADBE Transform Group"); }
function pos(layer) { return tr(layer).property("ADBE Position"); }
function opa(layer) { return tr(layer).property("ADBE Opacity"); }
function scl(layer) { return tr(layer).property("ADBE Scale"); }

// ---------- text ----------
// Point text. (x, y) = baseline origin; justification L / R / C.
function txt(comp, str, o) {
  o = o || {};
  var l = comp.layers.addText(str);
  var sp = l.property("ADBE Text Properties").property("ADBE Text Document");
  var td = sp.value;
  td.resetCharStyle();
  td.resetParagraphStyle();
  td.font = o.font || FONT.regular;
  td.fontSize = o.size || TS.body;
  td.applyFill = true;
  td.fillColor = o.color || COL.paper;
  td.applyStroke = false;
  td.tracking = (o.tracking === undefined) ? 0 : o.tracking;
  if (o.leading) { td.autoLeading = false; td.leading = o.leading; }
  td.justification = o.just == "R" ? ParagraphJustification.RIGHT_JUSTIFY : (o.just == "C" ? ParagraphJustification.CENTER_JUSTIFY : ParagraphJustification.LEFT_JUSTIFY);
  sp.setValue(td);
  pos(l).setValue([o.x || 0, o.y || 0]);
  if (o.opacity !== undefined) opa(l).setValue(o.opacity);
  l.name = o.name || ("TXT  " + str.replace(/\r/g, " / ").substr(0, 40));
  return l;
}

// ---------- shapes ----------
function shapeLayer(comp, name) {
  var l = comp.layers.addShape();
  l.name = name || "Shape";
  pos(l).setValue([0, 0]);
  return l;
}

function grp(layer, name) {
  var g = layer.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
  g.name = name || "Group";
  return g;
}
function vecs(g) { return g.property("ADBE Vectors Group"); }

function addFill(g, color, opacity) {
  var f = vecs(g).addProperty("ADBE Vector Graphic - Fill");
  f.property("ADBE Vector Fill Color").setValue(color);
  if (opacity !== undefined) f.property("ADBE Vector Fill Opacity").setValue(opacity);
  return f;
}
function addStroke(g, color, width, opacity, dash) {
  var s = vecs(g).addProperty("ADBE Vector Graphic - Stroke");
  s.property("ADBE Vector Stroke Color").setValue(color);
  s.property("ADBE Vector Stroke Width").setValue(width);
  s.property("ADBE Vector Stroke Line Cap").setValue(1); // butt
  if (opacity !== undefined) s.property("ADBE Vector Stroke Opacity").setValue(opacity);
  if (dash) {
    var d = s.property("ADBE Vector Stroke Dashes");
    d.addProperty("ADBE Vector Stroke Dash 1").setValue(dash[0]);
    d.addProperty("ADBE Vector Stroke Gap 1").setValue(dash[1]);
  }
  return s;
}
function addTrim(g) { return vecs(g).addProperty("ADBE Vector Filter - Trim"); }

function rectPath(g, x, y, w, h, r) {
  var p = vecs(g).addProperty("ADBE Vector Shape - Rect");
  p.property("ADBE Vector Rect Size").setValue([w, h]);
  p.property("ADBE Vector Rect Position").setValue([x + w / 2, y + h / 2]);
  if (r) p.property("ADBE Vector Rect Roundness").setValue(r);
  return p;
}
function ellPath(g, cx, cy, d) {
  var p = vecs(g).addProperty("ADBE Vector Shape - Ellipse");
  p.property("ADBE Vector Ellipse Size").setValue([d, d]);
  p.property("ADBE Vector Ellipse Position").setValue([cx, cy]);
  return p;
}
function pathShape(g, verts, closed, inT, outT) {
  var p = vecs(g).addProperty("ADBE Vector Shape - Group");
  var s = new Shape();
  s.vertices = verts;
  s.closed = !!closed;
  if (inT) s.inTangents = inT;
  if (outT) s.outTangents = outT;
  p.property("ADBE Vector Shape").setValue(s);
  return p;
}

// Hairline from a to b, optionally drawn on between t0..t1.
function hairline(comp, a, b, color, width, opacity, t0, t1, name, dash) {
  var l = shapeLayer(comp, name || "Hairline");
  var g = grp(l, "line");
  pathShape(g, [a, b], false);
  addStroke(g, color, width || 2, opacity === undefined ? 100 : opacity, dash);
  if (t0 !== undefined) keys(addTrim(g).property("ADBE Vector Trim End"), [[t0, 0], [t1, 100]], "inout");
  return l;
}

function box(comp, x, y, w, h, color, name, r) {
  var l = shapeLayer(comp, name || "Box");
  var g = grp(l, "box");
  rectPath(g, x, y, w, h, r);
  addFill(g, color);
  return l;
}

function dot(comp, cx, cy, d, color, name) {
  var l = shapeLayer(comp, name || "Dot");
  var g = grp(l, "dot");
  ellPath(g, 0, 0, d);
  addFill(g, color);
  pos(l).setValue([cx, cy]);
  return l;
}

// ---------- motion recipes ----------
function fadeIn(layer, t, dur, rise) {
  dur = dur || 0.5;
  keys(opa(layer), [[t, 0], [t + dur, 100]]);
  if (rise) {
    var p = pos(layer).value;
    keys(pos(layer), [[t, [p[0], p[1] + rise]], [t + dur * 1.4, p]]);
  }
}
function fadeOut(layer, t, dur) {
  dur = dur || 0.3;
  var o = opa(layer);
  var v = o.numKeys ? o.keyValue(o.numKeys) : 100;
  keys(o, [[t, v], [t + dur, 0]], "in");
}

// Lumetri helper (only settable scalar sliders; see probe).
function lumetri(layer, vals, name) {
  var fx = layer.property("ADBE Effect Parade").addProperty("ADBE Lumetri");
  if (name) fx.name = name;
  for (var k in vals) {
    try { fx.property(k).setValue(vals[k]); } catch (e) { log("lumetri " + k + ": " + e); }
  }
  return fx;
}

function layerTime(layer, t0, t1, srcIn) {
  // place footage so that source time srcIn plays at comp time t0, trimmed to t1
  layer.startTime = snap(t0 - (srcIn || 0));
  layer.inPoint = snap(t0);
  layer.outPoint = snap(t1);
}

// ---------- layout null: design grid -> Full HD ----------
function layoutNull(comp) {
  var n = comp.layers.addNull();
  n.name = "LAYOUT — 4K design grid @ 50%";
  n.threeDLayer = true;
  n.label = 0;
  tr(n).property("ADBE Anchor Point").setValue([0, 0, 0]);
  pos(n).setValue([0, 0, 0]);
  scl(n).setValue([K * 100, K * 100, K * 100]);
  for (var i = comp.numLayers; i >= 1; i--) {
    var l = comp.layer(i);
    if (l == n || l instanceof CameraLayer || l.nullLayer || l.parent) continue;
    l.setParentWithJump(n);
  }
  n.moveToEnd();
  return n;
}

// ---------- camera rig: stacked nulls (no rotation anywhere) ----------
// CAM 1 — Move   : keyed beats; every big move is 30 frames, long holds get an extended-ease tail
// CAM 2 — Drift  : expression, slow constant push + float, so the frame is never fully still
// CAM 3 — Dolly  : keyed Z beats (+ = closer), same timing as Move
// Camera         : one-node, no auto-orient, parented to Dolly
function camRig(comp, label) {
  var mkNull = function (nm) {
    var n = comp.layers.addNull();
    n.name = nm; n.threeDLayer = true; n.label = 11;
    pos(n).setValue([CW / 2, CH / 2, 0]);
    return n;
  };
  var move = mkNull("CAM 1 — Move (beats)");
  var drift = mkNull("CAM 2 — Drift (always moving)");
  var dolly = mkNull("CAM 3 — Dolly (Z)");
  var cam = comp.layers.addCamera("CAMERA" + (label ? " — " + label : ""), [CW / 2, CH / 2]);
  cam.autoOrient = AutoOrientType.NO_AUTO_ORIENT;
  var zoom = cam.property("ADBE Camera Options Group").property("ADBE Camera Zoom").value;
  pos(cam).setValue([CW / 2, CH / 2, -zoom]);
  drift.parent = move; dolly.parent = drift; cam.parent = dolly;
  pos(drift).expression = 'value + [Math.sin(time*0.42)*3, Math.cos(time*0.31)*2, time*9]';
  dolly.moveToBeginning(); drift.moveToBeginning(); move.moveToBeginning(); cam.moveToBeginning();
  comp.motionBlur = true;
  return {move: move, drift: drift, dolly: dolly, cam: cam, zoom: zoom, dollyBase: pos(dolly).value, comp: comp};
}

// key helper with explicit per-key ease: kind = "hold" | "start" | "arrive" | "tail" | "enter" | "exitStart" | "exitEnd"
function easedKeys(prop, list) {
  for (var i = 0; i < list.length; i++) prop.setValueAtTime(snap(list[i].t), list[i].v);
  var n = easeCount(prop);
  function E(inf) { var a = []; for (var d = 0; d < n; d++) a.push(new KeyframeEase(0, inf)); return a; }
  for (var k = 1; k <= prop.numKeys; k++) {
    var kind = list[k - 1].kind;
    try {
      if (kind == "tail") {                      // extended ease: continuous bezier through the 92% key
        prop.setInterpolationTypeAtKey(k, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
        prop.setTemporalContinuousAtKey(k, true);
        prop.setTemporalAutoBezierAtKey(k, true);
      } else if (kind == "enter") {              // leaves at speed (continues the incoming cut's motion)
        prop.setTemporalEaseAtKey(k, E(33), E(6));
      } else if (kind == "exitStart") {          // gathers speed into the cut
        prop.setTemporalEaseAtKey(k, E(50), E(80));
      } else if (kind == "exitEnd") {            // still moving fast on the cut frame
        prop.setTemporalEaseAtKey(k, E(6), E(33));
      } else if (kind == "start") {
        prop.setTemporalEaseAtKey(k, E(70), E(40));
      } else {                                   // arrive / hold
        prop.setTemporalEaseAtKey(k, E(85), E(40));
      }
    } catch (e) { log("ease " + prop.name + " k" + k + ": " + e); }
  }
}

// beats: [{t, at:[x,y] (design units), z: dolly push in comp px}]
//   beat 0 is the entry; it starts pulled back and moves forward at speed (match-cut entrance).
//   each later beat starts a 30-frame move at t; if the next beat is > 30 frames away, the move
//   reaches 92% at +30f and finishes on an extended-ease tail (+60f) so it never dead-stops.
// opts.exit: push forward over the last 8 frames into the cut (match-cut exit).
function camShots(rig, beats, opts) {
  opts = opts || {};
  var F = 1 / FPS, dur = rig.comp.duration;
  var b = rig.dollyBase;
  function TV(at) { return [at[0] * K, at[1] * K, 0]; }
  function DV(z) { return [b[0], b[1], b[2] + z]; }
  function lerp(a, c, u) { var r = []; for (var i = 0; i < a.length; i++) r.push(a[i] + (c[i] - a[i]) * u); return r; }
  var tk = [], dk = [];
  var enterPush = rig.zoom * 0.10;
  var t0 = beats[0].t;
  tk.push({t: t0, v: TV(beats[0].at), kind: "enter"});
  dk.push({t: t0, v: DV(beats[0].z - enterPush), kind: "enter"});
  var curT = TV(beats[0].at), curD = DV(beats[0].z);
  var entryEnd = t0 + 18 * F;
  tk.push({t: entryEnd, v: curT, kind: "arrive"});
  dk.push({t: entryEnd, v: curD, kind: "arrive"});
  var lastT = entryEnd;
  var exitAt = opts.exit === false ? dur + 1 : dur - 8 * F;
  for (var i = 1; i < beats.length; i++) {
    var bt = beats[i];
    var start = Math.max(bt.t, lastT + F);
    var d = (bt.d || MOVE) * F;
    var nextStart = i + 1 < beats.length ? Math.min(beats[i + 1].t, exitAt) : exitAt;
    var newT = TV(bt.at), newD = DV(bt.z);
    var end = Math.min(start + d, nextStart - F);
    if (end <= start) continue;
    tk.push({t: start, v: curT, kind: "start"}); dk.push({t: start, v: curD, kind: "start"});
    if (nextStart - end > MOVE * F) {
      var tailEnd = Math.min(end + 60 * F, nextStart - F);
      tk.push({t: end, v: lerp(curT, newT, 0.92), kind: "tail"}); dk.push({t: end, v: lerp(curD, newD, 0.92), kind: "tail"});
      tk.push({t: tailEnd, v: newT, kind: "arrive"}); dk.push({t: tailEnd, v: newD, kind: "arrive"});
      lastT = tailEnd;
    } else {
      tk.push({t: end, v: newT, kind: "arrive"}); dk.push({t: end, v: newD, kind: "arrive"});
      lastT = end;
    }
    curT = newT; curD = newD;
  }
  if (opts.exit !== false && exitAt > lastT) {
    tk.push({t: exitAt, v: curT, kind: "exitStart"}); dk.push({t: exitAt, v: curD, kind: "exitStart"});
    dk.push({t: dur, v: DV(curD[2] - b[2] + rig.zoom * 0.22), kind: "exitEnd"});
    tk.push({t: dur, v: curT, kind: "exitEnd"});
  }
  easedKeys(pos(rig.move), tk);
  easedKeys(pos(rig.dolly), dk);
}

// Depth-of-field focus that follows the Move null.
function autoFocus(rig, aperture, blur) {
  var co = rig.cam.property("ADBE Camera Options Group");
  co.property("ADBE Camera Depth of Field").setValue(1);
  co.property("ADBE Camera Aperture").setValue(aperture || 60);
  co.property("ADBE Camera Blur Level").setValue(blur || 100);
  co.property("ADBE Camera Focus Distance").expression =
    'var t=thisComp.layer("CAM 1 — Move (beats)"); length(thisLayer.toWorld([0,0,0]), t.toWorld(t.anchorPoint));';
}

// Make scene content 3D (camera-reactive) with motion blur. Layers named "BG*" or containing "HUD" stay 2D.
function make3D(comp) {
  for (var i = 1; i <= comp.numLayers; i++) {
    var l = comp.layer(i);
    if (l instanceof CameraLayer || l.nullLayer) continue;
    if (l.name.indexOf("BG") == 0 || l.name.indexOf("HUD") >= 0) continue;
    try { l.threeDLayer = true; l.motionBlur = true; } catch (e) { log("3D " + l.name + ": " + e); }
  }
}

// ---------- 12-column grid ----------
// content width 3456 (W - 2M), 12 columns, 48 gutter -> column 244, pitch 292
var COL_PITCH = 292, GUTTER = 48;
function colX(n) { return M + n * COL_PITCH; }

// Eyebrow: small mono caps that introduces a block (always sits 1 rhythm unit above the headline)
function eyebrow(comp, s, x, y, color, t, name, just) {
  var l = txt(comp, s, {font: FONT.mono, size: 34, color: color, x: x, y: y, tracking: 80, just: just, name: name || ("EYEBROW " + s)});
  if (t !== undefined) typeOn(l, s, t, 48);
  return l;
}

// ---------- SaaS text animation (text animators, no masks / no typewriter) ----------
// Each unit (word or character) rises 40px, un-blurs from 12px and fades in, staggered by a
// soft ramp selector whose Offset runs -ramp -> 100 on an expo-out curve.
// based: 1 characters, 3 words, 4 lines
function textReveal(layer, t, frames, based) {
  var tp = layer.property("ADBE Text Properties");
  var anim = tp.property("ADBE Text Animators").addProperty("ADBE Text Animator");
  anim.name = "REVEAL (rise + blur + fade)";
  var ap = anim.property("ADBE Text Animator Properties");
  ap.addProperty("ADBE Text Position 3D").setValue([0, 40, 0]);
  ap.addProperty("ADBE Text Opacity").setValue(0);
  ap.addProperty("ADBE Text Blur").setValue([12, 12]);
  var sel = anim.property("ADBE Text Selectors").addProperty("ADBE Text Selector");
  var adv = sel.property("ADBE Text Range Advanced");
  try { adv.property("ADBE Text Range Type2").setValue(based || 3); } catch (e) { log("range type " + e); }
  try { adv.property("ADBE Text Range Shape").setValue(2); } catch (e) { log("range shape " + e); } // ramp up
  var ramp = based == 1 ? 35 : 55;
  sel.property("ADBE Text Percent Start").setValue(0);
  sel.property("ADBE Text Percent End").setValue(ramp);
  var off = sel.property("ADBE Text Percent Offset");
  var d = (frames || MOVE) / FPS;
  off.setValueAtTime(snap(t), -ramp);
  off.setValueAtTime(snap(t + d), 100);
  try {
    off.setTemporalEaseAtKey(1, [new KeyframeEase(0, 33)], [new KeyframeEase(0, 45)]);
    off.setTemporalEaseAtKey(2, [new KeyframeEase(0, 88)], [new KeyframeEase(0, 33)]);
  } catch (e) {}
  return anim;
}

// Legacy names used by the scenes now route to the SaaS reveal.
function riseReveal(comp, layer, t, dur) { return textReveal(layer, t, MOVE, 3); }
function typeOn(layer, str, t, rate) { var f = Math.max(14, Math.min(24, Math.round(str.length * 0.9))); return textReveal(layer, t, f, 1); }
