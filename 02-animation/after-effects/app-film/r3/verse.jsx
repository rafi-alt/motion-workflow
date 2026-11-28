// The parent of the verse breakdown. It holds everything that outlives a scene: the one verse, the one rail and their labels, the kicker, each card's text, and the scene pictures wiping in right to left under them.
// All in film frames. The verse's stages are in r3_timeline.jsx.
$.evalFile(new File(S + "r3/camera_rig.jsx"));
var GOLD3 = hex("#F5C873"), CREAM3 = hex("#F3ECDD"), HAIR3 = hex("#AEB4BE"), GLOW3 = hex("#FFB336"), AIR3 = hex("#5B95E8"), FLOOD3 = hex("#FFC53D"), WARM3 = hex("#6B3F0C");

function entryOf(frame, name) { var l = R3L[frame]; for (var i = 0; i < l.length; i++) if (l[i].name == name) return l[i]; throw new Error("no " + name + " in " + frame); }
function clone(o) { var r = {}; for (var k in o) r[k] = o[k]; return r; }
function named(frame, name, as) { var e = clone(entryOf(frame, name)); e.name = as || name; return e; }

// ---------- the verse: for each word its air and glow, the plate's colour for the handover, cream, and gold over it ----------
function vLetters(c, id, name, col, sw) {
  var d = ARABIC.verse[id], l = shapeL(c, name, d.cx, d.cy), g = grp(l, "letters");
  addContours(g, d.c);
  fill(g, col);
  stroke(g, col, sw);
  return l;
}
function buildWord(c, n, id) {
  var d = ARABIC.verse[id], tag = n == 5 ? "marker" : "word " + n;
  var air = vLetters(c, id, tag + " air", AIR3, 3 / ST.A.s); blur(air, 70 * R3_BLUR_K); air.blendingMode = BlendingMode.ADD; opa(air).setValue(0);
  var glow = vLetters(c, id, tag + " glow", GLOW3, 2 / ST.A.s); blur(glow, 22 * R3_BLUR_K); glow.blendingMode = BlendingMode.ADD; opa(glow).setValue(0);
  var plate = vLetters(c, id, tag + " plate colour", C.platePaper, d.stroke);
  var base = vLetters(c, id, tag, CREAM3, 1 / ST.A.s); opa(base).setValue(0);
  var kids = [air, glow, plate], o = {base: base, air: air, glow: glow, plate: plate}, i;
  if (n < 5) { o.gold = vLetters(c, id, tag + " gold", GOLD3, 1 / ST.A.s); kids.push(o.gold); }
  for (i = 0; i < kids.length; i++) { kids[i].parent = base; pos(kids[i]).setValue([0, 0]); setS(kids[i], 100); }
  // Grow, lift and open out on the one layer, in stages; the rest follow as children.
  var k = RTL[n - 1], q = RTL_LIFT[n - 1], P = ST.P, A = ST.A, K = ST.C, T = ST.T;
  new Tk().to(GROW0 + k, vPos(id, P)).to(GROW1 + k, vPos(id, A), "B3").to(LIFT0, vPos(id, A)).to(LIFT1 + q, vPos(id, K), "G5").to(WIDE0 + k, vPos(id, K)).to(WIDE1 + k, vPos(id, T), "B3").on(pos(base));   // Together's push into the cut is the camera's now
  new Tk().to(GROW0 + k, S3(100)).to(GROW1 + k, S3(A.s * 100), "B3").to(LIFT0, S3(A.s * 100)).to(LIFT1 + q, S3(K.s * 100), "G5").to(WIDE0 + k, S3(K.s * 100)).to(WIDE1 + k, S3(T.s * 100), "B3").on(scl(base));
  // The frames hold the letters' stroke at one canvas pixel, and their glows' at two and three, whatever the size.
  var thin = function (v) { return new Tk().to(LIFT0, v / A.s).to(LIFT1 + q, v / K.s, "G5").to(WIDE0 + k, v / K.s).to(WIDE1 + k, v / T.s, "B3"); };
  thin(1).on(strokeW(base));
  thin(3).on(strokeW(air));
  thin(2).on(strokeW(glow));
  if (o.gold) thin(1).on(strokeW(o.gold));
  // The plate's letters are puffed by the 3D extrude: that weight eases off as the verse grows.
  new Tk().to(GROW0 + k, d.stroke).to(GROW1 + k, 1 / A.s, "B3").on(strokeW(plate));
  return o;
}
// The gold comes into a word from its right, in reading order: a soft-edged mask whose left side runs across it. keys: [frame, where the left side is in the word's own units, curve]. Past the word's left edge is LEFT, past its right is RIGHT.
function goldMask(l, id, keys) {
  var d = ARABIC.verse[id], hh = d.h / 2 + 60;
  var rect = function (x0) { var s = new Shape(), r = Math.max(d.w / 2 + 110, x0 + 40); s.vertices = [[x0, -hh], [r, -hh], [r, hh], [x0, hh]]; s.closed = true; return s; };
  var m = l.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
  m.property("ADBE Mask Feather").setValue([36, 36]);
  var tk = new Tk();
  for (var i = 0; i < keys.length; i++) tk.to(keys[i][0], rect(keys[i][1]), keys[i][2]);
  tk.on(l.property("ADBE Mask Parade").property(1).property("ADBE Mask Shape"));
}
function past(id) { return ARABIC.verse[id].w / 2 + 70; }
// Where the light's front is in a word's own units, on the Highlight.
function frontOn(id, x) { return (x - vPos(id, ST.A)[0]) / ST.A.s; }

// A slow uneven breath round a value, between two frames, returning to it.
function breathe(tk, f0, f1, v, amp, seed) { return sway(tk, f0, f1 - 34, v, amp, seed).to(f1, v, "G5"); }

function animWords(W5) {
  var w1 = W5[0], w2 = W5[1], w3 = W5[2], w4 = W5[3], m = W5[4];
  var x1 = vBox(IDS[0], ST.A)[0], xf = vBox(IDS[1], ST.A)[0], pm1 = past(IDS[0]), pm2 = past(IDS[1]), pm3 = past(IDS[2]), pm4 = past(IDS[3]);
  // --- the plate's colour hands over: to gold as the light crosses words 1 and 2, to the waiting dim on the rest ---
  var meltIn = function () { return new Tk().to(AT_HAND, 0).to(AT_HAND1, 100, "G5"); };
  meltIn().to(SWEEP1 + 2, 100).to(SWEEP1 + 8, 0, "G5").on(opa(w1.plate));
  meltIn().to(SWEEP2 + 2, 100).to(SWEEP2 + 8, 0, "G5").on(opa(w2.plate));
  meltIn().to(360, 100).to(384, 0, "G5").on(opa(w3.plate));
  meltIn().to(364, 100).to(386, 0, "G5").on(opa(w4.plate));
  meltIn().to(368, 100).to(388, 0, "G5").on(opa(m.plate));
  w1.plate.outPoint = (SWEEP1 + 10) / FPS; w2.plate.outPoint = (SWEEP2 + 10) / FPS; w3.plate.outPoint = 386 / FPS; w4.plate.outPoint = 388 / FPS; m.plate.outPoint = 390 / FPS;
  // --- cream: nothing until a word has handed over, then its waiting dim, then full once its gold has passed ---
  new Tk().to(T2 - 2, 0).to(T2 + 6, 100, "G5").on(opa(w1.base));
  new Tk().to(LIFT0 + 1, 0).to(LIFT0 + 26, 42, "G5").to(T2 + 12, 42).to(T2 + 18, 100, "G5").on(opa(w2.base));
  new Tk().to(360, 0).to(384, 62, "G5").to(LIFT0 + 2, 62).to(LIFT0 + 26, 42, "G5").to(T3 + 12, 42).to(T3 + 18, 100, "G5").on(opa(w3.base));
  new Tk().to(364, 0).to(386, 62, "G5").to(LIFT0 + 3, 62).to(LIFT0 + 26, 42, "G5").to(T4 + 12, 42).to(T4 + 18, 100, "G5").on(opa(w4.base));
  new Tk().to(368, 0).to(388, 62, "G5").to(LIFT0 + 3, 62).to(LIFT0 + 26, 42, "G5").to(WIDE0 + 6, 42).to(WIDE0 + 26, 80, "G5").on(opa(m.base));
  // --- gold: on the Highlight it follows the light's front exactly, on the cards it runs across its own word. It leaves as a fade ---
  goldMask(w1.gold, IDS[0], [[SWEEP0, frontOn(IDS[0], W)], [SWEEP1, frontOn(IDS[0], x1), "G5"], [SWEEP1 + 8, -pm1, "G5"]]);
  new Tk().to(T2 - 2, 100).to(T2 + 10, 0, "G5").on(opa(w1.gold));
  goldMask(w2.gold, IDS[1], [[SWEEP1, frontOn(IDS[1], x1)], [SWEEP2, frontOn(IDS[1], xf), "G5"], [SWEEP2 + 8, -pm2, "G5"], [LIFT1 + 2, -pm2], [LIFT1 + 4, pm2, "G5"], [T2 + 2, pm2], [T2 + 16, -pm2, "G5"]]);
  new Tk().to(LIFT0 + 1, 100).to(LIFT0 + 24, 0, "G5").to(T2, 0).to(T2 + 2, 100, "G5").to(T3 - 2, 100).to(T3 + 10, 0, "G5").on(opa(w2.gold));
  goldMask(w3.gold, IDS[2], [[T3 + 2, pm3], [T3 + 16, -pm3, "G5"]]);
  new Tk().to(T4 - 2, 100).to(T4 + 10, 0, "G5").on(opa(w3.gold));
  goldMask(w4.gold, IDS[3], [[T4 + 2, pm4], [T4 + 16, -pm4, "G5"]]);
  new Tk().to(WIDE0 + 2, 100).to(WIDE0 + 16, 0, "G5").on(opa(w4.gold));
  // --- the glow: rises as the gold arrives with a small overshoot, breathes while the word is current. On Together the whole verse lights in a wave right to left, at the frame's lower level ---
  var G = 50, Ar = 14, TG = 50 * 0.62, TA = 14 * 0.62;
  var wave = [WIDE0 + 14, WIDE0 + 24, WIDE0 + 34, WIDE0 + 44, WIDE0 + 52];
  var glowTrack = function (a, seed) {
    // a: the frames it's current over [in, settled, out]
    var tk = new Tk().to(a[0], 0).to(a[1], G * 1.14, "G5").to(a[1] + 18, G, "G5");
    breathe(tk, a[1] + 18, a[2], G, 3, seed).to(a[2] + 14, 0, "G5");
    return tk;
  };
  var airTrack = function (a) { return new Tk().to(a[0], 0).to(a[1] + 8, Ar, "G5").to(a[2], Ar).to(a[2] + 14, 0, "G5"); };
  // rd: on the hold the verse is read once more, right to left, each word's glow rising to its own card's level in turn and back, unevenly, as a voice would.
  var READ = [1204, 1216, 1224, 1236];
  var tail = function (tk, f, lvl, seed, rd) {
    tk.to(f, 0).to(f + 16, lvl * 1.1, "G5").to(f + 30, lvl, "G5");
    if (rd) return breathe(tk, f + 30, rd, lvl, lvl * 0.05, seed).to(rd + 11, G, "G5").to(rd + 22, lvl, "G5");
    breathe(tk, f + 30, T6 - 2, lvl, lvl * 0.05, seed);
    return tk;
  };
  tail(glowTrack([SWEEP0 + 8, SWEEP1 + 2, T2 - 2], 1), wave[0], TG, 2, READ[0]).on(opa(w1.glow));
  tail(airTrack([SWEEP0 + 8, SWEEP1 + 2, T2 - 2]), wave[0], TA, 3).on(opa(w1.air));
  // word 2 is lit twice before Together: on the Highlight and on its own card
  var g2 = new Tk().to(SWEEP1 + 4, 0).to(SWEEP2 + 2, G * 1.14, "G5").to(SWEEP2 + 18, G, "G5").to(LIFT0, G).to(LIFT0 + 22, 0, "G5").to(T2 + 4, 0).to(T2 + 18, G * 1.14, "G5").to(T2 + 36, G, "G5");
  breathe(g2, T2 + 36, T3 - 2, G, 3, 4).to(T3 + 12, 0, "G5");
  tail(g2, wave[1], TG, 5, READ[1]).on(opa(w2.glow));
  tail(new Tk().to(SWEEP1 + 4, 0).to(SWEEP2 + 8, Ar, "G5").to(LIFT0, Ar).to(LIFT0 + 22, 0, "G5").to(T2 + 4, 0).to(T2 + 26, Ar, "G5").to(T3 - 2, Ar).to(T3 + 12, 0, "G5"), wave[1], TA, 6).on(opa(w2.air));
  tail(glowTrack([T3 + 4, T3 + 18, T4 - 2], 7), wave[2], TG, 8, READ[2]).on(opa(w3.glow));
  tail(airTrack([T3 + 4, T3 + 18, T4 - 2]), wave[2], TA, 9).on(opa(w3.air));
  tail(glowTrack([T4 + 4, T4 + 18, WIDE0 + 2], 10), wave[3], TG, 11, READ[3]).on(opa(w4.glow));
  tail(airTrack([T4 + 4, T4 + 18, WIDE0 + 2]), wave[3], TA, 12).on(opa(w4.air));
  tail(new Tk().to(wave[4] - 1, 0), wave[4], TG * 0.45, 13).on(opa(m.glow));
  tail(new Tk().to(wave[4] - 1, 0), wave[4], TA * 0.45, 14).on(opa(m.air));
}

// ---------- the rail: one segment per word, one object from the Highlight through Together ----------
function railStrokeOn(g, col, w) {
  var s = stroke(g, col, w);
  s.property("ADBE Vector Stroke Line Cap").setValue(1);
  return s;
}
function railShapes(id, st, k) {
  var b = vBox(id, st, k), y = st.rail;
  var mk = function (a, c) { var s = new Shape(); s.vertices = [a, c]; s.closed = false; return s; };
  return {line: mk([b[1], y], [b[0], y]), r: mk([b[1], y - 12], [b[1], y + 12]), l: mk([b[0], y - 12], [b[0], y + 12])};
}
function buildRailSeg(c, name, n, col, w) {
  var id = IDS[n], l = shapeL(c, name, 0, 0), sh = railShapes(id, ST.A);
  var gl = grp(l, "line");
  vecs(gl).addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape").setValue(sh.line);
  vecs(gl).addProperty("ADBE Vector Filter - Trim");
  railStrokeOn(gl, col, w);
  var gt = grp(l, "ticks");
  vecs(gt).addProperty("ADBE Vector Shape - Group").name = "tick right";
  vecs(gt).property("tick right").property("ADBE Vector Shape").setValue(sh.r);
  vecs(gt).addProperty("ADBE Vector Shape - Group").name = "tick left";
  vecs(gt).property("tick left").property("ADBE Vector Shape").setValue(sh.l);
  railStrokeOn(gt, col, 3);
  // The rail travels with its word through each stage.
  var k = RTL[n], q = RTL_LIFT[n], T = ST.T;
  var track = function (key) {
    return new Tk().to(LIFT0, railShapes(id, ST.A)[key]).to(LIFT1 + q, railShapes(id, ST.C)[key], "G5").to(WIDE0 + k, railShapes(id, ST.C)[key]).to(WIDE1 + k, railShapes(id, T)[key], "B3");
  };
  track("line").on(railProp(l, "line"));
  track("r").on(railProp(l, "tick right"));
  track("l").on(railProp(l, "tick left"));
  // Into the cut it goes with the verse, as one: the camera carries both.
  return l;
}
function railProp(l, which) {
  var root = l.property("ADBE Root Vectors Group");
  if (which == "line") return vecs(root.property("line")).property("ADBE Vector Shape - Group").property("ADBE Vector Shape");
  return vecs(root.property("ticks")).property(which).property("ADBE Vector Shape");
}
function railTrim(l, which) { return vecs(l.property("ADBE Root Vectors Group").property("line")).property("ADBE Vector Filter - Trim").property(which == "start" ? "ADBE Vector Trim Start" : "ADBE Vector Trim End"); }
function railStroke(l, g) { return vecs(l.property("ADBE Root Vectors Group").property(g)).property("ADBE Vector Graphic - Stroke"); }
function railTickOp(l) { return railStroke(l, "ticks").property("ADBE Vector Stroke Opacity"); }
// On the Highlight the rail's gold comes with the light: a mask whose left side is the light's front, in canvas units, as this layer's shapes are.
function frontMask(l, keys) {
  var rectAt = function (x0) { var s = new Shape(); s.vertices = [[x0, -80], [2200, -80], [2200, 1620], [x0, 1620]]; s.closed = true; return s; };
  l.property("ADBE Mask Parade").addProperty("ADBE Mask Atom").property("ADBE Mask Feather").setValue([6, 6]);
  var tk = new Tk();
  for (var i = 0; i < keys.length; i++) tk.to(keys[i][0], rectAt(keys[i][1]), keys[i][2]);
  tk.on(l.property("ADBE Mask Parade").property(1).property("ADBE Mask Shape"));
}

function animRail(R, Gd) {
  var i, n = R.length, drawn = [[300, 322], [306, 326], [312, 332], [316, 336]];
  for (i = 0; i < n; i++) {
    // Each segment draws right to left on the black as the verse finishes growing, its end ticks a beat after.
    new Tk().to(drawn[i][0], 0).to(drawn[i][1], 100, "G5").on(railTrim(R[i], "end"));
    new Tk().to(drawn[i][0] + 2, 0).to(drawn[i][0] + 8, 100, "G1").on(railTickOp(R[i]));
  }
  // Waiting is hairline at 38%, done is cream at 80%. A segment turns done as its gold moves on, and on Together they all are.
  var turn = [T2 + 6, T3 + 6, T4 + 6, WIDE0 + 8];
  for (i = 0; i < n; i++) {
    new Tk().to(turn[i], HAIR3).to(turn[i] + 14, CREAM3, "G5").on(railStroke(R[i], "line").property("ADBE Vector Stroke Color"));
    new Tk().to(turn[i], HAIR3).to(turn[i] + 14, CREAM3, "G5").on(railStroke(R[i], "ticks").property("ADBE Vector Stroke Color"));
    new Tk().to(turn[i], 38).to(turn[i] + 14, 80, "G5").on(opa(R[i]));
  }
  // Gold on the rail fills a segment from the right and empties it toward the next word, so it travels in reading order.
  var x1 = vBox(IDS[0], ST.A)[0], xf = vBox(IDS[1], ST.A)[0];
  frontMask(Gd[0], [[SWEEP0, W], [SWEEP1, x1, "G5"], [SWEEP1 + 2, 0, "G5"]]);
  frontMask(Gd[1], [[SWEEP1, x1], [SWEEP2, xf, "G5"], [SWEEP2 + 2, 0, "G5"]]);
  // word 1: full under the mask, leaves on T2
  railTrim(Gd[0], "end").setValue(100);
  new Tk().to(T2 - 2, 0).to(T2 + 10, 100, "G5").on(railTrim(Gd[0], "start"));
  new Tk().to(T2 + 2, 100).to(T2 + 10, 0, "G5").on(railTickOp(Gd[0]));
  // word 2: full under the mask, emptied before the lift lands, filled again on its card
  new Tk().to(LIFT0 + 2, 100).to(LIFT0 + 20, 0, "G5").to(T2 + 3, 0).to(T2 + 16, 100, "G5").on(railTrim(Gd[1], "end"));
  new Tk().to(T3 - 2, 0).to(T3 + 10, 100, "G5").on(railTrim(Gd[1], "start"));
  new Tk().to(LIFT0 + 2, 100).to(LIFT0 + 20, 0, "G5").to(T2 + 3, 0).to(T2 + 8, 100, "G1").to(T3 + 2, 100).to(T3 + 10, 0, "G5").on(railTickOp(Gd[1]));
  // words 3 and 4: only ever on their own cards
  new Tk().to(T3 + 3, 0).to(T3 + 16, 100, "G5").on(railTrim(Gd[2], "end"));
  new Tk().to(T4 - 2, 0).to(T4 + 10, 100, "G5").on(railTrim(Gd[2], "start"));
  new Tk().to(T3 + 3, 0).to(T3 + 8, 100, "G1").to(T4 + 2, 100).to(T4 + 10, 0, "G5").on(railTickOp(Gd[2]));
  new Tk().to(T4 + 3, 0).to(T4 + 16, 100, "G5").on(railTrim(Gd[3], "end"));
  new Tk().to(WIDE0 + 2, 0).to(WIDE0 + 14, 100, "G5").on(railTrim(Gd[3], "start"));
  new Tk().to(T4 + 3, 0).to(T4 + 8, 100, "G1").to(WIDE0 + 4, 100).to(WIDE0 + 14, 0, "G5").on(railTickOp(Gd[3]));
}

// ---------- the labels under the rail, the kicker ----------
function small(c, frame, name, as) { return r3Text(c, named(frame, name, as)); }
function buildLabels(c) {
  // On each card the current word's label is its name in gold, words already read are their number in cream, the rest their number in slate. The frames hold all three looks.
  var frames = ["r04", "r05", "r06", "r07"], L = [], i;
  for (i = 1; i <= 4; i++) {
    var o = {name: small(c, frames[i - 1], "rail label " + i, "label " + i + " name")};
    if (i > 1) o.wait = small(c, "r04", "rail label " + i, "label " + i + " waiting");
    if (i < 4) o.done = small(c, frames[i], "rail label " + i, "label " + i + " done");
    L.push(o);
  }
  return L;
}
function animLabels(L) {
  var UP = {stagger: 2, up: 24}, OUT = 16, i;
  evoIn(L[0].name, 440, UP);
  evoIn(L[1].wait, 446, {delay: 0, up: 24});
  evoIn(L[2].wait, 450, {delay: 0, up: 24});
  evoIn(L[3].wait, 455, {delay: 0, up: 24});
  var at = [T2, T3, T4];
  for (i = 0; i < 3; i++) {
    var T = at[i];
    evoOut(L[i].name, T - 2, OUT);
    evoOut(L[i + 1].wait, T - 2, OUT);
    evoIn(L[i].done, T + 8, {delay: 0, up: 24});
    evoIn(L[i + 1].name, T + 6, UP);
    span(L[i].name, 436, T + 22); span(L[i + 1].wait, 444, T + 22);
  }
  // All of them step aside for Together.
  for (i = 0; i < 3; i++) { evoOut(L[i].done, WIDE0 - 4 + i, OUT); span(L[i].done, at[i], WIDE0 + 20); }
  evoOut(L[3].name, WIDE0 - 4, OUT); span(L[3].name, T4, WIDE0 + 20);
}
function buildKicker(c) {
  var e = named("r04", "kicker"), ADV = (0.6 + 0.16) * 34, K = {}, i;
  K.dash = r3Plate(c, named("r04", "kicker dash"));
  var part = function (s, chars, name) { var o = clone(e); o.runs = [[s, e.runs[0][1]]]; o.x = e.x + chars * ADV; o.name = name; return r3Text(c, o); };
  K.word = part("WORD", 0, "kicker WORD");
  K.of = part("OF 4", 7, "kicker OF 4");
  K.by = part("BY WORD", 5, "kicker BY WORD");
  K.n = [];
  for (i = 1; i <= 4; i++) K.n.push(part(String(i), 5, "kicker " + i));
  return K;
}
function animKicker(K) {
  reveal(K.dash, "left", 424, 440, "G5");
  evoIn(K.word, 426, {delay: 0, up: 24});
  evoIn(K.n[0], 431, {delay: 0, up: 24});
  evoIn(K.of, 433, {stagger: 2, up: 24});
  var at = [T2, T3, T4], i;
  for (i = 0; i < 3; i++) {
    evoOut(K.n[i], at[i] - 2, 16); span(K.n[i], i ? at[i - 1] : 428, at[i] + 22);
    evoIn(K.n[i + 1], at[i] + 4, {delay: 0, up: 24});
  }
  evoOut(K.n[3], WIDE0 - 4, 16); span(K.n[3], T4, WIDE0 + 20);
  evoOut(K.of, WIDE0 - 4, 16); span(K.of, 430, WIDE0 + 20);
  evoIn(K.by, WIDE0 + 8, {stagger: 3, up: 24});
}

// ---------- each card's own text, in its own comp ----------
var CARD_RE = /^(meaning|note \d|root label|chip:\d\.\d)$/;
function textComp(name, frame, t) {
  var c = r3Frame(name, frame, R3_LEN, R3.scenes, function (e) { return CARD_RE.test(e.name); });
  var L = R3.lastLayers;
  evoIn(L["meaning"], t.meaning, {stagger: 8});
  evoOut(L["meaning"], t.out);
  evoIn(L["note 1"], t.note1, {stagger: 10});
  evoOut(L["note 1"], t.out + 2);
  evoIn(L["note 2"], t.note2, {stagger: 10});
  evoOut(L["note 2"], t.out + 3);
  if (L["root label"]) {
    evoIn(L["root label"], t.root, {stagger: 3, up: 30});
    evoOut(L["root label"], t.out + 1);
    // The root's letters come in right to left, the way they read: a plain rise and fade, nothing done to the letters themselves.
    var chips = [], k;
    for (k in L) if (/^chip:/.test(k)) chips.push(L[k]);
    chips.sort(function (a, b) { return pos(b).value[0] - pos(a).value[0]; });
    var gaps = [4, 9, 12];
    for (var i = 0; i < chips.length; i++) {
      var l = chips[i], p = restPos(l), v = restOp(l), f = t.root + gaps[i];
      new Tk().to(f, [p[0], p[1] + 16]).to(f + 18, p, "G1").to(t.out + 1, p).to(t.out + 22, [p[0], p[1] - 59], "G1").on(pos(l));
      new Tk().to(f, 0).to(f + 12, v, "G1").to(t.out + 1, v).to(t.out + 22, 0, "G1").on(opa(l));
    }
  }
  return c;
}

// ---------- the parent ----------
function layerIn(c, comp, a, b) { var l = c.layers.add(comp); l.name = comp.name; l.startTime = 0; l.inPoint = a / FPS; l.outPoint = b / FPS; return l; }
function buildVerseComp(pics) {
  var c = mkComp("R3 Verse", R3_LEN / FPS, R3.film, C.black), i;
  c.workAreaStart = AT_HAND / FPS; c.workAreaDuration = (T6 - AT_HAND) / FPS;
  var black = c.layers.addSolid([0, 0, 0], "black under the verse", W, H, 1, R3_LEN / FPS);
  black.inPoint = AT_HAND1 / FPS; black.outPoint = T6 / FPS;
  // Only once the vector letters are fully on over the plate's, so the letters never dip.
  new Tk().to(AT_HAND1, 0).to(AT_HAND2, 100, "G5").on(opa(black));
  // The pictures, each wiping in right to left over the last, each placed in the camera's space (camera_rig.jsx).
  var P = [
    {c: pics.r03, a: AT_HAND1, b: 446, key: "r03"},
    {c: pics.r04, a: 412, b: 640, w: [412, 444], key: "r04"},
    {c: pics.r05, a: 596, b: 800, w: [596, 636], ease: "G5", key: "r05"},               // slower, so its lights go out in reading order
    {c: pics.r06, a: 764, b: 964, w: [764, 798], key: "r06"},
    {c: pics.r07, a: 928, b: 1140, w: [928, 962], key: "r07"},
    {c: pics.r08, a: 1104, b: T6, w: [1104, 1138], key: "r08"}
  ];
  var inSpace = [];
  for (i = 0; i < P.length; i++) {
    var e = P[i], l = layerIn(c, e.c, e.a, e.b);
    camPicture(c, l, e.key);
    if (e.w) reveal(l, "right", e.w[0], e.w[1], e.ease || "G4", 700);
    inSpace.push(l);
  }
  // Each card's text.
  var times = [
    {name: "R04 text", frame: "r04", a: 424, b: 620, t: {meaning: 428, note1: 440, note2: 448, root: 456, out: 594}},
    {name: "R05 text", frame: "r05", a: 608, b: 788, t: {meaning: 612, note1: 624, note2: 632, out: 762}},
    {name: "R06 text", frame: "r06", a: 776, b: 952, t: {meaning: 780, note1: 792, note2: 800, root: 808, out: 926}},
    {name: "R07 text", frame: "r07", a: 940, b: 1126, t: {meaning: 954, note1: 965, note2: 973, root: 980, out: 1100}}     // later than the others: this wipe has the last card's ruler to clear from behind its first words
  ];
  for (i = 0; i < times.length; i++) inSpace.push(camCardText(c, layerIn(c, textComp(times[i].name, times[i].frame, times[i].t), times[i].a, times[i].b), times[i].frame));
  // The rail, under the verse.
  var R = [], Gd = [];
  for (i = 0; i < 4; i++) {
    R.push(buildRailSeg(c, "rail " + (i + 1), i, HAIR3, 3));
    opa(R[i]).setValue(38);
  }
  for (i = 0; i < 4; i++) Gd.push(buildRailSeg(c, "rail " + (i + 1) + " gold", i, GOLD3, 5));
  // Set after the segments exist: adding a sibling drops references.
  for (i = 0; i < 4; i++) { railTrim(R[i], "end").setValue(100); railTrim(Gd[i], "end").setValue(0); railTrim(Gd[i], "start").setValue(0); }
  animRail(R, Gd);
  var labels = buildLabels(c); animLabels(labels);
  var kick = buildKicker(c); animKicker(kick);
  // The verse.
  var W5 = [];
  for (i = 0; i < 5; i++) W5.push(buildWord(c, i + 1, IDS[i]));
  animWords(W5);
  // The Highlight's two hot plates sit over the rail and travel with the light. They go before the next card comes.
  var edge = r3Plate(c, named("r03", "front edge")), rl = r3Plate(c, named("r03", "rail light"));
  var xf = vBox(IDS[1], ST.A)[0], x1 = vBox(IDS[0], ST.A)[0], ep = restPos(edge);
  new Tk().to(SWEEP0, [ep[0] + W - xf, ep[1]]).to(SWEEP1, [ep[0] + x1 - xf, ep[1]], "G5").to(SWEEP2, ep, "G5").on(pos(edge));
  new Tk().to(SWEEP0, 0).to(SWEEP0 + 8, 100, "G1").to(LIFT0 - 2, 100).to(LIFT0 + 18, 0, "G5").on(opa(edge));
  wipeKeys(rl, "right", 60, r3SweepKeys(0));
  new Tk().to(LIFT0 - 2, 100).to(LIFT0 + 16, 0, "G5").on(opa(rl));
  edge.inPoint = SWEEP0 / FPS; edge.outPoint = (LIFT0 + 20) / FPS; rl.inPoint = SWEEP0 / FPS; rl.outPoint = (LIFT0 + 20) / FPS;
  r3GrainOn(c, AT_HAND, T6, GROW1 - AT_HAND);
  // The cut to the End happens under the user's flood: what's left in their soft hole melts into their own gold on the last frames, flat by the frame before the cut, so nothing pops. The light that builds to it is under the text, in R08.
  var over = shapeL(c, "light over the cut", CX, CY), og = grp(over, "gold"); rect(og, W, H); fill(og, FLOOD3);
  new Tk().to(T6 - 4, 0).to(T6, 100, "G4").on(opa(over));
  over.inPoint = (T6 - 5) / FPS; over.outPoint = T6 / FPS;
  // One camera over all of it. Each picture and card text then gets an empty 2D layer above it, so the stack decides what covers what, not depth.
  frameToPlane(c);
  for (i = 0; i < inSpace.length; i++) camOrderBreak(c, inSpace[i]);
  buildCamera(c);
  return c;
}
// The frames' grain, boiling at 12 fps like real grain instead of sitting frozen on the picture. It comes up with the picture, so it doesn't arrive on a cut.
function r3GrainOn(c, a, b, fade) {
  var gr = r3Plate(c, named("r04", "grain"));
  fxp(gr).addProperty("ADBE Offset").property(1).expression = "var f = Math.floor(time * 12); seedRandom(f, true); [random(0, thisComp.width), random(0, thisComp.height)];";
  new Tk().to(a, 0).to(a + fade, restOp(gr), "G5").on(opa(gr));
  gr.inPoint = a / FPS; gr.outPoint = b / FPS;
  return gr;
}
