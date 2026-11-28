// Builds and animates the Moonapp film on the approved design. The verse is one continuous object: it lights on the black hold, shrinks into the row,
// each word flies out of the row and back, the row grows into Together, and the camera pushes through its light into Moonapp's night.
// Every key sits on one of the user's Bezier graphs. Re-running rebuilds only this script's comps, and it refuses if they have been edited since its last run, so it can't wipe anyone's hand work.
// S02 Caption and the layers on top of MOONAPP Film (the gold transition at the cut) are the user's own. This script never touches them, and the cut stays at T6 because their transition is timed to it.
var S = "<project>";
$.evalFile(new File(S + "moonapp_lib.jsx"));
$.evalFile(new File(S + "arabic_data.jsx"));
$.evalFile(new File(S + "moonapp_anim_lib.jsx"));
$.evalFile(new File(S + "moonapp_face_data.jsx"));
$.evalFile(new File(S + "moonapp_face.jsx"));

var TAG = "moonapp anim", HANDS_OFF = "S02 Caption";
var AEP = new File(ROOT + "AE/Moonapp_Quran_Film.aep");
var STAMP = new File(S + "_anim_fingerprint.txt");
var TAP_STAMP = new File(S + "_tap_fingerprint.txt");

// ---------- the timeline, in master frames at 30 fps. Each note reads for at least 3 s before it leaves ----------
var END = 1470;
var SHRINK = 408, T1 = SHRINK, T2 = 600, T3 = 768, T4 = 932, T5 = 1108, T6 = 1276;  // the line shrinks as word 1 lifts off it, word 2..4 fly out, Together, the cut into the end
var AT_HAND = 276, PUSH = T6 - 26;  // the plate hands over to the vector verse; the camera starts its last push
var LIT = {"1:2:1": 296, "1:2:2": 322, "1:2:3": 346, "1:2:4": 368, "1:2:m": 394};  // lights at recitation pace, not on a grid: the long words take longer
var RTL = {"1:2:1": 0, "1:2:2": 1, "1:2:3": 2, "1:2:4": 3, "1:2:m": 3};  // the line moves a touch from the right, as it reads. The marker goes with its word
var WAVE = {"1:2:1": T5 + 16, "1:2:2": T5 + 30, "1:2:3": T5 + 44, "1:2:4": T5 + 56, "1:2:m": T5 + 62};  // Together: each word glows as its English arrives
var LOGO = 30, TAGLINE = 56, PEN = 90;  // the end, in frames after the cut
var EXIT_RISE = 59;  // how far the user's caption rises as it leaves. The card text leaves the same way
var DOCK_DROP = 110;  // with no blur over a cut, a word turns back this far under its slot, so its marks never land on the row's letters
var PUSH_Y = 600;  // the light the camera pushes into. The camera's move carries this spot onto the centre of the user's flood just as the flood closes

// Text comes from the client's script. Each beat's frames are set by hand so nothing sits on a grid.
var BEATS = [
  {n: 1, id: "1:2:1", T: T1, N: T2, heroS: 300, translit: "al-\u1E25amdu", meaning: "All praise", note: "praise that comes with\rlove and gratitude", root: "root \u1E25-m-d", tiles: "chip:1", tileK: 125,
    pill: 443, pillIn: [132, -8], mean: [447, 461], noteIn: [467, 484], st: [487, 494, 503], rotIn: [6, -6, 5], label: 503, marks: [[513, 531, "love and gratitude", 1, 0]], late: 0,
    breath: [[50, 88], [78, 62], [104, 90], [128, 66], [160, 86]], drift: [4, -5], push: 1.03},
  {n: 2, id: "1:2:2", T: T2, N: T3, heroS: 305, translit: "lill\u0101hi", meaning: "is for Allah", note: "li- \u201Cfor, belongs to\u201D + All\u0101h\rall that praise belongs to Him", root: "", tiles: "li+allah",
    pill: 610, mean: [613, 629], noteIn: [637, 652], st: [657, 663, 669], label: 0, marks: [[685, 701, "belongs to Him", 1, 1]], late: 1,
    breath: [[30, 90], [56, 64], [88, 88], [110, 68], [140, 86]], drift: [-3, -4], push: 1.028},
  {n: 3, id: "1:2:3", T: T3, N: T4, heroS: 325, translit: "rabbi", meaning: "Lord", note: "the One who owns,\rnurtures and sustains", root: "root r-b-b", tiles: "chip:3", tileK: 150,
    pill: 775, pillIn: [126, 6], mean: [778, 790], noteIn: [796, 811], st: [816, 826, 830], rotIn: [-5, 7, -4], label: 830, marks: [[840, 848, "owns", 0, 3], [850, 860, "nurtures", 1, 3], [862, 874, "sustains", 1, 4]], late: -1,
    breath: [[32, 86], [48, 62], [90, 92], [120, 66], [142, 84]], drift: [0, -6], push: 1.035},
  {n: 4, id: "1:2:4", T: T4, N: T5, heroS: 280, translit: "al-\u02BF\u0101lam\u012Bn", tighten: [3, 4, -130], meaning: "of all the worlds", note: "every realm of creation, each\ra sign (\u02BFal\u0101ma) of its Maker", root: "root \u02BF-l-m", tiles: "chip:4", tileK: 105,
    pill: 940, pillIn: [138, -10], mean: [945, 963], noteIn: [972, 991], st: [992, 1001, 1009], rotIn: [7, -4, 6], label: 1009, marks: [[1019, 1035, "every realm", 0, 2]], late: 0,
    breath: [[28, 88], [66, 60], [90, 90], [130, 64], [152, 86]], drift: [3, -3], push: 1.025}
];
var CITATION = "Al-F\u0101ti\u1E25ah 1:2";
var ROW = [CX, 104], TOG = [CX, 400], HERO = [CX, 424], HALO = [CX, 812];
var SEAM = 1007, PANEL_Y = (SEAM + H + 60) / 2, PANEL_OUT = PANEL_Y + 630, PANEL_LOW = PANEL_Y + 283;
var MOONAPP_X = 1868, MOONAPP_Y = SEAM - 14, MOONAPP_LOW = 1276;

var F = {}, VB = null, KEYLOG = [], TOUCHED = false;

// The tap's look is the user's own: the three shapes, and the Deep Glow, Tint and Exclusion blend on its layer in the film. This script only keys the shapes (animTap) and never touches the look.
function setup() {
  if (!(app.project.file && app.project.file.fsName == AEP.fsName)) throw new Error("open " + AEP.fsName + " first");
  if (STAMP.exists) {
    STAMP.open("r"); var was = STAMP.read().split("|"), now = fingerprint().split("|"); STAMP.close();
    if (was[0] != now[0] || (was[1] !== undefined && was[1] != now[1])) throw new Error("REFUSED, nothing changed: the animated comps have been edited since the last run, and rebuilding would wipe that work");
  }
  var i;
  app.project.save();  // so a build that stops halfway can go back to exactly this
  TOUCHED = true;
  for (i = app.project.numItems; i >= 1; i--) if (app.project.item(i) instanceof CompItem && app.project.item(i).comment == TAG && app.project.item(i).name != HANDS_OFF) app.project.item(i).remove();
  for (i = app.project.numItems; i >= 1; i--) { var it = app.project.item(i); if (it instanceof FootageItem && it.mainSource instanceof SolidSource && it.comment == TAG) it.remove(); }
  F.film = folder("00 Film"); F.scenes = folder("01 Scenes");
  var tap = byName("(at rest) S01 Tap"); if (tap) { tap.name = "S01 Tap"; tap.parentFolder = F.scenes; }
  F.tap = byName("S01 Tap");
  F.master = byName("MOONAPP Film") || byName("(at rest) MOONAPP Film 44s") || byName("MOONAPP Film 44s");
  F.master.name = "MOONAPP Film"; F.master.parentFolder = F.film;
  // The approved layouts go aside untouched, so they stay there to compare against.
  var dest = folder("99 Approved layouts (at rest)");
  var old = ["S03 Highlight", "S04 Word 1 al-hamdu", "S05 Word 2 lillahi", "S06 Word 3 rabbi", "S07 Word 4 al-alamin", "S08 Together", "S09 Home", "S10 End"];
  for (i = 0; i < old.length; i++) { var o = byName(old[i]); if (o) { o.parentFolder = dest; o.name = "(at rest) " + old[i]; } }
  F.logo = byName("text-logo.png"); F.grain = byName("grain_2048.png"); F.chain = byName("chain_band.png");
  F.evo = readEvo(byName(HANDS_OFF).layer("citation"));
  // Moonapp's rig: the supplied art with its eyes and mouth lifted off, so the rig's can move. See moonapp_face.jsx.
  var art = byName("moonapp-reading.png").parentFolder, footage = function (name) {
    var it = byName(name);
    if (it) { it.mainSource.reload(); return it; }
    it = app.project.importFile(new ImportOptions(new File(ROOT + "AE/assets/" + name)));
    it.parentFolder = art;
    return it;
  };
  F.body = footage("moonapp-body.png"); F.readingClean = footage("moonapp-reading-clean.png"); F.readingBook = footage("moonapp-reading-book.png");
}
// Every key on the chosen layers, as a count and a sum of times, then a hash of what can change without a key:
// blend modes, effects, switches, timing and the unkeyed transform values. Changes when anyone edits these by hand.
function printOf(wanted) {
  var n = 0, sum = 0, h = 7;
  function mix(s) { s = String(s); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1000000007; }
  function walk(p) {
    for (var i = 1; i <= p.numProperties; i++) {
      var q = p.property(i);
      if (q.propertyType == PropertyType.PROPERTY) { if (q.canVaryOverTime && q.numKeys > 0 && q.matchName != "ADBE Marker") { n += q.numKeys; sum += q.keyTime(1) + q.keyTime(q.numKeys); } }
      else walk(q);
    }
  }
  function look(l) {
    walk(l);
    mix(l.name); mix(l.enabled); mix(l.inPoint.toFixed(3)); mix(l.outPoint.toFixed(3));
    if (l instanceof AVLayer || l instanceof ShapeLayer || l instanceof TextLayer) mix(l.blendingMode);
    var fx = fxp(l); if (fx) for (var i = 1; i <= fx.numProperties; i++) { mix(fx.property(i).matchName); mix(fx.property(i).enabled); }
    var t = l.property("ADBE Transform Group");
    for (var j = 1; j <= t.numProperties; j++) { var q = t.property(j); if (q.numKeys == 0 && !q.expressionEnabled && q.value !== undefined) mix(q.value); }
  }
  for (var k = 1; k <= app.project.numItems; k++) {
    var it = app.project.item(k);
    if (it instanceof CompItem) for (var l = 1; l <= it.numLayers; l++) if (wanted(it, it.layer(l))) look(it.layer(l));
  }
  return n + ":" + sum.toFixed(2) + "|" + h;
}
function fingerprint() { return printOf(function (c, l) { return (c.comment == TAG || l.comment == TAG) && c.name != HANDS_OFF && l.name != HANDS_OFF; }); }
function tapPrint() { return printOf(function (c) { return c == F.tap; }); }
function comp(name, frames, dest, bg) { var c = mkComp(name, frames / FPS, dest, bg); c.comment = TAG; return c; }

// ---------- S01: the tap, on the user's own shapes. A hand edit to these keys survives a rebuild ----------
function animTap() {
  var c = F.tap, now = tapPrint(), was = "", x = 1567, y = 688, hit = 4;
  if (TAP_STAMP.exists) { TAP_STAMP.open("r"); was = TAP_STAMP.read(); TAP_STAMP.close(); }
  if (parseInt(now, 10) > 0 && now != was) { log("tap keys left as they are: they were edited by hand after this script set them"); return; }
  var dot = c.layer("tap touch"), ring = c.layer("tap ring"), rip = c.layer("tap ripple");
  var all = [opa(dot), scl(dot), pos(dot), opa(ring), scl(ring), strokeW(ring, "ring"), opa(rip), scl(rip), strokeW(rip, "ripple")];
  for (var i = 0; i < all.length; i++) clearKeys(all[i]);
  // A fingertip comes down, rolls a couple of pixels while pressed, and lifts off to one side. The ring goes at the press and the ripple follows it, late.
  new Tk().to(0, 0).to(hit, 100, "G1").to(hit + 6, 100).to(hit + 12, 0, "G5").on(opa(dot));
  new Tk().to(0, S3(128)).to(hit, S3(88), "G1").to(hit + 6, S3(88)).to(hit + 12, S3(112), "G5").on(scl(dot));
  new Tk().to(0, [x + 3, y - 3]).to(hit, [x, y], "G1").to(hit + 6, [x + 2, y + 1]).to(hit + 12, [x + 5, y - 2], "G5").on(pos(dot));
  new Tk().to(hit, 0).to(hit + 2, 100, "G1").to(hit + 10, 100).to(hit + 22, 0, "G5").on(opa(ring));
  new Tk().to(hit, S3(46)).to(hit + 10, S3(100), "G1").to(hit + 22, S3(128), "G5").on(scl(ring));
  new Tk().to(hit, 8).to(hit + 22, 2.5, "G5").on(strokeW(ring, "ring"));
  new Tk().to(hit + 3, 0).to(hit + 5, 100, "G1").to(hit + 25, 0, "G5").on(opa(rip));
  new Tk().to(hit + 3, S3(40)).to(hit + 25, S3(150), "G6").on(scl(rip));
  new Tk().to(hit + 3, 4).to(hit + 25, 1, "G5").on(strokeW(rip, "ripple"));
  TAP_STAMP.encoding = "UTF-8"; TAP_STAMP.open("w"); TAP_STAMP.write(tapPrint()); TAP_STAMP.close();
}

// ---------- shared bits ----------
function grainOn(c, keys) {
  var gr = c.layers.add(F.grain); gr.name = "grain"; gr.blendingMode = BlendingMode.OVERLAY;
  // Boils at 12 fps like real grain, instead of sitting frozen on the picture.
  fxp(gr).addProperty("ADBE Offset").property(1).expression = "var f = Math.floor(time * 12); seedRandom(f, true); [random(0, thisComp.width), random(0, thisComp.height)];";
  keys.on(opa(gr));
  return gr;
}
function verseBox() {
  var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, all = ["1:2:m", "1:2:4", "1:2:3", "1:2:2", "1:2:1"];
  for (var i = 0; i < all.length; i++) {
    var d = ARABIC.verse[all[i]];
    x0 = Math.min(x0, d.cx - d.w / 2); x1 = Math.max(x1, d.cx + d.w / 2); y0 = Math.min(y0, d.cy - d.h / 2); y1 = Math.max(y1, d.cy + d.h / 2);
  }
  return {x0: x0, x1: x1, y0: y0, y1: y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2};
}
function slot(id, s, rc) { var d = ARABIC.verse[id]; return [rc[0] + (d.cx - VB.cx) * s, rc[1] + (d.cy - VB.cy) * s]; }
function nameOf(id) { return id == "1:2:m" ? "marker" : "word " + id.split(":")[2]; }

// A hand-drawn pen stroke: uneven, slightly rising, with a flick at the end. It draws on with Trim Paths.
function penLine(c, name, x0, x1, y, wob, width, col) {
  var l = shapeL(c, name, 0, 0), g = grp(l, "pen"), n = wob.length, v = [], inT = [], outT = [], i;
  for (i = 0; i < n; i++) v.push([x0 + (x1 - x0) * i / (n - 1), y + wob[i]]);
  for (i = 0; i < n; i++) {
    var a = v[Math.max(i - 1, 0)], b = v[Math.min(i + 1, n - 1)], t = [(b[0] - a[0]) / 6, (b[1] - a[1]) / 6];
    inT.push([-t[0], -t[1]]); outT.push(t);
  }
  path(g, v, inT, outT, false);
  stroke(g, col || C.gold, width || 8);
  vecs(g).addProperty("ADBE Vector Filter - Trim").property("ADBE Vector Trim End").setValue(0);
  return l;
}
// Looked up each time: After Effects drops a held property reference as soon as a sibling is added beside it.
function trimOf(l, group) { return vecs(l.property("ADBE Root Vectors Group").property(group)).property("ADBE Vector Filter - Trim"); }
var WOBBLE = [
  [0, -2.5, 1.5, -1, 2.5, -4.5],
  [1, -1.5, 2, -2, 0.5, -5.5],
  [0, 1.5, -1.5, 1, -2, -4],
  [1, -1.5, 1, -3.5],
  [0, 1.5, -1, -4]
];
// Where a phrase sits on its line of the note, measured from the type itself.
function spanOf(c, line, phrase, x, size, tracking, font) {
  var upTo = line.substr(0, line.indexOf(phrase) + phrase.length), o = {font: font || FONT.body, size: size || 88, tracking: tracking === undefined ? -24 : tracking};
  var a = txt(c, upTo, o), ra = a.sourceRectAtTime(0, false), b = txt(c, phrase, o), rb = b.sourceRectAtTime(0, false);
  a.remove(); b.remove();
  var x1 = x + ra.left + ra.width;
  return [x1 - rb.width, x1];
}

// ---------- S03: the verse, from the black hold through Together, up to the cut ----------
function buildVerse(c) {
  var all = ["1:2:m", "1:2:4", "1:2:3", "1:2:2", "1:2:1"], V = {};
  for (var i = 0; i < all.length; i++) {
    var id = all[i], d = ARABIC.verse[id], n = nameOf(id);
    var wide = glowOf(c, id, n + " glow wide", {blur: 30, opacity: 0, stroke: d.stroke});
    var tight = glowOf(c, id, n + " glow tight", {blur: 8, opacity: 0, stroke: d.stroke});
    var plate = word(c, id, n + " plate colour", {color: C.platePaper});
    var lit = word(c, id, n + " lit", {opacity: 0});
    wide.parent = lit; tight.parent = lit; plate.parent = lit;
    pos(wide).setValue([0, 0]); pos(tight).setValue([0, 0]); pos(plate).setValue([0, 0]);
    V[id] = {wide: wide, tight: tight, plate: plate, lit: lit};
  }
  return V;
}
function animVerse(V) {
  var ids = ["1:2:1", "1:2:2", "1:2:3", "1:2:4", "1:2:m"], TS = [T1, T2, T3, T4, T5];
  for (var i = 0; i < ids.length; i++) {
    var id = ids[i], d = ARABIC.verse[id], L = V[id], o = RTL[id], m = id == "1:2:m", k = m ? 0.5 : 1, t = LIT[id], w = WAVE[id];
    var hold = slot(id, 1, [VB.cx, VB.cy]), row = slot(id, 0.66, ROW);
    var t0 = SHRINK + o, t1 = SHRINK + 30 + o, t2 = T5 - 1 + o, t3 = T5 + 26 + o; // Together is the far side of a match cut, so the row starts at speed: its first key is a frame before the cut, as the heroes' are
    var rest = m ? SHRINK + 6 : (i == 0 ? SHRINK - 1 : SHRINK), gone = i == 0 ? SHRINK : (m ? SHRINK + 24 : SHRINK + 18); // the marker lights last, so it holds a little longer. Word 1 is off on the frame its hero comes on, so the two never glow at once
    new Tk().to(t0, hold).to(t1, row, "B3").to(t2, row).to(t3, slot(id, 1.365, TOG), "B2").to(T6, slot(id, 1.38, TOG), "G5").on(pos(L.lit));
    var ks = new Tk().to(t0, S3(100)).to(t1, S3(66), "B3");
    // A slot kicks a little as its word launches out of it, and takes the hit when the word docks, so the word has somewhere to land. The Name of Allah doesn't bounce: its glow takes the hit instead.
    var kicks = !m && id != "1:2:2";
    if (kicks && i > 0) ks.to(TS[i], S3(66)).to(TS[i] + 2, S3(68.4), "G3").to(TS[i] + 10, S3(66), "G5");
    if (kicks && i < 3) ks.to(TS[i + 1] - 1, S3(66)).to(TS[i + 1] + 1, S3(71), "G3").to(TS[i + 1] + 9, S3(66), "G5");
    ks.to(t2, S3(66)).to(t3, S3(136.5), "B2").to(T6, S3(138), "G5").on(scl(L.lit));
    var thin = function () { return new Tk().to(t0, d.stroke).to(t1, 2.4, "B3").to(t2, 2.4).to(t3, 2, "B2"); };
    thin().on(strokeW(L.lit)); thin().on(strokeW(L.tight));
    new Tk().to(t0, d.stroke).to(t1, 2.4, "B3").to(t2, 2.4).to(t3, 4, "B2").on(strokeW(L.wide));

    // The plate colour is what the Blender verse ends on: it carries the first frames, until the word lights over it.
    new Tk().to(t, 100).to(t + 9, 0, "G5").on(opa(L.plate));
    L.plate.outPoint = (t + 10) / FPS;
    var lit = new Tk().to(t, 0).to(t + 8, 100, "G1"), tight = new Tk().to(t, 0).to(t + 10, 80 * k, "G1").to(rest, 80 * k), blurT = new Tk().to(SHRINK, 8).to(SHRINK + 30, 16, "G5");
    if (m) {
      lit.to(SHRINK + 8, 100).to(SHRINK + 30, 44, "G5").to(w, 44).to(w + 8, 100, "G1");
      tight.to(gone, 0, "G5").to(w, 0).to(w + 14, 41, "G5");
      blurT.to(w, 16).to(w + 14, 9, "G5");
    } else {
      var n = i + 1, on = TS[i], off = TS[i + 1];
      // Everything but the first word dims as the line shrinks. A word lights just before its copy flies out, flares as it docks, and cools to an ember.
      // The first word is one object: it hands over to its hero on the frame the line starts to shrink, and its slot only lights once the line has arrived.
      if (n == 1) { lit.to(SHRINK - 1, 100).to(SHRINK, 0, "G5").to(SHRINK + 22, 0).to(SHRINK + 30, 100, "G1"); tight.to(gone, 0, "G5").to(SHRINK + 22, 0).to(SHRINK + 32, 90, "G1"); }
      else {
        lit.to(SHRINK + 2 + o, 100).to(SHRINK + 24 + o, 44, "G5").to(on - 3, 44).to(on + 5, 100, "G1");
        tight.to(gone, 0, "G5").to(on - 1, 0).to(on + 9, 90, "G1");
      }
      if (n < 4) {
        lit.to(off + 1, 100).to(off + 12, 88, "G5").to(w, 88).to(w + 8, 100, "G1");
        tight.to(off - 1, 90).to(off + 1, 100, "G3").to(off + 16, 34, "G5").to(w, 34).to(w + 14, 82, "G5");
        blurT.to(off + 1, 16).to(off + 16, 12, "G5").to(w, 12).to(w + 14, 9, "G5");
      } else {
        tight.to(w, 90).to(w + 14, 82, "G5");
        blurT.to(w, 16).to(w + 14, 9, "G5");
      }
    }
    lit.on(opa(L.lit));
    // Before the camera goes in, the glow swells and holds: this is the first of the light, and it's what Moonapp looks up at.
    tight.to(T6 - 54, m ? 41 : 82).to(T6 - 40, m ? 60 : 100, "G5").on(opa(L.tight));
    blurT.on(blurR(L.tight));
    new Tk().to(t, 0).to(Math.min(t + 14, rest - 1), 70 * k, "G5").to(rest, 70 * k).to(gone, 0, "G5").to(w, 0).to(w + 18, 76 * k, "G6").to(T6 - 54, 76 * k).to(T6 - 40, 100 * k, "G5").on(opa(L.wide));
    new Tk().to(w, 30).to(w + 18, 34, "G6").to(T6 - 16, 34).to(T6, 70, "B1").on(blurR(L.wide));
  }
}

// ---------- the hero: a copy of the row's word that flies out to the middle and back ----------
function buildHero(c, b) {
  var st = 1.0, mk = function (name, bl, stw) { return glowOf(c, b.id, "W" + b.n + " hero glow " + name, {blur: bl, opacity: 0, stroke: stw}); };
  var he = {wide: mk("wide", 90, st + 3), body: mk("body", 34, st + 1), core: mk("core", 9, st)};
  he.word = word(c, b.id, "W" + b.n + " hero word", {stroke: st});
  he.wide.parent = he.word; he.body.parent = he.word; he.core.parent = he.word;
  pos(he.wide).setValue([0, 0]); pos(he.body).setValue([0, 0]); pos(he.core).setValue([0, 0]);
  return he;
}
function animHero(he, b, V) {
  var T = b.T, N = b.N, R = N - 18, home = slot(b.id, 0.66, ROW), dock = [home[0], home[1] + DOCK_DROP], first = b.n == 1, from, s0, st0, curve, land, go;
  if (first) { // the first word waits a moment for the line to clear it, then lifts off on the line's graph
    from = slot(b.id, 1, [VB.cx, VB.cy]); s0 = 100; st0 = ARABIC.verse[b.id].stroke; curve = "B3"; land = T + 38; go = T + 4;
  } else { from = dock; s0 = 66; st0 = 2.4; curve = "B2"; land = T + 24; go = T - 1; } // the far side of the match cut: its first key is a frame before the cut, so the first frame seen is already at speed, at about the size the last word left at

  // Two slow legs of uneven length, so the push never reads as one long glide.
  var half = land + Math.round((R - land) * 0.55);
  new Tk().to(go, from).to(land, HERO, curve, first ? 0 : 0.05).to(half, [HERO[0] + b.drift[0] * 0.6, HERO[1] + b.drift[1] * 0.6], "G5").to(R, [HERO[0] + b.drift[0], HERO[1] + b.drift[1]], "G5").to(N, dock, "B1", 0.05).on(pos(he.word));
  new Tk().to(go, S3(s0)).to(land, S3(b.heroS), curve).to(half, S3(b.heroS * (1 + (b.push - 1) * 0.6)), "G5").to(R, S3(b.heroS * b.push), "G5").to(N, S3(66), "B1").on(scl(he.word));
  new Tk().to(T, st0).to(T + (first ? 20 : 10), 1, "G5").to(N - 4, 1).to(N, 2.4, "G2").on(strokeW(he.word));

  // The glow blooms past where it will rest, then breathes at uneven intervals: it glows, it doesn't shine. The first word starts on the glow it had on the hold.
  new Tk().to(T, 0).to(T + (first ? 28 : 22), 62, "G6").to(R + 2, 62).to(N - 2, 0, "G2").on(opa(he.wide));
  new Tk().to(T, first ? 80 : 0).to(T + 10, 70, first ? "G5" : "G1").to(R + 4, 70).to(N - 1, 0, "G2").on(opa(he.core));
  var body = first ? new Tk().to(T, 70).to(T + 20, 92, "G1") : new Tk().to(T + 1, 0).to(T + 14, 92, "G1");
  for (var i = 0; i < b.breath.length; i++) body.to(T + b.breath[i][0], b.breath[i][1], "G5");
  body.to(R + 2, b.breath[b.breath.length - 1][1]).to(N - 2, 0, "G2").on(opa(he.body));
  // Off on the frame the next word comes on, so the last frame of one runs straight into the first of the other with no empty frame between them.
  span(he.wide, T, N); span(he.body, T, N); span(he.core, T, N); span(he.word, T, N);
}

// ---------- word beat text and stickers ----------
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
// A sticker hits the panel: it comes in big, presses past its size, springs back, and its shadow tightens as it lands. The next sticker's hit knocks it a touch,
// unless it's still landing itself, and after that it sways at its own pace. It leaves by falling out of the frame, with no fade.
function slap(l, f, x, k, A, from, over, next, seed) {
  var p = pos(l).value, end = f + 11, ro = new Tk().to(f, from).to(f + 5, A - (from - A) / 6, "G1");
  if (next && next + 1 > f + 5) { ro.to(next + 1, A, "G5").to(next + 3, A + (from > A ? 1.8 : -1.8), "G3").to(next + 11, A, "G5"); end = next + 11; }
  else ro.to(end, A, "G5");
  sway(ro, end, x, A, 1, seed).on(rot(l));
  new Tk().to(f, S3(k * over)).to(f + 5, S3(k * 0.95), "G1").to(f + 10, S3(k), "G5").on(scl(l));
  new Tk().to(f, 34).to(f + 6, 6, "G1").on(shadowDist(l));
  new Tk().to(f, 46).to(f + 6, 22, "G1").on(shadowSoft(l));
  new Tk().to(x, [p[0], p[1]]).to(x + 6, [p[0], p[1] + 460], "G2").on(pos(l));
  span(l, f, x + 7);
}
// The Name of Allah and li- don't bounce: they settle gently, stay upright, and stay where they are as they fade.
function settle(l, f, x, k) {
  new Tk().to(f, S3(k * 1.1)).to(f + 14, S3(k), "G1").on(scl(l));
  new Tk().to(f, 18).to(f + 12, 6, "G1").on(shadowDist(l));
  new Tk().to(f, 0).to(f + 6, 100, "G1").to(x, 100).to(x + 10, 0, "G5").on(opa(l));
  span(l, f, x + 11);
}
function buildPill(c, b, panel) {
  var t = txt(c, b.translit, {font: FONT.head, size: 72, color: C.brown, x: 0, y: 0, tracking: -10, name: "W" + b.n + " translit", tighten: b.tighten});
  var w = textWidth(t) + 104, h = 122, x = 96 + w / 2, y = SEAM + 22, l = shapeL(c, "W" + b.n + " translit sticker", x, y), g = grp(l, "pill");
  rect(g, w, h, h / 2); stroke(g, C.white, 10); fill(g, C.gold);
  softShadow(l, C.black, 50, 6, 26);
  l.moveAfter(t);
  pos(t).setValue([x, y]);
  t.parent = l;
  rot(l).setValue(-3);
  l.parent = panel;
  return {l: l, t: t};
}
function buildBeatLow(c, b, panel) {
  var lo = {pill: buildPill(c, b, panel)};
  lo.note = txt(c, b.note, {font: FONT.body, size: 88, color: C.page, x: 112, y: 1290, leading: 114, tracking: -24, name: "W" + b.n + " note"});
  lo.note.parent = panel;
  var cx = 1600, cy = 1256, pre = "W" + b.n + " ";
  lo.st = [];
  if (b.tiles == "li+allah") { // read right to left: li- first, then the Name
    lo.li = sticker(c, pre + "letters li", ARABIC.root["chip:2a"][0], 1800, cy, 100, 0);
    lo.plus = txt(c, "+", {font: FONT.head, size: 110, color: C.white, just: "C", x: 1682, y: cy + 38, tracking: 0, name: pre + "plus"});
    lo.name = sticker(c, pre + "letters allah", ARABIC.root["chip:2b"][0], 1481, cy, 116, 0);
    lo.li.parent = panel; lo.plus.parent = panel; lo.name.parent = panel;
  } else {
    var L = ARABIC.root[b.tiles], k = b.tileK / 100, gap = 56, tot = -gap, i, A = [-4, 3, -3], at;
    for (i = 0; i < L.length; i++) tot += L[i].w * k + gap;
    at = cx - tot / 2;
    for (i = 0; i < L.length; i++) {
      var lw = L[i].w * k, s = sticker(c, pre + "root letter " + (i + 1), L[i], at + lw / 2, cy, b.tileK, A[i]);
      s.parent = panel; lo.st.push(s);
      at += lw + gap;
    }
    lo.label = txt(c, b.root, {font: FONT.body, size: 60, color: C.matte, just: "C", x: cx, y: 1450, tracking: -20, name: pre + "root label"});
    lo.label.parent = panel;
  }
  // The pen goes over the phrase the voice leans on, the way you'd mark up your own mushaf notes.
  lo.marks = [];
  var lines = b.note.split("\r");
  for (var m = 0; m < b.marks.length; m++) {
    var M = b.marks[m], sp = spanOf(c, lines[M[3]], M[2], 112), yy = 1290 + 114 * M[3] + 17;
    var pen = penLine(c, pre + "pen " + (m + 1), sp[0] - 5, sp[1] + 9, yy, WOBBLE[M[4]]);
    pen.parent = panel; lo.marks.push(pen);
  }
  return lo;
}
function animBeatLow(lo, b, pillOut) {
  var N = b.N + b.late, A = -3, P = lo.pill, p;
  // Lillahi's pill settles gently, like the Name does. The others hit, each its own way.
  if (b.n == 2) {
    new Tk().to(b.pill, S3(110)).to(b.pill + 14, S3(100), "G1").to(pillOut, S3(100)).to(pillOut + 4, S3(88), "G3").on(scl(P.l));
    sway(new Tk().to(b.pill + 14, A), b.pill + 14, pillOut - 6, A, 0.5, b.n).to(pillOut, A).to(pillOut + 4, A - 9, "G3").on(rot(P.l));
    new Tk().to(b.pill, 18).to(b.pill + 12, 6, "G1").on(shadowDist(P.l));
  } else {
    new Tk().to(b.pill, S3(b.pillIn[0])).to(b.pill + 5, S3(96), "G1").to(b.pill + 10, S3(100), "G5").to(pillOut, S3(100)).to(pillOut + 4, S3(88), "G3").on(scl(P.l));
    sway(new Tk().to(b.pill, A + b.pillIn[1]).to(b.pill + 5, A - b.pillIn[1] / 5, "G1").to(b.pill + 11, A, "G5"), b.pill + 11, pillOut - 6, A, 0.5, b.n).to(pillOut, A).to(pillOut + 4, A - 9, "G3").on(rot(P.l));
    new Tk().to(b.pill, 30).to(b.pill + 6, 6, "G1").on(shadowDist(P.l));
  }
  // The word on the sticker comes up a beat after the sticker lands, on a shorter rise so it stays on the sticker.
  textEvo(F.evo, P.t, b.pill + 1, {delay: 0, up: 36});
  // The next pill hits on the frame this one's text goes, so the two never read as one word.
  new Tk().to(pillOut, 100).to(pillOut + 4, 0, "G5").on(opa(P.l));
  new Tk().to(pillOut, 100).to(pillOut + 2, 0, "G5").on(opa(P.t));
  span(P.l, b.pill, pillOut + 5); span(P.t, b.pill, pillOut + 3);

  // The note comes up word by word on the user's TextEvo, creeps a few pixels while it's read, and leaves the way their caption does: a small rise and a fade on their exit graph.
  // The card leaves bottom to top, so it doesn't go as a slab: the label starts, the note two frames later, the meaning two after that. They all finish together.
  textEvo(F.evo, lo.note, b.noteIn[0], {stagger: 15});
  p = pos(lo.note).value;
  new Tk().to(b.noteIn[0], [p[0], p[1] + 4]).to(N - 14, [p[0], p[1]], "G5").to(N, [p[0], p[1] - EXIT_RISE], "G1").on(pos(lo.note));
  new Tk().to(N - 14, 100).to(N, 0, "G1").on(opa(lo.note));
  span(lo.note, b.noteIn[0], N + 1);

  if (b.tiles == "li+allah") {
    settle(lo.li, b.st[0], N - 14, 100);
    textEvo(F.evo, lo.plus, b.st[1], {delay: 0});
    new Tk().to(N - 14, 100).to(N - 4, 0, "G5").on(opa(lo.plus));
    span(lo.plus, b.st[1], N - 3);
    settle(lo.name, b.st[2], N - 14, 116);
  } else {
    var AA = [-4, 3, -3], OVER = [1.26, 1.34, 1.42], last = lo.st.length - 1;
    // Land right to left as they read, and leave the other way round, ahead of the text and before the word whips home. The label comes up on the last hit, on a short rise: a full one would start off the bottom of the frame.
    for (var i = 0; i < lo.st.length; i++) slap(lo.st[last - i], b.st[i], N - 15 + (last - i), b.tileK, AA[last - i], b.rotIn[i], OVER[i], b.st[i + 1], i + b.n * 2);
    textEvo(F.evo, lo.label, b.label, {delay: 3, up: 36});
    p = pos(lo.label).value;
    new Tk().to(N - 16, [p[0], p[1]]).to(N, [p[0], p[1] - EXIT_RISE], "G1").on(pos(lo.label));
    new Tk().to(N - 16, 100).to(N, 0, "G1").on(opa(lo.label));
    span(lo.label, b.label, N + 1);
  }
  // The pen bears down mid-stroke, and the phrase lifts a touch as it passes under. Selector indices don't count the line break.
  var plain = b.note.replace("\r", "");
  for (var m = 0; m < lo.marks.length; m++) {
    var M = b.marks[m], pen = lo.marks[m], ph = plain.indexOf(M[2]);
    new Tk().to(M[0], 0).to(M[1], 100, "G1").on(trimOf(pen, "pen").property("ADBE Vector Trim End"));
    new Tk().to(N - 22, 0).to(N - 14, 100, "G5").on(trimOf(pen, "pen").property("ADBE Vector Trim Start")); // gone by the time the text starts to rise off it
    new Tk().to(M[0], 6).to(M[0] + Math.round((M[1] - M[0]) / 2), 9.5, "G5").to(M[1], 8, "G5").on(strokeW(pen, "pen"));
    liftPhrase(lo.note, ph, ph + M[2].length, M[0], M[1], M[1] + 26, -5);
    span(pen, M[0], N - 13);
  }
}
function animMeaning(m, b) {
  // Word by word on the user's TextEvo, bottom to top. It creeps a few pixels while it's read, and leaves the way their caption does.
  var p = pos(m).value, N = b.N;
  textEvo(F.evo, m, b.mean[0], {delay: 4});
  new Tk().to(b.mean[0], [p[0], p[1]]).to(N - 12, [p[0], p[1] - 5], "G5").to(N, [p[0], p[1] - 5 - EXIT_RISE], "G1").on(pos(m));
  new Tk().to(N - 12, 100).to(N, 0, "G1").on(opa(m));
  span(m, b.mean[0], N + 1);
}

function buildBreakdown(forest, wide) {
  var c = comp("S03 Verse Breakdown", T6 + 2, F.scenes, C.black), i;
  var bk = c.layers.addSolid(C.black, "black hold", W, H, 1, c.duration); bk.source.comment = TAG;
  var bgA = c.layers.add(forest); bgA.name = forest.name;
  var bgB = c.layers.add(wide); bgB.name = wide.name;
  // The light the camera pushes into at the end. It sits behind the verse and the English, and meets Moonapp's halo across the cut.
  var pw = shapeL(c, "push warm", CX, PUSH_Y), pwg = grp(pw, "warm"); ell(pwg, 1200); fill(pwg, hex("#6B3F0C")); blur(pw, 340);
  var pl = shapeL(c, "push light", CX, PUSH_Y), plg = grp(pl, "light"); ell(plg, 1000); fill(plg, C.glow); blur(pl, 320); pl.blendingMode = BlendingMode.ADD;

  var V = buildVerse(c), he = [], mean = [];
  for (i = 0; i < 4; i++) he.push(buildHero(c, BEATS[i]));
  for (i = 0; i < 4; i++) {
    var m = txt(c, BEATS[i].meaning, {font: FONT.head, size: 176, color: C.white, outline: C.outline, outlineW: 25, just: "C", x: CX, y: 878, tracking: -20, name: "W" + BEATS[i].n + " meaning"});
    softShadow(m, C.black, 60, 10, 40);
    mean.push(m);
  }
  var tr = txt(c, "All praise is for Allah,\rLord of all the worlds.", {font: FONT.head, size: 156, color: C.white, outline: C.outline, outlineW: 24, just: "C", x: CX, y: 810, leading: 178, tracking: -20, name: "translation"});
  softShadow(tr, C.black, 60, 10, 38);

  // Moonapp: the rig takes his reactions; a second null under it keeps a slow, uneven sway going the whole time, so he's never frozen between them. His face acts inside its own comp, on the same frames.
  var rig = c.layers.addNull(); rig.name = "MOONAPP rig"; pos(rig).setValue([MOONAPP_X, MOONAPP_Y]); rig.source.comment = TAG;
  var idle = c.layers.addNull(); idle.name = "MOONAPP idle"; pos(idle).setValue([MOONAPP_X, MOONAPP_Y]); idle.source.comment = TAG; idle.parent = rig;
  var lines = shapeL(c, "moonapp excitement lines", MOONAPP_X, MOONAPP_Y - 20), LA = [-52, -20, 20, 52];
  for (i = 0; i < LA.length; i++) {
    var rad = LA[i] * Math.PI / 180, r0 = 150, r1 = 196, g = grp(lines, "line " + (i + 1));
    path(g, [[Math.sin(rad) * r0, -Math.cos(rad) * r0], [Math.sin(rad) * r1, -Math.cos(rad) * r1]], null, null, false);
    stroke(g, C.gold, 12);
    vecs(g).addProperty("ADBE Vector Filter - Trim").property("ADBE Vector Trim End").setValue(0);
  }
  lines.parent = idle;
  var M0 = {x: 0, y: 0, X: 0, Y: 0, sx: 4, sy: 4};
  var fr = buildFace("Moonapp face S03", T6 + 2, {w: 868, h: 868, u: 4, body: F.body, bodyS: 868 / 2048 * 100, eyeL: M0, eyeR: M0, mouth: M0, gazeRest: [0, 0], line: true});
  var la = c.layers.add(fr.comp); la.name = "moonapp"; pos(la).setValue([MOONAPP_X, MOONAPP_Y]); setS(la, 44 * 866 / 868); la.parent = idle;

  var panel = shapeL(c, "panel", CX, PANEL_Y), pg = grp(panel, "panel");
  rect(pg, W + 120, H + 60 - SEAM, 0); fill(pg, C.cover);
  softShadow(panel, C.black, 60, 0, 70);
  var track = c.layers.add(F.chain); track.name = "chain track"; pos(track).setValue([CX, SEAM + 32.75]); setS(track, 50); opa(track).setValue(15); track.parent = panel;
  var lit = c.layers.add(F.chain); lit.name = "chain lit"; pos(lit).setValue([CX, SEAM + 32.75]); setS(lit, 50);
  wipe(lit, 100, 60);
  softShadow(lit, C.glow, 70, 0, 26);
  lit.parent = panel;
  var spark = shapeL(c, "chain spark", 0, SEAM + 32.75), sg = grp(spark, "spark"); ell(sg, [70, 44]); fill(sg, C.page);
  blur(spark, 30); opa(spark).setValue(0);
  spark.parent = panel;

  var lows = [];
  for (i = 0; i < 4; i++) lows.push(buildBeatLow(c, BEATS[i], panel));
  var cite = txt(c, CITATION, {font: FONT.body, size: 88, color: C.page, x: 112, y: 1477 - (PANEL_LOW - PANEL_Y), tracking: -24, name: "citation"});
  cite.parent = panel;

  // The cut happens under this: the words melt into the same gold as the flood and the far side on the last two frames, so none of them pops off.
  var over = shapeL(c, "light over the cut", CX, CY), og = grp(over, "gold"); rect(og, W, H); fill(og, hex("#FFC53D"));

  var grain = grainOn(c, new Tk().to(SHRINK - 10, 0).to(SHRINK + 30, 13, "G5"));

  // ---------- keys ----------
  animVerse(V);
  for (i = 0; i < 4; i++) {
    var b = BEATS[i];
    animHero(he[i], b, V);
    animMeaning(mean[i], b);
    animBeatLow(lows[i], b, i == 0 ? BEATS[1].pill - 2 : (i < 3 ? BEATS[i + 1].pill : T5 - 8)); // al-hamdu is wider than the gentle lillahi pill, so it goes first or its end shows past it
  }

  // The meadow rises as the line shrinks. At each cut the world pulls back on graph 1 and pushes through on graph 2, so the camera moves and not only the word. It keeps creeping in between.
  new Tk().to(SHRINK - 10, 0).to(SHRINK + 30, 100, "G5").on(opa(bgA));
  new Tk().to(T5 + 4, 0).to(T5 + 16, 100, "G5").on(opa(bgB));
  var sc = new Tk().to(SHRINK - 10, S3(100)), s = 100.4, TS = [T1, T2, T3, T4, T5];
  for (i = 0; i < TS.length; i++) {
    if (i == 0) sc.to(T1 + 14, S3(s), "G5").to(T1 + 34, S3(s + 0.8), "B2");
    else sc.to(TS[i] - 14, S3(s), "G5").to(TS[i], S3(s - 1.2), "B1").to(TS[i] + 20, S3(s + 0.8), "B2");
    s += 1.1;
  }
  sc.to(T6, S3(s + 0.4), "G5");
  sc.on(scl(bgA));
  sc.on(scl(bgB));
  // Two steps, so the light never passes through grey: the warm comes first and takes the blue out of the night, then the gold adds onto it and lands on the flood's own colour.
  // A trace of warm comes with the verse's glow, then the warm builds as the camera goes in and the gold runs on graph 1 right up to the frame the gold is flat, so its last jump is hidden.
  new Tk().to(T6 - 54, 0).to(T6 - 40, 15, "G5").to(T6 - 18, 15).to(T6 - 3, 100, "G5").on(opa(pw));
  new Tk().to(T6 - 18, 0).to(T6 - 1, 75, "B1").on(opa(pl));
  new Tk().to(T6 - 7, 0).to(T6 - 1, 100, "B1").on(opa(over));
  span(pw, T6 - 55, T6 + 1); span(pl, T6 - 19, T6 + 1); span(over, T6 - 8, T6 + 1);

  // Panel: rises just after the first word starts to fly, gets a tiny knock from the last sticker of each set and some inertia as the camera whips through each cut, lowers for Together, and drops out of the shot before the camera goes in.
  var pk = new Tk().to(SHRINK + 8, [CX, PANEL_OUT]).to(SHRINK + 36, [CX, PANEL_Y], "B3"), still = [CX, PANEL_Y];
  var jolts = [[BEATS[0].st[2], 4], [T2, 0], [T3, 0], [BEATS[2].st[2], 4], [T4, 0], [BEATS[3].st[2], 3]];
  for (i = 0; i < jolts.length; i++) {
    var jf = jolts[i][0], ja = jolts[i][1];
    if (ja) pk.to(jf + 4, still).to(jf + 6, [CX, PANEL_Y + ja], "G3").to(jf + 13, still, "G5");
    else pk.to(jf - 10, still).to(jf, [CX, PANEL_Y + 6], "B1").to(jf + 16, still, "B2");
  }
  pk.to(T5 + 2, [CX, PANEL_Y]).to(T5 + 26, [CX, PANEL_LOW], "G4").to(T6 - 32, [CX, PANEL_LOW]).to(T6 - 10, [CX, PANEL_LOW + 640], "G4").on(pos(panel));
  panel.outPoint = (T6 - 9) / FPS; track.outPoint = panel.outPoint; lit.outPoint = panel.outPoint; spark.outPoint = panel.outPoint;

  // The chain soaks up the light: a push as each word flies, then a slow creep, so the progress never sits dead.
  var cx = function (done) { return [2048 * done / 100 - CX, SEAM + 32.75 - PANEL_Y]; }, cw = fxp(lit).property("ADBE Linear Wipe");
  new Tk().to(T1 + 30, 100).to(T1 + 54, 78, "B3").to(T2 - 2, 75, "G5").to(T2 + 18, 53, "G5").to(T3 - 2, 50, "G5").to(T3 + 18, 28, "G5").to(T4 - 2, 25, "G5").to(T4 + 18, 3, "G5").to(T5 - 2, 0, "G5").on(cw.property("ADBE Linear Wipe-0001"));
  new Tk().to(T4 + 18, 60).to(T5 - 2, 0, "G5").on(cw.property("ADBE Linear Wipe-0003"));
  // A hot point rides the front of the light. At Together one last glint runs the whole chain.
  new Tk().to(T1 + 30, cx(100)).to(T1 + 54, cx(78), "B3").to(T2 - 2, cx(75), "G5").to(T2 + 18, cx(53), "G5").to(T3 - 2, cx(50), "G5").to(T3 + 18, cx(28), "G5").to(T4 - 2, cx(25), "G5").to(T4 + 18, cx(3), "G5").to(T5 + 10, cx(100), "G5").to(T5 + 36, cx(0), "G5").on(pos(spark));
  new Tk().to(T1 + 30, 0).to(T1 + 34, 70, "G1").to(T1 + 54, 70).to(T1 + 66, 0, "G5").to(T2 - 2, 0).to(T2 + 2, 70, "G1").to(T2 + 18, 70).to(T2 + 30, 0, "G5").to(T3 - 2, 0).to(T3 + 2, 70, "G1").to(T3 + 18, 70).to(T3 + 30, 0, "G5").to(T4 - 2, 0).to(T4 + 2, 70, "G1").to(T4 + 18, 70).to(T4 + 30, 0, "G5").to(T5 + 10, 0).to(T5 + 13, 70, "G1").to(T5 + 34, 70).to(T5 + 40, 0, "G5").on(opa(spark));
  // The chain takes a breath of light each time a word leaves it.
  var so = fxp(lit).property("ADBE Drop Shadow").property("ADBE Drop Shadow-0002"), su = so.maxValue > 100 ? 2.55 : 1, breath = new Tk().to(T1 + 30, 70 * su), left = [T2, T3, T4];
  for (i = 0; i < left.length; i++) breath.to(left[i] - 2, 70 * su).to(left[i] + 3, 100 * su, "G3").to(left[i] + 30, 70 * su, "G5");
  breath.on(so);

  // Moonapp pops up as the panel lands, ahead of the first English word. After that everything he does has a cause: he bows a little as the Name settles, hops off the sticker that hits beside him,
  // and leans toward the note while the pen goes down. Each hop anticipates, comes down accelerating and rebounds once. Uniform scale only: he keeps his proportions.
  var X = MOONAPP_X, Y = MOONAPP_Y, POP = SHRINK + 28, NAME = BEATS[1].st[2], ST3 = BEATS[2].st[0], ST4 = BEATS[3].st[0], PEN4 = BEATS[3].marks[0][1], SEEN = MOONAPP_LOW - 28;
  var lp = new Tk(), ls = new Tk(), hop = function (f, y, h, y2) {
    y2 = y2 === undefined ? y : y2; // he can land somewhere else: at Together he comes up higher, so the open mouth clears the panel
    lp.to(f, [X, y]).to(f + 3, [X, y + 6], "G5").to(f + 7, [X, y2 - h], "G1").to(f + 11, [X, y2 + 6], "G2").to(f + 15, [X, y2 - 3], "G1").to(f + 20, [X, y2], "G5");
    ls.to(f, S3(100)).to(f + 3, S3(97), "G5").to(f + 7, S3(103.5), "G1").to(f + 11, S3(97.5), "G2").to(f + 15, S3(101), "G1").to(f + 20, S3(100), "G5");
  };
  lp.to(POP, [X, 1300]).to(POP + 7, [X, Y - 20], "G3").to(POP + 14, [X, Y + 5], "G5").to(POP + 20, [X, Y], "G5")
    .to(NAME + 1, [X, Y]).to(NAME + 9, [X, Y + 9], "G5").to(NAME + 21, [X, Y], "G5");
  hop(ST3 + 1, Y, 24);
  // Word 4 gets two hops, the second one smaller.
  lp.to(ST4 + 1, [X, Y]).to(ST4 + 4, [X, Y + 6], "G5").to(ST4 + 8, [X, Y - 28], "G1").to(ST4 + 12, [X, Y + 6], "G2").to(ST4 + 16, [X, Y - 12], "G1").to(ST4 + 20, [X, Y + 4], "G2").to(ST4 + 23, [X, Y - 2], "G1").to(ST4 + 28, [X, Y], "G5");
  ls.to(ST4 + 1, S3(100)).to(ST4 + 4, S3(97), "G5").to(ST4 + 8, S3(103.5), "G1").to(ST4 + 12, S3(97.5), "G2").to(ST4 + 16, S3(102), "G1").to(ST4 + 20, S3(98.5), "G2").to(ST4 + 23, S3(100.6), "G1").to(ST4 + 28, S3(100), "G5");
  lp.to(PEN4 + 2, [X, Y]).to(PEN4 + 12, [X, Y + 5], "G5").to(PEN4 + 26, [X, Y], "G5")
    .to(T5 + 3, [X, Y]).to(T5 + 26, [X, MOONAPP_LOW], "G4");
  // His big reaction waits for the sentence to finish, so it doesn't steal the read. Until then it's only his eyes.
  hop(T5 + 68, MOONAPP_LOW, 40, SEEN);
  // He rises a touch before he ducks, so the duck has a reason.
  lp.to(T6 - 41, [X, SEEN]).to(T6 - 38, [X, SEEN - 14], "G1").to(T6 - 27, [X, SEEN + 452], "G5").on(pos(rig));
  ls.on(scl(rig));
  new Tk().to(POP, -8).to(POP + 7, 3, "G3").to(POP + 15, -1, "G5").to(POP + 22, 0, "G5")
    .to(BEATS[0].marks[0][0], 0).to(BEATS[0].marks[0][0] + 14, -2.6, "G5").to(BEATS[0].marks[0][0] + 36, -2.2, "G5").to(BEATS[0].marks[0][0] + 48, 0, "G5")
    .to(NAME + 1, 0).to(NAME + 9, -2.5, "G5").to(NAME + 27, 0, "G5")
    .to(NAME + 36, 0).to(NAME + 50, 1.8, "G5").to(NAME + 68, 0, "G5")
    .to(ST3 + 1, 0).to(ST3 + 8, -3.5, "G1").to(ST3 + 16, 1, "G5").to(ST3 + 21, 0, "G5")
    .to(BEATS[2].marks[0][0] + 4, 0).to(BEATS[2].marks[0][0] + 18, -2.2, "G5").to(BEATS[2].marks[0][0] + 40, -1.6, "G5").to(BEATS[2].marks[0][0] + 54, 0, "G5")
    .to(ST4 + 1, 0).to(ST4 + 8, 4, "G1").to(ST4 + 16, -2.5, "G5").to(ST4 + 23, 1.5, "G5").to(ST4 + 29, 0, "G5")
    .to(PEN4 + 2, 0).to(PEN4 + 16, -2, "G5").to(PEN4 + 38, 0, "G5")
    .to(T5 + 68, 0).to(T5 + 75, 5, "G1").to(T5 + 83, -2, "G5").to(T5 + 89, 0, "G5")
    .to(T5 + 110, 0).to(T5 + 122, -1.6, "G5").on(rot(rig));
  // The sway never lands on the same beat twice, it's big enough to see through a phone, and he goes still while his eyes are closed for the Name.
  var ip = pos(idle).value, swayR = [[456, 0], [530, -2], [590, 1.8], [668, 0], [712, 0], [776, 2.2], [858, -1.6], [920, 2], [1002, -2.2], [1066, 1.6], [1138, -2], [1202, 1.4], [1236, 0]];
  var swayY = [[456, 0], [524, -7], [596, 1.5], [668, -1], [712, -1], [782, -8], [848, 2], [928, -6], [992, 1], [1066, -8], [1136, 1.5], [1200, -6], [1236, 0]];
  var swayS = [[456, 100], [540, 101], [610, 99.6], [668, 100.8], [712, 100.8], [770, 99.7], [835, 101], [900, 99.8], [970, 100.9], [1035, 99.6], [1100, 100.8], [1165, 100], [1236, 100]];
  var ir = new Tk(), iy = new Tk(), is = new Tk();
  for (i = 0; i < swayR.length; i++) ir.to(swayR[i][0], swayR[i][1], "G5");
  for (i = 0; i < swayY.length; i++) iy.to(swayY[i][0], [ip[0], ip[1] + swayY[i][1]], "G5");
  for (i = 0; i < swayS.length; i++) is.to(swayS[i][0], S3(swayS[i][1]), "G5");
  ir.on(rot(idle)); iy.on(pos(idle)); is.on(scl(idle));
  actMoonapp(fr, POP);
  la.inPoint = POP / FPS; la.outPoint = (T6 - 26) / FPS; rig.outPoint = (T6 - 26) / FPS; idle.outPoint = rig.outPoint;
  // The lines don't draw together: the inner two go first and the last one is late. They go the same way, soon after, so they're a burst and not a fixture.
  var order = [3, 0, 2, 7];
  for (i = 0; i < LA.length; i++) {
    new Tk().to(T5 + 74 + order[i], 0).to(T5 + 81 + order[i], 100, "G1").on(trimOf(lines, "line " + (i + 1)).property("ADBE Vector Trim End"));
    new Tk().to(T5 + 104 + order[i], 0).to(T5 + 111 + order[i], 100, "G5").on(trimOf(lines, "line " + (i + 1)).property("ADBE Vector Trim Start"));
  }
  lines.inPoint = (T5 + 73) / FPS; lines.outPoint = (T5 + 119) / FPS;

  // Together: the English comes up word by word on the user's TextEvo, as each Arabic word takes its glow. Five frames a word keeps "is", "Lord" and "of" on their Arabic words' beats. This is the line the voice says: word by word.
  textEvo(F.evo, tr, WAVE["1:2:1"] - 1, {delay: 5});
  // Nearer the camera than the verse, so it leaves a little faster as the camera goes in.
  var tp = pos(tr).value;
  new Tk().to(WAVE["1:2:1"] - 1, [tp[0], tp[1] + 5]).to(T6 - 14, [tp[0], tp[1]], "G5").to(T6, [tp[0], tp[1] + 90], "B1").on(pos(tr));
  new Tk().to(T6 - 8, 100).to(T6 - 2, 0, "G5").on(opa(tr)); // it leaves into the light, once it's been read, instead of vanishing on the flat gold
  span(tr, WAVE["1:2:1"] - 1, T6 + 1);
  textEvo(F.evo, cite, T5 + 52, {delay: 4});
  span(cite, T5 + 52, T6 - 9);

  bgB.inPoint = (T5 + 3) / FPS; bgA.inPoint = (SHRINK - 11) / FPS;
  return c;
}

// ---------- Moonapp's acting, in film frames. He's watching the same film we are: the eyes get there first, the head follows, and a big look usually carries a blink ----------
// Gaze and head are offsets from the art in its own units (x left is toward the words, y up is toward the row). The eyes can travel about 10 across and 8 up and down before the lid clips them.
function actMoonapp(R, POP) {
  var A = BEATS[0], B = BEATS[1], D = BEATS[2], E = BEATS[3], NAME = B.st[2], ST3 = D.st[0], ST4 = E.st[0];
  actGaze(R, [
    [POP - 3, -7, -6],                                                            // he comes up already looking at the word
    [A.noteIn[0] - 3, -10, 3.5], [A.noteIn[0] + 8, -8, 4], [A.noteIn[1] - 1, -6, 4],   // down to the note, and reads across it
    [A.st[0] + 1, -3, 6.5], [A.st[1] + 1, -5, 6.5], [A.st[2] + 1, -7.5, 6.5],     // each sticker catches his eye as it hits
    [A.marks[0][0] - 3, -11, 3.5], [A.marks[0][0], -6.5, 3.5, 18, "G5"],          // follows the pen along "love and gratitude"
    [A.marks[0][1] + 5, 0, 0, 4],                                                 // and looks straight out at us
    [A.N - 14, -5, -8, 4],                                                        // the word goes home, and he watches it go

    [B.T + 3, -6, -7, 4],
    [B.noteIn[0] - 3, -9, 3], [B.noteIn[0] + 9, -7, 4.5], [B.noteIn[1] - 1, -5, 3.5],
    [B.st[0] + 1, -3.5, 6.5], [NAME - 4, -6.5, 5.5, 4],                           // watches the Name arrive, and closes his eyes as it settles
    [NAME + 10, -8, 3.5],                                                         // (behind the lids) so he opens them on the end of the pen, and stays with the note: no look at us on this card
    [B.N - 23, -4, -7, 3],                                                        // he looks up early this time, and waits for the word

    [D.T + 3, -8, -5, 4],
    [D.noteIn[0] + 6, -10.5, 4], [D.noteIn[0] + 12, -8.5, 3.5], [D.noteIn[1], -6.5, 4.5],
    [ST3 + 2, -2, 7], [D.st[1] + 1, -4.5, 6, 2], [D.st[2] + 1, -7, 7, 2],
    [D.marks[0][0] - 2, -11, 3, 2], [D.marks[0][0], -9, 3, 8, "G5"],              // owns
    [D.marks[1][0] - 1, -11, 5.5, 2], [D.marks[1][0] + 1, -8.5, 5.5, 9, "G5"],    // nurtures, a line down
    [D.marks[2][0], -7.5, 5.5, 12, "G5"],                                         // sustains
    [D.marks[2][1] + 6, 0, 0, 4],
    [D.N - 14, -6, 8, 4], [D.N - 4, -6, -8, 3],                                   // the letters fall away and his eyes drop with them, then snap up as the word goes

    [E.T + 3, -6.5, -6, 4],
    [E.mean[1] - 2, -9.5, -3], [E.mean[1] + 9, 7.5, -4, 4],                       // "all the worlds": he looks far off one way, then the other
    [E.noteIn[1] - 9, -9, 4, 4], [E.noteIn[1] - 1, -6, 4],
    [ST4 + 1, -4, 6], [E.st[1] + 1, -6, 7], [E.st[2] + 1, -8.5, 6],
    [E.marks[0][0] - 3, -11, 3.5], [E.marks[0][0], -8, 3.5, 16, "G5"],
    [E.marks[0][1] + 4, -9, -4.5, 4], [E.N - 14, -5.5, -7.5, 4],                  // from the pen up to the word itself, not to us

    [T5 + 2, -3, -8, 4],                                                          // Together: he reads the row with us, right to left, as each word takes its glow
    [WAVE["1:2:2"] - 1, -5, -8], [WAVE["1:2:3"] - 1, -7.5, -7.5], [WAVE["1:2:4"] - 1, -9.5, -7], [WAVE["1:2:m"] - 1, -11, -6.5],
    [T5 + 92, 0, 0, 4],                                                           // then back to us, once he's done his hop
    [T6 - 56, -3, -8, 4], [T6 - 42, 0, -8.5]                                      // and up, as the light starts
  ]);
  actHead(R, [
    [POP - 3, -3, -1.5], [A.noteIn[0] - 1, -4, 0.5], [A.marks[0][1] + 7, 0, 0, 12], [A.N - 12, -2, -2],
    [B.T + 5, -3, -1.5, 12], [B.noteIn[0] - 1, -4, 0.5], [NAME + 1, -2, 1.5], [B.N - 24, -2, -2],
    [D.T + 5, -3, -1.5, 12], [D.noteIn[0] + 8, -4, 0.5], [D.marks[2][1] + 8, 0, 0, 12], [D.N - 12, -2, 1],
    [E.T + 5, -3, -1.5, 12], [E.mean[1], -4, -1, 8], [E.mean[1] + 11, 4, -2, 9], [E.noteIn[1] - 8, -4, 0.5, 9], [E.marks[0][1] + 6, -2, -1.5, 12], [E.N - 12, -2, -2],
    [T5 + 4, -3, -2, 12], [WAVE["1:2:3"] + 1, -4, -2, 14], [T5 + 94, 0, 0, 12], [T6 - 54, -2, -2], [T6 - 41, 0, -3, 6]
  ]);
  actEyes(R, POP - 4, [
    ["wide", POP - 3, 110, 1], ["open", POP + 20, 6], ["blink", A.noteIn[0] - 4],
    ["blink", A.st[2] + 1],
    ["happy", A.marks[0][1] + 6, 6], ["blink", A.marks[0][1] + 18], ["open", A.N - 22, 5], ["blink", A.N - 2],    // he blinks at this cut, a beat late at the next, and not at the last two
    ["shut", NAME + 3, NAME + 32], ["slow", B.N - 32], ["blink", B.N + 6],                                        // eyes closed for the Name of Allah
    ["wide", D.mean[0] + 4, 108, 4], ["open", D.mean[0] + 26, 8],                                                 // Lord: he's struck by it
    ["happy", ST3 + 1, 2], ["wide", ST3 + 4, 110, 3], ["open", ST3 + 14, 5], ["blink", ST3 + 20],                 // flinches at the sticker, then the hop
    ["happy", D.marks[2][1] + 8, 6], ["blink", D.marks[2][1] + 20], ["open", D.N - 16, 5],
    ["blink", E.mean[1] + 6], ["blink", E.mean[1] + 20],                                                          // the big looks each way
    ["wide", ST4 + 4, 108, 3], ["happy", ST4 + 16, 4], ["open", ST4 + 30, 5],
    ["blink", E.marks[0][1] + 3], ["happy", E.marks[0][1] + 12, 6], ["open", E.N - 20, 5],
    ["wide", T5 + 6, 106, 5], ["open", T5 + 24, 5], ["blink", T5 + 46], ["wide", T5 + 71, 110, 3], ["open", T5 + 82, 5],
    ["happy", T5 + 96, 6], ["blink", T5 + 106], ["open", T6 - 54, 5], ["wide", T6 - 42, 112, 3]
  ]);
  actMouth(R, POP - 4, false, [
    ["line", A.marks[0][0] + 2, 1.18, 1.3, 12], ["open", A.marks[0][1] + 6, 58, 60], ["close", A.N - 14], ["line", A.N - 10, 1, 1, 8],   // the smile warms at "love and gratitude", and opens a little when the pen is done
    ["line", NAME + 4, 1.12, 1.18, 10], ["line", B.N - 12, 1, 1, 8],
    ["open", D.mean[0] + 6, 46, 52], ["close", D.mean[0] + 26],                                                   // a small "oh"
    ["open", ST3 + 5, 100, 100], ["close", ST3 + 18],
    ["line", D.marks[2][1] + 8, 1.18, 1.3, 8], ["line", D.N - 10, 1, 1, 8],
    ["line", E.mean[1] - 4, 0.7, 0.35, 8], ["line", E.mean[1] + 11, 1, 1, 6],                                     // the mouth goes flat while he's looking around
    ["open", ST4 + 5, 100, 100], ["close", ST4 + 32],
    ["line", E.marks[0][1] + 8, 1.18, 1.3, 8], ["line", E.N - 10, 1, 1, 8],
    ["open", T5 + 72, 100, 100], ["size", T6 - 41, 58, 66, 3, "G3"]                                               // the app's open smile, from his hop until the light surprises him
  ]);
}
// On the end card he reads the tagline as it rises, mouthing it, and looks up at us before he goes back to his book. The last second is the supplied pose, exactly.
var BOOK = [-1.409, 12.899];  // where the supplied reading pose has its pupils, from the art's rest position
function actEnd(R) {
  var D = END - T6, hop = PEN + 8;
  actGaze(R, [
    [0, BOOK[0], BOOK[1]],
    [LOGO + 12, 0, -7, 4],                                                // up, as the wordmark lands above him
    [TAGLINE + 2, -7, 12, 4], [TAGLINE + 14, BOOK[0], BOOK[1]], [TAGLINE + 24, 5, 12],   // follows the tagline, word by word
    [PEN, 7, 12], [PEN + 3, 9.5, 12, 10, "G5"],                           // and the pen under "word"
    [PEN + 26, 0, 0, 4],                                                  // then looks up at us
    [D - 26, BOOK[0], BOOK[1], 5]                                         // and back to his book
  ]);
  actHead(R, [[0, 0, 0], [LOGO + 13, 0, -1.5, 8], [TAGLINE + 3, -1.5, 0.5, 9], [TAGLINE + 24, 1.5, 0.5], [PEN + 27, 0, 0], [D - 26, 0, 0, 2]]);
  actEyes(R, 0, [
    ["wake", 12], ["blink", 36], ["wide", LOGO + 13, 106, 3], ["open", LOGO + 22, 4], ["blink", TAGLINE],   // his eyes are shut against the light at the cut, and open as it gathers
    ["wide", hop + 2, 108, 3], ["open", hop + 12, 4], ["blink", PEN + 24], ["happy", PEN + 32, 6], ["slow", 148], ["open", D - 34, 5], ["blink", D - 28]
  ]);
  // One beat per word of "Understand every word", and the hop opens it wide.
  actMouth(R, 0, true, [
    ["size", TAGLINE + 4, 95, 72, 3], ["size", TAGLINE + 7, 100, 100, 4, "G1"], ["size", TAGLINE + 12, 96, 76, 3], ["size", TAGLINE + 15, 100, 100, 4, "G1"],
    ["size", TAGLINE + 20, 95, 72, 3], ["size", TAGLINE + 23, 100, 100, 4, "G1"], ["size", TAGLINE + 27, 97, 82, 3], ["size", TAGLINE + 30, 100, 100, 4, "G1"],
    ["size", hop + 2, 106, 112, 3, "G3"], ["size", hop + 12, 100, 100, 7], ["size", PEN + 32, 104, 106, 6], ["size", D - 34, 100, 100, 6]
  ]);
}

// ---------- S10: the camera lands in Moonapp's night, and the light that filled the frame at the cut gathers around him ----------
// The hills come up at their own speeds, nearest last. Keys are swapped only while they are still the ones this script last wrote, so a hand edit survives a rebuild.
function keyFrames(p) { var s = []; for (var i = 1; i <= p.numKeys; i++) s.push(Math.round(p.keyTime(i) * FPS)); return s.join(","); }
function rekey(p, was, tk) {
  var now = keyFrames(p), mine = [], i;
  for (i = 0; i < tk.k.length; i++) mine.push(tk.k[i][0]);
  if (now == mine.join(",")) {
    for (i = 0; i < tk.k.length; i++) {
      var a = p.keyValue(i + 1), b = tk.k[i][1];
      if (!(b instanceof Array)) { a = [a]; b = [b]; }
      for (var d = 0; d < b.length; d++) if (Math.abs(a[d] - b[d]) > 0.01) { log("left hand-edited keys on " + p.propertyGroup(p.propertyDepth).name + " > " + p.name); return; }
    }
    return;
  }
  if (now != "" && now != was) { log("left hand-edited keys on " + p.propertyGroup(p.propertyDepth).name + " > " + p.name); return; }
  clearKeys(p);
  tk.on(p);
}
function nightLife(night) {
  // They wait under the flood and only start as it opens, so there's still a world landing when it shows: rise, frame it ends on, the frame the previous build ended on.
  var D = {"hills far": [34, 40, 30], "hills mid": [76, 44, 34], "pines": [120, 48, 38], "hill front": [190, 54, 44]};
  for (var k in D) rekey(pos(night.layer(k)), "0," + D[k][2], new Tk().to(10, [0, D[k][0]]).to(D[k][1], [0, 0], "B2"));
  var st = night.layer("stars").property("ADBE Root Vectors Group").property("sparkles");
  var fo = vecs(st).property("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Opacity");
  rekey(fo, "0,23,41,70,88,120", new Tk().to(0, 90).to(23, 58, "G5").to(41, 92, "G5").to(70, 64, "G5").to(88, 90, "G5").to(120, 70, "G5").to(152, 88, "G5").to(END - T6, 66, "G5"));
}
function sceneEnd(night) {
  var D = END - T6, c = comp("S10 End", D, F.scenes, C.skyTop), LX = HALO[0], LY = HALO[1];
  var b = c.layers.add(night); b.name = night.name;
  anc(b).setValue(HALO); pos(b).setValue(HALO);
  // Mirrored past its edges, so the world can start smaller than the frame and rush in. It covers only the first few frames, under the light.
  var tile = fxp(b).addProperty("ADBE Tile");
  tile.property("ADBE Tile-0004").setValue(220); tile.property("ADBE Tile-0005").setValue(220); tile.property("ADBE Tile-0006").setValue(1);
  var warm = shapeL(c, "halo warm", LX, LY), wg = grp(warm, "warm"); ell(wg, 760); fill(wg, hex("#6B3F0C")); blur(warm, 130);
  var burst = shapeL(c, "sunburst", LX, LY), n = 16;
  for (var i = 0; i < n; i++) {
    var a0 = (i + .28) * 2 * Math.PI / n, a1 = (i + .72) * 2 * Math.PI / n, R = 1000, g = grp(burst, "ray " + (i + 1));
    path(g, [[0, 0], [Math.cos(a0) * R, Math.sin(a0) * R], [Math.cos(a1) * R, Math.sin(a1) * R]], null, null, true);
    fill(g, C.glow);
  }
  blur(burst, 14);
  var mk = burst.property("ADBE Mask Parade").addProperty("ADBE Mask Atom"), sh = new Shape(), r = 470, q = r * 0.5523;
  sh.vertices = [[0, -r], [r, 0], [0, r], [-r, 0]]; sh.inTangents = [[-q, 0], [0, -q], [q, 0], [0, q]]; sh.outTangents = [[q, 0], [0, q], [-q, 0], [0, -q]]; sh.closed = true;
  mk.property("ADBE Mask Shape").setValue(sh); mk.property("ADBE Mask Feather").setValue([360, 360]);
  burst.blendingMode = BlendingMode.ADD;
  var hal = shapeL(c, "halo gold", LX, LY), hg = grp(hal, "gold"); ell(hg, 560); fill(hg, C.glow); blur(hal, 80); hal.blendingMode = BlendingMode.ADD;
  // The same gold as the flood the user laid over the cut, so the frame is one light: no disc or dark band shows through their soft hole. It closes in behind their ring.
  var cut = shapeL(c, "light at the cut", LX, LY), cg = grp(cut, "gold"); ell(cg, 2200); fill(cg, hex("#FFC53D")); blur(cut, 60);
  var sd = shapeL(c, "ground shadow", LX, 1078), dg = grp(sd, "shadow"); ell(dg, [520, 40]); fill(dg, hex("#020A18")); blur(sd, 16);
  // The supplied pose with its face lifted off and the same face back on top, placed from the art's own measurements. The book stays in front of the eyes.
  var rf = buildFace("Moonapp face S10", D, {w: 1488, h: 1590, u: 9.156, body: F.readingClean, bodyS: 100, gazeRest: BOOK, book: F.readingBook,
    eyeL: {x: 77.73, y: 59.22, X: 471.25, Y: 425, sx: 9.156, sy: 9.156}, eyeR: {x: 138.54, y: 59.22, X: 1029.25, Y: 425, sx: 9.156, sy: 9.156},
    mouth: {x: 108.2, y: 104.72, X: 744, Y: 811, sx: 9.37, sy: 9.337}});
  var lu = c.layers.add(rf.comp); lu.name = "moonapp reading"; pos(lu).setValue([LX, LY]); setS(lu, 37);
  actEnd(rf);
  var lg = c.layers.add(F.logo); lg.name = "wordmark light"; pos(lg).setValue([CX, 270]); setS(lg, 21); blur(lg, 38); lg.blendingMode = BlendingMode.ADD;
  var lo = c.layers.add(F.logo); lo.name = "wordmark"; pos(lo).setValue([CX, 270]); setS(lo, 21);
  lg.parent = lo;
  var t = txt(c, "Understand every word.", {font: FONT.head, size: 150, color: C.white, outline: C.outline, outlineW: 24, just: "C", x: CX, y: 1370, tracking: -20, name: "tagline"});
  softShadow(t, C.black, 60, 10, 40);
  var rt = t.sourceRectAtTime(0, false), left = CX - rt.width / 2;
  var sw = spanOf(c, "Understand every word.", "word.", 0, 150, -20, FONT.head);
  var pen = penLine(c, "tagline pen", left + sw[0] - 2, left + sw[1] + 8, 1405, WOBBLE[1], 11);
  var gr = grainOn(c, new Tk().to(0, 13).to(30, 16, "G5"));

  // The camera keeps going across the cut: the world starts small and at speed on graph 2, then never quite stops creeping in. It has filled the frame by the time the flood opens at the edges, so the mirrored tiles are never seen; the hills are what's still landing (nightLife).
  new Tk().to(0, S3(66)).to(38, S3(100), "B2").to(D, S3(101.6), "G5").on(scl(b));
  // Moonapp is nearest, so he comes furthest. He arrives inside the light with the world, turning a little, and settles.
  var hop = PEN + 8;
  new Tk().to(0, S3(13)).to(30, S3(37.7), "B2").to(52, S3(37), "G5").to(hop, S3(37.5), "G5").to(hop + 5, S3(37.9), "G1").to(hop + 18, S3(37.2), "G5").to(hop + 60, S3(37.6), "G5").to(D, S3(37.2), "G5").on(scl(lu));
  new Tk().to(0, -9).to(30, 1.4, "B2").to(52, 0, "G5").to(76, -0.8, "G5").to(hop, -0.4, "G5").to(hop + 5, -3, "G1").to(hop + 13, 1.2, "G5").to(hop + 22, 0, "G5").to(hop + 56, -0.8, "G5").to(D, 0.5, "G5").on(rot(lu));
  // He dips as the wordmark lands, and gives a small hop when the pen flicks under "word".
  new Tk().to(0, [LX, LY + 70]).to(30, [LX, LY], "B2").to(LOGO + 15, [LX, LY]).to(LOGO + 21, [LX, LY + 7], "G1").to(LOGO + 34, [LX, LY], "G5").to(hop, [LX, LY]).to(hop + 5, [LX, LY - 17], "G1").to(hop + 12, [LX, LY + 4], "G5").to(hop + 19, [LX, LY], "G5").on(pos(lu));
  // His shadow knows about it.
  new Tk().to(0, [LX, 990]).to(38, [LX, 1078], "B2").on(pos(sd));
  new Tk().to(0, [34, 34, 100]).to(30, [100, 100, 100], "B2").to(hop, [100, 100, 100]).to(hop + 5, [88, 100, 100], "G1").to(hop + 12, [102, 100, 100], "G5").to(hop + 19, [100, 100, 100], "G5").on(scl(sd));
  new Tk().to(0, 0).to(14, 40, "G1").to(hop, 40).to(hop + 5, 30, "G1").to(hop + 19, 40, "G5").on(opa(sd));

  // The light: it fills the frame at the cut and gathers around him once the world has landed, then breathes at uneven intervals. It glows, it doesn't shine.
  // A shape layer's blur doesn't scale with the layer, so it's keyed along with the scale, or the light turns into a hard disc.
  new Tk().to(0, S3(100)).to(36, S3(33), "G5").on(scl(cut));
  // It softens as it gathers, or it reads as a flat coin. The warm goes in with it, just outside it, so its soft edge falls through amber and brown into the night, never through grey.
  new Tk().to(6, 70).to(30, 250, "G5").on(blurR(cut));
  new Tk().to(16, 100).to(38, 0, "G5").on(opa(cut));
  cut.outPoint = 39 / FPS;
  new Tk().to(0, 100).to(36, 58, "G5").on(opa(warm));
  new Tk().to(0, S3(330)).to(36, S3(100), "G5").on(scl(warm));
  new Tk().to(0, 560).to(36, 130, "G5").on(blurR(warm));
  new Tk().to(0, 70).to(36, 46, "G1").to(78, 40, "G5").to(112, 47, "G5").to(150, 41, "G5").to(D, 46, "G5").on(opa(hal));
  new Tk().to(0, S3(300)).to(36, S3(100), "G1").on(scl(hal));
  new Tk().to(0, 480).to(36, 80, "G1").on(blurR(hal));
  new Tk().to(18, 0).to(54, 7, "G5").on(opa(burst));
  new Tk().to(18, S3(88)).to(60, S3(100), "G6").on(scl(burst));
  new Tk().to(0, -6).to(D, 5, "G5").on(rot(burst));

  // The wordmark lights the way the verse did: the glow comes first, and the letters rise out of it as the world finishes landing.
  new Tk().to(LOGO, [CX, 316]).to(LOGO + 20, [CX, 270], "G6").on(pos(lo));
  new Tk().to(LOGO, S3(18.8)).to(LOGO + 22, S3(21), "G6").to(D, S3(21.3), "G5").on(scl(lo));
  new Tk().to(LOGO + 3, 0).to(LOGO + 8, 100, "G1").on(opa(lo));
  new Tk().to(LOGO, 0).to(LOGO + 6, 70, "G1").to(LOGO + 40, 24, "G5").to(LOGO + 84, 32, "G5").to(LOGO + 124, 22, "G5").to(D, 30, "G5").on(opa(lg));
  textEvo(F.evo, t, TAGLINE, {delay: 5});
  new Tk().to(PEN, 0).to(PEN + 14, 100, "G1").on(trimOf(pen, "pen").property("ADBE Vector Trim End"));
  new Tk().to(PEN, 7).to(PEN + 7, 12.5, "G5").to(PEN + 14, 11, "G5").on(strokeW(pen, "pen"));
  var wi = "Understand every word.".indexOf("word.");
  liftPhrase(t, wi, wi + 5, PEN, PEN + 14, PEN + 40, -6);
  lo.inPoint = LOGO / FPS; lg.inPoint = LOGO / FPS; t.inPoint = TAGLINE / FPS; pen.inPoint = PEN / FPS; burst.inPoint = 18 / FPS;
  return c;
}

// ---------- the glowing dots, drifted one by one ----------
var DOTS = [[172, 430], [150, 800], [1840, 560], [1866, 214], [108, 150]];
var DOTS_WIDE = [[96, 150], [1952, 190], [84, 720], [1966, 860], [120, 1140]];
var DOTS_NIGHT = [[172, 430], [500, 900], [1776, 470], [1866, 214], [108, 150], [1560, 960]];
var DRIFT = [[14, -18], [-11, -9], [9, 16], [-16, 7], [12, 11], [-8, -13]];
var TWINKLE = [[0, 100], [83, 74], [147, 97], [290, 66], [388, 100], [531, 80], [640, 100], [802, 70], [941, 94], [1100, 78], [1260, 96], [1460, 72]];
function driftDots(c, list) {
  for (var i = 0; i < list.length; i++) {
    var l = c.layer("glow dot " + (i + 1)), p = list[i], d = DRIFT[i], tw = new Tk(), was = [];
    rekey(pos(l), "0,390,760,1100", new Tk().to(0, p).to(390, [p[0] + d[0], p[1] + d[1]], "G5").to(760, [p[0] + d[0] * 0.6, p[1] + d[1] * 1.7], "G5").to(1100, [p[0] + d[0] * 1.4, p[1] + d[1] * 1.2], "G5").to(1500, [p[0] + d[0] * 0.8, p[1] + d[1] * 1.9], "G5"));
    for (var j = 0; j < TWINKLE.length; j++) { var f = TWINKLE[j][0] + (j ? i * 23 : 0); tw.to(f, TWINKLE[j][1], "G5"); if (j < 10) was.push(f); }
    rekey(opa(l), was.join(","), tw);
  }
}

// ---------- the film ----------
function place(master, c, at, frames) {
  var l = master.layers.add(c);
  l.name = c.name; l.comment = TAG; l.startTime = at / FPS; l.outPoint = (at + frames) / FPS;
  return l;
}
// The film comp itself stays, with the plate and the user's tap layer exactly as they are. Only the layers around them are replaced.
function buildMaster(s) {
  var c = F.master, i, plate = c.layer("Blender intro (approved plate)");
  var atRest = {"S03 Highlight": 1, "S04 Word 1 al-hamdu": 1, "S05 Word 2 lillahi": 1, "S06 Word 3 rabbi": 1, "S07 Word 4 al-alamin": 1, "S08 Together": 1, "S09 Home": 1, "S10 End": 1};
  for (i = c.numLayers; i >= 1; i--) if ((c.layer(i).comment == TAG && c.layer(i).name != HANDS_OFF) || atRest[c.layer(i).name]) c.layer(i).remove();
  var oldMarks = [0, 5, 7, 8.6, 10.6, 11, 12, 13, 14, 18.5, 23, 27.5, 32, 33, 35, 38, 39, 40.5], mp = c.markerProperty;
  for (i = mp.numKeys; i >= 1; i--) {
    var was = mp.keyValue(i).label == 9;
    for (var q = 0; q < oldMarks.length; q++) if (Math.abs(mp.keyTime(i) - oldMarks[q]) < 0.001) was = true;
    if (was) mp.removeKey(i);
  }
  c.duration = END / FPS;
  var bd = c.layers.add(s.bd); bd.name = s.bd.name; bd.comment = TAG; bd.startTime = 0; bd.inPoint = AT_HAND / FPS; bd.outPoint = T6 / FPS;
  bd.moveBefore(plate);
  new Tk().to(AT_HAND, 0).to(AT_HAND + 8, 100, "G5").on(opa(bd));
  // The camera pushes through the verse's light, building speed on graph 1. The verse's centre travels to where Moonapp's halo will be, so the eye is already there at the cut.
  anc(bd).setValue(TOG); pos(bd).setValue(TOG);
  new Tk().to(PUSH, TOG).to(T6, HALO, "B1").on(pos(bd));
  new Tk().to(PUSH, S3(100)).to(T6, S3(240), "B1").on(scl(bd));
  // The far side of the cut starts at that speed and settles on graph 2. See sceneEnd.
  var e = place(c, s.s10, T6, END - T6);
  e.moveBefore(bd);
  var M = [
    [0, "VO: You recite it in every prayer."],
    [150, "Tap | VO: But do you know what each word means?"],
    [210, "Recitation starts (expand from 7.0)"],
    [255, "S02 Caption"],
    [AT_HAND, "Hand-over from plate to vector verse"],
    [LIT["1:2:1"], "Verse lights word by word, right to left (re-time to the recitation when it arrives)"],
    [SHRINK, "Verse shrinks, word 1 lifts off | VO: Moonapp Quran breaks it down."],
    [BEATS[0].pill, "VO: Al-hamdu: all praise. Praise that comes with love and gratitude."],
    [T2, "Word 2 | VO: Lillahi: belongs to Allah."],
    [T3, "Word 3 | VO: Rabbi: Lord. The One who owns, nurtures and sustains."],
    [T4, "Word 4 | VO: Al-alamin: of all the worlds."],
    [T5, "Together | VO: Word by word, the meaning comes alive."],
    [PUSH, "The camera goes in through the verse's light"],
    [T6, "Match cut: Moonapp's night | VO: Moonapp Quran."],
    [T6 + TAGLINE, "Tagline | VO: Understand every word."]
  ];
  for (i = 0; i < M.length; i++) { var mv = new MarkerValue(M[i][1]); mv.label = 9; mp.setValueAtTime(M[i][0] / FPS, mv); }
  return c;
}

// No motion blur of any kind, in any comp: the user's instruction. This only turns switches off, so it can't change anything else of theirs.
function noMotionBlur() {
  for (var i = 1; i <= app.project.numItems; i++) {
    var c = app.project.item(i);
    if (!(c instanceof CompItem)) continue;
    c.motionBlur = false;
    for (var k = 1; k <= c.numLayers; k++) { try { c.layer(k).motionBlur = false; } catch (e0) {} }
  }
}
function main() {
  setup();
  VB = verseBox();
  var forest = byName("BG Forest"), wide = byName("BG Forest wide"), night = byName("BG Night");
  animTap();
  driftDots(forest, DOTS); driftDots(wide, DOTS_WIDE); driftDots(night, DOTS_NIGHT); nightLife(night);
  var master = buildMaster({bd: buildBreakdown(forest, wide), s10: sceneEnd(night)});
  noMotionBlur();
  try { master.openInViewer(); } catch (e0) {}
  app.project.save(AEP);
  var fp = fingerprint();
  STAMP.encoding = "UTF-8"; STAMP.open("w"); STAMP.write(fp); STAMP.close();
  var kd = new File(S + "_key_dump.txt"); kd.encoding = "UTF-8"; kd.open("w"); kd.write(KEYLOG.join("\n") + "\n"); kd.close();
  log("animated, saved. " + fp + " keys. Film " + master.duration + " s, " + Math.round(master.duration * FPS) + " frames");
}

app.beginSuppressDialogs();
app.beginUndoGroup("Animate Moonapp film");
var BROKE = false;
try { main(); } catch (e) { log("ERR line " + e.line + ": " + e.toString()); BROKE = TOUCHED; }
app.endUndoGroup();
// A build that stops halfway goes back to the project as it saved it just before starting, so nothing half-built is left open. Not through Undo: run from a script, that upset After Effects' undo stack and then its render engine.
if (BROKE) { app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES); app.open(AEP); log("reopened the saved project, comps print " + fingerprint()); }
app.endSuppressDialogs(false);
flushLog();
