// r10, the End: "Moonapp Quran. Understand every word." T=1276, the film's last frame is 1469. There's no parent wipe and no shared top block here, and it holds to the end of the film.
// The user's gold flood sits above this comp at the cut and isn't built here. It's a soft ring round a soft hole, so this comp fills the hole with the same gold at the cut, and the frame is one light. That gold gathers on Moonapp and goes as their ring closes.
// Lead: Moonapp arrives inside that light, with the line of light opening out from under him. Then he acts, on his own rig: moonapp_face.jsx, the SVG's own eye and mouth paths, equal to the supplied art at rest.
$.evalFile(new File(ROOT + "AE/scripts/moonapp_face_data.jsx"));
$.evalFile(new File(ROOT + "AE/scripts/moonapp_face.jsx"));
// The film's frames and the parent's golds, for when this scene is built on its own (test_scene.ps1). The full build has them already.
if (typeof T6 == "undefined") $.evalFile(new File(ROOT + "AE/scripts/r3/r3_timeline.jsx"));
if (typeof FLOOD3 == "undefined") var FLOOD3 = hex("#FFC53D");
if (typeof WARM3 == "undefined") var WARM3 = hex("#6B3F0C");

// ---------- the camera ----------
// One camera, and the End in depth: the night far behind, Moonapp and the line of light he sits on at the frame plane, the wordmark and tagline in front.
// It only travels (in, and up): it never turns, so Moonapp is only ever scaled, never skewed. At rest it is the identity view, and every layer is scaled for its depth so the rest frame is the approved End.
var R10_ZOOM = 2400;
// Depths, back to front in the order the layers already stack, so the picture at rest composites exactly as before. The gold at the cut stays flat, on the screen.
var R10_DEPTH = [
  {name: "field", z: 6000, over: 1.08},           // far enough to read as sky: it barely moves while the foreground comes in. 8% larger than the frame, so its edge never shows (worst margin 15 px, at the cut)
  {name: "moonapp halo", z: 60},                     // his own glow, just behind him
  {name: "limb light", z: 4},
  {name: "moonapp", z: 0},                           // the supplied plate, hidden, kept to check against
  {name: "moonapp rig", z: 0},
  {name: "limb core", z: -4},                     // the line's core passes just in front of his seat, as it stacks
  {name: "wordmark halation", z: -296},
  {name: "wordmark", z: -300},
  {name: "tagline", z: -300},
  {name: "word rail", z: -300}
];
// Where the camera is, as the frame plane's scale (1 = the approved framing) and how far below the frame centre it sits, in canvas pixels.
// The verse arrives at the cut pushing in on graph 1 (B1). This takes over at that speed on graph 2 (B2) under the gold, settles as Moonapp looks up at us, then drifts in on G5 while he reads, landing for the last 30 frames.
var R10_CAM = [[1276, 0.90, 75], [1336, 0.955, 30, "B2"], [1440, 1, 0, "G5"]];

function r10CamPos(k) { return [CX, CY + k[2], -R10_ZOOM / k[1]]; }
// A depth for a group of layers: a 3D null at depth z, scaled so a layer drawn at (x, y) on the frame sits on the camera's ray through (x, y), times `over` about the frame centre.
// The layers hang from it without a jump, so their own keys stay exactly as they are.
function r10Depth(c, z, over, name) {
  var n = c.layers.addNull(c.duration), k = (R10_ZOOM + z) / R10_ZOOM * (over || 1) * 100;
  n.name = name; n.threeDLayer = true;
  anc(n).setValue([CX, CY, 0]);
  pos(n).setValue([CX, CY, z]);
  scl(n).setValue([k, k, k]);
  return n;
}
function r10Camera(c, L) {
  var i, d, l;
  for (i = 0; i < R10_DEPTH.length; i++) {
    d = R10_DEPTH[i]; l = L[d.name] || c.layer(d.name);
    if (!l) throw new Error("no " + d.name + " in R10 End");
    l.threeDLayer = true;
    if (d.z || d.over) l.setParentWithJump(r10Depth(c, d.z, d.over, "depth: " + d.name));
  }
  var cam = c.layers.addCamera("R10 camera", [CX, CY]);
  cam.autoOrient = AutoOrientType.NO_AUTO_ORIENT;
  var opt = cam.property("ADBE Camera Options Group");
  opt.property("ADBE Camera Zoom").setValue(R10_ZOOM);
  opt.property("ADBE Camera Depth of Field").setValue(0);
  tr(cam).property("ADBE Orientation").setValue([0, 0, 0]);
  var tk = new Tk();
  for (i = 0; i < R10_CAM.length; i++) tk.to(R10_CAM[i][0], r10CamPos(R10_CAM[i]), R10_CAM[i][3]);
  tk.on(pos(cam));
  try { cam.motionBlur = false; } catch (e) {}
  return cam;
}

// The reading pose on the rig, from the art's own measurements, the same placement the film's first end card used.
function r10Rig(c) {
  var was = {comp: $.global.comp, F: $.global.F, TAG: $.global.TAG};
  $.global.TAG = "r3 anim";
  $.global.F = {scenes: c.parentFolder};
  $.global.comp = function (name, frames, dest, bg) { var n = mkComp(name, frames / FPS, dest, bg); n.comment = $.global.TAG; return n; };
  var clean = byName("moonapp-reading-clean.png"), book = byName("moonapp-reading-book.png");
  if (!clean || !book) throw new Error("the reading rig's footage isn't in the project");
  try {
    var R = buildFace("R10 Moonapp face", R3_LEN, {w: 1488, h: 1590, u: 9.156, body: clean, bodyS: 100, gazeRest: [-1.409, 12.899], book: book, line: true,
      eyeL: {x: 77.73, y: 59.22, X: 471.25, Y: 425, sx: 9.156, sy: 9.156}, eyeR: {x: 138.54, y: 59.22, X: 1029.25, Y: 425, sx: 9.156, sy: 9.156},
      mouth: {x: 108.2, y: 104.72, X: 744, Y: 811, sx: 9.37, sy: 9.337}});
    // Both PNGs carry the art's soft contact shadow, so stacked whole they draw it twice, and on this dark ground that shows. The book only has to stay in front as far down as the face can reach.
    R.comp.layer("book in front").property("ADBE Mask Parade").addProperty("ADBE Mask Atom").property("ADBE Mask Shape").setValue(r10Box(0, 1488, 780, 1120));
    return R;
  } finally { $.global.comp = was.comp; $.global.F = was.F; $.global.TAG = was.TAG; }
}
// A rectangle, in the layer's own pixels.
function r10Box(x0, x1, y0, y1) {
  var s = new Shape();
  s.vertices = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  s.closed = true;
  return s;
}
// The light draws out from x=1024 both ways: a full-height mask whose edges run out to the plate's own ends, the right a little further, as the plate itself does.
function r10Line(l, f0, f1, left, right, feather) {
  l.property("ADBE Mask Parade").addProperty("ADBE Mask Atom").property("ADBE Mask Feather").setValue([feather, 0]);
  new Tk().to(f0, r10Box(CX - 1, CX + 1, -8, H + 8)).to(f1, r10Box(left, right, -8, H + 8), "G6").on(l.property("ADBE Mask Parade").property(1).property("ADBE Mask Shape"));
}

function animR10(c, L) {
  var BOOK = [-1.409, 12.899], s = 320 / 1488 * 100, S = function (p) { return S3(s * p / 100); };

  // ---------- the light at the cut ----------
  // The same gold as the flood. It gathers on him and softens as it goes, or it reads as a flat coin. The warm goes with it, just outside it, so its edge falls through amber and brown into the night, never through grey. A shape layer's blur doesn't scale with the layer, so it's keyed along with the scale.
  var LY = 694;
  var warm = shapeL(c, "warm at the cut", CX, LY), wg = grp(warm, "warm"); ell(wg, 760); fill(wg, WARM3); blur(warm, 130);
  var cut = shapeL(c, "light at the cut", CX, LY), cg = grp(cut, "gold"); ell(cg, 2200); fill(cg, FLOOD3); blur(cut, 60);
  warm.moveAfter(L["moonapp halo"]); cut.moveBefore(warm);
  new Tk().to(T6, S3(100)).to(T6 + 36, S3(42), "G5").on(scl(cut));
  new Tk().to(T6 + 4, 70).to(T6 + 24, 1000, "G5").on(blurR(cut));
  new Tk().to(T6 + 14, 100).to(T6 + 38, 0, "G5").on(opa(cut));
  new Tk().to(T6, S3(330)).to(T6 + 36, S3(120), "G5").on(scl(warm));
  new Tk().to(T6, 560).to(T6 + 36, 520, "G5").on(blurR(warm));
  new Tk().to(T6 + 4, 100).to(T6 + 46, 0, "G5").on(opa(warm));
  cut.outPoint = (T6 + 39) / FPS; warm.outPoint = (T6 + 47) / FPS;

  // ---------- the line of light ----------
  r10Line(L["limb core"], 1284, 1322, 174, 1968, 90);
  new Tk().to(1284, 0).to(1290, 100, "G5").to(1326, 100).to(1364, 96, "G5").to(1402, 100, "G5").to(1438, 97, "G5").to(1469, 100, "G5").on(opa(L["limb core"]));
  r10Line(L["limb light"], 1287, 1330, 120, 2020, 240);
  new Tk().to(1287, 0).to(1296, 100, "G5").to(1336, 100).to(1372, 95, "G5").to(1410, 100, "G5").to(1444, 96, "G5").to(1469, 100, "G5").on(opa(L["limb light"]));
  // The halo comes up slowly, tops out as he smiles, and sways on its own beat from there. It lands back on the plate's value on the film's last frame.
  // It starts only once he's nearly opaque: it's made from his own shape, and before he's there that shape reads as a grey ghost.
  var halo = new Tk().to(1292, 0).to(1346, 100, "G5").to(1370, 95, "G5").to(1392, 100, "G5");
  sway(halo, 1392, 1440, 97, 3, 2);
  halo.to(1469, 100, "G5").on(opa(L["moonapp halo"]));

  // ---------- Moonapp ----------
  var R = r10Rig(c), lu = c.layers.add(R.comp);
  lu.name = "moonapp rig";
  lu.moveBefore(L["moonapp"]);
  L["moonapp"].enabled = false;                // the supplied plate stays underneath, hidden, to check against
  lu.samplingQuality = LayerSamplingQuality.BICUBIC;
  anc(lu).setValue([744, 1512]);            // his seat, on the line: he scales and rocks from where he sits
  pos(lu).setValue([1024, 523 + 1512 * s / 100]);
  setS(lu, s);

  // He condenses out of the gold, with no pop: the fade and the size arrive on the same slow graph.
  new Tk().to(1284, 0).to(1298, 100, "G5").on(opa(lu));
  // One idea, held, when nothing else is moving: he follows the line down, the rail lands, he looks up at us and holds, then laughs. Then back to his book, and one peek up.
  new Tk().to(1284, S(93)).to(1306, S(100.9), "G5").to(1320, S(100), "G5").to(1334, S(100)).to(1338, S(100.9), "G3").to(1354, S(100.2), "G5")
    .to(1412, S(100.35), "G5").to(1417, S(99.6), "G5").to(1424, S(102), "G3").to(1434, S(100.9), "G5").to(1444, S(100), "G5").on(scl(lu));
  new Tk().to(1284, -2).to(1306, 0.3, "G5").to(1320, 0, "G5").to(1335, 0).to(1343, -0.4, "G3").to(1350, -0.4).to(1358, -0.7, "G5").to(1365, 0.8, "G5").to(1412, 0.6, "G5")
    .to(1417, 1, "G5").to(1424, -3, "G3").to(1434, 1.2, "G5").to(1444, 0, "G5").on(rot(lu));

  actGaze(R, [
    [1284, BOOK[0], BOOK[1]],
    [1334, 0, -6, 3],                           // wide, and up
    [1342, 0, -2.5, 6, "G5"],                   // settles
    [1349, -6.5, 10.5, 4],                      // down to the line as it lands: "Understand"
    [1361, 6.5, 11, 4],                         // across to "word."
    [1372, 6.5, 11.5, 2], [1375, 4.5, 11.5, 15, "G5"],   // follows the rail under it, right to left
    [1400, 0, -2, 3],                           // up at us, once it has landed
    [1438, BOOK[0], BOOK[1], 2],                // the laugh ends with his eyes on the book
    [1453, 0, -2, 4],                           // and the pupils alone peek up
    [1460, BOOK[0], BOOK[1], 3]
  ]);
  actHead(R, [
    [1284, 0, 0],
    [1335, 0, -1.5, 8],
    [1350, -1.5, 0.5, 9], [1363, 1.5, 0.5, 9],
    [1403, 0, -1, 8],
    [1418, 0, -2.6, 6, "G3"],                   // the face lifts with the laugh
    [1440, 0, 0, 9]
  ]);
  actEyes(R, 1284, [
    ["wake", 1307], ["slow", 1321],
    ["wide", 1334, 110, 3], ["open", 1342, 6],
    ["blink", 1360],
    ["joy", 1418, 1439]
  ]);
  actMouth(R, 1284, false, [
    ["line", 1316, 1.12, 1.22, 10],             // the smile warms as he comes round
    ["open", 1335, 78, 88],                     // a small "oh" on the wide beat
    ["size", 1344, 106, 112, 4, "G3"], ["size", 1348, 100, 100, 6],    // then the app's open smile
    ["size", 1418, 108, 116, 5, "G3"], ["size", 1440, 100, 100, 9]     // the laugh
  ]);

  // ---------- the wordmark, the tagline, the rail ----------
  var wm = L["wordmark"], ws = restScale(wm);
  new Tk().to(1316, S3(ws * 0.96)).to(1340, S3(ws), "G1").on(scl(wm));
  // Not a fade: white at half strength on the night reads as muddy grey. It pours down out of the line of light just above it.
  reveal(wm, "top", 1316, 1338, "G1", 400);
  var wh = new Tk().to(1322, 0).to(1352, 100, "G5");
  sway(wh, 1352, 1440, 97, 3, 4);
  wh.to(1469, 100, "G5").on(opa(L["wordmark halation"]));

  evoIn(L["tagline"], 1340, {delay: 5});

  // One PNG holding the rail and both ticks: three masks, which together cover all of its ink at rest. It draws from the right, and each tick lights a beat after the line reaches it.
  var rail = L["word rail"];
  rail.property("ADBE Mask Parade").addProperty("ADBE Mask Atom").name = "rail";
  rail.property("ADBE Mask Parade").addProperty("ADBE Mask Atom").name = "tick R";
  rail.property("ADBE Mask Parade").addProperty("ADBE Mask Atom").name = "tick L";
  var railMask = function (n) { return rail.property("ADBE Mask Parade").property(n).property("ADBE Mask Shape"); };
  new Tk().to(1372, r10Box(226, 226, 9, 19)).to(1394, r10Box(-4, 226, 9, 19), "G5").on(railMask("rail"));
  new Tk().to(1377, r10Box(212, 226, 14, 14)).to(1384, r10Box(212, 226, -2, 30), "G1").on(railMask("tick R"));
  new Tk().to(1389, r10Box(-4, 10, 14, 14)).to(1396, r10Box(-4, 10, -2, 30), "G1").on(railMask("tick L"));

  // ---------- the camera, last, once every layer has its keys ----------
  L["moonapp rig"] = lu;
  r10Camera(c, L);
}
