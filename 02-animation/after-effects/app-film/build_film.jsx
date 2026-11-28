// Builds the Moonapp Quran film project: every scene laid out at rest on the 44 s timeline, with no keyframes.
// Comps and solids are rebuilt on each run, imported footage is kept. It refuses to run once anything is animated, because a rebuild would wipe that.
var S = "<project>";
$.evalFile(new File(S + "moonapp_lib.jsx"));
$.evalFile(new File(S + "arabic_data.jsx"));

var AEP = new File(ROOT + "AE/Moonapp_Quran_Film.aep");
var IDS = ["1:2:1", "1:2:2", "1:2:3", "1:2:4"];

// The four words. Text comes from the client's script.
var WORDS = [
  {n: 1, id: "1:2:1", comp: "S04 Word 1 al-hamdu", dur: 4.5, heroS: 300, translit: "al-\u1E25amdu", meaning: "All praise", note: "praise that comes with\rlove and gratitude", root: "root \u1E25-m-d", tiles: "chip:1", tileK: 125},
  {n: 2, id: "1:2:2", comp: "S05 Word 2 lillahi", dur: 4.5, heroS: 305, translit: "lill\u0101hi", meaning: "is for Allah", note: "li- \u201Cfor, belongs to\u201D + All\u0101h\rall that praise belongs to Him", root: "", tiles: "li+allah"},
  {n: 3, id: "1:2:3", comp: "S06 Word 3 rabbi", dur: 4.5, heroS: 325, translit: "rabbi", meaning: "Lord", note: "the One who owns,\rnurtures and sustains", root: "root r-b-b", tiles: "chip:3", tileK: 150},
  {n: 4, id: "1:2:4", comp: "S07 Word 4 al-alamin", dur: 4.5, heroS: 280, translit: "al-\u02BF\u0101lam\u012Bn", tighten: [3, 4, -130], meaning: "of all the worlds", note: "every realm of creation, each\ra sign (\u02BFal\u0101ma) of its Maker", root: "root \u02BF-l-m", tiles: "chip:4", tileK: 105}
];
var CITATION = "Al-F\u0101ti\u1E25ah 1:2";

var F = {};

function setup() {
  if (!(app.project.file && app.project.file.fsName == AEP.fsName)) {
    if (AEP.exists) app.open(AEP); else app.project.save(AEP);
  }
  var keyed = keyedProps(), held = "Time Remap (1)"; // S09 Home's single key is its hold on the frame, not animation
  for (var q = keyed.length - 1; q >= 0; q--) if (keyed[q].indexOf(held) == keyed[q].length - held.length) keyed.splice(q, 1);
  if (keyed.length) throw new Error("REFUSED, nothing changed: rebuilding would wipe the animation in " + keyed[0] + " and " + (keyed.length - 1) + " more");
  app.project.bitsPerChannel = 16;
  for (var i = app.project.numItems; i >= 1; i--) if (app.project.item(i) instanceof CompItem) app.project.item(i).remove();
  for (var j = app.project.numItems; j >= 1; j--) { var it = app.project.item(j); if (it instanceof FootageItem && it.mainSource instanceof SolidSource) it.remove(); }
  F.film = folder("00 Film"); F.scenes = folder("01 Scenes"); F.parts = folder("02 Parts"); F.plates = folder("03 Plates"); F.brand = folder("04 Brand"); F.tex = folder("05 Textures");
  F.reading = imp(BRAND + "moonapp-reading.png", "moonapp-reading.png", F.brand);
  F.normal = imp(BRAND + "moonapp-normal.png", "moonapp-normal.png", F.brand);
  F.smile = imp(ROOT + "AE/assets/moonapp-smile.png", "moonapp-smile.png", F.brand);
  F.logo = imp(BRAND + "text-logo.png", "text-logo.png", F.brand);
  F.grain = imp(ROOT + "AE/assets/grain_2048.png", "grain_2048.png", F.tex);
  F.chain = imp(ROOT + "AE/assets/chain_band.png", "chain_band.png", F.tex);
  F.forest = imp(ROOT + "AE/assets/bg_forest.png", "bg_forest.png", F.tex);
  F.forest.mainSource.reload(); F.chain.mainSource.reload(); F.smile.mainSource.reload(); // these are rebaked by script, and imp() would keep the old pixels
  var stale = byName("film frame 1 (forest)"); if (stale) stale.remove();
  F.plate = byName("Moonapp intro plate (Blender)");
  if (!F.plate) {
    var o = new ImportOptions(new File(ROOT + "renders/final_intro_hover/frames/Moonapp_intro_0001.png"));
    o.sequence = true;
    F.plate = app.project.importFile(o);
    F.plate.name = "Moonapp intro plate (Blender)"; F.plate.parentFolder = F.plates;
    F.plate.mainSource.conformFrameRate = FPS;
  }
  log("plate " + F.plate.duration + " s, " + F.plate.width + "x" + F.plate.height);
}

var seed = 20261101;
function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }

// "just some glowing dots": one layer per dot, so each can be drifted by hand
function glowDots(c, list) {
  for (var f = 0; f < list.length; f++) {
    var d = shapeL(c, "glow dot " + (f + 1), list[f][0], list[f][1]), g = grp(d, "dot");
    ell(g, list[f][2]); fill(g, hex("#FFF3CF"));
    blur(d, list[f][2] * 0.12);
    softShadow(d, C.glow, 85, 0, list[f][2] * 3.2);
    d.blendingMode = BlendingMode.ADD;
  }
}
function ellipseMask(l, x, y, rx, ry, feather, mode) {
  var m = l.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
  m.maskMode = mode;
  var sh = new Shape(), kx = rx * 0.5523, ky = ry * 0.5523;
  sh.vertices = [[x, y - ry], [x + rx, y], [x, y + ry], [x - rx, y]];
  sh.inTangents = [[-kx, 0], [0, -ky], [kx, 0], [0, ky]]; sh.outTangents = [[kx, 0], [0, ky], [-kx, 0], [0, -ky]]; sh.closed = true;
  m.property("ADBE Mask Shape").setValue(sh);
  m.property("ADBE Mask Feather").setValue([feather, feather]);
  return m;
}
function vignette(c, amount) {
  var vg = c.layers.addSolid(C.black, "vignette", W, H, 1, 60);
  ellipseMask(vg, CX, CY, 1240, 960, 560, MaskMode.SUBTRACT);
  opa(vg).setValue(amount);
  return vg;
}
function grainOn(c, amount) {
  var gr = c.layers.add(F.grain); gr.name = "grain"; gr.blendingMode = BlendingMode.OVERLAY; opa(gr).setValue(amount);
  return gr;
}

// Glowing dots stay in the margins: beside Arabic, a stray dot can be read as a letter's dot.
var DOTS = [[172, 430, 9], [150, 800, 7], [1840, 560, 10], [1866, 214, 8], [108, 150, 7]];
// Together sets the verse nearly full width, so its dots stay outside the text block.
var DOTS_WIDE = [[96, 150, 8], [1952, 190, 9], [84, 720, 7], [1966, 860, 8], [120, 1140, 7]];
var DOTS_NIGHT = [[172, 430, 9], [500, 900, 7], [1776, 470, 10], [1866, 214, 8], [108, 150, 7], [1560, 960, 6]];

// ---------- the forest: the film's own meadow, out of focus and graded to the app's navy (make_forest.py) ----------
function buildForest(name, dots) {
  var c = mkComp(name, 60, F.parts, C.skyTop);
  var film = c.layers.add(F.forest); film.name = "film meadow, out of focus";
  pos(film).setValue([CX, CY]);
  glowDots(c, dots);
  vignette(c, 50);
  return c;
}

// ---------- the night: the app's own night scene, for the end card ----------
function hill(c, name, crest, c0, c1, y0, y1, blurR) {
  var l = shapeL(c, name, 0, 0), g = grp(l, "hill");
  var v = [], inT = [], outT = [], n = crest.length;
  for (var i = 0; i < n; i++) {
    var a = crest[Math.max(i - 1, 0)], b = crest[Math.min(i + 1, n - 1)];
    var t = [(b[0] - a[0]) / 6, (b[1] - a[1]) / 6];
    v.push(crest[i]); inT.push([-t[0], -t[1]]); outT.push(t);
  }
  v.push([W + 80, H + 80]); inT.push([0, 0]); outT.push([0, 0]);
  v.push([-80, H + 80]); inT.push([0, 0]); outT.push([0, 0]);
  path(g, v, inT, outT, true);
  fill(g, c0);
  ramp(l, y0, c0, y1, c1, 0);
  if (blurR) blur(l, blurR);
  return l;
}
function pine(l, cx, baseY, h, w) {
  var g = grp(l, "pine"), tiers = 4, top = baseY - h, R = [];
  for (var t = 1; t <= tiers; t++) {
    var y = top + h * 0.93 * t / tiers, hw = w / 2 * (0.42 + 0.58 * t / tiers);
    R.push([cx + hw, y]);
    if (t < tiers) R.push([cx + hw * 0.5, y - h * 0.018]);
  }
  var v = [[cx, top]];
  for (var i = 0; i < R.length; i++) v.push(R[i]);
  for (var k = R.length - 1; k >= 0; k--) v.push([2 * cx - R[k][0], R[k][1]]);
  path(g, v, null, null, true);
  roundCorners(g, Math.max(6, w * 0.05));
  fill(g, C.pine);
  var tg = grp(l, "trunk");
  rect(tg, w * 0.13, h * 0.12, w * 0.02, cx, baseY - h * 0.03);
  fill(tg, C.pine);
}
function buildNight() {
  var c = mkComp("BG Night", 60, F.parts, C.skyTop);
  var sky = c.layers.addSolid(C.skyTop, "sky", W, H, 1, 60);
  ramp(sky, 0, hex("#050F27"), 860, hex("#0A2147"), 30);

  var st = shapeL(c, "stars", 0, 0), g = grp(st, "small");
  for (var i = 0; i < 70; i++) ell(g, 2.5 + rnd() * 2.5, rnd() * W, rnd() * 640);
  fill(g, C.white, 62);
  var sp = grp(st, "sparkles");
  var P = [[212, 118], [330, 300], [1772, 214], [1700, 92], [1908, 470], [120, 470], [600, 80], [1420, 60]];
  for (var s = 0; s < P.length; s++) {
    var r = 9 + rnd() * 7, q = r * 0.14, x = P[s][0], y = P[s][1];
    path(sp, [[x, y - r], [x + q, y - q], [x + r, y], [x + q, y + q], [x, y + r], [x - q, y + q], [x - r, y], [x - q, y - q]], null, null, true);
  }
  fill(sp, C.white, 90);

  // One long uneven ridge, not two matching slopes: anything symmetrical either side of Moonapp reads as wings.
  hill(c, "hills far", [[-80, 760], [260, 700], [560, 770], [900, 880], [1200, 810], [1500, 670], [1800, 570], [2130, 630]], hex("#103A60"), hex("#0C2E50"), 570, 960, 10);
  hill(c, "hills mid", [[-80, 790], [300, 810], [700, 930], [1100, 1010], [1500, 980], [1800, 900], [2130, 870]], hex("#0A2548"), hex("#081E3D"), 790, 1040, 5);

  var pines = shapeL(c, "pines", 0, 0);
  pine(pines, 1975, 1100, 640, 290); pine(pines, 1770, 1100, 480, 200); pine(pines, 2085, 1100, 520, 230);
  pine(pines, 70, 1100, 600, 270); pine(pines, 268, 1100, 440, 180); pine(pines, -60, 1100, 540, 230);
  blur(pines, 3);

  hill(c, "hill front", [[-80, 1108], [340, 1052], [760, 1060], [1100, 1062], [1500, 1050], [1860, 1020], [2130, 1064]], C.front, C.foot, 1020, 1500, 0);
  glowDots(c, DOTS_NIGHT);
  vignette(c, 56);
  return c;
}

// ---------- parts that repeat ----------
function verseBox() {
  var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, all = IDS.concat(["1:2:m"]);
  for (var i = 0; i < all.length; i++) {
    var d = ARABIC.verse[all[i]];
    x0 = Math.min(x0, d.cx - d.w / 2); x1 = Math.max(x1, d.cx + d.w / 2); y0 = Math.min(y0, d.cy - d.h / 2); y1 = Math.max(y1, d.cy + d.h / 2);
  }
  return {x0: x0, x1: x1, y0: y0, y1: y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2};
}
var VB = null;

// The whole verse. current = word number being explained; earlier words keep an ember; 5 lights them all.
function verseLine(c, current, rc, s, strokeW, prefix) {
  var all = ["1:2:m", "1:2:4", "1:2:3", "1:2:2", "1:2:1"];
  for (var i = 0; i < all.length; i++) {
    var id = all[i], d = ARABIC.verse[id], n = id == "1:2:m" ? 9 : parseInt(id.split(":")[2], 10);
    var x = rc[0] + (d.cx - VB.cx) * s, y = rc[1] + (d.cy - VB.cy) * s, label = prefix + (n == 9 ? " marker" : " word " + n);
    if (current == 5 || n == current) glowOf(c, id, label + " glow", {x: x, y: y, scale: s * 100, blur: 16, opacity: n == 9 ? 40 : 90, stroke: strokeW});
    else if (n < current) glowOf(c, id, label + " ember", {x: x, y: y, scale: s * 100, blur: 12, opacity: 34, stroke: strokeW});
    word(c, id, label, {x: x, y: y, scale: s * 100, stroke: strokeW, opacity: (current == 5 || n == current) ? 100 : (n < current ? 88 : 44)});
  }
}

// Letters cream, glow gold: a glow, never a shine, and never gold ink.
function hero(c, spec, x, y) {
  var st = 1.0;
  glowOf(c, spec.id, "hero glow wide", {x: x, y: y, scale: spec.heroS, blur: 90, opacity: 62, stroke: st + 3});
  glowOf(c, spec.id, "hero glow body", {x: x, y: y, scale: spec.heroS, blur: 34, opacity: 78, stroke: st + 1});
  glowOf(c, spec.id, "hero glow core", {x: x, y: y, scale: spec.heroS, blur: 9, opacity: 70, stroke: st});
  return word(c, spec.id, "hero word", {x: x, y: y, scale: spec.heroS, stroke: st});
}

var SEAM = 1007;
function panel(c, lit, seam) {
  var y0 = seam || SEAM;
  var l = shapeL(c, "panel", CX, (y0 + H + 60) / 2), g = grp(l, "panel");
  rect(g, W + 120, H + 60 - y0, 0); fill(g, C.cover);
  softShadow(l, C.black, 60, 0, 70);
  var tr = c.layers.add(F.chain); tr.name = "chain track"; pos(tr).setValue([CX, y0 + 32.75]); setS(tr, 50); opa(tr).setValue(15);
  var li = c.layers.add(F.chain); li.name = "chain lit"; pos(li).setValue([CX, y0 + 32.75]); setS(li, 50);
  wipe(li, 100 - lit * 25, lit == 4 ? 0 : 60);
  softShadow(li, C.glow, 70, 0, 26);
}
// Die-cut letter sticker: the brand's Arabic-letter stickers, white border, cut to the letter.
function sticker(c, name, letter, x, y, k, angle) {
  var l = shapeL(c, name, x, y), g = grp(l, "letter");
  addContours(g, letter.c);
  fill(g, C.gold);
  stroke(g, C.gold, 6 * 100 / k);
  stroke(g, C.white, 26 * 100 / k);
  setS(l, k);
  if (angle) rot(l).setValue(angle);
  softShadow(l, C.black, 45, 6, 22);
  return l;
}
function pill(c, str, left, y, angle, tighten) {
  var t = txt(c, str, {font: FONT.head, size: 72, color: C.brown, x: 0, y: 0, tracking: -10, name: "translit", tighten: tighten});
  var w = textWidth(t) + 104, h = 122, x = left + w / 2, l = shapeL(c, "translit sticker", x, y), g = grp(l, "pill");
  rect(g, w, h, h / 2); stroke(g, C.white, 10); fill(g, C.gold);
  softShadow(l, C.black, 50, 6, 26);
  l.moveAfter(t);
  pos(t).setValue([x, y]);
  t.parent = l;
  rot(l).setValue(angle);
  return l;
}
function moonappPeek(c, x, s, seam, art) {
  var l = c.layers.add(art || F.normal); l.name = "moonapp peeking";
  pos(l).setValue([x, (seam || SEAM) - 14]); setS(l, s);
  return l;
}
function citation(c, x, y, col) {
  var t = txt(c, CITATION, {font: FONT.body, size: 72, color: col || C.white, just: "C", x: x, y: y, tracking: -16, name: "citation"});
  softShadow(t, C.black, 55, 4, 24);
  return t;
}

// ---------- word beats ----------
function beat(bg, spec) {
  var c = mkComp(spec.comp, spec.dur, F.scenes, C.skyTop);
  var b = c.layers.add(bg); b.name = bg.name;
  verseLine(c, spec.n, [CX, 104], 0.66, 2.4, "row");
  hero(c, spec, CX, 424);
  var m = txt(c, spec.meaning, {font: FONT.head, size: 176, color: C.white, outline: C.outline, outlineW: 25, just: "C", x: CX, y: 878, tracking: -20, name: "meaning"});
  softShadow(m, C.black, 60, 10, 40);
  moonappPeek(c, 1868, 44);
  panel(c, spec.n);
  pill(c, spec.translit, 96, SEAM + 22, -3, spec.tighten);
  txt(c, spec.note, {font: FONT.body, size: 88, color: C.page, x: 112, y: 1290, leading: 114, tracking: -24, name: "note"});

  var cx = 1600, cy = 1256;
  if (spec.tiles == "li+allah") {
    // Read right to left like the root letters: li- first, then the Name.
    sticker(c, "letters allah", ARABIC.root["chip:2b"][0], 1481, cy, 116, 0);
    txt(c, "+", {font: FONT.head, size: 110, color: C.white, just: "C", x: 1682, y: cy + 38, tracking: 0, name: "plus"});
    sticker(c, "letters li", ARABIC.root["chip:2a"][0], 1800, cy, 100, 0);
  } else {
    var L = ARABIC.root[spec.tiles], k = spec.tileK / 100, gap = 56, tot = -gap, i;
    for (i = 0; i < L.length; i++) tot += L[i].w * k + gap;
    var A = [-4, 3, -3], at = cx - tot / 2;
    for (i = 0; i < L.length; i++) {
      var lw = L[i].w * k;
      sticker(c, "root letter " + (i + 1), L[i], at + lw / 2, cy, spec.tileK, A[i]);
      at += lw + gap;
    }
    txt(c, spec.root, {font: FONT.body, size: 60, color: C.matte, just: "C", x: cx, y: 1450, tracking: -20, name: "root label"});
  }
  grainOn(c, 13);
  return c;
}

// ---------- the rest of the film ----------
var TAIL = 1; // each scene comp runs a second past its slot, as a handle for transitions

// Over the plate at 5.0 s. On the cream page, so the touch needs its own shadow and a gold ring to show.
function sceneTap() {
  var c = mkComp("S01 Tap", 1 + TAIL, F.scenes, C.black), x = 1567, y = 688;
  var rip = shapeL(c, "tap ripple", x, y), rg = grp(rip, "ripple"); ell(rg, 250); stroke(rg, C.glow, 4, 60);
  var ring = shapeL(c, "tap ring", x, y), kg = grp(ring, "ring"); ell(kg, 150); stroke(kg, C.glow, 8);
  var dot = shapeL(c, "tap touch", x, y), dg = grp(dot, "touch"); ell(dg, 104); fill(dg, C.white, 26);
  softShadow(dot, C.black, 40, 3, 14);
  return c;
}
// Over the black hold. Brand citation format, reference above the words as on the share card.
function sceneCaption() {
  var c = mkComp("S02 Caption", 2.4 + TAIL, F.scenes, C.black);
  citation(c, 1026, 628);
  return c;
}
// The verse in its exact hold position, split into words. Starts from the plate's own colour; "lit" and glow layers come up word by word.
function sceneHighlight(forest) {
  var c = mkComp("S03 Highlight", 3.4 + TAIL, F.scenes, C.black);
  var bk = c.layers.addSolid(C.black, "black hold", W, H, 1, c.duration);
  var b = c.layers.add(forest); b.name = "BG Forest (raise from 0)"; opa(b).setValue(60);
  var all = ["1:2:m", "1:2:4", "1:2:3", "1:2:2", "1:2:1"];
  for (var i = 0; i < all.length; i++) {
    var id = all[i], d = ARABIC.verse[id], n = id == "1:2:m" ? "marker" : "word " + id.split(":")[2], k = id == "1:2:m" ? .5 : 1;
    glowOf(c, id, n + " glow wide", {blur: 30, opacity: 70 * k, stroke: d.stroke});
    glowOf(c, id, n + " glow tight", {blur: 8, opacity: 80 * k, stroke: d.stroke});
    word(c, id, n + " plate colour", {color: C.platePaper});
    word(c, id, n + " lit", {});
  }
  return c;
}
// The word beats' hero and meaning, now for the whole verse: every word lit, the chain complete, Moonapp pleased.
function sceneTogether(forest) {
  var c = mkComp("S08 Together", 3 + TAIL, F.scenes, C.skyTop);
  var b = c.layers.add(forest); b.name = forest.name;
  var s = 1.365, all = ["1:2:m", "1:2:4", "1:2:3", "1:2:2", "1:2:1"];
  for (var i = 0; i < all.length; i++) {
    var id = all[i], d = ARABIC.verse[id], n = id == "1:2:m" ? "marker" : "word " + id.split(":")[2], k = id == "1:2:m" ? .5 : 1;
    var x = CX + (d.cx - VB.cx) * s, y = 400 + (d.cy - VB.cy) * s;
    glowOf(c, id, n + " glow wide", {x: x, y: y, scale: s * 100, blur: 34, opacity: 76 * k, stroke: 4});
    glowOf(c, id, n + " glow tight", {x: x, y: y, scale: s * 100, blur: 9, opacity: 82 * k, stroke: 2});
    word(c, id, n, {x: x, y: y, scale: s * 100, stroke: 2});
  }
  var t = txt(c, "All praise is for Allah,\rLord of all the worlds.", {font: FONT.head, size: 156, color: C.white, outline: C.outline, outlineW: 24, just: "C", x: CX, y: 810, leading: 178, tracking: -20, name: "translation"});
  softShadow(t, C.black, 60, 10, 38);

  var seam = 1290, rise = 28, lx = 1868, ly = seam - 34 - rise, A = [-52, -20, 20, 52]; // the brand's excitement lines, as on the app's store art
  var ry = shapeL(c, "moonapp excitement lines", lx, ly);
  for (var a = 0; a < A.length; a++) {
    var rad = A[a] * Math.PI / 180, r0 = 150, r1 = 196, g = grp(ry, "line " + (a + 1));
    path(g, [[Math.sin(rad) * r0, -Math.cos(rad) * r0], [Math.sin(rad) * r1, -Math.cos(rad) * r1]], null, null, false);
    stroke(g, C.gold, 12);
  }
  moonappPeek(c, lx, 18.5, seam - rise, F.smile); // up a little: this pose's open mouth sits lower than the normal smile
  panel(c, 4, seam);
  txt(c, CITATION, {font: FONT.body, size: 88, color: C.page, x: 112, y: 1477, tracking: -24, name: "citation"});
  grainOn(c, 13);
  return c;
}
// The expand played back onto the page is a retime of the plate, so it is left to animate. At rest: the page, verse 2 glowing.
function sceneHome() {
  var c = mkComp("S09 Home", 3 + TAIL, F.scenes, C.black);
  var l = c.layers.add(F.plate); l.name = "plate (retime 248 back to 211, then hold)";
  l.timeRemapEnabled = true;
  var tm = l.property("ADBE Time Remapping");
  while (tm.numKeys > 1) tm.removeKey(tm.numKeys); // time remap can't be emptied: one key is a plain hold on the frame
  tm.setValueAtKey(1, 209 / FPS);
  l.outPoint = c.duration;
  return c;
}
// The app at full strength: its night, Moonapp in his sunburst from the streak screen, wordmark above him as on the home screen.
function sceneEnd(night) {
  var c = mkComp("S10 End", 6, F.scenes, C.skyTop);
  var b = c.layers.add(night); b.name = night.name;
  var lx = CX, ly = 812;
  // Gold added straight onto navy goes grey, so the navy is warmed first and the glow goes on top.
  var warm = shapeL(c, "halo warm", lx, ly), wg = grp(warm, "warm"); ell(wg, 760); fill(wg, hex("#6B3F0C"));
  blur(warm, 130); opa(warm).setValue(58);
  var burst = shapeL(c, "sunburst", lx, ly), n = 16;
  for (var i = 0; i < n; i++) {
    var a0 = (i + .28) * 2 * Math.PI / n, a1 = (i + .72) * 2 * Math.PI / n, R = 1000, g = grp(burst, "ray " + (i + 1));
    path(g, [[0, 0], [Math.cos(a0) * R, Math.sin(a0) * R], [Math.cos(a1) * R, Math.sin(a1) * R]], null, null, true);
    fill(g, C.glow);
  }
  blur(burst, 14);
  ellipseMask(burst, 0, 0, 470, 470, 360, MaskMode.ADD); // a shape layer's mask is relative to the layer's position
  burst.blendingMode = BlendingMode.ADD; opa(burst).setValue(7);
  var hal = shapeL(c, "halo gold", lx, ly), hg = grp(hal, "gold"); ell(hg, 560); fill(hg, C.glow);
  blur(hal, 80); hal.blendingMode = BlendingMode.ADD; opa(hal).setValue(42);
  var sh = shapeL(c, "ground shadow", lx, 1078), sg = grp(sh, "shadow"); ell(sg, [520, 40]); fill(sg, hex("#020A18"));
  blur(sh, 16); opa(sh).setValue(40);
  var lu = c.layers.add(F.reading); lu.name = "moonapp reading"; pos(lu).setValue([lx, ly]); setS(lu, 37);
  var lo = c.layers.add(F.logo); lo.name = "wordmark"; pos(lo).setValue([CX, 270]); setS(lo, 21);
  var t = txt(c, "Understand every word.", {font: FONT.head, size: 150, color: C.white, outline: C.outline, outlineW: 24, just: "C", x: CX, y: 1370, tracking: -20, name: "tagline"});
  softShadow(t, C.black, 60, 10, 40);
  grainOn(c, 16);
  return c;
}

function place(master, comp, start, slot) {
  var l = master.layers.add(comp);
  l.name = comp.name; l.startTime = start; l.outPoint = start + slot;
  return l;
}
function buildMaster(s) {
  var c = mkComp("MOONAPP Film 44s", 44, F.film, C.black);
  var p = c.layers.add(F.plate); p.name = "Blender intro (approved plate)"; p.startTime = 0;
  place(c, s.s3, 10.6, 3.4);
  place(c, s.w[0], 14, 4.5); place(c, s.w[1], 18.5, 4.5); place(c, s.w[2], 23, 4.5); place(c, s.w[3], 27.5, 4.5);
  place(c, s.s8, 32, 3); place(c, s.s9, 35, 3); place(c, s.s10, 38, 6);
  place(c, s.s1, 5, 1); place(c, s.s2, 8.6, 2.4);
  var M = [
    [0, "VO: You recite it in every prayer."],
    [5, "S01 Tap | VO: But do you know what each word means?"],
    [7, "Recitation starts (expand from 7.0, plate frames 211-248)"],
    [8.6, "S02 Caption"],
    [10.6, "S03 Highlight: hand-over from plate to vector verse"],
    [11, "Word 1 lights (0.5 s per word, right to left)"],
    [12, "VO: Moonapp Quran breaks it down."],
    [13, "Even glow across the verse"],
    [14, "S04 Word 1 | VO: Al-hamdu: all praise. Praise that comes with love and gratitude."],
    [18.5, "S05 Word 2 | VO: Lillahi: belongs to Allah."],
    [23, "S06 Word 3 | VO: Rabbi: Lord. The One who owns, nurtures and sustains."],
    [27.5, "S07 Word 4 | VO: Al-alamin: of all the worlds."],
    [32, "S08 Together | VO: Word by word, the meaning comes alive."],
    [33, "Translation in"],
    [35, "S09 Home: expand plays backward to 36.6, page holds to 38"],
    [38, "S10 End: page falls to night, gold gathers"],
    [39, "Moonapp and wordmark bloom | VO: Moonapp Quran. Understand every word."],
    [40.5, "Tagline in"]
  ];
  for (var i = 0; i < M.length; i++) c.markerProperty.setValueAtTime(M[i][0], new MarkerValue(M[i][1]));
  return c;
}

function main() {
  setup();
  VB = verseBox();
  var forest = buildForest("BG Forest", DOTS);
  var night = buildNight();
  var w = [];
  for (var i = 0; i < WORDS.length; i++) { WORDS[i].dur += TAIL; w.push(beat(forest, WORDS[i])); }
  buildMaster({s1: sceneTap(), s2: sceneCaption(), s3: sceneHighlight(forest), w: w, s8: sceneTogether(buildForest("BG Forest wide", DOTS_WIDE)), s9: sceneHome(), s10: sceneEnd(night)}).openInViewer();
  app.project.save(AEP);
  log("built, saved " + AEP.fsName + " items " + app.project.numItems);
}

app.beginSuppressDialogs();
app.beginUndoGroup("Build Moonapp film");
try { main(); } catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
app.endUndoGroup();
app.endSuppressDialogs(false);
flushLog();
