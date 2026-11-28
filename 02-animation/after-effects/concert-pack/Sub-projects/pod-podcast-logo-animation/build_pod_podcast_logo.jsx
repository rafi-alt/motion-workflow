/*
  ROCK AND RHYTHM PODCAST - LOGO ANIMATION BUILDER (After Effects 2024+)
  ----------------------------------------------------------------------
  Builds the TAAGA MAN / PRESENTS / ROCK AND RHYTHM / PODCAST lockup from 1.psd,
  centred on a pure black 1920x1080 frame, 25 fps, 8 s.

  Timing sits on a 125 BPM grid (one beat = 0.48 s = 12 frames):
    0.16  TAAGA MAN opens from the centre, 0.56 PRESENTS tracks in
    0.40  six guitar strings stretch out across the frame
    0.96  strum (down)      1.44  strum (up), the strings heat up
    1.92  HIT: the strings snap, ROCK AND RHYTHM slams in white-hot and cools to red,
          sparks fly off the logo and its spikes, stage gerbs fire (RNR5 pyro), bloom, shake, rays
    2.40  P-O-D-C-A-S-T lands one letter per 16th note
    3.84 / 5.76  light sweeps over the red logo; embers + beat pulse through the hold
    7.20  last hit, fade to black by 7.92

  * 1.psd is imported as "Composition - Retain Layer Sizes"; only the four lockup layers
    (group "Group 5 copy") are kept, still linked to the PSD.
  * The lockup's visible bounds are centred in frame; a stray white speck above "GA" in the
    PSD's TAAGA MAN layer is masked out.
  * The look is driven from the CONTROLS null in the main comp (colours, BPM pulse,
    shake / flash / rays / sparks / embers amounts).
  * Also builds 1x1 (1080x1080) and 9x16 (1080x1920) comps of the same animation.

  Run inside After Effects: File > Scripts > Run Script File...
  It builds into the open project (one undo step) and opens the main comp.
  Needs Scripts/shared_helpers.jsxinc (two folders up), pulled in by the include line inside the wrapper.
*/
(function buildRnrPodcastLogo() {

    var CFG = {
        psdPath: "<project>",
        outDir: "<project>",
        mainName: "POD Podcast Logo 16x9",
        w: 1920, h: 1080, fps: 25, dur: 8,
        off: [398, 94],                     // PSD px -> frame px; centres the lockup's visible bounds
        accent: [0.957, 0.004, 0.016],      // the logo red, RGB 244 / 1 / 4
        spark: [1.0, 0.66, 0.3],
        ember: [1.0, 0.4, 0.08],
        steel: [0.86, 0.88, 0.94]
    };

    var BEAT = 0.48;
    var T = {
        taaga: 0.16, presents: 0.56, stringsOn: 0.4,
        strum1: 0.96, strum2: 1.44, hit: 1.92,
        podcast: 2.4,                       // first letter; then one per 16th (BEAT / 4)
        sweep1: 3.84, sweep2: 5.76,
        outHit: 7.2, black: 7.92
    };

    // Layer rectangles [left, top, width, height] of the lockup layers in 1.psd ("Group 5 copy")
    var PSD = {
        logo: [140, 283, 850, 352],
        taaga: [255, 200, 618, 115],
        presents: [475, 328, 178, 39],
        podcast: [321, 585, 485, 80]
    };
    // Measured from the layer pixels (frame px)
    var GEO = {
        logoCenter: [960, 604],             // visible bounds of the red logo incl. spikes
        bandY: 577,                         // vertical centre of the red letters
        tipL: [541, 717], tipR: [1378, 705],
        dirL: 133, dirR: 49                 // spike directions, degrees in screen space
    };
    // PODCAST letters: x ranges inside the 485 px wide layer
    var LETTERS = [[0, 40], [57, 133], [156, 209], [224, 288], [300, 361], [374, 421], [431, 485]];

    var W = CFG.w, H = CFG.h, FPS = CFG.fps, DUR = CFG.dur;
    var HEADLESS = $.getenv("RNRLOGO_HEADLESS") === "1";
    var LOG_PATH = $.getenv("RNRLOGO_LOG") || (Folder.temp.fsName + "/pod_podcast_logo_build_log.txt");

    function log(s) {
        var f = new File(LOG_PATH);
        f.encoding = "UTF-8";
        f.open("a");
        f.writeln(String(s));
        f.close();
    }
    function warn(s) { log("WARN " + s); }

    // ---------------------------------------------------------------- helpers
    // findProp, P, unitScale, propPath, expr, checkExpressions, easeDims, byName, uniqueName, newComp, tl,
    // importPsd, rectShape come from the shared helpers file (with steps, blur, ellipse, bez, chainLinks,
    // which this script does not call). The include line below sits inside this wrapper so they keep using
    // this script's own settings and functions. Keep it in column 1.
#include "../../Scripts/shared_helpers.jsxinc"

    function addFx(layer, matchName, displayName) {
        var fx = layer.property("ADBE Effect Parade").addProperty(matchName);
        if (displayName) fx.name = displayName;
        return fx;
    }

    function setP(fx, key, val, isPct) {
        var p = P(fx, key);
        if (p) {
            try { p.setValue(isPct ? val * unitScale(p) : val); } catch (e) { warn("set '" + key + "' on '" + fx.name + "': " + e.message); }
        }
        return p;
    }

    // keys: [[time, value, mode], ...]; mode applies to both sides of the key, or "in|out".
    // ease: gentle both ways | slam: leave fast, land soft | soft | accel: start slow, arrive fast
    // linear | hold
    var INFL = { ease: [60, 60], slam: [88, 12], soft: [33, 33], accel: [12, 80] };
    function K(prop, keys, defMode, pctScale) {
        if (!prop) return;
        var i, k, sc = pctScale ? unitScale(prop) : 1;
        try {
            for (i = 0; i < keys.length; i++) {
                var v = keys[i][1];
                prop.setValueAtTime(keys[i][0], (sc !== 1 && typeof v === "number") ? v * sc : v);
            }
        } catch (e) {
            warn("keyframes on '" + propPath(prop) + "': " + e.message);
            return;
        }
        var d = easeDims(prop);
        for (i = 0; i < keys.length; i++) {
            k = prop.nearestKeyIndex(keys[i][0]);
            var mode = String(keys[i][2] || defMode || "ease");
            var parts = mode.split("|");
            var mIn = parts[0], mOut = parts.length > 1 ? parts[1] : parts[0];
            var eIn = [], eOut = [];
            var fin = INFL[mIn] || INFL.ease, fout = INFL[mOut] || INFL.ease;
            for (var n = 0; n < d; n++) {
                eIn.push(new KeyframeEase(0, fin[0]));
                eOut.push(new KeyframeEase(0, fout[1]));
            }
            var tIn = mIn === "linear" ? KeyframeInterpolationType.LINEAR : (mIn === "hold" ? KeyframeInterpolationType.HOLD : KeyframeInterpolationType.BEZIER);
            var tOut = mOut === "linear" ? KeyframeInterpolationType.LINEAR : (mOut === "hold" ? KeyframeInterpolationType.HOLD : KeyframeInterpolationType.BEZIER);
            try {
                if (tIn === KeyframeInterpolationType.BEZIER || tOut === KeyframeInterpolationType.BEZIER) prop.setTemporalEaseAtKey(k, eIn, eOut);
                prop.setInterpolationTypeAtKey(k, tIn, tOut);
            } catch (e3) { warn("ease on '" + propPath(prop) + "' key " + k + ": " + e3.message); }
        }
        if (prop.isSpatial) {
            for (k = 1; k <= prop.numKeys; k++) {
                try {
                    prop.setSpatialAutoBezierAtKey(k, false);
                    prop.setSpatialContinuousAtKey(k, false);
                    var z = prop.keyValue(k).length === 3 ? [0, 0, 0] : [0, 0];
                    prop.setSpatialTangentsAtKey(k, z, z);
                } catch (e2) {}
            }
        }
    }

    // zero -> spike -> decay envelopes: [[hitTime, peak, decaySeconds], ...]
    function hitKeys(list) {
        var ks = [];
        for (var n = 0; n < list.length; n++) {
            ks.push([list[n][0] - 0.04, 0, "linear"]);
            ks.push([list[n][0], list[n][1], "linear|slam"]);
            ks.push([list[n][0] + list[n][2], 0, "slam"]);
        }
        return ks;
    }

    function addMask(layer, name, shape, feather, mode) {
        var m = layer.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
        m.name = name;
        m.maskMode = mode || MaskMode.ADD;
        m.property("ADBE Mask Shape").setValue(shape);
        if (feather) m.property("ADBE Mask Feather").setValue(feather);
        return m;
    }

    function solid(comp, color, name) {
        return comp.layers.addSolid(color, name, W, H, 1, DUR);
    }

    function glow(layer, name, thr, radius, intensity, colA, colB) {
        var g = addFx(layer, "ADBE Glo2", name || "Glow");
        setP(g, "Glow Threshold", thr, true);
        setP(g, "Glow Radius", radius);
        setP(g, "Glow Intensity", intensity);
        if (colA) {
            setP(g, "Glow Colors", 2);         // A & B Colors
            setP(g, "Color A", colA);
            setP(g, "Color B", colB || colA);
        }
        return g;
    }

    function shapeLayer(comp, name, kind, size, round) {
        var L = comp.layers.addShape();
        L.name = name;
        var root = L.property("ADBE Root Vectors Group");
        root.addProperty("ADBE Vector Group");
        var g = root.property(1).property("ADBE Vectors Group");
        g.addProperty(kind === "ellipse" ? "ADBE Vector Shape - Ellipse" : "ADBE Vector Shape - Rect");
        g.addProperty("ADBE Vector Graphic - Fill");
        g = root.property(1).property("ADBE Vectors Group");
        if (kind === "ellipse") {
            g.property(1).property("ADBE Vector Ellipse Size").setValue(size);
        } else {
            g.property(1).property("ADBE Vector Rect Size").setValue(size);
            g.property(1).property("ADBE Vector Rect Roundness").setValue(round || 0);
        }
        return { layer: L, fill: g.property(2).property("ADBE Vector Fill Color") };
    }

    // Shared expression snippets (CTRL is set once the main comp name is known)
    var CTRL, PULSE;
    function initExpr(mainName) {
        CTRL = "comp('" + mainName + "').layer('CONTROLS')";
        PULSE = [
            "var C = " + CTRL + ";",
            "var beat = 60 / Math.max(1, C.effect('Beat BPM')('Slider'));",
            "var tt = time - " + T.hit + " - C.effect('Beat Offset (s)')('Slider');",
            "var pulse = tt >= 0 ? Math.exp(-((tt % beat) / beat) * 5) * C.effect('Beat Pulse %')('Slider') / 100 : 0;"
        ].join("\n") + "\n";
    }

    // ------------------------------------------------------------- CONTROLS
    function addControls(main) {
        var c = main.layers.addNull(DUR);
        c.name = "CONTROLS";
        c.label = 9;
        function ctl(type, name, val) {
            var e = addFx(c, type, name);
            if (val !== undefined) e.property(1).setValue(val);
        }
        ctl("ADBE Color Control", "Accent Color", CFG.accent);
        ctl("ADBE Color Control", "Spark Color", CFG.spark);
        ctl("ADBE Color Control", "Ember Color", CFG.ember);
        ctl("ADBE Slider Control", "Beat BPM", 125);
        ctl("ADBE Slider Control", "Beat Offset (s)", 0);
        ctl("ADBE Slider Control", "Beat Pulse %", 100);
        ctl("ADBE Slider Control", "Shake", 0);
        ctl("ADBE Slider Control", "Shake %", 100);
        ctl("ADBE Slider Control", "Flash %", 100);
        ctl("ADBE Slider Control", "Rays %", 100);
        ctl("ADBE Slider Control", "Sparks %", 100);
        ctl("ADBE Slider Control", "Embers %", 100);
        K(c.effect("Shake").property(1), hitKeys([
            [T.strum1, 3, 0.25], [T.strum2, 5, 0.3], [T.hit, 22, 0.55], [T.outHit, 10, 0.35]
        ]));
        return c;
    }

    // ------------------------------------------------------------- LOCKUP
    function buildPodcastLetters(proj, src) {
        var c = newComp(proj, "PODCAST (7 letters)");
        var p0 = tl(PSD.podcast);
        for (var k = 0; k < LETTERS.length; k++) {
            var L = c.layers.add(src.podcast);
            L.name = "PODCAST - " + "PODCAST".charAt(k);
            L.motionBlur = true;
            var x0 = k === 0 ? -10 : (LETTERS[k - 1][1] + LETTERS[k][0]) / 2;
            var x1 = k === LETTERS.length - 1 ? PSD.podcast[2] + 10 : (LETTERS[k][1] + LETTERS[k + 1][0]) / 2;
            addMask(L, "Letter " + "PODCAST".charAt(k), rectShape(x0, -10, x1, PSD.podcast[3] + 10));
            var cx = (LETTERS[k][0] + LETTERS[k][1]) / 2;
            L.transform.anchorPoint.setValue([cx, PSD.podcast[3] / 2]);
            L.transform.position.setValue([p0[0] + cx, p0[1] + PSD.podcast[3] / 2]);
            var tk = T.podcast + k * BEAT / 4;
            K(L.transform.opacity, [[0, 0, "hold"], [tk, 100, "hold"]]);
            K(L.transform.scale, [[tk, [165, 165], "slam"], [tk + 0.22, [100, 100], "slam"]]);
            var b = addFx(L, "ADBE Box Blur2", "Focus");
            setP(b, "Iterations", 2);
            K(P(b, "Blur Radius"), [[tk, 10, "slam"], [tk + 0.14, 0, "slam"]]);
        }
        return c;
    }

    // The red logo alone in a full-frame comp, slam included: its zoom blur / glow never clip at the
    // layer edge, and the light rays in the main comp can be built from the logo alone.
    function buildRedLogo(proj, src) {
        var red = newComp(proj, "RED LOGO (Concert)");
        var rl = red.layers.add(src.logo);
        rl.name = "ROCK AND RHYTHM (1.psd)";
        rl.motionBlur = true;
        var p = tl(PSD.logo);
        rl.transform.anchorPoint.setValue([GEO.logoCenter[0] - p[0], GEO.logoCenter[1] - p[1]]);
        rl.transform.position.setValue(GEO.logoCenter);
        K(rl.transform.opacity, [[T.hit - 0.12, 0, "linear"], [T.hit - 0.08, 100, "linear"]]);
        K(rl.transform.scale, [[T.hit - 0.12, [190, 190], "linear"], [T.hit, [100, 100], "linear|ease"],
            [T.hit + 0.04, [96.5, 96.5]], [T.hit + 0.12, [101.2, 101.2]], [T.hit + 0.24, [100, 100]]]);
        return red;
    }

    function buildLockup(proj, src, red) {
        var pod = buildPodcastLetters(proj, src);
        var c = newComp(proj, "LOCKUP (centered)");

        // ROCK AND RHYTHM ---------------------------------------------------
        var R = c.layers.add(red);
        R.name = "ROCK AND RHYTHM";

        var sw = addFx(R, "CC Light Sweep", "Light Sweep");
        setP(sw, "Direction", -28);
        setP(sw, "Shape", 2);
        setP(sw, "Width", 60);
        setP(sw, "Sweep Intensity", 45);
        setP(sw, "Edge Intensity", 0);
        setP(sw, "Light Color", [1, 0.93, 0.88]);
        var y = GEO.bandY;
        // parked off the logo, then one linear pass per sweep ("in|out": a key's in-side hold would freeze the pass)
        K(P(sw, "Center"), [[0, [200, y], "hold"], [T.sweep1, [300, y], "hold|linear"], [T.sweep1 + 0.8, [1650, y], "linear|hold"],
            [T.sweep2, [300, y], "hold|linear"], [T.sweep2 + 0.8, [1650, y], "linear|hold"]]);

        // white-hot on impact, cooling back to the logo red (Tint blends; Fill's opacity would fade the layer)
        var ht = addFx(R, "ADBE Tint", "Hit Heat (white-hot)");
        setP(ht, "Map Black To", [1, 0.8, 0.6]);
        setP(ht, "Map White To", [1, 0.96, 0.88]);
        K(P(ht, "Amount to Tint"), [[T.hit - 0.12, 40], [T.hit, 85, "linear|ease"], [T.hit + 0.08, 35], [T.hit + 0.24, 0]], null, true);

        var zb = addFx(R, "CC Radial Fast Blur", "Slam Zoom Blur");
        setP(zb, "Center", GEO.logoCenter);
        setP(zb, "Zoom", 2);
        K(P(zb, "Amount"), [[T.hit - 0.12, 90, "linear"], [T.hit, 30, "linear|slam"], [T.hit + 0.08, 0, "slam"]]);

        var g = glow(R, "Beat Glow", 45, 40, 0.4);
        expr(P(g, "Glow Intensity"), PULSE +
            "var hit = 0;\n" +
            "if (time >= " + T.hit + ") hit += 1.6 * Math.exp(-(time - " + T.hit + ") * 5);\n" +
            "if (time >= " + T.outHit + ") hit += 1.0 * Math.exp(-(time - " + T.outHit + ") * 4);\n" +
            "time < " + (T.hit - 0.12) + " ? 0 : 0.35 + 0.55 * pulse + hit;");

        // PRESENTS ------------------------------------------------------------
        var Pr = c.layers.add(src.presents);
        Pr.name = "PRESENTS";
        Pr.motionBlur = true;
        var pp = tl(PSD.presents);
        Pr.transform.anchorPoint.setValue([PSD.presents[2] / 2, PSD.presents[3] / 2]);
        Pr.transform.position.setValue([pp[0] + PSD.presents[2] / 2, pp[1] + PSD.presents[3] / 2]);
        K(Pr.transform.opacity, [[T.presents, 0], [T.presents + 0.25, 100]]);
        K(Pr.transform.scale, [[T.presents, [135, 100], "slam"], [T.presents + 0.5, [100, 100], "slam"]]);
        var pb = addFx(Pr, "ADBE Box Blur2", "Focus");
        setP(pb, "Blur Dimensions", 2);
        K(P(pb, "Blur Radius"), [[T.presents, 8, "slam"], [T.presents + 0.35, 0, "slam"]]);

        // TAAGA MAN: opens from the centre ---------------------------------------
        var Tg = c.layers.add(src.taaga);
        Tg.name = "TAAGA MAN";
        Tg.motionBlur = true;
        var tp = tl(PSD.taaga);
        var tc = [305, 62.5];                  // centre of the letters inside the layer
        Tg.transform.anchorPoint.setValue(tc);
        Tg.transform.position.setValue([tp[0] + tc[0], tp[1] + tc[1]]);
        // the mask starts at y=14: also hides a stray white speck above "GA" in the PSD layer
        var m = addMask(Tg, "Reveal (also hides PSD speck)", rectShape(tc[0], 14, tc[0], PSD.taaga[3] + 4), [36, 0]);
        K(m.property("ADBE Mask Shape"), [[T.taaga, rectShape(tc[0] - 1, 14, tc[0] + 1, PSD.taaga[3] + 4), "slam"],
            [T.taaga + 0.55, rectShape(tc[0] - 330, 14, tc[0] + 330, PSD.taaga[3] + 4), "slam"]]);
        K(Tg.transform.opacity, [[T.taaga, 0], [T.taaga + 0.15, 100]]);
        K(Tg.transform.scale, [[T.taaga, [112, 112], "slam"], [T.taaga + 0.7, [100, 100], "slam"]]);
        var tb = addFx(Tg, "ADBE Box Blur2", "Focus");
        setP(tb, "Blur Dimensions", 2);
        K(P(tb, "Blur Radius"), [[T.taaga, 14, "slam"], [T.taaga + 0.45, 0, "slam"]]);
        var tg = glow(Tg, "Reveal Bloom", 50, 24, 0);
        K(P(tg, "Glow Intensity"), [[T.taaga, 0], [T.taaga + 0.2, 1.2], [T.taaga + 0.9, 0]]);

        // PODCAST letters -----------------------------------------------------------
        var Pc = c.layers.add(pod);
        Pc.name = "PODCAST (letters)";
        var pg = glow(Pc, "Neon Glow", 50, 14, 0.4);
        var times = [];
        for (var k = 0; k < LETTERS.length; k++) times.push(T.podcast + k * BEAT / 4);
        expr(P(pg, "Glow Intensity"), PULSE +
            "var ts = [" + times.join(", ") + "];\n" +
            "var pop = 0;\n" +
            "for (var i = 0; i < ts.length; i++) if (time >= ts[i]) pop += Math.exp(-(time - ts[i]) * 14);\n" +
            "0.4 + 1.6 * pop + 0.25 * pulse;");
        return c;
    }

    // ------------------------------------------------------------- GUITAR STRINGS
    function buildStrings(proj) {
        var c = newComp(proj, "GUITAR STRINGS (6 shape layers)");
        // a long shutter turns the fast vibration into the blurred "spindle" of a ringing string
        c.shutterAngle = 360;
        c.shutterPhase = -180;
        c.motionBlurSamplesPerFrame = 64;
        c.motionBlurAdaptiveSampleLimit = 256;
        var Y = [], gap = 28;
        for (var i = 0; i < 6; i++) Y.push(GEO.bandY + (i - 2.5) * gap);
        var WID = [3.2, 2.7, 2.3, 1.9, 1.5, 1.2];
        var F = [33, 39, 46, 54, 63, 74];
        var A1 = [10, 9.5, 9, 8.5, 8, 7.5], A2 = [15, 14.5, 14, 13, 12, 11];
        var NAMES = ["E (6th)", "A (5th)", "D (4th)", "G (3rd)", "B (2nd)", "e (1st)"];
        var X0 = -60, X1 = W + 60, XC = W / 2;
        for (i = 0; i < 6; i++) {
            var t1 = T.strum1 + i * 0.028;               // down-strum: top string first
            var t2 = T.strum2 + (5 - i) * 0.028;         // up-strum: bottom string first
            var L = c.layers.addShape();
            L.name = "String " + NAMES[i];
            L.motionBlur = true;
            L.transform.position.setValue([0, 0]);       // contents in comp pixels
            var root = L.property("ADBE Root Vectors Group");
            for (var side = 0; side < 2; side++) {
                root.addProperty("ADBE Vector Group");
                var grp = root.property(root.numProperties);
                grp.name = side === 0 ? "Left half" : "Right half";
                var cont = grp.property("ADBE Vectors Group");
                cont.addProperty("ADBE Vector Shape - Group");
                cont.addProperty("ADBE Vector Filter - Trim");
                cont.addProperty("ADBE Vector Graphic - Stroke");
                cont = root.property(root.numProperties).property("ADBE Vectors Group");
                var xa = side === 0 ? X0 : XC, xb = side === 0 ? XC : X1;
                expr(cont.property(1).property("ADBE Vector Shape"), [
                    "var y0 = " + Y[i] + ", xa = " + xa + ", xb = " + xb + ";",
                    "var X0 = " + X0 + ", LEN = " + (X1 - X0) + ", N = 36;",
                    "var w = 2 * Math.PI * " + F[i] + ";",
                    "var t1 = " + t1 + ", t2 = " + t2 + ";",
                    "function env(t0, a) { var d = time - t0; return d > 0 ? a * Math.exp(-d * 1.8) * (1 - Math.exp(-d * 80)) : 0; }",
                    "var a1 = env(t1, " + A1[i] + "), a2 = env(t2, " + A2[i] + ");",
                    "var pts = [];",
                    "for (var k = 0; k <= N; k++) {",
                    "  var x = xa + (xb - xa) * k / N;",
                    "  var u = (x - X0) / LEN;",
                    "  var y = y0 + a1 * (Math.sin(Math.PI * u) * Math.sin(w * (time - t1)) + 0.3 * Math.sin(2 * Math.PI * u) * Math.sin(2.01 * w * (time - t1) + 0.8))",
                    "    + a2 * (Math.sin(Math.PI * u) * Math.sin(w * (time - t2) + 1.3) + 0.25 * Math.sin(3 * Math.PI * u) * Math.sin(3.02 * w * (time - t2) + 0.3));",
                    "  pts.push([x, y]);",
                    "}",
                    "createPath(pts, [], [], false);"
                ].join("\n"));
                var trim = cont.property(2);
                var on = T.stringsOn + i * 0.035, snap = T.hit + i * 0.008;
                if (side === 0) {   // left half runs edge -> centre: grow from the centre, snap back to the edge
                    K(trim.property("ADBE Vector Trim Start"), [[on, 100, "slam"], [on + 0.45, 0, "slam"]]);
                    K(trim.property("ADBE Vector Trim End"), [[snap, 100, "slam"], [snap + 0.3, 0, "slam"]]);
                } else {
                    K(trim.property("ADBE Vector Trim End"), [[on, 0, "slam"], [on + 0.45, 100, "slam"]]);
                    K(trim.property("ADBE Vector Trim Start"), [[snap, 0, "slam"], [snap + 0.3, 100, "slam"]]);
                }
                var st = cont.property(3);
                st.property("ADBE Vector Stroke Line Cap").setValue(1);   // butt: the halves meet at x=960 without a seam
                K(st.property("ADBE Vector Stroke Width"), [[T.strum2, WID[i]], [T.hit - 0.06, WID[i] * 1.25],
                    [T.hit, WID[i] * 2, "linear|slam"], [T.hit + 0.25, WID[i] * 0.6, "slam"]]);
                K(st.property("ADBE Vector Stroke Color"), [[T.strum2, CFG.steel], [T.hit - 0.08, [1, 0.72, 0.55]],
                    [T.hit, [1, 1, 1], "linear|ease"]]);
            }
        }
        return c;
    }

    // ------------------------------------------------------------- SPARKS + EMBERS
    function buildImpactSparks(proj) {
        var c = newComp(proj, "IMPACT SPARKS (56 shape layers)", 3);
        var HEAD = [
            "seedRandom(index, true);",
            "var t = Math.max(0, time - random(0, 0.07));",
            "var ex = random(600, 1320), ey = random(505, 655);",
            "var ang = Math.atan2(ey - " + GEO.bandY + ", ex - 960) + random(-1.0, 1.0);",
            "var spd = random(450, 1750);",
            "var vx0 = spd * Math.cos(ang), vy0 = spd * Math.sin(ang) - random(200, 520);",
            "var k = 2.4, g = 1250, life = random(0.45, 1.3);",
            "var e = Math.exp(-k * t);",
            "var vx = vx0 * e, vy = g / k + (vy0 - g / k) * e;"
        ].join("\n") + "\n";
        for (var i = 1; i <= 56; i++) {
            var s = shapeLayer(c, "Spark " + (i < 10 ? "0" : "") + i, "rect", [12, 2.4], 1.2);
            s.layer.motionBlur = true;
            expr(s.fill, "var e = " + CTRL + ".effect('Spark Color')('Color');\n[Math.min(1, e[0] + 0.25), Math.min(1, e[1] + 0.3), Math.min(1, e[2] + 0.3), 1];");
            expr(s.layer.transform.position, HEAD + "[ex + vx0 / k * (1 - e), ey + (g / k) * t + (vy0 - g / k) / k * (1 - e)];");
            expr(s.layer.transform.rotation, HEAD + "radiansToDegrees(Math.atan2(vy, vx));");
            expr(s.layer.transform.scale, HEAD + "var sp = Math.sqrt(vx * vx + vy * vy);\nvar a = Math.max(0, 1 - t / life);\n[(50 + sp * 0.09) * a, 100 * (0.35 + 0.65 * a)];");
            expr(s.layer.transform.opacity, HEAD + "var a = Math.max(0, 1 - t / life);\nvar fl = 0.7 + 0.3 * Math.sin(time * 60 + index * 7);\n" +
                "100 * Math.pow(a, 0.6) * fl * " + CTRL + ".effect('Sparks %')('Slider') / 100;");
        }
        return c;
    }

    function buildSpikeSparks(proj) {
        var c = newComp(proj, "SPIKE SPARKS (48 shape layers)", 3);
        var HEAD = [
            "seedRandom(index, true);",
            "var left = (index % 2) == 0;",
            "var tip = left ? [" + GEO.tipL.join(", ") + "] : [" + GEO.tipR.join(", ") + "];",
            "var dir = (left ? " + GEO.dirL + " : " + GEO.dirR + ") * Math.PI / 180;",
            "var birth = 0.8 * Math.pow(random(), 1.8);",
            "var t = time - birth;",
            "var ang = dir + random(-0.42, 0.42);",
            "var spd = random(380, 1050);",
            "var vx0 = spd * Math.cos(ang), vy0 = spd * Math.sin(ang);",
            "var k = 1.5, g = 1500, life = random(0.2, 0.6);",
            "var tt = Math.max(0, t);",
            "var e = Math.exp(-k * tt);",
            "var vx = vx0 * e, vy = g / k + (vy0 - g / k) * e;"
        ].join("\n") + "\n";
        for (var i = 1; i <= 48; i++) {
            var s = shapeLayer(c, "Spike Spark " + (i < 10 ? "0" : "") + i, "rect", [10, 2], 1);
            s.layer.motionBlur = true;
            expr(s.fill, "var e = " + CTRL + ".effect('Spark Color')('Color');\n[Math.min(1, e[0] + 0.25), Math.min(1, e[1] + 0.3), Math.min(1, e[2] + 0.3), 1];");
            expr(s.layer.transform.position, HEAD + "[tip[0] + vx0 / k * (1 - e), tip[1] + (g / k) * tt + (vy0 - g / k) / k * (1 - e)];");
            expr(s.layer.transform.rotation, HEAD + "radiansToDegrees(Math.atan2(vy, vx));");
            expr(s.layer.transform.scale, HEAD + "var sp = Math.sqrt(vx * vx + vy * vy);\nvar a = Math.max(0, 1 - tt / life);\n[(50 + sp * 0.1) * a, 100 * (0.4 + 0.6 * a)];");
            expr(s.layer.transform.opacity, HEAD + "var fl = 0.7 + 0.3 * Math.sin(time * 55 + index * 5);\n" +
                "(t < 0 || t > life) ? 0 : 100 * Math.pow(1 - t / life, 0.5) * fl * " + CTRL + ".effect('Sparks %')('Slider') / 100;");
        }
        return c;
    }

    // Stage pyro like the RNR5 KV: two spark fountains (gerbs) firing up from below the frame
    function buildGerbs(proj) {
        var N = 160, EMIT = 1.0;
        var c = newComp(proj, "STAGE GERBS (2 fountains, " + N + " sparks)", 2.4);
        var X = [300, W - 300];
        var HEAD = [
            "seedRandom(index, true);",
            "var left = (index % 2) == 0;",
            "var ex = left ? " + X[0] + " : " + X[1] + ", ey = " + (H + 20) + ";",
            "var birth = " + EMIT + " * random();",
            "var t = time - birth;",
            "var ang = -Math.PI / 2 + random(-0.12, 0.12) + (left ? 0.04 : -0.04);",
            "var spd = random(1000, 1600) * (1 - 0.3 * birth / " + EMIT + ");",
            "var vx0 = spd * Math.cos(ang), vy0 = spd * Math.sin(ang);",
            "var k = 0.7, g = 1500, life = random(0.5, 1.1);",
            "var tt = Math.max(0, t);",
            "var e = Math.exp(-k * tt);",
            "var vx = vx0 * e, vy = g / k + (vy0 - g / k) * e;"
        ].join("\n") + "\n";
        for (var i = 1; i <= N; i++) {
            var s = shapeLayer(c, "Gerb Spark " + (i < 100 ? (i < 10 ? "00" : "0") : "") + i, "rect", [18, 2.8], 1.4);
            s.layer.motionBlur = true;
            expr(s.fill, "var e = " + CTRL + ".effect('Spark Color')('Color');\n[Math.min(1, e[0] + 0.3), Math.min(1, e[1] + 0.35), Math.min(1, e[2] + 0.4), 1];");
            expr(s.layer.transform.position, HEAD + "[ex + vx0 / k * (1 - e), ey + (g / k) * tt + (vy0 - g / k) / k * (1 - e)];");
            expr(s.layer.transform.rotation, HEAD + "radiansToDegrees(Math.atan2(vy, vx));");
            expr(s.layer.transform.scale, HEAD + "var sp = Math.sqrt(vx * vx + vy * vy);\nvar a = Math.max(0, 1 - tt / life);\n[(45 + sp * 0.05) * a, 100 * (0.45 + 0.55 * a)];");
            expr(s.layer.transform.opacity, HEAD + "var fl = 0.65 + 0.35 * Math.sin(time * 70 + index * 3);\n" +
                "(t < 0 || t > life) ? 0 : 100 * Math.pow(1 - t / life, 0.45) * fl * " + CTRL + ".effect('Sparks %')('Slider') / 100;");
        }
        return c;
    }

    function buildEmbers(proj) {
        var c = newComp(proj, "EMBERS (44 shape layers)");
        var seed = 11;
        function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
        var POS = [
            "seedRandom(index, true);",
            "var x0 = random(-60, thisComp.width + 60);",
            "var spd = random(35, 110);",
            "var span = thisComp.height + 200;",
            "var y = thisComp.height + 100 - ((time * spd + random(0, span)) % span);",
            "var sway = Math.sin(time * random(0.5, 1.4) + random(0, 6.28)) * random(10, 45);",
            "[x0 + sway + time * random(-10, 10), y];"
        ].join("\n");
        var OP = [
            "seedRandom(index, true);",
            "var base = random(25, 85);",
            "var f = 0.55 + 0.45 * Math.sin(time * random(4, 11) + random(0, 6.28));",
            "var edge = linear(transform.position[1], 80, 420, 0, 1);",
            "base * f * edge * " + CTRL + ".effect('Embers %')('Slider') / 100;"
        ].join("\n");
        for (var i = 1; i <= 44; i++) {
            var sz = 2 + Math.round(rnd() * 4);
            var em = shapeLayer(c, "Ember " + (i < 10 ? "0" : "") + i, "ellipse", [sz, sz]);
            expr(em.fill, CTRL + ".effect('Ember Color')('Color')");
            expr(em.layer.transform.position, POS);
            expr(em.layer.transform.opacity, OP);
        }
        return c;
    }

    // ------------------------------------------------------------- MAIN
    function fillMain(main, ctrl, parts) {
        var CC = "var C = thisComp.layer('CONTROLS');\n";

        var rig = main.layers.addNull(DUR);
        rig.name = "CAMERA RIG (shake + push)";
        rig.transform.anchorPoint.setValue([0, 0]);
        rig.transform.position.setValue([W / 2, H / 2]);
        expr(rig.transform.position, CC +
            "var amp = C.effect('Shake')('Slider') * C.effect('Shake %')('Slider') / 100;\n" +
            "add(wiggle(24, amp), sub(wiggle(0.6, 1.5), value));");
        expr(rig.transform.rotation, CC +
            "var amp = C.effect('Shake')('Slider') * C.effect('Shake %')('Slider') / 100;\n" +
            "wiggle(14, amp * 0.06);");
        expr(rig.transform.scale, CC +
            "var amp = C.effect('Shake')('Slider') * C.effect('Shake %')('Slider') / 100;\n" +
            "var s = linear(time, " + T.hit + ", " + T.outHit + ", 100, 103.5) + easeIn(time, " + T.outHit + ", " + T.black + ", 0, 3) + amp * 0.1;\n" +
            "[s, s];");

        // Guitar strings (behind everything) ------------------------------------
        var S = main.layers.add(parts.strings);
        S.name = "Guitar Strings";
        S.blendingMode = BlendingMode.ADD;
        S.parent = rig;
        addMask(S, "Edge Fade", rectShape(120, -60, W - 120, H + 60), [600, 0]);
        var sg = glow(S, "String Glow", 25, 16, 0.6, [1, 0.45, 0.25], [0.95, 0.06, 0.05]);
        K(P(sg, "Glow Intensity"), [[T.stringsOn, 0.5], [T.strum2, 0.8], [T.hit - 0.04, 2.4], [T.hit, 3.2, "linear|slam"], [T.hit + 0.4, 0.6, "slam"]]);

        // Embers -----------------------------------------------------------------
        var E = main.layers.add(parts.embers);
        E.name = "Embers";
        E.blendingMode = BlendingMode.ADD;
        glow(E, "Ember Glow", 20, 16, 1.5, CFG.ember, CFG.accent);
        K(E.transform.opacity, [[T.hit, 0], [T.hit + 0.8, 100], [T.outHit, 100], [T.black, 0]]);

        // Light rays behind the red logo ----------------------------------------------
        var RY = main.layers.add(parts.red);
        RY.name = "Logo Rays";
        RY.blendingMode = BlendingMode.ADD;
        RY.parent = rig;
        var rb = addFx(RY, "CC Radial Blur", "Rays");
        setP(rb, "Type", 2);                  // Fading Zoom
        setP(rb, "Amount", 80);
        setP(rb, "Quality", 60);
        setP(rb, "Center", [W / 2, GEO.bandY]);
        K(RY.transform.opacity, [[T.hit - 0.04, 0, "linear"], [T.hit, 100, "linear|slam"], [T.hit + 0.9, 35, "slam"],
            [T.outHit - 0.04, 35, "linear"], [T.outHit, 100, "linear|slam"], [T.black, 0]]);
        expr(RY.transform.opacity, PULSE + "value * (0.75 + 0.5 * pulse) * C.effect('Rays %')('Slider') / 100;");

        // The lockup ------------------------------------------------------------------
        var LK = main.layers.add(parts.lockup);
        LK.name = "LOCKUP";
        LK.motionBlur = true;
        LK.parent = rig;
        K(LK.transform.opacity, [[T.outHit + 0.1, 100], [T.black, 0, "accel"]]);
        var ob = addFx(LK, "ADBE Gaussian Blur 2", "Out Blur");
        K(P(ob, "Blurriness"), [[T.outHit + 0.1, 0], [T.black, 14, "accel"]]);

        // Sparks ------------------------------------------------------------------------
        function sparks(comp, t0, op, name) {
            var L = main.layers.add(comp);
            L.name = name;
            L.startTime = t0;
            L.blendingMode = BlendingMode.ADD;
            L.parent = rig;
            glow(L, "Spark Glow", 20, 14, 1.8, CFG.spark, CFG.accent);
            L.transform.opacity.setValue(op);
            return L;
        }
        sparks(parts.gerbs, T.hit, 100, "Stage Gerbs (slam)");
        sparks(parts.gerbs, T.outHit, 70, "Stage Gerbs (last hit)");
        sparks(parts.sparks, T.hit, 100, "Impact Sparks (slam)");
        sparks(parts.spikes, T.hit, 100, "Spike Sparks (slam)");
        sparks(parts.sparks, T.outHit, 45, "Impact Sparks (last hit)");

        // Anamorphic flare on the hit ----------------------------------------------------
        var FLR = main.layers.addShape();
        FLR.name = "Impact Flare";
        FLR.blendingMode = BlendingMode.ADD;
        FLR.parent = rig;
        var froot = FLR.property("ADBE Root Vectors Group");
        var fdefs = [["Bloom", [1600, 46], 35], ["Core", [1700, 5], 100]];
        for (var f = 0; f < fdefs.length; f++) {
            froot.addProperty("ADBE Vector Group");
            var fg = froot.property(froot.numProperties);
            fg.name = fdefs[f][0];
            var fc = fg.property("ADBE Vectors Group");
            fc.addProperty("ADBE Vector Shape - Ellipse");
            fc.addProperty("ADBE Vector Graphic - Fill");
            fc = froot.property(froot.numProperties).property("ADBE Vectors Group");
            fc.property(1).property("ADBE Vector Ellipse Size").setValue(fdefs[f][1]);
            var ff = fc.property(2);
            if (f === 0) expr(ff.property("ADBE Vector Fill Color"), "thisComp.layer('CONTROLS').effect('Accent Color')('Color')");
            else ff.property("ADBE Vector Fill Color").setValue([1, 0.95, 0.9]);
            ff.property("ADBE Vector Fill Opacity").setValue(fdefs[f][2]);
        }
        FLR.transform.position.setValue([0, GEO.bandY - H / 2]);   // rig-local
        var fb = addFx(FLR, "ADBE Gaussian Blur 2", "Soften");
        setP(fb, "Blurriness", 6);
        setP(fb, "Repeat Edge Pixels", 0);
        glow(FLR, "Flare Glow", 30, 40, 1.5, [1, 0.5, 0.3], CFG.accent);
        K(FLR.transform.scale, [[T.hit, [12, 100], "linear|slam"], [T.hit + 0.5, [135, 100], "slam"]]);
        K(FLR.transform.opacity, [[T.hit - 0.04, 0, "hold"], [T.hit, 100, "linear|slam"], [T.hit + 0.5, 0, "slam"]]);

        // Flash: a soft red bloom behind the logo - no full-frame flash, so the frame edges stay black
        var BL = shapeLayer(main, "Hit Bloom", "ellipse", [1500, 520]);
        BL.layer.blendingMode = BlendingMode.ADD;
        BL.layer.parent = rig;
        BL.layer.transform.position.setValue([0, GEO.bandY - H / 2]);
        expr(BL.fill, CC + "C.effect('Accent Color')('Color')");
        var bb = addFx(BL.layer, "ADBE Gaussian Blur 2", "Soft");
        setP(bb, "Blurriness", 220);
        setP(bb, "Repeat Edge Pixels", 0);
        K(BL.layer.transform.opacity, hitKeys([[T.strum2, 8, 0.4], [T.hit, 50, 0.8], [T.outHit, 24, 0.5]]));
        expr(BL.layer.transform.opacity, CC + "value * C.effect('Flash %')('Slider') / 100;");

        var BK = solid(main, [0, 0, 0], "Fade to Black");
        K(BK.transform.opacity, [[T.outHit + 0.3, 0], [T.black, 100]]);

        var BG = solid(main, [0, 0, 0], "BG - Black");
        BG.moveToEnd();
        rig.moveToEnd();
        BG.moveToEnd();
        ctrl.moveToBeginning();

        var marks = [[T.taaga, "TAAGA MAN"], [T.strum1, "SFX: strum (down)"], [T.strum2, "SFX: strum (up)"],
            [T.hit, "SFX: HIT - logo slam + strings snap"], [T.podcast, "SFX: PODCAST ticks (16ths)"],
            [T.sweep1, "light sweep"], [T.sweep2, "light sweep"], [T.outHit, "SFX: last hit"], [T.black, "black"]];
        for (var i = 0; i < marks.length; i++) main.markerProperty.setValueAtTime(marks[i][0], new MarkerValue(marks[i][1]));
    }

    // ------------------------------------------------------------------ build
    function build(proj) {
        var preIds = {};
        for (var p0 = 1; p0 <= proj.numItems; p0++) preIds[proj.item(p0).id] = true;
        var mainName = uniqueName(proj, CFG.mainName);
        initExpr(mainName);
        var src = importPsd(proj);

        // main comp + CONTROLS first so every expression can resolve them
        var main = newComp(proj, mainName);
        var ctrl = addControls(main);

        var red = buildRedLogo(proj, src);
        var parts = {
            red: red,
            lockup: buildLockup(proj, src, red),
            strings: buildStrings(proj),
            sparks: buildImpactSparks(proj),
            spikes: buildSpikeSparks(proj),
            gerbs: buildGerbs(proj),
            embers: buildEmbers(proj)
        };
        fillMain(main, ctrl, parts);

        // square (matches the podcast cover: lockup ~70% of the width) and vertical cut-downs of the same animation
        function variant(name, w, h, scale) {
            var v = proj.items.addComp(uniqueName(proj, name), w, h, 1, DUR, FPS);
            v.bgColor = [0, 0, 0];
            v.layers.addSolid([0, 0, 0], "BG - Black", w, h, 1, DUR);
            var L = v.layers.add(main);
            L.transform.position.setValue([w / 2, h / 2]);
            L.transform.scale.setValue([scale, scale]);
            return v;
        }
        var sq = variant("POD Podcast Logo 1x1", 1080, 1080, 90);
        var vt = variant("POD Podcast Logo 9x16", 1080, 1920, 90);

        // tidy the project panel
        var top = HEADLESS ? proj.rootFolder : proj.items.addFolder("POD Podcast Logo Animation");
        var fRender = proj.items.addFolder("01 RENDER");
        var fPre = proj.items.addFolder("02 PRECOMPS");
        var fSrc = proj.items.addFolder("03 SOURCE (1.psd lockup layers)");
        fRender.parentFolder = fPre.parentFolder = fSrc.parentFolder = top;
        main.parentFolder = sq.parentFolder = vt.parentFolder = fRender;
        var pre = [parts.red, parts.lockup.layer("PODCAST (letters)").source, parts.lockup, parts.strings,
            parts.sparks, parts.spikes, parts.gerbs, parts.embers];
        for (var i = 0; i < pre.length; i++) pre[i].parentFolder = fPre;
        src.cleanup(fSrc);
        // move only the solids made here (an existing "Solids" folder in the project stays as it is)
        var fSol = proj.items.addFolder("Solids (logo animation)");
        fSol.parentFolder = fPre;
        var outer = [main, sq, vt];
        for (i = 0; i < outer.length; i++) {
            for (var l = 1; l <= outer[i].numLayers; l++) {
                var s = outer[i].layer(l).source;
                if (s instanceof FootageItem && s.mainSource instanceof SolidSource) s.parentFolder = fSol;
            }
        }
        for (i = proj.numItems; i >= 1; i--) {
            var it = proj.item(i);
            if (!preIds[it.id] && it instanceof FolderItem && it.name === "Solids" && it.numItems === 0) it.remove();
        }

        var all = [main].concat(pre);
        checkExpressions(all);
        return { main: main, square: sq, vertical: vt };
    }

    // --------------------------------------------------------------- review (headless only)
    function review(proj, main, square, dir) {
        var rq = proj.renderQueue;
        function q(comp, t, file) {
            var it = rq.items.add(comp);
            it.timeSpanStart = t;
            it.timeSpanDuration = comp.frameDuration;
            it.outputModule(1).applyTemplate("Lossless");
            it.outputModule(1).file = new File(dir + "/" + file);
        }
        var sheetTimes = $.getenv("RNRLOGO_SHEET");
        if (sheetTimes) {
            var times = sheetTimes.split(",");
            var cols = 5, cw = 384, chh = 216;
            var sheet = proj.items.addComp("REVIEW_SHEET", cols * cw, Math.ceil(times.length / cols) * chh, 1, 1, FPS);
            for (var i = 0; i < times.length; i++) {
                var L = sheet.layers.add(main);
                L.startTime = -parseFloat(times[i]);
                L.transform.scale.setValue([20, 20]);
                L.transform.position.setValue([cw / 2 + (i % cols) * cw, chh / 2 + Math.floor(i / cols) * chh]);
                var tx = sheet.layers.addText(times[i]);
                var td = tx.property("Source Text").value;
                td.fontSize = 18;
                td.applyFill = true;
                td.fillColor = [1, 1, 0];
                tx.property("Source Text").setValue(td);
                tx.transform.position.setValue([8 + (i % cols) * cw, 22 + Math.floor(i / cols) * chh]);
            }
            q(sheet, 0, "review_sheet.avi");
        }
        var frames = $.getenv("RNRLOGO_FRAMES");
        if (frames) {
            var fl = frames.split(",");
            for (var f = 0; f < fl.length; f++) q(main, parseFloat(fl[f]), "frame_" + fl[f] + ".avi");
        }
        var sqFrames = $.getenv("RNRLOGO_FRAMES_1X1");
        if (sqFrames) {
            var sl = sqFrames.split(",");
            for (var g = 0; g < sl.length; g++) q(square, parseFloat(sl[g]), "square_" + sl[g] + ".avi");
        }
    }

    // ----------------------------------------------------------------- run
    var t0 = new Date().getTime();
    var proj = app.project;
    if (!HEADLESS) {
        if (!confirm("Build the Concert podcast logo animation into this project?\n\n(1.psd is imported; everything lands in a folder 'POD Podcast Logo Animation'.)")) return;
        app.beginUndoGroup("Build POD podcast logo animation");
    }
    var res = null;
    try {
        app.beginSuppressDialogs();
        log("---- build start (AE " + app.version + ", headless=" + HEADLESS + ")");
        if (HEADLESS) {
            proj.bitsPerChannel = 16;
            try { proj.expressionEngine = "javascript-1.0"; } catch (ee) {}
        }
        res = build(proj);
        log("built in " + ((new Date().getTime() - t0) / 1000) + " s");

        if (HEADLESS) {
            var savePath = $.getenv("RNRLOGO_SAVE");
            var rdir = $.getenv("RNRLOGO_REVIEW_DIR");
            var outs = [[res.main, $.getenv("RNRLOGO_MP4")], [res.square, $.getenv("RNRLOGO_MP4_1X1")]];
            for (var o = 0; o < outs.length; o++) {
                if (!outs[o][1]) continue;
                var rqi = proj.renderQueue.items.add(outs[o][0]);
                try { rqi.outputModule(1).applyTemplate("H.264 - Match Render Settings - 15 Mbps"); } catch (et) { warn("H.264 template: " + et.message); }
                rqi.outputModule(1).file = new File(outs[o][1]);
            }
            if (savePath) {
                proj.save(new File(savePath));
                log("saved " + savePath + " (" + proj.numItems + " items)");
            }
            if (rdir) review(proj, res.main, res.square, rdir);
            if (proj.renderQueue.numItems > 0) {
                var r0 = new Date().getTime();
                proj.renderQueue.render();
                for (var r = 1; r <= proj.renderQueue.numItems; r++) log("render item " + r + " status " + proj.renderQueue.item(r).status);
                log("rendered in " + ((new Date().getTime() - r0) / 1000) + " s");
            }
        } else {
            res.main.openInViewer();
        }
        log("---- done in " + ((new Date().getTime() - t0) / 1000) + " s");
    } catch (err) {
        log("ERROR " + err.toString() + " (line " + err.line + ")");
        if (!HEADLESS) alert("POD podcast logo build failed:\n" + err.toString() + "\nline " + err.line);
    } finally {
        app.endSuppressDialogs(false);
        if (!HEADLESS) app.endUndoGroup();
    }
    if (res && !HEADLESS) alert("Concert podcast logo animation built.\n\nRender comp: " + res.main.name + "\n(folder POD Podcast Logo Animation > 01 RENDER)");
})();
