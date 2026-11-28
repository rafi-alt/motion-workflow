// Round 3 animation helpers. Every scene comp runs the film's full 1470 frames from time 0 and sits at time 0 in its parent, so frame 600 in any scene is frame 600 of the film.
// Layers are built at rest on the approved frame, so a key always travels from somewhere to the layer's rest value: the value already on the property. Read it first, key after.
var R3_TOP = /^(kicker dash|kicker|word \d( air| glow)?|verse marker( air| glow)?|rail|rail label \d|meaning|note \d|root label|chip:\d\.\d|grain|front edge|rail light)$/;
var R3_LEN = 1470;
var R3_EVO = null;
function r3Evo() { if (!R3_EVO) R3_EVO = readEvo(byName("S02 Caption").layer("citation")); return R3_EVO; }

// A scene's picture: every layer of the approved frame except the shared top block, the card text and the grain, which live above it in the parent.
function r3Picture(frame, name) {
  return r3Frame(name, frame, R3_LEN, R3.scenes, function (e) { return !R3_TOP.test(e.name); });
}

// ---------- values ----------
function restPos(l) { var p = pos(l).value; return [p[0], p[1]]; }
function restOp(l) { return opa(l).value; }
function restScale(l) { return scl(l).value[0]; }

// Comes up from nothing to its rest opacity, and stays.
function opIn(l, f0, f1, curve) { new Tk().to(f0, 0).to(f1, restOp(l), curve || "G5").on(opa(l)); return l; }
// Rest opacity down to nothing. Call instead of opIn, or build the keys with Tk when a layer does both.
function opOut(l, f0, f1, curve) { new Tk().to(f0, restOp(l)).to(f1, 0, curve || "G5").on(opa(l)); return l; }
// Travels in from an offset to its rest position. arc bows the path, as a hand would.
function moveIn(l, f0, f1, dx, dy, curve, arc) { var p = restPos(l); new Tk().to(f0, [p[0] + dx, p[1] + dy]).to(f1, p, curve || "G5", arc).on(pos(l)); return l; }

// The slow push on a hold. Scale stays at or above 100 so a full-frame plate never shows its edge. The anchor moves to the focal point first, so the layer's picture doesn't jump.
function setAnchor(l, x, y) {
  var a = anc(l).value, p = pos(l).value, s = scl(l).value;
  var ax = a[0] + (x - p[0]) * 100 / s[0], ay = a[1] + (y - p[1]) * 100 / s[1];
  anc(l).setValue([ax, ay]); pos(l).setValue([x, y]);
  return l;
}
function push(l, f0, f1, s0, s1, curve) { new Tk().to(f0, S3(s0)).to(f1, S3(s1), curve || "G5").on(scl(l)); return l; }

// ---------- reveals ----------
// side is the side that shows first. Keyed 100 -> 0 on Transition Completion. A wipe works on the layer's own pixels, so on a cropped hairline PNG it spans exactly the ink.
var R3_ANGLE = {right: 90, top: 0, left: 270, bottom: 180};
function reveal(l, side, f0, f1, curve, feather) {
  var fx = fxp(l).addProperty("ADBE Linear Wipe");
  fx.property("ADBE Linear Wipe-0002").setValue(R3_ANGLE[side]);
  fx.property("ADBE Linear Wipe-0003").setValue(feather || 0);
  new Tk().to(f0, 100).to(f1, 0, curve || "G5").on(fxp(l).property("ADBE Linear Wipe").property("ADBE Linear Wipe-0001"));
  return l;
}
// The same wipe taking it away: `side` is the side that goes last.
function hideWipe(l, side, f0, f1, curve, feather) {
  var fx = fxp(l).addProperty("ADBE Linear Wipe");
  fx.property("ADBE Linear Wipe-0002").setValue(R3_ANGLE[side]);
  fx.property("ADBE Linear Wipe-0003").setValue(feather || 0);
  new Tk().to(f0, 0).to(f1, 100, curve || "G5").on(fxp(l).property("ADBE Linear Wipe").property("ADBE Linear Wipe-0001"));
  return l;
}
// One wipe with any chain of keys on its Transition Completion (100 hidden, 0 shown), for a layer that draws on and later draws off the same way.
function wipeKeys(l, side, feather, tk) {
  var fx = fxp(l).addProperty("ADBE Linear Wipe");
  fx.property("ADBE Linear Wipe-0002").setValue(R3_ANGLE[side]);
  fx.property("ADBE Linear Wipe-0003").setValue(feather || 0);
  tk.on(fxp(l).property("ADBE Linear Wipe").property("ADBE Linear Wipe-0001"));
  return l;
}
// A sweep round a centre, for rings and orbits. x, y are in the layer's own pixels (for a full-frame plate or a comp-sized layer, canvas pixels). angle: where the reveal starts, in degrees clockwise from 12 o'clock. cw: true, the revealed part grows clockwise from there.
function sweep(l, x, y, angle, cw, f0, f1, curve, feather) {
  var fx = fxp(l).addProperty("ADBE Radial Wipe");
  fx.property("ADBE Radial Wipe-0002").setValue(angle);
  fx.property("ADBE Radial Wipe-0003").setValue([x, y]);
  fx.property("ADBE Radial Wipe-0004").setValue(cw ? 2 : 1);   // the effect's Wipe setting names the way the hidden part grows, the opposite of how the shown part grows as it runs 100 -> 0
  fx.property("ADBE Radial Wipe-0005").setValue(feather || 0);
  new Tk().to(f0, 100).to(f1, 0, curve || "G5").on(fxp(l).property("ADBE Radial Wipe").property("ADBE Radial Wipe-0001"));
  return l;
}
// A soft circle that opens from x, y (layer pixels) out past r. For growth from a centre.
function iris(l, x, y, r, f0, f1, curve, feather) {
  var masks = l.property("ADBE Mask Parade"), m = masks.addProperty("ADBE Mask Atom"), k = 0.5523, s = new Shape(), R = 4;
  s.vertices = [[x, y - R], [x + R, y], [x, y + R], [x - R, y]];
  s.inTangents = [[-R * k, 0], [0, -R * k], [R * k, 0], [0, R * k]];
  s.outTangents = [[R * k, 0], [0, R * k], [-R * k, 0], [0, -R * k]];
  s.closed = true;
  m.property("ADBE Mask Shape").setValue(s);
  m.property("ADBE Mask Feather").setValue([feather || 0, feather || 0]);
  new Tk().to(f0, 0).to(f1, r, curve || "G6").on(l.property("ADBE Mask Parade").property(1).property("ADBE Mask Offset"));
  return l;
}
// A nested comp holding the named layers of c, so a group can take one reveal, one push or one matte. Returns the new layer in c. Their keys and order go with them.
function groupOf(c, names, name) {
  var idx = [], i;
  for (i = 0; i < names.length; i++) idx.push(c.layer(names[i]).index);
  var nc = c.layers.precompose(idx, name, true);
  for (i = 1; i <= c.numLayers; i++) if (c.layer(i).source == nc) return c.layer(i);
  throw new Error("no layer for " + name);
}

// ---------- text ----------
// Their TextEvo. o.stagger: frames from first word to last, or o.delay: frames per word. o.up: a shorter rise for small labels (their value is 77; use about 30 for 30 px labels).
function evoIn(l, f, o) { textEvo(r3Evo(), l, f, o || {delay: 1.2}); return l; }
// Leaves the way their caption does: rises 59 and fades, 21 frames on G1.
function evoOut(l, f, rise) {
  var p = restPos(l), v = restOp(l);
  new Tk().to(f, p).to(f + 21, [p[0], p[1] - (rise === undefined ? 59 : rise)], "G1").on(pos(l));
  new Tk().to(f, v).to(f + 21, 0, "G1").on(opa(l));
  return l;
}

// ---------- r04's field ----------
// Row i's two paths at a stage of the rise: 0 flat, 1 love's swell, 2 and gratitude's, 3 the crest where they meet (the approved frame). All stages share their vertices, so After Effects can morph between them.
function r3RowShapes(i, stage) {
  var d = R04_LINES, x = d.x, n = x.length, ys = d.rows[i][stage], v = [], vf = [], a = [], b = [], k;
  for (k = 0; k < n; k++) {
    var dx = (x[Math.min(k + 1, n - 1)] - x[Math.max(k - 1, 0)]) / 6, dy = (ys[Math.min(k + 1, n - 1)] - ys[Math.max(k - 1, 0)]) / 6;
    v.push([x[k], ys[k]]); vf.push([x[k], ys[k] - d.gap]); a.push([-dx, -dy]); b.push([dx, dy]);
  }
  var line = new Shape(); line.vertices = v; line.inTangents = a; line.outTangents = b; line.closed = false;
  vf.push([x[n - 1], d.bottom]); vf.push([x[0], d.bottom]);
  var inF = a.slice(0), outF = b.slice(0);
  inF.push([0, 0]); inF.push([0, 0]); outF.push([0, 0]); outF.push([0, 0]);
  var hide = new Shape(); hide.vertices = vf; hide.inTangents = inF; hide.outTangents = outF; hide.closed = true;
  return {line: line, hide: hide};
}
// The two path properties of a row layer in the matte comp.
function r3RowProps(rowLayer) {
  var root = rowLayer.property("ADBE Root Vectors Group");
  return {
    line: root.property("line").property("ADBE Vectors Group").property("ADBE Vector Shape - Group").property("ADBE Vector Shape"),
    hide: root.property("hide").property("ADBE Vectors Group").property("ADBE Vector Shape - Group").property("ADBE Vector Shape")
  };
}

// ---------- no motion blur, anywhere ----------
function noMotionBlur() {
  for (var i = 1; i <= app.project.numItems; i++) {
    var c = app.project.item(i);
    if (!(c instanceof CompItem)) continue;
    c.motionBlur = false;
    for (var k = 1; k <= c.numLayers; k++) { try { c.layer(k).motionBlur = false; } catch (e0) {} }
  }
}
