// Moonapp's face rig. The eyes, pupils and mouth are the supplied SVG's own paths on the supplied body, so at rest it is the supplied art, and they can act.
// Needs moonapp_lib, moonapp_anim_lib and moonapp_face_data. Positions on the rig are in the art's units (217 wide), converted by the rig's own scale.
var OPEN = [100, 100, 100], SHUT = [104, 1, 100], HAPPY = [102, 62, 100], BLINK_MID = [102, 55, 100];

// A performance is a list of moves: [frame it starts, value, frames it takes, graph]. Between moves the value simply holds. Moves that overlap throw, so a bad timing can't slip through.
function perform(prop, list, dur, curve) {
  var t = new Tk(), last = null, at = -1;
  for (var i = 0; i < list.length; i++) {
    var m = list[i];
    if (last === null) { t.to(m[0], m[1]); at = m[0]; last = m[1]; continue; }
    if (m[0] < at) throw new Error("overlapping moves on " + prop.propertyGroup(prop.propertyDepth).name + " " + prop.name + ": frame " + m[0] + " starts before the last move ends at " + at);
    if (m[0] > at) t.to(m[0], last);
    at = m[0] + (m[2] || dur);
    t.to(at, m[1], m[3] || curve);
    last = m[1];
  }
  return t.on(prop);
}
// A contour from the art, moved to the rig: part of the art at (x, y) lands at (X, Y) at scale sx, sy, relative to the layer's pivot.
function mapped(c, m, piv) {
  var out = {v: [], i: [], o: []};
  for (var k = 0; k < c.v.length; k++) {
    out.v.push([m.X + (c.v[k][0] - m.x) * m.sx - piv[0], m.Y + (c.v[k][1] - m.y) * m.sy - piv[1]]);
    out.i.push([c.i[k][0] * m.sx, c.i[k][1] * m.sy]);
    out.o.push([c.o[k][0] * m.sx, c.o[k][1] * m.sy]);
  }
  return out;
}
function at(m, x, y) { return [m.X + (x - m.x) * m.sx, m.Y + (y - m.y) * m.sy]; }
// A null whose space is the comp's, so its keys are plain offsets from rest.
function offsetNull(c, name, parent) {
  var n = c.layers.addNull(); n.name = name; n.source.comment = TAG;
  anc(n).setValue([0, 0]); pos(n).setValue([0, 0]);
  if (parent) n.parent = parent;
  return n;
}
// o: comp size w x h; the body footage and its scale; eye and mouth placement (eyeL, eyeR, mouth); u, the rig's pixels per unit; gazeRest; book, footage that stays in front of the eyes.
function buildFace(name, frames, o) {
  var c = comp(name, frames, F.scenes, C.black);
  c.width = o.w; c.height = o.h;
  var R = {comp: c, u: o.u};
  var bd = c.layers.add(o.body); bd.name = "body"; pos(bd).setValue([o.w / 2, o.h / 2]); setS(bd, o.bodyS);
  R.face = offsetNull(c, "face", null);
  // Eyes close from the top: the pivot is low in the eye, and the white is its own matte for the pupil, so the pupil is clipped by the lid the way the art clips it.
  var eye = function (side, art, cx, m) {
    var piv = at(m, cx, 89.3), l = shapeL(c, "eye " + side, piv[0], piv[1]), g = grp(l, "white"), d = mapped(art, m, piv);
    path(g, d.v, d.i, d.o, true); fill(g, C.white);
    l.parent = R.face;
    return l;
  };
  R.eyeL = eye("L", MOONAPP_FACE.eyeL, 77.73, o.eyeL);
  R.eyeR = eye("R", MOONAPP_FACE.eyeR, 138.54, o.eyeR);
  R.gaze = offsetNull(c, "gaze", R.face);
  var pupil = function (side, art, m, white) {
    var p0 = at(m, art.v[0][0], art.v[0][1]), l = shapeL(c, "pupil " + side, p0[0], p0[1]), g = grp(l, "pupil"), d = mapped(art, m, p0);
    path(g, d.v, d.i, d.o, true); fill(g, C.black);
    l.parent = R.gaze;
    l.setTrackMatte(white, TrackMatteType.ALPHA);
    white.enabled = true; // the white is still drawn: it's the eye as well as the pupil's matte
    return l;
  };
  R.pupilL = pupil("L", MOONAPP_FACE.pupilL, o.eyeL, R.eyeL);
  R.pupilR = pupil("R", MOONAPP_FACE.pupilR, o.eyeR, R.eyeR);
  pos(R.gaze).setValue([o.gazeRest[0] * o.u, o.gazeRest[1] * o.u]); // only now, so the pupils stay registered to the art and the gaze is a plain offset from it
  // Closed, the eye is one line with the smile's weight, seen only while the lid is down.
  var closed = function (side, cx, m) {
    var p = at(m, cx, 89.3), l = shapeL(c, "closed " + side, p[0], p[1]), g = grp(l, "line"), w = 15 * m.sx, h = 5.4 * m.sy;
    path(g, [[-w, -h * 0.25], [0, h * 0.75], [w, -h * 0.25]], [[0, 0], [-w * 0.55, 0], [0, 0]], [[0, 0], [w * 0.55, 0], [0, 0]], false);
    stroke(g, C.black, 3.5 * m.sx);
    opa(l).setValue(0); l.parent = R.face;
    return l;
  };
  R.closedL = closed("L", 77.73, o.eyeL);
  R.closedR = closed("R", 138.54, o.eyeR);
  // Shut in joy: the same line turned over, which rises to where the cheeks push it. Nothing at rest.
  var joy = function (side, cx, m) {
    var p = at(m, cx, 89.3), l = shapeL(c, "joy " + side, p[0], p[1]), g = grp(l, "line"), w = 15 * m.sx, h = 5.4 * m.sy;
    path(g, [[-w, h * 0.25], [0, -h * 0.75], [w, h * 0.25]], [[0, 0], [-w * 0.55, 0], [0, 0]], [[0, 0], [w * 0.55, 0], [0, 0]], false);
    stroke(g, C.black, 3.5 * m.sx);
    opa(l).setValue(0); l.parent = R.face;
    return l;
  };
  R.joyL = joy("L", 77.73, o.eyeL);
  R.joyR = joy("R", 138.54, o.eyeR);
  R.joyRise = 9.3 * o.eyeL.sy;
  var mm = o.mouth;
  if (o.line) {
    var sp = at(mm, 108.2, 105.59);
    R.line = shapeL(c, "mouth line", sp[0], sp[1]);
    var lg = grp(R.line, "smile"), ls = mapped(MOONAPP_FACE.smile, mm, sp);
    R.lineBase = ls; path(lg, ls.v, ls.i, ls.o, false);
    stroke(lg, C.black, 3.5 * mm.sx);
    R.line.parent = R.face;
  }
  // The open mouth hangs from the top of the smile, so it opens downward.
  var top = at(mm, 108.2, 105.59);
  R.open = shapeL(c, "mouth open", top[0], top[1]);
  var tg = grp(R.open, "tongue"), td = mapped(MOONAPP_FACE.tongue, mm, top); path(tg, td.v, td.i, td.o, true); fill(tg, hex("#E65C2C"));
  var mg = grp(R.open, "mouth"), md = mapped(MOONAPP_FACE.mouth, mm, top); path(mg, md.v, md.i, md.o, true); fill(mg, C.black);
  R.open.parent = R.face;
  if (o.book) { var bk = c.layers.add(o.book); bk.name = "book in front"; pos(bk).setValue([o.w / 2, o.h / 2]); }
  return R;
}
// The supplied smile, wider and deeper or flatter: same three points, so one morphs into another. Base shape is the art's.
function mouthLine(R, sx, sy) {
  var s = new Shape(), b = R.lineBase, v = [], i = [], o = [];
  for (var k = 0; k < b.v.length; k++) {
    v.push([b.v[k][0] * sx, b.v[k][1] * sy]);
    i.push([b.i[k][0] * sx, b.i[k][1] * sy]);
    o.push([b.o[k][0] * sx, b.o[k][1] * sy]);
  }
  s.vertices = v; s.inTangents = i; s.outTangents = o; s.closed = false;
  return s;
}
// Lids: ["blink", f], ["slow", f] (a slower blink), ["shut", f, g] (down slowly at f, up at g), ["wake", f] (starts shut, opens at f), ["wide", f, amount, frames], ["happy", f, frames], ["joy", f, g] (eyes shut in a laugh from f, open at g), ["open", f, frames]. A blink comes back to whatever the eyes were doing.
function actEyes(R, from, ops) {
  // While the line is up, the white goes (and the pupil with it, since the white is its matte), or a sliver of both stays across the closed eye. Never a scale of 0: that took After Effects down on a matte layer.
  var base = OPEN, sc = [[from, OPEN]], ln = [[from, 0]], wh = [[from, 100]], jy = [[from, 0]], jr = [[from, 0]];
  for (var i = 0; i < ops.length; i++) {
    var o = ops[i], f = o[1];
    // A blink's half-closed frames are held wide enough not to show the pupil as a black block in a slit.
    if (o[0] == "blink") { sc.push([f, BLINK_MID, 1, "G5"], [f + 1, SHUT, 1, "G5"], [f + 3, BLINK_MID, 1, "G1"], [f + 4, base, 3, "G1"]); ln.push([f + 1, 100, 1, "G5"], [f + 3, 0, 1, "G5"]); wh.push([f + 1, 0, 1, "G5"], [f + 3, 100, 1, "G5"]); }
    else if (o[0] == "slow") { sc.push([f, BLINK_MID, 2, "G5"], [f + 2, SHUT, 2, "G5"], [f + 5, BLINK_MID, 1, "G1"], [f + 6, base, 6, "G1"]); ln.push([f + 2, 100, 1, "G5"], [f + 5, 0, 1, "G5"]); wh.push([f + 2, 0, 1, "G5"], [f + 5, 100, 1, "G5"]); }
    else if (o[0] == "wake") { sc[0] = [from, SHUT]; ln[0] = [from, 100]; wh[0] = [from, 0]; sc.push([f, base, 8, "G1"]); ln.push([f + 1, 0, 1, "G5"]); wh.push([f + 1, 100, 1, "G5"]); }
    else if (o[0] == "shut") { sc.push([f, SHUT, 7, "G5"], [o[2], base, 8, "G1"]); ln.push([f + 5, 100, 2, "G5"], [o[2], 0, 2, "G5"]); wh.push([f + 5, 0, 2, "G5"], [o[2], 100, 2, "G5"]); }
    else if (o[0] == "wide") { base = [o[2], o[2], 100]; sc.push([f, base, o[3], "G3"]); }
    else if (o[0] == "happy") { base = HAPPY; sc.push([f, base, o[2], "G1"]); }
    else if (o[0] == "joy") { sc.push([f, SHUT, 3, "G5"], [o[2], base, 7, "G1"]); wh.push([f + 2, 0, 1, "G5"], [o[2], 100, 1, "G5"]); jy.push([f + 2, 100, 1, "G5"], [o[2] - 1, 0, 1, "G5"]); jr.push([f + 2, 1, 5, "G3"], [o[2] - 3, 0, 3, "G5"]); }
    else { base = OPEN; sc.push([f, base, o[2], "G5"]); }
  }
  perform(scl(R.eyeL), sc, 4, "G1"); perform(scl(R.eyeR), sc, 4, "G1");
  perform(opa(R.eyeL), wh, 1, "G5"); perform(opa(R.eyeR), wh, 1, "G5");
  perform(opa(R.closedL), ln, 1, "G5"); perform(opa(R.closedR), ln, 1, "G5");
  if (jy.length > 1) {
    var rises = function (l) { var p = pos(l).value, out = []; for (var i = 0; i < jr.length; i++) out.push([jr[i][0], [p[0], p[1] - jr[i][1] * R.joyRise], jr[i][2], jr[i][3]]); return out; };
    perform(opa(R.joyL), jy, 1, "G5"); perform(opa(R.joyR), jy, 1, "G5");
    perform(pos(R.joyL), rises(R.joyL), 3, "G5"); perform(pos(R.joyR), rises(R.joyR), 3, "G5");
  }
}
// Offsets in units of the art, to pixels.
function unitMoves(R, list) { var out = []; for (var i = 0; i < list.length; i++) { var m = list[i]; out.push([m[0], [m[1] * R.u, m[2] * R.u], m[3], m[4]]); } return out; }
// Gaze: the eyes jump, then settle. Head: follows a beat behind them, slower.
function actGaze(R, list) { perform(pos(R.gaze), unitMoves(R, list), 3, "G1"); }
function actHead(R, list) { perform(pos(R.face), unitMoves(R, list), 10, "G5"); }
// Mouth: ["open", f, sx, sy], ["close", f], ["line", f, sx, sy, frames] reshapes the smile, ["size", f, sx, sy, frames] reshapes the open mouth.
function actMouth(R, from, startOpen, ops) {
  var sOpen = startOpen ? OPEN : [70, 16, 100], line = [[from, R.line ? mouthLine(R, 1, 1) : null]], sz = [[from, sOpen]], oOp = [[from, startOpen ? 100 : 0]], lOp = [[from, startOpen ? 0 : 100]], cur = OPEN;
  for (var i = 0; i < ops.length; i++) {
    var o = ops[i], f = o[1];
    if (o[0] == "open") {
      cur = [o[2], o[3], 100];
      sz.push([f - 1, [o[2] * 0.7, o[3] * 0.16, 100], 1, "G5"], [f, [o[2] * 1.05, o[3] * 1.08, 100], 4, "G3"], [f + 4, cur, 5, "G5"]);
      oOp.push([f - 1, 100, 1, "G5"]); lOp.push([f, 0, 2, "G5"]);
    } else if (o[0] == "close") {
      sz.push([f, [cur[0] * 0.72, cur[1] * 0.16, 100], 3, "G5"]);
      oOp.push([f + 2, 0, 1, "G5"]); lOp.push([f + 1, 100, 2, "G5"]);
    } else if (o[0] == "size") {
      cur = [o[2], o[3], 100];
      sz.push([f, cur, o[4], o[5] || "G5"]);
    } else line.push([f, mouthLine(R, o[2], o[3]), o[4], "G5"]);
  }
  // Looked up here: adding the stroke after the path drops any reference held to the path.
  if (R.line && line.length > 1) perform(vecs(R.line.property("ADBE Root Vectors Group").property("smile")).property("ADBE Vector Shape - Group").property("ADBE Vector Shape"), line, 8, "G5");
  perform(scl(R.open), sz, 4, "G5");
  if (R.line) { perform(opa(R.open), oOp, 1, "G5"); perform(opa(R.line), lOp, 2, "G5"); }
}
