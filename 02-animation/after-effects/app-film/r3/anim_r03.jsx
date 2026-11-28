// r03, the Highlight (voiceover only: "Moonapp Quran breaks it down."). The instrument builds under the verse on the black, then a slanted light sweeps in from the right: across word 1, a breath, across word 2, and stops on the 02/03 boundary.
// The shared verse, its rail, and the two hot plates that sit over the rail ("front edge", "rail light") are in the parent, on the same frames (r3_timeline.jsx). Everything leaves at the lift, when the verse flies up.
$.evalFile(new File("<project>"));
// The light's front across the frame, as a share of the width still hidden: to the left edge of word 1, on to the 02/03 boundary. Its own plates end at that boundary, so the wipe then runs on a little further, out of sight, to open the last of its soft edge.
function r3SweepKeys(delay) {
  var d = delay || 0;
  return new Tk().to(SWEEP0 + d, 100).to(SWEEP1 + d, vBox(IDS[0], ST.A)[0] / W * 100, "G5").to(SWEEP2 + d, vBox(IDS[1], ST.A)[0] / W * 100, "G5").to(SWEEP2 + d + 16, 50, "G5");
}
function animR03(c, L) {
  var i, n;
  // The navy comes up slowly under the hold's pure black.
  new Tk().to(306, 0).to(366, 100, "G5").on(opa(L["field"]));
  // The line the rail lies on, and each section's scale, draw as the rail does, right to left, and leave when the rail flies up.
  reveal(L["rail extension"], "right", 304, 346, "G5");
  new Tk().to(403, 100).to(423, 0, "G5").on(opa(L["rail extension"]));
  var scales = [[306, 326], [312, 332], [318, 338], [322, 346]], scalesOff = [401, 399, 402, 398];
  for (n = 1; n <= 4; n++) {
    reveal(L["rail scale 0" + n], "right", scales[n - 1][0], scales[n - 1][1], "G5");
    new Tk().to(scalesOff[n - 1], 100).to(scalesOff[n - 1] + 18, 0, "G5").on(opa(L["rail scale 0" + n]));
  }
  // The walls drop from the rail, uneven, and take themselves back up when the verse lifts. The wipe's top side goes last either way.
  var drop = {"01 right": 312, "01 left": 316, "02 right": 322, "02 left": 325, "03 right": 330, "03 left": 332, "04 right": 337, "04 left": 340};
  var back = {"01 right": 398, "01 left": 400, "02 right": 401, "02 left": 403, "03 right": 399, "03 left": 402, "04 right": 400, "04 left": 398};
  for (var w in drop) wipeKeys(L["wall " + w], "top", 0, new Tk().to(drop[w], 100).to(drop[w] + 40, 0, "G6").to(back[w], 0).to(back[w] + 24, 100, "G1"));
  // The light, one front across all its plates, the fainter ones a touch behind.
  wipeKeys(L["shaft volume"], "right", 160, r3SweepKeys(0));
  wipeKeys(L["halation"], "right", 200, r3SweepKeys(1));
  wipeKeys(L["walls lit"], "right", 60, r3SweepKeys(2));
  wipeKeys(L["rail scale lit"], "right", 40, r3SweepKeys(1));
  wipeKeys(L["wall scales lit"], "right", 80, r3SweepKeys(4));
  wipeKeys(L["scale echoes lit"], "right", 120, r3SweepKeys(6));
  // It leaves when the verse does: the picture goes dark before the next card's wipe reaches it.
  var dark = ["shaft volume", "halation", "walls lit", "rail scale lit", "wall scales lit", "scale echoes lit"];
  var off = [404, 400, 402, 402, 400, 398];
  for (i = 0; i < dark.length; i++) new Tk().to(off[i], 100).to(off[i] + 26, 0, "G5").on(opa(L[dark[i]]));
  // The client's reviewer took "Moonapp Quran breaks it down." off this card: the voiceover says it, the picture doesn't.
  L["sentence 1"].remove();
  L["sentence 2"].remove();
  // The section numbers are there first, right to left, so the walls drop to numbers already waiting, and they have their three seconds. The next card's wipe covers them before they'd leave.
  var at = [316, 319, 322, 325];
  for (n = 1; n <= 4; n++) {
    var lead = L["foot leader 0" + n], lab = L["foot label 0" + n];
    wipeKeys(lead, "right", 0, new Tk().to(at[n - 1] - 4, 100).to(at[n - 1] + 10, 0, "G1"));
    new Tk().to(419 + n, restOp(lead)).to(433 + n, 0, "G5").on(opa(lead));
    evoIn(lab, at[n - 1], {delay: 0, up: 24});
    new Tk().to(419 + n, restOp(lab)).to(433 + n, 0, "G5").on(opa(lab));
  }
  // 01 and 02 are gold in the frame, but they wait in the slate of 03 and 04 and warm as the light's front reaches them. At rest the fill is their own gold.
  var warm = {1: 336, 2: 361};
  for (n in warm) {
    var lb = L["foot label 0" + n];
    fxp(lb).addProperty("ADBE Fill");
    new Tk().to(warm[n], hex("#99A1AE")).to(warm[n] + 10, hex("#F5C873"), "G5").on(fxp(lb).property("ADBE Fill").property("ADBE Fill-0002"));
  }
}
