/*
    CONCERT - 3D Artist Reveal builder (Concert 5.0 artist reveal template)

    For every artist in ARTISTS it builds, in the folder "CONCERT 3D Reveal - <NAME>":
      "CONCERT - <NAME> 3D Reveal"  the 10 s animation out of the ADV KV layers
      "CONCERT - <NAME> FINAL"      that animation + the artist's song (from its chorus)
                                + a 2.5 s "SCAN TO BUY TICKETS" QR end card (12.5 s)
    BUILD_REVEAL / BUILD_FINAL pick which comps get (re)built; a reveal that is not
    listed is never touched (JAMES is the approved template).
      - 1080x1350, 24 fps, 10 s (240 frames), Classic 3D
      - every KV element split onto its own 3D plane at a different depth,
        scale-compensated so the last shot lands exactly on the original KV
      - one-node camera that only travels (no 3D rotation anywhere), with
        depth of field; focus follows the "FOCUS PULL" null
      - every keyframe sits on a 30-frame grid: 0, 30, 60 ... 240
        (fast hits - flicker, flashes, lightning, shake - are expression driven)
      - camera shake is Sapphire S_Shake (handheld + impact) on "FX Camera Shake",
        amplitudes driven by the sliders on "CONCERT CONTROLS"

    Keyframe technique
      - Every keyframed curve uses the Flow graph cubic-bezier(0.40, 0.00, 0.00, 1.00):
        outgoing influence 40 %, incoming influence 100 %, both at speed 0.
      - Every movement lives on its own 3D null, trimmed to the span of its keys.
        A move is three keys: start -> +30 f (93 % of the travel, still moving)
        -> +60 f (the remaining tail, easing out). The tail of one move overlaps
        the start of the next, so the motion keeps flowing instead of stopping.
      - The camera hangs off a chain of CAM nulls; each layer that moves is
        parented to its MOVE null.

    Shot plan
      f0   -> f30   CONCERT mnemonic: five slices fly in, power on one by one, lock with
                    light rays + sparks at f18; Taaga Man / Presents rise
      f30  -> f60   camera pulls out, Carpe Diem / In The Zone fly in
      f60  -> f90   travel down to the artist, the artist logo swoops in with lightning
      f90  -> f120  push in on the artist, stage lights stutter then hit at f112
      f120 -> f150  slow drift on the artist
      f150 -> f180  pull out to the full composition, partner logos slide in
      f180 -> f240  final settle with a slow push

    Re-running replaces everything it built before. One Ctrl+Z undoes a run.
*/
(function () {
    // ---------------------------------------------------------------- config
    var FPS = 24;
    var DUR_FRAMES = 240;
    var CW = 1080, CH = 1350, CX = 540, CY = 675;
    var ZOOM = 1500;                      // camera zoom; a layer at z=0 shows at 100%
    // ---------------------------------------------------------------- artists
    // Pixel boxes are on the 1080x1350 KV: [left, top, right, bottom].
    //   comp      the artist's precomp in the ADV KV project
    //   logo      name-logo layer(s) inside it, bottom to top (all swoop in together)
    //   box       bounds of the logo
    //   photos    photo layers, bottom to top (dim until the stage lights hit)
    //   shade     dark gradient over the photo's lower half ("" if none)
    //   focus     KV point the close-up centres on; closeup = camera distance (bands need more)
    //   song      part of the song's file name in "artist motion/audio"
    //   songStart seconds into the song that play on frame 0 (start of its chorus)
    //   cleanup   optional { photo layer: [[x0, y0, x1, y1], ...] } stray cut-out scraps to mask away
    var ARTISTS = [
        { name: "JAMES", comp: "JAMES", logo: ["James"], box: [355, 1066, 745, 1202],
          photos: ["artist-photo copy", "artist-photo"],
          shade: "Layer 14", focus: [575, 800], closeup: 667, song: "mira bai", songStart: 60.5,
          cleanup: { "artist-photo": [[284, 826, 318, 867]] } },
        { name: "WARFAZE", comp: "Warfaze", logo: ["Color Fill 9"], box: [244, 1012, 855, 1223],
          photos: ["Seven-member band with guitar cutout copy", "Seven-member band with guitar cutout"],
          shade: "", focus: [560, 790], closeup: 900, song: "hariye tomake", songStart: 61.92 },
        { name: "AURTHOHIN", comp: "AURTHOHIN", logo: ["Aurthohin logo"], box: [214, 974, 923, 1121],
          photos: ["WhatsApp Image 2026-10-13 at 10.57.21 AM-Photoroom"],
          shade: "Layer 12", focus: [590, 810], closeup: 850, song: "aushomapto", songStart: 60.58 },
        { name: "SHUNNO", comp: "Shunno", logo: ["Picsart_25-08-09_12-01-50-972"], box: [224, 872, 939, 1221],
          photos: ["IBRH3092-Photoroom"],
          shade: "Layer 13", focus: [565, 810], closeup: 800, song: "shoto asha", songStart: 42.08 },
        { name: "ARK", comp: "Ark", logo: ["Color Fill 2"], box: [148, 1010, 975, 1134],
          photos: ["WhatsApp Image 2026-10-13 at 10.57.25 AM-Photoroom"],
          shade: "Layer 16 copy", focus: [578, 820], closeup: 900, song: "eto kosto keno", songStart: 45.38 },
        { name: "AK RAHUL", comp: "AK ", logo: ["Layer 11", "Layer 11 copy"], box: [222, 964, 883, 1262],
          photos: ["DSC01243-Photoroom"],
          shade: "Layer 15", focus: [562, 830], closeup: 820, song: "fried chicken", songStart: 25.75 },
        { name: "ONI HASAN", comp: "Oni Hasan", logo: ["Color Fill 1"], box: [284, 1078, 827, 1254],
          photos: ["Color Fill 7", "Guitarist with white electric guitar copy", "Guitarist with white electric guitar"],
          shade: "", focus: [660, 790], closeup: 700, song: "shrine revisited", songStart: 199.75 }
    ];
    var BUILD_REVEAL = ["WARFAZE", "AURTHOHIN", "SHUNNO", "ARK", "AK RAHUL", "ONI HASAN"];
    var BUILD_FINAL = ["JAMES", "WARFAZE", "AURTHOHIN", "SHUNNO", "ARK", "AK RAHUL", "ONI HASAN"];
    // a wrapper can narrow one run: $.global.CONCERT_ONLY = { "reveal": [...], "finals": [...] }
    // ("final" is a reserved word in ExtendScript, so the key is "finals")
    if ($.global.CONCERT_ONLY) {
        BUILD_REVEAL = $.global.CONCERT_ONLY["reveal"] || [];
        BUILD_FINAL = $.global.CONCERT_ONLY["finals"] || [];
    }

    // end card
    var FINAL_FRAMES = 300;                               // 12.5 s: animation (240 f) + QR end card (60 f)
    var QR_FILE = new File($.fileName).parent.parent.parent.fsName + "/adobe-express-qr-code.png";
    var END_TEXT = "SCAN TO BUY TICKETS";
    var END_FONT = "CreatoDisplay-Bold";
    var END_FONT_SIZE = 58;
    var TICKET_LOGO_FILE = new File($.fileName).parent.parent.parent.fsName + "/Tickify Logo PNG/tickify-logo-Artboard 5_2@4x.png";
    var TICKET_LOGO_CENTER = [987, 453];                  // centre of the logo artwork inside that PNG
    var TICKET_LOGO_SCALE = 17.5;
    var SHARED_FOLDER = "CONCERT Shared Media";

    var ARTIST, COMP_NAME, FOLDER_NAME;                  // set per artist by useArtist()
    function useArtist(A) {
        ARTIST = A;
        COMP_NAME = "CONCERT - " + A.name + " 3D Reveal";
        FOLDER_NAME = "CONCERT 3D Reveal - " + A.name;
    }
    var LEGACY_FOLDERS = ["CONCERT 3D Reveal"];               // folder name used by earlier versions of this script
    var CONTROLS = "CONCERT CONTROLS";
    var FOCUS = "FOCUS PULL";
    var EMBER_COUNT = 55;

    // Flow graph: cubic-bezier(0.40, 0.00, 0.00, 1.00)
    var FLOW_OUT = 40;                    // outgoing influence (x1 = 0.40, y1 = 0)
    var FLOW_IN = 100;                    // incoming influence (x2 = 0.00, y2 = 1)
    var MOVE_FRAMES = 30;                 // main stroke of a move
    var TAIL_FRAMES = 30;                 // extended tail after the main stroke
    var TAIL_SHARE = 0.93;                // share of the travel done by the main stroke
    var TAIL_SPEED = 0.14;                // arrival speed at the main key, relative to the stroke's average speed

    // Frames where the expression-driven hits land (flash, shake, beam strobe, glitch).
    var HIT_LOGO = 18, HIT_ARTIST_LOGO = 70, HIT_LIGHTS = 112, HIT_REVEAL = 157;

    // CONCERT mnemonic split into slices along the gaps in the artwork (KV px), each
    // with the offset it flies in from and the frame it starts powering on.
    var RR_SRC = ["Main Logo", "Red Concert No Limits Logo (1)"];
    var RR_AX = 561, RR_AY = 345;                       // centre of the mnemonic on the KV
    var RR_SLICES = [
        ["Top Chain", [[360, 170], [750, 170], [750, 229], [360, 229]], [0, -150, -120], 12],
        ["Rock And Rhythm", [[360, 229], [750, 229], [750, 324], [650, 324], [640, 316], [590, 312], [530, 305], [452, 305], [440, 324], [360, 324]], [-380, 0, 120], 6],
        ["Gear 5.0", [[360, 324], [440, 324], [452, 305], [530, 305], [590, 312], [640, 316], [650, 324], [750, 324], [750, 362], [468, 362], [466, 382], [360, 382]], [380, 0, -120], 10],
        ["No Limits", [[360, 382], [466, 382], [468, 362], [750, 362], [750, 520], [672, 520], [672, 442], [455, 442], [455, 520], [360, 520]], [-380, 0, 60], 8],
        ["In The Zone", [[455, 442], [672, 442], [672, 520], [455, 520]], [0, 150, -150], 14]
    ];
    var SLICE_SHARE = 0.985;                              // slices land almost fully on the main key so the logo locks
    var RR_BUILD = false;                                 // false: mnemonic on screen as designed from frame 0
                                                          // true: the five-slice build-in with rays + sparks

    var FD = 1 / FPS;
    var log = [];
    var comp, folder;
    var stage = "setup";
    var SONG_DIR = new File($.fileName).parent.parent.fsName + "/audio";
    var rig = [];                         // every null built, moved to the top of the stack at the end

    function T(f) { return f * FD; }

    // Every step is appended to CONCERT_progress.txt as it starts, so if After Effects
    // goes down mid-build the last line says where.
    var PROGRESS = new File(new File($.fileName).parent.fsName + "/CONCERT_progress.txt");
    function setStage(name) {
        stage = name;
        try {
            PROGRESS.open("a");
            PROGRESS.writeln((ARTIST ? ARTIST.name : "-") + " | " + name);
            PROGRESS.close();
        } catch (e) {}
    }
    var OPEN_VIEWER = !$.global.CONCERT_ONLY;                 // batch runs never open viewers (each one renders a frame)
    function warn(msg) { log.push("WARN " + msg); }

    // ---------------------------------------------------------------- project lookups
    function findComp(name) {
        for (var i = 1; i <= app.project.numItems; i++) {
            var it = app.project.item(i);
            if (it instanceof CompItem && it.name === name) return it;
        }
        throw new Error("Comp not found: " + name);
    }

    function findLayer(c, name) {
        var fallback = null;
        for (var i = 1; i <= c.numLayers; i++) {
            var l = c.layer(i);
            if (l.name !== name) continue;
            if (l.enabled) return l;
            if (!fallback) fallback = l;
        }
        if (fallback) return fallback;
        throw new Error("Layer '" + name + "' not found in comp '" + c.name + "'");
    }

    // Copies a KV layer into the new comp (lands on top of the stack) and renames it.
    function copyLayer(compName, layerName, newName) {
        var src = findLayer(findComp(compName), layerName);
        src.copyToComp(comp);
        var l = comp.layer(1);
        if (l.name !== src.name) {
            for (var i = 1; i <= comp.numLayers; i++) {
                if (comp.layer(i).name === src.name) { l = comp.layer(i); break; }
            }
        }
        l.name = newName;
        l.enabled = true;
        return l;
    }

    // ---------------------------------------------------------------- transform helpers
    function tr(l, mn) {
        var p = l.property("ADBE Transform Group").property(mn);
        // Some KV layers come in with Position split into X/Y/Z, which hides "Position".
        if (mn === "ADBE Position" && p.dimensionsSeparated) p.dimensionsSeparated = false;
        return p;
    }

    function kAt(z) { return (ZOOM + z) / ZOOM; }

    // World position of KV point (ax, ay) on a plane at depth z that is scaled by kAt(z).
    function wpos(ax, ay, z, kz) {
        var k = (kz === undefined) ? kAt(z) : kAt(kz);
        return [CX + (ax - CX) * k, CY + (ay - CY) * k, z];
    }

    // Puts a layer on a 3D plane at depth z, scale-compensated so it projects
    // onto its original KV position when the camera sits at [540, 675, -ZOOM].
    function place3D(l, z, ax, ay) {
        if (ax === undefined) { ax = CX; ay = CY; }
        var k = kAt(z);
        l.threeDLayer = true;
        tr(l, "ADBE Anchor Point").setValue([ax, ay, 0]);
        tr(l, "ADBE Position").setValue(wpos(ax, ay, z));
        tr(l, "ADBE Scale").setValue([100 * k, 100 * k, 100 * k]);
        l.motionBlur = true;
        return l;
    }

    // Procedural plane (fog, lightning) centred on the KV, oversized by `over` so its
    // borders stay outside every camera view.
    function placeOverscan(l, z, over) {
        var k = kAt(z) * over;
        l.threeDLayer = true;
        tr(l, "ADBE Anchor Point").setValue([l.width / 2, l.height / 2, 0]);
        tr(l, "ADBE Position").setValue([CX, CY, z]);
        tr(l, "ADBE Scale").setValue([100 * k, 100 * k, 100 * k]);
        l.motionBlur = true;
        return l;
    }

    // Mirrors a KV raster past its own borders so the camera never finds an edge;
    // pixels inside the original frame are unchanged.
    function extendEdges(l, wPct, hPct) {
        var fx = addFx(l, "ADBE Tile", "Edge Extend");
        setP(fx, "Output Width", wPct);
        setP(fx, "Output Height", hPct);
        setP(fx, "Mirror Edges", 1);
        return fx;
    }

    // ---------------------------------------------------------------- keyframe helpers
    function setKeys(prop, list) {
        for (var i = 0; i < list.length; i++) prop.setValueAtTime(T(list[i][0]), list[i][1]);
    }

    function dims(prop) {
        var vt = prop.propertyValueType;
        if (vt === PropertyValueType.TwoD) return 2;
        if (vt === PropertyValueType.ThreeD) return 3;
        return 1;
    }

    function isSpatial(prop) {
        var vt = prop.propertyValueType;
        return vt === PropertyValueType.TwoD_SPATIAL || vt === PropertyValueType.ThreeD_SPATIAL;
    }

    function keyAt(prop, f) { return prop.nearestKeyIndex(T(f)); }

    // Temporal ease on key index k. Speeds in units/sec, influences in %.
    function setEase(prop, k, inSpd, inInf, outSpd, outInf) {
        var n = dims(prop), ein = [], eout = [];
        function at(spd, i) {                       // per-axis speeds; axes not given (e.g. scale Z) get 0
            if (!(spd instanceof Array)) return spd;
            return spd[i] === undefined ? 0 : spd[i];
        }
        for (var i = 0; i < n; i++) {
            ein.push(new KeyframeEase(at(inSpd, i), inInf));
            eout.push(new KeyframeEase(at(outSpd, i), outInf));
        }
        prop.setInterpolationTypeAtKey(k, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
        prop.setTemporalEaseAtKey(k, ein, eout);
    }

    function straightPath(prop) {
        if (!isSpatial(prop)) return;
        var zero = dims3(prop) ? [0, 0, 0] : [0, 0];
        for (var k = 1; k <= prop.numKeys; k++) prop.setSpatialTangentsAtKey(k, zero, zero);
    }

    function dims3(prop) { return prop.propertyValueType === PropertyValueType.ThreeD_SPATIAL; }

    // Flow graph between every pair of neighbouring keys.
    function flowAll(prop) {
        for (var k = 1; k <= prop.numKeys; k++) setEase(prop, k, 0, FLOW_IN, 0, FLOW_OUT);
        straightPath(prop);
    }

    function flowKeys(prop, list) {
        setKeys(prop, list);
        flowAll(prop);
    }

    function holdOutAt(prop, f) {
        var k = keyAt(prop, f);
        prop.setInterpolationTypeAtKey(k, prop.keyInInterpolationType(k), KeyframeInterpolationType.HOLD);
    }

    function lerp(a, b, t) {
        if (typeof a === "number") return a + (b - a) * t;
        var r = [];
        for (var i = 0; i < a.length; i++) r.push(a[i] + (b[i] - a[i]) * t);
        return r;
    }

    // Signed change for 1D values, path length for arrays.
    function span(a, b) {
        if (typeof a === "number") return b - a;
        var s = 0;
        for (var i = 0; i < a.length; i++) s += (b[i] - a[i]) * (b[i] - a[i]);
        return Math.sqrt(s);
    }

    // One movement: Flow-graph stroke over MOVE_FRAMES that arrives still moving at
    // TAIL_SHARE of the travel, then an extended tail over TAIL_FRAMES that carries
    // the same speed on and eases out - so the move flows instead of stopping dead.
    function flowMove(prop, f0, v0, v1, share) {
        var f1 = f0 + MOVE_FRAMES, f2 = f1 + TAIL_FRAMES;
        var vm = lerp(v0, v1, share || TAIL_SHARE);
        setKeys(prop, [[f0, v0], [f1, vm], [f2, v1]]);
        var spd;
        if (typeof v0 !== "number" && !isSpatial(prop)) {       // e.g. scale: one speed per dimension
            spd = [];
            for (var d = 0; d < v0.length; d++) spd.push(TAIL_SPEED * (vm[d] - v0[d]) / T(MOVE_FRAMES));
        } else {
            spd = TAIL_SPEED * span(v0, vm) / T(MOVE_FRAMES);
        }
        var k0 = keyAt(prop, f0), k1 = keyAt(prop, f1), k2 = keyAt(prop, f2);
        setEase(prop, k0, 0, 33, 0, FLOW_OUT);
        prop.setTemporalContinuousAtKey(k1, true);
        setEase(prop, k1, spd, 95, spd, 33);
        setEase(prop, k2, 0, 66, 0, 33);
        straightPath(prop);
    }

    function trimTo(l, f0, f1) {
        l.inPoint = T(f0);
        l.outPoint = T(f1);
    }

    // A 3D null that carries one movement as a position offset, trimmed to its keys.
    function moveNull(name, f0, from, to, share) {
        var nl = comp.layers.addNull();
        nl.name = name;
        nl.threeDLayer = true;
        nl.label = 2;
        try { nl.source.parentFolder = folder; } catch (e) {}
        tr(nl, "ADBE Anchor Point").setValue([0, 0, 0]);
        flowMove(tr(nl, "ADBE Position"), f0, from, to, share);
        trimTo(nl, f0, f0 + MOVE_FRAMES + TAIL_FRAMES);
        rig.push(nl);
        return nl;
    }

    function attach(layers, parent) {
        for (var i = 0; i < layers.length; i++) layers[i].setParentWithJump(parent);
    }

    // ---------------------------------------------------------------- effect helpers
    function addFx(l, matchName, name) {
        var fx = l.property("ADBE Effect Parade").addProperty(matchName);
        if (name) fx.name = name;
        return fx;
    }

    function fxParam(fx, pname) {
        try { return fx.property(pname); } catch (e) { return null; }
    }

    function setP(fx, pname, val) {
        var p = fxParam(fx, pname);
        if (!p) { warn(stage + ": no param '" + pname + "'"); return; }
        try { p.setValue(val); }
        catch (e) { warn(stage + ": set '" + pname + "' failed: " + e.toString()); }
    }

    function exprP(fx, pname, ex) {
        var p = fxParam(fx, pname);
        if (!p) { warn(stage + ": no param '" + pname + "'"); return; }
        try { p.expression = ex; }
        catch (e) { warn(stage + ": expression on '" + pname + "' failed: " + e.toString()); }
    }

    function addSlider(l, name, val) {
        var fx = addFx(l, "ADBE Slider Control", name);
        fx.property(1).setValue(val);
        return fx;
    }

    function addMask(l, shape, feather, inverted) {
        var m = l.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
        m.property("ADBE Mask Shape").setValue(shape);
        m.property("ADBE Mask Feather").setValue([feather, feather]);
        m.inverted = !!inverted;
        return m;
    }

    function polyShape(pts) {
        var s = new Shape();
        s.vertices = pts;
        s.closed = true;
        return s;
    }

    function ellipseShape(cx, cy, rx, ry) {
        var k = 0.5523, s = new Shape();
        s.vertices = [[cx, cy - ry], [cx + rx, cy], [cx, cy + ry], [cx - rx, cy]];
        s.inTangents = [[-rx * k, 0], [0, -ry * k], [rx * k, 0], [0, ry * k]];
        s.outTangents = [[rx * k, 0], [0, ry * k], [-rx * k, 0], [0, -ry * k]];
        s.closed = true;
        return s;
    }

    function solid(name, color, w, h) {
        var l = comp.layers.addSolid(color, name, w || CW, h || CH, 1, comp.duration);
        try { l.source.parentFolder = folder; } catch (e) {}
        return l;
    }

    // Seeded PRNG so every rebuild places the embers the same way.
    var seed = 20261015;
    function rnd(a, b) {
        seed = (seed * 1103515245 + 12345) % 2147483648;
        return a + (seed / 2147483648) * (b - a);
    }

    function lines() { return Array.prototype.join.call(arguments, "\n"); }

    function sharedFolder() {
        for (var i = 1; i <= app.project.numItems; i++) {
            var it = app.project.item(i);
            if (it instanceof FolderItem && it.name === SHARED_FOLDER) return it;
        }
        return app.project.items.addFolder(SHARED_FOLDER);
    }

    // Imports a file once per project; later builds reuse the same footage item.
    function importOnce(file) {
        for (var i = 1; i <= app.project.numItems; i++) {
            var it = app.project.item(i);
            if (it instanceof FootageItem && it.file && it.file.fsName === file.fsName) return it;
        }
        var item = app.project.importFile(new ImportOptions(file));
        item.parentFolder = sharedFolder();
        return item;
    }

    function findFootage(name) {
        for (var i = 1; i <= app.project.numItems; i++) {
            var it = app.project.item(i);
            if (it instanceof FootageItem && it.name === name) return it;
        }
        return null;
    }

    function findSong(key) {
        var fo = new Folder(SONG_DIR);
        if (!key || !fo.exists) return null;
        var files = fo.getFiles(), k = key.toLowerCase();
        for (var i = 0; i < files.length; i++) {
            var fl = files[i], nm = decodeURI(fl.name).toLowerCase();
            if (fl instanceof File && /\.(mp3|wav|m4a|aac|aif|aiff|flac)$/.test(nm) && nm.indexOf(k) >= 0) return fl;
        }
        return null;
    }

    // Shared expression snippets. `f` is the (sub-)frame number; hit() is a
    // decaying spike that starts on frame h with peak p and decay d frames.
    var F = "var f = time / thisComp.frameDuration;";
    var HIT = "function hit(h, p, d) { return f >= h ? p * Math.exp(-(f - h) / d) : 0; }";
    function hits(p0, p1, p2, p3, d) {
        if (!RR_BUILD) p0 = 0;                            // no lock hit when the mnemonic isn't built in
        return "hit(" + HIT_LOGO + ", " + p0 + ", " + d + ") + hit(" + HIT_ARTIST_LOGO + ", " + p1 + ", " + d +
            ") + hit(" + HIT_LIGHTS + ", " + p2 + ", " + d + ") + hit(" + HIT_REVEAL + ", " + p3 + ", " + d + ")";
    }

    // ================================================================ build
    function build() {
        // free RAM / disk-cache frames from earlier runs so repeated rebuilds don't pile up memory
        try { app.purge(PurgeTarget.ALL_CACHES); } catch (e) { warn("purge: " + e); }

        // --- clean previous run
        for (var i = app.project.numItems; i >= 1; i--) {
            var it = app.project.item(i);
            if (!(it instanceof FolderItem)) continue;
            var legacy = false;
            for (var lg = 0; lg < LEGACY_FOLDERS.length; lg++) if (it.name === LEGACY_FOLDERS[lg]) legacy = true;
            if (it.name === FOLDER_NAME || legacy) it.remove();
        }
        folder = app.project.items.addFolder(FOLDER_NAME);

        comp = app.project.items.addComp(COMP_NAME, CW, CH, 1, DUR_FRAMES * FD, FPS);
        comp.parentFolder = folder;
        comp.bgColor = [0, 0, 0];
        try { comp.renderer = "ADBE Advanced 3d"; } catch (e) { warn("renderer: " + e); }
        comp.motionBlur = true;
        comp.shutterAngle = 180;
        comp.shutterPhase = -90;
        comp.motionBlurSamplesPerFrame = 8;               // half the default: lighter renders, still smooth
        comp.motionBlurAdaptiveSampleLimit = 64;
        comp.hideShyLayers = true;

        var l, fx, p, n, mv;

        // ------------------------------------------------ 2D backdrop (static fills)
        setStage("2D backdrop (static fills)");
        copyLayer("ADV KV", "Background", "KV Background");
        copyLayer("Slide 3", "Color Fill 1", "KV Fill Black");
        copyLayer("Slide 3", "Color Fill 6", "KV Fill Navy");

        // ------------------------------------------------ far: stage illustration
        setStage("far: stage illustration");
        l = copyLayer("Slide 3", "Layer 1", "KV Stage Art");
        place3D(l, 1500);
        // no edge extension needed: the travel-only camera can only see past its bottom, which is transparent

        // ------------------------------------------------ stage light beams (sweep in Z only)
        setStage("stage light beams");
        var beams = [
            // KV x of source, base angle, sweep amp, speed, phase, colour, base opacity
            [110, -24, 14, 0.62, 0.0, [1.0, 0.16, 0.2], 9],
            [330, -9, 12, 0.85, 1.7, [0.32, 0.5, 1.0], 10],
            [560, 0, 10, 0.55, 3.1, [0.85, 0.9, 1.0], 6],
            [780, 9, 12, 0.92, 4.4, [0.32, 0.5, 1.0], 10],
            [980, 24, 14, 0.70, 5.6, [1.0, 0.16, 0.2], 9]
        ];
        for (n = 0; n < beams.length; n++) {
            var b = beams[n], BZ = 1100, bk = kAt(BZ);
            l = solid("FX Beam " + (n + 1), [1, 1, 1], 260, 2400);
            l.blendingMode = BlendingMode.ADD;
            l.label = 11;
            addMask(l, polyShape([[118, 0], [142, 0], [215, 2400], [45, 2400]]), 30, false);
            fx = addFx(l, "ADBE Ramp");
            setP(fx, "Start of Ramp", [130, 0]);
            setP(fx, "Start Color", [b[5][0], b[5][1], b[5][2], 1]);
            setP(fx, "End of Ramp", [130, 2300]);
            setP(fx, "End Color", [0, 0, 0, 1]);
            fx = addFx(l, "ADBE Box Blur2");
            setP(fx, "Blur Radius", 10);
            l.threeDLayer = true;
            tr(l, "ADBE Anchor Point").setValue([130, 0, 0]);
            tr(l, "ADBE Position").setValue(wpos(b[0], -80, BZ));
            tr(l, "ADBE Scale").setValue([100 * bk, 100 * bk, 100 * bk]);
            tr(l, "ADBE Rotate Z").expression = b[1] + " + " + b[2] + " * Math.sin(time * " + b[3] + " + " + b[4] + ");";
            tr(l, "ADBE Opacity").expression = lines(F, HIT,
                b[6] + " + 3 * noise(time * 2.5 + index) + " + hits(12, 18, 16, 18, 6) + ";");
        }

        // ------------------------------------------------ back haze
        setStage("back haze");
        l = solid("FX Fog Back", [0, 0, 0]);
        l.blendingMode = BlendingMode.SCREEN;
        l.label = 14;
        addMask(l, polyShape([[170, 550], [910, 550], [910, 1190], [170, 1190]]), 300, false);
        fx = addFx(l, "ADBE Fractal Noise");
        setP(fx, "Contrast", 150);
        setP(fx, "Brightness", -32);
        setP(fx, "Scale", 520);
        setP(fx, "Complexity", 5);
        exprP(fx, "Offset Turbulence", "value + [time * 35, -time * 8];");
        exprP(fx, "Evolution", "time * 50;");
        fx = addFx(l, "ADBE Tint");
        setP(fx, "Map Black To", [0, 0, 0, 1]);
        setP(fx, "Map White To", [0.28, 0.42, 1, 1]);
        placeOverscan(l, 850, 1.8);
        tr(l, "ADBE Opacity").setValue(28);

        // ------------------------------------------------ crowd
        setStage("crowd");
        l = copyLayer("Slide 3", "Layer 7 copy", "KV Crowd");
        place3D(l, 650);
        // soft bottom so the crowd never ends on a hard line (the camera never sees past its sides)
        addMask(l, polyShape([[-300, -300], [1380, -300], [1380, 1300], [-300, 1300]]), 60, false);

        // ------------------------------------------------ spotlight onto the artist
        setStage("spotlight onto the artist");
        var SZ = 60, sk = kAt(SZ);           // just behind the artist (z -100) and the mnemonic (z 0)
        l = solid("FX Spotlight Artist", [1, 1, 1], 600, 1500);
        l.blendingMode = BlendingMode.ADD;
        l.label = 11;
        addMask(l, polyShape([[265, 0], [335, 0], [600, 1500], [0, 1500]]), 40, false);
        fx = addFx(l, "ADBE Ramp");
        setP(fx, "Start of Ramp", [300, 0]);
        setP(fx, "Start Color", [1, 0.9, 0.75, 1]);
        setP(fx, "End of Ramp", [300, 1450]);
        setP(fx, "End Color", [0, 0, 0, 1]);
        fx = addFx(l, "ADBE Box Blur2");
        setP(fx, "Blur Radius", 14);
        l.threeDLayer = true;
        tr(l, "ADBE Anchor Point").setValue([300, 0, 0]);
        tr(l, "ADBE Position").setValue(wpos(560, -60, SZ));
        tr(l, "ADBE Scale").setValue([100 * sk, 100 * sk, 100 * sk]);
        tr(l, "ADBE Rotate Z").setValue(-3);
        tr(l, "ADBE Opacity").expression = lines(F,
            "var o = 0;",
            "if (f >= " + (HIT_LIGHTS - 8) + " && f < " + HIT_LIGHTS + ") { seedRandom(Math.floor(f) + 5, true); o = random() < 0.45 ? 18 : 0; }",
            "else if (f >= " + HIT_LIGHTS + ") o = 18 + 12 * Math.exp(-(f - " + HIT_LIGHTS + ") / 5) + 3 * noise(time * 6);",
            "o;");
        l.motionBlur = true;

        // ------------------------------------------------ artist photo (dim until the lights hit)
        setStage("artist photo (dim until the lights hit)");
        // The artist sits in front of the mnemonic plane so the opening close-up
        // pushes him down out of frame instead of stacking him under the logo.
        var AZ = -100;
        var EXPOSE = lines(F,
            "var e;",
            "if (f < " + (HIT_LIGHTS - 8) + ") e = -3.6;",
            "else if (f < " + HIT_LIGHTS + ") { seedRandom(Math.floor(f) + 5, true); e = random() < 0.45 ? -0.8 : -3.6; }",
            "else e = 0.2 * Math.exp(-(f - " + HIT_LIGHTS + ") / 5);",
            "e;");
        var photoLayers = [];
        for (n = 0; n < ARTIST.photos.length; n++) {
            l = copyLayer(ARTIST.comp, ARTIST.photos[n], "ART " + ARTIST.name + " Photo " + (n + 1));
            var scraps = ARTIST.cleanup ? ARTIST.cleanup[ARTIST.photos[n]] : null;
            for (var sc = 0; scraps && sc < scraps.length; sc++) {
                var r = scraps[sc];
                var cm = addMask(l, polyShape([[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]), 2, false);
                cm.name = "Cutout Cleanup";
                cm.maskMode = MaskMode.SUBTRACT;
            }
            place3D(l, AZ);
            fx = addFx(l, "ADBE Exposure2", "Stage Light");
            exprP(fx, "Exposure", EXPOSE);
            setP(fx, "ADBE Exposure2-0022", 1);    // bypass linear light so stops darken for real
            photoLayers.push(l);
        }
        mv = moveNull("MOVE " + ARTIST.name + " Photo Push", 90, [0, 0, 40], [0, 0, 0]);
        attach(photoLayers, mv);

        if (ARTIST.shade) {
            l = copyLayer(ARTIST.comp, ARTIST.shade, "ART Dark Gradient");
            place3D(l, AZ - 30);
            extendEdges(l, 100, 130);                 // the logo shot looks ~11 % past its bottom edge
        }

        // ------------------------------------------------ embers / dust (bokeh through the DOF)
        setStage("embers / dust (bokeh through the DOF)");
        var EMBER_COLORS = [[1, 0.45, 0.12], [1, 0.25, 0.1], [1, 0.82, 0.55], [1, 0.45, 0.12], [0.6, 0.75, 1]];
        for (n = 1; n <= EMBER_COUNT; n++) {
            l = comp.layers.addShape();
            l.name = "FX Ember " + (n < 10 ? "0" : "") + n;
            l.shy = true;
            l.label = 2;
            var root = l.property("ADBE Root Vectors Group");
            root.addProperty("ADBE Vector Group");
            root.property(1).property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Ellipse");
            root.property(1).property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Fill");
            var d = rnd(3, 8.5);
            var col = EMBER_COLORS[Math.floor(rnd(0, EMBER_COLORS.length - 0.001))];
            root.property(1).property("ADBE Vectors Group").property(1).property("ADBE Vector Ellipse Size").setValue([d, d]);
            root.property(1).property("ADBE Vectors Group").property(2).property("ADBE Vector Fill Color").setValue([col[0], col[1], col[2], 1]);
            l.threeDLayer = true;
            l.motionBlur = true;
            tr(l, "ADBE Position").setValue([rnd(-220, 1300), rnd(-250, 1600), rnd(-120, 1900)]);
            tr(l, "ADBE Position").expression = lines(
                "seedRandom(index, true);",
                "var sp = random(18, 55);",
                "var range = 1900;",
                "var y = value[1] - ((time * sp) % range);",
                "if (y < -300) y += range;",
                "[value[0] + noise(time * 0.5 + index * 3.1) * 35, y, value[2] + noise(time * 0.4 + index) * 40];");
            tr(l, "ADBE Opacity").expression = lines(
                "seedRandom(index, true);",
                "var b = random(35, 95);",
                "b * (0.55 + 0.45 * noise(time * random(1.5, 5) + index));");
        }

        // ------------------------------------------------ CONCERT mnemonic
        // thin sheen across the logo: once in the opening, again on the final reveal
        function sheen(layer, keys, holdFrame) {
            var sfx = addFx(layer, "CC Light Sweep", "Sheen");
            setP(sfx, "Direction", 25);
            setP(sfx, "Width", 28);
            setP(sfx, "Sweep Intensity", 38);
            setP(sfx, "Edge Intensity", 60);
            setP(sfx, "Light Color", [1, 0.92, 0.8, 1]);
            var c = sfx.property("Center");
            if (c) {
                flowKeys(c, keys);
                holdOutAt(c, holdFrame);
            }
        }

        if (!RR_BUILD) {
            setStage("CONCERT mnemonic");
            l = copyLayer(RR_SRC[0], RR_SRC[1], "KV CONCERT Mnemonic");
            place3D(l, 0, RR_AX, RR_AY);
            l.label = 1;
            sheen(l, [[0, [330, RR_AY]], [30, [800, RR_AY]], [150, [330, RR_AY]], [180, [800, RR_AY]]], 30);
        } else {
            // slices fly in, power on one by one, lock at HIT_LOGO
            setStage("CONCERT mnemonic slices");
            for (n = 0; n < RR_SLICES.length; n++) {
                var sl = RR_SLICES[n];
                l = copyLayer(RR_SRC[0], RR_SRC[1], "KV CONCERT Slice " + (n + 1) + " " + sl[0]);
                place3D(l, 0, RR_AX, RR_AY);
                l.label = 1;
                var sm = addMask(l, polyShape(sl[1]), 0, false);
                sm.property("ADBE Mask Offset").setValue(1);          // 1 px overlap so the slices meet without a seam
                fx = addFx(l, "ADBE Turbulent Displace", "Glitch In");
                exprP(fx, "Amount", lines(F, "var on = " + sl[3] + ";",
                    "f >= on && f < on + 8 ? linear(f, on, on + 8, 70, 0) * (0.4 + Math.abs(noise(time * 35))) : 0;"));
                setP(fx, "Size", 30);
                exprP(fx, "Evolution", "time * 720;");
                sheen(l, [[30, [330, RR_AY]], [60, [800, RR_AY]], [150, [330, RR_AY]], [180, [800, RR_AY]]], 60);
                // neon-style power on: dark until its frame, a few flickers, then solid
                tr(l, "ADBE Opacity").expression = lines(F, "var on = " + sl[3] + ";", "var o = 0;",
                    "if (f >= on + 4) o = value;",
                    "else if (f >= on) { seedRandom(Math.floor(f) * 3 + " + n + ", true); o = random() < 0.55 ? value : value * 0.15; }",
                    "o;");
                mv = moveNull("MOVE CONCERT Slice " + (n + 1) + " " + sl[0], 0, sl[2], [0, 0, 0], SLICE_SHARE);
                attach([l], mv);
            }

            // light rays burst out of the logo shape when the slices lock
            l = copyLayer(RR_SRC[0], RR_SRC[1], "FX CONCERT Light Rays");
            place3D(l, 6, RR_AX, RR_AY);
            l.blendingMode = BlendingMode.ADD;
            l.label = 11;
            fx = addFx(l, "CC Light Burst 2.5", "Lock Rays");
            setP(fx, "Center", [RR_AX, RR_AY]);
            setP(fx, "Intensity", 60);
            exprP(fx, "Ray Length", lines(F, "f < " + HIT_LOGO + " ? 0 : 10 + 40 * Math.exp(-(f - " + HIT_LOGO + ") / 5);"));
            setP(fx, "Set Color", 1);
            setP(fx, "Color", [1, 0.4, 0.12, 1]);
            tr(l, "ADBE Opacity").expression = lines(F, "f < " + HIT_LOGO + " ? 0 : 55 * Math.exp(-(f - " + HIT_LOGO + ") / 5);");

            // sparks thrown off the lock (solid is 1600x1800: KV point + [260, 225] = layer point)
            l = solid("FX CONCERT Sparks", [0, 0, 0], 1600, 1800);
            l.blendingMode = BlendingMode.ADD;
            l.label = 11;
            fx = addFx(l, "CC Particle Systems II", "Lock Sparks");
            exprP(fx, "Birth Rate", lines(F, "f >= " + HIT_LOGO + " && f < " + (HIT_LOGO + 3) + " ? 1.5 : 0;"));
            setP(fx, "Longevity (sec)", 0.9);
            setP(fx, "Position", [RR_AX + 260, RR_AY + 225]);
            setP(fx, "Radius X", 120);
            setP(fx, "Radius Y", 90);
            setP(fx, "Velocity", 1.7);
            setP(fx, "Gravity", 0.35);
            setP(fx, "Resistance", 2);
            setP(fx, "Extra", 0.6);
            setP(fx, "Particle Type", 4);          // Faded Sphere: glowing sparks, streaked by motion blur
            setP(fx, "Birth Size", 0.15);
            setP(fx, "Death Size", 0.03);
            setP(fx, "Max Opacity", 1);
            setP(fx, "Birth Color", [1, 0.85, 0.45, 1]);
            setP(fx, "Death Color", [1, 0.2, 0.05, 1]);
            placeOverscan(l, -30, 1);
        }

        // ------------------------------------------------ partner lockup under the mnemonic (f30 -> f60)
        setStage("partner lockup under the mnemonic (f30 -> f60)");
        var lockup = [
            ["carpe diem copy", "KV Carpe Diem", 400, 532],
            ["in the zone copy", "KV In The Zone", 724, 528]
        ];
        var lockLayers = [];
        for (n = 0; n < lockup.length; n++) {
            var lk = lockup[n];
            l = copyLayer("Group 18", lk[0], lk[1]);
            place3D(l, -60, lk[2], lk[3]);
            flowKeys(tr(l, "ADBE Opacity"), [[30, 0], [60, 100]]);
            lockLayers.push(l);
        }
        mv = moveNull("MOVE Partners In", 30, [0, 0, -360], [0, 0, 0]);
        attach(lockLayers, mv);

        // ------------------------------------------------ Taaga Man presents (f0 -> f30)
        setStage("Taaga Man presents (f0 -> f30)");
        var heads = [["presents", "KV Presents", 562, 166], ["taaga man", "KV Taaga Man", 561, 122]];
        var HZ = -90, headLayers = [];
        for (n = 0; n < heads.length; n++) {
            var hd = heads[n];
            l = copyLayer("Main Logo", hd[0], hd[1]);
            place3D(l, HZ, hd[2], hd[3]);
            flowKeys(tr(l, "ADBE Opacity"), [[0, 0], [30, 100]]);
            headLayers.push(l);
        }
        mv = moveNull("MOVE Taaga Man In", 0, [0, 40 * kAt(HZ), -210], [0, 0, 0]);
        attach(headLayers, mv);

        // ------------------------------------------------ corner partner logos (f150 -> f180)
        setStage("corner partner logos (f150 -> f180)");
        var corners = [
            ["Agency comm@4x.png", "KV Agency", 109, 71, -170, "MOVE Agency In"],
            ["tickify-logo-Artboard 5_2@4x", "KV Tickify", 988, 70, 170, "MOVE Tickify In"]
        ];
        for (n = 0; n < corners.length; n++) {
            var cn = corners[n];
            l = copyLayer("Group 10", cn[0], cn[1]);
            place3D(l, -200, cn[2], cn[3]);
            flowKeys(tr(l, "ADBE Opacity"), [[150, 0], [180, 100]]);
            mv = moveNull(cn[5], 150, [cn[4], 0, 0], [0, 0, 0]);
            attach([l], mv);
        }

        // ------------------------------------------------ front haze (sits between camera and logos)
        setStage("front haze (sits between camera and logos)");
        l = solid("FX Fog Front", [0, 0, 0]);
        l.blendingMode = BlendingMode.SCREEN;
        l.label = 14;
        addMask(l, polyShape([[170, 170], [910, 170], [910, 1180], [170, 1180]]), 300, false);
        fx = addFx(l, "ADBE Fractal Noise");
        setP(fx, "Contrast", 140);
        setP(fx, "Brightness", -38);
        setP(fx, "Scale", 700);
        setP(fx, "Complexity", 4);
        exprP(fx, "Offset Turbulence", "value + [-time * 45, -time * 10];");
        exprP(fx, "Evolution", "time * 40;");
        fx = addFx(l, "ADBE Tint");
        setP(fx, "Map Black To", [0, 0, 0, 1]);
        setP(fx, "Map White To", [1, 0.2, 0.25, 1]);
        placeOverscan(l, -180, 1.8);
        tr(l, "ADBE Opacity").setValue(8);

        // ------------------------------------------------ lightning that strikes the artist logo
        setStage("lightning that strikes the artist logo");
        var LB = ARTIST.box, LCX = (LB[0] + LB[2]) / 2, LCY = (LB[1] + LB[3]) / 2;
        // bolts come in from both sides and strike the top of the artist logo
        var bolts = [[[-60, LB[1] - 346], [LB[0] + 75, LB[1] + 34]], [[1140, LB[1] - 406], [LB[2] - 65, LB[1] + 24]]];
        for (n = 0; n < bolts.length; n++) {
            l = solid("FX Lightning " + (n === 0 ? "L" : "R"), [0, 0, 0], 2000, 2000);
            l.blendingMode = BlendingMode.ADD;
            l.label = 9;
            fx = addFx(l, "ADBE Lightning 2");
            setP(fx, "Lightning Type", 2);
            setP(fx, "Origin", [bolts[n][0][0] + 460, bolts[n][0][1] + 325]);
            setP(fx, "ADBE Lightning 2-0003", [bolts[n][1][0] + 460, bolts[n][1][1] + 325]);   // strike target point
            setP(fx, "Core Radius", 1.6);
            setP(fx, "Glow Radius", 14);
            setP(fx, "Glow Color", [0.4, 0.6, 1, 1]);
            exprP(fx, "Conductivity State", "time * 18 + index * 3;");
            placeOverscan(l, -245, 1);
            tr(l, "ADBE Opacity").expression = lines(F,
                "var o = 0;",
                "if (f >= " + (HIT_ARTIST_LOGO - 6) + " && f < " + (HIT_ARTIST_LOGO + 8) + ") { seedRandom(Math.floor(f) * 7 + index, true); o = random() < 0.7 ? 100 : 0; }",
                "o;");
        }

        // ------------------------------------------------ artist logo: swoops in through the lightning (f60 -> f120)
        setStage("artist logo swoop");
        var WX = LCX, WY = LCY, WZ = -250;
        var logoLayers = [];
        for (n = 0; n < ARTIST.logo.length; n++) {
            l = copyLayer(ARTIST.comp, ARTIST.logo[n], "ART " + ARTIST.name + " Logo" + (ARTIST.logo.length > 1 ? " " + (n + 1) : ""));
            place3D(l, WZ, WX, WY);
            l.label = 1;
            fx = addFx(l, "ADBE Turbulent Displace", "Glitch In");
            exprP(fx, "Amount", lines(F, "f >= " + (HIT_ARTIST_LOGO - 6) + " && f < " + (HIT_ARTIST_LOGO + 12) + " ? linear(f, " +
                (HIT_ARTIST_LOGO - 6) + ", " + (HIT_ARTIST_LOGO + 12) + ", 110, 0) * (0.35 + Math.abs(noise(time * 40))) : 0;"));
            setP(fx, "Size", 35);
            exprP(fx, "Evolution", "time * 900;");
            fx = addFx(l, "CC Light Sweep", "Light Sweep");
            setP(fx, "Direction", 25);
            setP(fx, "Width", 60);
            setP(fx, "Sweep Intensity", 80);
            setP(fx, "Edge Intensity", 130);
            setP(fx, "Light Color", [0.85, 0.92, 1, 1]);
            p = fx.property("Center");
            if (p) flowKeys(p, [[90, [LB[0] - 40, WY]], [120, [LB[2] + 80, WY]]]);
            // same seed on every logo layer so they flicker on together
            tr(l, "ADBE Opacity").expression = lines(F,
                "var o = 0;",
                "if (f >= " + (HIT_ARTIST_LOGO + 2) + ") o = value;",
                "else if (f >= " + (HIT_ARTIST_LOGO - 6) + ") { seedRandom(Math.floor(f) + 23, true); o = random() < 0.6 ? value : value * 0.12; }",
                "o;");
            logoLayers.push(l);
        }
        mv = moveNull("MOVE " + ARTIST.name + " Logo Swoop", 60, [0, 0, -750], [0, 0, 0]);
        attach(logoLayers, mv);

        // ------------------------------------------------ controls
        setStage("controls");
        var ctrl = comp.layers.addNull();
        ctrl.name = CONTROLS;
        ctrl.label = 2;
        try { ctrl.source.parentFolder = folder; } catch (e) {}
        // S_Shake amplitudes (see "FX Camera Shake"): constant handheld + decaying hits
        addSlider(ctrl, "Handheld Shake", 0.04);
        fx = addSlider(ctrl, "Impact Shake", 0);
        fx.property(1).expression = lines(F, HIT, hits(0.06, 0.22, 0.15, 0.2, 4) + ";");

        // ------------------------------------------------ camera: one-node, travel only, hung off a chain of move nulls
        setStage("camera");
        var logoW = wpos(WX, WY, WZ), artistW = wpos(ARTIST.focus[0], ARTIST.focus[1], AZ);
        // back off far enough that wide logos stay fully in frame (with a margin)
        var logoDist = Math.max(800, 1.3 * (LB[2] - LB[0]) * kAt(WZ) * ZOOM / CW);
        var shots = [
            [561, 350, -560],                                 // tight on the CONCERT mnemonic
            [546, 350, -670],                                 // drift across it
            [545, 600, -1300],                                // pulled out
            [logoW[0], logoW[1] - 18, WZ - logoDist],         // on the artist logo
            [artistW[0], artistW[1] - 10, AZ - ARTIST.closeup],         // pushed in on the artist
            [artistW[0] - 8, artistW[1] - 15, AZ - ARTIST.closeup + 60], // slow drift
            [CX, CY, -ZOOM],                                  // full composition: the KV framing
            [CX, CY, -ZOOM + 25]                              // settle push
        ];
        var camNames = ["CAM 01 Mnemonic Drift", "CAM 02 Zoom Out", "CAM 03 Down To Artist Logo",
            "CAM 04 Push On Artist", "CAM 05 Artist Drift", "CAM 06 Reveal", "CAM 07 Settle"];
        var CAM_START = shots[0];
        var prev = null, camNulls = [];
        for (n = 0; n < camNames.length; n++) {
            var delta = [shots[n + 1][0] - shots[n][0], shots[n + 1][1] - shots[n][1], shots[n + 1][2] - shots[n][2]];
            mv = moveNull(camNames[n], n * 30, [0, 0, 0], delta);
            mv.label = 9;
            if (prev) mv.setParentWithJump(prev);
            prev = mv;
            camNulls.push(mv);
        }

        var focus = comp.layers.addNull();
        focus.name = FOCUS;
        focus.threeDLayer = true;
        focus.label = 9;
        try { focus.source.parentFolder = folder; } catch (e) {}
        tr(focus, "ADBE Anchor Point").setValue([0, 0, 0]);
        // depth of the plane in focus: mnemonic (0) -> artist logo (-250) -> artist (-100) -> full KV (0)
        flowKeys(tr(focus, "ADBE Position"), [[60, [CX, CY, 0]], [90, [CX, CY, WZ]], [120, [CX, CY, AZ]], [150, [CX, CY, AZ]], [180, [CX, CY, 0]]]);
        trimTo(focus, 60, 180);
        rig.push(focus);

        var cam = comp.layers.addCamera("CONCERT CAM", [CX, CY]);
        cam.label = 9;
        cam.autoOrient = AutoOrientType.NO_AUTO_ORIENT;
        tr(cam, "ADBE Position").setValue(CAM_START);
        cam.setParentWithJump(prev);
        var co = cam.property("ADBE Camera Options Group");
        co.property("ADBE Camera Zoom").setValue(ZOOM);
        co.property("ADBE Camera Depth of Field").setValue(1);
        co.property("ADBE Camera Focus Distance").expression = lines(
            "var fz = thisComp.layer(\"" + FOCUS + "\").transform.position[2];",
            "Math.max(10, fz - toWorld([0, 0, 0])[2]);");
        try { co.property("ADBE Camera Blur Level").setValue(100); } catch (e) { warn("blur level " + e); }
        try { co.property("ADBE Iris Shape").setValue(5); } catch (e) { warn("iris " + e); }
        try { co.property("ADBE Iris Highlight Gain").setValue(30); } catch (e) { warn("hl gain " + e); }

        // aperture: shallow focus on the close-ups, nearly everything sharp on the full reveal
        flowKeys(co.property("ADBE Camera Aperture"),
            [[0, 55], [30, 50], [60, 25], [90, 45], [120, 50], [150, 45], [180, 6], [210, 6], [240, 6]]);

        // ------------------------------------------------ 2D finishing layers
        setStage("2D finishing layers");
        l = solid("FX Lens Flare", [0, 0, 0]);
        l.blendingMode = BlendingMode.ADD;
        l.label = 11;
        fx = addFx(l, "ADBE Lens Flare");
        setP(fx, "Flare Center", [640, 20]);
        setP(fx, "Lens Type", 3);
        exprP(fx, "Flare Brightness", lines(F,
            "var b = 0;",
            "if (f >= " + HIT_LIGHTS + " && f < 162) b = 30 * Math.exp(-(f - " + HIT_LIGHTS + ") / 6) + (f < 148 ? 10 : linear(f, 148, 162, 10, 0));",
            "b;"));

        l = solid("FX Hit Glitch", [1, 1, 1]);
        l.adjustmentLayer = true;
        l.label = 5;
        fx = addFx(l, "ADBE Turbulent Displace", "Hit Glitch");
        exprP(fx, "Amount", lines(F, HIT, hits(0, 25, 14, 16, 1.8) + ";"));
        setP(fx, "Size", 90);
        exprP(fx, "Evolution", "time * 720;");

        // Camera shake with Sapphire S_Shake: sits above the scene but under the
        // vignette / grade / flash, so lens-level looks stay locked to the frame.
        l = solid("FX Camera Shake", [1, 1, 1]);
        l.adjustmentLayer = true;
        l.label = 5;
        fx = addFx(l, "S_Shake", "Handheld (S_Shake)");
        exprP(fx, "S_Shake-0050", "thisComp.layer(\"" + CONTROLS + "\").effect(\"Handheld Shake\")(1);");   // Amplitude
        setP(fx, "S_Shake-0051", 1.6);     // Frequency
        setP(fx, "S_Shake-0110", 0.2);     // Stillness
        setP(fx, "S_Shake-0113", 0.6);     // Drift
        setP(fx, "S_Shake-0074", 0.6);     // Tilt Rand Amp
        setP(fx, "S_Shake-0056", 3);       // Seed
        fx = addFx(l, "S_Shake", "Impact (S_Shake)");
        exprP(fx, "S_Shake-0050", "thisComp.layer(\"" + CONTROLS + "\").effect(\"Impact Shake\")(1);");     // Amplitude
        setP(fx, "S_Shake-0051", 14);      // Frequency
        setP(fx, "S_Shake-0110", 0);       // Stillness
        setP(fx, "S_Shake-0113", 0);       // Drift
        setP(fx, "S_Shake-0074", 6);       // Tilt Rand Amp
        setP(fx, "S_Shake-0054", 1);       // Motion Blur
        setP(fx, "S_Shake-0056", 7);       // Seed

        l = solid("FX Vignette", [0, 0, 0]);
        l.label = 5;
        addMask(l, ellipseShape(CX, CY, 720, 860), 480, true);
        tr(l, "ADBE Opacity").setValue(70);

        l = solid("FX Grade", [1, 1, 1]);
        l.adjustmentLayer = true;
        l.label = 5;
        fx = addFx(l, "ADBE Glo2", "Concert Glow");
        setP(fx, "Glow Threshold", 75);
        setP(fx, "Glow Radius", 25);
        setP(fx, "Glow Intensity", 0.4);
        exprP(fx, "Glow Intensity", lines(F, HIT, "value + " + hits(0, 0.2, 0.15, 0.2, 6) + ";"));
        fx = addFx(l, "ADBE Noise", "Grain");
        setP(fx, "Amount of Noise", 3.5);
        setP(fx, "ADBE Noise-0002", 0);                // mono grain

        // flash sits above the grade so the glow never blooms it to white
        l = solid("FX Flash", [1, 1, 1]);
        l.blendingMode = BlendingMode.ADD;
        l.label = 11;
        tr(l, "ADBE Opacity").expression = lines(F, HIT,
            "Math.min(100, " + hits(14, 22, 18, 12, 3) + ");");

        // rig on top: controls, camera, focus, camera move chain, layer move nulls
        for (n = rig.length - 1; n >= 0; n--) rig[n].moveToBeginning();
        for (n = camNulls.length - 1; n >= 0; n--) camNulls[n].moveToBeginning();
        focus.moveToBeginning();
        cam.moveToBeginning();
        ctrl.moveToBeginning();

        comp.workAreaStart = 0;
        comp.workAreaDuration = comp.duration;
        comp.time = 0;
        if (OPEN_VIEWER) comp.openInViewer();
        log.push("Built '" + COMP_NAME + "' with " + comp.numLayers + " layers (" + rig.length + " rig nulls).");
    }

    // ================================================================ FINAL: animation + song + QR end card
    function buildFinal() {
        setStage("final: setup");
        var reveal = null, i, it;
        for (i = 1; i <= app.project.numItems; i++) {
            it = app.project.item(i);
            if (it instanceof CompItem && it.name === COMP_NAME) reveal = it;
        }
        if (!reveal) { warn("no '" + COMP_NAME + "' to build a FINAL from"); return; }
        folder = reveal.parentFolder;
        var FINAL_NAME = "CONCERT - " + ARTIST.name + " FINAL";
        for (i = app.project.numItems; i >= 1; i--) {
            it = app.project.item(i);
            if (it instanceof CompItem && it.name === FINAL_NAME) it.remove();
        }
        comp = app.project.items.addComp(FINAL_NAME, CW, CH, 1, FINAL_FRAMES * FD, FPS);
        comp.parentFolder = folder;
        comp.bgColor = [0, 0, 0];
        var l, fx, p, n, END = DUR_FRAMES;

        // the animation, held on its last frame under the end card
        setStage("final: animation");
        var rv = comp.layers.add(reveal);
        rv.name = "ANIMATION " + reveal.name;
        rv.timeRemapEnabled = true;
        p = rv.property("ADBE Time Remapping");      // keeps its default keys on f0 / f240
        p.expression = "Math.min(time, " + (DUR_FRAMES - 1) + " * thisComp.frameDuration);";
        rv.outPoint = comp.duration;

        var push = comp.layers.addNull();
        push.name = "MOVE End Card Push";
        push.label = 2;
        try { push.source.parentFolder = folder; } catch (e) {}
        tr(push, "ADBE Anchor Point").setValue([0, 0]);
        tr(push, "ADBE Position").setValue([CX, CY]);
        flowMove(tr(push, "ADBE Scale"), END, [100, 100], [106, 106]);
        trimTo(push, END, FINAL_FRAMES);
        rig.push(push);
        rv.setParentWithJump(push);
        tr(rv, "ADBE Position").setValue([0, 0]);

        // blur + dim the held frame so the card reads
        setStage("final: backdrop");
        l = solid("END Blur", [1, 1, 1]);
        l.adjustmentLayer = true;
        l.label = 5;
        fx = addFx(l, "ADBE Box Blur2", "End Blur");
        setP(fx, "Repeat Edge Pixels", 1);
        flowKeys(fx.property("Blur Radius"), [[END, 0], [END + 30, 14]]);
        l = solid("END Dim", [0, 0, 0]);
        l.label = 5;
        flowKeys(tr(l, "ADBE Opacity"), [[END, 0], [END + 30, 60]]);

        // QR card: panel, code, call to action, ticketing logo - all ride one null
        setStage("final: QR card");
        var card = comp.layers.addNull();
        card.name = "MOVE QR Card In";
        card.label = 2;
        try { card.source.parentFolder = folder; } catch (e) {}
        tr(card, "ADBE Anchor Point").setValue([0, 0]);
        flowMove(tr(card, "ADBE Position"), END, [CX, 640 + 140], [CX, 640]);
        trimTo(card, END, FINAL_FRAMES);
        rig.push(card);
        var parts = [];

        l = comp.layers.addShape();
        l.name = "END QR Panel";
        var root = l.property("ADBE Root Vectors Group");
        root.addProperty("ADBE Vector Group");
        root.property(1).property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Rect");
        root.property(1).property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Stroke");
        root.property(1).property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Fill");
        var vg = root.property(1).property("ADBE Vectors Group");
        vg.property(1).property("ADBE Vector Rect Size").setValue([470, 470]);
        vg.property(1).property("ADBE Vector Rect Roundness").setValue(30);
        vg.property(2).property("ADBE Vector Stroke Color").setValue([0.9, 0.08, 0.1, 1]);
        vg.property(2).property("ADBE Vector Stroke Width").setValue(6);
        vg.property(3).property("ADBE Vector Fill Color").setValue([1, 1, 1, 1]);
        parts.push([l, [0, -80]]);

        var qr = new File(QR_FILE);
        if (qr.exists) {
            l = comp.layers.add(importOnce(qr));
            l.name = "END QR Code";
            tr(l, "ADBE Scale").setValue([86, 86]);
            parts.push([l, [0, -80]]);
        } else {
            warn("QR image not found: " + QR_FILE);
        }

        l = comp.layers.addText(END_TEXT);
        l.name = "END Text";
        var tp = l.property("ADBE Text Properties").property("ADBE Text Document");
        var td = tp.value;
        try { td.resetCharStyle(); td.resetParagraphStyle(); } catch (e) {}
        td.font = END_FONT;
        td.fontSize = END_FONT_SIZE;
        td.applyFill = true;
        td.fillColor = [1, 1, 1];
        td.applyStroke = false;
        td.tracking = 60;
        td.justification = ParagraphJustification.CENTER_JUSTIFY;
        tp.setValue(td);
        fx = addFx(l, "ADBE Drop Shadow", "Red Glow");
        setP(fx, "Shadow Color", [0.9, 0.08, 0.1, 1]);
        setP(fx, "Opacity", 70);
        setP(fx, "Distance", 0);
        setP(fx, "Softness", 30);
        parts.push([l, [0, 270]]);

        var tkFile = new File(TICKET_LOGO_FILE);
        if (tkFile.exists) {
            l = comp.layers.add(importOnce(tkFile));
            l.name = "END Tickify";
            tr(l, "ADBE Anchor Point").setValue(TICKET_LOGO_CENTER);
            tr(l, "ADBE Scale").setValue([TICKET_LOGO_SCALE, TICKET_LOGO_SCALE]);
            parts.push([l, [0, 350]]);
        } else {
            warn("Tickify logo not found: " + TICKET_LOGO_FILE);
        }

        for (n = 0; n < parts.length; n++) {
            l = parts[n][0];
            l.setParentWithJump(card);
            tr(l, "ADBE Position").setValue(parts[n][1]);
            flowKeys(tr(l, "ADBE Opacity"), [[END, 0], [END + 30, 100]]);
        }

        // song from its chorus, fading out over the last 30 f
        setStage("final: song");
        var song = findSong(ARTIST.song);
        if (song) {
            var al = comp.layers.add(importOnce(song));
            al.name = "SONG " + decodeURI(song.name) + " from " + ARTIST.songStart + " s";
            al.startTime = -ARTIST.songStart;
            al.moveToEnd();
            flowKeys(al.property("ADBE Audio Group").property("ADBE Audio Levels"), [[FINAL_FRAMES - 30, [0, 0]], [FINAL_FRAMES, [-48, -48]]]);
        } else {
            log.push("NOTE " + ARTIST.name + ": no song matching '" + ARTIST.song + "' in " + SONG_DIR + " - drop it there and run again.");
        }

        for (n = rig.length - 1; n >= 0; n--) rig[n].moveToBeginning();
        comp.workAreaStart = 0;
        comp.workAreaDuration = comp.duration;
        comp.time = 0;
        if (OPEN_VIEWER) comp.openInViewer();
        log.push("Built '" + FINAL_NAME + "' (" + (FINAL_FRAMES / FPS) + " s).");
    }

    function inList(list, name) {
        for (var i = 0; i < list.length; i++) if (list[i] === name) return true;
        return false;
    }

    app.beginUndoGroup("CONCERT 3D Artist Reveals");
    for (var ai = 0; ai < ARTISTS.length; ai++) {
        useArtist(ARTISTS[ai]);
        if (inList(BUILD_REVEAL, ARTIST.name)) {
            try { seed = 20261015; rig = []; build(); }
            catch (err) {
                log.push("ERROR " + ARTIST.name + " reveal in [" + stage + "] " + err.toString() + " (line " + err.line + ")");
                continue;
            }
        }
        if (inList(BUILD_FINAL, ARTIST.name)) {
            try { rig = []; buildFinal(); }
            catch (err) { log.push("ERROR " + ARTIST.name + " final in [" + stage + "] " + err.toString() + " (line " + err.line + ")"); }
        }
    }
    app.endUndoGroup();

    try {
        var lf = new File(new File($.fileName).parent.fsName + "/CONCERT_build_log.txt");
        lf.encoding = "UTF-8";
        lf.open("w");
        lf.write(log.join("\n"));
        lf.close();
    } catch (e) {}
})();
