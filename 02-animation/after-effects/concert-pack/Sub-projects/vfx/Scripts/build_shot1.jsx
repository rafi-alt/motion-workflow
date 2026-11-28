// Mirabai reel — Shot 1 (IMG_9290 + dancing dog)
// Ben Marriott-style 2D-into-live-action composite, built by script.
// Re-running deletes and rebuilds everything inside the "REEL Mirabai" folder only.
(function () {
    var VFX = "<project>";
    var LOG = new File("D:/Temp/aevfx/out/build_log.txt");
    LOG.encoding = "UTF-8"; LOG.open("w");
    function log(s) { LOG.writeln(s); }

    // timing (seconds, relative to 0:30 of the song)
    var BEAT = 0.6502, FIRST_BEAT = 0.63;
    var SHOT1_END = FIRST_BEAT + 11 * BEAT;      // 7.78s, cut lands on a beat
    var REEL_DUR = 38;                          // 0:30 -> 1:08
    var FPS = 30;

    // shot-1 plate placement: SHOT1 precomp is 1.2x the reel size so the camera move only ever scales down
    // output: 5:4 landscape (Instagram / Facebook) — framed wide to show off the venue
    var W = 1350, H = 1080;
    var SW = 1620, SH = 1296;
    var PHOTO_SCALE = 40.34;                // photo height exactly fills the precomp
    var PHOTO_POS = [671.2, 648];           // centres photo x=3200: whole stage on the left, container on the right
    var DOG_FEET = [1229.5, 780.5];         // = photo px (4240,1935), near half of the container roof
    var DOG_SCALE = 70.2;
    var DH = 460 * DOG_SCALE / 100;         // dog height in precomp px (shading/cloud offsets scale with it)
    var DOG_ANCHOR = [212, 462];                // feet in the 424x480 dog frame

    app.beginUndoGroup("Build Mirabai Shot 1");
    try {
        if (!app.project.file || app.project.file.name.indexOf("Mirabai_Reel") !== 0) app.open(new File(VFX + "/Mirabai_Reel.aep"));
        var proj = app.project;

        // ---- clean previous build
        for (var i = proj.numItems; i >= 1; i--) {
            var it = proj.item(i);
            if (it instanceof FolderItem && it.name === "REEL Mirabai") it.remove();
        }
        var folder = proj.items.addFolder("REEL Mirabai");

        function findItem(name) {
            for (var i = 1; i <= proj.numItems; i++) if (proj.item(i).name === name) return proj.item(i);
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
        function adj(comp, name, dur) {
            var l = comp.layers.addSolid([1, 1, 1], name, comp.width, comp.height, 1, dur || comp.duration);
            l.adjustmentLayer = true; l.source.parentFolder = solidsFolder; return l;
        }

        // Levels values may be normalised (0-1) or 8-bit — detect once
        var LV = 1;
        var solidsFolder = proj.items.addFolder("solids"); solidsFolder.parentFolder = folder;

        // ---- sources
        var photo = findItem("IMG_9290.JPG");
        if (!photo) {
            photo = proj.importFile(new ImportOptions(new File(VFX + "/(Footage)/photos/IMG_9290.JPG")));
        }
        var io = new ImportOptions(new File(VFX + "/(Footage)/gif sequences/Dog/Dog_000.png"));
        io.sequence = true; io.forceAlphabetical = true;
        var dogSrc = proj.importFile(io);
        dogSrc.name = "Dog_dance [neil sanders]";
        dogSrc.parentFolder = folder;
        dogSrc.mainSource.alphaMode = AlphaMode.STRAIGHT;
        dogSrc.mainSource.conformFrameRate = 16 / (2 * BEAT);   // one loop = 2 beats
        dogSrc.mainSource.loop = 12;

        var mp3 = null, files = new Folder(VFX + "/(Footage)/audio").getFiles("*.mp3");
        if (files.length) { mp3 = proj.importFile(new ImportOptions(files[0])); mp3.parentFolder = folder; }

        // ======================= SHOT 1 precomp
        var s1 = proj.items.addComp("S1_IMG_9290_dog", SW, SH, 1, SHOT1_END + 1, FPS);
        s1.parentFolder = folder;
        s1.bgColor = [0, 0, 0];

        var plate = s1.layers.add(photo);
        plate.name = "PLATE IMG_9290";
        plate.property("ADBE Transform Group").property("ADBE Scale").setValue([PHOTO_SCALE, PHOTO_SCALE]);
        plate.property("ADBE Transform Group").property("ADBE Position").setValue(PHOTO_POS);

        function dogLayer(name) {
            var l = s1.layers.add(dogSrc);
            l.name = name;
            l.startTime = FIRST_BEAT - 2 * BEAT;    // a loop boundary lands on the first downbeat
            var tr = l.property("ADBE Transform Group");
            tr.property("ADBE Anchor Point").setValue(DOG_ANCHOR);
            tr.property("ADBE Position").setValue(DOG_FEET);
            tr.property("ADBE Scale").setValue([DOG_SCALE, DOG_SCALE]);
            return l;
        }

        // 4a. cast shadow — Ben's duplicate/fill/flatten/heavy blur, laid back along the roof
        var castSh = dogLayer("SHADOW cast");
        castSh.property("ADBE Transform Group").property("ADBE Scale").setValue([DOG_SCALE, DOG_SCALE * 0.26]);
        castSh.property("ADBE Transform Group").property("ADBE Rotate Z").setValue(14);
        fx(castSh, "ADBE Fill", { "Color": [0.16, 0.08, 0.06] });
        fx(castSh, "ADBE Gaussian Blur 2", { "Blurriness": 30 });
        fx(castSh, "ADBE Gaussian Blur 2", { "Blurriness": 170, "Blur Dimensions": 3 });   // vertical pass survives the y-squash
        castSh.blendingMode = BlendingMode.MULTIPLY;
        castSh.property("ADBE Transform Group").property("ADBE Opacity").setValue(42);

        // 4b. tight contact shadow under the feet
        var contactSh = dogLayer("SHADOW contact");
        contactSh.property("ADBE Transform Group").property("ADBE Scale").setValue([DOG_SCALE * 1.05, DOG_SCALE * 0.07]);
        fx(contactSh, "ADBE Fill", { "Color": [0.08, 0.04, 0.03] });
        fx(contactSh, "ADBE Gaussian Blur 2", { "Blurriness": 12 });
        fx(contactSh, "ADBE Gaussian Blur 2", { "Blurriness": 130, "Blur Dimensions": 3 });
        contactSh.blendingMode = BlendingMode.MULTIPLY;
        contactSh.property("ADBE Transform Group").property("ADBE Opacity").setValue(70);

        // matte copy for the shading layers (hidden)
        var matte = dogLayer("DOG matte");
        fx(matte, "ADBE Simple Choker", { "Choke Matte": 0.8 });

        // the dog itself — color match, soften, grain, choke
        var dog = dogLayer("DOG");
        var lvl = dog.property("ADBE Effect Parade").addProperty("ADBE Pro Levels2");
        LV = lvl.property("Input White").value > 1.5 ? 255 : 1;
        function L(v) { return v / 255 * LV; }
        dog.property("ADBE Effect Parade").property(1).remove();
        fx(dog, "ADBE HUE SATURATION", { "Master Saturation": -14, "Master Lightness": -2 });
        // Curves-style match done with Levels (Individual Controls): flatten highlights, lift blacks into the haze,
        // pull a little red/yellow out of the highlights and add blue into the shadows to sit in the overcast light
        fx(dog, "ADBE Pro Levels2", {
            "Output Black": L(10), "Output White": L(240), "Gamma": 0.98,
            "Red Output White": L(246), "Green Output White": L(250),
            "Blue Output Black": L(10), "Blue Gamma": 1.04
        });
        fx(dog, "ADBE Gaussian Blur 2", { "Blurriness": 1.4 });
        fx(dog, "ADBE Noise HLS Auto", { "Lightness": 0.035, "Saturation": 0.015, "Grain Size": 1.4, "Noise Animation Speed": 30 });
        fx(dog, "ADBE Simple Choker", { "Choke Matte": 0.8 });

        // 4c. shading — key light from the bright overcast sky (top-left), darker toward the feet
        var shade = s1.layers.addSolid([1, 1, 1], "DOG shading (top light)", SW, SH, 1, s1.duration);
        shade.source.parentFolder = solidsFolder;
        fx(shade, "ADBE Ramp", {
            "Start of Ramp": [DOG_FEET[0] - 0.28 * DH, DOG_FEET[1] - 1.11 * DH], "Start Color": [1, 0.97, 0.92],
            "End of Ramp": [DOG_FEET[0] + 0.16 * DH, DOG_FEET[1]], "End Color": [0.30, 0.27, 0.27]
        });
        shade.blendingMode = BlendingMode.SOFT_LIGHT;
        shade.property("ADBE Transform Group").property("ADBE Opacity").setValue(55);
        shade.setTrackMatte(matte, TrackMatteType.ALPHA);

        // reflected light bouncing up off the rusty roof
        var bounce = s1.layers.addSolid([1, 1, 1], "DOG bounce (roof)", SW, SH, 1, s1.duration);
        bounce.source.parentFolder = solidsFolder;
        fx(bounce, "ADBE Ramp", {
            "Start of Ramp": [DOG_FEET[0], DOG_FEET[1]], "Start Color": [0.78, 0.38, 0.26],
            "End of Ramp": [DOG_FEET[0], DOG_FEET[1] - 0.45 * DH], "End Color": [0, 0, 0]
        });
        bounce.blendingMode = BlendingMode.SCREEN;
        bounce.property("ADBE Transform Group").property("ADBE Opacity").setValue(32);
        bounce.setTrackMatte(matte, TrackMatteType.ALPHA);

        // 4d. "animated shadow": a soft passing-cloud dimming that drifts across the dog
        var cloud = s1.layers.addSolid([0.35, 0.33, 0.33], "DOG cloud shadow", SW, SH, 1, s1.duration);
        cloud.source.parentFolder = solidsFolder;
        var cm = addMask(cloud, ellipse(0, 0, 0.73 * DH, 0.9 * DH), 0.66 * DH, false);
        keys(cm.property("ADBE Mask Shape"), [
            [0, ellipse(DOG_FEET[0] - 1.57 * DH, DOG_FEET[1] - 0.52 * DH, 0.73 * DH, 0.9 * DH)],
            [SHOT1_END, ellipse(DOG_FEET[0] + 1.22 * DH, DOG_FEET[1] - 0.43 * DH, 0.73 * DH, 0.9 * DH)]
        ]);
        cloud.blendingMode = BlendingMode.MULTIPLY;
        cloud.property("ADBE Transform Group").property("ADBE Opacity").setValue(28);
        cloud.setTrackMatte(matte, TrackMatteType.ALPHA);

        // depth of field: the container stack is the focal plane, everything behind/around it goes soft.
        // A defocused copy of the plate sits under the dog with the containers masked out (mask in photo px).
        var depth = s1.layers.add(photo);
        depth.name = "PLATE defocus (bg)";
        depth.property("ADBE Transform Group").property("ADBE Scale").setValue([PHOTO_SCALE, PHOTO_SCALE]);
        depth.property("ADBE Transform Group").property("ADBE Position").setValue(PHOTO_POS);
        var poly = new Shape();
        poly.vertices = [[-100, -100], [5812, -100], [5812, 900], [-100, 1150]];   // far skyline/sky band only
        poly.closed = true;
        var dm = depth.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
        dm.property("ADBE Mask Shape").setValue(poly);
        dm.property("ADBE Mask Feather").setValue([260, 260]);
        dm.inverted = false;
        var dclb = fx(depth, "ADBE Camera Lens Blur", { "Blur Radius": 12 });
        try { dclb.property("Repeat Edge Pixels").setValue(1); } catch (e) {}

        // overcast light breathing over the whole scene
        var light = adj(s1, "LIGHT drift");
        var ex = fx(light, "ADBE Exposure2", {});
        ex.property("Exposure").expression = "wiggle(0.22, 0.05)";

        // layer order (top -> bottom)
        light.moveToBeginning();
        cloud.moveAfter(light);
        bounce.moveAfter(cloud);
        shade.moveAfter(bounce);
        dog.moveAfter(shade);
        matte.moveAfter(dog);
        contactSh.moveAfter(matte);
        castSh.moveAfter(contactSh);
        depth.moveAfter(castSh);
        plate.moveToEnd();
        matte.enabled = false;

        // ======================= REEL comp (9:16)
        var reel = proj.items.addComp("REEL Mirabai 5x4", W, H, 1, REEL_DUR, FPS);
        reel.parentFolder = folder;
        reel.bgColor = [0, 0, 0];

        var s1L = reel.layers.add(s1);
        s1L.name = "SHOT 1 — IMG_9290 dog";
        s1L.inPoint = 0; s1L.outPoint = SHOT1_END;
        var tr = s1L.property("ADBE Transform Group");
        // slow push-in on the dog + drift, with a handheld wiggle on top
        keys(tr.property("ADBE Scale"), [[0, [88, 88]], [SHOT1_END, [95, 95]]]);
        keys(tr.property("ADBE Position"), [[0, [W / 2 + 12, H / 2 + 8]], [SHOT1_END, [W / 2 - 12, H / 2 - 8]]]);
        tr.property("ADBE Position").expression = "wiggle(0.5, 6)";
        tr.property("ADBE Rotate Z").expression = "wiggle(0.35, 0.28)";

        // organic focus: rack in at the start, little breaths, soften into the cut
        var focus = adj(reel, "FOCUS breathing (lens blur)");
        focus.inPoint = 0; focus.outPoint = SHOT1_END;
        var clb = fx(focus, "ADBE Camera Lens Blur", {});
        try { clb.property("Repeat Edge Pixels").setValue(1); } catch (e) {}
        keys(clb.property("Blur Radius"), [
            [0, 18], [0.85, 0], [3.1, 0], [3.7, 2.4], [4.4, 0], [6.3, 0], [6.9, 1.6], [7.3, 0.3], [SHOT1_END, 5]
        ]);

        // ---- "Kimi no Na wa" look (client ref, Makoto Shinkai): saturated cyan-blue sky & glass, warm gold/pink
        //      highlights, teal-lifted shadows, luminous bloom and soft light leaks. Bright and clean, not moody.
        var sky = reel.layers.addSolid([1, 1, 1], "LOOK sky tint (cyan)", W, H, 1, REEL_DUR);
        sky.source.parentFolder = solidsFolder;
        fx(sky, "ADBE Ramp", { "Start of Ramp": [W / 2, 0], "Start Color": [0.0, 0.30, 1.0], "End of Ramp": [W / 2, H * 0.6], "End Color": [0.5, 0.5, 0.5] });
        sky.blendingMode = BlendingMode.SOFT_LIGHT;
        sky.property("ADBE Transform Group").property("ADBE Opacity").setValue(100);

        var leakPink = reel.layers.addSolid([1, 1, 1], "LOOK leak (magenta, low-left)", W, H, 1, REEL_DUR);
        leakPink.source.parentFolder = solidsFolder;
        fx(leakPink, "ADBE Ramp", { "Start of Ramp": [60, H - 60], "Start Color": [0.78, 0.32, 0.62], "End of Ramp": [W * 0.65, H * 0.55], "End Color": [0, 0, 0], "Ramp Shape": 2 });
        leakPink.blendingMode = BlendingMode.SCREEN;
        leakPink.property("ADBE Transform Group").property("ADBE Opacity").setValue(20);

        var leak = reel.layers.addSolid([1, 1, 1], "LOOK leak (gold, top-right)", W, H, 1, REEL_DUR);
        leak.source.parentFolder = solidsFolder;
        var leakRamp = fx(leak, "ADBE Ramp", { "Start of Ramp": [W - 60, 80], "Start Color": [1, 0.72, 0.40], "End of Ramp": [W * 0.25, H * 0.6], "End Color": [0, 0, 0], "Ramp Shape": 2 });
        leak.blendingMode = BlendingMode.SCREEN;
        leak.property("ADBE Transform Group").property("ADBE Opacity").setValue(50);
        leakRamp.property("Start of Ramp").expression = "wiggle(0.15, 45)";
        leak.property("ADBE Transform Group").property("ADBE Opacity").expression = "wiggle(0.3, 6)";

        // Shinkai-style lens flare from the top-right, drifting a touch
        var flare = reel.layers.addSolid([0, 0, 0], "LOOK lens flare", W, H, 1, REEL_DUR);
        flare.source.parentFolder = solidsFolder;
        var lf = fx(flare, "ADBE Lens Flare", { "Flare Center": [W - 90, 100], "Flare Brightness": 95, "Lens Type": 2 });
        lf.property("Flare Center").expression = "wiggle(0.12, 30)";
        flare.blendingMode = BlendingMode.SCREEN;
        flare.property("ADBE Transform Group").property("ADBE Opacity").setValue(60);

        var bloom = adj(reel, "LOOK bloom");
        fx(bloom, "ADBE Pro Levels2", { "Input Black": L(178) });
        fx(bloom, "ADBE Gaussian Blur 2", { "Blurriness": 55 });
        bloom.blendingMode = BlendingMode.SCREEN;
        bloom.property("ADBE Transform Group").property("ADBE Opacity").setValue(36);

        var grade = adj(reel, "GRADE (Kimi no Na wa)");
        fx(grade, "ADBE Pro Levels2", {
            "Input Black": L(10), "Gamma": 1.08,
            "Red Output Black": L(0), "Green Output Black": L(7), "Blue Output Black": L(18),    // teal shadows
            "Red Output White": L(255), "Green Output White": L(246), "Blue Output White": L(226)  // warm highlights
        });
        fx(grade, "ADBE HUE SATURATION", { "Master Saturation": 40 });
        fx(grade, "ADBE Noise HLS Auto", { "Lightness": 0.015, "Grain Size": 1.2, "Noise Animation Speed": 30 });
        fx(grade, "CC Vignette", { "Amount": 30 });

        if (mp3) {
            var au = reel.layers.add(mp3);
            au.name = "MUSIC Mirabai 0:30-1:08";
            au.startTime = -30;
            au.inPoint = 0; au.outPoint = REEL_DUR;
            var lv = au.property("ADBE Audio Group").property("ADBE Audio Levels");
            keys(lv, [[0, [-30, -30]], [0.4, [0, 0]], [REEL_DUR - 1.5, [0, 0]], [REEL_DUR, [-48, -48]]]);
            au.moveToEnd();
        }

        reel.workAreaStart = 0;
        reel.workAreaDuration = SHOT1_END;
        reel.openInViewer();
        reel.time = 2.0;

        log("OK  LV=" + LV + "  shot1_end=" + SHOT1_END + "  dogfps=" + dogSrc.mainSource.conformFrameRate + "  mp3=" + (mp3 ? mp3.name : "none"));
        proj.save(new File(VFX + "/Mirabai_Reel.aep"));
        log("saved " + proj.file.fsName);
    } catch (e) {
        log("ERR line " + e.line + ": " + e.toString());
    }
    app.endUndoGroup();
    LOG.close();
})();
