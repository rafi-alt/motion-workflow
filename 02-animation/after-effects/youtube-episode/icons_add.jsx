// EP1: adds the icon set to four scenes without redesigning them. Safe to re-run: every "ICON ..." layer is rebuilt
// and a shifted word's original position is kept in its layer comment. Uses the existing timing of each scene:
// an icon is drawn on with its word, on the same frame. No motion blur.
(function () {
  var S = "<project>";
  var LOGF = new File(S + "icons_add_log.txt"); LOGF.open("w"); LOGF.close();
  function lg(s) { LOGF.open("a"); LOGF.encoding = "UTF-8"; LOGF.writeln(s); LOGF.close(); }
  app.beginUndoGroup("EP1 icons");
  try {
    $.evalFile(new File(S + "lib.jsx")); $.evalFile(new File(S + "anim_lib.jsx")); $.evalFile(new File(S + "icons_lib.jsx"));
    var INK = hex("#141413"), GREY = hex("#8B8A85"), SIGNAL = hex("#F26A1F");

    function compById(id) { for (var i = 1; i <= app.project.numItems; i++) if (app.project.item(i).id === id) return app.project.item(i); throw new Error("no comp " + id); }
    function clearIcons(c) { for (var i = c.numLayers; i >= 1; i--) if (c.layer(i).name.indexOf("ICON ") == 0) c.layer(i).remove(); }
    function holdKeys(prop, list) {
      var q;
      for (q = 0; q < list.length; q++) prop.setValueAtTime(list[q][0] / FR, list[q][1]);
      for (q = 0; q < list.length; q++) { var ix = prop.nearestKeyIndex(list[q][0] / FR); prop.setInterpolationTypeAtKey(ix, KeyframeInterpolationType.HOLD, KeyframeInterpolationType.HOLD); }
    }
    // the position the layer had before this script first moved it
    function origPos(l) {
      var m = /^orig:(-?[\d.]+),(-?[\d.]+)$/.exec(l.comment || "");
      if (m) return [parseFloat(m[1]), parseFloat(m[2])];
      var p = POS(l).value; l.comment = "orig:" + p[0] + "," + p[1];
      return [p[0], p[1]];
    }
    function adopt(child, parent, x, y) { child.parent = parent; SCL(child).setValue([100, 100, 100]); POS(child).setValue([x, y]); }
    function frameOf(prop, k) { return Math.round(prop.keyTime(k) * FR); }
    function drawOn(l, f0, n) { ak(icEnd(l), [[f0, 0], [f0 + n, 100]], "G1"); }
    function textAnimProp(l, an, prop) { return l.property("ADBE Text Properties").property("ADBE Text Animators").property(an).property("ADBE Text Animator Properties").property(prop); }

    // ------------------------------------------------------------------ Budget
    (function () {
      var c = compById(7008); clearIcons(c);
      var words = ["Crew", "Gear", "Payroll", "Lunch"], keys = ["crew", "camera", "banknote", "cutlery"], H = 75, ICX = 238, WX = 298, i;
      var miss = c.layer("LINE Payroll — missed (outline)"), fMiss = Math.round(miss.inPoint * FR);
      POS(miss).setValue([WX, origPos(miss)[1]]);
      for (i = 0; i < 4; i++) {
        var w = c.layer("LINE " + words[i]), tk = c.layer("TICK " + words[i]), yb = origPos(w)[1], f0 = frameOf(SCL(tk), 1);
        POS(w).setValue([WX, yb]);
        var ic = icon(c, keys[i], ICX, yb - 37.5, H, INK, "ICON " + words[i]);
        ic.moveBefore(w);
        drawOn(ic, f0, 10);
        if (words[i] == "Payroll") {                       // goes orange and thin on the same frame the word turns to an orange outline
          holdKeys(icStroke(ic).property("ADBE Vector Stroke Color"), [[0, INK], [fMiss, SIGNAL]]);
          holdKeys(icStroke(ic).property("ADBE Vector Stroke Width"), [[0, ICON_SW * H / 87], [fMiss, 2]]);
        }
      }
      lg("budget: miss frame " + fMiss);
    })();

    // ------------------------------------------------------------------ Added for you (the card in the calculator scene)
    (function () {
      var c = compById(7041); clearIcons(c);
      var rows = ["Meals", "Payroll", "Tax"], keys = ["cutlery", "banknote", "percent"], H = 28, SHIFT = 46, i;
      for (i = 0; i < 3; i++) {
        var t = c.layer("ADDED " + rows[i]), p0 = origPos(t), par = t.parent;
        POS(t).setValue([p0[0] + SHIFT, p0[1]]);
        var slot = textAnimProp(t, "SLOT — drops into the row", "ADBE Text Position 3D"), fr0 = frameOf(slot, 1);
        var ic = icon(c, keys[i], 0, 0, H, INK, "ICON " + rows[i]);
        ic.moveBefore(t);
        adopt(ic, par, p0[0] + 17, p0[1] - 11);
        // the same move as the row's type and dot: drops into the row band, drawn with the row
        addMask(ic, "ROW band", 0).property("ADBE Mask Shape").setValue(rectShape(-30, -25, 30, 25));
        var g = ic.property("ADBE Root Vectors Group").property("icon");
        ak(g.property("ADBE Vector Transform Group").property("ADBE Vector Position"), [[fr0, [0, -44]], [fr0 + 8, [0, 0]]], "G3");
        lg("added " + rows[i] + ": slot from " + fr0 + ", parent " + (par ? par.name : "none") + ", at " + p0.join(","));
      }
    })();

    // ------------------------------------------------------------------ Call sheet z-fold: the icon is printed on the panel, above its word
    (function () {
      var sheet = compById(8785); clearIcons(sheet);
      var names = ["Location", "Meals", "Clients", "What to shoot", "How to shoot it"], keys = ["pin", "cutlery", "client", "frame", "tripod"];
      var H = 72, cap = 58, gap = 26, y0 = 96 + H + gap + cap, yN = 898, step = (yN - y0) / 4, i;
      for (i = 0; i < 5; i++) {
        var w = sheet.layer("WORD " + (i + 1) + " — " + names[i]), panel = sheet.layer("PANEL " + (i + 1) + " — " + names[i]);
        var p0 = origPos(w), y = Math.round(y0 + i * step);
        POS(w).setValue([p0[0], y]);
        var r = w.sourceRectAtTime(0, false);
        var ic = icon(sheet, keys[i], 0, 0, H, INK, "ICON " + names[i], {left: true});
        var half = POS(ic).value[0];                        // half the icon's ink width
        ic.moveBefore(w);
        adopt(ic, panel, p0[0] + r.left + half, y - cap - gap - H / 2);
        lg("z-fold " + names[i] + ": word " + p0.join(",") + " -> y " + y + ", ink left " + r.left.toFixed(1));
      }
    })();

    // ------------------------------------------------------------------ Pre-shoot list: both comps, the same gutter, so nothing jumps between them
    var LISTKEYS = ["banknote", "shield", "parking", "clock"], LISTH = 44;
    function gutter(c) {
      var x0 = POS(c.layer("HEAD")).valueAtTime(0, false)[0], x1 = POS(c.layer("ITEM 1")).valueAtTime(0, false)[0], adv = (x1 - x0) / 4;
      var r = c.layer("HEAD").sourceRectAtTime(0, false);
      return {x: x0 + 2.5 * adv, x1: x1, dy: r.top / 2};
    }
    (function () {
      var c = compById(7365); clearIcons(c);
      var g = gutter(c), mk = c.layer("MARKER — the line being said"), fNow = frameOf(OPA(mk), 2), i;
      for (i = 0; i < 4; i++) {
        var it = c.layer("ITEM " + (i + 1)), p = POS(it).valueAtTime(0, false);
        var ic = icon(c, LISTKEYS[i], 0, 0, LISTH, GREY, "ICON ITEM " + (i + 1));
        ic.moveBefore(it);
        if (i) adopt(ic, it, g.x - p[0], g.dy); else POS(ic).setValue([g.x, p[1] + g.dy]);
        drawOn(ic, 3 + 3 * i, 12);
        if (!i) holdKeys(icStroke(ic).property("ADBE Vector Stroke Color"), [[0, GREY], [fNow, INK]]);
      }
      lg("list 1: gutter " + g.x.toFixed(1) + ", dy " + g.dy.toFixed(1) + ", now " + fNow);
    })();
    (function () {
      var c = compById(8633); clearIcons(c);
      var g = gutter(c), i, q;
      for (i = 0; i < 4; i++) {
        var it = c.layer("ITEM " + (i + 1)), p = POS(it).valueAtTime(0, false);
        var fx = it.property("ADBE Effect Parade").property("ADBE Fill").property("ADBE Fill-0002");
        var ic = icon(c, LISTKEYS[i], 0, 0, LISTH, fx.keyValue(1), "ICON ITEM " + (i + 1));
        ic.moveBefore(it);
        adopt(ic, it, g.x - p[0], g.dy);
        var col = icStroke(ic).property("ADBE Vector Stroke Color");   // follows the line's colour, key for key
        for (q = 1; q <= fx.numKeys; q++) col.setValueAtTime(fx.keyTime(q), fx.keyValue(q));
      }
      lg("list 2: gutter " + g.x.toFixed(1) + ", dy " + g.dy.toFixed(1));
    })();

    // ------------------------------------------------------------------ no motion blur on anything new
    var ids = [7008, 7041, 8785, 7365, 8633], n, a;
    for (n = 0; n < ids.length; n++) { var C = compById(ids[n]); for (a = 1; a <= C.numLayers; a++) if (C.layer(a).name.indexOf("ICON ") == 0) C.layer(a).motionBlur = false; }
    lg("done");
  } catch (err) { lg("FATAL line " + err.line + ": " + err.message); }
  app.endUndoGroup();
})();
