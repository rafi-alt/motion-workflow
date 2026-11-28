/*  MusicPlayerRig.jsx  -  live song progress bar for After Effects
    -----------------------------------------------------------------
    Builds a Spotify-style progress bar (elapsed time, total time, bar fill,
    knob) driven by where the song layer sits in the timeline.

    HOW TO USE
      1. Put the client's song in the same comp as the player design.
      2. Select the song layer in the timeline.
      3. File > Scripts > Run Script File...  > MusicPlayerRig.jsx

    After that, just slide the song layer left/right (or trim it): the time
    text, total length, fill and knob follow the song's real position.
      - Before the layer's in-point / after its out-point the player holds
        still, like a paused player.
      - Put a marker on the song layer at the part you want (e.g. the chorus)
        and drag the layer until that marker sits where the player appears.

    MARKER COMMENT (only needed when the client sends a CUT clip, not the full song)
      "1:10"         -> at this marker the real song is at 1:10
      "1:10 / 3:42"  -> same, and the full song is 3:42 long

    NEW SONG?  Select the new song layer and run the script again: it relinks
    the existing rig instead of building a second one. (Or change "Song Layer"
    on the PLAYER CTRL null.)

    Layout is measured from TRACKLIST.psd (1250 x 1250) and scaled to the comp.
    Move / scale the PLAYER CTRL null to reposition the whole bar.
*/
(function musicPlayerRig() {
    var CTRL_NAME = "PLAYER CTRL";
    var DESIGN = { size: 1250, barX: 358, barY: 881, barLen: 532, thick: 6, knob: 16, textSize: 20, textDrop: 30, progress: 18.5 };
    var TRACK_RGBA = [0.66, 0.66, 0.66, 1];
    var WHITE_RGBA = [1, 1, 1, 1];
    var FONTS = ["CircularStd-Book", "OpenSans-Regular", "Montserrat-Regular", "ArialMT"];

    var C = 'thisComp.layer("' + CTRL_NAME + '")';
    var EXP = {
        songTime: [
            '// Real position inside the song file, read from where the song layer sits.',
            'var song = effect("Song Layer")(1);',
            'var s = song.sourceTime(clamp(time, song.inPoint, song.outPoint));',
            '// Optional sync marker: comment "1:10" = at this marker the real song is at 1:10.',
            'for (var i = 1; i <= song.marker.numKeys; i++) {',
            '  var k = song.marker.key(i);',
            '  var m = k.comment.split("/")[0].match(/(\\d+):(\\d\\d?)/);',
            '  if (m) { s += parseInt(m[1], 10) * 60 + parseInt(m[2], 10) - song.sourceTime(k.time); break; }',
            '}',
            'Math.max(0, s);'
        ].join("\n"),
        songLength: [
            '// Length of the song file, or the "/ 3:42" part of a marker comment.',
            'var song = effect("Song Layer")(1);',
            'var len = song.source.duration;',
            'for (var i = 1; i <= song.marker.numKeys; i++) {',
            '  var m = song.marker.key(i).comment.match(/\\/\\s*(\\d+):(\\d\\d?)/);',
            '  if (m) { len = parseInt(m[1], 10) * 60 + parseInt(m[2], 10); break; }',
            '}',
            'len;'
        ].join("\n"),
        progress: [
            'var s = effect("Song Time (auto)")(1).value;',
            'var len = effect("Song Length (auto)")(1).value;',
            'len > 0 ? clamp(s / len * 100, 0, 100) : 0;'
        ].join("\n"),
        elapsedText: [
            'var c = ' + C + ';',
            'var len = c.effect("Song Length (auto)")(1).value;',
            'var s = Math.floor(Math.min(c.effect("Song Time (auto)")(1).value, len) + 0.001);',
            'var m = Math.floor(s / 60), r = s % 60;',
            '(m < 10 ? "0" : "") + m + ":" + (r < 10 ? "0" : "") + r;'
        ].join("\n"),
        totalText: [
            'var c = ' + C + ';',
            'var len = Math.floor(c.effect("Song Length (auto)")(1).value + 0.001);',
            'var remain = c.effect("Show Remaining Time")(1).value == 1;',
            'var s = remain ? Math.max(0, len - Math.floor(c.effect("Song Time (auto)")(1).value + 0.001)) : len;',
            'var m = Math.floor(s / 60), r = s % 60;',
            '(remain ? "-" : "") + m + ":" + (r < 10 ? "0" : "") + r;'
        ].join("\n"),
        totalPos: '[' + C + '.effect("Bar Length")(1).value, value[1]];',
        barPath: 'createPath([[0, 0], [' + C + '.effect("Bar Length")(1).value, 0]], [], [], false);',
        barWidth: C + '.effect("Bar Thickness")(1).value;',
        fillEnd: C + '.effect("Progress % (auto)")(1).value;',
        knobSize: 'var k = ' + C + '.effect("Knob Size")(1).value;\n[k, k];',
        knobPos: 'var c = ' + C + ';\n[c.effect("Bar Length")(1).value * c.effect("Progress % (auto)")(1).value / 100, value[1]];'
    };

    var comp = app.project.activeItem;
    if (!(comp instanceof CompItem)) {
        alert("Open the player comp first (click in its timeline), then run the script again.");
        return;
    }
    var song = findSongLayer(comp);
    if (!song) {
        alert("Select the song layer in the timeline, then run the script again.");
        return;
    }

    app.beginUndoGroup("Music Player Rig");
    try {
        var existing = findLayer(comp, CTRL_NAME);
        if (existing) {
            fx(existing, "Song Layer").property(1).setValue(song.index);
            alert("Player rig now follows \"" + song.name + "\".");
            return;
        }
        build();
    } catch (err) {
        alert("Music Player Rig failed:\n" + err.toString() + (err.line ? " (line " + err.line + ")" : ""));
    } finally {
        app.endUndoGroup();
    }

    function build() {
        // Control null, placed at the comp origin so children parent without offsets.
        var ctrl = comp.layers.addNull();
        ctrl.name = CTRL_NAME;
        setXf(ctrl, "ADBE Anchor Point", [0, 0]);
        setXf(ctrl, "ADBE Position", [0, 0]);

        addFx(ctrl, "ADBE Layer Control", "Song Layer");
        addFx(ctrl, "ADBE Slider Control", "Bar Length", DESIGN.barLen);
        addFx(ctrl, "ADBE Slider Control", "Bar Thickness", DESIGN.thick);
        addFx(ctrl, "ADBE Slider Control", "Knob Size", DESIGN.knob);
        addFx(ctrl, "ADBE Checkbox Control", "Show Remaining Time", 0);
        addFx(ctrl, "ADBE Slider Control", "Song Time (auto)", 0);
        addFx(ctrl, "ADBE Slider Control", "Song Length (auto)", 0);
        addFx(ctrl, "ADBE Slider Control", "Progress % (auto)", 0);

        var track = addBar("Bar Track", TRACK_RGBA, false);
        var fill = addBar("Bar Fill", WHITE_RGBA, true);
        var knob = addKnob();
        var total = addTimeText("Time Total", "3:42", ParagraphJustification.RIGHT_JUSTIFY);
        var elapsed = addTimeText("Time Elapsed", "00:28", ParagraphJustification.LEFT_JUSTIFY);

        var parts = [track, fill, knob, total, elapsed];
        for (var i = 0; i < parts.length; i++) parts[i].parent = ctrl;
        setXf(track, "ADBE Position", [0, 0]);
        setXf(fill, "ADBE Position", [0, 0]);
        setXf(knob, "ADBE Position", [DESIGN.barLen * DESIGN.progress / 100, 0]);
        setXf(total, "ADBE Position", [DESIGN.barLen, DESIGN.textDrop]);
        setXf(elapsed, "ADBE Position", [0, DESIGN.textDrop]);
        ctrl.moveToBeginning();

        // Link the song only once the layer order is final.
        fx(ctrl, "Song Layer").property(1).setValue(song.index);

        var errors = [];
        setExp(fx(ctrl, "Song Time (auto)").property(1), EXP.songTime, errors);
        setExp(fx(ctrl, "Song Length (auto)").property(1), EXP.songLength, errors);
        setExp(fx(ctrl, "Progress % (auto)").property(1), EXP.progress, errors);

        setExp(barPathProp(track), EXP.barPath, errors);
        setExp(strokeWidthProp(track), EXP.barWidth, errors);
        setExp(barPathProp(fill), EXP.barPath, errors);
        setExp(strokeWidthProp(fill), EXP.barWidth, errors);
        setExp(contents(fill).property("ADBE Vector Filter - Trim").property("ADBE Vector Trim End"), EXP.fillEnd, errors);
        setExp(contents(knob).property("ADBE Vector Shape - Ellipse").property("ADBE Vector Ellipse Size"), EXP.knobSize, errors);
        setExp(xf(knob, "ADBE Position"), EXP.knobPos, errors);
        setExp(textDoc(elapsed), EXP.elapsedText, errors);
        setExp(textDoc(total), EXP.totalText, errors);
        setExp(xf(total, "ADBE Position"), EXP.totalPos, errors);

        // Fit the 1250px design into this comp and drop the bar where the PSD has it.
        var s = Math.min(comp.width, comp.height) / DESIGN.size;
        var offX = (comp.width - DESIGN.size * s) / 2;
        var offY = (comp.height - DESIGN.size * s) / 2;
        setXf(ctrl, "ADBE Position", [DESIGN.barX * s + offX, DESIGN.barY * s + offY]);
        setXf(ctrl, "ADBE Scale", [100 * s, 100 * s]);

        for (var j = 1; j <= comp.numLayers; j++) comp.layer(j).selected = false;
        ctrl.selected = true;

        if (errors.length) alert("Rig built, but some expressions reported errors:\n\n" + errors.join("\n"));
    }

    // ---------- builders ----------

    function addBar(name, rgba, withTrim) {
        var L = comp.layers.addShape();
        L.name = name;
        L.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group").name = "Line";
        var shp = new Shape();
        shp.vertices = [[0, 0], [DESIGN.barLen, 0]];
        shp.closed = false;
        contents(L).addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape").setValue(shp);
        if (withTrim) contents(L).addProperty("ADBE Vector Filter - Trim").property("ADBE Vector Trim End").setValue(DESIGN.progress);
        var st = contents(L).addProperty("ADBE Vector Graphic - Stroke");
        st.property("ADBE Vector Stroke Color").setValue(rgba);
        st.property("ADBE Vector Stroke Width").setValue(DESIGN.thick);
        st.property("ADBE Vector Stroke Line Cap").setValue(2); // round caps
        return L;
    }

    function addKnob() {
        var L = comp.layers.addShape();
        L.name = "Bar Knob";
        L.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group").name = "Knob";
        contents(L).addProperty("ADBE Vector Shape - Ellipse").property("ADBE Vector Ellipse Size").setValue([DESIGN.knob, DESIGN.knob]);
        contents(L).addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue(WHITE_RGBA);
        return L;
    }

    function addTimeText(name, sample, justify) {
        var L = comp.layers.addText(sample);
        L.name = name;
        var prop = textDoc(L);
        var td = prop.value;
        try { td.resetCharStyle(); td.resetParagraphStyle(); } catch (e) {}
        td.fontSize = DESIGN.textSize;
        td.applyFill = true;
        td.fillColor = [1, 1, 1];
        td.applyStroke = false;
        td.justification = justify;
        var font = pickFont();
        if (font) { try { td.font = font; } catch (e2) {} }
        prop.setValue(td);
        return L;
    }

    // ---------- helpers ----------

    function findSongLayer(c) {
        var i, sel = c.selectedLayers;
        for (i = 0; i < sel.length; i++) {
            if (sel[i].hasAudio && sel[i].name !== CTRL_NAME) return sel[i];
        }
        // Nothing usable selected: fall back to the only audio-only layer, if there is exactly one.
        var found = null, count = 0;
        for (i = 1; i <= c.numLayers; i++) {
            if (c.layer(i).hasAudio && !c.layer(i).hasVideo) { found = c.layer(i); count++; }
        }
        return count === 1 ? found : null;
    }

    function findLayer(c, name) {
        for (var i = 1; i <= c.numLayers; i++) if (c.layer(i).name === name) return c.layer(i);
        return null;
    }

    function pickFont() {
        try {
            if (app.fonts && app.fonts.getFontsByPostScriptName) {
                for (var i = 0; i < FONTS.length; i++) {
                    var hits = app.fonts.getFontsByPostScriptName(FONTS[i]);
                    if (hits && hits.length) return FONTS[i];
                }
            }
        } catch (e) {}
        return null;
    }

    // Re-fetch effects by name each time: adding effects invalidates older references.
    function addFx(layer, matchName, name, value) {
        layer.property("ADBE Effect Parade").addProperty(matchName).name = name;
        if (value !== undefined) fx(layer, name).property(1).setValue(value);
    }
    function fx(layer, name) { return layer.property("ADBE Effect Parade").property(name); }
    function xf(layer, matchName) { return layer.property("ADBE Transform Group").property(matchName); }
    function setXf(layer, matchName, value) { xf(layer, matchName).setValue(value); }
    function contents(layer) { return layer.property("ADBE Root Vectors Group").property(1).property("ADBE Vectors Group"); }
    function barPathProp(layer) { return contents(layer).property("ADBE Vector Shape - Group").property("ADBE Vector Shape"); }
    function strokeWidthProp(layer) { return contents(layer).property("ADBE Vector Graphic - Stroke").property("ADBE Vector Stroke Width"); }
    function textDoc(layer) { return layer.property("ADBE Text Properties").property("ADBE Text Document"); }

    function setExp(prop, code, errors) {
        prop.expression = code;
        if (prop.expressionError) errors.push(prop.propertyGroup(prop.propertyDepth).name + " > " + prop.name + ": " + prop.expressionError);
    }
})();
