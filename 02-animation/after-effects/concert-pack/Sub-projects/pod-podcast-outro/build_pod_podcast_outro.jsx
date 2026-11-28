/*
  ROCK AND RHYTHM PODCAST - LOGO OUTRO BUILDER (After Effects 2024+)
  -----------------------------------------------------------------
  Builds "RNR_Podcast_Outro.aep": the TAAGA MAN / PRESENTS / ROCK AND RHYTHM / PODCAST
  lockup from 1.psd, animated on a pure black background (1920x1080, 25 fps, 10 s).

  * 1.psd is imported as "Composition - Retain Layer Sizes": every PSD layer stays its own
    layer, still linked to the PSD (Edit > Edit Original, save in Photoshop, AE updates).
    Only the lockup layers are kept in the project.
  * Animation is plain keyframes + a few expressions. The look is driven from the CONTROLS
    null in the main comp: accent/ember colours, beat BPM pulse, shake, glitch, grain,
    embers and sparks amounts.

  Run inside After Effects: File > Scripts > Run Script File...
  (It opens a NEW project; After Effects asks to save the current one first.)
  Needs Scripts/shared_helpers.jsxinc (two folders up), pulled in by the include line inside the wrapper.
*/
(function buildRnrOutro() {

    var CFG = {
        psdPath: "<project>",
        outDir: "<project>",
        projectFile: "RNR_Podcast_Outro.aep",
        previewFile: "RNR_Podcast_Outro_preview.mp4",
        mainName: "RNR_Podcast_Outro_16x9",
        w: 1920, h: 1080, fps: 25, dur: 10,
        logoScale: 112,                  // lockup size in the frame (%)
        lockupCenter: [565, 432.5],      // centre of the lockup in PSD pixels
        redLogoCenterY: 459,             // centre of the red logo in PSD pixels
        accent: [0.93, 0.11, 0.14],
        ember: [1.0, 0.42, 0.1]
    };

    // Key moments (seconds). Every animation below is timed from these.
    var T = {
        taaga: 0.35, presents: 0.8, logoIn: 1.25, logoLand: 1.45, podcast: 1.7,
        sweep1: 2.6, neon: 4.4, glitchA: 5.2, sweep2: 6.3, glitchB: 7.6,
        outHit: 9.0, crt: 9.2, black: 9.47
    };

    var HEADLESS = $.getenv("RNR_BUILD_INSTANCE") === "1";
    var LOG_PATH = $.getenv("RNR_LOG") || (Folder.temp.fsName + "/pod_outro_build_log.txt");

    function log(s) {
        var f = new File(LOG_PATH);
        f.encoding = "UTF-8";
        f.open("a");
        f.writeln(String(s));
        f.close();
    }
    function warn(s) { log("WARN " + s); }

    // ---------------------------------------------------------------- helpers
    // findProp, P, propPath, expr, easeDims, byName come from the shared helpers file (with unitScale,
    // checkExpressions, steps, uniqueName, newComp, tl, blur, importPsd, rectShape, ellipse, bez,
    // chainLinks, which this script does not call). The include line below sits inside this wrapper so they
    // keep using this script's own settings and functions. Keep it in column 1.
#include "../../Scripts/shared_helpers.jsxinc"

    function addFx(layer, matchName, displayName) {
        var fx = layer.property("ADBE Effect Parade").addProperty(matchName);
        if (displayName) fx.name = displayName;
        return fx;
    }

    function setP(fx, key, val) {
        var p = P(fx, key);
        if (p) {
            try { p.setValue(val); } catch (e) { warn("set '" + key + "' on '" + fx.name + "': " + e.message); }
        }
        return p;
    }

    // keys: [[time, value, mode], ...]
    // mode: "ease" (default) | "slam" (leave fast, land soft) | "soft" | "linear" | "hold"
    var INFL = { ease: [60, 60], slam: [88, 12], soft: [33, 33] };
    function K(prop, keys, defMode) {
        if (!prop) return;
        var i, k;
        // PSD footage layers import with separated X/Y position; key the combined property instead
        try { if (prop.dimensionsSeparated) prop.dimensionsSeparated = false; } catch (ed) {}
        try {
            for (i = 0; i < keys.length; i++) prop.setValueAtTime(keys[i][0], keys[i][1]);
        } catch (e) {
            warn("keyframes on '" + propPath(prop) + "': " + e.message);
            return;
        }
        var d = easeDims(prop);
        for (i = 0; i < keys.length; i++) {
            k = prop.nearestKeyIndex(keys[i][0]);
            var mode = keys[i][2] || defMode || "ease";
            if (mode === "hold") {
                prop.setInterpolationTypeAtKey(k, KeyframeInterpolationType.HOLD, KeyframeInterpolationType.HOLD);
            } else if (mode === "linear") {
                prop.setInterpolationTypeAtKey(k, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
            } else {
                var inf = INFL[mode] || INFL.ease;
                var eIn = [], eOut = [];
                for (var n = 0; n < d; n++) {
                    eIn.push(new KeyframeEase(0, inf[0]));
                    eOut.push(new KeyframeEase(0, inf[1]));
                }
                prop.setInterpolationTypeAtKey(k, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
                prop.setTemporalEaseAtKey(k, eIn, eOut);
            }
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

    // zero -> spike -> decay envelopes for impacts: [[hitTime, peak, decaySeconds], ...]
    function hitKeys(list) {
        var ks = [];
        for (var n = 0; n < list.length; n++) {
            ks.push([list[n][0] - 0.04, 0, "linear"]);
            ks.push([list[n][0], list[n][1], "slam"]);
            ks.push([list[n][0] + list[n][2], 0, "slam"]);
        }
        return ks;
    }

    // stepped glitch bursts: [[startTime, [v1, v2, ...]], ...] with values every 0.04-0.08 s
    function burstKeys(list) {
        var ks = [];
        for (var n = 0; n < list.length; n++) {
            var t = list[n][0], vals = list[n][1];
            ks.push([t - 0.02, 0, "hold"]);
            for (var v = 0; v < vals.length; v++) ks.push([t + v * 0.06, vals[v], "hold"]);
            ks.push([t + vals.length * 0.06, 0, "hold"]);
        }
        return ks;
    }

    function ellipseShape(cx, cy, rx, ry) {
        var c = 0.5523;
        var s = new Shape();
        s.vertices = [[cx, cy - ry], [cx + rx, cy], [cx, cy + ry], [cx - rx, cy]];
        s.inTangents = [[-c * rx, 0], [0, -c * ry], [c * rx, 0], [0, c * ry]];
        s.outTangents = [[c * rx, 0], [0, c * ry], [-c * rx, 0], [0, -c * ry]];
        s.closed = true;
        return s;
    }

    function solid(comp, color, name) {
        return comp.layers.addSolid(color, name, CFG.w, CFG.h, 1, CFG.dur);
    }

    // Shared expression snippets ------------------------------------------
    var CTRL = "comp('" + CFG.mainName + "').layer('CONTROLS')";
    var PULSE = [
        "var C = " + CTRL + ";",
        "var bpm = Math.max(1, C.effect('Beat BPM')('Slider'));",
        "var beat = 60 / bpm;",
        "var tt = Math.max(0, time - C.effect('Beat Offset (s)')('Slider'));",
        "var pulse = Math.exp(-((tt % beat) / beat) * 5) * C.effect('Beat Pulse %')('Slider') / 100;"
    ].join("\n") + "\n";

    // ------------------------------------------------------------------ build
    function build(proj) {
        var i;
        proj.bitsPerChannel = 16;

        // 1. Import the PSD with layers ----------------------------------
        var psdFile = new File(CFG.psdPath);
        if (!psdFile.exists) {
            if (HEADLESS) throw new Error("PSD not found: " + CFG.psdPath);
            psdFile = File.openDialog("Locate 1.psd (Concert KV)", "Photoshop:*.psd");
            if (!psdFile) throw new Error("No PSD selected");
        }
        var io = new ImportOptions(psdFile);
        io.importAs = ImportAsType.COMP_CROPPED_LAYERS;
        var psdComp = proj.importFile(io);
        log("imported " + psdFile.fsName);

        var psdFolder = null;
        for (i = 1; i <= proj.numItems; i++) {
            if (proj.item(i) instanceof FolderItem && proj.item(i).name === psdComp.name + " Layers") psdFolder = proj.item(i);
        }

        // The lockup lives in the PSD group "Group 5 copy" (red logo + "Group 4" text group)
        var C_lockup = byName(psdComp, "Group 5 copy").source;
        var L_redlogo = byName(C_lockup, "Red Concert No Limits Logo (1)");
        var C_text = byName(C_lockup, "Group 4").source;
        var L_taaga = byName(C_text, "taaga man");
        var L_presents = byName(C_text, "presents");
        var L_podcast = byName(C_text, "PODCAST");

        // 2. Conform imported comps to 25 fps / 10 s ----------------------
        for (i = 1; i <= proj.numItems; i++) {
            var c = proj.item(i);
            if (!(c instanceof CompItem)) continue;
            c.frameRate = CFG.fps;
            c.duration = CFG.dur;
            c.workAreaStart = 0;
            c.workAreaDuration = CFG.dur;
            c.motionBlur = true;
            for (var j = 1; j <= c.numLayers; j++) {
                try { if (c.layer(j).outPoint < CFG.dur) c.layer(j).outPoint = CFG.dur; } catch (eo) {}
            }
        }
        C_lockup.name = "Lockup (Group 5 copy)";
        C_text.name = "Lockup Text (Group 4)";

        // 3. Main comp + CONTROLS (created first so expressions resolve) ----
        var main = proj.items.addComp(CFG.mainName, CFG.w, CFG.h, 1, CFG.dur, CFG.fps);
        main.bgColor = [0, 0, 0];
        main.motionBlur = true;

        var ctrl = main.layers.addNull(CFG.dur);
        ctrl.name = "CONTROLS";
        ctrl.label = 9;
        function ctl(type, name, val) {
            var e = addFx(ctrl, type, name);
            if (val !== undefined) e.property(1).setValue(val);
        }
        ctl("ADBE Color Control", "Accent Color", CFG.accent);
        ctl("ADBE Color Control", "Ember Color", CFG.ember);
        ctl("ADBE Slider Control", "Beat BPM", 120);
        ctl("ADBE Slider Control", "Beat Offset (s)", 0);
        ctl("ADBE Slider Control", "Beat Pulse %", 100);
        ctl("ADBE Slider Control", "Shake", 0);
        ctl("ADBE Slider Control", "Shake Amount %", 100);
        ctl("ADBE Slider Control", "Glitch", 0);
        ctl("ADBE Slider Control", "Glitch Amount %", 100);
        ctl("ADBE Slider Control", "Grain %", 100);
        ctl("ADBE Slider Control", "Embers %", 100);
        ctl("ADBE Slider Control", "Sparks %", 100);

        K(ctrl.effect("Shake").property(1), hitKeys([[T.logoLand, 40, 0.45], [T.outHit, 24, 0.3]]));
        K(ctrl.effect("Glitch").property(1), burstKeys([
            [T.logoLand, [16, 4, 12]],
            [T.glitchA, [9, 2, 7]],
            [T.glitchB, [7, 12, 3]],
            [T.outHit, [22, 40, 18, 30]]
        ]));

        // 4. Lockup animation (inside the PSD comps) -----------------------
        // TAAGA MAN: left-to-right reveal + slide + focus
        L_taaga.motionBlur = true;
        var tw = addFx(L_taaga, "ADBE Linear Wipe", "Reveal");
        setP(tw, "Wipe Angle", 270);
        setP(tw, "Feather", 60);
        K(P(tw, "Transition Completion"), [[T.taaga, 100, "slam"], [T.taaga + 0.45, 0, "slam"]]);
        var tb = addFx(L_taaga, "ADBE Box Blur2", "Focus");
        setP(tb, "Blur Dimensions", 2);
        K(P(tb, "Blur Radius"), [[T.taaga, 14, "slam"], [T.taaga + 0.4, 0, "slam"]]);
        var tp = L_taaga.transform.position.value;
        K(L_taaga.transform.position, [[T.taaga, [tp[0] - 50, tp[1]], "slam"], [T.taaga + 0.5, [tp[0], tp[1]], "slam"]]);

        // PRESENTS: tracks in
        var pp = L_presents.transform.position.value;
        L_presents.motionBlur = true;
        K(L_presents.transform.opacity, [[T.presents, 0], [T.presents + 0.25, 100]]);
        K(L_presents.transform.scale, [[T.presents, [150, 100], "slam"], [T.presents + 0.35, [100, 100], "slam"]]);
        K(L_presents.transform.position, [[T.presents, [pp[0], pp[1] + 8], "slam"], [T.presents + 0.35, [pp[0], pp[1]], "slam"]]);

        // ROCK AND RHYTHM: the slam, light sweeps and a beat-driven glow
        L_redlogo.motionBlur = true;
        K(L_redlogo.transform.scale, [[T.logoIn, [230, 230], "slam"], [T.logoLand - 0.02, [94, 94], "slam"],
            [T.logoLand + 0.08, [102, 102]], [T.logoLand + 0.16, [100, 100]]]);
        K(L_redlogo.transform.opacity, [[T.logoIn, 0, "linear"], [T.logoIn + 0.06, 100, "linear"]]);
        var lb = addFx(L_redlogo, "ADBE Gaussian Blur 2", "Slam Blur");
        K(P(lb, "Blurriness"), [[T.logoIn, 25, "slam"], [T.logoLand - 0.04, 0, "slam"]]);
        var sw = addFx(L_redlogo, "CC Light Sweep", "Light Sweep");
        setP(sw, "Direction", 25);
        setP(sw, "Width", 70);
        setP(sw, "Sweep Intensity", 70);
        setP(sw, "Edge Intensity", 0);
        setP(sw, "Light Color", [1, 0.92, 0.85]);
        K(P(sw, "Center"), [[0, [-300, 176], "hold"], [T.sweep1, [-300, 176], "linear"], [T.sweep1 + 0.6, [1150, 176], "hold"],
            [T.sweep2, [-300, 176], "linear"], [T.sweep2 + 0.6, [1150, 176], "hold"]]);
        var gl = addFx(L_redlogo, "ADBE Glo2", "Beat Glow");
        setP(gl, "Glow Threshold", 45);
        setP(gl, "Glow Radius", 38);
        expr(P(gl, "Glow Intensity"), PULSE +
            "var hit = (time >= " + T.logoLand + ") ? linear(time, " + T.logoLand + ", " + (T.logoLand + 0.6) + ", 2.2, 0) : 0;\n" +
            "0.45 + 0.9 * pulse + hit;");

        // PODCAST: neon flicker-on (+ a buzz mid-hold), slight stretch and focus
        L_podcast.motionBlur = true;
        var pt = T.podcast;
        K(L_podcast.transform.opacity, [[0, 0], [pt + 0.04, 70], [pt + 0.08, 0], [pt + 0.14, 90], [pt + 0.18, 20], [pt + 0.24, 100],
            [T.neon, 25], [T.neon + 0.04, 100], [T.neon + 0.12, 45], [T.neon + 0.16, 100]], "hold");
        K(L_podcast.transform.scale, [[pt, [118, 100], "slam"], [pt + 0.45, [100, 100], "slam"]]);
        var pb = addFx(L_podcast, "ADBE Gaussian Blur 2", "Focus");
        K(P(pb, "Blurriness"), [[pt, 12, "slam"], [pt + 0.3, 0, "slam"]]);

        // 5. LOGO comp: the lockup centred in frame ---------------------------
        var logo = proj.items.addComp("LOGO (centered)", CFG.w, CFG.h, 1, CFG.dur, CFG.fps);
        logo.motionBlur = true;
        var LL = logo.layers.add(C_lockup);
        LL.name = "Lockup";
        LL.collapseTransformation = true;      // lets the slam overshoot past the PSD comp edges
        LL.motionBlur = true;
        LL.transform.anchorPoint.setValue(CFG.lockupCenter);
        LL.transform.position.setValue([CFG.w / 2, CFG.h / 2]);
        LL.transform.scale.setValue([CFG.logoScale, CFG.logoScale]);
        expr(LL.transform.scale, PULSE + "mul(value, 1 + 0.008 * pulse);");
        var nz = addFx(LL, "ADBE Noise2", "Grain");
        setP(nz, "ADBE Noise2-0002", 0);   // "Use Color Noise" off = mono grain
        expr(P(nz, "Amount of Noise"), "3.5 * " + CTRL + ".effect('Grain %')('Slider') / 100;");

        // Where the red logo sits in the final frame (sparks + shockwave origin)
        var hitY = CFG.h / 2 + (CFG.redLogoCenterY - CFG.lockupCenter[1]) * CFG.logoScale / 100;
        var halfW = 425 * CFG.logoScale / 100;

        // 6. EMBERS precomp ------------------------------------------------------
        var seed = 7;
        function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
        function shapeLayer(comp, name, kind, size, round) {
            var L = comp.layers.addShape();
            L.name = name;
            var root = L.property("ADBE Root Vectors Group");
            root.addProperty("ADBE Vector Group");
            var contents = root.property(1).property("ADBE Vectors Group");
            if (kind === "ellipse") {
                contents.addProperty("ADBE Vector Shape - Ellipse");
                contents.property(1).property("ADBE Vector Ellipse Size").setValue(size);
            } else {
                contents.addProperty("ADBE Vector Shape - Rect");
                contents.property(1).property("ADBE Vector Rect Size").setValue(size);
                contents.property(1).property("ADBE Vector Rect Roundness").setValue(round || 0);
            }
            contents.addProperty("ADBE Vector Graphic - Fill");
            return { layer: L, fill: contents.property(2).property("ADBE Vector Fill Color") };
        }

        var emb = proj.items.addComp("Embers (40 shape layers)", CFG.w, CFG.h, 1, CFG.dur, CFG.fps);
        var EMBER_POS = [
            "seedRandom(index, true);",
            "var x0 = random(-50, thisComp.width + 50);",
            "var spd = random(45, 150);",
            "var span = thisComp.height + 240;",
            "var y = thisComp.height + 120 - ((time * spd + random(0, span)) % span);",
            "var sway = Math.sin(time * random(0.4, 1.3) + random(0, 6.28)) * random(12, 55);",
            "[x0 + sway + time * random(-12, 12), y];"
        ].join("\n");
        var EMBER_OP = [
            "seedRandom(index, true);",
            "var base = random(30, 90);",
            "var f = 0.55 + 0.45 * Math.sin(time * random(5, 13) + random(0, 6.28));",
            "var edge = linear(transform.position[1], 60, 380, 0, 1);",
            "base * f * edge;"
        ].join("\n");
        for (i = 1; i <= 40; i++) {
            var sz = 3 + Math.round(rnd() * 6);
            var em = shapeLayer(emb, "Ember " + (i < 10 ? "0" : "") + i, "ellipse", [sz, sz]);
            expr(em.fill, CTRL + ".effect('Ember Color')('Color')");
            expr(em.layer.transform.position, EMBER_POS);
            expr(em.layer.transform.opacity, EMBER_OP);
        }

        // 7. IMPACT SPARKS precomp (time 0 = moment of impact) --------------------
        var spk = proj.items.addComp("Impact Sparks (36 shape layers)", CFG.w, CFG.h, 1, 3, CFG.fps);
        spk.motionBlur = true;
        var SPARK_HEAD = [
            "seedRandom(index, true);",
            "var t = Math.max(0, time);",
            "var cx = " + (CFG.w / 2) + " + random(-" + halfW + ", " + halfW + ");",
            "var cy = " + hitY + " + random(-55, 55);",
            "var ang = random(0, Math.PI * 2);",
            "var spd = random(500, 1500);",
            "var life = random(0.45, 1.1);",
            "var k = 3.2, g = 420;",
            "var vx = spd * Math.exp(-k * t) * Math.cos(ang);",
            "var vy = spd * Math.exp(-k * t) * Math.sin(ang) + 2 * g * t;"
        ].join("\n") + "\n";
        for (i = 1; i <= 36; i++) {
            var s = shapeLayer(spk, "Spark " + (i < 10 ? "0" : "") + i, "rect", [20, 3], 1.5);
            s.layer.motionBlur = true;
            expr(s.fill, "var e = " + CTRL + ".effect('Ember Color')('Color');\n[Math.min(1, e[0] + 0.3), Math.min(1, e[1] + 0.4), Math.min(1, e[2] + 0.3), 1];");
            expr(s.layer.transform.position, SPARK_HEAD +
                "var d = spd / k * (1 - Math.exp(-k * t));\n[cx + Math.cos(ang) * d, cy + Math.sin(ang) * d + g * t * t];");
            expr(s.layer.transform.rotation, SPARK_HEAD + "radiansToDegrees(Math.atan2(vy, vx));");
            expr(s.layer.transform.scale, SPARK_HEAD +
                "var len = Math.sqrt(vx * vx + vy * vy);\nvar a = Math.max(0, 1 - t / life);\n[(100 + len / 6) * a, 100 * a];");
            expr(s.layer.transform.opacity, SPARK_HEAD + "linear(t, 0, life, 100, 0);");
        }

        // 8. MAIN comp stack -------------------------------------------------------
        var bgM = solid(main, [0, 0, 0], "BG Black");

        var rig = main.layers.addNull(CFG.dur);
        rig.name = "CAMERA RIG (shake + push)";
        rig.transform.position.setValue([CFG.w / 2, CFG.h / 2]);

        // RGB split: the logo is stacked three times, one colour channel each.
        // Added together they give the original image whenever Glitch is 0.
        var chans = [["R", [2, 10, 10], -1], ["G", [10, 3, 10], 0], ["B", [10, 10, 4], 1]];   // 10 = Full Off
        for (i = 0; i < chans.length; i++) {
            var kl = main.layers.add(logo);
            kl.name = "LOGO [" + chans[i][0] + "]";
            kl.motionBlur = true;
            var sc = addFx(kl, "ADBE Shift Channels", "Channel " + chans[i][0]);
            setP(sc, "Take Red From", chans[i][1][0]);
            setP(sc, "Take Green From", chans[i][1][1]);
            setP(sc, "Take Blue From", chans[i][1][2]);
            if (i > 0) kl.blendingMode = BlendingMode.ADD;
            kl.parent = rig;
            expr(kl.transform.position, [
                "var C = thisComp.layer('CONTROLS');",
                "var g = C.effect('Glitch')('Slider') * C.effect('Glitch Amount %')('Slider') / 100;",
                "seedRandom(Math.floor(time * 12.5) + " + (i * 31) + ", true);",
                "add(value, [" + chans[i][2] + " * g * random(0.6, 1.4), random(-0.25, 0.25) * g]);"
            ].join("\n"));
        }

        var tear = solid(main, [0, 0, 0], "Glitch Tear (adjustment)");
        tear.adjustmentLayer = true;
        var ww = addFx(tear, "ADBE Wave Warp", "Tear");
        setP(ww, "Wave Type", 2);
        setP(ww, "Direction", 0);
        setP(ww, "Wave Speed", 0);
        setP(ww, "Pinning", 1);
        expr(P(ww, "Wave Height"), "var C = thisComp.layer('CONTROLS');\nC.effect('Glitch')('Slider') * C.effect('Glitch Amount %')('Slider') / 100 * 1.6;");
        expr(P(ww, "Wave Width"), "seedRandom(Math.floor(time * 12.5), true);\nrandom(30, 260);");
        expr(P(ww, "Phase"), "seedRandom(Math.floor(time * 25), true);\nrandom(0, 360);");

        // Shockwave ring from the logo on impact
        var ring = main.layers.addShape();
        ring.name = "Shockwave";
        var rroot = ring.property("ADBE Root Vectors Group");
        rroot.addProperty("ADBE Vector Group");
        var rc = rroot.property(1).property("ADBE Vectors Group");
        rc.addProperty("ADBE Vector Shape - Ellipse");
        rc.property(1).property("ADBE Vector Ellipse Size").setValue([2 * halfW, 170]);
        rc.addProperty("ADBE Vector Graphic - Stroke");
        var rstroke = rc.property(2);
        expr(rstroke.property("ADBE Vector Stroke Color"), "thisComp.layer('CONTROLS').effect('Accent Color')('Color')");
        K(rstroke.property("ADBE Vector Stroke Width"), [[T.logoLand, 10, "slam"], [T.logoLand + 0.6, 1, "slam"]]);
        ring.transform.position.setValue([CFG.w / 2, hitY]);
        ring.blendingMode = BlendingMode.ADD;
        K(ring.transform.scale, [[T.logoLand, [60, 60], "slam"], [T.logoLand + 0.6, [190, 260], "slam"]]);
        K(ring.transform.opacity, [[T.logoLand - 0.04, 0, "hold"], [T.logoLand, 90, "slam"], [T.logoLand + 0.6, 0, "slam"]]);
        var rg = addFx(ring, "ADBE Glo2", "Ring Glow");
        setP(rg, "Glow Radius", 25);
        ring.parent = rig;

        function sparkLayer(t0, op, name) {
            var L = main.layers.add(spk);
            L.name = name;
            L.startTime = t0;
            L.blendingMode = BlendingMode.ADD;
            L.motionBlur = true;
            var g2 = addFx(L, "ADBE Glo2", "Spark Glow");
            setP(g2, "Glow Threshold", 25);
            setP(g2, "Glow Radius", 16);
            setP(g2, "Glow Intensity", 1.8);
            L.transform.opacity.setValue(op);
            expr(L.transform.opacity, "value * thisComp.layer('CONTROLS').effect('Sparks %')('Slider') / 100;");
            L.parent = rig;
            return L;
        }
        sparkLayer(T.logoLand, 100, "Impact Sparks (logo slam)");
        sparkLayer(T.outHit, 65, "Impact Sparks (power off)");

        var emL = main.layers.add(emb);
        emL.name = "Embers";
        emL.blendingMode = BlendingMode.ADD;
        var eg = addFx(emL, "ADBE Glo2", "Ember Glow");
        setP(eg, "Glow Threshold", 20);
        setP(eg, "Glow Radius", 18);
        setP(eg, "Glow Intensity", 1.6);
        K(emL.transform.opacity, [[0.2, 0], [1.0, 100], [T.outHit, 100], [T.crt + 0.1, 0]]);
        expr(emL.transform.opacity, "value * thisComp.layer('CONTROLS').effect('Embers %')('Slider') / 100;");

        var flashA = solid(main, [1, 1, 1], "Flash (accent)");
        var ff = addFx(flashA, "ADBE Fill", "Accent");
        expr(P(ff, "Color"), "thisComp.layer('CONTROLS').effect('Accent Color')('Color')");
        flashA.blendingMode = BlendingMode.ADD;
        K(flashA.transform.opacity, hitKeys([[T.logoLand, 30, 0.45]]));
        var flashW = solid(main, [1, 1, 1], "Flash (white)");
        flashW.blendingMode = BlendingMode.ADD;
        K(flashW.transform.opacity, hitKeys([[T.logoLand, 35, 0.22], [T.outHit, 30, 0.15]]));

        var crt = solid(main, [0, 0, 0], "Power Off - CRT (adjustment)");
        crt.adjustmentLayer = true;
        var tf = addFx(crt, "ADBE Geometry2", "CRT Squash");
        setP(tf, "ADBE Geometry2-0011", 0);    // Uniform Scale off
        setP(tf, "ADBE Geometry2-0009", 0);    // own shutter angle
        K(P(tf, "ADBE Geometry2-0003"), [[T.crt, 100, "slam"], [T.crt + 0.13, 0.6, "slam"]]);
        K(P(tf, "ADBE Geometry2-0004"), [[T.crt + 0.13, 100, "slam"], [T.crt + 0.26, 0, "slam"]]);
        var ex = addFx(crt, "ADBE Exposure2", "CRT Glow");
        K(P(ex, "Exposure"), [[T.crt, 0], [T.crt + 0.13, 2.5], [T.crt + 0.26, 4]]);

        var blk = solid(main, [0, 0, 0], "Power Off - Black");
        K(blk.transform.opacity, [[0, 0], [T.black, 100]], "hold");

        // Rig: impact shake, slow push-in after the slam
        expr(rig.transform.position, [
            "var C = thisComp.layer('CONTROLS');",
            "var amp = C.effect('Shake')('Slider') * C.effect('Shake Amount %')('Slider') / 100;",
            "add(wiggle(22, amp), sub(wiggle(0.7, 2), value));"
        ].join("\n"));
        expr(rig.transform.rotation, [
            "var C = thisComp.layer('CONTROLS');",
            "var amp = C.effect('Shake')('Slider') * C.effect('Shake Amount %')('Slider') / 100;",
            "wiggle(12, amp * 0.05);"
        ].join("\n"));
        expr(rig.transform.scale, [
            "var C = thisComp.layer('CONTROLS');",
            "var amp = C.effect('Shake')('Slider') * C.effect('Shake Amount %')('Slider') / 100;",
            "var push = linear(time, " + T.logoLand + ", " + T.outHit + ", 100, 104);",
            "mul(value, (push + amp * 0.12) / 100);"
        ].join("\n"));

        ctrl.moveToBeginning();
        bgM.moveToEnd();

        var marks = [[T.taaga, "TAAGA MAN"], [T.logoLand, "HIT - logo slam"], [T.podcast, "PODCAST neon"],
            [T.sweep1, "light sweep"], [T.outHit, "HIT - power off"]];
        for (i = 0; i < marks.length; i++) main.markerProperty.setValueAtTime(marks[i][0], new MarkerValue(marks[i][1]));

        // 9. Keep only what the outro uses, then tidy into folders --------------
        try { proj.reduceProject([main]); } catch (er) { warn("reduceProject: " + er.message); }
        var fRender = proj.items.addFolder("01 RENDER");
        var fPre = proj.items.addFolder("02 PRECOMPS");
        var fPsd = proj.items.addFolder("03 PSD (1.psd - lockup layers)");
        main.parentFolder = fRender;
        logo.parentFolder = fPre;
        emb.parentFolder = fPre;
        spk.parentFolder = fPre;
        var keep = {};
        keep[fRender.id] = keep[fPre.id] = keep[fPsd.id] = true;
        for (i = proj.numItems; i >= 1; i--) {
            var it = proj.item(i);
            if (keep[it.id]) continue;
            if (it instanceof FolderItem && it.name === "Solids") it.parentFolder = fPre;
            else if (it instanceof FolderItem && it.numItems === 0) it.remove();
            else if (it.parentFolder.id === proj.rootFolder.id && !(it instanceof FolderItem) &&
                (it.id === C_lockup.id || it.id === C_text.id || it instanceof FootageItem)) it.parentFolder = fPsd;
        }
        if (psdFolder) { try { psdFolder.parentFolder = fPsd; psdFolder.name = "1.psd layers"; } catch (ef) {} }

        return { main: main };
    }

    // --------------------------------------------------------------- review
    function review(proj, main, dir) {
        var rq = proj.renderQueue;
        var times = ($.getenv("RNR_SHEET") || "0.2,0.45,0.6,0.9,1.1,1.3,1.42,1.47,1.55,1.75,1.85,2.0,2.3,2.85,4.42,5.22,6.6,9.05,9.3,9.42").split(",");
        var cols = 4, cw = 480, chh = 270;
        var sheet = proj.items.addComp("REVIEW_SHEET", cols * cw, Math.ceil(times.length / cols) * chh, 1, 1, CFG.fps);
        for (var i = 0; i < times.length; i++) {
            var L = sheet.layers.add(main);
            L.startTime = -parseFloat(times[i]);
            L.transform.scale.setValue([25, 25]);
            L.transform.position.setValue([cw / 2 + (i % cols) * cw, chh / 2 + Math.floor(i / cols) * chh]);
        }
        function q(comp, t, file) {
            var it = rq.items.add(comp);
            it.timeSpanStart = t;
            it.timeSpanDuration = comp.frameDuration;
            it.outputModule(1).applyTemplate("Lossless");
            it.outputModule(1).file = new File(dir + "/" + file);
        }
        q(sheet, 0, "review_sheet.avi");
        var frames = ($.getenv("RNR_FRAMES") || "1.5,3.2,6.6").split(",");
        for (var f = 0; f < frames.length; f++) q(main, parseFloat(frames[f]), "review_f" + frames[f] + ".avi");
    }

    // ----------------------------------------------------------------- run
    var t0 = new Date().getTime();
    var built = false;
    var proj = app.project;
    if (!HEADLESS) {
        if (!confirm("Build the Concert podcast outro?\n\nThis opens a NEW project (After Effects will ask to save the current one first).")) return;
        proj = app.newProject();
        if (!proj) return;
    }
    try {
        app.beginSuppressDialogs();
        log("---- build start (AE " + app.version + ", headless=" + HEADLESS + ")");
        var res = build(proj);

        var outFolder = new Folder(CFG.outDir);
        if (!outFolder.exists) outFolder.create();
        var rqi = proj.renderQueue.items.add(res.main);
        try { rqi.outputModule(1).applyTemplate("H.264 - Match Render Settings - 15 Mbps"); } catch (et) { warn("H.264 template: " + et.message); }
        rqi.outputModule(1).file = new File(CFG.outDir + "/" + CFG.previewFile);

        var aep = new File(CFG.outDir + "/" + CFG.projectFile);
        proj.save(aep);
        log("saved " + aep.fsName + " (" + proj.numItems + " items)");

        if (HEADLESS) {
            var rdir = $.getenv("RNR_REVIEW_DIR");
            if (rdir) review(proj, res.main, rdir);
            rqi.render = ($.getenv("RNR_MP4") === "1");
            if (rdir || rqi.render) {
                proj.renderQueue.render();
                for (var r = 1; r <= proj.renderQueue.numItems; r++) {
                    log("render item " + r + " status " + proj.renderQueue.item(r).status);
                }
            }
        } else {
            res.main.openInViewer();
        }
        built = true;
        log("---- done in " + ((new Date().getTime() - t0) / 1000) + " s");
    } catch (err) {
        log("ERROR " + err.toString() + " (line " + err.line + ")");
        if (!HEADLESS) alert("POD outro build failed:\n" + err.toString() + "\nline " + err.line);
    } finally {
        app.endSuppressDialogs(false);
    }
    if (built && !HEADLESS) alert("Concert outro built.\n\nSaved: " + CFG.outDir + "/" + CFG.projectFile + "\nRender comp: " + CFG.mainName + " (folder 01 RENDER)");
})();
