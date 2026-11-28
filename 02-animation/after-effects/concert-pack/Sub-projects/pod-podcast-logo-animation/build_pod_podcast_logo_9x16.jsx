/*
  ROCK AND RHYTHM PODCAST - 9:16 VERTICAL of the approved v1 animation  (After Effects 2024+)
  -------------------------------------------------------------------------------------------
  Adds "POD Podcast Logo 9x16 (vertical)" (1080x1920, 25 fps, 8 s) to a project that already holds
  the v1 animation ("POD Podcast Logo 16x9", built by build_pod_podcast_logo.jsx).

  * Same animation, same timing: the v1 comp is reused as a "core" (a duplicate without its black
    background, embers and stage fountains), scaled so the lockup fills ~85% of the phone width and
    centred in the tall frame. Its top/bottom edges are feathered so nothing gets cut on a hard line.
  * The frame-filling elements are rebuilt for the tall frame: embers rise through the full
    1080x1920, and the sparkler fountains fire from the bottom corners of the vertical frame.
  * The core's CONTROLS are linked to the v1 comp's CONTROLS, so one set of controls drives 16:9 and 9:16.

  Run inside After Effects with the v1 project open: File > Scripts > Run Script File...
  Needs Scripts/shared_helpers.jsxinc (two folders up), pulled in by the include line inside the wrapper.
*/
(function buildRnrPodcastLogo9x16() {

    var MAIN = "POD Podcast Logo 16x9";
    var OUT = "POD Podcast Logo 9x16 (vertical)";
    var W = 1080, H = 1920;
    var S = 108;                                     // lockup 840 px -> ~907 px wide (84% of the frame)
    var T = { hit: 1.92, outHit: 7.2, black: 7.92 };  // v1 timing
    var ACCENT = [0.957, 0.004, 0.016], EMBER = [1.0, 0.4, 0.08], SPARK = [1.0, 0.66, 0.3];

    var AUTORUN = $.global.RNR_9X16_AUTORUN === true;
    var HEADLESS = $.getenv("RNRLOGO_HEADLESS") === "1";
    var LOG_PATH = $.global.RNR_9X16_LOG || $.getenv("RNRLOGO_LOG") || (Folder.temp.fsName + "/pod_podcast_logo_9x16_log.txt");
    function log(s) {
        try { var f = new File(LOG_PATH); f.encoding = "UTF-8"; f.open("a"); f.writeln(String(s)); f.close(); } catch (e) {}
    }

    // ---------------------------------------------------------------- helpers
    // findProp, uniqueName, rectShape come from the shared helpers file (with P, unitScale, propPath, expr,
    // checkExpressions, easeDims, steps, byName, newComp, tl, blur, importPsd, ellipse, bez, chainLinks,
    // which this script does not call). The include line below sits inside this wrapper so they keep using
    // this script's own settings and functions. Keep it in column 1.
#include "../../Scripts/shared_helpers.jsxinc"
    function setP(fx, key, val) { var p = findProp(fx, key); if (p) p.setValue(val); else log("WARN no '" + key + "' on " + fx.name); return p; }
    function addFx(layer, mn, name) { var fx = layer.property("ADBE Effect Parade").addProperty(mn); if (name) fx.name = name; return fx; }
    function glow(layer, name, thr, radius, intensity, colA, colB) {
        var g = addFx(layer, "ADBE Glo2", name);
        setP(g, "Glow Threshold", thr);
        setP(g, "Glow Radius", radius);
        setP(g, "Glow Intensity", intensity);
        setP(g, "Glow Colors", 2);
        setP(g, "Color A", colA);
        setP(g, "Color B", colB);
        return g;
    }
    function keys(prop, list) {                     // [[t, v], ...] with gentle eases
        for (var i = 0; i < list.length; i++) prop.setValueAtTime(list[i][0], list[i][1]);
        for (i = 1; i <= prop.numKeys; i++) {
            prop.setTemporalEaseAtKey(i, [new KeyframeEase(0, 60)], [new KeyframeEase(0, 60)]);
        }
    }
    function compByName(proj, name) {
        for (var i = 1; i <= proj.numItems; i++) if (proj.item(i) instanceof CompItem && proj.item(i).name === name) return proj.item(i);
        return null;
    }
    function layerByName(comp, name) {
        for (var i = 1; i <= comp.numLayers; i++) if (comp.layer(i).name === name) return comp.layer(i);
        return null;
    }

    // ---------------------------------------------------------------- build
    function build(proj) {
        var main = compByName(proj, MAIN);
        if (!main) throw new Error("Comp '" + MAIN + "' not found - open the v1 project (RNR_Podcast_Logo_Animation.aep) first.");
        var embLayer = layerByName(main, "Embers"), gerbLayer = layerByName(main, "Stage Gerbs (slam)");
        if (!embLayer || !gerbLayer) throw new Error("v1 layers 'Embers' / 'Stage Gerbs (slam)' not found in '" + MAIN + "'.");
        var embersSrc = embLayer.source, gerbsSrc = gerbLayer.source;
        var preFolder = embersSrc.parentFolder, renderFolder = main.parentFolder;

        // 1. the core: v1 without its background, embers and fountains (the tall frame brings its own)
        var core = main.duplicate();
        core.name = uniqueName(proj, MAIN + " - core for 9x16");
        core.parentFolder = preFolder;
        var drop = { "BG - Black": 1, "Embers": 1, "Stage Gerbs (slam)": 1, "Stage Gerbs (last hit)": 1 };
        for (var i = core.numLayers; i >= 1; i--) if (drop[core.layer(i).name]) core.layer(i).remove();
        // one set of controls: the core's CONTROLS follow the v1 comp's
        var fxp = layerByName(core, "CONTROLS").property("ADBE Effect Parade");
        for (i = 1; i <= fxp.numProperties; i++) {
            var e = fxp.property(i);
            e.property(1).expression = "comp('" + MAIN + "').layer('CONTROLS').effect('" + e.name + "')(1)";
        }

        // 2. embers for the full tall frame (their expressions follow the comp size)
        var emb = embersSrc.duplicate();
        emb.name = uniqueName(proj, "EMBERS 9x16 (44 shape layers)");
        emb.width = W; emb.height = H;
        emb.parentFolder = preFolder;

        // 3. sparkler fountains from the bottom corners of the tall frame, a little taller
        var ger = gerbsSrc.duplicate();
        ger.name = uniqueName(proj, "STAGE GERBS 9x16");
        ger.width = W; ger.height = H;
        ger.parentFolder = preFolder;
        var rewritten = 0;
        for (i = 1; i <= ger.numLayers; i++) {
            var tr = ger.layer(i).transform;
            var props = [tr.position, tr.rotation, tr.scale, tr.opacity];
            for (var p = 0; p < props.length; p++) {
                var ex = props[p].expression;
                if (!ex) continue;
                var nx = ex.replace("var ex = left ? 300 : 1620, ey = 1100;", "var ex = left ? 70 : " + (W - 70) + ", ey = " + (H + 20) + ";")
                           .replace("random(1000, 1600)", "random(1350, 2050)");
                if (nx !== ex) { props[p].expression = nx; rewritten++; }
            }
        }
        log("fountain expressions re-targeted: " + rewritten);

        // 4. the vertical comp
        var v = proj.items.addComp(uniqueName(proj, OUT), W, H, 1, main.duration, main.frameRate);
        v.bgColor = [0, 0, 0];
        v.motionBlur = true;
        v.parentFolder = renderFolder;
        var BG = v.layers.addSolid([0, 0, 0], "BG - Black", W, H, 1, main.duration);

        var E = v.layers.add(emb);
        E.name = "Embers (9x16)";
        E.blendingMode = BlendingMode.ADD;
        glow(E, "Ember Glow", 20, 16, 1.5, EMBER, ACCENT);
        keys(E.transform.opacity, [[T.hit, 0], [T.hit + 0.8, 100], [T.outHit, 100], [T.black, 0]]);

        var G = [[T.hit, 100, "Stage Gerbs (slam)"], [T.outHit, 70, "Stage Gerbs (last hit)"]];
        for (i = 0; i < G.length; i++) {
            var L = v.layers.add(ger);
            L.name = G[i][2];
            L.startTime = G[i][0];
            L.blendingMode = BlendingMode.ADD;
            glow(L, "Spark Glow", 20, 14, 1.8, SPARK, ACCENT);
            L.transform.opacity.setValue(G[i][1]);
        }

        var C = v.layers.add(core);
        C.name = "POD Podcast Logo (v1 animation)";
        C.transform.position.setValue([W / 2, H / 2]);
        C.transform.scale.setValue([S, S]);
        // soft top/bottom edges: sparks and rays fade out instead of stopping on a line
        var m = C.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
        m.name = "Soft top + bottom";
        m.property("ADBE Mask Shape").setValue(rectShape(-20, 130, 1940, 950));
        m.property("ADBE Mask Feather").setValue([0, 260]);

        var BK = v.layers.addSolid([0, 0, 0], "Fade to Black", W, H, 1, main.duration);
        keys(BK.transform.opacity, [[T.outHit + 0.3, 0], [T.black, 100]]);
        BG.moveToEnd();

        // same markers as the 16:9 comp
        var mk = main.markerProperty;
        for (i = 1; i <= mk.numKeys; i++) v.markerProperty.setValueAtTime(mk.keyTime(i), new MarkerValue(mk.keyValue(i).comment));

        // sanity: every expression in the new comps still evaluates
        var total = 0, bad = 0;
        function walk(g, where) {
            for (var k = 1; k <= g.numProperties; k++) {
                var q = g.property(k);
                if (!q) continue;
                if (q.propertyType === PropertyType.PROPERTY) {
                    var has = false;
                    try { has = q.canSetExpression && q.expression !== ""; } catch (e0) {}
                    if (!has) continue;
                    total++;
                    try { q.valueAtTime(2.2, false); } catch (e1) { bad++; }
                    try { if (q.expressionError) { bad++; if (bad < 6) log("EXPR-ERR " + where + " > " + q.name + ": " + q.expressionError); } } catch (e2) {}
                } else walk(q, where);
            }
        }
        var comps = [v, core, emb, ger];
        for (var c = 0; c < comps.length; c++) for (var l = 1; l <= comps[c].numLayers; l++) walk(comps[c].layer(l), comps[c].name);
        log("expressions checked: " + total + ", problems: " + bad);
        return v;
    }

    // ----------------------------------------------------------------- run
    var proj = app.project, res = null;
    if (!HEADLESS && !AUTORUN && !confirm("Add a 9:16 vertical version of '" + MAIN + "' to this project?")) return;
    if (!HEADLESS) app.beginUndoGroup("Build POD podcast logo 9x16 vertical");
    try {
        app.beginSuppressDialogs();
        if (HEADLESS) {
            proj = app.open(new File($.getenv("RNRLOGO_SRC_AEP")));
        }
        log("---- 9x16 build start (AE " + app.version + ")");
        res = build(proj);
        log("built '" + res.name + "'");
        if (HEADLESS) {
            var rq = proj.renderQueue;
            for (var r = 1; r <= rq.numItems; r++) { try { rq.item(r).render = false; } catch (er) {} }
            var mp4 = $.getenv("RNRLOGO_MP4");
            if (mp4) {
                var it = rq.items.add(res);
                it.outputModule(1).applyTemplate("H.264 - Match Render Settings - 15 Mbps");
                it.outputModule(1).file = new File(mp4);
            }
            var save = $.getenv("RNRLOGO_SAVE");
            if (save) { proj.save(new File(save)); log("saved " + save); }
            var dir = $.getenv("RNRLOGO_REVIEW_DIR"), frames = $.getenv("RNRLOGO_FRAMES");
            if (dir && frames) {
                var fl = frames.split(",");
                for (var f = 0; f < fl.length; f++) {
                    var q2 = rq.items.add(res);
                    q2.timeSpanStart = parseFloat(fl[f]);
                    q2.timeSpanDuration = res.frameDuration;
                    q2.outputModule(1).applyTemplate("Lossless");
                    q2.outputModule(1).file = new File(dir + "/v916_" + fl[f] + ".avi");
                }
            }
            var t0 = new Date().getTime();
            rq.render();
            for (r = 1; r <= rq.numItems; r++) if (rq.item(r).render) log("render item " + r + " status " + rq.item(r).status);
            log("rendered in " + ((new Date().getTime() - t0) / 1000) + " s");
        } else {
            res.openInViewer();
        }
    } catch (err) {
        log("ERROR " + err.toString() + " line " + err.line);
        if (!HEADLESS && !AUTORUN) alert("9:16 build failed:\n" + err.toString());
    } finally {
        app.endSuppressDialogs(false);
        if (!HEADLESS) app.endUndoGroup();
    }
    log("DONE");
})();
