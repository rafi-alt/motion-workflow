// r08, Together: "Word by word, the meaning comes alive." The verse opens out to the full width, each word lights in turn right to left, and under each one its picture comes back.
// The shared verse and rail are in the parent. The walls and scales hang from the rail, so they follow it down as it lands (r3_timeline.jsx). The user's gold flood takes this scene out, over the cut.
$.evalFile(new File("<project>"));
function animR08(c, L) {
  var n;
  reveal(L["rail extension"], "right", 1114, 1148, "G5");
  var scales = [[1118, 1138], [1124, 1142], [1128, 1146], [1132, 1152]];
  for (n = 1; n <= 4; n++) reveal(L["rail scale 0" + n], "right", scales[n - 1][0], scales[n - 1][1], "G5");
  var drop = {"01 right": 1120, "01 left": 1124, "02 right": 1128, "02 left": 1130, "03 right": 1134, "03 left": 1136, "04 right": 1140, "04 left": 1143};
  for (var w in drop) reveal(L["wall " + w], "top", drop[w], drop[w] + 34, "G6");
  // Each word's own picture comes back under it, from the rail down, as its glow arrives. They read right to left, and each sinks into the dark on its own.
  var col = [[1128, 1166], [1136, 1170], [1142, 1180], [1148, 1192]];
  for (n = 1; n <= 4; n++) {
    var l = L["column 0" + n], p = restPos(l), a = col[n - 1][0], b = col[n - 1][1];
    // The plates are full-frame and the ink only fills the middle, so the graph is spent on the part of the wipe that crosses the ink, and the rest clears out of sight.
    wipeKeys(l, "top", 120, new Tk().to(a, 71).to(b, 37, "G5").to(b + 12, 0, "G5"));
    new Tk().to(a, [p[0], p[1] - 12]).to(b + 6, p, "G5").on(pos(l));
    // Once they're in, they breathe, each on its own beat.
    sway(new Tk().to(b + 10, 100), b + 10, T6, 97.5, 2.5, n * 2 + 1).to(T6 + 4, 100, "G5").on(opa(l));
  }
  var gl = [1138, 1146, 1152, 1160];
  for (n = 1; n <= 4; n++) evoIn(L["gloss " + n], gl[n - 1], {stagger: 5, up: 30});
  // The sentence waits for the first column, and still lands early enough to read for three seconds before the flood.
  evoIn(L["translation 1"], 1150, {stagger: 10});
  evoIn(L["translation 2"], 1160, {stagger: 10});
  evoIn(L["citation"], 1168, {stagger: 3, up: 30});
  // The light the film goes out on, behind the text, at the centre of the user's flood. It adds onto the near-black, so it goes through amber into gold, never through grey, and the columns stay lit under it. A trace comes up first, then it builds on graph 1, into the cut.
  var pl = shapeL(c, "push light", 1024, 800), plg = grp(pl, "light"); ell(plg, 1800); fill(plg, GLOW3); blur(pl, 1100); pl.blendingMode = BlendingMode.ADD;
  pl.moveAfter(L["gloss 1"]);
  new Tk().to(T6 - 50, 0).to(T6 - 22, 2.5, "G5").to(T6 - 18, 2.5).to(T6 - 1, 100, "B1").on(opa(pl));
  pl.inPoint = (T6 - 51) / FPS;
}
