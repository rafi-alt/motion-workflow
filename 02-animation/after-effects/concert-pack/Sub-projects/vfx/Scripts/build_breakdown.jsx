// Mirabai — VFX breakdown (portfolio), in the manner of a one-shot studio breakdown:
// the full-frame shot builds up layer by layer, every layer landing on a beat of Mirabai (92 BPM),
// a white line riding every wipe, the raw plate as an inset, the passes pulled apart in 3D,
// and a before/after split to close. Built from the 4490x1920 LED version of shot 1.
// Run after build_led.jsx. Not rendered by this script.
(function () {
    var VFX = "<project>";
    var LOG = new File("D:/Temp/aevfx/out/build_log.txt");
    LOG.encoding = "UTF-8"; LOG.open("a");
    function log(s) { LOG.writeln(s); }

    var W = 4490, H = 1920, FPS = 30, TAG = " 4490x1920", K = H / 1080;
    var BEAT = 0.6502, B0 = 0.63;                      // song from 0:30, first downbeat at 0.63s
    function T(n) { return B0 + n * BEAT; }
    var WIPE = 0.45;                                   // each wipe finishes exactly on its beat
    var LINE = 8;                                      // the wipe line, px at 4490 wide
    var M = 150;                                       // one outer margin for text, inset and labels
    var CAM_FROM = T(16), CAM_TO = T(37);
    var EX0 = T(26), EX1 = T(28.5), EX2 = T(31), EX3 = T(33);     // every pass pulled apart along Z, then snapped back
    var SP0 = T(33), SP1 = T(34.5), SP2 = T(36.5), END = T(38);   // before/after split
    var TOTAL = END + 1.2;

    // type: Bahnschrift (DIN), the lettering family of the container codes in the shot
    var NAME_FONT = "Bahnschrift-BoldCondensed", BODY_FONT = "Bahnschrift", LABEL_FONT = "Bahnschrift-SemiBold";
    var NAME_SIZE = 300, BODY_SIZE = 72, LABEL_SIZE = 84;
    var BODY_BASE = H - M, NAME_BASE = H - M - BODY_SIZE * 0.75 - 48;

    // image stages: which layer groups of the shot are on, from which beat
    var STAGES = [
        { key: "Plate",        beat: 0,  on: ["plate"] },
        { key: "Character",    beat: 5,  on: ["plate", "body"], rawBody: true },
        { key: "Colour match", beat: 7,  on: ["plate", "body"] },
        { key: "Shadows",      beat: 9,  on: ["plate", "body", "shadow"] },
        { key: "Light",        beat: 11, on: ["plate", "body", "shadow", "light"] },
        { key: "Depth",        beat: 14, on: ["plate", "body", "shadow", "light", "depth"] },
        { key: "Camera",       beat: 16, on: ["plate", "body", "shadow", "light", "depth"], cam: true },
        { key: "Grade",        beat: 19, on: ["plate", "body", "shadow", "light", "depth"], cam: true, grade: true },
        { key: "Final",        beat: 22, on: ["plate", "body", "shadow", "light", "depth"], cam: true, grade: true, titleCard: true }
    ];
    // side text: [from beat, name, one plain sentence]; the last entry only marks the end
    var CAPTIONS = [
        [0,  "Mirabai",          "VFX breakdown"],
        [2,  "Plate",            "One iPhone still of the venue rooftop."],
        [5,  "Character",        "A Neil Sanders loop, timed to the song."],
        [7,  "Colour match",     "Desaturated, softened and grained to fit."],
        [9,  "Shadows",          "A cast shadow and a contact shadow."],
        [11, "Light",            "Top light, roof bounce, rim and form shadow."],
        [14, "Depth",            "Lens blur on the far skyline."],
        [16, "Camera",           "A slow push with a handheld drift."],
        [19, "Grade",            "Shinkai colour: cyan sky, gold light, bloom."],
        [22, "Final",            "Mirabai, on the Concert LED wall."],
        [26, "Layers",           "Every pass of the shot, pulled apart in depth."],
        [33, "Before and after", "One still, eight layers later."],
        [38]
    ];

    function group(name) {
        if (/^PLATE defocus/.test(name)) return "depth";
        if (/^PLATE /.test(name)) return "plate";
        if (/^LIGHT drift/.test(name)) return "depth";
        if (/ matte$| rim cut$/.test(name)) return "matte";
        if (/SHADOW/.test(name)) return "shadow";
        if (/shading|bounce|cloud shadow|form shadow|RIM light/.test(name)) return "light";
        return "body";
    }
    function findComp(name) {
        for (var i = 1; i <= app.project.numItems; i++) { var it = app.project.item(i); if (it instanceof CompItem && it.name === name) return it; }
        return null;
    }
    function tr(l, p) { return l.property("ADBE Transform Group").property(p); }
    function keys(prop, list, infl) {
        for (var k = 0; k < list.length; k++) prop.setValueAtTime(list[k][0], list[k][1]);
        for (var n = 1; n <= prop.numKeys; n++) {
            var dims = prop.value instanceof Array ? prop.value.length : 1;
            if (prop.propertyValueType === PropertyValueType.TwoD_SPATIAL || prop.propertyValueType === PropertyValueType.ThreeD_SPATIAL) dims = 1;
            var arr = []; for (var d = 0; d < dims; d++) arr.push(new KeyframeEase(0, infl || 60));
            prop.setTemporalEaseAtKey(n, arr, arr);
        }
    }
    function rect(x0, x1) {
        var s = new Shape(); s.vertices = [[x0, -10], [x1, -10], [x1, H + 10], [x0, H + 10]]; s.closed = true; return s;
    }
    function ellipse(cx, cy, rx, ry) {
        var s = new Shape(), k = 0.5523;
        s.vertices = [[cx, cy - ry], [cx + rx, cy], [cx, cy + ry], [cx - rx, cy]];
        s.inTangents = [[-rx * k, 0], [0, -ry * k], [rx * k, 0], [0, ry * k]];
        s.outTangents = [[rx * k, 0], [0, ry * k], [-rx * k, 0], [0, -ry * k]];
        s.closed = true; return s;
    }
    function mask(layer, shape, feather) {
        var m = layer.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
        m.property("ADBE Mask Shape").setValue(shape);
        m.property("ADBE Mask Feather").setValue([feather, feather]);
        return m;
    }
    function text(comp, str, font, size, pos, tracking, just) {
        var t = comp.layers.addText(str);
        var td = t.property("ADBE Text Properties").property("ADBE Text Document"), doc = td.value;
        doc.font = font; doc.fontSize = size; doc.fillColor = [1, 1, 1]; doc.applyFill = true; doc.applyStroke = false;
        doc.tracking = tracking; doc.justification = just || ParagraphJustification.LEFT_JUSTIFY;
        td.setValue(doc);
        tr(t, "ADBE Position").setValue(pos);
        return t;
    }
    function solid(comp, name, color, w, h) {
        var l = comp.layers.addSolid(color, name, w || comp.width, h || comp.height, 1, comp.duration);
        l.source.parentFolder = solids; return l;
    }

    app.beginUndoGroup("Build Mirabai breakdown");
    try {
        var proj = app.project;
        var reel = findComp("REEL Mirabai" + TAG), shot = findComp("S1_IMG_9290_dog" + TAG);
        if (!reel || !shot) throw new Error("run build_led.jsx first (missing LED comps)");

        for (var i = proj.numItems; i >= 1; i--) { var it = proj.item(i); if (it instanceof FolderItem && it.name === "BREAKDOWN Mirabai") it.remove(); }
        var folder = proj.items.addFolder("BREAKDOWN Mirabai");
        var solids = proj.items.addFolder("solids"); solids.parentFolder = folder;
        var stagesFolder = proj.items.addFolder("stages"); stagesFolder.parentFolder = folder;

        // shot-1 camera from the reel, replayed from the Camera beat on. The handheld wiggle gets a fixed seed
        // so every stage comp shakes identically and the two sides of a wipe line up exactly.
        var shotLayer = null;
        for (var r = 1; r <= reel.numLayers; r++) if (reel.layer(r).source === shot) shotLayer = reel.layer(r);
        var sc0 = tr(shotLayer, "ADBE Scale"), pc0 = tr(shotLayer, "ADBE Position");
        var s0 = sc0.keyValue(1), s1 = sc0.keyValue(sc0.numKeys), p0 = pc0.keyValue(1), p1 = pc0.keyValue(pc0.numKeys);
        var POS_EXPR = "seedRandom(11, false);\n" + pc0.expression;
        var ROT_EXPR = "seedRandom(12, false);\n" + tr(shotLayer, "ADBE Rotate Z").expression;

        // copy reel layers into a comp, then put them back in the reel's exact stacking order on top.
        // copyToComp inserts differently in empty and non-empty comps, so the order is never left to it.
        function copyOrdered(comp, test) {
            var names = [];
            for (var q = 1; q <= reel.numLayers; q++) if (test(reel.layer(q).name)) { reel.layer(q).copyToComp(comp); names.push(reel.layer(q).name); }
            for (var k = names.length - 1; k >= 0; k--)
                for (var j = 1; j <= comp.numLayers; j++) if (comp.layer(j).name === names[k]) { comp.layer(j).moveToBeginning(); break; }
        }

        // one comp per stage, all on the breakdown's own timeline so the dance never restarts at a wipe
        function stageComp(st, label) {
            var sc = shot.duplicate();
            sc.name = "BD shot " + label; sc.parentFolder = stagesFolder; sc.duration = TOTAL;
            for (var l = 1; l <= sc.numLayers; l++) {
                var L = sc.layer(l), g = group(L.name);
                try { L.outPoint = TOTAL; } catch (e) {}
                if (g === "matte") { L.enabled = false; continue; }
                var on = false;
                if (st.only) on = st.only.test(L.name);
                else for (var o = 0; o < st.on.length; o++) if (st.on[o] === g) on = true;
                L.enabled = on;
                if (g === "body" && st.rawBody) {
                    var fxp = L.property("ADBE Effect Parade");
                    for (var e = 1; e <= fxp.numProperties; e++) fxp.property(e).enabled = false;
                }
            }
            var comp = proj.items.addComp("BD " + label, W, H, 1, TOTAL, FPS);
            comp.parentFolder = stagesFolder; comp.bgColor = [0, 0, 0];
            var sl = comp.layers.add(sc);
            if (st.cam) {
                keys(tr(sl, "ADBE Scale"), [[CAM_FROM, s0], [CAM_TO, s1]]);
                keys(tr(sl, "ADBE Position"), [[CAM_FROM, p0], [CAM_TO, p1]]);
                tr(sl, "ADBE Position").expression = POS_EXPR;
                tr(sl, "ADBE Rotate Z").expression = ROT_EXPR;
            } else {
                tr(sl, "ADBE Scale").setValue(s0); tr(sl, "ADBE Position").setValue(p0);
            }
            if (st.grade || st.titleCard) {
                copyOrdered(comp, function (n) { return (st.grade && (/^LOOK /.test(n) || /^GRADE/.test(n))) || (st.titleCard && /^TITLE/.test(n)); });
                // the reel's title card starts at 0.5s; start it on the Final beat instead
                if (st.titleCard) for (var t = 1; t <= comp.numLayers; t++) if (/^TITLE/.test(comp.layer(t).name)) comp.layer(t).startTime += T(22) - 0.35;
            }
            return comp;
        }
        var comps = [];
        for (var s = 0; s < STAGES.length; s++) comps.push(stageComp(STAGES[s], (s + 1) + " " + STAGES[s].key));
        var plateCam = stageComp({ on: ["plate"], cam: true }, "P Plate (camera)");

        // ---- every pass of the shot as its own card for the exploded view, back -> front
        function pane(label, build) {
            var pc = proj.items.addComp("BD pane " + label, W, H, 1, TOTAL, FPS);
            pc.parentFolder = stagesFolder; build(pc); return pc;
        }
        var gradePane = pane("Colour grade", function (pc) {
            solid(pc, "black", [0, 0, 0]);
            var g = solid(pc, "sky tint", [1, 1, 1]);
            var e = g.property("ADBE Effect Parade").addProperty("ADBE Ramp");
            e.property("Start of Ramp").setValue([W / 2, 0]); e.property("Start Color").setValue([0.0, 0.30, 1.0]);
            e.property("End of Ramp").setValue([W / 2, H * 0.75]); e.property("End Color").setValue([0, 0, 0]);
        });
        var leakPane = pane("Leaks and flare", function (pc) {
            solid(pc, "black", [0, 0, 0]);
            copyOrdered(pc, function (n) { return /^LOOK (leak|lens flare)/.test(n); });
        });
        var titlePane = pane("Title", function (pc) {
            copyOrdered(pc, function (n) { return /^TITLE/.test(n) && !/backing/.test(n); });
            // hold the title card fully on: drop its fade, scale and blur-in keys
            for (var t = 1; t <= pc.numLayers; t++) {
                var L = pc.layer(t), op = tr(L, "ADBE Opacity"), scl = tr(L, "ADBE Scale");
                L.inPoint = 0; L.outPoint = TOTAL;
                while (op.numKeys) op.removeKey(1); op.setValue(100);
                while (scl.numKeys) scl.removeKey(1); scl.setValue([100, 100]);
                var fxp = L.property("ADBE Effect Parade");
                for (var f = 1; f <= fxp.numProperties; f++) {
                    if (fxp.property(f).matchName !== "ADBE Gaussian Blur 2") continue;
                    var bl = fxp.property(f).property("Blurriness");
                    if (bl.numKeys) { while (bl.numKeys) bl.removeKey(1); bl.setValue(0); }
                }
            }
        });
        // [name, comp, fades in as it separates, opacity, screen blend]
        var PASSES = [
            ["Plate",           plateCam],
            ["Depth",           stageComp({ on: ["depth"], cam: true }, "P Depth pass")],
            ["Shadows",         stageComp({ on: ["shadow"], cam: true }, "P Shadows pass")],
            ["Character",       stageComp({ on: ["body"], cam: true }, "P Character pass")],
            ["Top light",       stageComp({ only: /shading/, cam: true }, "P Top light pass"), true, 100],
            ["Bounce light",    stageComp({ only: /bounce/, cam: true }, "P Bounce pass"), true, 100],
            ["Form shadow",     stageComp({ only: /form shadow/, cam: true }, "P Form shadow pass"), true, 100],
            ["Rim light",       stageComp({ only: /RIM light/, cam: true }, "P Rim light pass"), true, 100],
            ["Colour grade",    gradePane, true, 45, true],
            ["Leaks and flare", leakPane, true, 100, true],
            ["Title",           titlePane]
        ];
        // a thin white outline: the same line language as the wipes
        function outline(comp, name, parent, w, h) {
            var ol = comp.layers.addShape();
            ol.name = name;
            var grp = ol.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
            grp.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Rect").property("ADBE Vector Rect Size").setValue([w, h]);
            var stk = grp.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Stroke");
            stk.property("ADBE Vector Stroke Color").setValue([1, 1, 1]);
            stk.property("ADBE Vector Stroke Width").setValue(6);
            if (parent.threeDLayer) ol.threeDLayer = true;
            ol.parent = parent;
            tr(ol, "ADBE Position").setValue(parent.threeDLayer ? [w / 2, h / 2, 0] : [w / 2, h / 2]);
            ol.inPoint = parent.inPoint; ol.outPoint = parent.outPoint;
            return ol;
        }

        // ---- breakdown comp
        var bd = proj.items.addComp("BREAKDOWN Mirabai" + TAG, W, H, 1, TOTAL, FPS);
        bd.parentFolder = folder; bd.bgColor = [0, 0, 0];

        // stages: each one wipes in over the last, finishing on its beat
        var stageLayers = [];
        for (var b = 0; b < STAGES.length; b++) {
            var t0 = T(STAGES[b].beat);
            var lay = bd.layers.add(comps[b]);
            lay.name = "STAGE " + (b + 1) + " " + STAGES[b].key;
            lay.startTime = 0;
            lay.inPoint = b === 0 ? t0 - 0.2 : t0 - WIPE;
            lay.outPoint = b === STAGES.length - 1 ? TOTAL : T(STAGES[b + 1].beat);
            if (b === 0) keys(tr(lay, "ADBE Opacity"), [[t0 - 0.2, 0], [t0 + 0.05, 100]]);
            else {
                var wipe = lay.property("ADBE Effect Parade").addProperty("ADBE Linear Wipe");
                wipe.property("Wipe Angle").setValue(270);              // reveals left -> right
                wipe.property("Feather").setValue(6);
                keys(wipe.property("Transition Completion"), [[t0 - WIPE, 100], [t0, 0]], 80);
            }
            stageLayers.push(lay);
        }

        // focus pulls when the camera arrives and again on the final
        var focus = solid(bd, "FOCUS pulls (lens blur)", [1, 1, 1]);
        focus.adjustmentLayer = true; focus.inPoint = CAM_FROM - WIPE; focus.outPoint = EX0;
        var clb = focus.property("ADBE Effect Parade").addProperty("ADBE Camera Lens Blur");
        try { clb.property("Repeat Edge Pixels").setValue(1); } catch (e) {}
        keys(clb.property("Blur Radius"), [[CAM_FROM, 0], [CAM_FROM + 0.18, 14 * K], [CAM_FROM + 0.75, 0],
                                           [T(22) - 0.05, 0], [T(22) + 0.15, 8 * K], [T(22) + 0.65, 0]]);

        // a white line rides every wipe edge (driven by the wipe itself, so they never drift apart)
        for (var w = 1; w < STAGES.length; w++) {
            var tw = T(STAGES[w].beat);
            var ln = solid(bd, "LINE wipe " + STAGES[w].key, [1, 1, 1], LINE, H);
            ln.inPoint = tw - WIPE; ln.outPoint = tw;
            tr(ln, "ADBE Position").expression =
                "var c = thisComp.layer(\"" + stageLayers[w].name + "\").effect(1)(1);\n[thisComp.width * (1 - c / 100), thisComp.height / 2]";
        }

        // ---- every pass pulled apart along Z, seen from an orbiting camera, snapped back together on the beat
        var backdrop = solid(bd, "LAYERS backdrop", [0.02, 0.02, 0.03]);
        backdrop.inPoint = EX0; backdrop.outPoint = EX3;
        var NP = PASSES.length, DZ = 600;
        for (var pI2 = 0; pI2 < NP; pI2++) {
            var ps = PASSES[pI2], z = (NP - 1) / 2 * DZ - pI2 * DZ;     // plate furthest back, title nearest
            var st0 = pI2 * 0.03, st1 = (NP - 1 - pI2) * 0.03;           // fan open back -> front, close front -> back
            var card = bd.layers.add(ps[1]);
            card.name = "LAYERS card " + ps[0]; card.threeDLayer = true;
            card.startTime = 0; card.inPoint = EX0; card.outPoint = EX3;
            if (ps[4]) card.blendingMode = BlendingMode.SCREEN;
            keys(tr(card, "ADBE Position"), [[EX0 + 0.15 + st0, [W / 2, H / 2, 0]], [EX1 + st0, [W / 2, H / 2, z]],
                                             [EX2 - st1, [W / 2, H / 2, z * 1.06]], [EX3, [W / 2, H / 2, 0]]], 45);
            if (ps[2]) keys(tr(card, "ADBE Opacity"), [[EX0 + 0.3 + st0, 0], [EX0 + 0.9 + st0, ps[3]], [EX2, ps[3]], [EX3 - 0.15, 0]]);
            var ol = outline(bd, "LAYERS outline " + ps[0], card, W, H);
            keys(tr(ol, "ADBE Opacity"), [[EX0 + 0.55 + st0, 0], [EX0 + 1.05 + st0, 55], [EX2, 55], [EX3 - 0.25, 0]]);
            var lab = text(bd, ps[0], LABEL_FONT, 120, [0, 0], 0);
            lab.name = "LAYERS label " + ps[0]; lab.threeDLayer = true; lab.parent = card;
            // the plate's top-left sits behind the depth pass, so its name goes bottom-left
            tr(lab, "ADBE Position").setValue(ps[0] === "Plate" ? [M, H - M, 0] : [M, M + 120, 0]);
            lab.inPoint = EX0; lab.outPoint = EX3;
            keys(tr(lab, "ADBE Opacity"), [[EX0 + 0.6 + st0, 0], [EX0 + 1.0 + st0, 100], [EX2, 100], [EX2 + 0.4, 0]]);
        }
        var cam = bd.layers.addCamera("LAYERS camera", [W / 2, H / 2]);
        var zoom = cam.property("ADBE Camera Options Group").property("ADBE Camera Zoom").value;
        // orbit a point of interest nudged left and down, so the stack sits up and clear of the caption
        var POI0 = [W / 2, H / 2, 0], POI1 = [W / 2 - 200, H / 2 + 320, 0];
        function orbit(poi, deg, dist, lift) { var a = deg * Math.PI / 180; return [poi[0] + dist * Math.sin(a), poi[1] - lift, poi[2] - dist * Math.cos(a)]; }
        keys(tr(cam, "ADBE Position"), [[EX0 + 0.3, orbit(POI0, 0, zoom, 0)], [EX1, orbit(POI1, 46, zoom * 2.15, 1200)], [EX2, orbit(POI1, 54, zoom * 2.25, 1350)], [EX3, orbit(POI0, 0, zoom, 0)]], 80);
        keys(tr(cam, "ADBE Anchor Point"), [[EX0 + 0.3, POI0], [EX1, POI1], [EX2, POI1], [EX3, POI0]], 80);

        // the finished shot (graded, with its title) is the front card: it lifts off, dissolves into its passes,
        // and fades back in as they snap together, so Final -> Layers -> Before/after never cuts
        var hero = bd.layers.add(comps[STAGES.length - 1]);
        hero.name = "LAYERS card Final (lift-off)"; hero.threeDLayer = true;
        hero.startTime = 0; hero.inPoint = EX0; hero.outPoint = EX3;
        keys(tr(hero, "ADBE Opacity"), [[EX0 + 0.2, 100], [EX0 + 1.1, 0], [EX3 - 0.75, 0], [EX3 - 0.05, 100]]);
        keys(tr(bd.layer("LAYERS card Title"), "ADBE Opacity"), [[EX2 + 0.1, 100], [EX3 - 0.45, 0]]);

        // ---- before/after: the raw plate (same camera) sweeps in from the left, holds, sweeps back out
        var split = bd.layers.add(plateCam);
        split.name = "SPLIT raw plate";
        split.startTime = 0; split.inPoint = SP0; split.outPoint = END;
        var sm = mask(split, rect(-20, -10), 0);
        keys(sm.property("ADBE Mask Shape"), [[SP0, rect(-20, -10)], [SP1, rect(-20, W / 2)], [SP2, rect(-20, W / 2)], [END, rect(-20, -10)]], 75);
        var X_EXPR = "var x = thisComp.layer(\"SPLIT raw plate\").mask(1).maskPath.points()[1][0];\n";
        var sline = solid(bd, "LINE split", [1, 1, 1], LINE, H);
        sline.inPoint = SP0; sline.outPoint = END;
        tr(sline, "ADBE Position").expression = X_EXPR + "[x, thisComp.height / 2]";
        var lp = text(bd, "Plate", LABEL_FONT, LABEL_SIZE, [0, M + 70], 0, ParagraphJustification.RIGHT_JUSTIFY);
        var lf = text(bd, "Final", LABEL_FONT, LABEL_SIZE, [0, M + 70], 0);
        lp.name = "LABEL split Plate"; lf.name = "LABEL split Final";
        tr(lp, "ADBE Position").expression = X_EXPR + "[x - 48, value[1]]";
        tr(lf, "ADBE Position").expression = X_EXPR + "[x + 48, value[1]]";
        lp.inPoint = lf.inPoint = SP0; lp.outPoint = lf.outPoint = END;
        tr(lp, "ADBE Opacity").expression = tr(lf, "ADBE Opacity").expression = X_EXPR + "linear(x, 250, 700, 0, 100)";

        // raw plate inset, top-left, from the character beat until the final
        var PIP = 24;
        var pip = bd.layers.add(plateCam);
        pip.name = "INSET raw plate";
        pip.startTime = 0; pip.inPoint = T(5) - WIPE; pip.outPoint = T(22);
        tr(pip, "ADBE Scale").setValue([PIP, PIP]);
        tr(pip, "ADBE Position").setValue([M + W * PIP / 200, M + H * PIP / 200]);
        keys(tr(pip, "ADBE Opacity"), [[T(5) - WIPE, 0], [T(5), 100], [T(22) - 0.25, 100], [T(22), 0]]);
        var pipLine = outline(bd, "INSET outline", pip, W, H);
        tr(pipLine, "ADBE Scale").setValue([100, 100]);
        pipLine.property("ADBE Root Vectors Group").property(1).property("ADBE Vectors Group").property(2).property("ADBE Vector Stroke Width").setValue(6 * 100 / PIP);
        keys(tr(pipLine, "ADBE Opacity"), [[T(5) - WIPE, 0], [T(5), 90], [T(22) - 0.25, 90], [T(22), 0]]);

        // neutral scrim so white type reads on the photo
        var scrim = solid(bd, "TEXT scrim (neutral)", [0, 0, 0]);
        mask(scrim, ellipse(M + 1000, H - 130, 1750, 640), 650);
        scrim.inPoint = T(0) - 0.2; scrim.outPoint = END + 0.6;
        keys(tr(scrim, "ADBE Opacity"), [[T(0) - 0.2, 0], [T(0) + 0.1, 55]]);

        // side text: name very large, one sentence small; in on the beat, out just before the next
        for (var c = 0; c < CAPTIONS.length - 1; c++) {
            var a = T(CAPTIONS[c][0]), zz = T(CAPTIONS[c + 1][0]), last = (c === CAPTIONS.length - 2);
            var pair = [text(bd, CAPTIONS[c][1], NAME_FONT, NAME_SIZE, [M, NAME_BASE], -20),
                        text(bd, CAPTIONS[c][2], BODY_FONT, BODY_SIZE, [M, BODY_BASE], 0)];
            for (var pI = 0; pI < 2; pI++) {
                var tl = pair[pI], d0 = a + pI * 0.07, base = tr(tl, "ADBE Position").value;
                tl.name = "CAPTION " + CAPTIONS[c][1] + (pI ? " (sentence)" : "");
                tl.inPoint = a; tl.outPoint = last ? END + 0.8 : zz;
                keys(tr(tl, "ADBE Position"), [[d0, [base[0], base[1] + 36]], [d0 + 0.24, base]], 85);
                keys(tr(tl, "ADBE Opacity"), last ? [[d0, 0], [d0 + 0.2, 100], [END, 100], [END + 0.6, 0]]
                                                  : [[d0, 0], [d0 + 0.2, 100], [zz - 0.12, 100], [zz, 0]], 85);
            }
        }

        // close to black
        var close = solid(bd, "END fade to black", [0, 0, 0]);
        close.inPoint = END;
        keys(tr(close, "ADBE Opacity"), [[END, 0], [END + 0.8, 100]]);

        // music: the same section of the song as the reel, so every cut sits on its beat
        var mp3 = new Folder(VFX + "/(Footage)/audio").getFiles("*.mp3");
        if (mp3.length) {
            var src = null;
            for (var y = 1; y <= proj.numItems; y++) if (proj.item(y) instanceof FootageItem && proj.item(y).file && proj.item(y).file.fsName === mp3[0].fsName) src = proj.item(y);
            var au = bd.layers.add(src || proj.importFile(new ImportOptions(mp3[0])));
            au.name = "MUSIC Mirabai 0:30"; au.startTime = -30; au.inPoint = 0; au.outPoint = TOTAL;
            keys(au.property("ADBE Audio Group").property("ADBE Audio Levels"), [[0, [-30, -30]], [0.3, [0, 0]], [TOTAL - 1.3, [0, 0]], [TOTAL, [-48, -48]]]);
            au.moveToEnd();
        }

        bd.workAreaStart = 0; bd.workAreaDuration = bd.duration;
        bd.openInViewer(); bd.time = EX1 + 0.5;
        proj.save(new File(VFX + "/Mirabai_Reel.aep"));
        log("breakdown OK " + TOTAL.toFixed(2) + "s  saved " + proj.file.fsName);
    } catch (e) { log("ERR line " + e.line + ": " + e.toString()); }
    app.endUndoGroup();
    LOG.close();
})();
