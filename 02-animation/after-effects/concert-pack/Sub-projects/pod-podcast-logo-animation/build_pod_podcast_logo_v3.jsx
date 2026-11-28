/*
  ROCK AND RHYTHM PODCAST - LOGO ANIMATION v3 "NO LIMITS / UNCHAINED", fast cut  (After Effects 2024+)
  -------------------------------------------------------------------------------------------------
  The TAAGA MAN / PRESENTS / ROCK AND RHYTHM / PODCAST lockup from 1.psd, centred on pure black,
  1920x1080, 25 fps, 6 s - in the RNR5 mnemonic's red-neon language (logo, chains, glow).

  Timing sits on a 150 BPM grid (one beat = 0.4 s = 10 frames):
    0.08  ROCK AND RHYTHM is there unlit; a red neon chain (RNR5 link style) whips out of its
          spike tips and wraps the whole lockup in under half a second
    0.20  TAAGA MAN snaps into focus, 0.40 PRESENTS
    0.80  the logo stutters on and off, the chain strains
    1.20  HIT: the chain shatters off the spikes, ROCK AND RHYTHM ignites, camera kick
    1.40  PODCAST flickers on
    1.5-5.2  hold: neon pulses on the beat, a neon accent at 3.2, slow push-in
    5.20  power-down flicker, focus-blur out, black by 5.68

  * 1.psd is imported as "Composition - Retain Layer Sizes"; only the four lockup layers
    (group "Group 5 copy") are kept, still linked to the PSD.
  * The lockup's visible bounds are centred in frame; a stray white speck above "GA" in the
    PSD's TAAGA MAN layer is masked out.
  * CONTROLS null in the main comp: neon colours, chain colour, BPM pulse, glow / shake / embers amounts.
  * Also builds 1x1 (1080x1080) and 9x16 (1080x1920) comps of the same animation.

  Run inside After Effects: File > Scripts > Run Script File...
  It builds into the open project (one undo step) and opens the main comp.
  Needs Scripts/shared_helpers.jsxinc (two folders up), pulled in by the include line inside the wrapper.
*/
(function buildRnrPodcastLogoV3() {

    var CFG = {
        psdPath: "<project>",
        mainName: "POD Podcast Logo v3 16x9",
        tag: "v3",
        w: 1920, h: 1080, fps: 25, dur: 6,
        off: [398, 94],                     // PSD px -> frame px; centres the lockup's visible bounds
        accent: [0.957, 0.004, 0.016],      // the logo red, RGB 244 / 1 / 4
        chainCore: [1.0, 0.5, 0.45],        // hot pink-red neon core of the chain
        ember: [1.0, 0.3, 0.08],
        unlit: 35                           // opacity of the logo before it ignites (clearly readable)
    };

    var BPM = 150, BEAT = 60 / BPM;
    var T = {
        chainOn: 0.08, chainDur: 0.44,
        taaga: 0.2, presents: 0.4,
        tension: 0.8, hit: 1.2,
        podcast: 1.4, accent: 3.2,
        off: 5.2, black: 5.68
    };

    // Layer rectangles [left, top, width, height] of the lockup layers in 1.psd ("Group 5 copy")
    var PSD = {
        logo: [140, 283, 850, 352],
        taaga: [255, 200, 618, 115],
        presents: [475, 328, 178, 39],
        podcast: [321, 585, 485, 80]
    };
    var GEO = {
        center: [960, 540],                 // centre of the lockup's visible bounds
        tipL: [541, 717], tipR: [1378, 705] // spike tips of the red logo
    };
    // The chain loop, as four cubic Beziers in travel order:
    // left spike tip -> over the top -> right spike tip -> under PODCAST -> back to the left tip
    var LOOP = [
        [[541, 717], [380, 560], [520, 215], [960, 205]],
        [[960, 205], [1400, 215], [1540, 560], [1378, 705]],
        [[1378, 705], [1320, 800], [1160, 845], [960, 848]],
        [[960, 848], [760, 845], [600, 800], [541, 717]]
    ];
    var LINK = { spacing: 26, face: [36, 18], faceStroke: 3.2, edge: [33, 6.5] };

    var W = CFG.w, H = CFG.h, FPS = CFG.fps, DUR = CFG.dur;
    var HEADLESS = $.getenv("RNRLOGO_HEADLESS") === "1";
    var LOG_PATH = $.getenv("RNRLOGO_LOG") || (Folder.temp.fsName + "/pod_podcast_logo_v3_build_log.txt");

    function log(s) {
        var f = new File(LOG_PATH);
        f.encoding = "UTF-8";
        f.open("a");
        f.writeln(String(s));
        f.close();
    }
    function warn(s) { log("WARN " + s); }

    // ---------------------------------------------------------------- helpers
    // findProp, P, unitScale, propPath, expr, checkExpressions, easeDims, steps, byName, uniqueName,
    // newComp, tl, blur, importPsd, rectShape, bez, chainLinks come from the shared helpers file (with
    // ellipse, which this script does not call). The include line below sits inside this wrapper so they
    // keep using this script's own settings and functions. Keep it in column 1.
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
    // linear | hold (a key's out-side hold steps to the next key; its in-side hold freezes the segment before it)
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
            "var tt = time - " + T.hit + ";",
            "var pulse = tt >= 0 ? Math.exp(-((tt % beat) / beat) * 4) * C.effect('Beat Pulse %')('Slider') / 100 : 0;",
            "var glowK = C.effect('Glow %')('Slider') / 100;"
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
        ctl("ADBE Color Control", "Neon Red", CFG.accent);
        ctl("ADBE Color Control", "Chain Core", CFG.chainCore);
        ctl("ADBE Color Control", "Ember Color", CFG.ember);
        ctl("ADBE Slider Control", "Beat BPM", BPM);
        ctl("ADBE Slider Control", "Beat Pulse %", 100);
        ctl("ADBE Slider Control", "Glow %", 100);
        ctl("ADBE Slider Control", "Shake", 0);
        ctl("ADBE Slider Control", "Shake %", 100);
        ctl("ADBE Slider Control", "Embers %", 100);
        K(c.effect("Shake").property(1), hitKeys([[T.chainOn + 0.36, 5, 0.2], [T.hit, 24, 0.45], [T.accent, 7, 0.25]]));
        return c;
    }

    // ------------------------------------------------------------- LOCKUP
    // white type: snaps into focus (fast blur -> sharp, scale punch) and blurs out at the end
    function focusPull(L, t0, blurPx, outT) {
        var b = blur(L, "Focus");
        K(b, [[t0, blurPx, "slam"], [t0 + 0.26, 0, "slam"], [outT, 0, "accel"], [outT + 0.36, blurPx * 0.8, "accel"]]);
        K(L.transform.opacity, [[t0, 0, "linear"], [t0 + 0.08, 100, "linear"], [outT + 0.06, 100], [outT + 0.36, 0, "accel"]]);
        K(L.transform.scale, [[t0, [118, 118], "slam"], [t0 + 0.36, [100, 100], "slam"]]);
    }

    function buildLockup(proj, src) {
        var red = newComp(proj, CFG.tag + " RED LOGO (Concert)");
        var rl = red.layers.add(src.logo);
        rl.name = "ROCK AND RHYTHM (1.psd)";
        var p = tl(PSD.logo);
        rl.transform.position.setValue([p[0] + PSD.logo[2] / 2, p[1] + PSD.logo[3] / 2]);

        var c = newComp(proj, CFG.tag + " LOCKUP (centered)");

        // ROCK AND RHYTHM: unlit -> stutters on/off -> ignites on the hit -> accent -> power-down
        var R = c.layers.add(red);
        R.name = "ROCK AND RHYTHM (neon)";
        R.motionBlur = true;
        R.transform.anchorPoint.setValue([960, 604]);
        R.transform.position.setValue([960, 604]);
        var u = CFG.unlit, h = T.tension;
        // visible (unlit) from the start, so the chain is seen whipping out of the spike tips
        K(R.transform.opacity, [[T.chainOn, 0, "hold|linear"], [T.chainOn + 0.16, u, "linear|hold"]].concat(steps([
            [h, 92], [h + 0.08, u], [h + 0.16, 100], [h + 0.2, u], [h + 0.28, 78], [h + 0.32, u],
            [T.hit, 100],
            [T.accent, 65], [T.accent + 0.04, 100], [T.accent + 0.08, 70], [T.accent + 0.12, 100],
            [T.off, 40], [T.off + 0.04, 100], [T.off + 0.08, 20], [T.off + 0.12, 85], [T.off + 0.16, 0]
        ])));
        K(R.transform.scale, [[T.hit - 0.04, [100, 100], "linear"], [T.hit + 0.04, [107, 107], "linear|slam"], [T.hit + 0.4, [100, 100], "slam"]]);

        var ht = addFx(R, "ADBE Tint", "Ignition Heat");
        setP(ht, "Map Black To", [1, 0.78, 0.66]);
        setP(ht, "Map White To", [1, 0.95, 0.9]);
        K(P(ht, "Amount to Tint"), [[T.hit - 0.04, 0, "linear"], [T.hit, 35, "linear|slam"], [T.hit + 0.16, 0, "slam"]], null, true);

        // neon: a tight glow + a wide halo, both riding the tube's on/off state
        var NEON = PULSE + "var on = transform.opacity / 100;\n" +
            "var hit = time >= " + T.hit + " ? 0.9 * Math.exp(-(time - " + T.hit + ") * 8) : 0;\n";
        var g1 = glow(R, "Neon Glow", 40, 22, 1);
        expr(P(g1, "Glow Intensity"), NEON + "on * on * (0.9 + 0.2 * pulse + hit) * glowK;");
        var g2 = glow(R, "Neon Halo", 30, 75, 0.6);
        expr(P(g2, "Glow Intensity"), NEON + "on * on * (0.55 + 0.15 * pulse + hit) * glowK;");

        // PRESENTS / TAAGA MAN: focus pulls
        var Pr = c.layers.add(src.presents);
        Pr.name = "PRESENTS";
        var pp = tl(PSD.presents);
        Pr.transform.anchorPoint.setValue([PSD.presents[2] / 2, PSD.presents[3] / 2]);
        Pr.transform.position.setValue([pp[0] + PSD.presents[2] / 2, pp[1] + PSD.presents[3] / 2]);
        focusPull(Pr, T.presents, 22, T.off + 0.08);

        var Tg = c.layers.add(src.taaga);
        Tg.name = "TAAGA MAN";
        var tp = tl(PSD.taaga), tc = [305, 62.5];
        Tg.transform.anchorPoint.setValue(tc);
        Tg.transform.position.setValue([tp[0] + tc[0], tp[1] + tc[1]]);
        // starts at y=14: hides a stray white speck above "GA" in the PSD layer
        addMask(Tg, "Hide PSD speck", rectShape(-20, 14, PSD.taaga[2] + 20, PSD.taaga[3] + 20));
        focusPull(Tg, T.taaga, 30, T.off);
        glow(Tg, "Soft Glow", 60, 14, 0.25);
        glow(Pr, "Soft Glow", 60, 10, 0.25);

        // PODCAST: a white neon sign flickering on after the hit
        var Pc = c.layers.add(src.podcast);
        Pc.name = "PODCAST (neon)";
        var pc = tl(PSD.podcast);
        Pc.transform.anchorPoint.setValue([PSD.podcast[2] / 2, PSD.podcast[3] / 2]);
        Pc.transform.position.setValue([pc[0] + PSD.podcast[2] / 2, pc[1] + PSD.podcast[3] / 2]);
        var t = T.podcast;
        K(Pc.transform.opacity, steps([[0, 0], [t, 70], [t + 0.04, 0], [t + 0.08, 100],
            [T.off + 0.04, 50], [T.off + 0.08, 100], [T.off + 0.12, 0]]));
        K(Pc.transform.scale, [[t, [116, 116], "slam"], [t + 0.32, [100, 100], "slam"]]);
        var pg = glow(Pc, "Neon Glow", 50, 16, 0.6);
        expr(P(pg, "Glow Intensity"), PULSE + "var on = transform.opacity / 100;\non * (0.55 + 0.1 * pulse) * glowK;");
        return { lockup: c, red: red };
    }

    // ------------------------------------------------------------- CHAIN
    function buildChain(proj) {
        var geo = chainLinks();
        var n = geo.links.length;
        var c = newComp(proj, CFG.tag + " CHAIN (" + n + " links)");
        var CC = CTRL + ".effect('Chain Core')('Color')";

        function circ(a, b) { var d = Math.abs(a - b); return Math.min(d, geo.total - d); }
        var dmax = 0, i, k;
        for (i = 0; i < n; i++) {
            geo.links[i].d = Math.min(circ(geo.links[i].s, geo.tipL), circ(geo.links[i].s, geo.tipR));
            if (geo.links[i].d > dmax) dmax = geo.links[i].d;
        }
        for (i = 0; i < n; i++) {
            // whips out of the spike tips and snaps shut at the top and bottom
            var u = geo.links[i].d / dmax;
            geo.links[i].tOn = Math.round((T.chainOn + Math.pow(u, 1.25) * T.chainDur) * FPS) / FPS;
        }

        // The snap: the loop breaks into short rigid pieces (4-8 links) that spin away from the logo
        var seed = 9;
        function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
        var segs = [], cur = [], target = 4 + Math.floor(rnd() * 5);
        for (i = 0; i < n; i++) {
            cur.push(i);
            if (cur.length >= target || i === n - 1) { segs.push(cur); cur = []; target = 4 + Math.floor(rnd() * 5); }
        }
        var breaks = [];
        for (k = 0; k < segs.length; k++) {
            var sx = 0, sy = 0;
            for (i = 0; i < segs[k].length; i++) { sx += geo.links[segs[k][i]].pos[0]; sy += geo.links[segs[k][i]].pos[1]; }
            sx /= segs[k].length; sy /= segs[k].length;
            for (i = 0; i < segs[k].length; i++) { geo.links[segs[k][i]].seg = k; geo.links[segs[k][i]].sc = [sx, sy]; }
            var a = geo.links[segs[k][segs[k].length - 1]].pos, b = geo.links[segs[(k + 1) % segs.length][0]].pos;
            breaks.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
        }
        // one shared motion per piece, worked out here and baked into each of its links
        // (AE's seedRandom also depends on the layer, so it can't sync layers)
        var PIECE = [];
        for (k = 0; k < segs.length; k++) {
            var scen = geo.links[segs[k][0]].sc;
            var ddx = scen[0] - GEO.center[0], ddy = scen[1] - GEO.center[1];
            var dl = Math.max(1, Math.sqrt(ddx * ddx + ddy * ddy));
            var spd = 420 + rnd() * 600;
            PIECE.push({
                vx0: ddx / dl * spd + (rnd() * 240 - 120),
                vy0: ddy / dl * spd - (80 + rnd() * 260),
                w: rnd() * 11 - 5.5,
                life: 0.45 + rnd() * 0.35
            });
        }
        function pieceHead(lk) {
            var pc = PIECE[lk.seg];
            return [
                "var HIT = " + T.hit + ", t = time - HIT;",
                "var sc = [" + lk.sc[0].toFixed(2) + ", " + lk.sc[1].toFixed(2) + "];",
                "var vx0 = " + pc.vx0.toFixed(2) + ", vy0 = " + pc.vy0.toFixed(2) + ", w = " + pc.w.toFixed(3) + ", life = " + pc.life.toFixed(3) + ";",
                "var k = 1.6, g = 1300, tt = Math.max(0, t);",
                "var e = Math.exp(-k * tt);",
                "var a = w * (1 - Math.exp(-1.2 * tt)) / 1.2;"
            ].join("\n") + "\n";
        }
        var POS_TAIL = [
            "if (t < 0) {",
            "  var j = ease(time, " + T.tension + ", HIT, 0, 2.6);",
            "  seedRandom(index * 13 + Math.floor(time * 25), true);",
            "  add(value, [random(-j, j), random(-j, j)]);",
            "} else {",
            "  var o = sub(value, sc), ca = Math.cos(a), sa = Math.sin(a);",
            "  [sc[0] + vx0 / k * (1 - e) + o[0] * ca - o[1] * sa, sc[1] + (g / k) * tt + (vy0 - g / k) / k * (1 - e) + o[0] * sa + o[1] * ca];",
            "}"
        ].join("\n");
        var ROT_TAIL = "t < 0 ? value : value + radiansToDegrees(a);";
        var OPA_TAIL = "t < 0 ? value : value * Math.pow(Math.max(0, 1 - t / life), 0.8);";

        for (i = 0; i < n; i++) {
            var lk = geo.links[i], face = (i % 2) === 0;
            var L = c.layers.addShape();
            L.name = "Link " + (i < 9 ? "00" : (i < 99 ? "0" : "")) + (i + 1) + (face ? " (face)" : " (edge)");
            L.motionBlur = true;
            var root = L.property("ADBE Root Vectors Group");
            root.addProperty("ADBE Vector Group");
            var g = root.property(1).property("ADBE Vectors Group");
            g.addProperty("ADBE Vector Shape - Rect");
            g.addProperty(face ? "ADBE Vector Graphic - Stroke" : "ADBE Vector Graphic - Fill");
            g = root.property(1).property("ADBE Vectors Group");
            var col;
            if (face) {
                g.property(1).property("ADBE Vector Rect Size").setValue(LINK.face);
                g.property(1).property("ADBE Vector Rect Roundness").setValue(LINK.face[1] / 2);
                g.property(2).property("ADBE Vector Stroke Width").setValue(LINK.faceStroke);
                col = g.property(2).property("ADBE Vector Stroke Color");
            } else {
                g.property(1).property("ADBE Vector Rect Size").setValue(LINK.edge);
                g.property(1).property("ADBE Vector Rect Roundness").setValue(LINK.edge[1] / 2);
                col = g.property(2).property("ADBE Vector Fill Color");
            }
            // white flash as each link lights up, and again as the chain snaps
            expr(col, [
                "var c = " + CC + ";",
                "var tOn = " + lk.tOn + ", th = time - " + T.hit + ";",
                "var w = time >= tOn ? Math.max(0, 1 - (time - tOn) / 0.12) : 0;",
                "if (th > -0.12 && th < 0.2) w = Math.max(w, th < 0 ? 0.35 + (th + 0.12) / 0.12 * 0.65 : 1 - th / 0.2);",
                "[c[0] + (1 - c[0]) * w, c[1] + (1 - c[1]) * w, c[2] + (1 - c[2]) * w, 1];"
            ].join("\n"));
            L.transform.position.setValue(lk.pos);
            L.transform.rotation.setValue(lk.ang);
            K(L.transform.opacity, steps([[0, 0], [lk.tOn, 100]]));
            K(L.transform.scale, [[lk.tOn, [140, 140], "slam"], [lk.tOn + 0.12, [100, 100], "slam"]]);
            var head = pieceHead(lk);
            expr(L.transform.position, head + POS_TAIL);
            expr(L.transform.rotation, head + ROT_TAIL);
            expr(L.transform.opacity, head + OPA_TAIL);
        }

        // white-hot sparks where the chain snaps apart
        var SPK = [
            "seedRandom(index, true);",
            "var t = time - " + T.hit + " - random(0, 0.05);",
            "var ang = random(0, 2 * Math.PI), spd = random(300, 950), life = random(0.15, 0.42);",
            "var k = 3, g = 1200, tt = Math.max(0, t);",
            "var e = Math.exp(-k * tt);",
            "var vx = spd * Math.cos(ang) * e, vy = g / k + (spd * Math.sin(ang) - g / k) * e;"
        ].join("\n") + "\n";
        for (k = 0; k < breaks.length; k++) {
            for (var m = 0; m < 3; m++) {
                var sp = shapeLayer(c, "Snap Spark " + (k + 1) + "." + (m + 1), "rect", [10, 2], 1);
                sp.layer.motionBlur = true;
                sp.fill.setValue([1, 0.93, 0.85]);
                var bp = "var bp = [" + breaks[k][0].toFixed(1) + ", " + breaks[k][1].toFixed(1) + "];\n";
                expr(sp.layer.transform.position, bp + SPK +
                    "[bp[0] + spd * Math.cos(ang) / k * (1 - e), bp[1] + (g / k) * tt + (spd * Math.sin(ang) - g / k) / k * (1 - e)];");
                expr(sp.layer.transform.rotation, SPK + "radiansToDegrees(Math.atan2(vy, vx));");
                expr(sp.layer.transform.scale, SPK + "var s = Math.sqrt(vx * vx + vy * vy);\n[60 + s * 0.08, 100];");
                expr(sp.layer.transform.opacity, SPK + "(t < 0 || t > life) ? 0 : 100 * (1 - t / life);");
            }
        }

        // a bright spark leads each of the four growing ends
        var fronts = [[0, geo.topC, 1], [geo.topC, geo.tipR, -1], [geo.tipR, geo.botC, 1], [geo.botC, geo.total, -1]];
        for (k = 0; k < fronts.length; k++) {
            var list = [];
            for (i = 0; i < n; i++) if (geo.links[i].s >= fronts[k][0] && geo.links[i].s < fronts[k][1]) list.push(geo.links[i]);
            list.sort(function (a, b) { return a.tOn - b.tOn; });
            if (list.length < 2) continue;
            var hd = shapeLayer(c, "Growing End " + (k + 1), "ellipse", [12, 12]);
            hd.fill.setValue([1, 0.92, 0.88]);
            hd.layer.motionBlur = true;
            var keys = [], last = -1;
            for (i = 0; i < list.length; i++) {
                if (list[i].tOn <= last) continue;            // one key per frame
                keys.push([list[i].tOn, list[i].pos, "linear"]);
                last = list[i].tOn;
            }
            K(hd.layer.transform.position, keys);
            var tEnd = keys[keys.length - 1][0];
            K(hd.layer.transform.opacity, [[T.chainOn - 0.04, 0, "linear"], [T.chainOn, 100, "linear"], [tEnd, 100, "linear"], [tEnd + 0.12, 0, "linear"]]);
        }
        log("chain: " + n + " links, loop " + Math.round(geo.total) + " px");
        return c;
    }

    // ------------------------------------------------------------- EMBERS (sparse, after the hit)
    function buildEmbers(proj) {
        var c = newComp(proj, CFG.tag + " EMBERS (20 shape layers)");
        var seed = 5;
        function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
        var POS = [
            "seedRandom(index, true);",
            "var x0 = random(200, thisComp.width - 200);",
            "var spd = random(25, 70);",
            "var span = thisComp.height + 200;",
            "var y = thisComp.height + 100 - ((time * spd + random(0, span)) % span);",
            "var sway = Math.sin(time * random(0.4, 1.1) + random(0, 6.28)) * random(10, 40);",
            "[x0 + sway, y];"
        ].join("\n");
        var OP = [
            "seedRandom(index, true);",
            "var base = random(20, 65);",
            "var f = 0.6 + 0.4 * Math.sin(time * random(3, 8) + random(0, 6.28));",
            "var edge = linear(transform.position[1], 80, 400, 0, 1);",
            "base * f * edge * " + CTRL + ".effect('Embers %')('Slider') / 100;"
        ].join("\n");
        for (var i = 1; i <= 20; i++) {
            var sz = 2 + Math.round(rnd() * 3);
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
        rig.name = "CAMERA RIG (push + shake)";
        rig.transform.anchorPoint.setValue([0, 0]);
        rig.transform.position.setValue([W / 2, H / 2]);
        expr(rig.transform.position, CC +
            "var amp = C.effect('Shake')('Slider') * C.effect('Shake %')('Slider') / 100;\n" +
            "add(wiggle(22, amp), sub(wiggle(0.5, 1.2), value));");
        expr(rig.transform.rotation, CC +
            "var amp = C.effect('Shake')('Slider') * C.effect('Shake %')('Slider') / 100;\n" +
            "wiggle(12, amp * 0.05);");
        // slow push-in, plus a camera kick on the hit and a smaller one on the mid-hold accent
        expr(rig.transform.scale, CC +
            "var amp = C.effect('Shake')('Slider') * C.effect('Shake %')('Slider') / 100;\n" +
            "var kick = (time >= " + T.hit + " ? 6 * Math.exp(-(time - " + T.hit + ") * 5) : 0) + (time >= " + T.accent + " ? 2 * Math.exp(-(time - " + T.accent + ") * 6) : 0);\n" +
            "var s = linear(time, 0, " + DUR + ", 100, 104) + kick + amp * 0.08;\n[s, s];");

        var E = main.layers.add(parts.embers);
        E.name = "Embers";
        E.blendingMode = BlendingMode.ADD;
        E.parent = rig;
        glow(E, "Ember Glow", 20, 14, 1.4, CFG.ember, CFG.accent);
        K(E.transform.opacity, [[T.hit, 0], [T.hit + 0.6, 100], [T.off, 100], [T.black, 0]]);

        // soft red bloom behind the logo when it ignites (no full-frame flash: the edges stay black)
        var BL = shapeLayer(main, "Ignition Bloom", "ellipse", [1300, 460]);
        BL.layer.blendingMode = BlendingMode.ADD;
        BL.layer.parent = rig;
        BL.layer.transform.position.setValue([0, 580 - H / 2]);
        expr(BL.fill, CC + "C.effect('Neon Red')('Color')");
        var bb = blur(BL.layer, "Soft");
        bb.setValue(200);
        K(BL.layer.transform.opacity, hitKeys([[T.hit, 40, 0.6], [T.accent, 14, 0.35]]));

        var LK = main.layers.add(parts.lockup);
        LK.name = "LOCKUP";
        LK.parent = rig;

        var CH = main.layers.add(parts.chain);
        CH.name = "Neon Chain";
        CH.parent = rig;
        glow(CH, "Neon Core", 20, 8, 1.5, [1, 0.35, 0.3], CFG.accent);
        glow(CH, "Neon Halo", 10, 40, 1.35, CFG.accent, [0.5, 0, 0]);
        // (adding an effect invalidates earlier effect handles, so look both up again by name)
        // glow builds while the chain strains, then drops so the flying pieces stay crisp
        var STRAIN = CC + "var s = time < " + T.hit + " ? 1 + ease(time, " + T.tension + ", " + T.hit + ", 0, 0.8) : linear(time, " +
            T.hit + ", " + (T.hit + 0.25) + ", 1.8, 0.6);\nvar g = C.effect('Glow %')('Slider') / 100;\n";
        expr(P(CH.effect("Neon Core"), "Glow Intensity"), STRAIN + "value * s * g;");
        expr(P(CH.effect("Neon Halo"), "Glow Intensity"), STRAIN + "value * s * g;");

        var BK = solid(main, [0, 0, 0], "Fade to Black");
        K(BK.transform.opacity, [[T.off + 0.2, 0], [T.black, 100]]);

        var BG = solid(main, [0, 0, 0], "BG - Black");
        BG.moveToEnd();
        rig.moveToEnd();
        BG.moveToEnd();
        ctrl.moveToBeginning();

        var marks = [[T.chainOn, "SFX: chain whips out of the spikes"], [T.taaga, "TAAGA MAN"],
            [T.tension, "SFX: neon stutter"], [T.hit, "SFX: HIT - chain snaps, neon ignites"],
            [T.podcast, "SFX: PODCAST neon flicker"], [T.accent, "SFX: accent"], [T.off, "SFX: power down"], [T.black, "black"]];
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

        var lk = buildLockup(proj, src);
        var parts = { lockup: lk.lockup, red: lk.red, chain: buildChain(proj), embers: buildEmbers(proj) };
        fillMain(main, ctrl, parts);

        function variant(name, w, h, scale) {
            var v = proj.items.addComp(uniqueName(proj, name), w, h, 1, DUR, FPS);
            v.bgColor = [0, 0, 0];
            v.layers.addSolid([0, 0, 0], "BG - Black", w, h, 1, DUR);
            var L = v.layers.add(main);
            L.transform.position.setValue([w / 2, h / 2]);
            L.transform.scale.setValue([scale, scale]);
            return v;
        }
        var sq = variant("POD Podcast Logo v3 1x1", 1080, 1080, 90);
        var vt = variant("POD Podcast Logo v3 9x16", 1080, 1920, 90);

        // tidy the project panel
        var top = HEADLESS ? proj.rootFolder : proj.items.addFolder("POD Podcast Logo Animation v3");
        var fRender = proj.items.addFolder("01 RENDER");
        var fPre = proj.items.addFolder("02 PRECOMPS");
        var fSrc = proj.items.addFolder("03 SOURCE (1.psd lockup layers)");
        fRender.parentFolder = fPre.parentFolder = fSrc.parentFolder = top;
        main.parentFolder = sq.parentFolder = vt.parentFolder = fRender;
        var pre = [parts.red, parts.lockup, parts.chain, parts.embers];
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

        checkExpressions([main].concat(pre));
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
        if (!confirm("Build the Concert podcast logo animation v3 (fast cut) into this project?\n\n(1.psd is imported; everything lands in a folder 'POD Podcast Logo Animation v3'.)")) return;
        app.beginUndoGroup("Build POD podcast logo animation v3");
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
        if (!HEADLESS) alert("POD podcast logo v3 build failed:\n" + err.toString() + "\nline " + err.line);
    } finally {
        app.endSuppressDialogs(false);
        if (!HEADLESS) app.endUndoGroup();
    }
    if (res && !HEADLESS) alert("Concert podcast logo animation v3 built.\n\nRender comp: " + res.main.name + "\n(folder POD Podcast Logo Animation v3 > 01 RENDER)");
})();
