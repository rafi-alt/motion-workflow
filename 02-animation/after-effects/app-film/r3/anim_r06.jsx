// r06, rabbi. "Rabbi: Lord. The One who owns, nurtures and sustains." T=768, N=932.
// A tree's cross-section seen as a measurement. Saadat's note on v7: the camera travels from the heart out across the years to the bark,
// then pulls back to the approved frame; the three callouts come in with the voiceover as before.
// Approved draft (round 2, version B "sparse"): <scratch> (path06.py, NOTES.md) and its sparse\ folder.
// The user's notes on v8 (the draft's v2\ folder): the travel starts as the picture is revealed, the years that fade keep a floor, and
// they come back in three waves as the pull-out slows.
//
// The camera is one null carrying every picture layer, anchored on the bark's outside on the horizontal radius (477, 1430):
//   X  764 -2052 (the heart at (1320, 1180) at 400%, as approved, from the parent's wipe), 826 477 G5 (the travel left, to the bark)
//   Y  804 1180, 846 1430 G1 (the camera lifts into the pull-out, 4 frames ahead of the scale on the same graph: an arc, and the foot of
//      the frame never shows past the picture)
//   S  808 400%, 846 100% G1 (the pull-out about the bark, overlapping the travel's last 18 frames)
// Without motion blur 35 hairline years crossing at up to 3.7 a frame strobe, so while the camera is fast only the strong years
// 7, 15, 22, 29 and the outline (layers ring 08, 16, 23, 30, 35) stay fully drawn: the rest of the years go down to R06_FLOOR of
// their opacity over 764-786 (G5), hold, and come back in three waves as the pull-out slows, each wave halving the gaps (R04-style), G5:
//   wave 1 layers ring 04, 12, 19, 26, 32 over 826-840; wave 2 ring 02, 06, 10, 14, 17, 21, 24, 28, 34 over 829-843;
//   wave 3 the other sixteen over 832-846.
// Their hairlines, their light and the living layer's lines in the outer years move together. The crack, the bark, the outline,
// the wood and every light stay whole.
// Close up, each picture layer is a finer copy of itself (assets/restyle3/r06/fb2): x4 while the scale is above 200% (764-820),
// x2 from 821, the approved layers themselves from the landing at 846. rings, rings lit and living layer come as kept/rest pairs.
// A copy of the ground over the picture's top keeps the close-up off the verse and the card text until the landing.

// The finer copies: [layer, file, density, frame x, frame y, px w, px h, part]. File px p sits at frame (x, y) + p / density.
// part: "" the whole layer, "kept" the kept years, "rest1" .. "rest3" the three waves of years that fade.
var R06_FB2_DIR = "<project>";
var R06_FB2 = [
  ["rings", "rings_kept_A.png", 4, 496, 831, 4072, 2768, "kept"],
  ["rings", "rings_rest1_A.png", 4, 568, 878, 3784, 2580, "rest1"],
  ["rings", "rings_rest2_A.png", 4, 522, 849, 3968, 2696, "rest2"],
  ["rings", "rings_rest3_A.png", 4, 546, 864, 3872, 2636, "rest3"],
  ["rings", "rings_kept_B.png", 2, 495, 830, 2802, 1412, "kept"],
  ["rings", "rings_rest1_B.png", 2, 567, 877, 2576, 1318, "rest1"],
  ["rings", "rings_rest2_B.png", 2, 521, 848, 2722, 1376, "rest2"],
  ["rings", "rings_rest3_B.png", 2, 545, 863, 2646, 1346, "rest3"],
  ["shade", "shade_A.png", 4, 466, 793, 4192, 2920, ""],
  ["shade", "shade_B.png", 2, 465, 792, 2944, 1488, ""],
  ["wood tone", "wood_tone_A.png", 4, 498, 833, 4064, 2760, ""],
  ["wood tone", "wood_tone_B.png", 2, 497, 833, 2796, 1406, ""],
  ["halation", "halation_A.png", 4, 570, 742, 3776, 3124, ""],
  ["halation", "halation_B.png", 2, 569, 350, 2958, 2372, ""],
  ["living layer", "living_layer_kept_A.png", 4, 245, 742, 5076, 3124, "kept"],
  ["living layer", "living_layer_rest1_A.png", 4, 568, 879, 3784, 2576, "rest1"],
  ["living layer", "living_layer_rest2_A.png", 4, 513, 849, 4004, 2696, "rest2"],
  ["living layer", "living_layer_rest3_A.png", 4, 546, 864, 3872, 2636, "rest3"],
  ["living layer", "living_layer_kept_B.png", 2, 0, 0, 4096, 3072, "kept"],
  ["living layer", "living_layer_rest1_B.png", 2, 567, 878, 2576, 1316, "rest1"],
  ["living layer", "living_layer_rest2_B.png", 2, 512, 848, 2740, 1376, "rest2"],
  ["living layer", "living_layer_rest3_B.png", 2, 545, 863, 2648, 1346, "rest3"],
  ["rings lit", "rings_lit_kept_A.png", 4, 497, 832, 4068, 2764, "kept"],
  ["rings lit", "rings_lit_rest1_A.png", 4, 568, 879, 3784, 2576, "rest1"],
  ["rings lit", "rings_lit_rest2_A.png", 4, 512, 849, 4008, 2696, "rest2"],
  ["rings lit", "rings_lit_rest3_A.png", 4, 546, 864, 3872, 2636, "rest3"],
  ["rings lit", "rings_lit_kept_B.png", 2, 496, 831, 2802, 1410, "kept"],
  ["rings lit", "rings_lit_rest1_B.png", 2, 567, 878, 2576, 1316, "rest1"],
  ["rings lit", "rings_lit_rest2_B.png", 2, 512, 848, 2740, 1376, "rest2"],
  ["rings lit", "rings_lit_rest3_B.png", 2, 545, 863, 2648, 1346, "rest3"],
  ["bark", "bark_A.png", 4, 465, 793, 4196, 2896, ""],
  ["bark", "bark_B.png", 2, 464, 792, 2944, 1488, ""],
  ["radial checks", "radial_checks_A.png", 4, 980, 867, 2136, 2600, ""],
  ["radial checks", "radial_checks_B.png", 2, 979, 866, 1688, 1310, ""],
  ["checks lip", "checks_lip_A.png", 4, 984, 866, 2120, 2596, ""],
  ["checks lip", "checks_lip_B.png", 2, 983, 865, 1680, 1310, ""],
  ["bloom", "bloom_A.png", 4, 1052, 836, 1848, 2748, ""],
  ["bloom", "bloom_B.png", 2, 1051, 835, 1666, 1402, ""]
];
var R06_FLOOR = 0.25;              // the share of their opacity the years that fade keep while the camera is fast
var R06_WAVE = { rest1: [826, 840], rest2: [829, 843], rest3: [832, 846] };   // each wave's return, G5
var R06_PICTURE = ["rings", "shade", "wood tone", "halation", "living layer", "rings lit", "bark", "radial checks", "checks lip", "bloom"];

function animR06(c, L) {
  var HX = 1320, HY = 1430;              // the heart, make.py's PX, PY
  var BX = 477, BY = 1430;               // the bark's outside left of the heart: the camera's anchor
  var X_HOLD = HX + 4 * (BX - HX), Y_HOLD = 1180;   // the approved close-up: 400% with the heart at (1320, 1180)
  var IN = 764, SWAP = 821, LAND = 846;  // the picture shows from the parent's wipe; x4 to x2 once the scale is down to 200%; the approved layers at the landing
  var k, row, l, d, v;

  // ---------- masks ----------
  function poly(p) {
    var s = new Shape(), a = [], b = [], i;
    for (i = 0; i < p.length; i++) { a.push([0, 0]); b.push([0, 0]); }
    s.vertices = p; s.inTangents = a; s.outTangents = b; s.closed = true;
    return s;
  }
  function rect(x0, y0, x1, y1) { return poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]); }
  // Adds a mask and returns its index. Masks are looked up again each time: a new sibling drops held references.
  function addMask(l, shape, fx, fy) {
    l.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
    var i = l.property("ADBE Mask Parade").numProperties;
    l.property("ADBE Mask Parade").property(i).property("ADBE Mask Shape").setValue(shape);
    l.property("ADBE Mask Parade").property(i).property("ADBE Mask Feather").setValue([fx || 0, fy === undefined ? (fx || 0) : fy]);
    return i;
  }
  function pathOf(l, i) { return l.property("ADBE Mask Parade").property(i).property("ADBE Mask Shape"); }
  // A mask travelling from one shape to another.
  function draw(l, a, b, f0, f1, curve, fx, fy) {
    var i = addMask(l, a, fx, fy);
    new Tk().to(f0, a).to(f1, b, curve || "G5").on(pathOf(l, i));
  }
  // Plates carry a dither floor over the whole frame. A second mask brings the whole plate back at the end, so at rest the layer is exactly its approved self.
  function wholeAt(l, f0, f1) {
    var i = addMask(l, rect(-20, -20, l.width + 20, l.height + 20), 0);
    new Tk().to(f0, 0).to(f1, 100, "G5").on(l.property("ADBE Mask Parade").property(i).property("ADBE Mask Opacity"));
  }

  // ---------- the camera: one null at the bark, the lead ----------
  var cam = c.layers.addNull();
  cam.name = "r06 camera";
  anc(cam).setValue([0, 0]);
  pos(cam).setValue([BX, BY]);           // at rest while the picture is parented to it

  // Each picture layer's finer copies sit just above it, scaled to their density, and take turns with it.
  for (k = 0; k < R06_FB2.length; k++) {
    row = R06_FB2[k];
    d = row[2];
    l = c.layers.add(r3Item(R06_FB2_DIR + row[1]));
    l.name = row[0] + (row[7] ? " " + row[7] : "") + " x" + d;
    l.moveBefore(L[row[0]]);
    l.blendingMode = L[row[0]].blendingMode;
    v = opa(L[row[0]]).value;
    setS(l, 100 / d);
    l.samplingQuality = LayerSamplingQuality.BICUBIC;
    pos(l).setValue([row[3] + row[5] / d / 2, row[4] + row[6] / d / 2]);
    l.inPoint = (d == 4 ? IN : SWAP) / FR;
    l.outPoint = (d == 4 ? SWAP : LAND) / FR;
    l.parent = cam;
    // The years that fade: down to the floor as the travel gathers speed, back wave by wave as the pull-out slows, whole by the landing.
    if (R06_WAVE[row[7]]) new Tk().to(IN, v).to(786, v * R06_FLOOR, "G5").to(R06_WAVE[row[7]][0], v * R06_FLOOR, "G5").to(R06_WAVE[row[7]][1], v, "G5").on(opa(l));
    else opa(l).setValue(v);
  }
  for (k = 0; k < R06_PICTURE.length; k++) {
    L[R06_PICTURE[k]].inPoint = LAND / FR;
    L[R06_PICTURE[k]].parent = cam;
  }

  // From the parent's wipe the travel out from the heart to the bark, then back to the approved frame.
  pos(cam).dimensionsSeparated = true;
  new Tk().to(IN, X_HOLD).to(826, BX, "G5").on(cam.property("ADBE Transform Group").property("ADBE Position_0"));
  new Tk().to(804, Y_HOLD).to(LAND, BY, "G1").on(cam.property("ADBE Transform Group").property("ADBE Position_1"));
  new Tk().to(808, S3(400)).to(LAND, S3(100), "G1").on(scl(cam));

  // The ground over the picture's top: opaque above y 700, gone by y 1000. It never moves, and lets go as the picture settles under the ruler.
  var cover = c.layers.add(r3Item(R06_FB2_DIR + "field_cover.png"));
  cover.name = "field cover";
  cover.moveAfter(L["owns bracket"]);
  pos(cover).setValue([1024, 768]);
  cover.inPoint = IN / FR;
  cover.outPoint = LAND / FR;
  new Tk().to(LAND - 14, 100).to(LAND, 0, "G5").on(opa(cover));

  // Once landed, the light breathes.
  sway(new Tk().to(LAND, 100), LAND, 975, 96, 4, 0).on(opa(L["bloom"]));

  // ---------- OWNS: a ruler above the whole tree, right to left, the end tick a beat late. The tree settles into it as it draws ----------
  draw(L["owns bracket"], rect(1590, 12, 1600, 16), rect(-20, 12, 1600, 16), 816, 854, "G5", 8, 0);
  draw(L["owns bracket"], rect(1570, 14, 1592, 14), rect(1570, -8, 1592, 36), 827, 840, "G1");
  reveal(L["owns ruler"], "right", 820, 858, "G5", 12);
  evoIn(L["label owns"], 824, {delay: 1.2, up: 30});

  // ---------- NURTURES: the bracket from the band out to its label, then the comb of years, tooth by tooth ----------
  draw(L["nurtures bracket"], rect(490, -6, 500, 6), rect(-16, -6, 500, 6), 832, 854, "G1", 8, 0);
  draw(L["nurtures bracket"], rect(470, 6, 490, 6), rect(470, 6, 490, 42), 837, 847, "G1");
  draw(L["nurtures bracket"], rect(232, 6, 248, 6), rect(232, 6, 248, 42), 844, 854, "G1");
  evoIn(L["label nurtures"], 840, {delay: 1.2, up: 30});
  var TEETH = [[160, 178, 846], [126, 142, 849], [95, 110, 850], [64, 80, 854], [43, 58, 857], [18, 34, 858], [-6, 12, 863]];   // right to left: later years, uneven by hand
  for (k = 0; k < TEETH.length; k++) draw(L["nurtures years"], rect(TEETH[k][0], -4, TEETH[k][1], 0), rect(TEETH[k][0], -4, TEETH[k][1], 22), TEETH[k][2], TEETH[k][2] + 9, "G1");
  // The band lights under the comb, like a core taken through those years.
  draw(L["band lit"], rect(560, 1205, 920, 1222), rect(560, 1205, 920, 1432), 858, 884, "G5", 40);
  wholeAt(L["band lit"], 882, 892);
  sway(new Tk().to(905, 100), 905, 975, 97, 3, 2).on(opa(L["band lit"]));

  // ---------- SUSTAINS: the leader draws in to the living layer, early enough for its three seconds before the next card's wipe reaches it ----------
  draw(L["sustains leader"], rect(-16, -6, -8, 6), rect(-16, -6, 244, 6), 839, 859, "G1", 8, 0);
  draw(L["sustains leader"], rect(116, 6, 136, 6), rect(116, 6, 136, 34), 850, 859, "G1");
  draw(L["sustains leader"], rect(215, 6, 235, 6), rect(215, 6, 235, 34), 856, 866, "G1");
  evoIn(L["label sustains"], 847, {delay: 1.2, up: 30});
  draw(L["layer lit"], rect(470, 1300, 640, 1322), rect(470, 1300, 640, 1480), 853, 871, "G5", 30);
  wholeAt(L["layer lit"], 869, 877);
  // Camera pass 3, micro: the living layer is the part of the tree that is alive, so once lit its light breathes, and the rings' light with it, each on its own beat.
  // With the bloom (dips 877, 947) and the band (932) the lights dip one after another: rings 887, layer 915, rings again 961. Opacity only, on G5, relative to each layer's rest value.
  var lv = opa(L["layer lit"]).value, rv = opa(L["rings lit"]).value;
  sway(new Tk().to(880, lv), 880, 975, lv * 0.95, lv * 0.05, 4).on(opa(L["layer lit"]));
  sway(new Tk().to(LAND, rv), LAND, 975, rv * 0.97, rv * 0.03, 6).on(opa(L["rings lit"]));
}
