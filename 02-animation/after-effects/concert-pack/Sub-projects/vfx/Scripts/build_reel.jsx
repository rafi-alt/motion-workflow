// Mirabai reel — full 38s, 5 shots, 5:4 (1350x1080), Kimi no Na wa grade.
// Ben Marriott-style 2D-into-live-action composite for every character, built by script.
// Re-running deletes and rebuilds everything inside the "REEL Mirabai" folder only.
(function () {
    var VFX = "<project>";
    var LOG = new File("D:/Temp/aevfx/out/build_log.txt");
    LOG.encoding = "UTF-8"; LOG.open("a");
    function log(s) { LOG.writeln(s); }

    // ---- timing (seconds, relative to 0:30 of the song; ~92.3 BPM)
    var BEAT = 0.6502, FIRST_BEAT = 0.63;
    var REEL_DUR = 38;                       // 0:30 -> 1:08
    var FPS = 30;
    function beat(n) { return FIRST_BEAT + n * BEAT; }

    // ---- output: 5:4 landscape. Shot precomps are 1.2x so camera moves only ever scale down.
    // FMT_W / FMT_H can be set by a wrapper (see build_led.jsx); default is the 5:4 social version
    var W = (typeof FMT_W !== "undefined") ? FMT_W : 1350, H = (typeof FMT_H !== "undefined") ? FMT_H : 1080;
    var SW = Math.round(W * 0.6) * 2, SH = Math.round(H * 0.6) * 2;
    var UW = W / H > 1.6;                    // ultra-wide LED wall: photos fill the width, framed vertically per shot
    var K = H / 1080;                        // scale for pixel-sized title / look / camera values
    var TAG = UW ? " " + W + "x" + H : "";

    // ---- characters: Neil Sanders GIFs converted to PNG sequences (frames, native seconds, feet anchor, content height)
    var CHARS = {
        Dog:                { frames: 16, dur: 1.28, anchor: [212, 462], h: 460 },
        Happy_Dance:        { frames: 16, dur: 0.96, anchor: [293, 592], h: 590 },
        Happy_Dance_1:      { frames: 16, dur: 0.64, anchor: [246, 592], h: 590 },
        Happy_Dance_2:      { frames: 36, dur: 1.80, anchor: [301, 512], h: 510 },
        Happy_Good_Boy:     { frames: 30, dur: 1.20, anchor: [300, 580], h: 578 },
        Happy_Good_Times:   { frames: 32, dur: 1.28, anchor: [299, 550], h: 548 },
        Happy_Side_To_Side: { frames: 48, dur: 1.76, anchor: [246, 592], h: 590 },
        Happy_Take_A_Bow:   { frames: 24, dur: 1.36, anchor: [268, 592], h: 590 }
    };
    var RUST = [0.78, 0.38, 0.26], CONCRETE = [0.80, 0.76, 0.68];

    // ---- shots. Coordinates are photo pixels. squash/rot shape the cast shadow on the surface they stand on.
    var SHOTS = [
        { name: "S1_IMG_9290_dog", photo: "IMG_9290.JPG", cx: 3200, start: 0, end: beat(11),
          chars: [{ id: "Dog", feet: [4240, 1935], height: 800, bounce: RUST, squash: 0.26, rot: 14 }],
          depth: { poly: [[-100, -100], [5812, -100], [5812, 900], [-100, 1150]], radius: 12 },
          cam: { s: [88, 95], d0: [12, 8], d1: [-12, -8] } },
        { name: "S2_IMG_9292_rooftop", photo: "IMG_9292.JPG", cx: 2000, start: beat(11), end: beat(23),
          chars: [{ id: "Happy_Good_Times", feet: [1760, 1172], height: 560, bounce: RUST, squash: 0.12, rot: 0 },
                  { id: "Happy_Take_A_Bow", feet: [2650, 1785], height: 380, bounce: CONCRETE, squash: 0.10, rot: 0 }],
          depth: { poly: [[-100, -100], [4132, -100], [4132, 650], [-100, 800]], radius: 10 },
          cam: { s: [93, 96], d0: [30, 0], d1: [-30, 0] } },
        { name: "S3_IMG_9293_jamuna_wide", photo: "IMG_9293.JPG", cx: 1900, start: beat(23), end: beat(35),
          chars: [{ id: "Happy_Side_To_Side", feet: [1990, 1935], height: 380, bounce: RUST, squash: 0.18, rot: 10 },
                  { id: "Happy_Dance", feet: [1000, 1182], height: 600, bounce: CONCRETE, squash: 0.10, rot: 0 }],
          depth: null,
          cam: { s: [97, 90], d0: [0, 10], d1: [0, -10] } },
        { name: "S4_IMG_9314_ground_stage", photo: "IMG_9314.JPG", cx: 3300, start: beat(35), end: beat(46),
          chars: [{ id: "Happy_Good_Boy", feet: [3950, 2990], height: 700, bounce: CONCRETE, squash: 0.20, rot: -8 },
                  { id: "Happy_Dance_2", feet: [4750, 915], height: 500, bounce: RUST, squash: 0.12, rot: 0 }],
          depth: null,
          cam: { s: [89, 95], d0: [-20, 0], d1: [20, 0] } },
        { name: "S5_IMG_9315_containers", photo: "IMG_9315.JPG", cx: 2050, start: beat(46), end: REEL_DUR,
          chars: [{ id: "Happy_Dance_1", feet: [1500, 676], height: 560, bounce: RUST, squash: 0.06, rot: 0 },
                  { id: "Dog", feet: [2650, 676], height: 560, bounce: RUST, squash: 0.06, rot: 0, mirror: true }],
          depth: { poly: [[3200, -100], [4132, -100], [4132, 2368], [3200, 2368]], radius: 10, feather: 60 },
          cam: { s: [95, 97], d0: [0, 40], d1: [0, -30] } }
    ];

    // LED-wall framing: a thin horizontal slice of each photo is visible, so each shot gets a vertical
    // centre (photo px) and characters are re-placed/resized to stay inside the slice.
    var UW_FRAMING = [
        { cy: 1650 },
        { cy: 1290, chars: [{ id: "Happy_Good_Times", feet: [1760, 1172], height: 380, bounce: RUST, squash: 0.12, rot: 0 },
                            { id: "Happy_Take_A_Bow", feet: [2650, 1785], height: 340, bounce: CONCRETE, squash: 0.10, rot: 0 }] },
        { cy: 1150, chars: [{ id: "Happy_Dance", feet: [1000, 1182], height: 480, bounce: CONCRETE, squash: 0.10, rot: 0 }] },
        { cy: 2350, chars: [{ id: "Happy_Good_Boy", feet: [3950, 2990], height: 650, bounce: CONCRETE, squash: 0.20, rot: -8 },
                            { id: "Happy_Dance_2", feet: [2100, 3000], height: 520, bounce: CONCRETE, squash: 0.20, rot: -8 }] },
        { cy: 640, chars: [{ id: "Happy_Dance_1", feet: [1500, 676], height: 500, bounce: RUST, squash: 0.06, rot: 0 },
                           { id: "Dog", feet: [2650, 676], height: 500, bounce: RUST, squash: 0.06, rot: 0, mirror: true }] }
    ];
    if (UW) for (var u = 0; u < SHOTS.length; u++) {
        SHOTS[u].cy = UW_FRAMING[u].cy;
        if (UW_FRAMING[u].chars) SHOTS[u].chars = UW_FRAMING[u].chars;
    }

    app.beginUndoGroup("Build Mirabai reel" + TAG);
    try {
        if (!app.project.file || app.project.file.name.indexOf("Mirabai_Reel") !== 0) app.open(new File(VFX + "/Mirabai_Reel.aep"));
        var proj = app.project;

        for (var i = proj.numItems; i >= 1; i--) {
            var it = proj.item(i);
            if (it instanceof FolderItem && it.name === "REEL Mirabai" + TAG) it.remove();
        }
        var folder = proj.items.addFolder("REEL Mirabai" + TAG);
        var solidsFolder = proj.items.addFolder("solids"); solidsFolder.parentFolder = folder;
        var seqFolder = proj.items.addFolder("characters"); seqFolder.parentFolder = folder;

        function findItem(name) {
            for (var i = 1; i <= proj.numItems; i++) if (proj.item(i).name === name && !(proj.item(i) instanceof FolderItem)) return proj.item(i);
            return null;
        }
        function fx(layer, matchName, props) {
            var e = layer.property("ADBE Effect Parade").addProperty(matchName);
            for (var k in props) {
                try { e.property(k).setValue(props[k]); }
                catch (err) { log("  ! " + matchName + "." + k + ": " + err.toString()); }
            }
            return e;
        }
        function ease(prop) {
            for (var k = 1; k <= prop.numKeys; k++) {
                var ez = new KeyframeEase(0, 40);
                var dims = prop.value instanceof Array ? prop.value.length : 1;
                if (prop.propertyValueType === PropertyValueType.TwoD_SPATIAL || prop.propertyValueType === PropertyValueType.ThreeD_SPATIAL) dims = 1;
                var arr = []; for (var d = 0; d < dims; d++) arr.push(ez);
                prop.setTemporalEaseAtKey(k, arr, arr);
            }
        }
        function keys(prop, list) {
            for (var k = 0; k < list.length; k++) prop.setValueAtTime(list[k][0], list[k][1]);
            ease(prop);
        }
        function ellipse(cx, cy, rx, ry) {
            var s = new Shape(), k = 0.5523;
            s.vertices = [[cx, cy - ry], [cx + rx, cy], [cx, cy + ry], [cx - rx, cy]];
            s.inTangents = [[-rx * k, 0], [0, -ry * k], [rx * k, 0], [0, ry * k]];
            s.outTangents = [[rx * k, 0], [0, ry * k], [-rx * k, 0], [0, -ry * k]];
            s.closed = true; return s;
        }
        function addMask(layer, shape, feather, inverted) {
            var m = layer.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
            m.property("ADBE Mask Shape").setValue(shape);
            m.property("ADBE Mask Feather").setValue([feather, feather]);
            m.inverted = !!inverted;
            return m;
        }
        function solid(comp, name, color) {
            var l = comp.layers.addSolid(color || [1, 1, 1], name, comp.width, comp.height, 1, comp.duration);
            l.source.parentFolder = solidsFolder; return l;
        }
        function adj(comp, name) { var l = solid(comp, name); l.adjustmentLayer = true; return l; }
        function tr(l, p) { return l.property("ADBE Transform Group").property(p); }
        var L = function (v) { return v / 255; };   // Levels values are normalised in this AE build

        // ---- sources
        var seqItems = {};
        function charSource(id) {
            if (seqItems[id]) return seqItems[id];
            var c = CHARS[id];
            var io = new ImportOptions(new File(VFX + "/(Footage)/gif sequences/" + id + "/" + id + "_000.png"));
            io.sequence = true; io.forceAlphabetical = true;
            var src = proj.importFile(io);
            src.name = id + " [neil sanders]"; src.parentFolder = seqFolder;
            // retime each loop to a whole number of beats (whichever is closest to its native speed)
            var nb = Math.max(1, Math.round(c.dur / BEAT));
            if (nb > 1 && Math.abs(Math.log(c.dur / ((nb - 1) * BEAT))) < Math.abs(Math.log(c.dur / (nb * BEAT)))) nb--;
            if (Math.abs(Math.log(c.dur / ((nb + 1) * BEAT))) < Math.abs(Math.log(c.dur / (nb * BEAT)))) nb++;
            c.loop = nb * BEAT;
            src.mainSource.alphaMode = AlphaMode.STRAIGHT;
            src.mainSource.conformFrameRate = c.frames / c.loop;
            src.mainSource.loop = Math.ceil(REEL_DUR / c.loop) + 2;
            seqItems[id] = src;
            log("  " + id + ": " + nb + " beats/loop, " + src.mainSource.conformFrameRate.toFixed(2) + " fps");
            return src;
        }
        function photoSource(name) {
            var p = findItem(name);
            if (!p) p = proj.importFile(new ImportOptions(new File(VFX + "/(Footage)/photos/" + name)));
            return p;
        }

        // ======================= one shot precomp
        function buildShot(sh) {
            var photo = photoSource(sh.photo);
            var pw = photo.width, ph = photo.height;
            var S = UW ? SW / pw : SH / ph;                      // fill precomp height (5:4) or width (LED wall)
            var cx = UW ? pw / 2 : sh.cx;
            var half = SH / S / 2, cy = UW ? Math.min(Math.max(sh.cy, half), ph - half) : ph / 2;
            var len = sh.end - sh.start;
            var comp = proj.items.addComp(sh.name + TAG, SW, SH, 1, len + 1, FPS);
            comp.parentFolder = folder; comp.bgColor = [0, 0, 0];
            function toComp(p) { return [SW / 2 + (p[0] - cx) * S, SH / 2 + (p[1] - cy) * S]; }

            var plate = comp.layers.add(photo);
            plate.name = "PLATE " + sh.photo;
            tr(plate, "ADBE Scale").setValue([S * 100, S * 100]);
            tr(plate, "ADBE Position").setValue([SW / 2 - (cx - pw / 2) * S, SH / 2 - (cy - ph / 2) * S]);

            // depth of field: defocused plate copy over the far background only (mask in photo px)
            if (sh.depth) {
                var depth = comp.layers.add(photo);
                depth.name = "PLATE defocus (far bg)";
                tr(depth, "ADBE Scale").setValue([S * 100, S * 100]);
                tr(depth, "ADBE Position").setValue([SW / 2 - (cx - pw / 2) * S, SH / 2 - (cy - ph / 2) * S]);
                var poly = new Shape(); poly.vertices = sh.depth.poly; poly.closed = true;
                addMask(depth, poly, sh.depth.feather || 260, false);
                var dclb = fx(depth, "ADBE Camera Lens Blur", { "Blur Radius": sh.depth.radius });
                try { dclb.property("Repeat Edge Pixels").setValue(1); } catch (e) {}
            }

            for (var c = 0; c < sh.chars.length; c++) {
                var ch = sh.chars[c], info = CHARS[ch.id], src = charSource(ch.id);
                var feet = toComp(ch.feet);
                var sc = ch.height * S / info.h * 100;
                var sx = ch.mirror ? -sc : sc;
                var dh = info.h * sc / 100;                      // character height in precomp px
                var off = ((FIRST_BEAT - sh.start) % info.loop + info.loop) % info.loop;
                function charLayer(nm) {
                    var l = comp.layers.add(src);
                    l.name = ch.id + " " + nm;
                    l.startTime = off - info.loop - (c * BEAT);  // loop boundaries on beats; 2nd character a beat offset
                    tr(l, "ADBE Anchor Point").setValue(info.anchor);
                    tr(l, "ADBE Position").setValue(feet);
                    tr(l, "ADBE Scale").setValue([sx, sc]);
                    return l;
                }
                // shadows: duplicate, fill, flatten onto the surface, heavy blur (vertical pass survives the squash)
                var cast = charLayer("SHADOW cast");
                tr(cast, "ADBE Scale").setValue([sx, sc * ch.squash]);
                tr(cast, "ADBE Rotate Z").setValue(ch.rot);
                fx(cast, "ADBE Fill", { "Color": [0.10, 0.09, 0.14] });   // cool, like the photo's real shadows
                fx(cast, "ADBE Gaussian Blur 2", { "Blurriness": 30 });
                fx(cast, "ADBE Gaussian Blur 2", { "Blurriness": 170, "Blur Dimensions": 3 });
                cast.blendingMode = BlendingMode.MULTIPLY;
                tr(cast, "ADBE Opacity").setValue(42);

                var contact = charLayer("SHADOW contact");
                tr(contact, "ADBE Scale").setValue([sx * 1.05, sc * 0.07]);
                fx(contact, "ADBE Fill", { "Color": [0.05, 0.05, 0.08] });
                fx(contact, "ADBE Gaussian Blur 2", { "Blurriness": 12 });
                fx(contact, "ADBE Gaussian Blur 2", { "Blurriness": 130, "Blur Dimensions": 3 });
                contact.blendingMode = BlendingMode.MULTIPLY;
                tr(contact, "ADBE Opacity").setValue(70);

                var matte = charLayer("matte");
                fx(matte, "ADBE Simple Choker", { "Choke Matte": 0.8 });

                // the character: colour match, soften, grain, choke
                var body = charLayer("");
                fx(body, "ADBE HUE SATURATION", { "Master Saturation": -14, "Master Lightness": -2 });
                fx(body, "ADBE Pro Levels2", {
                    "Output Black": L(10), "Output White": L(240), "Gamma": 0.98,
                    "Red Output White": L(246), "Green Output White": L(250),
                    "Blue Output Black": L(10), "Blue Gamma": 1.04
                });
                fx(body, "ADBE Gaussian Blur 2", { "Blurriness": 1.4 });
                fx(body, "ADBE Noise HLS Auto", { "Lightness": 0.035, "Saturation": 0.015, "Grain Size": 1.4, "Noise Animation Speed": 30 });
                fx(body, "ADBE Simple Choker", { "Choke Matte": 0.8 });

                // shading: sky key light from above, reflected light off the surface below, a passing cloud
                var shade = solid(comp, ch.id + " shading (top light)");
                fx(shade, "ADBE Ramp", {
                    "Start of Ramp": [feet[0] + 0.28 * dh, feet[1] - 1.11 * dh], "Start Color": [1, 0.97, 0.92],
                    "End of Ramp": [feet[0] - 0.16 * dh, feet[1]], "End Color": [0.30, 0.27, 0.27]
                });
                shade.blendingMode = BlendingMode.SOFT_LIGHT;
                tr(shade, "ADBE Opacity").setValue(55);
                shade.setTrackMatte(matte, TrackMatteType.ALPHA);

                var bounce = solid(comp, ch.id + " bounce");
                fx(bounce, "ADBE Ramp", {
                    "Start of Ramp": feet, "Start Color": ch.bounce,
                    "End of Ramp": [feet[0], feet[1] - 0.45 * dh], "End Color": [0, 0, 0]
                });
                bounce.blendingMode = BlendingMode.SCREEN;
                tr(bounce, "ADBE Opacity").setValue(32);
                bounce.setTrackMatte(matte, TrackMatteType.ALPHA);

                var cloud = solid(comp, ch.id + " cloud shadow", [0.35, 0.33, 0.33]);
                var cm = addMask(cloud, ellipse(0, 0, 0.73 * dh, 0.9 * dh), 0.66 * dh, false);
                keys(cm.property("ADBE Mask Shape"), [
                    [0, ellipse(feet[0] - 1.57 * dh, feet[1] - 0.52 * dh, 0.73 * dh, 0.9 * dh)],
                    [len, ellipse(feet[0] + 1.22 * dh, feet[1] - 0.43 * dh, 0.73 * dh, 0.9 * dh)]
                ]);
                cloud.blendingMode = BlendingMode.MULTIPLY;
                tr(cloud, "ADBE Opacity").setValue(28);
                cloud.setTrackMatte(matte, TrackMatteType.ALPHA);

                // highlight match: warm glowing rim on the edges facing the sun (top-right). The rim is the
                // character's own shape minus a copy nudged away from the light (inverted alpha matte).
                var nudge = Math.max(3, 0.016 * dh);
                var rimCut = charLayer("rim cut");
                tr(rimCut, "ADBE Position").setValue([feet[0] - nudge, feet[1] + nudge * 1.2]);
                var rim = charLayer("RIM light");
                fx(rim, "ADBE Fill", { "Color": [1, 0.86, 0.62] });
                fx(rim, "ADBE Gaussian Blur 2", { "Blurriness": 1.0 });   // no glow here: it would leak outside the silhouette; the global bloom makes it glow
                rim.setTrackMatte(rimCut, TrackMatteType.ALPHA_INVERTED);
                rim.blendingMode = BlendingMode.SCREEN;
                tr(rim, "ADBE Opacity").setValue(65);
                rimCut.enabled = false;

                // shadow match: cool form shadow on the side turned away from the sun (bottom-left)
                var form = solid(comp, ch.id + " form shadow (cool)");
                fx(form, "ADBE Ramp", {
                    "Start of Ramp": [feet[0] + 0.25 * dh, feet[1] - 0.85 * dh], "Start Color": [1, 1, 1],
                    "End of Ramp": [feet[0] - 0.35 * dh, feet[1] - 0.05 * dh], "End Color": [0.52, 0.48, 0.70]
                });
                form.blendingMode = BlendingMode.MULTIPLY;
                tr(form, "ADBE Opacity").setValue(55);
                form.setTrackMatte(matte, TrackMatteType.ALPHA);

                // stack order for this character, above everything built so far
                matte.enabled = false;
                rim.moveToBeginning(); rimCut.moveAfter(rim); form.moveAfter(rimCut);
                cloud.moveAfter(form); bounce.moveAfter(cloud); shade.moveAfter(bounce);
                body.moveAfter(shade); matte.moveAfter(body); contact.moveAfter(matte); cast.moveAfter(contact);
            }

            var light = adj(comp, "LIGHT drift");
            fx(light, "ADBE Exposure2", {}).property("Exposure").expression = "wiggle(0.22, 0.05)";
            light.moveToBeginning();
            return comp;
        }

        // ======================= REEL comp
        var reel = proj.items.addComp(UW ? "REEL Mirabai" + TAG : "REEL Mirabai 5x4", W, H, 1, REEL_DUR, FPS);
        reel.parentFolder = folder; reel.bgColor = [0, 0, 0];

        var focusKeys = [], cutTimes = [];
        for (var s = 0; s < SHOTS.length; s++) {
            var sh = SHOTS[s];
            var comp = buildShot(sh);
            var lay = reel.layers.add(comp);
            lay.name = "SHOT " + (s + 1) + " " + sh.photo;
            lay.startTime = sh.start; lay.inPoint = sh.start; lay.outPoint = sh.end;
            // camera: slow move + handheld wiggle
            keys(tr(lay, "ADBE Scale"), [[sh.start, [sh.cam.s[0], sh.cam.s[0]]], [sh.end, [sh.cam.s[1], sh.cam.s[1]]]]);
            keys(tr(lay, "ADBE Position"), [[sh.start, [W / 2 + sh.cam.d0[0] * W / 1350, H / 2 + sh.cam.d0[1] * K]], [sh.end, [W / 2 + sh.cam.d1[0] * W / 1350, H / 2 + sh.cam.d1[1] * K]]]);
            tr(lay, "ADBE Position").expression = "wiggle(0.5, " + (6 * K) + ")";
            tr(lay, "ADBE Rotate Z").expression = "wiggle(0.35, 0.28)";
            // organic focus: rack in, a breath mid-shot, soften into the cut
            var a = sh.start, b = sh.end, m = a + (b - a) * 0.48;
            focusKeys.push([a, (s === 0 ? 18 : 12) * K], [a + 0.55, 0], [m - 0.4, 0], [m, 2.2 * K], [m + 0.6, 0], [b - 0.35, 0], [b - 0.01, (s === SHOTS.length - 1 ? 0 : 4) * K]);
            if (s > 0) cutTimes.push(sh.start);
        }

        var focus = adj(reel, "FOCUS breathing (lens blur)");
        var clb = fx(focus, "ADBE Camera Lens Blur", {});
        try { clb.property("Repeat Edge Pixels").setValue(1); } catch (e) {}
        keys(clb.property("Blur Radius"), focusKeys);

        // soft light flash on every cut
        var flash = adj(reel, "CUT light flashes");
        var fex = fx(flash, "ADBE Exposure2", {}).property("Exposure");
        var fk = [[0, 0]];
        for (var c2 = 0; c2 < cutTimes.length; c2++) fk.push([cutTimes[c2] - 0.04, 0], [cutTimes[c2], 0.7], [cutTimes[c2] + 0.4, 0]);
        keys(fex, fk);

        // ---- "Kimi no Na wa" look (client ref): saturated cyan-blue sky & glass, warm gold/pink highlights,
        //      teal-lifted shadows, luminous bloom, light leaks and a lens flare. Bright and clean, not moody.
        var sky = solid(reel, "LOOK sky tint (cyan)");
        fx(sky, "ADBE Ramp", { "Start of Ramp": [W / 2, 0], "Start Color": [0.0, 0.30, 1.0], "End of Ramp": [W / 2, H * 0.6], "End Color": [0.5, 0.5, 0.5] });
        sky.blendingMode = BlendingMode.SOFT_LIGHT;
        tr(sky, "ADBE Opacity").setValue(100);

        var leakPink = solid(reel, "LOOK leak (magenta, low-left)");
        fx(leakPink, "ADBE Ramp", { "Start of Ramp": [60, H - 60], "Start Color": [0.78, 0.32, 0.62], "End of Ramp": [W * 0.65, H * 0.55], "End Color": [0, 0, 0], "Ramp Shape": 2 });
        leakPink.blendingMode = BlendingMode.SCREEN;
        tr(leakPink, "ADBE Opacity").setValue(20);

        var leak = solid(reel, "LOOK leak (gold, top-right)");
        var leakRamp = fx(leak, "ADBE Ramp", { "Start of Ramp": [W - 60 * K, 80 * K], "Start Color": [1, 0.72, 0.40], "End of Ramp": [W * 0.25, H * 0.6], "End Color": [0, 0, 0], "Ramp Shape": 2 });
        leak.blendingMode = BlendingMode.SCREEN;
        tr(leak, "ADBE Opacity").setValue(50);
        leakRamp.property("Start of Ramp").expression = "wiggle(0.15, 45)";
        tr(leak, "ADBE Opacity").expression = "wiggle(0.3, 6)";

        var flare = solid(reel, "LOOK lens flare", [0, 0, 0]);
        var lf = fx(flare, "ADBE Lens Flare", { "Flare Center": [W - 90 * K, 100 * K], "Flare Brightness": 95, "Lens Type": 2 });
        lf.property("Flare Center").expression = "wiggle(0.12, 30)";
        flare.blendingMode = BlendingMode.SCREEN;
        tr(flare, "ADBE Opacity").setValue(60);

        var bloom = adj(reel, "LOOK bloom");
        fx(bloom, "ADBE Pro Levels2", { "Input Black": L(178) });
        fx(bloom, "ADBE Gaussian Blur 2", { "Blurriness": 55 * K });
        bloom.blendingMode = BlendingMode.SCREEN;
        tr(bloom, "ADBE Opacity").setValue(36);

        var grade = adj(reel, "GRADE (Kimi no Na wa)");
        fx(grade, "ADBE Pro Levels2", {
            "Input Black": L(10), "Gamma": 1.08,
            "Red Output Black": L(0), "Green Output Black": L(7), "Blue Output Black": L(18),     // teal shadows
            "Red Output White": L(255), "Green Output White": L(246), "Blue Output White": L(226)  // warm highlights
        });
        fx(grade, "ADBE HUE SATURATION", { "Master Saturation": 40 });
        fx(grade, "ADBE Noise HLS Auto", { "Lightness": 0.015, "Grain Size": 1.2, "Noise Animation Speed": 30 });
        fx(grade, "CC Vignette", { "Amount": 30 });

        // ---- intro title card (Shinkai-style: clean serif, soft glow, blur-in / blur-out)
        var T_IN = 0.5, T_FULL = 1.7, T_OUT = 5.1, T_GONE = 6.0;
        function title(text, font, size, tracking, y, color) {
            size *= K; y *= K;
            var t = reel.layers.addText(text);
            var td = t.property("ADBE Text Properties").property("ADBE Text Document");
            var doc = td.value;
            doc.font = font; doc.fontSize = size; doc.tracking = tracking;
            doc.applyFill = true; doc.fillColor = color; doc.applyStroke = false;
            doc.justification = ParagraphJustification.CENTER_JUSTIFY;
            td.setValue(doc);
            t.name = "TITLE " + text;
            var r = t.sourceRectAtTime(1, false);
            tr(t, "ADBE Anchor Point").setValue([r.left + r.width / 2, r.top + r.height / 2]);
            tr(t, "ADBE Position").setValue([W / 2, y]);
            t.inPoint = 0; t.outPoint = T_GONE + 0.1;
            keys(tr(t, "ADBE Opacity"), [[T_IN, 0], [T_FULL, 100], [T_OUT, 100], [T_GONE, 0]]);
            keys(tr(t, "ADBE Scale"), [[T_IN, [106, 106]], [T_GONE, [100, 100]]]);
            var gb = fx(t, "ADBE Gaussian Blur 2", {});
            keys(gb.property("Blurriness"), [[T_IN, 22], [T_FULL, 0], [T_OUT, 0], [T_GONE, 18]]);
            // soft navy shadow underneath so the type reads over the busy building
            var shd = t.duplicate();
            shd.name = t.name + " shadow";
            fx(shd, "ADBE Fill", { "Color": [0.03, 0.06, 0.22] });
            fx(shd, "ADBE Gaussian Blur 2", { "Blurriness": size * 0.09 });
            tr(shd, "ADBE Position").setValue([W / 2, y + size * 0.04]);
            shd.moveAfter(t);
            fx(t, "ADBE Glo2", {});
            return t;
        }
        var backing = solid(reel, "TITLE backing (soft shade)");
        fx(backing, "ADBE Ramp", { "Start of Ramp": [W / 2, 360 * K], "Start Color": [0.30, 0.36, 0.60], "End of Ramp": [W / 2 + 620 * K, 360 * K], "End Color": [1, 1, 1], "Ramp Shape": 2 });
        backing.blendingMode = BlendingMode.MULTIPLY;
        backing.inPoint = 0; backing.outPoint = T_GONE + 0.1;
        keys(tr(backing, "ADBE Opacity"), [[T_IN, 0], [T_FULL, 85], [T_OUT, 85], [T_GONE, 0]]);
        var t1 = title("MIRABAI", "Georgia", 172, 240, 300, [1, 1, 1]);
        var t2 = title("\u09AE\u09C0\u09B0\u09BE\u09AC\u09BE\u0988", "NirmalaUI", 80, 60, 425, [1, 0.66, 0.30]);          // sunset gold
        var t3 = title("J A M E S", "Georgia", 34, 400, 505, [0.72, 0.90, 1]);   // sky cyan

        var mp3 = new Folder(VFX + "/(Footage)/audio").getFiles("*.mp3");
        if (mp3.length) {
            var au = reel.layers.add(proj.importFile(new ImportOptions(mp3[0])));
            au.source.parentFolder = folder;
            au.name = "MUSIC Mirabai 0:30-1:08";
            au.startTime = -30; au.inPoint = 0; au.outPoint = REEL_DUR;
            keys(au.property("ADBE Audio Group").property("ADBE Audio Levels"), [[0, [-30, -30]], [0.4, [0, 0]], [REEL_DUR - 1.5, [0, 0]], [REEL_DUR, [-48, -48]]]);
            au.moveToEnd();
        }

        // ---- Concert outro (venue reel version, 9:16 on black: its content sits in the centre, so it fits 5:4 as-is)
        var outro = proj.importFile(new ImportOptions(new File("<project>")));
        outro.parentFolder = folder;
        var XFADE = 1.2;                                     // shot 5 dissolves into the outro (which opens on black)
        // LED version plays at the concert: end on the Agency card, before "grab your tickets" (~7.4s in)
        var OUTRO_LEN = UW ? 7.3 : outro.duration;
        reel.duration = REEL_DUR - XFADE + OUTRO_LEN;
        var ol = reel.layers.add(outro);
        ol.name = "OUTRO Concert";
        ol.startTime = REEL_DUR - XFADE;
        keys(tr(ol, "ADBE Opacity"), UW ? [[REEL_DUR - XFADE, 0], [REEL_DUR, 100], [reel.duration - 0.5, 100], [reel.duration, 0]]
                                        : [[REEL_DUR - XFADE, 0], [REEL_DUR, 100]]);
        ol.outPoint = reel.duration;
        if (UW) tr(ol, "ADBE Scale").setValue([200, 200]);       // 9:16 outro content is centred; bigger on the wall
        // the outro is a narrow 9:16 clip: a full-frame black layer fades in with it so the whole screen dips evenly
        var dip = solid(reel, "OUTRO black dip (full frame)", [0, 0, 0]);
        dip.inPoint = REEL_DUR - XFADE; dip.outPoint = reel.duration;
        keys(tr(dip, "ADBE Opacity"), [[REEL_DUR - XFADE, 0], [REEL_DUR, 100]]);
        dip.moveToBeginning();
        ol.moveToBeginning();
        ol.blendingMode = BlendingMode.SCREEN;                  // outro's own black becomes transparent: no box edge
        // the song keeps playing under the outro and fades out at the very end
        if (au) {
            au.outPoint = reel.duration;
            var lvp = au.property("ADBE Audio Group").property("ADBE Audio Levels");
            while (lvp.numKeys) lvp.removeKey(1);
            keys(lvp, [[0, [-30, -30]], [0.4, [0, 0]], [reel.duration - 2.5, [0, 0]], [reel.duration, [-48, -48]]]);
        }
        tr(ol, "ADBE Position").setValue([W / 2, H / 2 - 30 * K]);
        ol.moveToBeginning();

        reel.workAreaStart = 0; reel.workAreaDuration = reel.duration;
        reel.openInViewer(); reel.time = 2.0;
        proj.save(new File(VFX + "/Mirabai_Reel.aep"));
        log("saved " + proj.file.fsName);
    } catch (e) {
        log("ERR line " + e.line + ": " + e.toString());
    }
    app.endUndoGroup();
    LOG.close();
})();
