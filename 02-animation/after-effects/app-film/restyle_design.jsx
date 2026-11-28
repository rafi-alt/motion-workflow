// The film's look after the client's two references. Each idea gets its own lit world, the word is huge, and one word in the sentence is gold.
// The worlds are plates from make_worlds.py in AE/assets/worlds: an opaque field, then alpha layers that can move apart when the film is animated.
// Moonapp's moon and its currency, Light, is the one motif, at very different scales: a sliver on the Highlight, small phases on the word cards, each planet a crescent on al-alamin, the moon risen on Together, Moonapp itself on the End.
// Sentient for what is said, Inter (the face of the citation at the top of the verse) for the facts.
// Everything here is at rest. Nothing sets a keyframe.
var RC = {
  field: hex("#011941"), cream: C.letter, gold: C.wordGold, glow: C.glow, air: hex("#5B95E8"), hair: C.track, slate: hex("#A9B6CB"),
  love: hex("#FF8E7A"), gratitude: hex("#FFB255")
};
var RFONT = {say: "Sentient-Regular", note: "Sentient-Italic", fact: "Inter24pt-SemiBold", ayn: "Inter24pt-Italic"}; // Sentient has no ḥ or ʿ, so transliterations stay in Inter
var RF = {plates: {}};
var MARGIN = 112, RIGHT = W - MARGIN;
var STRIP = {y: 104, s: 0.8};
var PHASE = {x: 158, y: 104, s: 46};
var ROOT_T = {y: 62, label: 166, k: 0.42, gap: 20, size: 56};
var MOON_AT = [1031.5, 2899]; // printed by make_worlds.py to: the crown at y 1330, centred, low enough that no crater is cut by the frame
var MOONAPP_END = [1024, 524, 46]; // keep in step with make_worlds.py en
var CITATION = "Al-Fātiḥah 1:2";
var IDS = ["1:2:1", "1:2:2", "1:2:3", "1:2:4"];

// The script's words. The gold word is the one gold word in the frame, always in italic.
var WORDS = [
  {n: 1, id: "1:2:1", comp: "R04 Word 1 al-hamdu", translit: "al-ḥamdu", meaning: "All praise", gold: "praise", note: "praise that comes with love and gratitude", root: "root ḥ-m-d", tiles: "chip:1"},
  {n: 2, id: "1:2:2", comp: "R05 Word 2 lillahi", translit: "lillāhi", meaning: ["is for", "Allah"], note: ["all that praise", "belongs to Him"]},
  {n: 3, id: "1:2:3", comp: "R06 Word 3 rabbi", translit: "rabbi", meaning: "Lord", note: "the One who owns, nurtures and sustains", root: "root r-b-b", tiles: "chip:3"},
  {n: 4, id: "1:2:4", comp: "R07 Word 4 al-alamin", translit: "al-ʿālamīn", meaning: "of all the worlds", gold: "worlds", note: ["every realm of creation,", "each a sign (ʿalāma) of its Maker"], root: "root ʿ-l-m", tiles: "chip:4"}
];

function verseBox() {
  var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, all = IDS.concat(["1:2:m"]);
  for (var i = 0; i < all.length; i++) {
    var d = ARABIC.verse[all[i]];
    x0 = Math.min(x0, d.cx - d.w / 2); x1 = Math.max(x1, d.cx + d.w / 2); y0 = Math.min(y0, d.cy - d.h / 2); y1 = Math.max(y1, d.cy + d.h / 2);
  }
  return {x0: x0, x1: x1, y0: y0, y1: y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2};
}
var VB = null;
var VERSE = ["1:2:m", "1:2:4", "1:2:3", "1:2:2", "1:2:1"];
function wordNo(id) { return id == "1:2:m" ? 9 : parseInt(id.split(":")[2], 10); }

// ---------- the worlds ----------
function plate(c, name, o) {
  var it = RF.plates[name];
  if (!it) {
    it = imp(ROOT + "AE/assets/worlds/" + name + ".png", name + ".png", RF.worlds);
    if (it.mainSource.hasAlpha) it.mainSource.alphaMode = AlphaMode.STRAIGHT;
    RF.plates[name] = it;
  }
  var l = c.layers.add(it); l.name = name;
  if (o && o.x !== undefined) pos(l).setValue([o.x, o.y]);
  if (o && o.s) setS(l, o.s);
  return l;
}
function world(c, names) { for (var i = 0; i < names.length; i++) plate(c, names[i]); }
function scene(name) { return mkComp(name, 8, RF.scenes, RC.field); }
function grainOn(c, amount) {
  var gr = c.layers.add(RF.grain); gr.name = "grain"; gr.blendingMode = BlendingMode.OVERLAY; opa(gr).setValue(amount);
  return gr;
}

// ---------- hairlines ----------
function line(c, name, pts, w, op, col) {
  var l = shapeL(c, name, 0, 0), g = grp(l, "line");
  path(g, pts, null, null, false);
  stroke(g, col || RC.hair, w || 4, op === undefined ? 70 : op);
  return l;
}
function litLine(c, name, pts, w) {
  var g = line(c, name + " glow", pts, (w || 6) * 2.4, 100, RC.glow);
  blur(g, 12); g.blendingMode = BlendingMode.ADD; opa(g).setValue(46);
  return line(c, name, pts, w || 6, 100, RC.gold);
}

// ---------- type ----------
function paint(l, str, part, col, font) {
  var at = str.indexOf(part);
  if (at < 0) throw new Error("no \"" + part + "\" in \"" + str + "\"");
  var sp = l.property("ADBE Text Properties").property("ADBE Text Document"), td = sp.value, r = td.characterRange(at, at + part.length);
  if (col) r.fillColor = col;
  if (font) r.font = font;
  sp.setValue(td);
}
function say(c, str, o) {
  var l = txt(c, str, {font: o.font || RFONT.say, size: o.size, color: o.color || RC.cream, just: o.just || "C", x: o.x, y: o.y, tracking: o.tracking === undefined ? -10 : o.tracking, leading: o.leading, name: o.name, opacity: o.opacity});
  if (o.gold) paint(l, str, o.gold, RC.gold, RFONT.note);
  log(l.name + " width " + Math.round(textWidth(l)));
  return l;
}
function fact(c, str, o) {
  return say(c, str, {font: RFONT.fact, size: o.size || 60, color: o.color || RC.slate, just: o.just || "L", x: o.x, y: o.y, tracking: o.tracking === undefined ? 0 : o.tracking, name: o.name});
}
// How far along a left-aligned line a part of it sits. Measured on throwaway layers, since a text layer can't report a character's place.
function centreOfPart(c, str, part, font, size, tracking) {
  function wide(s) { var l = txt(c, s, {font: font, size: size, tracking: tracking, x: 0, y: 0}), w = textWidth(l); l.remove(); return w; }
  return wide(str.substr(0, str.indexOf(part) + part.length)) - wide(part) / 2;
}

// ---------- Arabic ----------
// Moonlight lifts the navy to a paler blue, and only right by the letters does it turn gold: gold added straight onto navy goes grey.
function lit(c, id, label, o, k) {
  glowOf(c, id, label + " air", {x: o.x, y: o.y, scale: o.scale, blur: o.air || 90, opacity: 28 * k, stroke: 3, color: RC.air});
  glowOf(c, id, label + " glow", {x: o.x, y: o.y, scale: o.scale, blur: o.tight || 24, opacity: 60 * k, stroke: o.spread || 1});
}
function hero(c, id, scale, x, y, k) {
  lit(c, id, "word", {x: x, y: y, scale: scale}, k || 1);
  return word(c, id, "word", {x: x, y: y, scale: scale, stroke: 1});
}
// The whole verse along the top. The word being opened is lit, the ones already opened stay on, the rest wait.
function strip(c, current) {
  var s = STRIP.s;
  for (var i = 0; i < VERSE.length; i++) {
    var id = VERSE[i], d = ARABIC.verse[id], n = wordNo(id);
    var x = CX + (d.cx - VB.cx) * s, y = STRIP.y + (d.cy - VB.cy) * s, label = "strip" + (n == 9 ? " marker" : " word " + n);
    if (n == current) glowOf(c, id, label + " glow", {x: x, y: y, scale: s * 100, blur: 14, opacity: 70, stroke: 2.4});
    word(c, id, label, {x: x, y: y, scale: s * 100, stroke: 2.4, opacity: n == current ? 100 : (n < current ? 80 : 55)});
  }
}
function letter(c, name, L, x, y, k) {
  var l = shapeL(c, name, x, y), g = grp(l, "letter");
  addContours(g, L.c); fill(g, RC.cream); stroke(g, RC.cream, 1.4);
  setS(l, k * 100);
  return l;
}
// The root's letters spaced out, reading right to left, top right of the frame. Nothing is drawn above them, where a mark could be taken for a vowel.
function rootBlock(c, spec) {
  var L = ARABIC.root[spec.tiles], k = ROOT_T.k, total = ROOT_T.gap * (L.length - 1);
  for (var i = 0; i < L.length; i++) total += L[i].w * k;
  var at = RIGHT - total;
  for (var j = 0; j < L.length; j++) {
    var lw = L[j].w * k;
    letter(c, "root letter " + (L.length - j), L[j], at + lw / 2, ROOT_T.y, k);
    at += lw + ROOT_T.gap;
  }
  fact(c, spec.root, {x: RIGHT, y: ROOT_T.label, just: "R", size: ROOT_T.size, name: "root label"});
}
// What every word card keeps in the same place: the verse, the root, and the moon filling word by word.
function band(c, spec) {
  plate(c, "phase_" + spec.n, {x: PHASE.x, y: PHASE.y, s: PHASE.s});
  strip(c, spec.n);
  if (spec.tiles) rootBlock(c, spec);
  grainOn(c, 11);
}

// ---------- the scenes ----------
// The verse pinned where the plate left it, grown about its own centre: the plate's width at the cut, this much a beat later. Under it, a rail for each word, lit right to left.
function sceneHighlight() {
  var c = scene("R03 Highlight"), s = 1.227, RAIL = 973;
  world(c, ["hi_field", "hi_limb"]);
  for (var i = 0; i < VERSE.length; i++) {
    var id = VERSE[i], d = ARABIC.verse[id], n = wordNo(id), label = n == 9 ? "marker" : "word " + n;
    var x = VB.cx + (d.cx - VB.cx) * s, y = VB.cy + (d.cy - VB.cy) * s;
    if (n <= 2) lit(c, id, label, {x: x, y: y, scale: s * 100, air: 60, tight: 14, spread: 2}, 1);
    word(c, id, label, {x: x, y: y, scale: s * 100, stroke: 2.4});
    if (n == 9) continue;
    var hw = d.w * s / 2, pts = [[x - hw, RAIL], [x + hw, RAIL]];
    if (n <= 2) litLine(c, "rail " + n, pts); else line(c, "rail " + n, pts, 6, 34);
  }
  say(c, "Moonapp Quran breaks it down.", {size: 132, x: CX, y: 1150, gold: "breaks it down", name: "sentence"});
  grainOn(c, 11);
  return c;
}
// al-hamdu, centred, with the two lights low. "Praise that comes with love and gratitude": the sentence's two words wear the colours of the two lights.
function sceneWord1(s) {
  var c = scene(s.comp);
  world(c, ["w1_field", "w1_dust", "w1_meeting", "w1_ripples_love", "w1_ripples_gratitude", "w1_lace", "w1_love", "w1_gratitude"]);
  hero(c, s.id, 300, CX, 420);
  fact(c, s.translit, {x: CX, y: 708, just: "C", name: "translit"});
  say(c, s.meaning, {size: 190, x: CX, y: 895, gold: s.gold, name: "meaning"});
  var n = say(c, s.note, {font: RFONT.note, size: 84, x: CX, y: 1012, name: "note"});
  paint(n, s.note, "love", RC.love);
  paint(n, s.note, "gratitude", RC.gratitude);
  band(c, s);
  return c;
}
// lillahi, split: the word on the right, the English on the left, and under them the word opened into li- and the Name, right to left, with every strand of praise leaning towards the Name. The Name and li- stay upright.
function sceneWord2(s) {
  var c = scene(s.comp);
  world(c, ["w2_field", "w2_dust", "w2_strands"]);
  hero(c, s.id, 460, 1666, 540);
  fact(c, s.translit, {x: 1666, y: 946, just: "C", name: "translit"});
  say(c, s.meaning[0], {size: 200, x: MARGIN, y: 400, just: "L", name: "meaning 1"});
  say(c, s.meaning[1], {font: RFONT.note, size: 200, color: RC.gold, x: MARGIN, y: 596, just: "L", name: "meaning 2"});
  say(c, s.note[0], {font: RFONT.note, size: 84, x: MARGIN, y: 728, just: "L", name: "note 1"});
  say(c, s.note[1], {font: RFONT.note, size: 84, x: MARGIN, y: 826, just: "L", name: "note 2"});
  letter(c, "li", ARABIC.root["chip:2a"][0], 1666, 1126, 0.82);
  fact(c, "li-", {x: 1666, y: 1282, just: "C", size: 56, color: RC.cream, name: "label li"});
  say(c, "for, belongs to", {font: RFONT.note, size: 60, x: 1666, y: 1356, name: "label for"});
  letter(c, "Allah", ARABIC.root["chip:2b"][0], 372, 1224, 1.35);
  fact(c, "Allāh", {x: 372, y: 1432, just: "C", size: 56, color: RC.cream, name: "label Allah"});
  band(c, s);
  return c;
}
// rabbi: a tree cut through, heart to bark, the word and "Lord" in a column on the right. Each verb sits under the wood it names, joined by a bracket on the ruler.
function sceneWord3(s) {
  var c = scene(s.comp), RULE = 1320, V = [["owns", MARGIN, 925], ["nurtures", 925, 1420], ["sustains", 1420, 1900]], size = 92, y = 1456, track = -6;
  world(c, ["w3_field", "w3_dust", "w3_heart", "w3_rings", "w3_zones"]);
  hero(c, s.id, 390, 1658, 505, 0.6); // gold added onto teal turns olive, so it is kept low here
  fact(c, s.translit, {x: RIGHT, y: 856, just: "R", name: "translit"});
  say(c, s.meaning, {font: RFONT.note, size: 280, color: RC.gold, x: RIGHT, y: 1100, just: "R", name: "meaning"});
  var n = say(c, s.note, {font: RFONT.note, size: size, x: MARGIN, y: y, just: "L", color: RC.slate, tracking: track, name: "note"});
  for (var i = 0; i < V.length; i++) {
    paint(n, s.note, V[i][0], RC.cream);
    var a = V[i][1] + 10, b = V[i][2] - 10, m = MARGIN + centreOfPart(c, s.note, V[i][0], RFONT.note, size, track);
    log(V[i][0] + " centre " + Math.round(m));
    line(c, "bracket " + V[i][0], [[a, RULE - 18], [a, RULE], [b, RULE], [b, RULE - 18]], 4, 84);
    line(c, "drop " + V[i][0], [[m, RULE], [m, y - 92]], 4, 84);
  }
  band(c, s);
  return c;
}
// al-alamin, centred, with worlds round the foot of the frame: the first full colour in the film. Each is a crescent lit from out of frame.
function sceneWord4(s) {
  var c = scene(s.comp);
  world(c, ["w4_field", "w4_dust", "w4_orbits", "w4_a_near_halo", "w4_b_sea_halo", "w4_c_dust_halo", "w4_d_ice_halo", "w4_e_bands_halo", "w4_a_near", "w4_b_sea", "w4_c_dust", "w4_d_ice", "w4_e_bands"]);
  hero(c, s.id, 272, CX, 440);
  fact(c, s.translit, {x: CX, y: 746, just: "C", name: "translit"});
  say(c, s.meaning, {size: 172, x: CX, y: 906, gold: s.gold, name: "meaning"});
  say(c, s.note[0], {font: RFONT.note, size: 80, x: CX, y: 1006, name: "note 1"});
  var n = say(c, s.note[1], {font: RFONT.note, size: 80, x: CX, y: 1098, name: "note 2"});
  paint(n, s.note[1], "ʿ", null, RFONT.ayn);
  band(c, s);
  return c;
}
// Word by word has become the sentence: the whole verse lit, its translation, and the moon risen. The moon is the crown of the supplied mascot art, scaled uniformly and cropped by the frame. Its face stays below the frame until the End.
function sceneTogether() {
  var c = scene("R08 Together"), s = 1.4, vy = 310;
  world(c, ["to_field", "to_dust", "to_glow"]);
  plate(c, "to_moon", {x: MOON_AT[0], y: MOON_AT[1]});
  for (var i = 0; i < VERSE.length; i++) {
    var id = VERSE[i], d = ARABIC.verse[id], n = wordNo(id), label = n == 9 ? "marker" : "word " + n;
    var x = CX + (d.cx - VB.cx) * s, y = vy + (d.cy - VB.cy) * s;
    lit(c, id, label, {x: x, y: y, scale: s * 100, air: 60, tight: 14, spread: 2}, n == 9 ? 0.5 : 1);
    word(c, id, label, {x: x, y: y, scale: s * 100, stroke: 2});
  }
  say(c, "All praise is for Allah,", {size: 170, x: CX, y: 690, gold: "Allah", name: "translation 1"});
  say(c, "Lord of all the worlds.", {size: 170, x: CX, y: 880, name: "translation 2"});
  fact(c, CITATION, {x: CX, y: 1040, just: "C", name: "citation"});
  grainOn(c, 11);
  return c;
}
// The moon has become Moonapp, on a hill in the app's own night. Its art as supplied, the wordmark as supplied.
function sceneEnd() {
  var c = scene("R10 End");
  world(c, ["en_field", "en_stars", "en_halo", "en_hills", "en_rim"]);
  var lu = c.layers.add(RF.reading); lu.name = "moonapp reading"; pos(lu).setValue([MOONAPP_END[0], MOONAPP_END[1]]); setS(lu, MOONAPP_END[2]);
  var lo = c.layers.add(RF.logo); lo.name = "wordmark"; pos(lo).setValue([CX, 1024]); setS(lo, 16.7);
  say(c, "Understand every word.", {size: 108, x: CX, y: 1300, gold: "word", name: "tagline"});
  grainOn(c, 11);
  return c;
}
