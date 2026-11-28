// EP1: redesigns three scenes in place: Refund, End card, Paperwork. The comps keep their ids, durations and places in
// the main comp; only their layers are rebuilt, so nothing else in the edit moves. Safe to re-run. No motion blur.
//
// Refund and End card are one page. Same margins, same 30-dot month, same baseline, same hairline, cut together:
//   Refund    "refund" is typed at poster size, the month counts up on "30 days", then fills orange backwards on
//             "every single dollar back".
//   End card  hard cut to dark, the orange month holds its place (the matched cut), drains to the one dot: "Once. No subscription."
// Paperwork is an adding-machine tape: each item prints big on the bottom line, the next one pushes it up into the
// ledger, the rule draws under "and that", and "Final number." lands margin to margin with the orange full stop.
(function () {
  var S = "<project>";
  var LOGF = new File(S + "redesign_ad_log.txt"); LOGF.open("w"); LOGF.close();
  function lg(s) { LOGF.open("a"); LOGF.encoding = "UTF-8"; LOGF.writeln(s); LOGF.close(); }
  app.beginUndoGroup("EP1 redesign: refund, end card, paperwork");
  try {
    $.evalFile(new File(S + "lib.jsx")); $.evalFile(new File(S + "anim_lib.jsx")); $.evalFile(new File(S + "icons_lib.jsx"));
    CURVE.LIN = [0.3333, 0.3333, 0.6667, 0.6667];
    var P = {
      paper: hex("#E7E5E0"), ink: hex("#141413"), grey: hex("#8B8A85"), signal: hex("#F26A1F"),
      charcoal: hex("#1E1D1D"), chalk: hex("#EDEBE6"), list: hex("#F2F2F1")
    };
    var F = {reg: "HelveticaNowDisplay-Regular", med: "HelveticaNowDisplay-Medium", mono: "AzeretMono-Regular"};
    var M = 176, R = 1744;

    function compById(id) { for (var i = 1; i <= app.project.numItems; i++) if (app.project.item(i).id === id) return app.project.item(i); throw new Error("no comp " + id); }
    function wipe(c) { for (var i = c.numLayers; i >= 1; i--) c.layer(i).remove(); c.motionBlur = false; }
    function bgSolid(c, color, name) { var l = c.layers.addSolid(color, name, 1920, 1080, 1, c.duration); l.moveToEnd(); return l; }
    function grainL(c, amt) {
      var g = c.layers.addSolid([0.5, 0.5, 0.5], "FINISH grain", 1920, 1080, 1, c.duration);
      g.adjustmentLayer = true;
      var n = g.property("ADBE Effect Parade").addProperty("ADBE Noise");
      n.property("ADBE Noise-0001").setValue(amt);
      try { n.property("ADBE Noise-0002").setValue(0); } catch (e) {}
      g.moveToBeginning();
      return g;
    }
    function T(c, s, o) { return txt(c, s, o); }
    function root(l) { return l.property("ADBE Root Vectors Group"); }
    function gxf(g) { return g.property("ADBE Vector Transform Group"); }
    function holdKeys(prop, list) {
      var q;
      for (q = 0; q < list.length; q++) prop.setValueAtTime(list[q][0] / FR, list[q][1]);
      for (q = 0; q < list.length; q++) { var ix = prop.nearestKeyIndex(list[q][0] / FR); prop.setInterpolationTypeAtKey(ix, KeyframeInterpolationType.HOLD, KeyframeInterpolationType.HOLD); }
    }
    function linKeys(prop, list) { for (var q = 0; q < list.length; q++) prop.setValueAtTime(list[q][0] / FR, list[q][1]); }
    function textAnim(l, name, prop, v) {
      var an = l.property("ADBE Text Properties").property("ADBE Text Animators").addProperty("ADBE Text Animator");
      an.name = name;
      an.property("ADBE Text Animator Properties").addProperty(prop).setValue(v);
      return l.property("ADBE Text Properties").property("ADBE Text Animators").property(name).property("ADBE Text Animator Properties").property(prop);
    }
    function fillFx(l, col) {
      l.property("ADBE Effect Parade").addProperty("ADBE Fill");
      var p = l.property("ADBE Effect Parade").property("ADBE Fill").property("ADBE Fill-0002");
      p.setValue(col);
      return p;
    }
    function inkBox(c, s, o) {
      var t = T(c, s, {font: o.font, size: o.size, tracking: o.tracking || 0, color: [0, 0, 0], x: 0, y: 0, name: "tmp measure"});
      var r = t.sourceRectAtTime(0, false), v = {left: r.left, right: r.left + r.width, top: r.top, bottom: r.top + r.height};
      t.remove();
      return v;
    }
    function inkRight(c, s, o) { return inkBox(c, s, o).right; }
    // where glyph k of str starts, keeping the real kerning
    function originIn(c, str, k, o) { return k ? inkRight(c, str.substr(0, k + 1), o) - inkRight(c, str.charAt(k), o) : 0; }
    // the type rises out from behind the bottom of a band that stays put
    function riseIn(l, f0, n, size, curve, wide) {
      var lift = Math.round(size * 1.2), w = wide || 2400;       // the band runs well below the baseline so a descender isn't clipped while it settles
      addMask(l, "BAND", 0).property("ADBE Mask Shape").setValue(rectShape(-60, -Math.round(size * 0.86), w, Math.round(size * 0.38)));
      ak(textAnim(l, "RISE", "ADBE Text Position 3D", [0, lift, 0]), [[f0, [0, lift, 0]], [f0 + n, [0, 0, 0]]], curve || "G1");
      return l;
    }
    // a line set word by word, each word on its own frame, ink starting exactly on xInk
    function byWords(c, str, xInk, y, o, onsets, color, nm, n, curve) {
      var parts = str.split(" "), idx = 0, q, out = [], left = inkBox(c, parts[0], o).left;
      for (q = 0; q < parts.length; q++) {
        var ox = originIn(c, str, idx, o);
        var l = T(c, parts[q], {font: o.font, size: o.size, color: color, x: xInk - left + ox, y: y, tracking: o.tracking, name: nm + " — " + parts[q]});
        riseIn(l, onsets[q] - 2, n || 9, o.size, curve);
        out.push(l); idx += parts[q].length + 1;
      }
      return out;
    }
    function rule(c, y, x0, x1, col, w, opa, nm) {
      var l = shapeLayer(c, nm), g = grp(l, "rule");
      pathShape(g, [[x0, y], [x1, y]], false); addTrim(g); addStroke(g, col, w, opa);
      return l;
    }
    function ruleEnd(l) { return root(l).property("rule").property("ADBE Vectors Group").property("ADBE Vector Filter - Trim").property("ADBE Vector Trim End"); }

    // ---- the month, shared by Refund and End card: the only thing that holds still across the cut
    var MON = {d: 56, pitch: 76, cols: 7, n: 30, x: R - (6 * 76 + 56), y: M};
    var BASE = MON.y + 4 * MON.pitch + MON.d, HAIR = BASE + 40;       // the big word sits on the month's last row; the hairline under both
    var CAPS = 68, CAPY = HAIR + 79;                                  // the line under the month: "No subscription." at this size is the month's width
    function dayPos(i) { return [MON.x + MON.d / 2 + (i % MON.cols) * MON.pitch, MON.y + MON.d / 2 + Math.floor(i / MON.cols) * MON.pitch]; }
    function monthLayer(c, name, paint, d) {
      var l = shapeLayer(c, name), i;
      for (i = 0; i < MON.n; i++) {
        var g = grp(l, "day " + (i + 1));
        ellPath(g, 0, 0, d || MON.d); paint(g, i);
        gxf(g).property("ADBE Vector Position").setValue(dayPos(i));
      }
      return l;
    }
    function dayScale(l, i) { return gxf(root(l).property("day " + (i + 1))).property("ADBE Vector Scale"); }
    // order[k] pops from `from` to `to`, spread evenly from f0 to f1 (integer frames), each taking n
    function sweep(l, order, f0, f1, n, from, to, curve) {
      for (var k = 0; k < order.length; k++) {
        var f = f0 + Math.round(k * (f1 - f0) / Math.max(1, order.length - 1));
        ak(dayScale(l, order[k]), [[f, from], [f + n, to]], curve);
      }
    }
    function seq(a, b) { var o = [], i; if (a <= b) for (i = a; i <= b; i++) o.push(i); else for (i = a; i >= b; i--) o.push(i); return o; }
    var ON = [100, 100], OFF = [0, 0];

    // =================================================================== REFUND
    // local frame = (source s - 244.608) * 24. "email" 3, "refund" 24-37, "inside" 39, "of" 49, "30" 51, "days" 57,
    // "every" 76, "single" 83, "dollar" 90, "back" 96, "no" 110, "questions" 114, "asked" 120. Ends 137.
    (function () {
      var c = compById(7111); wipe(c); c.bgColor = P.paper;
      bgSolid(c, P.paper, "BG paper");
      var wo = {font: F.med, size: 340, tracking: -40}, box = inkBox(c, "refund", wo), wx = M - box.left, i, f;
      var lab = T(c, "SUBJECT", {font: F.mono, size: 20, color: P.ink, x: M, y: MON.y + 15, tracking: 100, name: "LABEL subject"});
      ak(OPA(lab), [[2, 0], [8, 100]], "G1");
      var hl = rule(c, HAIR, M, R, P.ink, 1, 28, "HAIRLINE");
      ak(ruleEnd(hl), [[1, 0], [19, 100]], "G6");
      var word = T(c, "refund", {font: wo.font, size: wo.size, color: P.ink, x: wx, y: BASE, tracking: wo.tracking, name: "WORD refund (typed)"});
      var an = word.property("ADBE Text Properties").property("ADBE Text Animators").addProperty("ADBE Text Animator");
      an.name = "TYPE — on the syllables";
      an.property("ADBE Text Animator Properties").addProperty("ADBE Text Opacity").setValue(0);
      an.property("ADBE Text Selectors").addProperty("ADBE Text Selector");
      var sel = word.property("ADBE Text Properties").property("ADBE Text Animators").property("TYPE — on the syllables").property("ADBE Text Selectors").property(1);
      try { sel.property("ADBE Text Range Advanced").property("ADBE Text Range Shape").setValue(1); } catch (e1) {}
      try { sel.property("ADBE Text Range Advanced").property("ADBE Text Selector Smoothness").setValue(0); } catch (e2) {}
      sel.property("ADBE Text Percent End").setValue(100);
      var fType = [24, 27, 31, 33, 35, 37], st = [[0, 0]], cx = [[0, [wx + box.left + 2, 0]]], gapC = 14, cw = 10;
      for (i = 1; i <= 6; i++) {
        st.push([fType[i - 1], i / 6 * 100]);
        cx.push([fType[i - 1], [wx + inkRight(c, "refund".substr(0, i), wo) + gapC, 0]]);
      }
      holdKeys(sel.property("ADBE Text Percent Start"), st);
      var caret = shapeLayer(c, "CARET"), gc = grp(caret, "caret");
      rectPath(gc, 0, BASE + box.top - 6, cw, -box.top + 26, 0); addFill(gc, P.signal);
      holdKeys(POS(caret), cx);
      // blinks while it waits, solid while typing, blinks again to the end
      var bl = [[0, 0]], on = true;
      for (f = 3; f < 24; f += 7) { bl.push([f, on ? 100 : 0]); on = !on; }
      bl.push([24, 100]); on = true;
      for (f = 37 + 12; f < 137; f += 12) { on = !on; bl.push([f, on ? 100 : 0]); }
      holdKeys(OPA(caret), bl);
      // the month: hollow on "inside", counts up on "30 days", the last day orange; orange runs back on "every single dollar back"
      var hollow = monthLayer(c, "MONTH hollow", function (g) { addStroke(g, P.ink, 2, 34); }, MON.d - 3);   // sits just inside the filled dot, so no ring shows round it
      sweep(hollow, seq(0, 29), 39, 48, 5, OFF, ON, "G3");
      var fill = monthLayer(c, "MONTH counts up", function (g, i) { addFill(g, i == 29 ? P.signal : P.ink); });
      sweep(fill, seq(0, 29), 51, 62, 4, OFF, ON, "G3");
      var back = monthLayer(c, "MONTH runs back orange", function (g) { addFill(g, P.signal); });
      dayScale(back, 29).setValue(OFF);                     // day 30 is already orange
      sweep(back, seq(28, 0), 76, 99, 5, OFF, ON, "G3");
      var cap = {font: F.med, size: CAPS, tracking: -20};
      byWords(c, "Inside of 30 days", MON.x, CAPY, cap, [39, 49, 51, 57], P.ink, "DAYS", 8);
      var big = {font: F.med, size: 104, tracking: -20};
      byWords(c, "Every single dollar back.", M, 792, big, [76, 83, 90, 96], P.ink, "BACK", 9);
      byWords(c, "No questions asked.", M, 904, big, [110, 114, 120], P.grey, "ASKED", 9);
      grainL(c, 2);
      lg("refund: word ink " + Math.round(box.left + wx) + "–" + Math.round(wx + box.right) + ", top " + Math.round(BASE + box.top) + ", month x " + MON.x + " y " + MON.y + "–" + BASE + ", hairline " + HAIR);
    })();

    // =================================================================== END CARD
    // local frame = (source s - 250.30) * 24. "go" 5, "to" 9, "dayrate" 14, ".video" 25-37, "link" 49, "is" 53, "down" 56, "below" 59-63. Ends 72.
    (function () {
      var c = compById(7142); wipe(c); c.bgColor = P.charcoal;
      bgSolid(c, P.charcoal, "BG charcoal");
      rule(c, HAIR, M, R, P.chalk, 1, 28, "HAIRLINE");
      var hollow = monthLayer(c, "MONTH hollow", function (g) { addStroke(g, P.chalk, 2, 34); }, MON.d - 3);
      var oranges = monthLayer(c, "MONTH orange — drains to one", function (g) { addFill(g, P.signal); });
      sweep(oranges, seq(29, 1), 2, 15, 5, ON, OFF, "G1");
      var po = {font: F.med, size: 500, tracking: -30}, pb = inkBox(c, "$49", po);
      var price = T(c, "$49", {font: po.font, size: po.size, color: P.chalk, x: M - pb.left, y: BASE, tracking: po.tracking, name: "PRICE"});
      addMask(price, "BEHIND the hairline", 0).property("ADBE Mask Shape").setValue(rectShape(-60, -700, 2000, HAIR - BASE));
      ak(textAnim(price, "RISE", "ADBE Text Position 3D", [0, 520, 0]), [[0, [0, 520, 0]], [11, [0, 0, 0]]], "G3");
      var cap = {font: F.med, size: CAPS, tracking: -20};
      byWords(c, "Once.", MON.x, CAPY, cap, [7], P.chalk, "TERMS", 8);
      byWords(c, "No subscription.", MON.x, CAPY + 70, cap, [10, 12], P.grey, "TERMS", 8);
      var TL = MON.pitch + MON.d, tx = R - TL, tyB = 904, ty = tyB - TL;   // the tile is the month's last two columns wide
      var uo = {font: F.med, size: 200, tracking: -12}, ub = inkBox(c, "dayrate.video", uo);
      var url = T(c, "dayrate.video", {font: uo.font, size: uo.size, color: P.chalk, x: M - ub.left, y: tyB, tracking: uo.tracking, name: "ADDRESS"});
      riseIn(url, 12, 10, uo.size, "G1");
      // the orange tile opens upward on "link"; the arrow drops through it on "down below"
      var tile = shapeLayer(c, "TILE"), gt = grp(tile, "tile");
      rectPath(gt, tx, ty, TL, TL, 0); addFill(gt, P.signal);
      gxf(root(tile).property("tile")).property("ADBE Vector Anchor").setValue([tx + TL / 2, tyB]);
      gxf(root(tile).property("tile")).property("ADBE Vector Position").setValue([tx + TL / 2, tyB]);
      ak(gxf(root(tile).property("tile")).property("ADBE Vector Scale"), [[47, [100, 0]], [56, [100, 100]]], "G1");
      var ax = tx + TL / 2, ay = ty + TL / 2, al = 38, ah = 27, sw = 10;
      function arrow(nm, keys, curves) {
        var a = shapeLayer(c, nm), g = grp(a, "arrow");
        pathShape(g, [[0, -al], [0, al - 4]], false); pathShape(g, [[-ah, al - ah], [0, al], [ah, al - ah]], false);
        addStroke(g, P.ink, sw, 100);
        root(a).property("arrow").property("ADBE Vectors Group").property("ADBE Vector Graphic - Stroke").property("ADBE Vector Stroke Line Join").setValue(1);
        addMask(a, "TILE", 0).property("ADBE Mask Shape").setValue(rectShape(tx, ty, tx + TL, tyB));
        ak(gxf(root(a).property("arrow")).property("ADBE Vector Position"), keys, curves);
        return a;
      }
      arrow("ARROW 1", [[49, [ax, ay - TL]], [56, [ax, ay]], [57, [ax, ay]], [63, [ax, ay + TL]]], ["G3", "LIN", "G2"]);
      arrow("ARROW 2", [[62, [ax, ay - TL]], [70, [ax, ay]]], "G3");
      grainL(c, 3);
      lg("end card: price ink " + Math.round(M) + "–" + Math.round(M + pb.right - pb.left) + ", top " + Math.round(BASE + pb.top) + ", bottom " + Math.round(BASE + pb.bottom) + "; url ink right " + Math.round(M + ub.right - ub.left) + ", tile x " + tx);
    })();

    // =================================================================== PAPERWORK
    // local frame = (source s - 352.80) * 24. "crew" 5, "invoices" 16, "payroll" 33, "and" 51, "that" 56, "final" 63, "number" 69-76. Ends 90.
    (function () {
      var c = compById(8742); wipe(c); c.bgColor = P.list;
      bgSolid(c, P.list, "BG list");
      var tk = -30, probe = inkBox(c, "Final number.", {font: F.med, size: 200, tracking: tk});
      var BIG = Math.floor(200 * (R - M) / (probe.right - probe.left)), ROW = 96, k = ROW / BIG * 100;
      var bo = {font: F.med, size: BIG, tracking: tk}, cap = 0.72 * BIG;
      var T0 = 232, RH = 128, y1 = T0 + RH - 34, y2 = T0 + 2 * RH - 34, SUM = T0 + 2 * RH, B = SUM + 64 + Math.round(cap), D1 = B + 52, D2 = D1 + 14;
      var bC = inkBox(c, "Crew invoices", bo), bP = inkBox(c, "Payroll", bo);
      lg("paper: BIG " + BIG + ", crew width " + Math.round(bC.right - bC.left) + ", baseline " + B + ", sum rule " + SUM + ", double " + D1);
      function bigLine(s, box, nm, f0, fDock, yRow) {
        // never past the margins: a line wider than the frame's measure starts a little smaller
        var fit = Math.min(1, (R - M) / (box.right - box.left)), x = M - box.left * fit;
        var l = T(c, s, {font: bo.font, size: BIG, color: P.ink, x: x, y: B, tracking: tk, name: nm});
        riseIn(l, f0, 9, BIG, "G1", 3000);
        ak(POS(l), [[fDock, [x, B]], [fDock + 10, [M - box.left * k / 100, yRow]]], "G4");
        ak(SCL(l), [[fDock, [fit * 100, fit * 100, 100]], [fDock + 10, [k, k, 100]]], "G4");
        return l;
      }
      var fA = 51;
      var r0 = rule(c, T0, M, R, P.ink, 1, 28, "RULE top"); ak(ruleEnd(r0), [[0, 0], [16, 100]], "G6");
      var r1 = rule(c, T0 + RH, M, R, P.ink, 1, 28, "RULE row 1"); ak(ruleEnd(r1), [[32, 0], [44, 100]], "G6");
      var rS = rule(c, SUM, M, R, P.ink, 3, 100, "RULE sum — and that"); ak(ruleEnd(rS), [[fA + 1, 0], [fA + 10, 100]], "G1");
      var l1 = bigLine("Crew invoices", bC, "LINE crew invoices", 3, 30, y1);
      var l2 = bigLine("Payroll", bP, "LINE payroll", 31, 47, y2);
      var pl = {font: F.reg, size: ROW, tracking: 0};
      function plus(y, f0, nm) {
        var p = T(c, "+", {font: pl.font, size: pl.size, color: P.ink, x: R, y: y, just: "R", name: nm});
        riseIn(p, f0, 7, ROW, "G1"); return p;
      }
      var p1 = plus(y1, 36, "PLUS 1"), p2 = plus(y2, 53, "PLUS 2");
      var gr = [l1, l2, p1, p2], i;
      for (i = 0; i < 4; i++) linKeys(fillFx(gr[i], P.ink), [[fA + 1, P.ink], [fA + 9, P.grey]]);
      // "Final" and "number" print on their own words, then the orange full stop stamps it
      var body = "Final number", xb = M - inkBox(c, "Final", bo).left, xn = xb + originIn(c, "Final number.", 6, bo);
      var f1 = T(c, "Final", {font: bo.font, size: BIG, color: P.ink, x: xb, y: B, tracking: tk, name: "TOTAL final"}); riseIn(f1, 60, 9, BIG, "G1");
      var f2 = T(c, "number", {font: bo.font, size: BIG, color: P.ink, x: xn, y: B, tracking: tk, name: "TOTAL number"}); riseIn(f2, 66, 9, BIG, "G1");
      var xd = xb + originIn(c, "Final number.", 12, bo), dotL = T(c, ".", {font: bo.font, size: BIG, color: P.signal, x: xd, y: B, tracking: tk, name: "TOTAL full stop"});
      var dr = dotL.sourceRectAtTime(0, false), da = [dr.left + dr.width / 2, dr.top + dr.height / 2];
      ANC(dotL).setValue(da); POS(dotL).setValue([xd + da[0], B + da[1]]);
      ak(SCL(dotL), [[75, [0, 0, 100]], [80, [100, 100, 100]]], "G3");
      var d1 = rule(c, D1, M, R, P.ink, 3, 100, "RULE total 1"), d2 = rule(c, D2, M, R, P.ink, 3, 100, "RULE total 2");
      ak(ruleEnd(d1), [[70, 0], [80, 100]], "G1"); ak(ruleEnd(d2), [[72, 0], [82, 100]], "G1");
      grainL(c, 2);
    })();

    // ---- solids the old layers left behind
    var gone = 0;
    for (var it = app.project.numItems; it >= 1; it--) {
      var s0 = app.project.item(it);
      if (s0 instanceof FootageItem && s0.mainSource instanceof SolidSource && s0.usedIn.length == 0 && /^(BG (paper|light|list|charcoal)|FINISH grain)$/.test(s0.name)) { s0.remove(); gone++; }
    }
    lg("removed " + gone + " unused solids");
    lg("done");
  } catch (err) { lg("FATAL line " + err.line + ": " + err.message); }
  app.endUndoGroup();
})();
