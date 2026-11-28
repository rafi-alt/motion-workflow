/*
    CONCERT - ALL ARTISTS LINEUP 3D  (After Effects 2026, Classic 3D, 1920x1080, 24 fps)

    One camera flies forward through 11 depth "sets" (3000 px apart in Z):
        set 0-2   intro titles  AGENCY COMMUNICATIONS / BRINGS YOU,
                                BIGGEST OPEN AIR CONCERT / IN BANGLADESH,
                                WITNESS PERFORMANCE OF / 7 BANDS
        set 3-9   the 7 bands, each rebuilt from all artist.psd as layered planes
                  (ROCKNRHYTHM word far back, band photo, name title in front)
        set 10    CONCERT end card from Final Mnemonic.psd
    Every cut lands on the song's downbeats (beat map in concert_lineup_data.jsxinc).

    Keyframe technique (same as the CONCERT artist reveals)
      - Flow graph cubic-bezier(0.40, 0.00, 0.00, 1.00): out influence 40 %, in influence 100 %.
      - Extended move = three keys: start -> main key (93 % of the travel, still moving,
        continuous speed) -> tail key (remaining 7 %, long ease out). Moves overlap so the
        camera never stops dead.
      - Stacked nulls: every camera move is its own CAM null, chained; then CAM HANDHELD
        (wiggle), CAM ROLL, and the camera. Every element that travels rides a MOVE null.
    Titles are live text (Haettenschweiler, swap in NBA Lakers any time) with per-character
    animators driven by a range-selector offset on the Flow graph.

    Run: File > Scripts > Run Script File...  (builds into the open project, one undo step)
    Headless (used for the draft render): CONCERT_HEADLESS=1 AfterFX.com -m -noui -r build_concert_lineup_3d.jsx
*/
#include "concert_lineup_data.jsxinc"
(function () {
    var D = CONCERTDATA;
    var HEADLESS = $.getenv("CONCERT_HEADLESS") === "1";
    var HERE = new File($.fileName).parent.fsName;
    var FOOT = HERE + "/footage/";
    var LOG_PATH = $.getenv("CONCERT_LOG") || (HERE + "/concert_lineup_build_log.txt");

    // ------------------------------------------------------------------ config
    var FPS = 24, CW = 1920, CH = 1080, CX = 960, CY = 540, ZOOM = 1500;
    var FD = 1 / FPS;
    var GRID = 30, TAIL = 18;             // keys every 30 f; each move's ease runs 18 f past its key
    var OUTRO_FRAMES = 281;                 // venue reel post outro.mp4 (11.71 s)
    var DUR_F = 900 + OUTRO_FRAMES;        // bands end on frame 900, then the brand outro
    var SET_GAP = 3000;
    var COMP_NAME = "CONCERT - ALL ARTISTS LINEUP 3D";
    var FOLDER_NAME = "CONCERT All Artists Lineup 3D";
    var FLOW_OUT = 40, FLOW_IN = 100;      // Flow graph cubic-bezier(0.40, 0, 0, 1)
    var TAIL_SHARE = 0.93;                 // share of the travel done by the main stroke
    var TAIL_SPEED = 0.14;                 // speed carried through the main key (x average stroke speed)
    var RED = [0.855, 0.212, 0.2], DARK = [0.086, 0.086, 0.086], WHITE = [1, 1, 1];
    var NAME_FONT = "Haettenschweiler";    // closest installed match to NBA Lakers (the PSD font)
    var SMALL_FONT = "Montserrat-ExtraBold", FT_FONT = "AbrilFatface-Regular";
    var NAME_XSCALE = 83;                  // Haettenschweiler is ~20 % wider than NBA Lakers
    var BEAT_F = D.beat * FPS;

    function FR(b) { return Math.round(D.down[b] * FPS); }
    function T(f) { return f * FD; }

    // sets: world offset of each set's centre (the camera path weaves a little between them)
    var SET_XY = [[0, 0], [0, 0], [0, 0], [-330, -70], [330, 80], [-330, -60], [330, 70], [-330, -80], [330, 60], [-330, -70], [0, 0]];
    var ORDER = ["akrahul", "ark", "warfaze", "shunno", "onihasan", "aurthohin", "james"];
    var BAND_NAME = { akrahul: "A.K. RAHUL", ark: "ARK FT. HASAN", warfaze: "WARFAZE", shunno: "SHUNNO",
                      onihasan: "ONI HASAN", aurthohin: "AURTHOHIN", james: "JAMES" };
    // title lines: [text, align, anchor x, baseline y, cap height]  (canvas px of the PSD card)
    var TITLES = {
        akrahul:   [["A.K. RAHUL", "L", 70, 1010, 250]],
        warfaze:   [["WARFAZE", "C", 960, 1028, 228]],
        shunno:    [["SHUNNO", "R", 1860, 1012, 300]],
        onihasan:  [["ONI", "L", 234, 551, 413], ["HASAN", "L", 234, 995, 413]],
        aurthohin: [["AURTHOHIN", "C", 960, 1012, 270]],
        james:     [["JAMES", "R", 1850, 990, 430]]
    };
    var INTRO = [["AGENCY COMMUNICATIONS", "BRINGS YOU"], ["BIGGEST OPEN AIR CONCERT", "IN BANGLADESH"],
                 ["WITNESS PERFORMANCE OF", "7 BANDS"]];

    // musical hits (frames)
    // sections on the 30-frame grid: 3 title cards x 90 f, 7 bands x 90 f, end card 240 f.
    // The song is cut so the start of its heavy section lands on F_DROP (first band).
    var INTRO_F = [0, 90, 180];
    var F_DROP = 270;
    var BAND_F = []; for (var bi = 0; bi < 7; bi++) BAND_F.push(F_DROP + 90 * bi);
    var F_OUTRO = 900, F_FINAL = 960;
    var BUILD_END_CARD = false;           // the venue reel outro clip carries the CONCERT lockup now
    var TEXT_IN = [0, 60, 150];

    var log = [], comp, folder, rig = [], stage = "setup";
    function warn(m) { log.push("WARN [" + stage + "] " + m); }
    function note(m) { log.push(m); }

    // ------------------------------------------------------------------ helpers: lookups / import
    var importCache = {};
    function footage(name) {
        if (importCache[name]) return importCache[name];
        var f = new File(FOOT + name);
        if (!f.exists) throw new Error("missing footage " + f.fsName);
        var it = app.project.importFile(new ImportOptions(f));
        it.parentFolder = mediaFolder;
        importCache[name] = it;
        return it;
    }
    var mediaFolder;

    function tr(l, mn) {
        var p = l.property("ADBE Transform Group").property(mn);
        if (mn === "ADBE Position" && p.dimensionsSeparated) p.dimensionsSeparated = false;
        return p;
    }

    // ------------------------------------------------------------------ helpers: keyframes (Flow graph)
    function dims(prop) {
        var vt = prop.propertyValueType;
        if (vt === PropertyValueType.TwoD || vt === PropertyValueType.TwoD_SPATIAL) return 2;
        if (vt === PropertyValueType.ThreeD || vt === PropertyValueType.ThreeD_SPATIAL) return 3;
        if (vt === PropertyValueType.COLOR) return 4;
        return 1;
    }
    function isSpatial(prop) {
        var vt = prop.propertyValueType;
        return vt === PropertyValueType.TwoD_SPATIAL || vt === PropertyValueType.ThreeD_SPATIAL;
    }
    function setEase(prop, k, inSpd, inInf, outSpd, outInf) {
        var n = isSpatial(prop) ? 1 : dims(prop), ein = [], eout = [];
        if (prop.propertyValueType === PropertyValueType.COLOR) n = 1;
        function at(s, i) { return (s instanceof Array) ? (s[i] === undefined ? 0 : s[i]) : s; }
        for (var i = 0; i < n; i++) {
            ein.push(new KeyframeEase(at(inSpd, i), inInf));
            eout.push(new KeyframeEase(at(outSpd, i), outInf));
        }
        prop.setInterpolationTypeAtKey(k, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
        prop.setTemporalEaseAtKey(k, ein, eout);
    }
    function straightPath(prop) {
        if (!isSpatial(prop)) return;
        var z = prop.propertyValueType === PropertyValueType.ThreeD_SPATIAL ? [0, 0, 0] : [0, 0];
        for (var k = 1; k <= prop.numKeys; k++) prop.setSpatialTangentsAtKey(k, z, z);
    }
    function setKeys(prop, list) {
        for (var i = 0; i < list.length; i++) prop.setValueAtTime(T(list[i][0]), list[i][1]);
    }
    // plain Flow graph between every pair of keys
    function flowKeys(prop, list) {
        setKeys(prop, list);
        for (var k = 1; k <= prop.numKeys; k++) setEase(prop, k, 0, FLOW_IN, 0, FLOW_OUT);
        straightPath(prop);
    }
    function lerp(a, b, t) {
        if (typeof a === "number") return a + (b - a) * t;
        var r = []; for (var i = 0; i < a.length; i++) r.push(a[i] + (b[i] - a[i]) * t); return r;
    }
    function spanLen(a, b) {
        if (typeof a === "number") return b - a;
        var s = 0; for (var i = 0; i < a.length; i++) s += (b[i] - a[i]) * (b[i] - a[i]); return Math.sqrt(s);
    }
    // Extended Flow move: f0 -> f0+main (93 %, still moving) -> f0+main+tail (eases out)
    function flowMove(prop, f0, v0, v1, main, tail, share) {
        var f1 = f0 + main, f2 = f1 + tail;
        var vm = lerp(v0, v1, share || TAIL_SHARE);
        setKeys(prop, [[f0, v0], [f1, vm], [f2, v1]]);
        var spd;
        if (typeof v0 !== "number" && !isSpatial(prop)) {
            spd = []; for (var d = 0; d < v0.length; d++) spd.push(TAIL_SPEED * (vm[d] - v0[d]) / T(main));
        } else {
            spd = TAIL_SPEED * Math.abs(spanLen(v0, vm)) / T(main);
        }
        var k0 = prop.nearestKeyIndex(T(f0)), k1 = prop.nearestKeyIndex(T(f1)), k2 = prop.nearestKeyIndex(T(f2));
        setEase(prop, k0, 0, 33, 0, FLOW_OUT);
        try { prop.setTemporalContinuousAtKey(k1, true); } catch (e) {}
        setEase(prop, k1, spd, 95, spd, 33);
        setEase(prop, k2, 0, FLOW_IN, 0, 33);
        straightPath(prop);
    }
    function trimTo(l, f0, f1) { l.inPoint = T(Math.max(0, f0)); l.outPoint = T(Math.min(DUR_F, f1)); }

    function addNull(name, label) {
        var n = comp.layers.addNull();
        n.name = name; n.threeDLayer = true; n.label = label || 2;
        try { n.source.parentFolder = folder; } catch (e) {}
        tr(n, "ADBE Anchor Point").setValue([0, 0, 0]);
        tr(n, "ADBE Position").setValue([0, 0, 0]);
        rig.push(n);
        return n;
    }
    // a MOVE null that carries one extended move as a position offset
    function moveNull(name, f0, from, to, main, tail, share) {
        var n = addNull(name, 2);
        flowMove(tr(n, "ADBE Position"), f0, from, to, main, tail, share);
        return n;
    }

    // ------------------------------------------------------------------ helpers: effects / shapes
    function addFx(l, mn, name) { var fx = l.property("ADBE Effect Parade").addProperty(mn); if (name) fx.name = name; return fx; }
    function setP(fx, p, v) { try { fx.property(p).setValue(v); } catch (e) { warn("set " + p + ": " + e); } }
    function exprP(fx, p, x) { try { fx.property(p).expression = x; } catch (e) { warn("expr " + p + ": " + e); } }
    function addMask(l, shape, feather, inverted) {
        var m = l.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
        m.property("ADBE Mask Shape").setValue(shape);
        m.property("ADBE Mask Feather").setValue([feather, feather]);
        m.inverted = !!inverted;
        return m;
    }
    function poly(pts) { var s = new Shape(); s.vertices = pts; s.closed = true; return s; }
    function ellipse(cx, cy, rx, ry) {
        var k = 0.5523, s = new Shape();
        s.vertices = [[cx, cy - ry], [cx + rx, cy], [cx, cy + ry], [cx - rx, cy]];
        s.inTangents = [[-rx * k, 0], [0, -ry * k], [rx * k, 0], [0, ry * k]];
        s.outTangents = [[rx * k, 0], [0, ry * k], [-rx * k, 0], [0, -ry * k]];
        s.closed = true; return s;
    }
    function solid(name, color, w, h) {
        var l = comp.layers.addSolid(color, name, Math.round(w || CW), Math.round(h || CH), 1, comp.duration);
        try { l.source.parentFolder = folder; } catch (e) {}
        return l;
    }
    var seed = 20261020;
    function rnd(a, b) { seed = (seed * 1103515245 + 12345) % 2147483648; return a + (seed / 2147483648) * (b - a); }
    function lines() { return Array.prototype.join.call(arguments, "\n"); }

    // ------------------------------------------------------------------ helpers: 3D sets
    function setZ(s) { return s * SET_GAP; }
    function kAt(z) { return (ZOOM + z) / ZOOM; }
    // world point of canvas point (ax, ay) on a plane zr in front/behind set s (scale-compensated)
    function wpos(s, ax, ay, zr) {
        var k = kAt(zr);
        return [CX + SET_XY[s][0] + (ax - CX) * k, CY + SET_XY[s][1] + (ay - CY) * k, setZ(s) + zr];
    }
    function camRest(s) { return [CX + SET_XY[s][0], CY + SET_XY[s][1], setZ(s) - ZOOM]; }

    // opacity falls off as the camera closes in (fly-through) and fades in from far away
    var DIST = lines(
        "var cp = thisComp.activeCamera.toWorld([0, 0, 0]);",
        "var d = toWorld(anchorPoint)[2] - cp[2];",
        "value * clamp((d - 70) / 430, 0, 1) * clamp((3500 - d) / 1000, 0, 1);");

    // a 3D layer whose canvas box (left, top, w, h) sits on plane zr of set s, anchor at its centre
    function placeBox(l, s, left, top, w, h, zr, sc) {
        var k = kAt(zr) * (sc || 1);
        l.threeDLayer = true;
        tr(l, "ADBE Anchor Point").setValue([l.width / 2, l.height / 2, 0]);
        tr(l, "ADBE Position").setValue(wpos(s, left + w / 2, top + h / 2, zr));
        tr(l, "ADBE Scale").setValue([100 * k * w / l.width, 100 * k * h / l.height, 100 * k]);
        l.motionBlur = true;
        return l;
    }
    function fadeByDistance(l) { try { tr(l, "ADBE Opacity").expression = DIST; } catch (e) { warn("dist fade " + e); } }
    // keep the child's own values: the MOVE null rests at [0,0,0], so the layer lands exactly on its
    // PSD position when the move ends (layer.parent = ... would compensate for the null's frame-0 offset)
    function parentKeep(l, p) { l.setParentWithJump(p); }

    // ------------------------------------------------------------------ expression snippets
    var F = "var f = time / thisComp.frameDuration;";
    var HIT = "function hit(h, p, d) { return f >= h ? p * Math.exp(-(f - h) / d) : 0; }";
    function hitSum(list, p, d) {
        var s = []; for (var i = 0; i < list.length; i++) s.push("hit(" + list[i] + ", " + p + ", " + d + ")");
        return s.join(" + ");
    }
    // pulse on beats 2 and 4 of every bar (the snare)
    var DOWN_F = []; for (var di = 0; di < D.down.length; di++) DOWN_F.push(D.down[di] * FPS);
    var SNARE = lines(
        "var bars = [" + DOWN_F.join(",") + "];",
        "var bt = " + BEAT_F + ";",
        "function snare() { var p = 0; for (var i = 0; i < bars.length; i++) { for (var m = 1; m < 4; m += 2) {",
        "  var t = bars[i] + m * bt; if (f >= t) p = Math.max(p, Math.exp(-(f - t) / 2.5)); } } return p; }");

    // ------------------------------------------------------------------ text
    function textDoc(l) { return l.property("ADBE Text Properties").property("ADBE Text Document"); }
    function makeText(str, font, size, fill, strokeCol, strokeW, tracking, centre) {
        var l = comp.layers.addText(str);
        var tp = textDoc(l), td = tp.value;
        try { td.resetCharStyle(); td.resetParagraphStyle(); } catch (e) {}
        td.font = font; td.fontSize = size;
        td.applyFill = true; td.fillColor = fill;
        if (strokeCol) { td.applyStroke = true; td.strokeColor = strokeCol; td.strokeWidth = strokeW; td.strokeOverFill = false; }
        else td.applyStroke = false;
        td.tracking = tracking || 0;
        td.justification = centre ? ParagraphJustification.CENTER_JUSTIFY : ParagraphJustification.LEFT_JUSTIFY;
        tp.setValue(td);
        if (textDoc(l).value.font !== font) warn("font " + font + " fell back to " + textDoc(l).value.font);
        try { l.property("ADBE Text Properties").property("ADBE Text More Options").property("ADBE Text Anchor Point Align").setValue([0, -50]); } catch (e) { warn("grouping align " + e); }
        l.threeDLayer = true;
        l.motionBlur = true;
        return l;
    }
    function rect(l) { return l.sourceRectAtTime(0, false); }
    // scale the font so the caps are `cap` px tall
    function fitCap(l, cap) {
        var tp = textDoc(l);
        for (var it = 0; it < 3; it++) {
            var r = rect(l);
            if (r.height <= 0) break;
            var td = tp.value;
            td.fontSize = td.fontSize * cap / r.height;
            tp.setValue(td);
        }
    }
    // anchor on the line (L / C / R) and put it on canvas point (ax, cy) of plane zr in set s
    function placeText(l, s, align, ax, cy, zr, xscale) {
        var r = rect(l);
        var axl = align === "L" ? r.left : (align === "R" ? r.left + r.width : r.left + r.width / 2);
        tr(l, "ADBE Anchor Point").setValue([axl, r.top + r.height / 2, 0]);
        var k = kAt(zr);
        tr(l, "ADBE Position").setValue(wpos(s, ax, cy, zr));
        tr(l, "ADBE Scale").setValue([(xscale || 100) * k, 100 * k, 100 * k]);
        if ($.getenv("CONCERT_VERBOSE") === "1") note("text '" + textDoc(l).value.text + "' size " + Math.round(textDoc(l).value.fontSize) + " rect " + [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)].join(",") + " at " + wpos(s, ax, cy, zr).join(","));
        return r.width * (xscale || 100) / 100;
    }
    function titleStyle(l, shadowDist) {
        var fx = addFx(l, "ADBE Drop Shadow", "PSD Shadow");
        setP(fx, "Shadow Color", [0, 0, 0, 1]);
        setP(fx, "Opacity", 174);
        setP(fx, "Direction", 288);
        setP(fx, "Distance", shadowDist || 19);
        setP(fx, "Softness", 30);
    }
    // per-character "IN" animator: characters start from the given state and settle left to right
    // as the range-selector offset sweeps -100 -> 100 on the Flow graph
    function animIn(l, f0, dur, st) {
        var anims = l.property("ADBE Text Properties").property("ADBE Text Animators");
        var a = anims.addProperty("ADBE Text Animator");
        a.name = st.name || "IN";
        var bb = [];
        if (st.pos) bb.push("ADBE Text Position 3D");
        if (st.scale) bb.push("ADBE Text Scale 3D");
        if (st.rot !== undefined) bb.push("ADBE Text Rotation");
        if (st.blur) bb.push("ADBE Text Blur");
        if (st.track !== undefined) bb.push("ADBE Text Tracking Amount");
        if (st.fill) bb.push("ADBE Text Fill Color");
        bb.push("ADBE Text Opacity");
        var i, pr;
        for (i = 0; i < bb.length; i++) {
            pr = a.property("ADBE Text Animator Properties");
            pr.addProperty(bb[i]);
        }
        // re-acquire after every structural change (ExtendScript invalidates the old handles)
        a = anims.property(anims.numProperties);
        pr = a.property("ADBE Text Animator Properties");
        function sv(mn, v) { try { pr.property(mn).setValue(v); } catch (e) { warn(mn + ": " + e); } }
        if (st.pos) {
            try { pr.property("ADBE Text Position 3D").setValue(st.pos); }
            catch (e) { try { pr.property("ADBE Text Position 3D").setValue([st.pos[0], st.pos[1]]); } catch (e2) { warn("text position " + e2); } }
        }
        if (st.scale) sv("ADBE Text Scale 3D", [st.scale, st.scale, 100]);
        if (st.rot !== undefined) sv("ADBE Text Rotation", st.rot);
        if (st.blur) sv("ADBE Text Blur", [st.blur, st.blur]);
        if (st.track !== undefined) sv("ADBE Text Tracking Amount", st.track);
        if (st.fill) sv("ADBE Text Fill Color", st.fill);
        sv("ADBE Text Opacity", st.opacity === undefined ? 0 : st.opacity);
        a.property("ADBE Text Selectors").addProperty("ADBE Text Selector");
        a = anims.property(anims.numProperties);
        var sel = a.property("ADBE Text Selectors").property(1);
        var adv = sel.property("ADBE Text Range Advanced");
        try { adv.property("ADBE Text Range Shape").setValue(st.shape || 2); } catch (e) { warn("range shape " + e); }
        if (st.random) {
            try { adv.property("ADBE Text Randomize Order").setValue(1); adv.property("ADBE Text Random Seed").setValue(st.random); } catch (e) { warn("randomize " + e); }
        }
        if (st.amountKeys) {
            flowKeys(adv.property("ADBE Text Selector Max Amount"), st.amountKeys);
        } else {
            flowKeys(sel.property("ADBE Text Percent Offset"), [[f0, -100], [f0 + dur, 100]]);
        }
        return a;
    }

    // ------------------------------------------------------------------ set dressing
    function beams(s, list, zr) {
        var BZ = zr || 1100, bk = kAt(BZ);
        for (var n = 0; n < list.length; n++) {
            var b = list[n];
            var l = solid("FX Beam S" + s + "." + (n + 1), [1, 1, 1], 260, 2400);
            l.blendingMode = BlendingMode.ADD;
            l.label = 11;
            addMask(l, poly([[118, 0], [142, 0], [215, 2400], [45, 2400]]), 30, false);
            var fx = addFx(l, "ADBE Ramp");
            setP(fx, "Start of Ramp", [130, 0]);
            setP(fx, "Start Color", [b[5][0], b[5][1], b[5][2], 1]);
            setP(fx, "End of Ramp", [130, 2300]);
            setP(fx, "End Color", [0, 0, 0, 1]);
            fx = addFx(l, "ADBE Box Blur2");
            setP(fx, "Blur Radius", 10);
            l.threeDLayer = true; l.motionBlur = true;
            tr(l, "ADBE Anchor Point").setValue([130, 0, 0]);
            tr(l, "ADBE Position").setValue(wpos(s, b[0], -120, BZ));
            tr(l, "ADBE Scale").setValue([100 * bk, 100 * bk, 100 * bk]);
            tr(l, "ADBE Rotate Z").setValue(b[1]);
            tr(l, "ADBE Opacity").expression = lines(F, HIT,
                "var o = " + b[6] + " + 3 * noise(time * 0.7 + index);",
                "var cp = thisComp.activeCamera.toWorld([0, 0, 0]);",
                "var d = toWorld(anchorPoint)[2] - cp[2];",
                "o * clamp((d - 70) / 430, 0, 1) * clamp((3800 - d) / 1000, 0, 1);");
        }
    }
    var EMBER_COLORS = [[1, 0.45, 0.12], [1, 0.25, 0.1], [1, 0.82, 0.55], [1, 0.45, 0.12], [0.6, 0.75, 1]];
    function embers(s, count) {
        for (var n = 1; n <= count; n++) {
            var l = comp.layers.addShape();
            l.name = "FX Ember S" + s + "." + n;
            l.shy = true; l.label = 2;
            var root = l.property("ADBE Root Vectors Group");
            root.addProperty("ADBE Vector Group");
            root.property(1).property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Ellipse");
            root.property(1).property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Fill");
            var d = rnd(3, 9);
            var col = EMBER_COLORS[Math.floor(rnd(0, EMBER_COLORS.length - 0.001))];
            root.property(1).property("ADBE Vectors Group").property(1).property("ADBE Vector Ellipse Size").setValue([d, d]);
            root.property(1).property("ADBE Vectors Group").property(2).property("ADBE Vector Fill Color").setValue([col[0], col[1], col[2], 1]);
            l.threeDLayer = true; l.motionBlur = true;
            var zr = rnd(-900, 1500);
            tr(l, "ADBE Position").setValue(wpos(s, rnd(-300, 2220), rnd(-200, 1350), zr));
            tr(l, "ADBE Position").expression = lines(
                "seedRandom(index, true);",
                "var sp = random(20, 70), range = 1700;",
                "var y = value[1] - ((time * sp) % range);",
                "if (y < value[1] - 900) y += range;",
                "[value[0] + noise(time * 0.5 + index * 3.1) * 40, y, value[2] + noise(time * 0.4 + index) * 60];");
            tr(l, "ADBE Opacity").expression = lines(
                "seedRandom(index, true);",
                "var b = random(40, 100) * (0.55 + 0.45 * noise(time * random(1.5, 5) + index));",
                "var cp = thisComp.activeCamera.toWorld([0, 0, 0]);",
                "var d = toWorld(anchorPoint)[2] - cp[2];",
                "b * clamp((d - 40) / 300, 0, 1) * clamp((3800 - d) / 1000, 0, 1);");
        }
    }
    // drifting haze plane (fractal noise, tinted) - fills the dark space and parallaxes with depth
    var hazeSeed = 0;
    function haze(s, name, zr, cx, cy, w, h, tint, opacity, scale, drift) {
        var l = solid("FX Haze S" + s + " " + name, [0, 0, 0], w, h);
        l.blendingMode = BlendingMode.SCREEN; l.label = 14;
        addMask(l, ellipse(w / 2, h / 2, w * 0.3, h * 0.26), Math.min(w, h) * 0.4, false);
        var fx = addFx(l, "ADBE Fractal Noise");
        setP(fx, "Contrast", 160);
        setP(fx, "Brightness", -30);
        setP(fx, "Scale", scale || 640);
        setP(fx, "Complexity", 5);
        hazeSeed += 37;
        exprP(fx, "Offset Turbulence", "value + [time * " + (drift || 22) + " + " + hazeSeed + ", -time * 6];");
        exprP(fx, "Evolution", "time * 24 + " + hazeSeed + ";");
        fx = addFx(l, "ADBE Tint");
        setP(fx, "Map Black To", [0, 0, 0, 1]);
        setP(fx, "Map White To", [tint[0], tint[1], tint[2], 1]);
        placeBox(l, s, cx - w / 2, cy - h / 2, w, h, zr);
        l.motionBlur = false;
        tr(l, "ADBE Opacity").setValue(opacity);
        tr(l, "ADBE Opacity").expression = DIST;
        return l;
    }
    // fine white dust motes catching the stage light (small, slow, many)
    function dust(s, count) {
        for (var n = 1; n <= count; n++) {
            var l = comp.layers.addShape();
            l.name = "FX Dust S" + s + "." + n;
            l.shy = true; l.label = 2;
            var root = l.property("ADBE Root Vectors Group");
            root.addProperty("ADBE Vector Group");
            root.property(1).property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Ellipse");
            root.property(1).property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Fill");
            var d = rnd(1.6, 3.6);
            root.property(1).property("ADBE Vectors Group").property(1).property("ADBE Vector Ellipse Size").setValue([d, d]);
            root.property(1).property("ADBE Vectors Group").property(2).property("ADBE Vector Fill Color").setValue([0.85, 0.9, 1, 1]);
            l.threeDLayer = true;
            tr(l, "ADBE Position").setValue(wpos(s, rnd(-200, 2120), rnd(-150, 1250), rnd(-700, 1300)));
            tr(l, "ADBE Position").expression = "value + [noise(time * 0.3 + index) * 60, noise(time * 0.25 + index * 2) * 50 - time * 6, noise(time * 0.2 + index * 3) * 80];";
            tr(l, "ADBE Opacity").expression = lines(
                "seedRandom(index, true);",
                "var b = random(25, 70) * (0.6 + 0.4 * noise(time * random(0.5, 1.5) + index));",
                "var cp = thisComp.activeCamera.toWorld([0, 0, 0]);",
                "var d = toWorld(anchorPoint)[2] - cp[2];",
                "b * clamp((d - 40) / 300, 0, 1) * clamp((3800 - d) / 1000, 0, 1);");
        }
    }
    // open sets (titles, end card) get an extra mid plane and denser haze so the frame never reads empty
    function atmosphere(s, warm, open) {
        haze(s, "Back", 900, CX, CY - 60, 3400, 2000, [0.22, 0.32, 0.85], open ? 85 : 62, 700, 20);
        haze(s, "Floor", 260, CX, 1040, 3000, 900, [0.30, 0.36, 0.75], open ? 70 : 55, 520, 34);
        if (open) haze(s, "Mid", 420, CX, CY + 40, 3000, 1700, [0.75, 0.16, 0.14], 34, 600, -12);
        haze(s, "Front", -420, CX, CY + 120, 2600, 1500, warm ? [0.85, 0.18, 0.14] : [0.45, 0.5, 0.9], open ? 20 : 16, 820, -16);
        dust(s, open ? 34 : 26);
    }

    // PSD title grit (Layer 6 colour dodge, Layer 7 overlay 65 %), clipped to the letters with a track matte
    var TITLE_TEX = [["tex_layer6.png", BlendingMode.COLOR_DODGE, 100], ["tex_layer7.png", BlendingMode.OVERLAY, 65]];
    function textureTitle(t, mv, fRead) {
        var r = t.sourceRectAtTime(T(fRead), false);
        var an = tr(t, "ADBE Anchor Point").value, ps = tr(t, "ADBE Position").value, sc = tr(t, "ADBE Scale").value;
        var wx = ps[0] + (r.left + r.width / 2 - an[0]) * sc[0] / 100;
        var wy = ps[1] + (r.top + r.height / 2 - an[1]) * sc[1] / 100;
        var ww = (r.width + 60) * sc[0] / 100, wh = (r.height + 60) * sc[1] / 100;
        for (var i = 0; i < TITLE_TEX.length; i++) {
            var x = comp.layers.add(footage(TITLE_TEX[i][0]));
            x.name = "TEX " + t.name.replace("TITLE ", "").replace("TXT ", "") + (i ? " grunge" : " scratches");
            x.threeDLayer = true;
            x.blendingMode = TITLE_TEX[i][1];
            tr(x, "ADBE Anchor Point").setValue([x.width / 2, x.height / 2, 0]);
            tr(x, "ADBE Position").setValue([wx, wy, ps[2]]);
            tr(x, "ADBE Scale").setValue([100 * ww / x.width, 100 * wh / x.height, 100]);
            tr(x, "ADBE Opacity").setValue(TITLE_TEX[i][2]);
            x.moveBefore(t);
            try { x.setTrackMatte(t, TrackMatteType.ALPHA); t.enabled = true; } catch (e) { warn("track matte " + e); }
            if (mv) x.setParentWithJump(mv);
            x.motionBlur = true;
        }
    }

    // radial red bloom behind a title, flaring on its hit
    function bloom(s, cx, cy, zr, w, h, f0, peak) {
        var l = solid("FX Bloom S" + s, [0.95, 0.12, 0.08], w, h);
        l.blendingMode = BlendingMode.ADD; l.label = 11;
        // ellipse + half its feather stays inside the solid, so the falloff never meets the solid's edge
        addMask(l, ellipse(w / 2, h / 2, w * 0.28, h * 0.22), Math.min(w, h) * 0.42, false);
        placeBox(l, s, cx - w / 2, cy - h / 2, w, h, zr);
        l.motionBlur = false;
        tr(l, "ADBE Opacity").expression = lines(F,
            "var o = " + (peak || 9) + " * clamp((f - " + f0 + ") / " + GRID + ", 0, 1);",
            "var cp = thisComp.activeCamera.toWorld([0, 0, 0]);",
            "var d = toWorld(anchorPoint)[2] - cp[2];",
            "o * clamp((d - 700) / 500, 0, 1) * clamp((3500 - d) / 1000, 0, 1);");
        return l;
    }
    // spark burst thrown off a title (CC Particle Systems II on an oversized plane)
    function sparks(s, cx, cy, zr, f0, count) {
        var W2 = 2600, H2 = 1700, ox = (W2 - CW) / 2, oy = (H2 - CH) / 2;
        var l = solid("FX Sparks S" + s, [0, 0, 0], W2, H2);
        l.blendingMode = BlendingMode.ADD; l.label = 11;
        var fx = addFx(l, "CC Particle Systems II", "Hit Sparks");
        exprP(fx, "Birth Rate", lines(F, "f >= " + f0 + " && f < " + (f0 + 3) + " ? " + (count || 1.6) + " : 0;"));
        setP(fx, "Longevity (sec)", 0.9);
        setP(fx, "Position", [cx + ox, cy + oy]);
        setP(fx, "Radius X", 260);
        setP(fx, "Radius Y", 50);
        setP(fx, "Velocity", 1.9);
        setP(fx, "Gravity", 0.45);
        setP(fx, "Resistance", 2);
        setP(fx, "Extra", 0.7);
        setP(fx, "Particle Type", 4);
        setP(fx, "Birth Size", 0.16);
        setP(fx, "Death Size", 0.03);
        setP(fx, "Max Opacity", 1);
        setP(fx, "Birth Color", [1, 0.85, 0.45, 1]);
        setP(fx, "Death Color", [1, 0.2, 0.05, 1]);
        l.threeDLayer = true;
        var k = kAt(zr);
        tr(l, "ADBE Anchor Point").setValue([W2 / 2, H2 / 2, 0]);
        tr(l, "ADBE Position").setValue(wpos(s, CX, CY, zr));
        tr(l, "ADBE Scale").setValue([100 * k, 100 * k, 100 * k]);
        l.motionBlur = true;
        trimTo(l, f0 - 2, f0 + 36);
        return l;
    }
    function lightning(s, zr, f0, from, to, name) {
        var W2 = 2600, H2 = 1700, ox = (W2 - CW) / 2, oy = (H2 - CH) / 2;
        var l = solid("FX Lightning S" + s + " " + name, [0, 0, 0], W2, H2);
        l.blendingMode = BlendingMode.ADD; l.label = 9;
        var fx = addFx(l, "ADBE Lightning 2");
        setP(fx, "Lightning Type", 2);
        setP(fx, "Origin", [from[0] + ox, from[1] + oy]);
        setP(fx, "ADBE Lightning 2-0003", [to[0] + ox, to[1] + oy]);
        setP(fx, "Core Radius", 1.8);
        setP(fx, "Glow Radius", 16);
        setP(fx, "Glow Color", [0.45, 0.6, 1, 1]);
        exprP(fx, "Conductivity State", "time * 18 + index * 3;");
        l.threeDLayer = true;
        var k = kAt(zr);
        tr(l, "ADBE Anchor Point").setValue([W2 / 2, H2 / 2, 0]);
        tr(l, "ADBE Position").setValue(wpos(s, CX, CY, zr));
        tr(l, "ADBE Scale").setValue([100 * k, 100 * k, 100 * k]);
        tr(l, "ADBE Opacity").expression = lines(F,
            "var o = 0;",
            "if (f >= " + (f0 - 3) + " && f < " + (f0 + 7) + ") { seedRandom(Math.floor(f) * 7 + index, true); o = random() < 0.7 ? 100 : 0; }",
            "o;");
        trimTo(l, f0 - 4, f0 + 8);
    }

    // ================================================================== build
    function build() {
        try { app.purge(PurgeTarget.ALL_CACHES); } catch (e) {}
        for (var i = app.project.numItems; i >= 1; i--) {
            var it = app.project.item(i);
            if (it instanceof FolderItem && it.name === FOLDER_NAME) it.remove();
        }
        folder = app.project.items.addFolder(FOLDER_NAME);
        mediaFolder = app.project.items.addFolder("Footage");
        mediaFolder.parentFolder = folder;

        comp = app.project.items.addComp(COMP_NAME, CW, CH, 1, DUR_F * FD, FPS);
        comp.parentFolder = folder;
        comp.bgColor = [0, 0, 0];
        try { comp.renderer = "ADBE Advanced 3d"; } catch (e) { warn("renderer " + e); }
        comp.motionBlur = $.getenv("CONCERT_MB") !== "0";
        comp.shutterAngle = 180;
        comp.shutterPhase = -90;
        comp.motionBlurSamplesPerFrame = parseInt($.getenv("CONCERT_MB_SAMPLES") || "8", 10);
        comp.motionBlurAdaptiveSampleLimit = parseInt($.getenv("CONCERT_MB_LIMIT") || "16", 10);
        comp.hideShyLayers = true;

        var l, fx, s, n, mv, i2;

        // -------------------------------------------------- intro title sets 0-2
        // Centred and calm: the small line's letter spacing closes in as it focuses up; the big line
        // rises out of depth as one word. Both resolve as the camera lands on the card.
        stage = "intro sets";
        for (s = 0; s < 3; s++) {
            var im = D.intro[s], fT = TEXT_IN[s];
            beams(s, [[260, -16, 10, 0.6, s, [0.32, 0.5, 1.0], 9], [1660, 16, 10, 0.75, s + 2, [1.0, 0.16, 0.2], 9],
                      [960, 0, 8, 0.5, s + 4, [0.85, 0.9, 1.0], 5]]);
            bloom(s, CX, im.big_y + im.big_h / 2, 160, 2100, 950, fT, 10);
            l = makeText(INTRO[s][0], SMALL_FONT, 46, WHITE, null, 0, 220, true);
            l.name = "TXT S" + s + " " + INTRO[s][0];
            fitCap(l, im.small_h);
            placeText(l, s, "C", CX, im.small_y + im.small_h / 2, -60, 100);
            animIn(l, 0, 0, { name: "TRACK", track: 340, opacity: 100, shape: 1, amountKeys: [[fT, 100], [fT + GRID, 0]] });
            fx = addFx(l, "ADBE Gaussian Blur 2", "Focus In");
            flowMove(fx.property("Blurriness"), fT, 14, 0, GRID, TAIL);
            flowMove(tr(l, "ADBE Opacity"), fT, 0, 100, GRID, TAIL);
            fadeByDistance(l);
            fx = addFx(l, "ADBE Drop Shadow", "Soft Shadow");
            setP(fx, "Opacity", 160); setP(fx, "Distance", 4); setP(fx, "Softness", 14); setP(fx, "Direction", 180);
            mv = moveNull("MOVE S" + s + " Small Line", fT, [0, 26, -90], [0, 0, 0], GRID, TAIL);
            parentKeep(l, mv);
            l = makeText(INTRO[s][1], NAME_FONT, 200, RED, DARK, 6, -10, true);
            l.name = "TXT S" + s + " " + INTRO[s][1];
            fitCap(l, im.big_h);
            placeText(l, s, "C", CX, im.big_y + im.big_h / 2, 0, NAME_XSCALE);
            titleStyle(l, 16);
            fx = addFx(l, "ADBE Gaussian Blur 2", "Focus In");
            flowMove(fx.property("Blurriness"), fT, 30, 0, GRID, TAIL);
            flowMove(tr(l, "ADBE Opacity"), fT, 0, 100, GRID, TAIL);
            fadeByDistance(l);
            mv = moveNull("MOVE S" + s + " Title", fT, [0, 70, -480], [0, 0, 0], GRID, TAIL);
            parentKeep(l, mv);
            textureTitle(l, mv, fT + 60);
            embers(s, 16);
            atmosphere(s, false, true);
        }

        // -------------------------------------------------- band sets 3-9
        stage = "band sets";
        for (var b = 0; b < 7; b++) {
            s = b + 3;
            var key = ORDER[b], fB = BAND_F[b], dir = (b % 2 === 0) ? 1 : -1;
            stage = "band " + key;
            // far: the PSD's ROCKNRHYTHM background word (two overlay passes, drifting)
            var bw = D.layout.bgword;
            for (i2 = 0; i2 < 2; i2++) {
                l = comp.layers.add(footage(bw.file));
                l.name = "BG ROCKNRHYTH S" + s + (i2 ? " B" : " A");
                l.blendingMode = BlendingMode.OVERLAY;
                placeBox(l, s, bw.x, bw.y, bw.w, bw.h, 800);
                tr(l, "ADBE Position").expression = "value + [" + (dir * 34) + " * (time - " + T(fB) + "), 0, 0];";
                tr(l, "ADBE Opacity").setValue(i2 ? 75 : 100);
                fadeByDistance(l);
            }
            beams(s, [[300, -20, 12, 0.62, b, [1.0, 0.16, 0.2], 8], [1620, 20, 12, 0.85, b + 1.7, [0.32, 0.5, 1.0], 9],
                      [760, -7, 8, 0.5, b + 3.1, [0.85, 0.9, 1.0], 5], [1180, 8, 8, 0.55, b + 4.4, [0.32, 0.5, 1.0], 6]]);
            // the band photo (PSD duotone, red rim, group shadow), settling as the camera lands
            var bl = D.layout[key];
            l = comp.layers.add(footage(bl.file));
            l.name = "BAND " + BAND_NAME[key];
            if (key === "ark") {
                // banner sits at canvas x 1250-2030, y 1015-1165 in the PSD; layer px = canvas - (x, y)
                addMask(l, poly([[0, 0], [bl.w, 0], [bl.w, bl.h], [0, bl.h]]), 0, false);
                var bm = addMask(l, poly([[900 - bl.x, 1040 - bl.y], [2040 - bl.x, 1012 - bl.y], [2040 - bl.x, 1180 - bl.y], [900 - bl.x, 1180 - bl.y]]), 6, false);
                bm.maskMode = MaskMode.SUBTRACT;
                bm.name = "Hide Banner";
            }
            placeBox(l, s, bl.x, bl.y, bl.w, bl.h, 0);
            fadeByDistance(l);
            fx = addFx(l, "ADBE Exposure2", "Hit Light");
            flowMove(fx.property("Exposure"), fB - GRID, -1.2, 0, GRID, TAIL);
            fx = addFx(l, "ADBE Exposure2", "Hit Light");
            exprP(fx, "Exposure", lines(F, HIT, "hit(" + fB + ", 0.5, 5);"));
            setP(fx, "ADBE Exposure2-0022", 1);
            setP(fx, "ADBE Exposure2-0022", 1);
            mv = moveNull("MOVE " + BAND_NAME[key] + " Photo", fB - GRID, [dir * 110, 30, 240], [0, 0, 0], GRID, TAIL);
            parentKeep(l, mv);
            // name title (live text) slams in letter by letter on the downbeat
            var titleLayers = [];
            var NZ = -260;
            if (key === "ark") {
                var x = 80, y = 1012, cap = 250;
                var la = makeText("ARK", NAME_FONT, 200, RED, DARK, 6, -10);
                fitCap(la, cap);
                var wA = placeText(la, s, "L", x, y - cap / 2, NZ, NAME_XSCALE);
                var lf = makeText("ft.", FT_FONT, 120, [0.97, 0.95, 0.92], DARK, 5, 0);
                fitCap(lf, 92);
                var wF = placeText(lf, s, "L", x + wA + 26, y - 46, NZ, 100);
                var lh = makeText("HASAN", NAME_FONT, 200, RED, DARK, 6, -10);
                fitCap(lh, cap);
                placeText(lh, s, "L", x + wA + 26 + wF + 26, y - cap / 2, NZ, NAME_XSCALE);
                la.name = "TITLE ARK"; lf.name = "TITLE ft."; lh.name = "TITLE HASAN";
                titleLayers = [la, lf, lh];
            } else {
                var tl = TITLES[key];
                for (i2 = 0; i2 < tl.length; i2++) {
                    var row = tl[i2];
                    l = makeText(row[0], NAME_FONT, 200, RED, DARK, 6, -10);
                    l.name = "TITLE " + row[0];
                    fitCap(l, row[4]);
                    placeText(l, s, row[1], row[2], row[3] - row[4] / 2, NZ, NAME_XSCALE);
                    titleLayers.push(l);
                }
            }
            var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
            for (i2 = 0; i2 < titleLayers.length; i2++) {
                l = titleLayers[i2];
                titleStyle(l, 19);
                animIn(l, fB, GRID, { pos: [0, -70, 0], scale: 190, blur: 26, opacity: 0, shape: 2 });
                fadeByDistance(l);
            }
            mv = moveNull("MOVE " + BAND_NAME[key] + " Title", fB, [dir * -60, 0, -320], [0, 0, 0], GRID, TAIL);
            for (i2 = 0; i2 < titleLayers.length; i2++) {
                parentKeep(titleLayers[i2], mv);
                if (titleLayers[i2].name !== "TITLE ft.") textureTitle(titleLayers[i2], mv, fB + 60);
            }
            // title box (canvas px) for the bloom and the sparks
            var nb = D.names[key];
            bloom(s, nb.x + nb.w / 2, nb.y + nb.h / 2, -200, Math.max(900, nb.w * 1.5), Math.max(520, nb.h * 1.6), fB, 8);
            embers(s, 24);
        atmosphere(s, true, true);
            atmosphere(s, b % 2 === 0);
        }

        if (BUILD_END_CARD) {
        // -------------------------------------------------- end card set 10 (Final Mnemonic)
        stage = "end card";
        s = 10;
        var fO = F_OUTRO, fBar24 = F_OUTRO + 60, fBar25 = F_OUTRO + 90;
        beams(s, [[200, -24, 14, 0.62, 0, [1.0, 0.16, 0.2], 9], [600, -9, 12, 0.85, 1.7, [0.32, 0.5, 1.0], 10],
                  [960, 0, 10, 0.55, 3.1, [0.85, 0.9, 1.0], 6], [1320, 9, 12, 0.92, 4.4, [0.32, 0.5, 1.0], 10],
                  [1720, 24, 14, 0.7, 5.6, [1.0, 0.16, 0.2], 9]]);
        bloom(s, CX, 528, 200, 1500, 1100, fO, 5);
        function endPart(name, file, cx, cy, size, byHeight, zr) {
            var L = D.layout[file.replace(".png", "")];
            var w = byHeight ? L.w * size / L.h : size, h = byHeight ? size : L.h * size / L.w;
            var ly = comp.layers.add(footage(file));
            ly.name = "END " + name;
            placeBox(ly, s, cx - w / 2, cy - h / 2, w, h, zr);
            return ly;
        }
        var logo = endPart("CONCERT Logo", "end_main_logo.png", 960, 528, 640, true, 0);
        flowMove(tr(logo, "ADBE Opacity"), fO - GRID, 0, 100, GRID, TAIL);
        fadeByDistance(logo);
        mv = moveNull("MOVE END Logo In", fO - GRID, [0, 0, -520], [0, 0, 0], GRID, TAIL);
        parentKeep(logo, mv);

        var heads = [endPart("Taaga Man", "end_taaga_man.png", 960, 112, 410, false, -120),
                     endPart("Presents", "end_presents.png", 960, 180, 200, false, -120)];
        for (i2 = 0; i2 < heads.length; i2++) flowMove(tr(heads[i2], "ADBE Opacity"), fO + GRID, 0, 100, GRID, TAIL);
        mv = moveNull("MOVE END Taaga Man In", fO + GRID, [0, -70, -260], [0, 0, 0], GRID, TAIL);
        for (i2 = 0; i2 < heads.length; i2++) parentKeep(heads[i2], mv);

        var carpe = endPart("Carpe Diem", "end_carpe_diem.png", 500, 838, 300, false, -160);
        var zone = endPart("In The Zone", "end_in_the_zone.png", 1420, 838, 212, false, -160);
        flowMove(tr(carpe, "ADBE Opacity"), fBar24, 0, 100, GRID, TAIL);
        flowMove(tr(zone, "ADBE Opacity"), fBar24, 0, 100, GRID, TAIL);
        mv = moveNull("MOVE END Carpe Diem In", fBar24, [-260, 0, -120], [0, 0, 0], GRID, TAIL);
        parentKeep(carpe, mv);
        mv = moveNull("MOVE END In The Zone In", fBar24, [260, 0, -120], [0, 0, 0], GRID, TAIL);
        parentKeep(zone, mv);

        var date = endPart("Date And Place", "end_date_and_place.png", 960, 958, 880, false, -200);
        flowMove(tr(date, "ADBE Opacity"), fBar25, 0, 100, GRID, TAIL);
        mv = moveNull("MOVE END Date In", fBar25, [0, 70, -160], [0, 0, 0], GRID, TAIL);
        parentKeep(date, mv);
        // red rule under the date, drawn open from the centre
        l = comp.layers.addShape();
        l.name = "END Date Rule";
        var root = l.property("ADBE Root Vectors Group");
        root.addProperty("ADBE Vector Group");
        var vg = root.property(1).property("ADBE Vectors Group");
        vg.addProperty("ADBE Vector Shape - Rect");
        vg.addProperty("ADBE Vector Graphic - Fill");
        vg = root.property(1).property("ADBE Vectors Group");
        vg.property(1).property("ADBE Vector Rect Size").setValue([880, 3]);
        vg.property(2).property("ADBE Vector Fill Color").setValue([0.9, 0.12, 0.1, 1]);
        l.threeDLayer = true; l.motionBlur = true;
        tr(l, "ADBE Position").setValue(wpos(s, 960, 1002, -200));
        var kr = kAt(-200);
        flowMove(tr(l, "ADBE Scale"), fBar25, [0, 100 * kr, 100 * kr], [100 * kr, 100 * kr, 100 * kr], GRID, TAIL);
        parentKeep(l, mv);

        embers(s, 18);

        // lightning into the drop (first band)

        }

        // -------------------------------------------------- backdrop rides the camera (far away)
        stage = "camera rig";
        var CTRL = comp.layers.addNull();
        CTRL.name = "CONCERT CONTROLS"; CTRL.label = 2;
        try { CTRL.source.parentFolder = folder; } catch (e) {}
        fx = addFx(CTRL, "ADBE Slider Control", "Drift Amount"); fx.property(1).setValue(16);
        fx = addFx(CTRL, "ADBE Slider Control", "Impact Shake");
        fx.property(1).expression = lines(F, "function env(h, p) { var t = f - h; if (t < 0) return 0; if (t < 3) return p * Math.sin(t / 3 * Math.PI / 2); t -= 3; return t >= 20 ? 0 : p * Math.pow(1 - t / 20, 3); }", "env(" + F_DROP + ", 26) + " + (function () { var a = []; for (var i = 1; i < BAND_F.length; i++) a.push("env(" + BAND_F[i] + ", 14)"); return a.join(" + "); })() + ";");
        fx = addFx(CTRL, "ADBE Slider Control", "Flash");
        fx.property(1).expression = lines(F, HIT, "Math.min(100, " + hitSum([F_DROP], 60, 3) + " + " + hitSum(BAND_F.slice(1), 16, 3) + ");");

        // camera path: waypoints, one CAM null per move (stacked), then handheld, roll, camera
        var START = camRest(0); START[2] -= 520;
        var way = [START];
        var moves = [];       // [name, f0, main, tail, target]
        function addMove(name, f0, main, tail, target) { moves.push([name, f0, main, tail, target]); }
        function rest(sx, dz, dx, dy) { var r = camRest(sx); return [r[0] + (dx || 0), r[1] + (dy || 0), r[2] + (dz || 0)]; }
        addMove("CAM 01 Intro Push", 0, GRID, TAIL, rest(0, -60));
        addMove("CAM 02 Drift", 30, 2 * GRID, TAIL, rest(0, 20, 10, 3));
        for (var c = 1; c < 3; c++) {
            addMove("CAM 0" + (c * 2 + 1) + " To " + INTRO[c][1], INTRO_F[c] - GRID, GRID, TAIL, rest(c, -110));
            addMove("CAM 0" + (c * 2 + 2) + " Drift", INTRO_F[c], 2 * GRID, TAIL, rest(c, -20, c % 2 ? -12 : 12, 4));
        }
        for (var m = 0; m < 7; m++) {
            var fb = BAND_F[m], n1 = 7 + m * 2, n2 = 8 + m * 2;
            addMove("CAM " + (n1 < 10 ? "0" : "") + n1 + " To " + BAND_NAME[ORDER[m]], fb - GRID, GRID, TAIL, rest(m + 3, -120));
            addMove("CAM " + (n2 < 10 ? "0" : "") + n2 + " Drift " + BAND_NAME[ORDER[m]], fb, 2 * GRID, TAIL, rest(m + 3, -30, (m % 2 ? -16 : 16), 0));
        }
        addMove("CAM 21 Fly Out", F_OUTRO - GRID, GRID, TAIL, rest(9, 1700));
        var prev = null, camNulls = [], cur = START;
        for (m = 0; m < moves.length; m++) {
            var mvv = moves[m];
            var delta = [mvv[4][0] - cur[0], mvv[4][1] - cur[1], mvv[4][2] - cur[2]];
            var cn = addNull(mvv[0], 9);
            rig.pop();
            flowMove(tr(cn, "ADBE Position"), mvv[1], [0, 0, 0], delta, mvv[2], mvv[3]);
            trimTo(cn, mvv[1], mvv[1] + mvv[2] + mvv[3]);
            if (prev) cn.parent = prev;
            prev = cn; camNulls.push(cn);
            cur = mvv[4];
        }
        var hand = addNull("CAM HANDHELD", 9); rig.pop();
        hand.parent = prev;
        // slow float in all three axes so the frame is never static
        tr(hand, "ADBE Position").expression = "var a = thisComp.layer(\"CONCERT CONTROLS\").effect(\"Drift Amount\")(1); var w = wiggle(0.16, a); [w[0], w[1], a * 3 * noise(time * 0.12 + 7)];";
        // impact shake: px of camera travel, driven by the hit slider (native, no plug-ins)
        var shake = addNull("CAM SHAKE", 9); rig.pop();
        shake.parent = hand;
        tr(shake, "ADBE Position").expression = lines(
            "var a = thisComp.layer(\"CONCERT CONTROLS\").effect(\"Impact Shake\")(1);",
            "[a * noise(time * 46), a * 0.85 * noise(time * 53 + 10), 0];");
        var roll = addNull("CAM ROLL", 9); rig.pop();
        roll.parent = shake;
        tr(roll, "ADBE Position").setValue(START);

        var cam = comp.layers.addCamera("CONCERT CAM", [CX, CY]);
        cam.label = 9;
        cam.autoOrient = AutoOrientType.NO_AUTO_ORIENT;
        cam.parent = roll;
        tr(cam, "ADBE Position").setValue([0, 0, 0]);
        var co = cam.property("ADBE Camera Options Group");
        co.property("ADBE Camera Zoom").setValue(ZOOM);
        co.property("ADBE Camera Depth of Field").setValue($.getenv("CONCERT_DOF") === "1" ? 1 : 0);
        co.property("ADBE Camera Focus Distance").expression = lines(
            "var cz = toWorld([0, 0, 0])[2];",
            "var s = Math.max(0, Math.round((cz + " + ZOOM + ") / " + SET_GAP + "));",
            "Math.max(200, s * " + SET_GAP + " - 130 - cz);");
        co.property("ADBE Camera Aperture").setValue(14);
        try { co.property("ADBE Camera Blur Level").setValue(100); } catch (e) { warn("blur level " + e); }
        try { co.property("ADBE Iris Shape").setValue(5); } catch (e) {}

        // far backdrop: the PSD stage plate, parented to the camera so it never runs out
        l = comp.layers.add(footage("bg_plate.png"));
        l.name = "BG PSD Stage Plate (rides camera)";
        l.threeDLayer = true;
        l.parent = cam;
        var BD = 5600, bk = BD / ZOOM * 1.14;
        tr(l, "ADBE Anchor Point").setValue([CW / 2, CH / 2, 0]);
        tr(l, "ADBE Position").setValue([0, 0, BD]);
        tr(l, "ADBE Scale").setValue([100 * bk, 100 * bk, 100 * bk]);
        fx = addFx(l, "ADBE Exposure2", "Intro Dim");
        flowKeys(fx.property("Exposure"), [[F_DROP - GRID, -0.45], [F_DROP, 0]]);
        setP(fx, "ADBE Exposure2-0022", 1);
        l.moveToEnd();

        // -------------------------------------------------- 2D finishing
        stage = "finishing";
        l = solid("FX Vignette", [0, 0, 0]);
        l.label = 5;
        addMask(l, ellipse(CX, CY, 1150, 700), 520, true);
        tr(l, "ADBE Opacity").setValue(72);
        l.moveToBeginning();

        l = solid("FX Grade", [1, 1, 1]);
        l.adjustmentLayer = true; l.label = 5;
        fx = addFx(l, "ADBE Glo2", "Concert Glow");
        setP(fx, "Glow Threshold", 82); setP(fx, "Glow Radius", 24); setP(fx, "Glow Intensity", 0.2);

        l.moveToBeginning();

        l = solid("FX Flash", [1, 0.93, 0.9]);
        l.blendingMode = BlendingMode.ADD; l.label = 11;
        tr(l, "ADBE Opacity").expression = "thisComp.layer(\"CONCERT CONTROLS\").effect(\"Flash\")(1);";
        l.moveToBeginning();

        l = solid("FX Fade In-Out", [0, 0, 0]);
        l.label = 5;
        flowKeys(tr(l, "ADBE Opacity"), [[0, 100], [GRID, 0], [F_OUTRO - GRID, 0], [F_OUTRO, 100]]);
        l.moveToBeginning();

        // brand outro (vertical clip, centred: its artwork sits in the middle band of the frame)
        l = comp.layers.add(footage("venue_reel_post_outro.mp4"));
        l.name = "OUTRO venue reel post outro";
        l.startTime = T(F_OUTRO);
        tr(l, "ADBE Position").setValue([CX, CY]);
        tr(l, "ADBE Scale").setValue([140, 140]);         // vertical artwork reads too small at 100 % in 16:9
        try { l.audioEnabled = false; } catch (e) {}
        l.moveToBeginning();

        // finishing: one adjustment layer over everything - Add Grain + S_Flicker
        l = solid("FX Grain + Flicker", [1, 1, 1]);
        l.adjustmentLayer = true; l.label = 5;
        fx = addFx(l, "VISINF Grain Implant", "Add Grain");
        setP(fx, "VISINF Grain Implant-0021", 3);      // Viewing Mode: Final Output
        setP(fx, "VISINF Grain Implant-0008", 0.5);    // Intensity
        setP(fx, "VISINF Grain Implant-0007", 1);      // Size
        setP(fx, "VISINF Grain Implant-0130", 0);      // Softness
        setP(fx, "VISINF Grain Implant-0030", 1);      // Aspect Ratio
        setP(fx, "VISINF Grain Implant-0005", 1);      // Monochromatic
        setP(fx, "VISINF Grain Implant-0011", 100);    // Tint Amount
        setP(fx, "VISINF Grain Implant-0010", [1, 1, 1, 1]);  // Tint Color
        if ($.getenv("CONCERT_NO_SAPPHIRE") !== "1") {
            fx = addFx(l, "S_Flicker", "S_Flicker");
            setP(fx, "S_Flicker-0050", 0.15);   // Amplitude
            setP(fx, "S_Flicker-0051", 1);      // Rand Luma Amp
            setP(fx, "S_Flicker-0052", 0);      // Rand Color Amp
            setP(fx, "S_Flicker-0053", 30);     // Rand Freq
            setP(fx, "S_Flicker-0054", 0);      // Wave Amp
            setP(fx, "S_Flicker-0055", 5);      // Wave Freq
            setP(fx, "S_Flicker-0056", 0); setP(fx, "S_Flicker-0057", 0); setP(fx, "S_Flicker-0058", 0);
            setP(fx, "S_Flicker-0059", 1); setP(fx, "S_Flicker-0060", 1); setP(fx, "S_Flicker-0061", 1);   // R / G / B Amp
            setP(fx, "S_Flicker-0062", 1);      // Brightness
            setP(fx, "S_Flicker-0063", 0.123);  // Seed
        } else {
            // render-only stand-in when Sapphire isn't licensed: random luma flicker, +/-15 %, 30 Hz
            fx = addFx(l, "ADBE Exposure2", "Flicker (native stand-in)");
            exprP(fx, "Exposure", "Math.log(1 + 0.15 * noise(time * 30 + 0.123)) / Math.LN2;");
            setP(fx, "ADBE Exposure2-0022", 1);
        }
        l.moveToBeginning();

        // soundtrack
        l = comp.layers.add(footage("concert_lineup_soundtrack.wav"));
        l.name = "AUDIO CONCERT lineup soundtrack (Full-Band Hits)";
        l.moveToEnd();

        // rig on top: controls, camera, camera chain, move nulls
        for (n = rig.length - 1; n >= 0; n--) rig[n].moveToBeginning();
        roll.moveToBeginning(); shake.moveToBeginning(); hand.moveToBeginning();
        for (n = camNulls.length - 1; n >= 0; n--) camNulls[n].moveToBeginning();
        cam.moveToBeginning();
        CTRL.moveToBeginning();

        // section markers on the timeline
        var mk = [[INTRO_F[0], "INTRO 1"], [INTRO_F[1], "INTRO 2"], [INTRO_F[2], "INTRO 3"]];
        for (m = 0; m < 7; m++) mk.push([BAND_F[m], BAND_NAME[ORDER[m]]]);
        mk.push([F_OUTRO, "OUTRO"]);
        for (m = 0; m < mk.length; m++) { try { comp.markerProperty.setValueAtTime(T(mk[m][0]), new MarkerValue(mk[m][1])); } catch (e) {} }

        comp.workAreaStart = 0;
        comp.workAreaDuration = comp.duration;
        comp.time = T(BAND_F[4] + 20);
        if ($.getenv("CONCERT_DEBUG") === "1") {
            var dl = comp.layer("TITLE A.K. RAHUL"), dt = T(330);
            function dbg(label, fn) { try { note("DBG " + label + " " + fn()); } catch (e) { note("DBG " + label + " ERR " + e); } }
            dbg("opacity", function () { return tr(dl, "ADBE Opacity").valueAtTime(dt, false); });
            dbg("opacity pre-expr", function () { return tr(dl, "ADBE Opacity").valueAtTime(dt, true); });
            if ($.getenv("CONCERT_DEBUG_HIDE")) comp.layer($.getenv("CONCERT_DEBUG_HIDE")).enabled = false;
        }
        note("Built '" + COMP_NAME + "': " + comp.numLayers + " layers, " + camNulls.length + " camera move nulls, " + rig.length + " move nulls.");
        return comp;
    }

    // ------------------------------------------------------------------ headless review / render
    function reviewSheet(main, frames, file) {
        var cols = 5, cw = 480, chh = 270, rows = Math.ceil(frames.length / cols);
        var sheet = app.project.items.addComp("REVIEW SHEET", cols * cw, rows * chh, 1, FD, FPS);
        sheet.motionBlur = main.motionBlur; sheet.shutterAngle = main.shutterAngle; sheet.shutterPhase = main.shutterPhase;
        for (var i = 0; i < frames.length; i++) {
            var L = sheet.layers.add(main);
            L.startTime = -T(frames[i]);
            L.property("ADBE Transform Group").property("ADBE Scale").setValue([25, 25]);
            L.property("ADBE Transform Group").property("ADBE Position").setValue([cw / 2 + (i % cols) * cw, chh / 2 + Math.floor(i / cols) * chh]);
            try { L.audioEnabled = false; } catch (e) {}
            L.motionBlur = true;
            var tx = sheet.layers.addText("f" + frames[i]);
            var td = tx.property("Source Text").value;
            td.fontSize = 16; td.applyFill = true; td.fillColor = [1, 1, 0]; td.applyStroke = false;
            tx.property("Source Text").setValue(td);
            tx.property("ADBE Transform Group").property("ADBE Position").setValue([6 + (i % cols) * cw, 18 + Math.floor(i / cols) * chh]);
        }
        var it = app.project.renderQueue.items.add(sheet);
        it.outputModule(1).applyTemplate("Lossless");
        it.outputModule(1).file = new File(file);
        return it;
    }

    function reviewFrames(main, list, file) {
        var rc = app.project.items.addComp("REVIEW FRAMES", CW, CH, 1, list.length * FD, FPS);
        rc.motionBlur = main.motionBlur;
        rc.shutterAngle = main.shutterAngle; rc.shutterPhase = main.shutterPhase;
        for (var i = 0; i < list.length; i++) {
            var L = rc.layers.add(main);
            L.startTime = T(i) - T(parseInt(list[i], 10));
            L.inPoint = T(i); L.outPoint = T(i + 1);
            try { L.audioEnabled = false; } catch (e) {}
            L.motionBlur = true;
        }
        var it = app.project.renderQueue.items.add(rc);
        it.outputModule(1).applyTemplate("Lossless");
        try { it.outputModule(1).setSettings({ "Output Audio": "Off" }); } catch (e) { warn("audio off " + e); }
        it.outputModule(1).file = new File(file);
        return it;
    }

    function writeLog() {
        try { var lf = new File(LOG_PATH); lf.encoding = "UTF-8"; lf.open("w"); lf.write(log.join("\n")); lf.close(); } catch (e) {}
    }

    var t0 = new Date().getTime();
    if (!HEADLESS) app.beginUndoGroup("CONCERT All Artists Lineup 3D");
    var main = null;
    try {
        app.beginSuppressDialogs();
        if (HEADLESS) { try { app.project.bitsPerChannel = 16; } catch (e) {} }
        main = build();
        note("built in " + ((new Date().getTime() - t0) / 1000) + " s");
        if (HEADLESS) {
            var save = $.getenv("CONCERT_SAVE");
            if (save) { app.project.save(new File(save)); note("saved " + save); }
            var sheetFrames = $.getenv("CONCERT_SHEET"), sheetOut = $.getenv("CONCERT_SHEET_OUT");
            if (sheetFrames && sheetOut) {
                var fl = sheetFrames.split(","), fr = [];
                for (var i = 0; i < fl.length; i++) fr.push(parseInt(fl[i], 10));
                reviewSheet(main, fr, sheetOut);
            }
            var frameList = $.getenv("CONCERT_FRAMES"), frameOut = $.getenv("CONCERT_FRAMES_OUT");
            if (frameList && frameOut) reviewFrames(main, frameList.split(","), frameOut);
            var masterOut = $.getenv("CONCERT_MASTER_OUT");
            if (masterOut) {
                var mq = app.project.renderQueue.items.add(main);
                try { mq.applyTemplate("Best Settings"); } catch (e) { warn("best " + e); }
                try { mq.setSettings({ "Resolution": [1, 1], "Quality": "Best", "Motion Blur": "On for Checked Layers" }); } catch (e) { warn("master rs " + e); }
                var om = mq.outputModule(1), tpls = om.templates, pick = null;
                note("output templates: " + tpls.join(" | "));
                var want = ["High Quality", "Apple ProRes 422 HQ", "Lossless"];
                for (var wi = 0; wi < want.length && !pick; wi++) for (var ti = 0; ti < tpls.length; ti++) if (tpls[ti] === want[wi]) { pick = tpls[ti]; break; }
                om.applyTemplate(pick || "Lossless");
                note("master template: " + (pick || "Lossless"));
                try { om.setSettings({ "Output Audio": "Off" }); } catch (e) { warn("master audio off " + e); }
                om.file = new File(masterOut);
            }
            var prevOut = $.getenv("CONCERT_PREVIEW_OUT");
            if (prevOut) {
                var rqi = app.project.renderQueue.items.add(main);
                try { rqi.applyTemplate("Best Settings"); } catch (e) { warn("rs template " + e); }
                try { rqi.setSettings({ "Resolution": [2, 2] }); } catch (e) { warn("half res " + e); }
                try { rqi.outputModule(1).applyTemplate("H.264 - Match Render Settings - 15 Mbps"); } catch (e) { warn("h264 " + e); }
                try { rqi.outputModule(1).setSettings({ "Output Audio": "Off" }); } catch (e) { warn("preview audio off " + e); }
                rqi.outputModule(1).file = new File(prevOut);
            }
            writeLog();
            if (app.project.renderQueue.numItems > 0) {
                var r0 = new Date().getTime();
                app.project.renderQueue.render();
                note("rendered " + app.project.renderQueue.numItems + " item(s) in " + ((new Date().getTime() - r0) / 1000) + " s");
            }
        } else {
            main.openInViewer();
        }
    } catch (err) {
        note("ERROR [" + stage + "] " + err.toString() + " (line " + err.line + ")");
        if (!HEADLESS) alert("CONCERT lineup build failed:\n" + err.toString() + "\nline " + err.line);
    } finally {
        app.endSuppressDialogs(false);
        if (!HEADLESS) app.endUndoGroup();
    }
    note("done in " + ((new Date().getTime() - t0) / 1000) + " s");
    writeLog();
    if (HEADLESS) app.quit();
})();
