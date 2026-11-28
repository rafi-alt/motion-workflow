// r07, al-alamin, T 932, N 1108. A star rises at the foot, orbits sweep out, the planets orbit the star, far systems come up quietly, and one body is marked as a sign.
// Review, round 3: "zoom out on the solar system too to bring it in frame, looks more 3d". So the camera pulls back while the picture builds, 952-1052 on G6: one 3D camera
// (<scratch> approved with the larger landing) dollies to 3.6x its distance, the star rises from the foot to (1250, 1165) and the far worlds slide against it.
// Everything that camera does is baked from that draft as Bezier keys (each key on the true value and speed, influences fitted): the star's plates hang from "star null", the far worlds
// from the far nulls, the dust carries its own keys, and the orbits and ruler are the draft's drawings of every frame (image sequences, frame N on film frame N).
//
// Camera pass 3 (2026-11-06), the client: "make the outside planets orbit the middle star", micro animations, depth of field for natural blur.
// - The picture carries the R3 camera's copy (sceneRig), so its parts can stand at depths and the R3 camera's swing slides them against each other.
// - The orbit plane at its true depth. The draft draws its orbits through a long lens; seen by the R3 camera, the draft's orbit plane is a real tilted plane through the star,
//   a point at the draft's depth Zc at z = g (Zc - D) / D: the near side in front of the star, the far side behind. Its drawings (orbits and ruler) stay on the focus plane as one precomp,
//   and a Corner Pin puts them where that tilted plane shows on every frame (one plane seen from two places is a homography, so the pin is exact: at most 13 px from the drawing).
//   The bodies are 2D lights placed on the same tilted plane with toComp, so they sit exactly on their lines on every frame and stay crisp.
// - Every planet orbits the whole time the picture is up and never stops: clockwise seen from above (on screen the far side runs left to right), at Kepler's pace
//   (angular speed ~ r^-1.5: 112 deg on orbit 1, 32 on orbit 3, 20 on orbit 4 over 952-1140). Each angle is keyed on the user's G5 from 940 to 1330, so the orbits wake as the camera
//   pulls back and are near full speed as the picture leaves; each body passes its approved angle at 1078. Positions and sizes are read off those keys by expression, through the draft's lens.
// - The sign orbits too. Its v9 travel, which held it on its leader's 45-degree line through the pull-back, is itself a clockwise travel; it carries on the same way at orbit 4's pace.
//   The label and its shelf never move: the pointer pivots at the approved elbow to follow it (44 deg as the label arrives, 34 by 1105, as R07 hands over to R08 at 1108).
// - Small life: the far systems' lights twinkle out of step, the dust drifts (the near and far layers opposite ways), the star's core breathes (v9's keys).
// - Depths: far systems +800 (their rings blur 5.9 px, under the 6 px that line art may take and still read), far dust +250 behind the star's plane;
//   a fifth of the dust -400 in front. Each far matte copy sits at the depth of what it mattes.
//   The scatter's fine stars would vanish in the lens's blur at +2800, so the scatter and its matte ride that depth as 2D layers: its parallax, kept sharp.
// - Depth of field on the star's plane, aperture 400 (the lead's lens for R07). Empty 2D layers keep the approved stacking, so depth moves things but never reorders them.
function animR07(c, L) {
  var D = R07_DATA, FB = ROOT + "AE/assets/restyle3/r07/fb/", CAM3 = ROOT + "AE/assets/restyle3/r07/cam3/", i, n;

  // ---------- helpers ----------
  // A baked track: rows of [frame, value, speed per second, influence in %, influence out %]. n: 1 for a single value, 3 for a uniform scale.
  function r07Bake(prop, rows, n) {
    var i, d;
    for (i = 0; i < rows.length; i++) prop.setValueAtTime(rows[i][0] / FPS, n == 3 ? [rows[i][1], rows[i][1], 100] : rows[i][1]);
    for (i = 0; i < rows.length; i++) {
      var k = prop.nearestKeyIndex(rows[i][0] / FPS), ei = [], eo = [];
      for (d = 0; d < n; d++) { ei.push(new KeyframeEase(d < 2 ? rows[i][2] : 0, rows[i][3])); eo.push(new KeyframeEase(d < 2 ? rows[i][2] : 0, rows[i][4])); }
      prop.setInterpolationTypeAtKey(k, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
      try { prop.setTemporalContinuousAtKey(k, false); prop.setTemporalAutoBezierAtKey(k, false); } catch (e0) {}
      prop.setTemporalEaseAtKey(k, ei, eo);
    }
    if (typeof KEYLOG != "undefined") {
      var l = prop.propertyGroup(prop.propertyDepth);
      KEYLOG.push(l.containingComp.name + " | " + l.name + " | " + prop.name + " | baked, " + rows.length + " keys: " + rows[0][0] + "f=" + roundV(rows[0][1]) + " ... " + rows[rows.length - 1][0] + "f=" + roundV(rows[rows.length - 1][1]));
    }
  }
  function r07XY(l, xs, ys) {
    pos(l).dimensionsSeparated = true;
    r07Bake(tr(l).property("ADBE Position_0"), xs, 1);
    r07Bake(tr(l).property("ADBE Position_1"), ys, 1);
  }
  // One of the draft's hairline sequences, imported once into the folder the comp's plates sit in.
  function r07Seq(stem) {
    var path = FB + stem + "/" + stem + "_0952.png";
    if (R3.items[path]) return R3.items[path];
    var io = new ImportOptions(new File(path));
    io.sequence = true;
    io.forceAlphabetical = false;
    var it = app.project.importFile(io);
    it.name = "fb " + stem + " [0952-1052]";
    it.parentFolder = R3.plates;
    it.mainSource.conformFrameRate = FPS;
    if (it.mainSource.hasAlpha) it.mainSource.alphaMode = AlphaMode.STRAIGHT;
    if (Math.round(it.duration * FPS) != 101) throw new Error(stem + " came in as " + Math.round(it.duration * FPS) + " frames, not 101");
    R3.items[path] = it;
    return it;
  }
  // A hairline takes its sequence: frame 952 of the film shows 0952.png (the approved drawing) and holds it before, 1052 shows 1052.png and holds it after.
  // Time Remap reads a quarter frame into each source frame, so rounding can never land on the frame before or after.
  function r07Hairline(l, stem) {
    var b = D.box[l.name], k, f;
    l.replaceSource(r07Seq(stem), false);
    l.timeRemapEnabled = true;
    l.startTime = 0; l.inPoint = 0; l.outPoint = c.duration;
    var tm = l.property("ADBE Time Remapping");
    tm.setValueAtTime(952 / FPS, 0.25 / FPS);
    tm.setValueAtTime(1052 / FPS, 100.25 / FPS);
    for (k = tm.numKeys; k >= 1; k--) { f = Math.round(tm.keyTime(k) * FPS); if (f != 952 && f != 1052) tm.removeKey(k); }
    for (k = 1; k <= tm.numKeys; k++) {
      tm.setInterpolationTypeAtKey(k, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
      try { tm.setTemporalContinuousAtKey(k, false); tm.setTemporalAutoBezierAtKey(k, false); } catch (e1) {}
      tm.setTemporalEaseAtKey(k, [new KeyframeEase(1, 33.333)], [new KeyframeEase(1, 33.333)]);   // one source second per second: a plain playback of the drawn frames
    }
    if (tm.numKeys != 2) throw new Error(l.name + ": time remap has " + tm.numKeys + " keys");
    anc(l).setValue([0, 0]); pos(l).setValue([b[0], b[1]]);
    if (typeof KEYLOG != "undefined") KEYLOG.push(c.name + " | " + l.name + " | Time Remap | 952f=frame 0952 -> 1052f=frame 1052, one source frame per film frame");
  }
  // A sweep's centre stays on the star as the camera moves. In a sequence's box the star runs in a straight line, linear in the move's progress, so two keys on G6 are exact.
  function r07Centre(l) {
    var cc = D.centre[l.name];
    new Tk().to(952, cc[0]).to(1052, cc[1], "G6").on(fxp(l).property("ADBE Radial Wipe").property("ADBE Radial Wipe-0003"));
  }
  // The approved sweep: head from a0 to a1 (degrees clockwise from 12 o'clock; a1 < a0 runs anticlockwise), then the wipe clears off the layer.
  function r07Arc(l, xy, a0, a1, f0, f1, curve, feather) {
    var fx = fxp(l).addProperty("ADBE Radial Wipe");
    fx.property("ADBE Radial Wipe-0002").setValue(a0);
    fx.property("ADBE Radial Wipe-0003").setValue(xy);
    fx.property("ADBE Radial Wipe-0004").setValue(a1 > a0 ? 2 : 1);
    fx.property("ADBE Radial Wipe-0005").setValue(feather || 0);
    new Tk().to(f0, 100).to(f1, 100 - Math.abs(a1 - a0) / 3.6, curve || "G5").to(f1 + 1, 0, "G5").on(fxp(l).property("ADBE Radial Wipe").property("ADBE Radial Wipe-0001"));
  }
  // An orbit's sweep runs the whole way round: the camera brings each orbit's near side into the frame from about 985, so the line keeps drawing past the left end, along the near side, and closes on itself.
  function r07Loop(l, a0, f0, f1, feather) {
    var fx = fxp(l).addProperty("ADBE Radial Wipe");
    fx.property("ADBE Radial Wipe-0002").setValue(a0);
    fx.property("ADBE Radial Wipe-0004").setValue(1);
    fx.property("ADBE Radial Wipe-0005").setValue(feather);
    new Tk().to(f0, 100).to(f1, 0, "G5").on(fxp(l).property("ADBE Radial Wipe").property("ADBE Radial Wipe-0001"));
    r07Centre(l);
  }
  // A tiny circle at x, y (layer px), for the scatter's iris.
  function r07Dot(x, y) {
    var s = new Shape(), R = 4, k = 0.5523;
    s.vertices = [[x, y - R], [x + R, y], [x, y + R], [x - R, y]];
    s.inTangents = [[-R * k, 0], [0, -R * k], [R * k, 0], [0, R * k]];
    s.outTangents = [[R * k, 0], [0, R * k], [-R * k, 0], [0, -R * k]];
    s.closed = true;
    return s;
  }
  // A slider on the orbits' control null; returns its value property, looked up fresh (adding an effect drops held references).
  function r07Slider(l, name) { fxp(l).addProperty("ADBE Slider Control").name = name; return fxp(l).property(name).property(1); }
  // A 3D null at its parent's origin, kept off the plane by sceneFlat.
  function r07Null(name, parent) { var n = camNull(c, name, parent); tr(n).property("ADBE Position").setValue([0, 0, 0]); rig.rigNames[name] = 1; return n; }
  // A copy of the far matte at a depth: it rides with what it mattes, so the camera's swing never slides one against the other.
  // 200 px of overscan round the frame, and the label's hole 50 px wider each side than v9's, for the parallax between the label (depth 0) and the far worlds.
  function r07Matte(name, depthNull) { var m = c.layers.add(r3Item(CAM3 + "matte.png")); m.name = name; sceneHost(m, depthNull); return m; }

  // ---------- the camera's copy, its plane, and depth of field on the star's plane ----------
  var rig = sceneRig(c, "r07");
  sceneFocus(rig, [[928, 0]]);
  rig.cam.property("ADBE Camera Options Group").property("ADBE Camera Aperture").setValue(400);   // the lead's lens for R07: half the brief's 800, so every blur halves
  rig.depth0 = sceneDepth(rig, rig.K + " depth 0", 0);
  var wo = r07Null("world origin", null);   // world space itself: toComp of a world point is where it shows
  var kc = r07Null("R07 orbits", null);     // the keyed values the orbits are read from

  // ---------- the star (v9) ----------
  var si = L["star inner"], sc = L["star core"], far = L["star far light"];
  var sn = c.layers.addNull(); sn.name = "star null";
  anc(sn).setValue([0, 0]); pos(sn).setValue(D.starPos[0]);
  var stars = [far, si, sc];
  for (i = 0; i < stars.length; i++) {
    stars[i].replaceSource(r3Item(FB + stars[i].name.replace(/ /g, "_") + ".png"), false);
    stars[i].parent = sn;
    anc(stars[i]).setValue(D.starAnchor); pos(stars[i]).setValue([0, 0]); setS(stars[i], 100);
    stars[i].samplingQuality = LayerSamplingQuality.BICUBIC;
  }
  new Tk().to(952, D.starPos[0]).to(1052, D.starPos[1], "G6").on(pos(sn));
  r07Bake(scl(sn), D.starScale, 3);

  // ---------- the far worlds, well behind the star's plane, each depth with its own copy of the matte ----------
  var dSys = sceneDepth(rig, "R07 depth: far systems", 800), dSc = sceneDepth(rig, "R07 depth: scatter", 2800);
  var flSys = r07Null("far null (systems)", dSys), flSc = r07Null("far null (scatter)", dSc);
  r07XY(flSys, D.farX, D.farY);
  r07XY(flSc, D.farX, D.farY);
  // The scatter is the sky's fine stars, 1 to 3 px across. Through the lens at +2800 each spreads over a 12.6 px disc and they vanished (the first test),
  // so the scatter rides that depth as a 2D layer: placed, sized and turned each frame as the +2800 plane shows there (toComp), so it slides against the star
  // exactly as far as that depth does, and stays sharp. Its matte rides the same depth the same way, without the far worlds' rise (the matte holds the 200 px line).
  function r07Rider(l, nn) {
    var A = "var n = thisComp.layer(\"" + nn + "\"), a = n.toComp([1024, 768, 0]), b = n.toComp([1124, 768, 0]), d = n.toComp([1024, 868, 0]);";
    pos(l).expression = A + "[a[0], a[1]];";
    scl(l).expression = A + "[value[0] * length(a, b) / 100, value[1] * length(a, d) / 100];";
    tr(l).property("ADBE Rotate Z").expression = A + "value + radiansToDegrees(Math.atan2(b[1] - a[1], b[0] - a[0]));";
  }
  var sca = L["scatter"];
  sca.replaceSource(r3Item(FB + "scatter.png"), false);
  anc(sca).setValue(D.scatterAnchor); pos(sca).setValue([1024, 768]);
  r07Rider(sca, flSc.name);
  var sys = [L["system a rings"], L["system a light"], L["system b rings"], L["system b light"]];
  for (i = 0; i < sys.length; i++) sceneHost(sys[i], flSys);
  L["system c rings"].enabled = false; L["system c light"].enabled = false;   // it would rise under the matte before its entrance
  var mSc = c.layers.add(r3Item(CAM3 + "matte.png")); mSc.name = "far matte (scatter)";
  r07Rider(mSc, dSc.name);
  var mSys = r07Matte("far matte (systems)", dSys);
  sca.setTrackMatte(mSc, TrackMatteType.ALPHA);
  for (i = 0; i < sys.length; i++) sys[i].setTrackMatte(mSys, TrackMatteType.ALPHA);

  // ---------- the dust: most of it just behind the plane, a fifth in front, out of focus; each drifts a little, the two ways ----------
  var du = L["dust"];
  du.replaceSource(r3Item(CAM3 + "dust_far.png"), false);
  anc(du).setValue(D.dustAnchor); du.samplingQuality = LayerSamplingQuality.BICUBIC;
  r07XY(du, D.dustX, D.dustY);
  r07Bake(scl(du), D.dustScale, 3);          // with the approved drift, 99.4 at 986 to 100 at 1098, in it
  opIn(du, 986, 1038, "G5");
  var dn = du.duplicate(); dn.name = "dust near";
  dn.replaceSource(r3Item(CAM3 + "dust_near.png"), false);
  var dDf = sceneDepth(rig, "R07 depth: far dust", 250), dDn = sceneDepth(rig, "R07 depth: near dust", -400);
  var drF = r07Null("dust drift (far)", dDf), drN = r07Null("dust drift (near)", dDn);
  new Tk().to(940, [0, 0, 0]).to(1140, [-7, 2, 0], "G5").on(tr(drF).property("ADBE Position"));
  new Tk().to(940, [0, 0, 0]).to(1140, [14, -4, 0], "G5").on(tr(drN).property("ADBE Position"));
  sceneHost(du, drF); sceneHost(dn, drN);
  var mDf = r07Matte("far matte (far dust)", dDf), mDn = r07Matte("far matte (near dust)", dDn);
  du.setTrackMatte(mDf, TrackMatteType.ALPHA);
  dn.setTrackMatte(mDn, TrackMatteType.ALPHA);

  // ---------- the orbit plane's drawings: the draft's frames, swept out as approved, then pinned to the plane's true depth ----------
  var hair = ["orbit 1", "orbit 2", "orbit 3", "orbit 4", "ruler"];
  for (i = 0; i < hair.length; i++) { r07Hairline(L[hair[i]], hair[i].replace(/ /g, "_")); L[hair[i]].samplingQuality = LayerSamplingQuality.BICUBIC; }
  // The orbits sweep out from the star, inner first, and the inner ones finish first, as real orbits would.
  r07Loop(L["orbit 1"], 96, 944, 1020, 70);
  r07Loop(L["orbit 2"], 84, 948, 1031, 80);
  r07Loop(L["orbit 3"], 74, 955, 1043, 90);
  r07Loop(L["orbit 4"], 66, 962, 1053, 100);
  // The ticks follow their orbit's line a beat behind it, falling further behind as they go.
  r07Arc(L["ruler"], D.centre["ruler"][0], 60, -42, 970, 1016, "G5", 10);
  r07Centre(L["ruler"]);
  var op = groupOf(c, hair, "R07 orbit plane");
  // Each corner of the drawing goes to the orbit plane at its true depth (q from the star along the draft's vertical; the draft's horizon is 2000 px above the star all through the move),
  // is seen by the camera, and comes back to the card at depth 0, which this layer is on. Four corners fix the homography, so every line lands where the tilted plane shows it.
  var G = rig.g, RL = "thisComp.layer(\"" + rig.plane.name + "\")", WO = "thisComp.layer(\"world origin\")", KC = "thisComp.layer(\"R07 orbits\")";
  var CAMP = "var p = " + KC + ".effect(\"draft camera\")(1), Sx = 1340 + (1250 - 1340) * p, Sy = 1565 + (1165 - 1565) * p, r = degreesToRadians(6), g = " + G + ";";
  var cp = fxp(op).addProperty("ADBE Corner Pin"), corners = [[0, 0], [W, 0], [0, H], [W, H]];
  for (i = 0; i < 4; i++) {
    var cx = corners[i][0], cy = corners[i][1];
    fxp(op).property("ADBE Corner Pin").property("ADBE Corner Pin-000" + (i + 1)).expression = CAMP +
      "var q = (Math.sin(r) * (" + cx + " - Sx) - Math.cos(r) * (" + cy + " - Sy)) / 2000, fz = 1 / (1 - q);" +
      "fromCompToSurface(" + WO + ".toComp(" + RL + ".toWorld([1024 + fz * (" + cx + " - 1024), 768 + fz * (" + cy + " - 768), g * (fz - 1)])));";
  }

  // ---------- the orbits: one keyed angle per body, its place and size read through the draft's lens and set on the tilted plane ----------
  // The draft's camera, from its progress p (scene.py cam_at): distance D = 1 / m, m from 1 to 1 / 3.6; the star from (1340, 1565) to (1250, 1165); a truck xc to 0.07; roll 6 deg; f 6500; horizon 2000 px.
  new Tk().to(952, 0).to(1052, 1, "G6").on(r07Slider(kc, "draft camera"));
  var bodies = ["body amber", "body blue", "body ice", "body white", "body sign"];
  for (i = 0; i < 4; i++) new Tk().to(940, D.orbit[bodies[i]].key[0]).to(1330, D.orbit[bodies[i]].key[1], "G5").on(r07Slider(kc, bodies[i] + " angle"));
  r07Bake(r07Slider(kc, "body sign angle"), D.orbit["body sign"].rows, 1);
  new Tk().to(986, 100).to(1002, 116, "G5").to(1022, 100, "G5").on(r07Slider(kc, "sign lift"));   // the approved lift as orbit 4's line reaches it
  function r07Geo(nm) {
    return "var p = " + KC + ".effect(\"draft camera\")(1), m = 1 + (1 / 3.6 - 1) * p, D = 1 / m, xc = 0.07 * p;" +
      "var Sx = 1340 + (1250 - 1340) * p, Sy = 1565 + (1165 - 1565) * p, r = degreesToRadians(6), cr = Math.cos(r), sr = Math.sin(r);" +
      "var a = degreesToRadians(" + KC + ".effect(\"" + nm + " angle\")(1)), rho = " + D.orbit[nm].rho + ";" +
      "var Zc = rho * Math.sin(a) + D, du = 6500 * (rho * Math.cos(a) - xc) / Zc + 6500 * xc / D, dv = 2000 * D / Zc - 2000;" +
      "var X = Sx + cr * du - sr * dv, Y = Sy + sr * du + cr * dv, fz = Zc / D, g = " + G + ";" +
      "var Lp = [1024 + fz * (X - 1024), 768 + fz * (Y - 768), g * (fz - 1)], pl = " + RL + ", wo = " + WO + ";";
  }
  for (i = 0; i < bodies.length; i++) {
    n = L[bodies[i]];
    anc(n).setValue(D.body[bodies[i]].a);
    n.samplingQuality = LayerSamplingQuality.BICUBIC;
    pos(n).expression = r07Geo(bodies[i]) + "var s = wo.toComp(pl.toWorld(Lp)); [s[0], s[1]];";
    // Size: the draft's pull-back (D^-0.35) times true perspective against the approved angle, times the camera's own scale at that point.
    scl(n).expression = r07Geo(bodies[i]) +
      "var s1 = wo.toComp(pl.toWorld([Lp[0] - 50 * fz, Lp[1], Lp[2]])), s2 = wo.toComp(pl.toWorld([Lp[0] + 50 * fz, Lp[1], Lp[2]]));" +
      "var za = D + rho * Math.sin(degreesToRadians(" + D.orbit[bodies[i]].app + ")), k = Math.pow(D, -0.35) * za / Zc * length(s1, s2)" +
      (bodies[i] == "body sign" ? " * " + KC + ".effect(\"sign lift\")(1) / 100" : "") + "; [k, k];";
  }
  // They light up as the camera pulls back and their orbits draw; amber and white are dim through the move's fastest frames (about 40 px a frame at 986).
  new Tk().to(980, 0).to(1000, 100, "G5").on(opa(L["body amber"]));
  new Tk().to(974, 0).to(994, 100, "G5").on(opa(L["body ice"]));
  new Tk().to(980, 0).to(998, 100, "G5").on(opa(L["body white"]));
  new Tk().to(988, 0).to(1004, 100, "G5").on(opa(L["body blue"]));
  new Tk().to(986, 76).to(1002, 100, "G5").on(opa(L["body sign"]));

  // ---------- the first lead: the star comes up from below the frame (v9) ----------
  // The match with the last card: the tree's heart sits 20 px from the star, so it starts rising under the wipe and is alight as the heart goes.
  new Tk().to(926, [0, 130]).to(996, [0, 0], "G6").on(pos(si));
  new Tk().to(926, 0).to(952, 100, "G5").to(1014, 95.5, "G5").to(1094, 100, "G5").to(1106, 100).to(1138, 96, "G5").on(opa(si));
  new Tk().to(930, [0, 150]).to(1004, [0, 0], "G6").on(pos(sc));
  new Tk().to(930, 0).to(958, 100, "G5").on(opa(sc));
  // The core overshoots its size by a few percent and settles, then breathes.
  new Tk().to(930, S3(88)).to(982, S3(104), "G6").to(1030, S3(100), "G5").to(1066, S3(102.4), "G5").to(1098, S3(100), "G5").to(1104, S3(100)).to(1138, S3(102.2), "G5").on(scl(sc));
  new Tk().to(932, 0).to(1014, 100, "G6").to(1056, 95, "G5").to(1100, 100, "G5").to(1108, 100).to(1138, 95.5, "G5").on(opa(far));
  // The scatter opens from the star. It rides the far plane and the star doesn't, so the iris's centre slides with the star across the plate: out along one line and a touch back.
  var ir = D.iris, m = sca.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
  m.property("ADBE Mask Feather").setValue([900, 900]);
  var msh = sca.property("ADBE Mask Parade").property(1).property("ADBE Mask Shape");
  for (i = 0; i < ir.at.length; i++) msh.setValueAtTime(ir.at[i][0] / FPS, r07Dot(ir.at[i][1], ir.at[i][2]));
  for (i = 1; i <= msh.numKeys; i++) {
    msh.setInterpolationTypeAtKey(i, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
    msh.setTemporalEaseAtKey(i, [new KeyframeEase(0, ir.inf[i - 1][0])], [new KeyframeEase(0, ir.inf[i - 1][1])]);
  }
  new Tk().to(946, 0).to(1028, 2100, "G6").on(sca.property("ADBE Mask Parade").property(1).property("ADBE Mask Offset"));
  new Tk().to(946, S3(99.8)).to(1098, S3(100), "G5").on(scl(sca));

  // ---------- the far systems, quietly, one at a time; then their lights twinkle, out of step with each other ----------
  var ar = L["system a rings"], br = L["system b rings"];
  r07Arc(ar, [170 - (restPos(ar)[0] - ar.width / 2), 1392 - (restPos(ar)[1] - ar.height / 2)], 20, 380, 982, 1018, "G5", 12);
  sway(new Tk().to(998, 0).to(1022, 100, "G5"), 1022, 1150, 95.5, 4.5, 2).on(opa(L["system a light"]));
  r07Arc(br, [1862 - (restPos(br)[0] - br.width / 2), 1322 - (restPos(br)[1] - br.height / 2)], 196, 468, 1006, 1040, "G5", 10);
  sway(new Tk().to(1022, 0).to(1044, 100, "G5"), 1044, 1150, 95.5, 4.5, 5).on(opa(L["system b light"]));

  // ---------- the sign: as the outer orbit's line reaches it, it lifts, the pointer draws from it, the label arrives a touch late, early enough to have its three seconds ----------
  // The pointer is a shape now: from the label's shelf (x 1459.6 to the approved elbow at 1532.2, y 824) to 22 px short of the sign, wherever it has orbited to, on the card.
  L["leader"].remove();
  var ld = c.layers.addShape(); ld.name = "leader";
  ld.moveAfter(L["label alama"]);
  anc(ld).setValue([0, 0]); pos(ld).setValue([0, 0]);
  ld.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group").name = "pointer";
  var vg = function () { return ld.property("ADBE Root Vectors Group").property("pointer").property("ADBE Vectors Group"); };
  vg().addProperty("ADBE Vector Shape - Group");
  vg().addProperty("ADBE Vector Filter - Trim");
  vg().addProperty("ADBE Vector Graphic - Stroke");
  var st = vg().property("ADBE Vector Graphic - Stroke");
  st.property("ADBE Vector Stroke Color").setValue([0xAE / 255, 0xB4 / 255, 0xBE / 255]);   // HAIR, as the draft drew it
  st.property("ADBE Vector Stroke Width").setValue(3);
  st.property("ADBE Vector Stroke Opacity").setValue(72);
  st.property("ADBE Vector Stroke Line Cap").setValue(1);
  st.property("ADBE Vector Stroke Line Join").setValue(1);
  vg().property("ADBE Vector Shape - Group").property("ADBE Vector Shape").expression =
    "var b = thisComp.layer(\"" + rig.depth0.name + "\").fromCompToSurface(thisComp.layer(\"body sign\").transform.position), e = [1532.2, 824];" +
    "var dx = b[0] - e[0], dy = b[1] - e[1], dl = Math.sqrt(dx * dx + dy * dy);" +
    "createPath([[1459.6, 824], e, [b[0] - dx / dl * 22, b[1] - dy / dl * 22]], [], [], false);";
  // It draws from the sign back to the label, 992-1016 on G1, as the approved wipe did.
  new Tk().to(992, 100).to(1016, 0, "G1").on(vg().property("ADBE Vector Filter - Trim").property("ADBE Vector Trim Start"));
  evoIn(L["label alama"], 998, {delay: 1.2, up: 30});
  dn.moveAfter(ld);   // the near dust in front of the bodies, under the pointer and the label (and matted out of the label)

  // ---------- onto the plane: everything else at depth 0; the bodies, the scatter and its matte, and the breaks stay 2D ----------
  var keep = {"scatter": 1, "far matte (scatter)": 1};
  for (i = 0; i < bodies.length; i++) keep[bodies[i]] = 1;
  sceneFlat(rig, keep);
  // Empty 2D layers between the groups, so Classic 3D sorts by depth only inside each and the approved stacking holds: the field and the star's far light,
  // then the far worlds and the far dust behind the plane, then the orbit plane and the star, the bodies, the near dust, then the pointer and the label.
  camOrderBreak(c, far);
  camOrderBreak(c, L["system c light"]);
  camOrderBreak(c, dn);

  // ---------- probes for the test log (test builds only): where the bodies and the pin's corners land, and how far each plate reaches past the frame ----------
  if (typeof R3_TEST_DIR == "undefined") return;
  var fr = [952, 1000, 1052, 1100, 1140], s, f, v, j;
  for (f = 0; f < fr.length; f++) {
    s = "PROBE " + fr[f] + " |";
    for (i = 0; i < bodies.length; i++) {
      v = pos(L[bodies[i]]).valueAtTime(fr[f] / FPS, false);
      s += " " + bodies[i].replace("body ", "") + " " + Math.round(v[0] * 100) / 100 + "," + Math.round(v[1] * 100) / 100 + " s" + Math.round(scl(L[bodies[i]]).valueAtTime(fr[f] / FPS, false)[0] * 100) / 100;
    }
    s += " | pin";
    for (i = 1; i <= 4; i++) { v = fxp(op).property("ADBE Corner Pin").property("ADBE Corner Pin-000" + i).valueAtTime(fr[f] / FPS, false); s += " " + Math.round(v[0] * 100) / 100 + "," + Math.round(v[1] * 100) / 100; }
    log(s);
  }
  log("R07 cam3: g " + rig.g + ", aperture " + rig.cam.property("ADBE Camera Options Group").property("ADBE Camera Aperture").value);
  // Each plate's corners on screen; L, R, T, B: px it reaches past that edge of the frame (negative: the edge is inside the frame).
  var pr = c.layers.addNull(); pr.name = "probe (test only)";
  var pl8 = ["scatter", "system a rings", "system a light", "system b rings", "system b light", "dust", "dust near", "field", "star far light", "R07 orbit plane",
             "far matte (scatter)", "far matte (systems)", "far matte (far dust)", "far matte (near dust)"];
  var cn = [[0, 0], [1, 0], [0, 1], [1, 1]];
  for (i = 0; i < pl8.length; i++) {
    for (j = 0; j < 4; j++) {
      fxp(pr).addProperty("ADBE Point Control").name = "p" + i + "_" + j;
      fxp(pr).property("p" + i + "_" + j).property(1).expression = "var p = thisComp.layer(\"" + pl8[i] + "\").toComp([" + cn[j][0] * c.layer(pl8[i]).width + ", " + cn[j][1] * c.layer(pl8[i]).height + ", 0]); [p[0], p[1]];";
    }
  }
  var pf = [928, 952, 976, 990, 1000, 1020, 1052, 1080, 1100, 1120, 1140], q;
  for (i = 0; i < pl8.length; i++) {
    s = "EDGE " + pl8[i] + " |";
    for (f = 0; f < pf.length; f++) {
      q = [];
      for (j = 0; j < 4; j++) q.push(fxp(pr).property("p" + i + "_" + j).property(1).valueAtTime(pf[f] / FPS, false));
      s += " " + pf[f] + " L" + Math.round(-Math.max(q[0][0], q[2][0])) + " R" + Math.round(Math.min(q[1][0], q[3][0]) - W) +
           " T" + Math.round(-Math.max(q[0][1], q[1][1])) + " B" + Math.round(Math.min(q[2][1], q[3][1]) - H) + ";";
    }
    log(s);
  }
  pr.remove();
}

// ---------- generated from the draft's camera by <scratch> (v9) and <scratch> (the orbits): the keys above read these ----------
var R07_DATA = {
  starAnchor: [2376, 2215],   // the star's centre on the extended star plates (3895 x 2923): rest frame = plate - (1036, 650)
  starPos: [[1340,1565], [1250,1165]],
  starScale: [[952,100,0,33.333,28.9],[967,98.92853,-5.27365,33.63,38.2],[972,97.73302,-9.49966,28.8,42],[981,92.06643,-36.34767,25,46],[986,82.29251,-73.30313,29,19.7],[990,74.24726,-46.93688,48.3,37],[995,68.15681,-28.79831,25.3,16],[1021,55.67198,-6.7808,55,36.2],[1052,52.70463,0,26.1,33.333]],
  farX: [[952,0,0,33.333,37.8],[960,2.51778,20.49842,29.2,42],[979,49.36519,169.61597,25,48.8],[985,91.68001,184.05378,25.3,32.83],[988,100.50546,6.78867,37.5,20.5],[998,82.55725,-64.24653,56.4,28.5],[1005,68.88814,-52.38737,38.5,33.63],[1025,44.69172,-22.52666,33.03,30],[1052,35.69955,0,37,33.333]],
  farY: [[952,0,0,33.333,28.9],[966,-8.82117,-45.49234,34.13,38.5],[972,-22.00689,-91.70954,28.5,41.7],[981,-75.8878,-340.03436,25.3,48],[984,-121.86482,-592.26544,20,32.53],[988,-202.91026,-506.01858,41.2,32.83],[991,-244.15371,-335.20562,33.83,29.7],[1005,-330.87195,-106.10794,30.6,33.33],[1022,-369.51845,-41.36185,30.3,33.03],[1052,-386.78474,0,31.1,33.333]],
  dustAnchor: [1531, 837],    // the frame's centre at rest on the extended dust plate (2858 x 2156, at -507, -69)
  dustX: [[952,1024,0,33.333,23.9],[967,1033.49212,45.19262,37.3,30.9],[979,1069.02456,155.1498,32.43,42.5],[982,1087.23867,209.44261,24.5,30],[984,1101.81122,216.51918,1.5,48],[986,1113.8327,130.07267,25,33.63],[989,1119.90621,11.77547,33.03,20.8],[1000,1112.25255,-24.80986,51.1,20],[1052,1098.14366,0,55.8,33.333]],
  dustY: [[952,768,0,33.333,61.7],[975,742.40682,-101.18673,12.3,54.7],[984,678.6935,-395.49921,20.3,22.7],[996,594.07614,-57.56617,64.3,19.1],[1006,585.54954,-5.94899,51.9,21.7],[1052,592.11119,0,50.5,33.333]],
  dustScale: [[952,99.4,0,33.333,53.8],[971,98.82729,-2.51206,17.2,60.9],[984,95.06796,-25.74561,16.8,1.7],[986,93.06299,-32.74469,78.3,2],[987,91.97361,-32.26341,2,32.73],[991,88.20654,-24.28873,37.3,20.5],[1007,79.50803,-11.25241,47.5,25.9],[1025,74.7811,-4.98023,41.1,23.5],[1052,72.85151,0.11766,43.5,25],[1098,72.91667,0,42,33.333]],
  scatterAnchor: [1149, 792], // the frame's centre at rest on the extended scatter plate (2197 x 1971, at -125, -24)
  iris: {at: [[952,1465,1589],[993,1308.389,1572.535],[1052,1339.3,1575.785]], inf: [[33.333,88],[35,12],[64,33.333]]},
  // each body's centre on its approved plate (2048 x 1536)
  body: {"body amber": {a: [539.01035, 1337.39929]}, "body blue": {a: [661.36913, 997.30682]}, "body ice": {a: [1912.77427, 1110.64053]},
         "body white": {a: [1016.79723, 1278.9012]}, "body sign": {a: [1640.82854, 932.56368]}},
  // cam3: each body's orbit. rho: its orbit's radius (the draft's units); app: its approved angle (deg, world, the draft's start camera); key: [angle at 940, angle at 1330] on G5.
  // The sign's angle is baked (rows as above): its v9 line through the pull-back (83.8 -> 57.6 on the camera's G6) plus orbit 4's G5 travel from 952.
  orbit: {
    "body amber": {rho: 0.1561, app: 150.53259, key: [202.48579, 53.5753]},
    "body blue": {rho: 0.3604, app: 114.59183, key: [129.4013, 86.95376]},
    "body ice": {rho: 0.3604, app: 72.57051, key: [87.37998, 44.93245]},
    "body white": {rho: 0.1561, app: 113.32215, key: [165.27535, 16.36486]},
    "body sign": {rho: 0.4959, app: 83.80253, rows: [[928,83.83247,0,33.333,52.2],[952,83.80253,-0.15366,29.7,55],[963,83.71179,-0.35999,8,48.5],[978,83.28676,-2.17822,20,46.3],[980,83.10071,-3.56932,21.7,37.3],[982,82.77534,-6.60194,29.7,33.03],[984,82.14085,-13.13726,33.63,2],[985,81.63087,-17.43758,2,4.2],[987,80.26176,-22.51918,70.8,22.7],[993,75.84547,-20.69036,47.7,24.7],[1002,70.16442,-17.4611,42,31.43],[1021,60.768,-12.16487,34.43,30.23],[1032,56.90714,-8.88835,36.43,35.3],[1052,52.78813,-3.84294,31.7,35.3],[1061,51.51668,-4.64814,31.7,38.2],[1080,48.04257,-6.18365,29.1,30.2],[1123,39.9326,-4.27951,42.3,31.1],[1150,36.8185,-2.76362,35.9,32.83],[1159,36.04472,-2.40477,33.83,2],[1160,35.96517,0,2,33.333]]}
  },
  box: {"orbit 1": [309, 1074], "orbit 2": [0, 1025], "orbit 3": [0, 962], "orbit 4": [0, 843], "ruler": [1030, 1001]},
  centre: {"orbit 1": [[1031,491], [941,91]], "orbit 2": [[1340,540], [1250,140]], "orbit 3": [[1340,603], [1250,203]], "orbit 4": [[1340,722], [1250,322]], "ruler": [[310,564], [220,164]]}
};
