// Round 3 of the restyle: builders that turn the approved frames' layer lists (layers.jsx, written by restyle3/export_ae.py) into After Effects layers.
// Plates and drawn hairlines come in as footage at their exact pixel positions, Arabic stays the official outlines as shapes, text stays live text.
var R3 = {items: {}};
var R3_FONT = {"Gambetta": "Gambetta-Regular", "Source Code Pro": "SourceCodePro-Medium"};
var R3_ROMAN = "Cambria";    // Gambetta has no ʿ, so that one character is painted in this roman, as the browser's fallback did in the frame
// CSS blur(σ) in the frames against After Effects' Blurriness. Measured from stills, see compare_rest.py.
var R3_BLUR_K = 4.0;

function r3Folders() {
  R3.film = folder("00 Film");
  R3.scenes = folder("20 Round 3 scenes");
  R3.rest = folder("21 Round 3 approved frames (at rest)");
  R3.plates = folder("22 Round 3 plates");
}
function r3Item(path) {
  if (R3.items[path]) return R3.items[path];
  var it = app.project.importFile(new ImportOptions(new File(path)));
  var bits = path.split("/"), n = bits.length;
  it.name = bits[n - 2] + " " + bits[n - 1];
  it.parentFolder = R3.plates;
  if (it.mainSource.hasAlpha) it.mainSource.alphaMode = AlphaMode.STRAIGHT;
  R3.items[path] = it;
  return it;
}
function r3Blend(l, b) {
  if (b == "plus-lighter") l.blendingMode = BlendingMode.ADD;
  else if (b == "overlay") l.blendingMode = BlendingMode.OVERLAY;
  else if (b) throw new Error("no blend map for " + b);
}
function r3Plate(c, e) {
  var it = r3Item(e.file), l = c.layers.add(it), s = e.w / it.width, h = it.height * s;
  l.name = e.name;
  if (Math.abs(s - 1) > 1e-6) { setS(l, s * 100); l.samplingQuality = LayerSamplingQuality.BICUBIC; }
  pos(l).setValue([e.x + e.w / 2, e.y + h / 2]);
  opa(l).setValue(e.op * 100);
  r3Blend(l, e.blend);
  return l;
}
function r3Contours(e) {
  if (e.id) return ARABIC.verse[e.id].c;
  return ARABIC.root[e.key][e.index].c;
}
// A word or letter at scale s with a stroke of `stroke` canvas pixels, the same as the frame.
function r3Arabic(c, e) {
  var l = shapeL(c, e.name, e.x, e.y), g = grp(l, "letters"), col = hex(e.fill);
  addContours(g, r3Contours(e));
  fill(g, col);
  stroke(g, col, e.stroke / e.s);
  setS(l, e.s * 100);
  opa(l).setValue(e.op * 100);
  return l;
}
function r3Glow(c, e) {
  var l = r3Arabic(c, e);
  var f = blur(l, e.blur * R3_BLUR_K);
  l.blendingMode = BlendingMode.ADD;
  return l;
}
function r3Text(c, e) {
  var s = "", i;
  for (i = 0; i < e.runs.length; i++) s += e.runs[i][0];
  // The browser counts the tracking after the last letter when it centres or right-aligns a line, and After Effects doesn't.
  var trail = e.tracking * e.size, x = e.anchor == "middle" ? e.x - trail / 2 : (e.anchor == "end" ? e.x - trail : e.x);
  var l = txt(c, s, {font: R3_FONT[e.font], size: e.size, color: hex(e.runs[0][1]), tracking: Math.round(e.tracking * 1000), just: e.anchor == "middle" ? "C" : (e.anchor == "end" ? "R" : "L"), x: x, y: e.y, name: e.name, opacity: e.op * 100});
  var sp = l.property("ADBE Text Properties").property("ADBE Text Document"), td = sp.value, a = 0, dirty = false;
  if (e.runs.length > 1) {
    for (i = 0; i < e.runs.length; i++) {
      var run = e.runs[i], cr = td.characterRange(a, a + run[0].length);
      cr.fillColor = hex(run[1]);
      a += run[0].length;
    }
    dirty = true;
  }
  if (e.font == "Gambetta") {
    var at = s.indexOf("ʿ");
    while (at >= 0) {
      td.characterRange(at, at + 1).font = R3_ROMAN;
      td.characterRange(at, at + 1).tracking = 50;       // the frame's fallback had more air round this mark
      if (at > 0) td.characterRange(at - 1, at).tracking = 46;
      dirty = true; at = s.indexOf("ʿ", at + 1);
    }
  }
  if (dirty) sp.setValue(td);
  return l;
}
// The field on r04: white lines hiding each other in a matte comp, one colour plate showing through them.
function r3LinesComp(frames, stage) {
  var d = R04_LINES, m = mkComp((R3.prefix || "") + "R04 field lines (matte)", frames / FPS, R3.scenes, C.black), i;
  for (i = 0; i < d.rows.length; i++) {
    var l = shapeL(m, "row " + (i < 9 ? "0" : "") + (i + 1), 0, 0), sh = r3RowShapes(i, stage);
    var gl = grp(l, "line");
    vecs(gl).addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape").setValue(sh.line);
    stroke(gl, [1, 1, 1], d.width);
    var gh = grp(l, "hide");
    vecs(gh).addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape").setValue(sh.hide);
    fill(gh, [0, 0, 0]);
  }
  return m;
}
function r3Lines(c, frames, stage) {
  var mc = r3LinesComp(frames, stage === undefined ? 3 : stage);
  var col = r3Item(ROOT + "AE/assets/restyle3/r04/lines_colour.png");
  var plate = c.layers.add(col); plate.name = "field lines colour";
  var matte = c.layers.add(mc); matte.name = "field lines matte";
  plate.moveBefore(matte); // the colour goes directly under the matte, then takes it
  matte.moveBefore(plate);
  plate.setTrackMatte(matte, TrackMatteType.LUMA);
  return plate;
}
function r3Layer(c, e, frames) {
  if (e.t == "plate" || e.t == "png") return r3Plate(c, e);
  if (e.t == "word" || e.t == "letter") return r3Arabic(c, e);
  if (e.t == "glow") return r3Glow(c, e);
  if (e.t == "text") return r3Text(c, e);
  if (e.t == "r04lines") return r3Lines(c, frames);
  throw new Error("unknown layer " + e.t);
}
// A whole frame, bottom to top, the same stack as the approved PNG. Returns the layers by name.
function r3Frame(name, frame, frames, dest, want) {
  var c = mkComp(name, frames / FPS, dest, hex("#04070F")), list = R3L[frame], out = {};
  for (var i = 0; i < list.length; i++) {
    if (want && !want(list[i])) continue;
    out[list[i].name] = r3Layer(c, list[i], frames);
  }
  R3.lastLayers = out;
  return c;
}
