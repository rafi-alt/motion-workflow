// r04, al-hamdu. Two lights over a ruled field: each raises a swell, and where they meet the crest rises highest.
// Camera pass 3 (the client: "more 3d and dynamic, and you can try dolly zoom"; depth of field): a dolly zoom onto the approved frame.
// The rows are real shape paths in the matte comp, keyed through the surface's four stages. Every frame number is a film frame.
//
// The space. Every row is a camera-facing card at its own depth, so one After Effects camera reproduces the approved frame at its landing
// (<scratch>
//   row i at depth Z_i = 680 / (973 + 13 i - 800), the front row at 1.
//   A card at depth Z sits at z = ZOOM (Z - 1), scaled 100 Z % about the comp's centre, so at the landing it looks exactly as drawn.
// The dolly zoom (<scratch> The camera starts back b (in front-row depths) on the comp's axis,
// (1024, 768, -ZOOM (1 + b)), on a lens ZOOM (ZS + b) / ZS long, and comes in as the lens widens. Every card at depth ZS, between the two
// lights, stays exactly where it is drawn the whole way, so the lights hold their size and place and the crest moves under 3 px once it
// has risen; the near rows rush outward and down, the far ones draw in. Position and Zoom are keyed on the same frames and graph, and both
// are straight in b, so they keep that ratio between keys too. It lands on the approved camera (zoom 2400) at R04_LAND, then trucks
// slowly left: the swells shear past each other and the lights slide against the crest, while every row keeps its height under its tick.
// The same camera, keyed the same, sits in the matte comp (the rows) and in this comp (the two lights), with the same depth of field,
// focused on a null at the crest's depth (R04_ZF): the front and the far rows go soft, more as the camera comes in and the lens widens.
// The whole field stands R04_K times deeper than v9's reading (cards, camera, truck and focus all scaled together), which changes nothing
// on screen but the depth of field. The lens is the lead's for this pass, aperture 400 (half the film's 800): at rest the crest and the
// lights are under 1.1 px soft, rows 16-28 2-6 px, the front rows 29-40 6-9.7 px and the back row 2.7 px; the instruments are 2D, sharp.
// The colour plate follows the rows: one plate per frame while the camera is off its landing (424-640, made by cam3/r04/gen_plates3.py
// from the same projection, landing within 1/255 of the approved plate), then the approved plate, after R3 Verse has let the picture go.
// The two holds (the sky until gratitude's light, the meeting's white until the crest) are in those plates' alpha, worked out where each
// row is drawn, so they ride the field instead of cutting across it as screen masks would.

var R04_ZOOM = 2400;
var R04_K = 2;           // depth scale: the front row 4800 px from the landing camera
var R04_APERTURE = 400;  // the lead's lens for R04 (not CAM_DOF's 800): line art read at rest stays under about 6 px
var R04_ZS = 2.197092;   // the held depth (x K): the lights' midpoint in inverse depth
var R04_ZF = 2.40;       // the focus (x K): the crest's top row (2.58) and both lights (2.07, 2.34) inside about 2 px at the landing
var R04_START = 438, R04_LAND = 544, R04_B0 = 2.40;   // back 2.40 (x K) on a 2.09x lens (zoom 5022) to the landing, G5
var R04_TRUCK = [[544, 0], [690, -30, "G5"]];      // the drift after landing: camera x (x K), px; still moving when the next card has wiped over it (636)
var R04_Z = [3.930636, 3.655914, 3.417085, 3.207547, 3.022222, 2.857143, 2.709163, 2.575758, 2.454874, 2.344828, 2.244224, 2.151899, 2.066869, 1.988304,
             1.915493, 1.847826, 1.784777, 1.725888, 1.670762, 1.619048, 1.570439, 1.524664, 1.481481, 1.440678, 1.402062, 1.365462, 1.330724, 1.297710,
             1.266294, 1.236364, 1.207815, 1.180556, 1.154499, 1.129568, 1.105691, 1.082803, 1.060842, 1.039755, 1.019490, 1.000000];
var R04_Z_LOVE = 2.344828, R04_Z_GRAT = 2.066869;     // each light hangs over the row its swell peaks on (rows 10 and 13)

// Frames each row waits behind the front row, back (row 01) to front (row 40), a different hand for each beat.
var R04_LAG_LOVE = [12, 12, 11.5, 11.5, 11, 11, 10.5, 10.5, 10, 10, 9.5, 9.5, 9, 8.5, 8, 8, 7, 6.5, 6.5, 5.5, 5, 4.5, 4.5, 3.5, 3, 3, 2.5, 2, 2, 1.5, 1, 1, 1, 0.5, 0.5, 0.5, 0, 0, 0, 0];
var R04_LAG_GRAT = [8, 8, 7.5, 7.5, 7, 7, 7, 6.5, 6.5, 6.5, 6, 6, 5.5, 5.5, 5, 5, 4.5, 4.5, 4, 3.5, 3.5, 3, 2.5, 2.5, 2, 2, 1.5, 1.5, 1, 1, 0.5, 0.5, 0.5, 0, 0, 0, 0, 0, 0, 0];
var R04_LAG_MEET = [12, 12, 11.5, 11, 11, 11, 10.5, 10.5, 10.5, 10, 10, 10, 9.5, 9, 8.5, 8.5, 7.5, 7, 6.5, 6, 5, 4.5, 4.5, 3.5, 3, 2.5, 2, 2, 1.5, 1, 1, 0.5, 0.5, 0.5, 0, 0, 0, 0, 0, 0];
// When each row comes up, and over how many frames (G5).
// While the camera is fast only every fourth row is lit, the rows the scale ticks (40, 36 ... 16) and on back to 12 and 8: four rows
// apart, they can move four times as far a frame before they strobe. They keep their old front-first entry.
// The rows between them come up 482-507 in one sweep from the lights toward the camera, each once nothing left of the move (camera and
// swells together; the approved crest rise aside) takes it or its neighbours past 0.45 of their gap in a frame (cam3/r04/plan.py).
// Rows 01-07 wait until the crest covers them, as before.
var R04_REV = [564, 560, 556, 552, 548, 544, 540, 442, 482, 483, 484, 438, 485, 486, 487, 434, 488, 489, 490, 432, 491, 492, 493, 430,
               494, 495, 496, 426, 497, 498, 499, 425, 500, 501, 502, 425, 504, 506, 507, 424];
var R04_RAMP = [4, 4, 4, 4, 4, 4, 4, 15, 12, 12, 12, 15, 12, 12, 12, 15, 12, 12, 12, 15, 12, 12, 12, 15, 12, 12, 12, 15, 12, 12, 12, 15,
                12, 12, 12, 15, 12, 12, 12, 15];
// The rows run on flat past the frame's edges, so the camera, standing back, never sees where they end.
var R04_XL = -1400, R04_XR = 3500;

// While a part of the surface is still to rise, its rows' fill reaches only this far above the line, so rows drawing together on the move stay lines and aren't swallowed. It grows to the approved gap with the rise itself: where a swell has landed the occlusion is the frame's.
var R04_GAP_MOVING = 3.5;
function r04Smooth(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
function r04Gap(stage) {
  var G = R04_LINES.gap, g = R04_GAP_MOVING;
  return function (x) {
    var w = 0;
    if (stage >= 1) w = Math.max(w, 1 - r04Smooth(640, 820, x));
    if (stage >= 2) w = Math.max(w, r04Smooth(1180, 1300, x));
    return g + (G - g) * w;
  };
}
function r04FullGap() { return R04_LINES.gap; }
// A row's two paths for the heights ys: the line, and the fill that hides the rows behind it, reaching gapAt(x) above the line.
// The same construction as r3RowShapes, with one flat vertex added beyond each end (corner points, so the drawn part is unchanged).
function r04Shapes(ys, gapAt) {
  var d = R04_LINES, x = d.x, n = x.length, v = [], vf = [], a = [], b = [], k;
  v.push([R04_XL, ys[0]]); vf.push([R04_XL, ys[0] - gapAt(x[0])]); a.push([0, 0]); b.push([0, 0]);
  for (k = 0; k < n; k++) {
    var dx = (x[Math.min(k + 1, n - 1)] - x[Math.max(k - 1, 0)]) / 6, dy = (ys[Math.min(k + 1, n - 1)] - ys[Math.max(k - 1, 0)]) / 6;
    v.push([x[k], ys[k]]); vf.push([x[k], ys[k] - gapAt(x[k])]); a.push([-dx, -dy]); b.push([dx, dy]);
  }
  v.push([R04_XR, ys[n - 1]]); vf.push([R04_XR, ys[n - 1] - gapAt(x[n - 1])]); a.push([0, 0]); b.push([0, 0]);
  var line = new Shape(); line.vertices = v; line.inTangents = a; line.outTangents = b; line.closed = false;
  vf.push([R04_XR, d.bottom]); vf.push([R04_XL, d.bottom]);
  var inF = a.slice(0), outF = b.slice(0);
  inF.push([0, 0]); inF.push([0, 0]); outF.push([0, 0]); outF.push([0, 0]);
  var hide = new Shape(); hide.vertices = vf; hide.inTangents = inF; hide.outTangents = outF; hide.closed = true;
  return {line: line, hide: hide};
}

// ---------- the camera ----------
// Back b on the axis (and trucked x), both in v9's units, and the lens that keeps depth ZS where it is drawn.
function r04CamAt(b, x) { return [1024 + R04_K * (x || 0), 768, -R04_ZOOM * (1 + R04_K * b)]; }
function r04ZoomAt(b) { return R04_ZOOM * (R04_ZS + b) / R04_ZS; }
// The same camera in either comp: the dolly zoom, the drift, and the depth of field on a focus null at the crest's depth.
function r04Camera(comp) {
  var cam = comp.layers.addCamera("r04 camera", [1024, 768]);
  cam.autoOrient = AutoOrientType.NO_AUTO_ORIENT;            // one node: it looks straight down +z and never turns
  tr(cam).property("ADBE Orientation").setValue([0, 0, 0]);
  // Position: in along the axis on the dolly, then the truck. The two never overlap, so one Position track carries both.
  new Tk().to(R04_START, r04CamAt(R04_B0)).to(R04_LAND, r04CamAt(0), "G5").to(R04_TRUCK[1][0], r04CamAt(0, R04_TRUCK[1][1]), R04_TRUCK[1][2]).on(pos(cam));
  // Zoom: the same frames and graph as the dolly, so the held depth never moves.
  var opt = function () { return cam.property("ADBE Camera Options Group"); };
  new Tk().to(R04_START, r04ZoomAt(R04_B0)).to(R04_LAND, r04ZoomAt(0), "G5").on(opt().property("ADBE Camera Zoom"));
  // Depth of field: the film's blur level and iris (camera_rig.jsx CAM_DOF), aperture R04_APERTURE; the focus is this scene's.
  var dof = (typeof CAM_DOF != "undefined") ? CAM_DOF : {aperture: 800, blur: 100, iris: 9, roundness: 100};
  var f = comp.layers.addNull(comp.duration);
  f.name = "r04 focus";
  f.threeDLayer = true;
  anc(f).setValue([0, 0, 0]);
  pos(f).setValue([1024, 768, R04_ZOOM * (R04_K * R04_ZF - 1)]);
  f.enabled = false;
  opt().property("ADBE Camera Depth of Field").setValue(1);
  opt().property("ADBE Camera Aperture").setValue(R04_APERTURE);
  opt().property("ADBE Camera Blur Level").setValue(dof.blur);
  opt().property("ADBE Iris Shape").setValue(dof.iris);
  opt().property("ADBE Iris Roundness").setValue(dof.roundness);
  // The focus distance is the null's distance along the camera's line of sight, so the focus stays on it through the dolly and the drift.
  opt().property("ADBE Camera Focus Distance").expression = 'var p = thisComp.layer("r04 focus").toWorld([0, 0, 0]); var e = toWorld([0, 0, 0]); ' +
    'var v = normalize(sub(toWorld([0, 0, 1]), e)); dot(sub(p, e), v);';
  try { cam.motionBlur = false; } catch (e0) {}
  return cam;
}
// A layer as a card at depth Z (v9's units, set K times deeper): it looks exactly as drawn when the camera is at its landing.
function r04Card(l, Z, ax, ay) {
  Z = R04_K * Z;
  l.threeDLayer = true;
  anc(l).setValue([ax, ay, 0]);
  pos(l).setValue([1024 + Z * (ax - 1024), 768 + Z * (ay - 768), R04_ZOOM * (Z - 1)]);
  scl(l).setValue([100 * Z, 100 * Z, 100 * Z]);
  return l;
}

// ---------- the rows ----------
function r04Rows(m) {
  r04Camera(m);
  var i, j, DIP = 0.045, CREEP = 0.04;
  for (i = 0; i < 40; i++) {
    var row = m.layer("row " + (i < 9 ? "0" : "") + (i + 1)), r = R04_LINES.rows[i];
    r04Card(row, R04_Z[i], 1024, 768);
    var s0 = r04Shapes(r[0], r04Gap(0)), s1 = r04Shapes(r[1], r04Gap(1)), s2 = r04Shapes(r[2], r04Gap(2)), s3 = r04Shapes(r[3], r04FullGap);
    // The breath in before the crest: stage 2 pressed down a touch, a fraction of the rise to come.
    var ys = [];
    for (j = 0; j < r[2].length; j++) ys.push(r[2][j] + DIP * (r[2][j] - r[3][j]));
    var dip = r04Shapes(ys, r04Gap(2));
    // The crest doesn't stop dead: it lands a touch short and creeps up to the frame through the reading, the front rows first, reaching it at the cut.
    var ysC = [];
    for (j = 0; j < r[3].length; j++) ysC.push(r[3][j] + CREEP * (r[2][j] - r[3][j]));
    var near = r04Shapes(ysC, r04FullGap);
    var lagL = R04_LAG_LOVE[i], lagG = R04_LAG_GRAT[i], lagM = R04_LAG_MEET[i];
    var l0 = 430 + Math.floor(lagL), l1 = 458 + Math.ceil(lagL);
    var g0 = Math.max(l1 + 1, 456 + Math.floor(lagG)), g1 = 484 + Math.ceil(lagG);
    var m0 = 490 + Math.floor(lagM), m1 = 546 + Math.ceil(lagM), d0 = Math.max(g1 + 1, m0 - 10), e1 = 584 + Math.ceil(lagM);
    var p = r3RowProps(row);
    p.line.setValue(s3.line); p.hide.setValue(s3.hide);
    p = r3RowProps(row);
    new Tk().to(l0, s0.line).to(l1, s1.line, "G5").to(g0, s1.line).to(g1, s2.line, "G5").to(d0, s2.line).to(m0, dip.line, "G5").to(m1, near.line, "G6").to(e1, s3.line, "G5").on(p.line);
    p = r3RowProps(row);
    new Tk().to(l0, s0.hide).to(l1, s1.hide, "G5").to(g0, s1.hide).to(g1, s2.hide, "G5").to(d0, s2.hide).to(m0, dip.hide, "G5").to(m1, near.hide, "G6").to(e1, s3.hide, "G5").on(p.hide);
    new Tk().to(R04_REV[i], 0).to(R04_REV[i] + R04_RAMP[i], 100, "G5").on(opa(row));
    row.motionBlur = false;
  }
}

// ---------- the lights: cards at their rows' depths, carried by the same camera ----------
// Each comes up out of the field with its colour, overshoots its level and settles, then breathes. A plate can't pass 100% opacity, so the level above rest is a second pass of the same plate, nothing at rest.
function r04Light(l, cx, cy, Z, o) {
  setAnchor(l, cx, cy);
  r04Card(l, Z, cx, cy);
  var lift = l.duplicate();
  lift.name = l.name + " lift";
  lift.parent = l;
  var p = pos(l).value, Zk = R04_K * Z;    // the card's own scale, as r04Card set it
  new Tk().to(o.f0, [p[0], p[1] + o.dy * Zk, p[2]]).to(o.f0 + o.rise, [p[0], p[1], p[2]], "G6").on(pos(l));
  new Tk().to(o.f0, [o.s * Zk, o.s * Zk, 100 * Zk]).to(o.f0 + o.rise - 6, [100 * Zk, 100 * Zk, 100 * Zk], "G6").on(scl(l));
  var a = new Tk().to(o.f0, 0).to(o.f0 + o.up, 100, "G5").to(o.settle, 100);
  sway(a, o.settle, 630, o.base, 100 - o.base, o.seedA).to(630, 100, "G5").on(opa(l));
  var b = new Tk().to(o.f0 + o.up - 12, 0).to(o.f0 + o.up + 3, o.over, "G5").to(o.settle, 0, "G5").to(o.meet, 0).to(o.meet + 14, o.flare, "G5").to(o.meet + 42, 1, "G5");
  sway(b, o.meet + 42, 630, 1.4, 1.4, o.seedB).to(630, 0, "G5").on(opa(lift));
}
// A light's name rides beside it at the light's depth and keeps its size: a null at the name's place on that card, and the text
// layer's position read off it (the only expression here, and it moves nothing on its own).
function r04Rider(c, label, Z) {
  Z = R04_K * Z;
  var p = restPos(label), n = c.layers.addNull();
  n.name = label.name + " at depth";
  n.threeDLayer = true;
  anc(n).setValue([0, 0, 0]);
  pos(n).setValue([1024 + Z * (p[0] - 1024), 768 + Z * (p[1] - 768), R04_ZOOM * (Z - 1)]);
  n.enabled = false;
  pos(label).expression = 'var n = thisComp.layer("' + n.name + '"); var q = n.toComp([0, 0, 0]); [q[0], q[1]];';
  return n;
}

// Three windows on the one ruler-marks plate, each a tick of its own.
function r04Tick(l, x0, x1, f0, f1) {
  var masks = l.property("ADBE Mask Parade"), m = masks.addProperty("ADBE Mask Atom"), s = new Shape(), n = masks.numProperties;
  s.vertices = [[x0, -2], [x1, -2], [x1, l.height + 2], [x0, l.height + 2]];
  s.closed = true;
  m.property("ADBE Mask Shape").setValue(s);
  new Tk().to(f0, 0).to(f1, 100, "G1").on(l.property("ADBE Mask Parade").property(n).property("ADBE Mask Opacity"));
}

// The colour while the camera is off its landing: the frame's own plate, through the same matte (cam3/r04/gen_plates3.py).
// Each light brings its own colour: until gratitude's light comes up the plate's sky is held back (52%, 454-484), and until the crest rises
// its white, which belongs to the meeting (85%, 506-532). Those holds are the plates' straight alpha, worked out on the rows where they are
// drawn, so they ride the field through the dolly zoom. At the landing they are nothing.
// R3 Verse lets the picture go at 640; the approved plate takes over after that, off by the drift (unseen).
var R04_PLATES = [424, 640];
function r04MovingPlate(c, plate) {
  var io = new ImportOptions(new File(ROOT + "AE/assets/restyle3/r04/cam3/lines_colour_00424.png"));
  io.sequence = true;
  io.forceAlphabetical = true;
  var it = app.project.importFile(io), n = R04_PLATES[1] - R04_PLATES[0] + 1;
  it.name = "r04 cam3 lines_colour " + R04_PLATES[0] + "-" + R04_PLATES[1];
  it.parentFolder = R3.plates;
  it.mainSource.conformFrameRate = FPS;
  it.mainSource.alphaMode = AlphaMode.STRAIGHT;
  if (Math.abs(it.duration * FPS - n) > 0.5) throw new Error("r04 plate sequence is " + Math.round(it.duration * FPS) + " frames, " + n + " wanted");
  var seq = c.layers.add(it);
  seq.name = "field lines colour (moving)";
  seq.startTime = R04_PLATES[0] / FPS;
  seq.moveAfter(plate);
  seq.setTrackMatte(c.layer("field lines matte"), TrackMatteType.LUMA);
  seq.outPoint = (R04_PLATES[1] + 1) / FPS;
  plate.inPoint = (R04_PLATES[1] + 1) / FPS;
  return seq;
}

function animR04(c, L) {
  // ---------- the field comes up, carried in by the camera ----------
  r04Rows(c.layer("field lines matte").source);
  var lines = r04MovingPlate(c, L["field lines"]);
  // The plate climbs with each swell, so the light seems to arrive with them; a little higher than v9 through the dolly, so the rows the
  // camera stretches can be seen stretching.
  new Tk().to(432, 38).to(470, 60, "G5").to(492, 78, "G5").to(502, 78).to(544, 100, "G6").on(opa(lines));
  // The instruments come on as the camera lands: the ruler first, the scale once the creep has put its rows under its ticks.
  reveal(L["ruler"], "right", 504, 540, "G5", 70);
  reveal(L["scale"], "bottom", 540, 575, "G5", 36);

  // ---------- the lights, at their depths, under the same camera as the rows ----------
  r04Camera(c);
  r04Light(L["light love"], 492, 856, R04_Z_LOVE, {f0: 430, rise: 44, dy: 36, s: 84, up: 24, settle: 482, base: 97.5, seedA: 2, over: 8, meet: 506, flare: 6, seedB: 3});
  r04Light(L["light gratitude"], 1444, 952, R04_Z_GRAT, {f0: 453, rise: 36, dy: 26, s: 88, up: 19, settle: 498, base: 97, seedA: 4, over: 10, meet: 509, flare: 7, seedB: 5});
  r04Rider(c, L["label love"], R04_Z_LOVE);
  r04Rider(c, L["label gratitude"], R04_Z_GRAT);
  evoIn(L["label love"], 456, {delay: 1.2, up: 30});
  evoIn(L["label gratitude"], 478, {delay: 1.2, up: 30});
  // Each source's mark climbs out of the ruler once the ruler is under it, and its tick lights a beat after.
  reveal(L["mark love"], "bottom", 512, 540, "G5", 28);
  r04Tick(L["ruler marks"], -8, 200, 516, 524);
  reveal(L["mark gratitude"], "bottom", 516, 544, "G5", 28);
  r04Tick(L["ruler marks"], 800, 972, 520, 527);

  // ---------- the meeting: its name is there first and the crest rises to it, which gives it its three seconds before the next card's wipe reaches it ----------
  // The bloom comes up with the crest, then breathes a few percent out of step with the lights, so the hold never freezes.
  sway(new Tk().to(516, 0).to(550, 100, "G5"), 550, 660, 96.5, 3.5, 6).on(opa(L["field bloom"]));
  reveal(L["mark meeting"], "bottom", 508, 536, "G6", 28);
  r04Tick(L["ruler marks"], 300, 700, 519, 526);
  reveal(L["meeting leader"], "left", 510, 522, "G1");
  opIn(L["meeting plate"], 513, 525, "G5");
  evoIn(L["meeting label"], 513, {delay: 1.2, up: 30});
}
