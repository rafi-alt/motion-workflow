// Builds the ADNAN IRL outro (1920x1080 + 1080x1920, 24 fps, 6 s) from the banner assets.
// Run in After Effects: File > Scripts > Run Script File... (needs "outro assets" from make_cutouts.py)
// Client brief (v2): just the background; the face pops in, rises a little on a keyframe,
// then the social handles come in underneath.
// Moves run 10-18 frames on an extended ease (quick launch, soft tail) and the camera drifts throughout,
// so something is always moving without anything feeling slow.
(function () {
    var ROOT = "<project>";
    var AS = ROOT + "Graphics/outro assets/";
    var AI_FILE = ROOT + "Graphics/drive-download-20261026T163837Z-1-001/Creator IRL.ai";
    var OUT_AEP = ROOT + "Creator IRL Outro.aep";
    var RENDERS = ROOT + "renders/";
    var W = 1920, H = 1080, FPS = 24, DUR = 6, END = DUR * FPS;
    var K = W / 2667; // banner px -> comp px

    var logFile = new File(AS + "build_log.txt");
    logFile.open("w"); logFile.close();
    function log(s) { logFile.open("a"); logFile.writeln(s); logFile.close(); }

    function readJSON(p) { var fl = new File(p); fl.open("r"); var s = fl.read(); fl.close(); return eval("(" + s + ")"); }
    var R = readJSON(AS + "rects.json");

    // ---------- helpers ----------
    function fr(n) { return n / FPS; }
    function col(c) { return [c[0] / 255, c[1] / 255, c[2] / 255]; }
    function add(a, dx, dy) { return [a[0] + dx, a[1] + dy]; }
    function mul(b, x, y) { return [b[0] * x, b[1] * (y === undefined ? x : y)]; }
    function T(L, n) { return L.property("ADBE Transform Group").property(n); }
    function xy(v) { return [v[0], v[1]]; }

    function easeDims(p) {
        if (p.propertyValueType === PropertyValueType.TwoD) return 2;
        if (p.propertyValueType === PropertyValueType.ThreeD) return 3;
        return 1;
    }
    function eases(n, inf) { var a = []; for (var d = 0; d < n; d++) a.push(new KeyframeEase(0, inf)); return a; }
    // keys: [frame, value]. Every segment uses the Flow "slow fast" curve, cubic-bezier(0.396, 0, 0, 1):
    // each key leaves at speed 0 with 39.6% influence and arrives at speed 0 with 100% influence. No linear keys.
    var FLOW_OUT = 39.635, FLOW_IN = 100;
    function anim(p, keys) {
        var i, d;
        for (i = 0; i < keys.length; i++) p.setValueAtTime(fr(keys[i][0]), keys[i][1]);
        var n = easeDims(p);
        for (i = 1; i <= p.numKeys; i++) {
            if (p.propertyValueType === PropertyValueType.TwoD_SPATIAL || p.propertyValueType === PropertyValueType.ThreeD_SPATIAL) {
                var z = []; for (d = 0; d < p.keyValue(i).length; d++) z.push(0);
                p.setSpatialTangentsAtKey(i, z, z);
            }
            p.setInterpolationTypeAtKey(i, KeyframeInterpolationType.BEZIER);
            p.setTemporalEaseAtKey(i, eases(n, FLOW_IN), eases(n, FLOW_OUT));
        }
    }
    // one move from a to b over d frames starting at frame s.
    // Transform moves overshoot by `over` (default OVER) of their distance at 3/4 of the move, then settle 3 frames after it ends.
    var OVER = 0.07, OVER_PROPS = { "ADBE Position": 1, "ADBE Scale": 1, "ADBE Rotate Z": 1 };
    function past(a, b, k) {
        if (typeof b === "number") return b + (b - a) * k;
        var o = []; for (var i = 0; i < b.length; i++) o.push(b[i] + (b[i] - a[i]) * k); return o;
    }
    function move(p, s, d, a, b, over) {
        if (OVER_PROPS[p.matchName]) anim(p, [[s, a], [s + Math.round(d * 0.75), past(a, b, over === undefined ? OVER : over)], [s + d + 3, b]]);
        else anim(p, [[s, a], [s + d, b]]);
    }

    function shape(verts, closed) { var s = new Shape(); s.vertices = verts; s.closed = closed !== false; return s; }
    function rectShape(x0, y0, x1, y1) { return shape([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]); }

    // Shape layer whose content coordinates equal comp coordinates; transforms pivot around `pivot`.
    function newShapeLayer(c, name, pivot) {
        var L = c.layers.addShape(); L.name = name;
        T(L, "ADBE Anchor Point").setValue(pivot); T(L, "ADBE Position").setValue(pivot);
        L.motionBlur = true;
        return L;
    }
    function G(L, name) { return L.property("ADBE Root Vectors Group").property(name); }
    function V(L, name) { return G(L, name).property("ADBE Vectors Group"); }
    function trimP(L, name, n) { return V(L, name).property("ADBE Vector Filter - Trim").property(n); }
    function gT(L, name, n) { return G(L, name).property("ADBE Vector Transform Group").property(n); }
    // One group: path or ellipse, optional trim, fill and/or stroke. Properties are re-fetched after each add.
    function addGroup(L, name, o) {
        L.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group").name = name;
        if (o.path) V(L, name).addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape").setValue(o.path);
        if (o.ellipse) {
            V(L, name).addProperty("ADBE Vector Shape - Ellipse");
            V(L, name).property("ADBE Vector Shape - Ellipse").property("ADBE Vector Ellipse Size").setValue(o.ellipse);
            V(L, name).property("ADBE Vector Shape - Ellipse").property("ADBE Vector Ellipse Position").setValue(o.at);
        }
        if (o.rect) {
            V(L, name).addProperty("ADBE Vector Shape - Rect");
            V(L, name).property("ADBE Vector Shape - Rect").property("ADBE Vector Rect Size").setValue(o.rect);
            V(L, name).property("ADBE Vector Shape - Rect").property("ADBE Vector Rect Roundness").setValue(o.round || 0);
        }
        // `hole`: a second path cut out of the first one (even-odd fill)
        if (o.hole) V(L, name).addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape").setValue(o.hole);
        if (o.trim) V(L, name).addProperty("ADBE Vector Filter - Trim");
        if (o.fill) {
            V(L, name).addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue(col(o.fill));
            if (o.hole) V(L, name).property("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Rule").setValue(2);
        }
        if (o.stroke) {
            V(L, name).addProperty("ADBE Vector Graphic - Stroke");
            var st = function () { return V(L, name).property("ADBE Vector Graphic - Stroke"); };
            st().property("ADBE Vector Stroke Color").setValue(col(o.stroke));
            st().property("ADBE Vector Stroke Width").setValue(o.width || 2);
            st().property("ADBE Vector Stroke Line Cap").setValue(o.cap || 1);
            if (o.dash) {
                try {
                    st().property("ADBE Vector Stroke Dashes").addProperty("ADBE Vector Stroke Dash 1");
                    st().property("ADBE Vector Stroke Dashes").addProperty("ADBE Vector Stroke Gap 1");
                    st().property("ADBE Vector Stroke Dashes").property("ADBE Vector Stroke Dash 1").setValue(o.dash[0]);
                    st().property("ADBE Vector Stroke Dashes").property("ADBE Vector Stroke Gap 1").setValue(o.dash[1]);
                } catch (e) { log("dash skipped: " + e); }
            }
        }
    }
    function setColorParam(fx, c) {
        for (var i = 1; i <= fx.numProperties; i++) {
            if (fx.property(i).propertyValueType === PropertyValueType.COLOR) { fx.property(i).setValue(col(c)); return; }
        }
    }

    // ---------- project ----------
    if (app.project.numItems > 0) app.newProject();
    var proj = app.project;
    var root = proj.items.addFolder("Creator IRL Outro");
    var fAssets = proj.items.addFolder("Assets"); fAssets.parentFolder = root;
    var fPre = proj.items.addFolder("Precomps"); fPre.parentFolder = root;

    function mkComp(name, folder) {
        var c = proj.items.addComp(name, W, H, 1, DUR, FPS);
        c.parentFolder = folder || fPre; c.motionBlur = true;
        return c;
    }

    var FT = {};
    function footage(name) {
        if (!FT[name]) { FT[name] = proj.importFile(new ImportOptions(new File(AS + name + ".png"))); FT[name].parentFolder = fAssets; }
        return FT[name];
    }
    // Places a banner cutout at its banner position; (ax, ay) = anchor as a fraction of the image.
    function cut(c, name, ax, ay) {
        var r = R[name], ft = footage(name);
        var L = c.layers.add(ft); L.name = name; L.outPoint = DUR;
        T(L, "ADBE Anchor Point").setValue([ft.width * ax, ft.height * ay]);
        T(L, "ADBE Position").setValue([(r[0] + (r[2] - r[0]) * ax) * K, (r[1] + (r[3] - r[1]) * ay) * K]);
        T(L, "ADBE Scale").setValue([K * 100, K * 100]);
        L.motionBlur = true;
        return L;
    }

    var io = new ImportOptions(new File(AI_FILE));
    if (io.canImportAs(ImportAsType.FOOTAGE)) io.importAs = ImportAsType.FOOTAGE;
    var aiFt = proj.importFile(io); aiFt.parentFolder = fAssets;
    log("AI footage " + aiFt.width + "x" + aiFt.height);

    // The AI holds the face plus a full-artboard gradient background on one layer:
    // convert it to shapes and delete the root group that spans the artboard.
    function rectOf(L) { return L.sourceRectAtTime(0, false); }
    function aiFaceShapes(c) {
        var src = c.layers.add(aiFt);
        c.openInViewer();
        for (var i = 1; i <= c.numLayers; i++) c.layer(i).selected = false;
        src.selected = true;
        app.executeCommand(app.findMenuCommandId("Create Shapes from Vector Layer") || 3973);
        var S = c.layer(1);
        src.remove();
        var groups = S.property("ADBE Root Vectors Group"), full = rectOf(S);
        log("AI shapes: " + groups.numProperties + " root groups, full rect " + full.width + "x" + full.height);
        for (var g = groups.numProperties; g >= 1; g--) {
            groups.property(g).enabled = false;
            var r = rectOf(S);
            groups.property(g).enabled = true;
            if (r.width < full.width * 0.8) { log("removing AI background group " + g + " (" + groups.property(g).name + ")"); groups.property(g).remove(); break; }
        }
        return S;
    }

    var fC = mkComp("02 Face");
    var face = aiFaceShapes(fC);
    face.name = "Face (AI vector)"; face.motionBlur = true;
    var fr0 = rectOf(face), FB = R.face_banner;
    log("face shapes rect " + fr0.left + "," + fr0.top + " " + fr0.width + "x" + fr0.height);
    var faceAnchor = [fr0.left + fr0.width / 2, fr0.top + fr0.height / 2];
    var Fs = ((FB[2] - FB[0]) * K / fr0.width + (FB[3] - FB[1]) * K / fr0.height) / 2 * 100;
    var Fpos = [(FB[0] + FB[2]) / 2 * K, (FB[1] + FB[3]) / 2 * K];
    T(face, "ADBE Anchor Point").setValue(faceAnchor);
    var SB = [K * 100, K * 100]; // base scale of every banner cutout

    // ---------- 01 BG ----------
    var bgC = mkComp("01 BG");
    var base = bgC.layers.addSolid(col([255, 255, 40]), "Gradient", W, H, 1, DUR);
    base.property("ADBE Effect Parade").addProperty("ADBE Ramp");
    var rp = base.property("ADBE Effect Parade").property("ADBE Ramp");
    rp.property("ADBE Ramp-0001").setValue([900, 600]);
    rp.property("ADBE Ramp-0002").setValue(col([255, 255, 40]));
    rp.property("ADBE Ramp-0003").setValue([1050, 1080]);
    rp.property("ADBE Ramp-0004").setValue(col([255, 185, 6]));

    face.copyToComp(bgC);
    var wm = bgC.layer(1); wm.name = "Face Watermark"; wm.motionBlur = false;
    wm.property("ADBE Effect Parade").addProperty("ADBE Fill");
    setColorParam(wm.property("ADBE Effect Parade").property("ADBE Fill"), [235, 130, 0]);
    T(wm, "ADBE Anchor Point").setValue(faceAnchor);
    T(wm, "ADBE Position").setValue([1046, 575]);
    anim(T(wm, "ADBE Scale"), [[0, [Fs * 4.15, Fs * 4.15]], [END, [Fs * 3.8, Fs * 3.8]]]);
    move(T(wm, "ADBE Opacity"), 0, 14, 0, 7);

    var grid = newShapeLayer(bgC, "Grid Lines", [0, 0]);
    var gy = 982 * K; // the banner's ground line
    var lines = [
        ["h1", [[0, gy], [W, gy]], 2, null], ["h2", [[0, 773], [W, 773]], 6, [8, 8]], ["h3", [[0, 811], [W, 811]], 8, [8, 8]],
        ["h4", [[1290, 529], [W, 529]], 10, null], ["v1", [[360, gy], [360, H]], 4, null], ["v2", [[595, gy], [595, H]], 6, null],
        ["v3", [[926, gy], [926, H]], 8, null], ["v4", [[1282, gy], [1282, H]], 10, null], ["v5", [[1512, 0], [1512, H]], 3, null]
    ];
    for (var li = 0; li < lines.length; li++) {
        var ln = lines[li];
        addGroup(grid, ln[0], { path: shape(ln[1], false), trim: true, stroke: [255, 250, 175], width: 1.5, dash: ln[3] });
        move(trimP(grid, ln[0], "ADBE Vector Trim End"), ln[2], 16, 0, 100);
    }
    T(grid, "ADBE Opacity").setValue(45);

    var slabs = newShapeLayer(bgC, "Corner Slabs", [0, 0]);
    addGroup(slabs, "TL slab", { path: shape([[0, 0], [281, 0], [0, 281]]), fill: [255, 184, 33] });
    addGroup(slabs, "TL stripe", { path: shape([[0, 0], [328, 0], [0, 328]]), fill: [255, 215, 45] });
    addGroup(slabs, "BR slab", { path: shape([[W, 709], [W, H], [1440, H]]), fill: [253, 152, 0] });
    move(gT(slabs, "TL slab", "ADBE Vector Position"), 0, 14, [-300, -300], [0, 0]);
    move(gT(slabs, "TL stripe", "ADBE Vector Position"), 2, 14, [-340, -340], [0, 0]);
    move(gT(slabs, "BR slab", "ADBE Vector Position"), 1, 14, [520, 400], [0, 0]);

    // ---------- 02 Face ----------
    // Built at its banner spot (Fpos); the CTRL Face null places and sizes it per cut.
    // Head: pops in a little low (3-16), rises into place (22-36), then keeps drifting with small tilts.
    var RISE = 110; // pop-in spot sits this far below the rest spot (face-comp px, before the CTRL scale)
    var C0 = add(Fpos, 0, RISE), fb = [Fs, Fs];
    anim(T(face, "ADBE Position"), [[3, C0], [22, C0], [36, Fpos], [56, add(Fpos, 3, -4)], [80, add(Fpos, -2, 5)], [END, Fpos]]);
    anim(T(face, "ADBE Scale"), [[3, [0, 0]], [10, mul(fb, 1.38, 1.6)], [16, mul(fb, 1.5)], [36, fb]]);
    anim(T(face, "ADBE Rotate Z"), [[3, -25], [16, 3], [36, 0], [56, 4], [80, -3], [END, 0]]);

    // Expressions: the AI keeps both eyes and the right brow as their own vector groups,
    // and the teeth opening as a sub-path of the main head shape. Find them by their bounds (AI units).
    function pathBox(s, off) {
        var b = [1e9, 1e9, -1e9, -1e9], v = s.vertices;
        for (var n = 0; n < v.length; n++) {
            b[0] = Math.min(b[0], v[n][0] + off[0]); b[1] = Math.min(b[1], v[n][1] + off[1]);
            b[2] = Math.max(b[2], v[n][0] + off[0]); b[3] = Math.max(b[3], v[n][1] + off[1]);
        }
        return b;
    }
    function groupOff(grp) {
        var tr = grp.property("ADBE Vector Transform Group");
        var p = tr.property("ADBE Vector Position").value, a = tr.property("ADBE Vector Anchor").value;
        return [p[0] - a[0], p[1] - a[1]];
    }
    function groupBox(grp) {
        var v = grp.property("ADBE Vectors Group"), off = groupOff(grp), b = [1e9, 1e9, -1e9, -1e9];
        for (var k = 1; k <= v.numProperties; k++) {
            if (v.property(k).matchName !== "ADBE Vector Shape - Group") continue;
            var pb = pathBox(v.property(k).property("ADBE Vector Shape").value, off);
            b = [Math.min(b[0], pb[0]), Math.min(b[1], pb[1]), Math.max(b[2], pb[2]), Math.max(b[3], pb[3])];
        }
        return b;
    }
    function near(b, cx, cy, tol) { return Math.abs((b[0] + b[2]) / 2 - cx) < tol && Math.abs((b[1] + b[3]) / 2 - cy) < tol; }
    var parts = { eyeL: [549, 702], eyeR: [744, 702], brow: [735, 634], browTip: [656, 638] };
    var found = {}, mainGroup = null, mostPaths = 0;
    var rootV = face.property("ADBE Root Vectors Group");
    for (var gi = 1; gi <= rootV.numProperties; gi++) {
        var grp = rootV.property(gi), gb = groupBox(grp), np = grp.property("ADBE Vectors Group").numProperties;
        if (np > mostPaths) { mostPaths = np; mainGroup = grp.name; }
        for (var pk in parts) if (!found[pk] && near(gb, parts[pk][0], parts[pk][1], 25)) found[pk] = { name: grp.name, box: gb };
    }
    for (var fk in parts) log("face part " + fk + ": " + (found[fk] ? found[fk].name + " [" + found[fk].box.join(",") + "]" : "NOT FOUND"));

    // Re-centre a group's transform on `pv` (layer space) without moving it, so it scales/rotates in place.
    function pivotGroup(name, pv) {
        var tr = G(face, name).property("ADBE Vector Transform Group");
        var a0 = tr.property("ADBE Vector Anchor").value, p0 = tr.property("ADBE Vector Position").value;
        tr.property("ADBE Vector Anchor").setValue([pv[0] - (p0[0] - a0[0]), pv[1] - (p0[1] - a0[1])]);
        tr.property("ADBE Vector Position").setValue(pv);
    }
    function boxCenter(b) { return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; }

    var LOOK = [0, 10]; // eyes glance down at the handles
    if (found.eyeL && found.eyeR) {
        var eyes = [["eyeL", true], ["eyeR", false]];
        for (var ei = 0; ei < eyes.length; ei++) {
            var en = found[eyes[ei][0]].name, ec = boxCenter(found[eyes[ei][0]].box), winks = eyes[ei][1];
            pivotGroup(en, ec);
            var es = function (n) { return gT(face, en, n); };
            // wide-eyed on landing, blink, look at the title, back to camera; left eye winks, right eye pops a little wider
            var sk = [[4, [100, 100]], [16, [125, 125]], [30, [100, 100]],
                [44, [100, 100]], [47, [106, 8]], [50, [100, 100]]];
            if (winks) sk = sk.concat([[92, [100, 100]], [96, [108, 6]], [106, [108, 6]], [112, [100, 100]]]);
            else sk = sk.concat([[92, [100, 100]], [100, [110, 112]], [112, [104, 104]]]);
            anim(es("ADBE Vector Scale"), sk);
            anim(es("ADBE Vector Position"), [[50, ec], [58, add(ec, LOOK[0], LOOK[1])], [78, add(ec, LOOK[0], LOOK[1])], [88, ec]]);
        }
    }
    if (found.brow) {
        // one cheeky brow: up in surprise, a small lift while reading the title, then a big raise and tilt with the wink
        var bc = boxCenter(found.brow.box);
        var browGroups = [found.brow.name].concat(found.browTip ? [found.browTip.name] : []);
        for (var bi = 0; bi < browGroups.length; bi++) {
            pivotGroup(browGroups[bi], bc);
            anim(gT(face, browGroups[bi], "ADBE Vector Position"), [[4, bc], [16, add(bc, 0, -24)], [30, bc], [50, bc], [58, add(bc, 0, -10)], [100, add(bc, 0, -30)], [END, add(bc, 0, -26)]]);
            anim(gT(face, browGroups[bi], "ADBE Vector Rotation"), [[88, 0], [100, -9], [END, -7]]);
        }
    }
    // Mouth: scale the teeth opening (a hole in the head shape) for an open "woo" on landing and a grin at the end.
    var mouthV = G(face, mainGroup).property("ADBE Vectors Group"), mOff = groupOff(G(face, mainGroup)), mouthIdx = 0;
    for (var mk = 1; mk <= mouthV.numProperties; mk++) {
        if (mouthV.property(mk).matchName !== "ADBE Vector Shape - Group") continue;
        var mb = pathBox(mouthV.property(mk).property("ADBE Vector Shape").value, mOff);
        if (near(mb, 647, 850, 25) && mb[2] - mb[0] > 120) { mouthIdx = mk; break; }
    }
    log("mouth path " + (mouthIdx ? mainGroup + " / " + mouthV.property(mouthIdx).name : "NOT FOUND"));
    if (mouthIdx) {
        var mp = mouthV.property(mouthIdx).property("ADBE Vector Shape"), m0 = mp.value;
        var mbx = pathBox(m0, [0, 0]), mpv = [(mbx[0] + mbx[2]) / 2, mbx[1] + (mbx[3] - mbx[1]) * 0.62];
        var mouth = function (sx, sy) {
            var s = new Shape(), vs = [], it = [], ot = [], v = m0.vertices;
            for (var n = 0; n < v.length; n++) {
                vs.push([mpv[0] + (v[n][0] - mpv[0]) * sx, mpv[1] + (v[n][1] - mpv[1]) * sy]);
                it.push([m0.inTangents[n][0] * sx, m0.inTangents[n][1] * sy]);
                ot.push([m0.outTangents[n][0] * sx, m0.outTangents[n][1] * sy]);
            }
            s.vertices = vs; s.inTangents = it; s.outTangents = ot; s.closed = m0.closed;
            return s;
        };
        anim(mp, [[4, mouth(1, 1)], [16, mouth(1.08, 1.32)], [30, mouth(1, 1)], [88, mouth(1, 1)], [100, mouth(1.14, 1.26)], [END, mouth(1.12, 1.22)]]);
    }

    var crown = cut(fC, "crown", 0.5, 1.0);
    var sparks = cut(fC, "sparks", 0.0, 0.5);
    fC.time = fr(36); // head is exactly at rest on this key, so parenting keeps both in place
    crown.parent = face; sparks.parent = face;
    var cb = xy(T(crown, "ADBE Scale").value), cr = T(crown, "ADBE Rotate Z").value;
    anim(T(crown, "ADBE Scale"), [[64, [0, 0]], [72, mul(cb, 1.2)], [80, cb]]);
    anim(T(crown, "ADBE Rotate Z"), [[64, cr - 35], [80, cr], [END, cr + 4]]);
    move(T(crown, "ADBE Opacity"), 64, 6, 0, 100);
    var sb = xy(T(sparks, "ADBE Scale").value);
    anim(T(sparks, "ADBE Scale"), [[68, mul(sb, 0.2)], [84, sb], [END, mul(sb, 1.08)]]);
    move(T(sparks, "ADBE Opacity"), 68, 6, 0, 100);

    // ---------- 03 Handles ----------
    // One row per platform: drawn icon + handle, left-aligned in a column centred under the face.
    var hC = mkComp("03 Handles");
    var INK = [25, 18, 0], ICON = 56, GAP = 26, ROW = 90, HX = W / 2, HY = 730;
    var HANDLES = [["Instagram", "@theadnan.irl"], ["Facebook", "Creator IRL"], ["YouTube", "Creator IRL"], ["TikTok", "Adnan_IRL"]];
    function hasFont(n) { try { return app.fonts.getFontsByPostScriptName(n).length > 0; } catch (e) { return false; } }
    var HFONT = hasFont("Montserrat-SemiBold") ? "Montserrat-SemiBold" : "Montserrat-Medium";
    // the Facebook "f", cut out of the circle (icon px, centred on 0,0)
    var F_PATH = [[-4, 27.6], [-4, 2], [-11, 2], [-11, -7], [-4, -7], [-4, -13], [-2, -18.5], [3, -21], [11, -21], [11, -13],
        [5.5, -13], [4, -11.5], [4, -7], [11, -7], [10, 2], [4, 2], [4, 27.6]];
    function icon(c, kind) {
        var L = newShapeLayer(c, kind + " icon", [0, 0]);
        if (kind === "Instagram") {
            addGroup(L, "frame", { rect: [ICON - 5, ICON - 5], round: 15, stroke: INK, width: 5 });
            addGroup(L, "lens", { ellipse: [25, 25], at: [0, 0], stroke: INK, width: 5 });
            addGroup(L, "dot", { ellipse: [7, 7], at: [14, -14], fill: INK });
        } else if (kind === "Facebook") {
            addGroup(L, "f", { ellipse: [ICON, ICON], at: [0, 0], hole: shape(F_PATH), fill: INK });
        } else if (kind === "TikTok") {
            // music note: stem + flag, and the round note head overlapping the stem's foot
            addGroup(L, "stem", { path: shape([[-1, -26], [7, -26], [9, -19], [14, -15], [21, -14], [21, -6], [13, -7], [7, -10], [7, 12], [-1, 12]]), fill: INK });
            addGroup(L, "head", { ellipse: [24, 24], at: [-7, 12], fill: INK });
        } else {
            addGroup(L, "play", { rect: [ICON + 6, ICON * 0.72], round: 12, hole: shape([[-8, -11], [13, 0], [-8, 11]]), fill: INK });
        }
        return L;
    }
    var rows = [], colW = 0;
    for (var hi = 0; hi < HANDLES.length; hi++) {
        var ic = icon(hC, HANDLES[hi][0]);
        var tx = hC.layers.addText(HANDLES[hi][1]); tx.name = HANDLES[hi][0] + " handle"; tx.motionBlur = true;
        var tdp = tx.property("ADBE Text Properties").property("ADBE Text Document"), td = tdp.value;
        try { td.resetCharStyle(); } catch (e) {}
        td.font = HFONT; td.fontSize = 46; td.applyFill = true; td.fillColor = col(INK);
        td.applyStroke = false; td.tracking = 0; td.justification = ParagraphJustification.LEFT_JUSTIFY;
        tdp.setValue(td);
        var tb = tx.sourceRectAtTime(0, false);
        T(tx, "ADBE Anchor Point").setValue([tb.left, tb.top + tb.height / 2]);
        rows.push({ ic: ic, tx: tx }); colW = Math.max(colW, ICON + GAP + tb.width);
    }
    log("handles font " + HFONT + ", column " + colW + " px wide");
    // Kept minimal so the face stays the focus: each row (icon + handle together) just rises 30 px
    // and fades in, no overshoot, 4 frames apart from frame 42, then holds still.
    var hTop = HY - (rows.length - 1) * ROW / 2, hLeft = HX - colW / 2, hLayers = [];
    for (hi = 0; hi < rows.length; hi++) {
        var ry = hTop + hi * ROW, hs = 42 + hi * 4, icP = [hLeft + ICON / 2, ry], txP = [hLeft + ICON + GAP, ry];
        var parts2 = [[rows[hi].ic, icP], [rows[hi].tx, txP]];
        for (var pj = 0; pj < parts2.length; pj++) {
            move(T(parts2[pj][0], "ADBE Position"), hs, 14, add(parts2[pj][1], 0, 30), parts2[pj][1], 0);
            move(T(parts2[pj][0], "ADBE Opacity"), hs, 10, 0, 100);
        }
        hLayers.push(rows[hi].ic, rows[hi].tx);
    }

    // ---------- control nulls ----------
    // One unkeyed null per element group, sitting at the group's resting centre (or `at`).
    // Move, scale or rotate a null to adjust that whole group without touching its animation.
    // With `mv`, a keyed "MOVE" null is stacked between the CTRL null and the layers: its follow-through
    // move starts at mv.t, a few frames before the layers' own entrance ends, so one motion hands off
    // to the next without stopping. mv = { t, pos: [dx, dy], scale: %, rot: degrees }, all reached at END.
    function ctrlNull(c, name, layers, at, mv) {
        if (!at) {
            var sx = 0, sy = 0;
            for (var i = 0; i < layers.length; i++) { var p = T(layers[i], "ADBE Position").valueAtTime(fr(END), false); sx += p[0]; sy += p[1]; }
            at = [sx / layers.length, sy / layers.length];
        }
        var n = c.layers.addNull(DUR); n.name = "CTRL " + name;
        T(n, "ADBE Position").setValue(at);
        var holder = n;
        if (mv) {
            holder = c.layers.addNull(DUR); holder.name = "MOVE " + name;
            T(holder, "ADBE Position").setValue(at);
            holder.parent = n;
            var p0 = xy(T(holder, "ADBE Position").value);
            if (mv.pos) anim(T(holder, "ADBE Position"), [[mv.t, p0], [END, add(p0, mv.pos[0], mv.pos[1])]]);
            if (mv.scale) anim(T(holder, "ADBE Scale"), [[mv.t, [100, 100]], [END, [mv.scale, mv.scale]]]);
            if (mv.rot) anim(T(holder, "ADBE Rotate Z"), [[mv.t, 0], [END, mv.rot]]);
        }
        for (var j = 0; j < layers.length; j++) layers[j].parent = holder;
        return n;
    }
    ctrlNull(bgC, "Watermark", [wm]);
    ctrlNull(bgC, "Grid Lines", [grid], [W / 2, H / 2]);
    ctrlNull(bgC, "Corner Slabs", [slabs], [W / 2, H / 2], { t: 12, scale: 104 });
    var cF = ctrlNull(fC, "Face", [face], Fpos, { t: 30, scale: 103 });
    T(cF, "ADBE Position").setValue([960, 340]); T(cF, "ADBE Scale").setValue([130, 130]); // face rest spot + size, 16:9
    ctrlNull(hC, "Handles", hLayers, [HX, HY]); // no drift: the handles hold still once they land

    // ---------- main ----------
    var main = mkComp("Creator IRL Outro", root);
    fillMain(main, [bgC, fC, hC]);

    // Stacks the precomps in a main comp with grain, flash, the camera push and the SFX markers.
    function fillMain(mc, comps) {
        var w = mc.width, h = mc.height, pre = [];
        for (var k = 0; k < comps.length; k++) {
            pre.push(mc.layers.add(comps[k]));
            pre[k].collapseTransformation = true; pre[k].motionBlur = true;
        }
        var grain = mc.layers.addSolid([0.5, 0.5, 0.5], "Grain", w, h, 1, DUR);
        grain.adjustmentLayer = true;
        grain.property("ADBE Effect Parade").addProperty("ADBE Noise");
        grain.property("ADBE Effect Parade").property("ADBE Noise").property(1).setValue(3.5);
        try { grain.property("ADBE Effect Parade").property("ADBE Noise").property(2).setValue(0); } catch (e) {}

        var flash = mc.layers.addSolid(col([255, 255, 225]), "Flash", w, h, 1, DUR);
        move(T(flash, "ADBE Opacity"), 0, 8, 60, 0);

        // slow push across the whole outro, no shake
        var ctrl = mc.layers.addNull(DUR); ctrl.name = "CTRL Camera (push)";
        T(ctrl, "ADBE Position").setValue([w / 2, h / 2]);
        for (k = 1; k < pre.length; k++) pre[k].parent = ctrl;
        anim(T(ctrl, "ADBE Scale"), [[0, [100, 100]], [END, [105, 105]]]);
        anim(T(pre[0], "ADBE Scale"), [[0, [112, 112]], [30, [103, 103]], [END, [100, 100]]]);

        var sfx = [[0, "SFX: whoosh"], [10, "SFX: pop / bass hit (face lands)"], [22, "SFX: swoosh (face rises)"],
            [42, "SFX: soft whoosh (handles rise)"], [45, "SFX: blink"],
            [64, "SFX: ding (crown)"], [94, "SFX: wink / sparkle"]];
        for (var m = 0; m < sfx.length; m++) mc.markerProperty.setValueAtTime(fr(sfx[m][0]), new MarkerValue(sfx[m][1]));
    }

    // ---------- 9:16 version ----------
    // Duplicates the precomps at 1080x1920 and repositions each group through its CTRL null:
    // face (180%) in the upper middle, handles (135%) below it. All animation carries over unchanged.
    var VW = 1080, VH = 1920;
    var fPreV = proj.items.addFolder("Precomps 9x16"); fPreV.parentFolder = root;
    function vComp(c) {
        var d = c.duplicate(); d.name = c.name + " 9x16"; d.parentFolder = fPreV;
        d.width = VW; d.height = VH;
        return d;
    }
    function shift(c, name, dx, dy) {
        var p = T(c.layer(name), "ADBE Position"), v = p.value;
        p.setValue([v[0] + dx, v[1] + dy]);
    }
    var GY = 1650 - gy; // grid ground line sits at y 1650

    var vBG = vComp(bgC);
    T(vBG.layer("Gradient"), "ADBE Position").setValue([VW / 2, VH / 2]);
    T(vBG.layer("Gradient"), "ADBE Scale").setValue([VH / H * 100, VH / H * 100]);
    T(vBG.layer("CTRL Watermark"), "ADBE Position").setValue([VW / 2, 900]);
    T(vBG.layer("CTRL Watermark"), "ADBE Scale").setValue([160, 160]);
    shift(vBG, "CTRL Grid Lines", (VW - W) / 2, GY);
    V(vBG.layer("Corner Slabs"), "BR slab").property("ADBE Vector Shape - Group").property("ADBE Vector Shape")
        .setValue(shape([[VW, VH - (H - 709)], [VW, VH], [VW - (W - 1440), VH]]));

    var vF = vComp(fC);
    T(vF.layer("CTRL Face"), "ADBE Position").setValue([540, 760]);
    T(vF.layer("CTRL Face"), "ADBE Scale").setValue([180, 180]);
    var vH = vComp(hC);
    T(vH.layer("CTRL Handles"), "ADBE Position").setValue([540, 1300]);
    T(vH.layer("CTRL Handles"), "ADBE Scale").setValue([135, 135]);

    var mainV = mkComp("Creator IRL Outro 9x16", root);
    mainV.width = VW; mainV.height = VH;
    fillMain(mainV, [vBG, vF, vH]);

    // queue both cuts so renders land in RENDERS instead of AE's default (C:) location
    var rDir = new Folder(RENDERS); if (!rDir.exists) rDir.create();
    function queue(c) {
        var om = proj.renderQueue.items.add(c).outputModule(1), ext = ".mov";
        var tpls = ["H.264 - Match Render Settings - 15 Mbps", "H.264 - Match Render Settings - 5 Mbps"];
        for (var i = 0; i < tpls.length; i++) {
            try { om.applyTemplate(tpls[i]); ext = ".mp4"; break; } catch (e) {}
        }
        om.file = new File(RENDERS + c.name + ext);
        log("queued " + om.file.fsName);
    }
    queue(main); queue(mainV);

    main.openInViewer();
    proj.save(new File(OUT_AEP));
    log("saved " + OUT_AEP);
}());
