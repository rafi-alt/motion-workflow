// One 3D camera over the whole of R3 Verse (camera pass 2, 2026-11-06): the breakdown is one space the camera travels through, word to word.
// The rig: a yaw null at the focus F -> a pitch null -> the camera, k * (W/2 - F.x, H/2 - F.y, -ZOOM) from F. F stays put on screen whatever the rig does,
// so the verse never slides off its place: yaw swings the space around it, pitch tilts it, k pushes in toward it (k 1 = the approved frame).
// The path was solved in a model (<scratch> candE), checked against After Effects' own projection, and checked frame by frame 276-1276:
// no picture's edge shows wherever a picture is revealed, header and card text keep 40 px or more from the frame's edges, card text moves under 1.7 px a frame,
// pictures under 7 (rows and rings strobe above about 6 with no motion blur; the 7 is R03 while its drawings fade).
// Every key is on the user's graphs: the swings from word to word on G4, the near-exponential in-out for big moves; pitch and pushes on G5; the last push into the cut on B1.
// Depths: the verse, rail, labels and kicker on the frame plane (z 0). R03 and R08 just behind it (z 5): their drawings line up with the rail.
// R04-R07 each face the camera as it is mid-scene, 1800 to 1200 behind the frame (each next one nearer), with their card text 350 behind,
// so verse, text and picture slide past each other as the camera swings. Each picture's overscan covers its edges for its whole time on screen.
// Render order follows the stack, not depth: an empty 2D layer between the pictures and card texts keeps each next picture wiping over the last
// and the text over the pictures, as in the approved frames. The black, the grain and the gold over the cut stay 2D: they belong to the screen.
//
// Camera pass 3 (2026-11-06), the client's "more 3D": a scene in CAM_SCENE_RIG keeps its own parts at their own depths. Its picture comp gets a copy of this
// camera, keyed the same, and its parts hang from a plane that sits exactly where its card sat in pass 2 (sceneRig). On that plane, depth 0, a part looks
// as it did on the card; deeper or nearer, it keeps its place in the frame at mid-scene and the camera's swings slide it against the rest (sceneDepth).
// In R3 Verse such a scene's layer is flat, full frame and 2D: its comp already shows the camera's view. Depth of field lives only in those comps (sceneFocus),
// so the verse, the rail, the labels and the card text, which this camera sees, stay sharp.
var CAM_ZOOM = 2400, CAM_F = [800, 260];
// [frame, value, graph arriving at this key]
var CAM_YAW = [[282, 0], [340, 0, "G5"], [520, -6.0, "G4"], [700, -2.0, "G4"], [870, 2.0, "G4"], [990, 5.0, "G4"], [1150, 1.0, "G4"], [1276, 1.5, "G5"]];
var CAM_PITCH = [[282, 0], [424, -0.6, "G5"], [616, 0.6, "G5"], [781, -0.6, "G5"], [945, 0.5, "G5"], [1121, 0.0, "G5"], [1276, 0.4, "G5"]];
var CAM_DOLLY = [[282, 1.0], [404, 0.955, "G5"], [444, 0.955, "G5"], [500, 1.0, "G5"], [590, 0.955, "G5"], [650, 1.0, "G5"], [756, 0.955, "G5"], [812, 1.0, "G5"],
                 [920, 0.955, "G5"], [976, 1.0, "G5"], [1090, 0.965, "G5"], [1240, 0.945, "G5"], [T6, 0.92, "B1"]];
// Where each scene's picture and card text face: the camera's yaw, pitch and dolly mid-scene, d behind the frame plane, m overscan.
var CAM_POSE = {
  r04: {th: -3.9978, ph: -0.1626, k: 0.99157, d: 1800, m: 1.0602},
  r05: {th: -2.0002, ph: -0.2719, k: 0.97137, d: 1600, m: 1.0431},
  r06: {th: 1.9975, ph: 0.2165, k: 0.96860, d: 1400, m: 1.0748},
  r07: {th: 3.7801, ph: 0.1292, k: 0.97387, d: 1200, m: 1.0582}
};
var CAM_TEXT_D = 350, CAM_WORLD_Z = 5;
// R03 grows 5% while its drawings fade, so its edges stay out of frame as the first swing starts.
var CAM_R03_M = [[404, 1.0], [432, 1.05, "G5"]];
var CAM_FLAT = {"black under the verse": 1, "grain": 1, "light over the cut": 1};

function camT(l) { return l.property("ADBE Transform Group"); }
function camNull(c, name, parent) {
  var n = c.layers.addNull(c.duration);
  n.name = name; n.threeDLayer = true;
  camT(n).property("ADBE Anchor Point").setValue([0, 0, 0]);
  if (parent) n.setParentWithJump(parent);
  return n;
}
function camEyeAt(k) { return [k * (W / 2 - CAM_F[0]), k * (H / 2 - CAM_F[1]), -k * CAM_ZOOM]; }
// A still copy of the rig, posed where a scene's picture faces the camera.
var CAM_TWINS = {};
function camTwin(c, key) {
  if (CAM_TWINS[c.id + ":" + key]) return CAM_TWINS[c.id + ":" + key];
  var p = CAM_POSE[key], tag = key.toUpperCase() + " faces";
  var y = camNull(c, tag + ": yaw"); camT(y).property("ADBE Position").setValue([CAM_F[0], CAM_F[1], 0]);
  var x = camNull(c, tag + ": pitch", y); camT(x).property("ADBE Position").setValue([0, 0, 0]);
  var e = camNull(c, tag + ": camera", x); camT(e).property("ADBE Position").setValue(camEyeAt(p.k));
  camT(y).property("ADBE Rotate Y").setValue(p.th);
  camT(x).property("ADBE Rotate X").setValue(p.ph);
  CAM_TWINS[c.id + ":" + key] = e;
  return e;
}
function camFull(l) {
  l.threeDLayer = true;
  var src = l.source, w = src ? src.width : W, h = src ? src.height : H;
  camT(l).property("ADBE Anchor Point").setValue([w / 2, h / 2, 0]);
  camT(l).property("ADBE Orientation").setValue([0, 0, 0]);
  camT(l).property("ADBE Rotate X").setValue(0); camT(l).property("ADBE Rotate Y").setValue(0); camT(l).property("ADBE Rotate Z").setValue(0);
}
// A full-frame layer facing the camera as it is mid-scene, d behind the frame plane, covering the frame by m.
function camFacing(c, l, key, d, m) {
  var p = CAM_POSE[key], e = camTwin(c, key);
  camFull(l);
  l.setParentWithJump(e);
  camFull(l);
  var dd = p.k * CAM_ZOOM + d, s = dd / CAM_ZOOM * m * 100;
  camT(l).property("ADBE Position").setValue([0, 0, dd]);
  camT(l).property("ADBE Scale").setValue([s, s, s]);
  return l;
}
// A full-frame layer just behind the frame plane, framing exactly as it did flat when the camera is at rest.
function camBehind(l, z) {
  camFull(l);
  camT(l).property("ADBE Position").setValue([W / 2, H / 2, z]);
  var s = (CAM_ZOOM + z) / CAM_ZOOM * 100;
  camT(l).property("ADBE Scale").setValue([s, s, s]);
  return l;
}
// Pictures and card texts: where each one goes.
function camPicture(c, l, key) {
  l.samplingQuality = LayerSamplingQuality.BICUBIC;
  if (CAM_SCENE_RIG[key]) {
    // Its comp has the camera in it, so here it is the frame itself: flat, 2D, full frame, and left 2D by frameToPlane.
    l.threeDLayer = false;
    camT(l).property("ADBE Anchor Point").setValue([W / 2, H / 2]);
    camT(l).property("ADBE Position").setValue([W / 2, H / 2]);
    camT(l).property("ADBE Scale").setValue([100, 100]);
    CAM_FLAT[l.name] = 1;
    return l;
  }
  if (CAM_POSE[key]) return camFacing(c, l, key, CAM_POSE[key].d, CAM_POSE[key].m);
  camBehind(l, CAM_WORLD_Z);
  if (key == "r03") {
    var s = (CAM_ZOOM + CAM_WORLD_Z) / CAM_ZOOM * 100, tk = new Tk();
    for (var i = 0; i < CAM_R03_M.length; i++) { var v = s * CAM_R03_M[i][1]; tk.to(CAM_R03_M[i][0], [v, v, v], CAM_R03_M[i][2]); }
    tk.on(camT(l).property("ADBE Scale"));
  }
  return l;
}
function camCardText(c, l, key) { l.samplingQuality = LayerSamplingQuality.BICUBIC; return camFacing(c, l, key, CAM_TEXT_D, 1.0); }
// Everything not yet in the space goes onto the frame plane, keys and all.
function frameToPlane(c) {
  for (var i = 1; i <= c.numLayers; i++) {
    var l = c.layer(i);
    if (l instanceof CameraLayer || l instanceof LightLayer || l.threeDLayer || CAM_FLAT[l.name]) continue;
    l.threeDLayer = true;
  }
}
// An empty 2D layer straight above l: After Effects sorts 3D layers by depth only within a run with no 2D layer in it, so this keeps l under everything above it.
function camOrderBreak(c, l) {
  if (!l.threeDLayer) return null;   // a 2D layer already keeps its place in the stack
  var b = c.layers.addShape();
  b.name = "keeps " + l.name + " under what's above";
  b.moveBefore(l);
  return b;
}
function camKeys(prop, keys, f) {
  var tk = new Tk();
  for (var i = 0; i < keys.length; i++) tk.to(keys[i][0], f(keys[i][1]), keys[i][2]);
  return tk.on(prop);
}
function buildCamera(c) {
  var cam = camRig(c, "R3 camera");
  c.renderer = "ADBE Advanced 3d";   // Classic 3D: the render order above relies on it
  return cam;
}
// The rig and its keys, in any comp: R3 Verse's own, or its copy in a scene's picture comp.
function camRig(c, name) {
  var yaw = camNull(c, "camera yaw (on the focus)");
  camT(yaw).property("ADBE Position").setValue([CAM_F[0], CAM_F[1], 0]);
  var pitch = camNull(c, "camera pitch", yaw);
  camT(pitch).property("ADBE Position").setValue([0, 0, 0]);
  var cam = c.layers.addCamera(name, [W / 2, H / 2]);
  cam.autoOrient = AutoOrientType.NO_AUTO_ORIENT;
  var co = cam.property("ADBE Camera Options Group");
  co.property("ADBE Camera Zoom").setValue(CAM_ZOOM);
  co.property("ADBE Camera Depth of Field").setValue(0);
  cam.setParentWithJump(pitch);
  camT(cam).property("ADBE Orientation").setValue([0, 0, 0]);
  camT(cam).property("ADBE Rotate X").setValue(0); camT(cam).property("ADBE Rotate Y").setValue(0); camT(cam).property("ADBE Rotate Z").setValue(0);
  camKeys(camT(yaw).property("ADBE Rotate Y"), CAM_YAW, function (v) { return v; });
  camKeys(camT(pitch).property("ADBE Rotate X"), CAM_PITCH, function (v) { return v; });
  camKeys(camT(cam).property("ADBE Position"), CAM_DOLLY, camEyeAt);
  try { cam.motionBlur = false; } catch (e) {}
  return cam;
}

// ---------- camera pass 3: a scene's own parts at their own depths ----------
// R04 keeps its own camera (its rows already stand at their depths, and its fly-in is that camera), so it stays a card here.
var CAM_SCENE_RIG = {r05: 1, r07: 1};
// Depth of field, the same lens in every scene: only the focus moves. The verse and the text in R3 Verse never get it.
// Measured in After Effects 2026 (<scratch> a point at distance d from the camera, focus at s, blurs to a disc about
// 200 x aperture x |1/d - 1/s| px across at full size, with zoom 2400. Aperture 800: 1500 px behind a plane 3900 away, about 16 px; 800 in front, about 22.
// A ten-sided iris at full roundness, so out-of-focus lights turn round, not square.
var CAM_DOF = {aperture: 800, blur: 100, iris: 9, roundness: 100};
// The camera's copy in a scene's picture comp c, and the plane its card used to be. Returns the rig every other scene* function takes.
// rig.g is the eye's distance from the plane in the plane's own units (the comp's pixels): a part at depth z is (g + z) / g times as far away.
function sceneRig(c, key) {
  var K = key.toUpperCase(), p = CAM_POSE[key];
  var cam = camRig(c, K + " camera (a copy of R3 camera)");
  var e = camTwin(c, key);
  var pl = camNull(c, K + " plane", e);
  var dd = p.k * CAM_ZOOM + p.d, s = dd / CAM_ZOOM * p.m * 100;
  camT(pl).property("ADBE Anchor Point").setValue([W / 2, H / 2, 0]);
  camT(pl).property("ADBE Position").setValue([0, 0, dd]);
  camT(pl).property("ADBE Scale").setValue([s, s, s]);
  c.renderer = "ADBE Advanced 3d";
  SCENE_RIGS[c.id] = {c: c, key: key, K: K, cam: cam, plane: pl, g: CAM_ZOOM / p.m,
          rigNames: {"camera yaw (on the focus)": 1, "camera pitch": 1}, depth0: null};
  return SCENE_RIGS[c.id];
}
var SCENE_RIGS = {};
// The build's fallback, run after each scene's own script: a scene in CAM_SCENE_RIG whose script made no rig goes onto the plane whole, which is exactly its pass 2 card.
function sceneDefault(c, key) {
  if (!CAM_SCENE_RIG[key] || SCENE_RIGS[c.id]) return null;
  var rig = sceneRig(c, key);
  sceneFlat(rig);
  return rig;
}
// A null on the plane carrying layers at depth z (comp pixels, + is away from the camera). It scales about the eye's line through the frame's centre,
// so whatever hangs from it is exactly where it was in the frame at mid-scene, at any depth; only the camera's swings tell the depths apart.
// Its depth is the Slider "depth" on it: key that (sceneDepthProp) to fly a part along its line of sight.
function sceneDepth(rig, name, z) {
  var n = camNull(rig.c, name, rig.plane);
  fxp(n).addProperty("ADBE Slider Control").name = "depth";
  sceneDepthProp(n).setValue(z);
  var f = "var z = effect(\"depth\")(1); var f = (" + rig.g + " + z) / " + rig.g + "; ";
  camT(n).property("ADBE Position").expression = f + "[" + (W / 2) + " * (1 - f), " + (H / 2) + " * (1 - f), z];";
  camT(n).property("ADBE Scale").expression = f + "[100 * f, 100 * f, 100 * f];";
  rig.rigNames[name] = 1;
  return n;
}
function sceneDepthProp(n) { return fxp(n).property("depth").property(1); }
// Hangs a layer (and its children, which go 3D with it) from a depth null, keeping its own keys: its comp coordinates are the plane's.
function sceneHost(l, n) {
  sceneMake3D(l);
  l.setParentWithJump(n);
  try { l.samplingQuality = LayerSamplingQuality.BICUBIC; } catch (e) {}   // as the card was
  return l;
}
function sceneMake3D(l) {
  if (l instanceof CameraLayer || l instanceof LightLayer) return;
  if (!l.threeDLayer) l.threeDLayer = true;
  var c = l.containingComp, i;
  for (i = 1; i <= c.numLayers; i++) { var k = c.layer(i); if (k.parent && k.parent.index == l.index) sceneMake3D(k); }
}
// Everything in the comp not yet on a depth goes onto the plane at depth 0, where it looks as the card did. keep2D: names that stay flat on the screen.
function sceneFlat(rig, keep2D) {
  var c = rig.c, list = [], i, l;
  if (!rig.depth0) rig.depth0 = sceneDepth(rig, rig.K + " depth 0", 0);
  for (i = 1; i <= c.numLayers; i++) {
    l = c.layer(i);
    if (l instanceof CameraLayer || l instanceof LightLayer || l.parent || rig.rigNames[l.name] || /^R0\d faces: /.test(l.name) || /^R0\d plane$/.test(l.name)) continue;
    if (keep2D && keep2D[l.name]) continue;
    list.push(l);
  }
  for (i = 0; i < list.length; i++) sceneHost(list[i], rig.depth0);
  return list.length;
}
// Depth of field on the scene's camera, focused on a null at depth: keys [frame, depth, graph arriving], or one [frame, depth] for a fixed focus.
// The focus distance is that null's distance along the camera's line of sight, so the focus stays on it whatever the camera does.
function sceneFocus(rig, keys) {
  var f = sceneDepth(rig, rig.K + " focus", keys[0][1]);
  if (keys.length > 1) camKeys(sceneDepthProp(f), keys, function (v) { return v; });
  var co = rig.cam.property("ADBE Camera Options Group");
  co.property("ADBE Camera Depth of Field").setValue(1);
  co.property("ADBE Camera Aperture").setValue(CAM_DOF.aperture);
  co.property("ADBE Camera Blur Level").setValue(CAM_DOF.blur);
  co.property("ADBE Iris Shape").setValue(CAM_DOF.iris);
  co.property("ADBE Iris Roundness").setValue(CAM_DOF.roundness);
  co.property("ADBE Camera Focus Distance").expression = "var p = thisComp.layer(\"" + f.name + "\").toWorld([" + (W / 2) + ", " + (H / 2) + ", 0]); " +
    "var e = toWorld([0, 0, 0]); var v = normalize(sub(toWorld([0, 0, 1]), e)); dot(sub(p, e), v);";
  rig.focus = f;
  return f;
}
