// r05, lillahi: li- on the right, the Name on the left. One arrow carries the reading from li- to the Name, the Name's glow takes the hit, and the field comes in round it like a tunnel of rings.
// T = 600, N = 768. Coordinates from restyle3/r05/make.py. The move is the approved fb2 draft (<scratch> move2.py, NOTES.md); its files are in AE/assets/restyle3/r05/fb2.
//
// Camera pass 3 (2026-11-06), the client's "for the first scene add more depth to it" and "depth of field for natural blur": the tunnel is real.
// The comp carries the R3 camera's copy (sceneRig). Each band of the disc hangs at its own depth on the line of sight through the Name's centre,
// the outer band nearest, then the arrowheads, the inner band, the gauge deepest, and the field plate behind them all; the Name, li-, the arrow, its plate
// and the labels stay on the focus plane (depth 0), where they look exactly as the card did. The camera's swing slides the bands against each other and the Name.
// The tunnel move is a real flight: each band keeps its real size and travels along its line of sight from near the camera to its depth, so it shrinks on screen
// because it moves away. Its disc comp still draws it at the size it is seen at (the approved G5 scale, 2x files while it is big), and its depth null takes
// it to the distance that shows it at that size: depth = (g + rest depth) / scale - g. So the frames and order of the approved move are kept, the strokes stay sharp
// (the disc comp's pixels reach the screen at about 1:1), and the parallax and the focus see the band where it really is.
// Depth of field on the Name's plane: a band blurs as it flies in near the lens and sharpens as it nears the plane; at rest each band keeps the blur of its depth.

var R05_FB2 = ROOT + "AE/assets/restyle3/r05/fb2/";
var R05_PIVOT = [330.986, 1050];   // the Name's centre: every ring turns and scales round it
var R05_SIL = BlendingMode.SILHOUETE_ALPHA !== undefined ? BlendingMode.SILHOUETE_ALPHA : BlendingMode.SILHOUETTE_ALPHA;

// The tunnel. Each ring starts bigger and turned anticlockwise, then comes down to rest and turns clockwise on G5,
// the outer ring biggest (nearest the eye), the gauge smallest (deepest), so no ring ever crosses another. The gauge leads; the rest follow 3 frames apart.
// Peak movement stays under half a stroke's spacing a frame (outer 0.38, inner 0.36, ticks 0.39 with the camera, <scratch> with no motion blur.
var R05_BANDS = {
  gauge: {s0: 130, r0: -50, f0: 664, f1: 747},
  inner: {s0: 140, r0: -12, f0: 667, f1: 750},
  heads: {s0: 150, r0: -8,  f0: 670, f1: 753},
  outer: {s0: 160, r0: -4,  f0: 673, f1: 756}
};
var R05_FADE = 16;                 // each layer comes up over its band's first 16 frames (G5)
var R05_HANDOVER = 4;              // frames over which a ring's 2x file dissolves into its approved 1x file, ending on its landing frame

// Where each part rests, in comp px behind (+) or in front of (-) the Name's plane. At the mid-scene pose every depth looks the same; only the camera's
// swing, the flight and the focus tell them apart. Blur at rest with the shared lens (aperture 800, focus on the plane): outer 5 px, arrowheads 2.5,
// inner 7, gauge 11.5, field 16 (smooth, so it never shows).
var R05_DEPTH = {outer: -250, heads: 150, inner: 500, gauge: 900, field: 1500};
var R05_APERTURE = 400;
var R05_FIELD_OVERSCAN = 104;      // the field plate at +1500 slides further than the plane in the swing: 104% about the frame's centre keeps its edges 22 px or more out of frame, blur included
var R05_MARGIN = 64;               // each disc comp is this much bigger than the frame all round, so a band seen off the mid pose never shows its comp's edge
// After landing the bands keep turning very slowly, in alternating directions (Saadat: "the circle turns like the inner scale"), degrees clockwise by R05_DRIFT_END, on G5.
var R05_DRIFT = {gauge: 1.2, inner: -0.6, heads: 0.5, outer: -0.4}, R05_DRIFT_END = 830;
// ... and each band's light breathes a few percent, out of phase: [frame, opacity] after its landing, on G5.
var R05_BREATH = {
  inner: [[750, 100], [774, 95.5], [801, 100], [829, 96]],
  heads: [[753, 100], [781, 96], [812, 100]],
  outer: [[756, 100], [773, 96.5], [806, 100], [835, 96]]
};

// The draft's files, imported once, into the folder the scene's footage sits in.
function r05Import(file, folder) {
  var f = new File(R05_FB2 + file), i, it;
  if (!f.exists) throw new Error("missing " + f.fsName);
  for (i = 1; i <= app.project.numItems; i++) {
    it = app.project.item(i);
    if (it instanceof FootageItem && it.file && it.file.fsName == f.fsName) return it;
  }
  it = app.project.importFile(new ImportOptions(f));
  it.name = "r05 fb2 " + file;
  it.parentFolder = folder;
  if (it.mainSource.hasAlpha) it.mainSource.alphaMode = AlphaMode.STRAIGHT;
  return it;
}

// A ring's move, on a 2D null at the Name's centre: Scale and Rotation, both on G5, from the band's start to rest, then the slow turn.
function r05Turn(nl, b, band) {
  new Tk().to(b.f0, S3(b.s0)).to(b.f1, S3(100), "G5").on(scl(nl));
  new Tk().to(b.f0, b.r0).to(b.f1, 0, "G5").to(R05_DRIFT_END, R05_DRIFT[band], "G5").on(tr(nl).property("ADBE Rotate Z"));
}

// One file on the ring's null. Placed at rest first (centre on its manifest position), then parented, so it lands exactly where it was drawn.
function r05Part(pc, file, folder, at, scale, nl, blend) {
  var d = pc.layers.add(r05Import(file, folder));
  d.name = file.replace(/\.png$/, "");
  pos(d).setValue([at[0], at[1]]);
  scl(d).setValue(S3(scale));
  d.parent = nl;
  if (blend) d.blendingMode = blend;
  d.motionBlur = false;
  return d;
}

// One layer of the disc in a comp of its own, R05_MARGIN bigger than the frame all round (the frame's pixel (x, y) is the comp's (x + M, y + M)).
// In it, each part rides its band's null; while a part is scaled up it shows the 2x file at 50% (the strokes' 2x files are cropped to the frame and a margin:
// the only part of them a ring at 100-160% ever shows), and over the 4 frames into its landing it dissolves to the approved 1x file at 100%
// (by then each ring is within 0.5-1.2 px of rest at its rim; from the landing frame on, only the approved pixels).
// A static matte sits over it, on the frame: the hole the strokes and their light stay out of until it lets go (Silhouette Alpha, keyed off on G5), or the gauge's fade (Stencil Alpha, always on).
// The scene's layer keeps its name, place in the stack, blend and opacity, and takes the comp as its source, centred so the frame lands where it was.
function r05Disc(c, l, parts, matte, mode, m0, m1) {
  var M = R05_MARGIN, W2 = c.width / 2, H2 = c.height / 2, folder = l.source.parentFolder, i, P, b, nl, lo, hi, at, fr = c.frameRate;
  var pc = app.project.items.addComp(c.name + " disc - " + l.name, c.width + 2 * M, c.height + 2 * M, 1, c.duration, fr);
  pc.parentFolder = c.parentFolder;
  pc.bgColor = [0, 0, 0];
  pc.motionBlur = false;
  for (i = 0; i < parts.length; i++) {
    P = parts[i]; b = R05_BANDS[P.band];
    nl = pc.layers.addNull();
    nl.name = "r05 " + P.band + " ring";
    pos(nl).setValue([R05_PIVOT[0] + M, R05_PIVOT[1] + M]);
    lo = r05Part(pc, P.lo, folder, [P.at[0] + M, P.at[1] + M], 100, nl, P.add ? BlendingMode.ADD : null);
    if (P.hi) {
      at = P.hiAt || P.at;
      hi = r05Part(pc, P.hi, folder, [at[0] + M, at[1] + M], 50, nl, P.add ? BlendingMode.ADD : null);
      // The handover is a 4-frame dissolve into the landing (G5), not a cut: a cut showed as a one-frame crisping of the strokes (frame-to-frame change doubled at 750).
      new Tk().to(b.f1 - R05_HANDOVER, 100).to(b.f1, 0, "G5").on(opa(hi));
      hi.outPoint = b.f1 / fr;
      lo.inPoint = (b.f1 - R05_HANDOVER) / fr;
    }
    r05Turn(nl, b, P.band);
    if (P.fade) opIn(lo, b.f0, b.f0 + R05_FADE, "G5");
  }
  if (matte) {
    var m = pc.layers.add(r05Import(matte, folder));   // at the comp's centre: on the frame
    m.name = mode == BlendingMode.STENCIL_ALPHA ? "r05 gauge fade" : "r05 clearance";
    m.blendingMode = mode;
    if (m1) { new Tk().to(m0, 100).to(m1, 0, "G5").on(opa(m)); m.outPoint = (m1 + 1) / fr; }
  }
  for (i = 1; i <= pc.numLayers; i++) { try { pc.layer(i).motionBlur = false; } catch (e0) {} }
  l.replaceSource(pc, false);
  anc(l).setValue([W2 + M, H2 + M]);
  pos(l).setValue([W2, H2]);
  l.motionBlur = false;
  return pc;
}

// A band's flight: a depth null (sceneDepth) whose depth follows the size the band is seen at. Its Slider "seen at" carries the band's scale keys,
// the same G5 keys as its ring's null in the disc comp, and the depth is worked out from it: (g + rest depth) / (seen at / 100) - g.
// So the band keeps its real size, flies along its line of sight from near the camera to its depth, and lands there on the approved frames.
// The expression only turns a keyed value into a distance; it makes no motion of its own.
function r05Flight(rig, band) {
  var b = R05_BANDS[band], z = R05_DEPTH[band], g = rig.g;
  var n = sceneDepth(rig, "R05 " + band + " band, in flight", z);
  fxp(n).addProperty("ADBE Slider Control").name = "seen at";
  new Tk().to(b.f0, b.s0).to(b.f1, 100, "G5").on(fxp(n).property("seen at").property(1));
  sceneDepthProp(n).expression = "var s = effect(\"seen at\")(1) / 100; (" + g + " + " + z + ") / s - " + g + ";";
  return n;
}

function animR05(c, L) {
  var NX = 331, NY = 1050, TIP = 550.11, TAIL = 1700.29;
  var A0 = 636, A1 = 680;   // the arrow's draw

  // ---------- li- opens the sentence: soft, a tiny rise, no scale ----------
  opIn(L["li-"], 624, 650, "G1");
  moveIn(L["li-"], 624, 656, 0, 12, "G1");
  evoIn(L["label li"], 634, {delay: 1.2, up: 30});
  evoIn(L["label for belongs to"], 641, {delay: 1.2, up: 30});

  // ---------- the arrow, right to left on G4 ----------
  // Only once the line is moving, and softly: on its own beside the lam it would read as a stray mark on the Arabic.
  reveal(L["arrow tail tick"], "bottom", 640, 648, "G1");
  opIn(L["arrow tail tick"], 640, 644, "G5");

  // Line and head run the same curve over the same frames. The wipe's edge sits within 3 px behind the head's point, inside the chevron's solid core, on every frame.
  var line = L["arrow line"];
  fxp(line).addProperty("ADBE Linear Wipe");
  fxp(line).property("ADBE Linear Wipe").property("ADBE Linear Wipe-0002").setValue(90);
  fxp(line).property("ADBE Linear Wipe").property("ADBE Linear Wipe-0003").setValue(0);
  new Tk().to(A0, 100).to(A1, 0.183, "G4").to(A1 + 3, 0, "G5").on(fxp(line).property("ADBE Linear Wipe").property("ADBE Linear Wipe-0001"));

  var head = L["arrow head"], hp = restPos(head);
  new Tk().to(A0, [hp[0] + (TAIL - TIP), hp[1]]).to(A1, hp, "G4").on(pos(head));
  opIn(head, 641, 648, "G5");   // comes up as it clears the tail tick

  // The head has its line behind it all the way across. The plate opens in the line only once the head is past, reading direction, and the label rises into it a touch late.
  reveal(L["arrow plate"], "right", 654, 664, "G5");
  evoIn(L["arrow plate label"], 657, {delay: 1.2, up: 18});

  // ---------- the Name: opacity only. Its glow takes the arrow's arrival ----------
  opIn(L["the Name"], 656, 684, "G5");
  sway(new Tk().to(658, 0).to(678, 38, "G5").to(710, 26, "G5"), 710, 818, 26, 2.4, 3).on(opa(L["Name glow"]));
  sway(new Tk().to(660, 0).to(684, 15, "G5").to(712, 10, "G5"), 712, 818, 10, 0.8, 6).on(opa(L["Name air"]));
  evoIn(L["label allah"], 682, {delay: 1.2, up: 30});

  // ---------- the field and its gauge fly in round the Name like a tunnel of rings, the biggest move, under the arrow's landing ----------
  // The gauge leads at 664, turning 50 degrees clockwise as it comes down from 130%; its gap comes down out of the fade and sits on the arrow as it lands at 747.
  // The inner band (140%), the arrowheads (150%) and the outer band (160%) follow 3 frames apart and land at 750, 753 and 756.
  // The halation is three files, one per band, each in a comp of its own riding with the strokes it is the light of, at their depth; at rest the three add up to the approved halation exactly.
  // The strokes keep out of the Name, the labels and the card text until 732 and let go by 740; their light lets go over 732-748 and also stays out of the LILLAHI plate.
  var FA = [224, 1450], GA = [332, 1050], i;
  var hal = L["field halation"], halNear = hal.duplicate(), halHeads = hal.duplicate();
  halNear.name = "field halation near"; halHeads.name = "field halation heads";
  r05Disc(c, hal, [{lo: "field_halation_far.png", at: FA, band: "outer", add: true, fade: true}], "halation_clearance_fb2_hole.png", R05_SIL, 732, 748);
  r05Disc(c, halNear, [{lo: "field_halation_near.png", at: FA, band: "inner", add: true, fade: true}], "halation_clearance_fb2_hole.png", R05_SIL, 732, 748);
  r05Disc(c, halHeads, [{lo: "field_halation_heads.png", at: FA, band: "heads", add: true, fade: true}], "halation_clearance_fb2_hole.png", R05_SIL, 732, 748);
  r05Disc(c, L["field far strokes"], [{lo: "field_far.png", hi: "field_far_2x.png", at: FA, hiAt: [1018, 774], band: "outer"}], "field_clearance_hole.png", R05_SIL, 732, 740);
  r05Disc(c, L["field near strokes"], [{lo: "field_near.png", hi: "field_near_2x.png", at: FA, hiAt: [1018, 828.5], band: "inner"}], "field_clearance_hole.png", R05_SIL, 732, 740);
  r05Disc(c, L["field arrowheads"], [{lo: "field_heads.png", hi: "field_heads_2x.png", at: FA, hiAt: [1018, 774], band: "heads"}], "field_clearance_hole.png", R05_SIL, 732, 740);
  var gauge = ["gauge inner line", "gauge ring", "gauge ticks"];
  for (i = 0; i < gauge.length; i++) {
    var gf = gauge[i].replace(/ /g, "_");
    r05Disc(c, L[gauge[i]], [{lo: gf + ".png", hi: gf + "_2x.png", at: GA, band: "gauge"}], "gauge_fade_matte.png", BlendingMode.STENCIL_ALPHA);
  }

  for (i = 0; i < gauge.length; i++) opIn(L[gauge[i]], 664, 664 + R05_FADE, "G5");
  sway(new Tk().to(667, 0).to(667 + R05_FADE, 100, "G5").to(752, 100, "G5"), 752, 818, 97.5, 2.5, 2).on(opa(L["field near strokes"]));   // the near strokes breathe once the disc is home
  opIn(L["field arrowheads"], 670, 670 + R05_FADE, "G5");
  opIn(L["field far strokes"], 673, 673 + R05_FADE, "G5");
  var breath = [[hal, "outer"], [halNear, "inner"], [halHeads, "heads"]];
  for (i = 0; i < breath.length; i++) {
    var bk = R05_BREATH[breath[i][1]], tk = new Tk().to(bk[0][0], bk[0][1]);
    for (var k = 1; k < bk.length; k++) tk.to(bk[k][0], bk[k][1], "G5");
    tk.on(opa(breath[i][0]));
  }

  // ---------- camera pass 3: the parts at their depths ----------
  var rig = sceneRig(c, "r05");
  var nf = sceneDepth(rig, "R05 field, deep", R05_DEPTH.field);
  sceneHost(L["field"], nf);
  scl(L["field"]).setValue([R05_FIELD_OVERSCAN, R05_FIELD_OVERSCAN, R05_FIELD_OVERSCAN]);
  var fl = {outer: r05Flight(rig, "outer"), heads: r05Flight(rig, "heads"), inner: r05Flight(rig, "inner"), gauge: r05Flight(rig, "gauge")};
  sceneHost(hal, fl.outer); sceneHost(halNear, fl.inner); sceneHost(halHeads, fl.heads);
  sceneHost(L["field far strokes"], fl.outer); sceneHost(L["field near strokes"], fl.inner); sceneHost(L["field arrowheads"], fl.heads);
  for (i = 0; i < gauge.length; i++) sceneHost(L[gauge[i]], fl.gauge);
  sceneFocus(rig, [[0, 0]]);   // on the Name's plane, held: li- is on from 624 and the Name from 656, and both must stay sharp
  // Half the shared lens here (400, not 800): at 800 the bands rest at 5-12 px and the flight scatters 16-31 px glowing discs between li- and the Name.
  // At 400 the gauge rests at about 6 px, the inner band 4, the outer 2.6, the field 8, and the flight starts at 15 px for the outer band, 8 for the arrowheads.
  rig.cam.property("ADBE Camera Options Group").property("ADBE Camera Aperture").setValue(R05_APERTURE);
  sceneFlat(rig);              // li-, the arrow and its plate, the Name with its glow and air, the labels: on the plane, as the card was
  // Classic 3D draws a run of 3D layers by depth. Three empty 2D layers keep the approved stack instead: the field under the light,
  // the gauge over the strokes' light, and the arrow, the Name and the labels over the gauge.
  camOrderBreak(c, L["field"]);
  camOrderBreak(c, L["field arrowheads"]);
  camOrderBreak(c, L["gauge ticks"]);
}
