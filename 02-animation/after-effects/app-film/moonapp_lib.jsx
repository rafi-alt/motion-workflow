// Moonapp Quran film: shared tokens and builders for the After Effects project.
// Comps are 2048 x 1536, 30 fps. Nothing in this file sets a keyframe: the scenes are laid out at rest for animating by hand.
var FPS = 30, W = 2048, H = 1536, CX = 1024, CY = 768;
var ROOT = "<project>";
var BRAND = "<project>";
var LOG = [];
function log(s) { LOG.push(String(s)); }
function flushLog() { var f = new File(ROOT + "AE/scripts/_last_run.txt"); f.encoding = "UTF-8"; f.open("w"); f.write(LOG.join("\n") + "\nDONE\n"); f.close(); }
// Anything that saves calls this first. With another project open, a save would pop a Save As on the user's screen, or write into their other work.
function requireFilm() { if (!(app.project.file && app.project.file.fsName == new File(ROOT + "AE/Moonapp_Quran_Film.aep").fsName)) throw new Error("the film isn't the open project, so nothing was done"); }

function hex(h) { h = h.replace("#", ""); return [parseInt(h.substr(0, 2), 16) / 255, parseInt(h.substr(2, 2), 16) / 255, parseInt(h.substr(4, 2), 16) / 255]; }

// Measured from the app's own night screen and the brand guide. Film colours from the approved plate.
var C = {
  skyTop: hex("#071A3A"), skyLow: hex("#08254E"), hillFar: hex("#1A4F7A"), hillFar2: hex("#104367"), hillMid: hex("#0C2C56"), hillMid2: hex("#0A2448"),
  pine: hex("#081C36"), front: hex("#061D37"), foot: hex("#051B30"), outline: hex("#091D3E"),
  cover: hex("#07565A"), page: hex("#FFF2DC"), white: [1, 1, 1], ink: hex("#111111"), body: hex("#333333"),
  gold: hex("#F7C56E"), wordGold: hex("#F5C873"), matte: hex("#F6D48D"), glow: hex("#FFB336"), rust: hex("#823000"), brown: hex("#794500"),
  platePaper: hex("#D6D0C9"), letter: hex("#F3ECDD"), track: hex("#EFE3CB"), black: [0, 0, 0]
};
var FONT = {head: "Nunito-Black", label: "Nunito-ExtraBold", body: "Inter24pt-Bold", ui: "Inter28pt-SemiBold"};

function tr(l) { return l.property("ADBE Transform Group"); }
function pos(l) { return tr(l).property("ADBE Position"); }
function anc(l) { return tr(l).property("ADBE Anchor Point"); }
function scl(l) { return tr(l).property("ADBE Scale"); }
function rot(l) { return tr(l).property("ADBE Rotate Z"); }
function opa(l) { return tr(l).property("ADBE Opacity"); }
function fxp(l) { return l.property("ADBE Effect Parade"); }
function vecs(g) { return g.property("ADBE Vectors Group"); }
function setS(l, s) { scl(l).setValue([s, s]); }

function folder(name) {
  for (var i = 1; i <= app.project.numItems; i++) { var it = app.project.item(i); if (it instanceof FolderItem && it.name == name) return it; }
  return app.project.items.addFolder(name);
}
function byName(name) { for (var i = 1; i <= app.project.numItems; i++) if (app.project.item(i).name == name) return app.project.item(i); return null; }
// Every keyframed property in the project, as "comp > layer > property (keys)".
function keyedProps() {
  var out = [];
  function walk(comp, layer, p) {
    for (var i = 1; i <= p.numProperties; i++) {
      var q = p.property(i);
      if (q.propertyType == PropertyType.PROPERTY) {
        if (q.canVaryOverTime && q.numKeys > 0 && q.matchName != "ADBE Marker") out.push(comp.name + " > " + layer.name + " > " + q.name + " (" + q.numKeys + ")");
      } else walk(comp, layer, q);
    }
  }
  for (var n = 1; n <= app.project.numItems; n++) {
    var it = app.project.item(n);
    if (it instanceof CompItem) for (var k = 1; k <= it.numLayers; k++) walk(it, it.layer(k), it.layer(k));
  }
  return out;
}
function imp(path, name, dest) {
  var it = byName(name);
  if (it) return it;
  it = app.project.importFile(new ImportOptions(new File(path)));
  it.name = name; it.parentFolder = dest;
  return it;
}
function mkComp(name, dur, dest, bg) {
  var c = app.project.items.addComp(name, W, H, 1, dur, FPS);
  c.parentFolder = dest; c.bgColor = bg || C.black;
  return c;
}

function blur(l, r) {
  var f = fxp(l).addProperty("ADBE Gaussian Blur 2");
  f.property("ADBE Gaussian Blur 2-0001").setValue(r);
  f.property("ADBE Gaussian Blur 2-0003").setValue(0); // Repeat Edge Pixels stays on by default and cuts the blur off in a hard box
  return f;
}
function tint(l, black, white, amount) {
  var f = fxp(l).addProperty("ADBE Tint");
  f.property("ADBE Tint-0001").setValue(black); f.property("ADBE Tint-0002").setValue(white); f.property("ADBE Tint-0003").setValue(amount);
  return f;
}
// One slider to animate: Transition Completion. Angle 90 leaves the right-hand side showing, so progress fills from the right like the verse.
function wipe(l, completion, feather) {
  var f = fxp(l).addProperty("ADBE Linear Wipe");
  f.property("ADBE Linear Wipe-0001").setValue(completion); f.property("ADBE Linear Wipe-0002").setValue(90); f.property("ADBE Linear Wipe-0003").setValue(feather);
  return f;
}
function ramp(l, y0, c0, y1, c1, scatter) {
  var f = fxp(l).addProperty("ADBE Ramp");
  f.property("ADBE Ramp-0001").setValue([CX, y0]); f.property("ADBE Ramp-0002").setValue(c0);
  f.property("ADBE Ramp-0003").setValue([CX, y1]); f.property("ADBE Ramp-0004").setValue(c1);
  f.property("ADBE Ramp-0006").setValue(scatter === undefined ? 24 : scatter);
  return f;
}
function softShadow(l, col, opac, dist, soft) {
  var f = fxp(l).addProperty("ADBE Drop Shadow");
  f.property("ADBE Drop Shadow-0001").setValue(col);
  var op = f.property("ADBE Drop Shadow-0002");
  op.setValue(opac * (op.maxValue > 100 ? 2.55 : 1));
  f.property("ADBE Drop Shadow-0003").setValue(180);
  f.property("ADBE Drop Shadow-0004").setValue(dist);
  f.property("ADBE Drop Shadow-0005").setValue(soft);
  return f;
}

// ---------- shapes ----------
function shapeL(comp, name, x, y) { var l = comp.layers.addShape(); l.name = name; pos(l).setValue([x || 0, y || 0]); return l; }
function grp(l, name) { var g = l.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group"); g.name = name; return g; }
function fill(g, col, op) { var f = vecs(g).addProperty("ADBE Vector Graphic - Fill"); f.property("ADBE Vector Fill Color").setValue(col); if (op !== undefined) f.property("ADBE Vector Fill Opacity").setValue(op); return f; }
function stroke(g, col, w, op) {
  var s = vecs(g).addProperty("ADBE Vector Graphic - Stroke");
  s.property("ADBE Vector Stroke Color").setValue(col); s.property("ADBE Vector Stroke Width").setValue(w);
  s.property("ADBE Vector Stroke Line Cap").setValue(2); s.property("ADBE Vector Stroke Line Join").setValue(2);
  if (op !== undefined) s.property("ADBE Vector Stroke Opacity").setValue(op);
  return s;
}
function rect(g, w, h, r, x, y) {
  var p = vecs(g).addProperty("ADBE Vector Shape - Rect");
  p.property("ADBE Vector Rect Size").setValue([w, h]); p.property("ADBE Vector Rect Position").setValue([x || 0, y || 0]);
  if (r) p.property("ADBE Vector Rect Roundness").setValue(r);
  return p;
}
function ell(g, d, x, y) {
  var p = vecs(g).addProperty("ADBE Vector Shape - Ellipse");
  p.property("ADBE Vector Ellipse Size").setValue(d instanceof Array ? d : [d, d]); p.property("ADBE Vector Ellipse Position").setValue([x || 0, y || 0]);
  return p;
}
function path(g, v, inT, outT, closed) {
  var p = vecs(g).addProperty("ADBE Vector Shape - Group");
  var s = new Shape(); s.vertices = v; s.closed = closed !== false;
  if (inT) s.inTangents = inT; if (outT) s.outTangents = outT;
  p.property("ADBE Vector Shape").setValue(s);
  return p;
}
function roundCorners(g, r) { vecs(g).addProperty("ADBE Vector Filter - RC").property("ADBE Vector RoundCorner Radius").setValue(r); }

// ---------- Arabic: only ever the checked outlines from text/shaped.json ----------
function addContours(g, list) { for (var i = 0; i < list.length; i++) path(g, list[i].v, list[i].i, list[i].o, true); }
// A verse word at 100 % scale with its fitted stroke is exactly its size on the plate. Pass a smaller stroke once it leaves the plate:
// the plate's letters are puffed up by the 3D extrude, and that weight turns to blobs at hero size.
function word(comp, id, name, o) {
  var d = ARABIC.verse[id];
  var l = shapeL(comp, name, o.x === undefined ? d.cx : o.x, o.y === undefined ? d.cy : o.y);
  var g = grp(l, "letters");
  addContours(g, d.c);
  fill(g, o.color || C.letter);
  stroke(g, o.color || C.letter, o.stroke === undefined ? d.stroke : o.stroke);
  if (o.scale) setS(l, o.scale);
  if (o.opacity !== undefined) opa(l).setValue(o.opacity);
  return l;
}
function glowOf(comp, id, name, o) {
  var l = word(comp, id, name, {x: o.x, y: o.y, scale: o.scale, color: o.color || C.glow, opacity: o.opacity, stroke: o.stroke});
  blur(l, o.blur);
  l.blendingMode = BlendingMode.ADD;
  return l;
}

// ---------- text ----------
function txt(comp, str, o) {
  var l = comp.layers.addText(str);
  var sp = l.property("ADBE Text Properties").property("ADBE Text Document");
  var td = sp.value;
  td.resetCharStyle(); td.resetParagraphStyle();
  td.font = o.font || FONT.body; td.fontSize = o.size;
  td.applyFill = true; td.fillColor = o.color || C.white;
  if (o.outline) {
    td.applyStroke = true; td.strokeColor = o.outline; td.strokeWidth = o.outlineW; td.strokeOverFill = false;
    td.lineJoinType = LineJoinType.LINE_JOIN_ROUND;
  } else td.applyStroke = false;
  td.tracking = o.tracking === undefined ? -20 : o.tracking;
  if (o.leading) { td.autoLeading = false; td.leading = o.leading; }
  td.justification = o.just == "C" ? ParagraphJustification.CENTER_JUSTIFY : (o.just == "R" ? ParagraphJustification.RIGHT_JUSTIFY : ParagraphJustification.LEFT_JUSTIFY);
  sp.setValue(td);
  if (o.tighten) { // [first character, one past last, tracking]: closes the gap Nunito leaves after a modifier letter
    td = sp.value;
    td.characterRange(o.tighten[0], o.tighten[1]).tracking = o.tighten[2];
    sp.setValue(td);
  }
  if (sp.value.font != td.font) log("FONT NOT APPLIED " + td.font + " got " + sp.value.font);
  pos(l).setValue([o.x || 0, o.y || 0]);
  l.name = o.name || str.substr(0, 40);
  if (o.opacity !== undefined) opa(l).setValue(o.opacity);
  var r = l.sourceRectAtTime(0, false);
  var a = [r.left + r.width / 2, r.top + r.height / 2];
  var p = pos(l).value;
  anc(l).setValue(a); pos(l).setValue([p[0] + a[0], p[1] + a[1]]);
  return l;
}
function textWidth(l) { return l.sourceRectAtTime(0, false).width; }
