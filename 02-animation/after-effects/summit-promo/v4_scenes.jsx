// SUMMIT Summit 2026 film v4, "the sponsor cut" (storyboard v4, 23 Nov 2026).
// Builds into "summit summit promo v4 - sponsor cut.aep", a Save As copy of the v3 project; v3 on disk is never written.
// New and changed scenes go in the "SUMMIT v4 - scenes" folder. Helpers and unchanged scenes come from v3_scenes.jsx.
// Card-back geometry: geo.json (sb4_build.py, the approved frames) and geo_auto.json (cardgeo.py, every other stat card,
// generated from the same traces()/pads() code). A card with no geometry yet is listed in <scratchpad>/v4needs.json.
// Run the copy in <scratchpad>/jsx3/ (AE's -r drops script paths with spaces). Rebuild selected scenes: ids in <scratchpad>/v4only.txt.
// ASCII only: every non-ASCII character is written as a \u escape.
var V4_MODE = true;
#include "v3_scenes.jsx"

LOGPATH = S + "v4scenes.log";
var V4 = PROJ_DIR + "summit summit promo v4 - sponsor cut.aep";
var FOLDER4_NAME = "SUMMIT v4 - scenes", MAIN4_NAME = "SUMMIT v4 - Sponsor Cut (preview)";
function readJSON(p) { var f = new File(p); if (!f.exists) return null; f.encoding = "UTF-8"; f.open("r"); var o = eval("(" + f.read() + ")"); f.close(); return o; }
var GEO = readJSON(S + "jsx3/geo.json"), GEO_AUTO = readJSON(S + "jsx3/geo_auto.json");
// v4 music fit (fit_music_v4.py): the v3 fit plus one bar for "Partners on show"; every scene, v3 functions included, reads its slots
var FIT4 = readJSON(S + "jsx3/music_fit_v4.json"); if (FIT4) FIT = FIT4;
function D4(id, def) { return dur(id, def); }

// v3 scene functions name their comps "v3 ..."; built here they become "v4 ...". CUR4 = the scene being built.
var _newComp3 = newComp, CUR4 = "";
newComp = function (name, d) { var n = String(name).replace(/^v3 /, "v4 "), m = n.match(/^v4 (\d\d)/); CUR4 = m ? m[1] : ""; return _newComp3(n, d); };

// ---- camera and entrances: one move per scene, each with a reason ----------------------------------
// v3's drift() moved every scene 14 px left (user, 23 Nov: "Why is everything panning to the left?"). Now each scene gets
// its own move, never the same as its neighbour's: a push toward the scene's focus, a pull back where scale is the point,
// a rise or a settle, and one leftward track (23, which follows the date axis in reading direction).
// f = the point a push converges on (comp px), s = scale % start -> end, d = content travel (px). Whole scene, ease in-out.
function ctr(r) { return [r.x, r.y]; }
var CQ = Math.round((H - 2 * M) * 9 / 16), CARDX = M + CQ + 64;   // biteScene geometry: the quote card's centre
var CAM4 = {
    "02": { s: [102, 104], d: [0, -18], why: "rises with 10,000+" },   // full-frame photo: scale margin (2-4% of 540 px) always covers the 18 px rise
    "03": { f: ctr(G(9, 0, 3, 3)), s: [100, 102.5], why: "pushes toward 60+" },
    "05": { f: [G(0, 0, 8, 6).x, G(0, 0, 8, 6).y + 0.07 * G(0, 0, 8, 6).h], s: [102.5, 100], why: "pulls back from Dhaka as the rings draw out" },
    "06": { f: [CARDX + (W - M - CARDX) / 2, H / 2], s: [100, 102], why: "pushes toward his words" },
    "07": { f: ctr(G(0, 0, 4, 6)), s: [100, 102.5], why: "pushes toward her question" },
    "08": { s: [100, 101], d: [20, 0], why: "travels right, toward 7" },
    "09": { s: [102.5, 100], why: "pulls back to the whole line-up" },
    "10": { s: [100, 101], d: [0, 16], why: "settles" },
    "11": { s: [100, 101], d: [0, -16], why: "rises" },
    "12": { s: [100, 101], d: [18, 0], why: "travels right" },
    "13": { s: [102.5, 100], why: "pulls back to show the hall" },
    "14": { s: [100, 102], why: "pushes in on the totals" },
    "17": { f: ctr(G(0, 0, 8, 6)), s: [100, 102.5], why: "pushes toward the chart" },
    "18": { s: [100, 101], d: [0, 16], why: "settles" },
    "19": { s: [102, 100], why: "pulls back" },
    "23": { s: [100, 101], d: [-24, 0], why: "tracks along the date axis" },
    "20": { f: ctr(R(M, 225, G(0, 1, 6, 5).w, 791)), s: [100, 102.5], why: "pushes toward 45.4M+" }
    // 15 and 16 carry their own camera (the gate push, the coverage pull-out): no added move
};
drift = function (c, D) {
    var cam = CAM4[CUR4];
    if (!cam) { log("CAM " + c.name + ": own camera"); return; }
    var f = cam.f || [W / 2, H / 2], d = cam.d || [0, 0], s = cam.s || [100, 101];
    var N = c.layers.addNull(c.duration); N.name = "Camera - " + cam.why;
    tr(N).property("ADBE Anchor Point").setValue(f); tr(N).property("ADBE Position").setValue(f);
    for (var i = 1; i <= c.numLayers; i++) {
        var L = c.layer(i);
        if (L.index == N.index || L.name == "BG" || L.name.indexOf("BG ") == 0 || L.name == "Vignette" || L.name == "Fade" || L.parent) continue;
        L.parent = N;
    }
    if (d[0] || d[1]) K(tr(N).property("ADBE Position"), [[0, f], [D - 0.01, [f[0] + d[0], f[1] + d[1]]]], "inout");
    K(tr(N).property("ADBE Scale"), [[0, [s[0], s[0]]], [D - 0.01, [s[1], s[1]]]], "inout");
    N.enabled = false;
    log("CAM " + c.name + ": " + cam.why);
};
// Tiles enter in the direction the camera travels (v3: every tile grew in). Scenes not listed keep "grow".
var ENTER4 = { "07": "up", "08": "left", "09": "down", "11": "up", "18": "fade", "19": "up" };
var _life3 = life;
life = function (rect, tIn, D, i, style) { return _life3(rect, tIn, D, i, style || ENTER4[CUR4]); };
// Photo zooms alternate: even tiles push in, odd tiles start wider and settle (v3: every tile pushed in at once).
var _phT3 = phT;
phT = function (c, name, item, rect, tIn, D, i, o) {
    var out = _phT3(c, name, item, rect, tIn, D, i, o);
    if (out && out.media && (i % 2 == 1) && !(o && o.push !== undefined)) {
        var sc = tr(out.media).property("ADBE Scale"); sc.expression = sc.expression.replace("time-inPoint", "outPoint-time");
    }
    return out;
};

// ---- card backs ---------------------------------------------------------------------------------
// The brand's circuit language: 45-degree traces ending in terminals (brand guide, campaign KV).
// Counted cards have one terminal per unit; each lights the moment the number reaches it.
var BACK = {
    star: { line: C.inkDark, lo: 30, dot: C.inkDark, ring: C.accent },   // orange card: dark traces, dark terminals
    plain: { line: C.ink, lo: 11, dot: C.accent, ring: C.surface },      // dark card: faint traces, orange terminals
    glass: { line: C.ink, lo: 16, dot: C.accent, ring: [42, 38, 48] }
};
function openShape(pts) { var s = new Shape(); s.vertices = pts; s.closed = false; return s; }
// The count runs value = to * (1 - (1-p)^3) and shows it rounded; terminal j lights on the frame the count first shows j+1.
function lightTime(j, n, tCount, countDur) { var k = Math.min(1, (j + 0.5) / n); return Math.floor((tCount + countDur * (1 - Math.pow(1 - k, 1 / 3))) * FPS) / FPS; }   // the frame before: fully lit when its number shows

function cardBack(c, name, states, tIn, tOut, g, tCount, countDur) {
    var st = BACK[g.mode] || BACK.plain, fd = 1 / FPS, i, j;
    var MT = tile(c, "T " + name + " back matte", states, { tIn: tIn, tOut: tOut, matte: true });
    var L = c.layers.addShape(); L.name = name + " back";
    var root = L.property("ADBE Root Vectors Group");
    root.addProperty("ADBE Vector Group").name = "Terminals";   // listed first = drawn on top
    root.addProperty("ADBE Vector Group").name = "Traces";
    var traces = function () { return L.property("ADBE Root Vectors Group").property("Traces"); };
    for (i = 0; i < g.paths.length; i++) {
        var p = traces().property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Group");
        p.property("ADBE Vector Shape").setValue(openShape(g.paths[i]));
    }
    var sk = traces().property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Stroke");
    sk.property("ADBE Vector Stroke Color").setValue(rgba(st.line));
    sk.property("ADBE Vector Stroke Width").setValue(2);
    sk.property("ADBE Vector Stroke Opacity").setValue(st.lo);
    try { sk.property("ADBE Vector Stroke Line Join").setValue(2); } catch (eJ) { }   // round joins, as in the frames
    // the board powers up with the count: traces 45% -> 100%
    K(traces().property("ADBE Vector Transform Group").property("ADBE Vector Group Opacity"), [[tCount, 45], [tCount + countDur, 100]], "out");
    var n = g.dots.length;
    for (j = 0; j < n; j++) {
        var term = function () { return L.property("ADBE Root Vectors Group").property("Terminals").property("ADBE Vectors Group"); };
        term().addProperty("ADBE Vector Group").name = "T" + (j + 1);
        var dc = function () { return term().property("T" + (j + 1)).property("ADBE Vectors Group"); };
        dc().addProperty("ADBE Vector Shape - Ellipse").property("ADBE Vector Ellipse Size").setValue([2 * g.r, 2 * g.r]);
        var rs = dc().addProperty("ADBE Vector Graphic - Stroke");   // above the fill, as SVG paints its stroke over the fill
        rs.property("ADBE Vector Stroke Color").setValue(rgba(st.ring)); rs.property("ADBE Vector Stroke Width").setValue(2.5);
        dc().addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue(rgba(st.dot));
        var tg = term().property("T" + (j + 1)).property("ADBE Vector Transform Group");
        tg.property("ADBE Vector Position").setValue(g.dots[j]);
        var t = lightTime(j, n, tCount, countDur);
        K(tg.property("ADBE Vector Scale"), [[t, [40, 40]], [t + 5 * fd, [100, 100]]], "out");
        K(tg.property("ADBE Vector Group Opacity"), [[t, 0], [t + fd, 100]], "out");
    }
    var tn = esc("T " + name);
    tr(L).property("ADBE Anchor Point").setValue([g.w / 2, g.h / 2]);   // geometry is card-local, top-left origin
    tr(L).property("ADBE Position").expression = 'thisComp.layer("' + tn + '").transform.position';
    tr(L).property("ADBE Scale").expression = 'var s=thisComp.layer("' + tn + '").content("Box").content("Rect").size;[s[0]/' + g.w + '*100,s[1]/' + g.h + '*100]';
    tr(L).property("ADBE Opacity").expression = 'thisComp.layer("' + tn + '").transform.opacity';
    L.inPoint = tIn; L.outPoint = tOut;
    L.setTrackMatte(MT, TrackMatteType.ALPHA);
    var T = c.layer("T " + name);
    if (T) { L.moveBefore(T); MT.moveBefore(L); }
    L.quality = LayerQuality.BEST;
    return L;
}

// Every stat card with a number gets its back. Approved frames' cards by alias; the rest by "comp|card" from geo_auto.json.
var GEO_ALIAS = { "v4 07 Campus partners|S39": "s07_39", "v4 05 Countries|S11": "s05_11", "v4 17 Media reach|S45": "s17_45" };
for (var ga = 0; ga < 8; ga++) GEO_ALIAS["v4 14 Impact - the event|G" + ga] = "s14_g" + ga;
var CARD_OVR = { "v4 07 Campus partners|S39": { numSty: "numM", labSty: "labelS", label: "Campus partners" } };   // as in frame v4_01
var NEEDS = [], BACKS = [];
function settledRect(states) { var b = null; for (var i = 0; i < states.length; i++) { var s = states[i][1]; if (!b || s.w * s.h > b.w * b.h) b = s; } return b; }
function unitsOf(num) { var m = String(num).match(/^(\d+)\+?$/); if (!m) return null; var n = parseInt(m[1], 10); return (n >= 1 && n <= 60) ? n : null; }   // > 60: decorative traces
var _statT3 = statT;
statT = function (c, name, states, tIn, tOut, o) {
    var key = c.name + "|" + name;
    if (CARD_OVR[key]) o = cp(o, CARD_OVR[key]);
    var out = _statT3(c, name, states, tIn, tOut, o);
    if (!o.num || o.back === false) return out;
    var g = GEO_ALIAS[key] ? (GEO ? GEO[GEO_ALIAS[key]] : null) : (GEO_AUTO ? GEO_AUTO[key] : null);
    var rc = settledRect(states), tT = o.tText !== undefined ? o.tText : tIn + 0.3;
    if (g) {
        if (Math.abs(g.w - rc.w) > 2 || Math.abs(g.h - rc.h) > 2) log("BACK size differs " + key + ": geometry " + g.w + "x" + g.h + ", card " + rc.w + "x" + rc.h);
        out.back = cardBack(c, name, states, tIn, tOut, g, tT, o.countDur || 1.1); BACKS.push(key + " (" + g.kind + ", " + g.dots.length + " terminals)");
    } else {
        NEEDS.push({ key: key, w: rc.w, h: rc.h, num: o.num, label: o.label || "", role: o.role || "plain",
                     numpx: sty(o.numSty || "num").size, labpx: sty(o.labSty || "label").size, pad: o.pad || 32, n: unitsOf(o.num) });
        log("BACK needs geometry: " + key);
    }
    return out;
};

// ---- drawing helpers for the new panels -----------------------------------------------------------
function commas(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
function ek(t0, d) { return 'var p=Math.min(1,Math.max(0,(time-' + t0.toFixed(3) + ')/' + d + '));var k=1-Math.pow(1-p,3);'; }   // countUp's ease
function precomp(name, w, h, D) { var pc = app.project.items.addComp(name, Math.round(w), Math.round(h), 1, D + TAIL, FPS); pc.parentFolder = FOLDER; pc.bgColor = rgb(C.bg); return pc; }
function follow(c, pc, T, tIn, tOut, name) {   // a panel precomp rides its tile: position, size (grow entrance, shrink exit), opacity
    var L = c.layers.add(pc); L.name = name; var tn = esc(T.name);
    tr(L).property("ADBE Anchor Point").setValue([pc.width / 2, pc.height / 2]);
    tr(L).property("ADBE Position").expression = 'thisComp.layer("' + tn + '").transform.position';
    tr(L).property("ADBE Scale").expression = 'var s=thisComp.layer("' + tn + '").content("Box").content("Rect").size;[s[0]/' + pc.width + '*100,s[1]/' + pc.height + '*100]';
    tr(L).property("ADBE Opacity").expression = 'thisComp.layer("' + tn + '").transform.opacity';
    L.inPoint = tIn; L.outPoint = tOut; L.moveBefore(T); L.quality = LayerQuality.BEST;
    return L;
}
function shp(comp, name, x, y) { var L = comp.layers.addShape(); L.name = name; tr(L).property("ADBE Anchor Point").setValue([0, 0]); tr(L).property("ADBE Position").setValue([x || 0, y || 0]); return L; }
function cont(L, g) { return L.property("ADBE Root Vectors Group").property(g).property("ADBE Vectors Group"); }
function grp(L, g) { L.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group").name = g; return cont(L, g); }
function addStroke(ct, col, w, op) { var s = ct.addProperty("ADBE Vector Graphic - Stroke"); s.property("ADBE Vector Stroke Color").setValue(rgba(col)); s.property("ADBE Vector Stroke Width").setValue(w); s.property("ADBE Vector Stroke Opacity").setValue(op === undefined ? 100 : op); }
function addFill(ct, col, op) { var f = ct.addProperty("ADBE Vector Graphic - Fill"); f.property("ADBE Vector Fill Color").setValue(rgba(col)); if (op !== undefined) f.property("ADBE Vector Fill Opacity").setValue(op); }
function addPath(ct, pts) { ct.addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape").setValue(openShape(pts)); }
function addRect(ct, w, h, x, y, rnd) { var r = ct.addProperty("ADBE Vector Shape - Rect"); r.property("ADBE Vector Rect Size").setValue([w, h]); r.property("ADBE Vector Rect Position").setValue([x || 0, y || 0]); r.property("ADBE Vector Rect Roundness").setValue(rnd || 0); return r; }
function lines(comp, name, paths, col, w, op) { var L = shp(comp, name), g = grp(L, "G"); for (var i = 0; i < paths.length; i++) addPath(cont(L, "G"), paths[i]); addStroke(cont(L, "G"), col, w, op); return L; }
function drawOn(L, t0, d) { var tp = cont(L, "G").addProperty("ADBE Vector Filter - Trim"); K(tp.property("ADBE Vector Trim End"), [[t0, 0], [t0 + d, 100]], "out"); }
function fadeIn(L, t0, d, to) { K(tr(L).property("ADBE Opacity"), [[t0, 0], [t0 + (d || 0.4), to === undefined ? 100 : to]], "out"); }
function fadeOutAt(L, t0, d) { var p = tr(L).property("ADBE Opacity"), v = p.numKeys ? p.keyValue(p.numKeys) : p.value; K(p, [[t0, v], [t0 + (d || 0.4), 0]], "in"); }
function dot(comp, name, x, y, r, fillC, ringC, ringW, t) {   // pops 40% -> 100% in 5 frames, like the terminals
    var L = shp(comp, name, x, y), g = grp(L, "G");
    cont(L, "G").addProperty("ADBE Vector Shape - Ellipse").property("ADBE Vector Ellipse Size").setValue([2 * r, 2 * r]);
    addStroke(cont(L, "G"), ringC, ringW); addFill(cont(L, "G"), fillC);
    K(tr(L).property("ADBE Scale"), [[t, [40, 40]], [t + 5 / FPS, [100, 100]]], "out"); fadeIn(L, t, 2 / FPS);
    return L;
}
var TX = {   // the frames' CSS, as AE text styles (Switzer 500 body, 400 small; Clash Display 600 numbers, 500 heads)
    ring: { font: "body", size: 19, track: 0 }, axis: { font: "body", size: 20, track: 0 }, tick: { font: "body", size: 22, track: 0 },
    cName: { font: "body", size: 24, track: 0 }, cDist: { font: "body", size: 20, track: 0 }, host: { font: "bodySemi", size: 26, track: 0 },
    small: { font: "bodyReg", size: 24, track: 0 }, foot: { font: "bodyReg", size: 20, track: 0 }, bar: { font: "body", size: 30, track: 0 },
    val: { font: "display", size: 34, track: 0 }, num76: { font: "display", size: 76, track: -15 }, labS: { font: "body", size: 28, track: 0 },
    date: { font: "body", size: 26, track: 0 }, post: { font: "body", size: 22, track: 0 }, tag: { font: "bodySemi", size: 22, track: 0 }
};

// ---- 05 countries: a radar from Dhaka (true bearing, great-circle distance, square-root scale) ----------------
function gcDist(la1, lo1, la2, lo2) {
    var r = Math.PI / 180, p1 = la1 * r, p2 = la2 * r, dl = (lo2 - lo1) * r;
    var d = 2 * 6371 * Math.asin(Math.sqrt(Math.pow(Math.sin((p2 - p1) / 2), 2) + Math.cos(p1) * Math.cos(p2) * Math.pow(Math.sin(dl / 2), 2)));
    var br = Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / r;
    return [d, (br + 360) % 360];
}
var DHAKA = [23.81, 90.41];
var CAPS = [["abroad", 27.47, 89.64], ["Nepal", 27.72, 85.32], ["Thailand", 13.76, 100.50], ["Sri Lanka", 6.93, 79.86], ["Malaysia", 3.14, 101.69],
            ["Singapore", 1.35, 103.82], ["Australia", -35.28, 149.13], ["Germany", 52.52, 13.40], ["United Kingdom", 51.51, -0.13]];
var CAP_DY = { "abroad": -14, "Nepal": 8, "Malaysia": 4, "Singapore": 4, "Germany": 16, "United Kingdom": -16 };
function radarDraw(pc, w, h, D) {
    var cx = w * 0.5, cy = h * 0.57, RR = h * 0.38, i;
    var rr = function (d) { return RR * Math.sqrt(d / 10000); };
    var rings = [1000, 5000, 10000];
    for (i = 0; i < 3; i++) {   // rings draw round, inside out, 0.12 s apart
        var RL = shp(pc, "Ring " + rings[i]); grp(RL, "G");
        var el = cont(RL, "G").addProperty("ADBE Vector Shape - Ellipse"); el.property("ADBE Vector Ellipse Size").setValue([2 * rr(rings[i]), 2 * rr(rings[i])]); el.property("ADBE Vector Ellipse Position").setValue([cx, cy]);
        addStroke(cont(RL, "G"), C.ink, 1, 10); drawOn(RL, 0.3 + i * 0.12, 0.9);
        var tl = text(pc, commas(rings[i]) + " km", TX.ring, C.muted, cx + rr(rings[i]) + 6, cy - 8, { tIn: 0.6 + i * 0.12, tOut: D, name: "Ring label " + rings[i] });
        fadeIn(tl, 0.6 + i * 0.12, 0.4);
    }
    var sp = [];
    for (var a = 0; a < 360; a += 45) sp.push([[cx, cy], [cx + RR * Math.sin(a * Math.PI / 180), cy - RR * Math.cos(a * Math.PI / 180)]]);
    fadeIn(lines(pc, "Spokes", sp, C.ink, 1, 5), 0.5, 0.6);
    var pts = [];
    for (i = 0; i < CAPS.length; i++) {
        var db = gcDist(DHAKA[0], DHAKA[1], CAPS[i][1], CAPS[i][2]), d = db[0], br = db[1];
        pts.push({ nm: CAPS[i][0], d: d, br: br, x: cx + rr(d) * Math.sin(br * Math.PI / 180), y: cy - rr(d) * Math.cos(br * Math.PI / 180) });
    }
    pts.sort(function (p, q) { return p.d - q.d; });   // lines draw out nearest first
    var lg = [];
    for (i = 0; i < pts.length; i++) {
        var p = pts[i]; p.t = 0.7 + 0.18 * i;
        drawOn(lines(pc, "Line " + p.nm, [[[cx, cy], [p.x, p.y]]], C.accent, 2, 55), p.t, 0.5);
        lg.push(p.nm + " " + Math.round(p.d) + " km " + Math.round(p.br) + " deg");
    }
    log("radar " + lg.join(", "));
    for (i = 0; i < pts.length; i++) dot(pc, "Dot " + pts[i].nm, pts[i].x, pts[i].y, 7, C.accent, C.surface, 3, pts[i].t + 0.42);
    dot(pc, "Dot Dhaka", cx, cy, 11, C.ink, C.surface, 3, 0.35);
    for (i = 0; i < pts.length; i++) {   // name + muted distance; right of the dot east of north-south, left of it west (three set by hand)
        p = pts[i];
        var right = (p.nm == "Germany" || p.nm == "abroad") ? true : (p.nm == "Malaysia" ? false : p.br < 180);
        var lx = right ? p.x + 16 : p.x - 16, base = p.y + (CAP_DY[p.nm] || 0) + 8.8, tt = p.t + 0.45;
        var A = text(pc, p.nm, TX.cName, C.ink, lx, base, { tIn: tt, tOut: D, name: "Name " + p.nm, just: right ? undefined : "right" });
        var B = text(pc, commas(Math.round(p.d)) + " km", TX.cDist, C.muted, lx, base, { tIn: tt, tOut: D, name: "Dist " + p.nm, just: right ? undefined : "right" });
        if (right) tr(B).property("ADBE Position").expression = 'var A=thisComp.layer("' + esc(A.name) + '");var r=A.sourceRectAtTime(5,false);[A.transform.position[0]+r.left+r.width+6,value[1]]';
        else tr(A).property("ADBE Position").expression = 'var B=thisComp.layer("' + esc(B.name) + '");var r=B.sourceRectAtTime(5,false);[B.transform.position[0]+r.left-6,value[1]]';
        reveal(A, tt, { by: 3, stagger: 0.03, dy: 12, dur: 0.45 }); reveal(B, tt + 0.06, { by: 3, stagger: 0.03, dy: 12, dur: 0.45 });
    }
    var hd = text(pc, "Dhaka", TX.host, C.ink, cx + 18, cy + 31.5, { tIn: 0.45, tOut: D, name: "Dhaka" });
    var hs = text(pc, "host", TX.cDist, C.muted, cx + 18, cy + 31.5, { tIn: 0.45, tOut: D, name: "Dhaka host" });
    tr(hs).property("ADBE Position").expression = 'var A=thisComp.layer("Dhaka");var r=A.sourceRectAtTime(5,false);[A.transform.position[0]+r.left+r.width+7,value[1]]';
    reveal(hd, 0.45, { by: 3, dy: 12, dur: 0.45 }); reveal(hs, 0.5, { by: 3, dy: 12, dur: 0.45 });
    var t1 = text(pc, "Countries participated", "h2", C.ink, 40, 81.6, { tIn: 0.2, tOut: D, name: "Title" }); reveal(t1, 0.25, { by: 3, stagger: 0.05, dy: 24 });
    var t2 = text(pc, "Participating countries include " + DOT + " distance from Dhaka", TX.small, C.muted, 40, 125.1, { tIn: 0.3, tOut: D, name: "Subtitle" }); reveal(t2, 0.35, { by: 3, stagger: 0.02, dy: 14 });
}
function s05v4() {
    var D = D4("05", 6.4), c = newComp("v4 05 Countries", D); bgLayer(c);
    var rMap = G(0, 0, 8, 6), rS11 = G(8, 0, 4, 3), rFo = G(8, 3, 4, 3);
    var Tm = tile(c, "T Radar", life(rMap, 0, D, 0), { tIn: 0, tOut: D, color: [20, 18, 23] });
    var pc = precomp("v4 05a Radar", rMap.w, rMap.h, D); radarDraw(pc, rMap.w, rMap.h, D);
    follow(c, pc, Tm, 0, D, "Radar");
    statT(c, "S11", life(rS11, 0.08, D, 3), 0.08, D, { num: "11", label: "Countries participated", role: "star", numSty: "numM", labSty: "labelS", tText: 0.45 });
    phT(c, "Audience", V("C0197.MP4"), rFo, 0.16, D, 4);
    drift(c, D); return c;
}

// ---- 15 partners on show: the gate pushes in; tags mark the real placements and track the push -------------------
function tagLabel(c, str, lx, ly, P, t, T, name) {   // accent pill, 22 px semibold, padding 6 x 12; P maps a frame point to its tracked point
    var tx = text(c, str, TX.tag, C.inkDark, lx + 12, ly + 27.6, { tIn: t, tOut: c.duration, name: name + " text" });
    tr(tx).property("ADBE Position").expression = P(lx + 12, ly + 27.6);
    var pl = shp(c, name + " pill"); grp(pl, "G"); var rc = addRect(cont(pl, "G"), 100, 39, 0, 0, 4); addFill(cont(pl, "G"), C.accent);
    cont(pl, "G").property("ADBE Vector Shape - Rect").property("ADBE Vector Rect Size").expression = 'var r=thisComp.layer("' + esc(tx.name) + '").sourceRectAtTime(4,false);[r.width+24,39]';
    tr(pl).property("ADBE Position").expression = 'var r=thisComp.layer("' + esc(tx.name) + '").sourceRectAtTime(4,false);var q=' + P(lx, ly + 19.5) + ';[q[0]+(r.width+24)/2,q[1]]';
    pl.inPoint = t; pl.moveAfter(tx);
    fadeIn(pl, t, 0.3); reveal(tx, t + 0.04, { by: 3, stagger: 0.04, dy: 10, dur: 0.4 });
    fadeWith(pl, T); fadeWith(tx, T);
}
function tagBox(c, name, fx, fy, fw, fh, P, S_, t, T) {   // 2 px accent outline, radius 6; settles from 108% as it appears
    var L = shp(c, name); grp(L, "G"); addRect(cont(L, "G"), fw + 2, fh + 2, 0, 0, 6); addStroke(cont(L, "G"), C.accent, 2);
    cont(L, "G").property("ADBE Vector Shape - Rect").property("ADBE Vector Rect Size").expression = 'var s=' + S_ + ';[' + (fw + 2) + '*s,' + (fh + 2) + '*s]';
    tr(L).property("ADBE Position").expression = P(fx + fw / 2 + 2, fy + fh / 2 + 2);
    L.inPoint = t; K(tr(L).property("ADBE Scale"), [[t, [108, 108]], [t + 0.5, [100, 100]]], "out"); fadeIn(L, t, 0.3); fadeWith(L, T);
    return L;
}
function s15P() {
    var D = D4("15", 6.32), c = newComp("v4 15 Partners on show", D); bgLayer(c);
    var rG = G(0, 0, 8, 6), gp = G(8, 0, 4, 6), pw = gp.w, ph = pw * 1.25, rP = R(gp.x - gp.w / 2, M + (H - 2 * M - ph) / 2, pw, ph);
    var TG = tile(c, "T Gate", life(rG, 0, D, 0), { tIn: 0, tOut: D, matte: true });
    var it = P("SK_06929"); if (!it) return c;
    var gw = it.width, gh = it.height, x0 = Math.floor(gw * 0.355), x1 = Math.floor(gw * 0.705), y0 = Math.floor(gh * 0.33), y1 = Math.floor(gh * 0.7);
    var k = Math.max(rG.w / (x1 - x0), rG.h / (y1 - y0));   // the frame's crop, cover-fitted: BRAC Bank / Axentec gate panels
    var GL = c.layers.add(it); GL.name = "Gate SK_06929"; GL.inPoint = 0; GL.outPoint = D;
    tr(GL).property("ADBE Anchor Point").setValue([(x0 + x1) / 2, (y0 + y1) / 2]); tr(GL).property("ADBE Position").setValue([rG.x, rG.y]);
    K(tr(GL).property("ADBE Scale"), [[0, [92 * k, 92 * k]], [D - 0.01, [100 * k, 100 * k]]], "inout");
    GL.moveAfter(TG); GL.setTrackMatte(TG, TrackMatteType.ALPHA); fadeWith(GL, TG);
    GL.quality = LayerQuality.BEST; try { GL.samplingQuality = LayerSamplingQuality.BICUBIC; } catch (eS) { }
    var S_ = 'thisComp.layer("Gate SK_06929").transform.scale[0]/' + (100 * k).toFixed(4);
    var PG = function (x, y) { return '(function(){var s=' + S_ + ';return [' + rG.x + '+(' + (x - rG.x).toFixed(2) + ')*s,' + rG.y + '+(' + (y - rG.y).toFixed(2) + ')*s];})()'; };
    var P0 = function (x, y) { return '[' + x.toFixed(2) + ',' + y.toFixed(2) + ']'; };
    var post = mtile(c, "Post 01", imp(FT + "External posts captures/01_ig.png"), life(rP, 0.12, D, 1), 0.12, D, { push: 0, alignX: -1, zoom: 1 / 1.04, noGrade: true });
    tagBox(c, "Tag box Entry gate", 858, 622, 150, 170, PG, S_, 1.2, TG);
    tagLabel(c, "Entry gate", 1022, 688, PG, 1.32, TG, "Tag Entry gate");
    tagBox(c, "Tag box KV", 1606, 618, 166, 204, P0, '1', 1.6, post.tile);
    tagLabel(c, "KV in a news post", 1392, 700, P0, 1.72, post.tile, "Tag KV");
    drift(c, D); return c;
}

// ---- 17 estimated media reach: one series, values at the tips, the client's footnote, glass over the broadcast --------
function chartDraw(pc, w, h, D) {
    var rows = [["Online", 37.3, 1], ["TV", 6.25, 2], ["Print", 1.85, 2]], L0 = 170, L1 = w - 150, top0 = 250, i;
    var sc = function (v) { return (L1 - L0) * v / 40; };
    for (var t = 0; t <= 40; t += 10) {
        var gx = L0 + sc(t), gl = lines(pc, "Grid " + t, [[[gx, top0 - 40], [gx, top0 + 3 * 150 - 50]]], C.ink, 1, t ? 8 : 22);
        fadeIn(gl, 0.4 + t * 0.006, 0.5);
        var tl = text(pc, t ? t + "M" : "0", TX.tick, C.muted, gx, top0 + 3 * 150 - 14, { tIn: 0.45, tOut: D, name: "Tick " + t, just: "center" }); fadeIn(tl, 0.45 + t * 0.006, 0.5);
    }
    for (i = 0; i < rows.length; i++) {
        var by = top0 + i * 150, BW = sc(rows[i][1]), t0 = 0.8 + 0.4 * i, d = 1.1;
        var nm = text(pc, rows[i][0], TX.bar, C.ink, L0 - 24, by + 26, { tIn: t0 - 0.15, tOut: D, name: "Bar name " + rows[i][0], just: "right" });
        reveal(nm, t0 - 0.12, { by: 3, dy: 14, dur: 0.5 });
        var B = shp(pc, "Bar " + rows[i][0]); grp(B, "G");
        var tip = addRect(cont(B, "G"), 1, 36, L0, by + 18, 4); var base = addRect(cont(B, "G"), 1, 36, L0, by + 18, 0); addFill(cont(B, "G"), C.accent);
        var rs = cont(B, "G");   // rounded at the tip, square at the baseline: a rounded rect plus a square one over its left half
        rs.property(1).property("ADBE Vector Rect Size").expression = ek(t0, d) + '[Math.max(0.01,' + BW.toFixed(2) + '*k),36]';
        rs.property(1).property("ADBE Vector Rect Position").expression = ek(t0, d) + '[' + L0 + '+' + BW.toFixed(2) + '*k/2,' + (by + 18) + ']';
        rs.property(2).property("ADBE Vector Rect Size").expression = ek(t0, d) + '[Math.max(0.01,' + BW.toFixed(2) + '*k/2),36]';
        rs.property(2).property("ADBE Vector Rect Position").expression = ek(t0, d) + '[' + L0 + '+' + BW.toFixed(2) + '*k/4,' + (by + 18) + ']';
        B.inPoint = t0;
        var vl = text(pc, rows[i][1] + "M", TX.val, C.ink, L0 + 16, by + 27, { tIn: t0, tOut: D, name: "Bar value " + rows[i][0] });
        tr(vl).property("ADBE Position").expression = ek(t0, d) + '[' + L0 + '+' + BW.toFixed(2) + '*k+16,' + (by + 27) + ']';
        countUp(vl, t0, d, [{ to: rows[i][1], dec: rows[i][2] }], "{0}M"); fadeIn(vl, t0, 0.25);
    }
    var t1 = text(pc, "Estimated media reach", "h2", C.ink, 44, 85.6, { tIn: 0.2, tOut: D, name: "Title" }); reveal(t1, 0.25, { by: 3, stagger: 0.05, dy: 24 });
    var t2 = text(pc, "By channel, from 412 coverage instances", TX.small, C.muted, 44, 129.1, { tIn: 0.3, tOut: D, name: "Subtitle" }); reveal(t2, 0.35, { by: 3, stagger: 0.02, dy: 14 });
    var ft = text(pc, "Audience estimates adjusted down 10% for overlap across platforms. Digital extensions of TV\rcoverage are not included.", TX.foot, C.muted, 44, h - 36 - 6.3 - 26, { tIn: 2.4, tOut: D, leading: 26, name: "Footnote" });
    reveal(ft, 2.45, { by: 4, stagger: 0.08, dy: 10 });
}
function s17v4() {
    var D = D4("17", 5.6), c = newComp("v4 17 Media reach", D); bgLayer(c);
    var bv = findBy("BVNEWS24");
    bgFull(c, bv, D, { src: 18.0, blur: 48, exp: -0.86, s0: 1.45, s1: 1.5,   // 1.45: the channel's corner graphics and ticker stay out of frame, even blurred
         name: "BG Bangla Vision broadcast (BVNEWS24, blurred)" });
    var rC = G(0, 0, 8, 6), T = glassTile(c, "Chart", life(rC, 0.1, D, 0), 0.1, D);
    var pc = precomp("v4 17a Reach chart", rC.w, rC.h, D); chartDraw(pc, rC.w, rC.h, D);
    follow(c, pc, T, 0.1, D, "Reach chart");
    statT(c, "S45", life(G(8, 0, 4, 3), 0.18, D, 1), 0.18, D, { role: "star", num: "45.4M+", numSty: "numM", label: "Estimated media reach", labSty: "labelS", tText: 0.5, countDur: 1.3 });
    phT(c, "Broadcast", bv, G(8, 3, 4, 3), 0.26, D, 2, { src: 21.0, alignX: -1 });   // 21-26.3 s: stage, then the panel; left-aligned keeps the Bangla Vision logo (TV proof), drops the ad bug; ticker starts at 27 s
    drift(c, D); return c;
}

// ---- 18 billboards: six CCTV feeds; the daily range on a 0-10M scale and 25 marks, one per location ------------------
function rangeDraw(pc, w, h, D) {
    var tT = 0.6, cs = countSpec("5.6" + ND + "8.4M");
    var nm = text(pc, "5.6" + ND + "8.4M", TX.num76, C.ink, 36, 94.5, { tIn: tT, tOut: D, name: "Range" });
    reveal(nm, tT, { dy: 40, by: 1, stagger: 0.025, dur: 0.55 }); countUp(nm, tT, 1.1, cs.specs, cs.fmt);
    var lb = text(pc, "Daily movement\racross 25 locations", TX.labS, C.muted, 36, 143.4, { tIn: tT + 0.1, tOut: D, leading: 33.6, name: "Range label" }); reveal(lb, tT + 0.12, { dy: 24 });
    var ax0 = 36, ax1 = w - 36, ay = 330, s2 = function (v) { return ax0 + (ax1 - ax0) * v / 10; };
    for (var t = 0; t <= 10; t += 5) {
        fadeIn(lines(pc, "Scale tick " + t, [[[s2(t), ay - 70], [s2(t), ay + 22]]], C.ink, 1, 10), 0.8 + t * 0.02, 0.4);
        var tl = text(pc, t ? t + "M" : "0", TX.axis, C.muted, s2(t), ay + 52, { tIn: 0.8, tOut: D, name: "Scale label " + t, just: "center" }); fadeIn(tl, 0.85 + t * 0.02, 0.4);
    }
    var trk = shp(pc, "Scale track"); grp(trk, "G"); addRect(cont(trk, "G"), ax1 - ax0, 12, (ax0 + ax1) / 2, ay, 6); addFill(cont(trk, "G"), C.ink, 8); fadeIn(trk, 0.85, 0.4);
    var b0 = s2(5.615), BW = s2(8.385) - b0, bd = shp(pc, "Daily range band"); grp(bd, "G");   // grows left to right with the count
    addRect(cont(bd, "G"), BW, 28, b0 + BW / 2, ay, 4); addFill(cont(bd, "G"), C.accent);
    cont(bd, "G").property(1).property("ADBE Vector Rect Size").expression = ek(tT, 1.1) + '[Math.max(0.01,' + BW.toFixed(2) + '*k),28]';
    cont(bd, "G").property(1).property("ADBE Vector Rect Position").expression = ek(tT, 1.1) + '[' + b0.toFixed(2) + '+' + BW.toFixed(2) + '*k/2,' + ay + ']';
    bd.inPoint = tT;
    var cap = text(pc, "25 LED billboard locations", TX.small, C.muted, 36, 494.4, { tIn: 1.2, tOut: D, name: "Locations caption" }); reveal(cap, 1.22, { by: 3, stagger: 0.02, dy: 14 });
    for (var k2 = 0; k2 < 25; k2++) {   // one outlined screen per location, in reading order
        var mx = 36 + (k2 % 5) * ((w - 72) / 4), my = 560 + Math.floor(k2 / 5) * 62, tk = 1.3 + k2 * 0.04;
        var mk = shp(pc, "Location " + (k2 + 1), mx, my); grp(mk, "G"); addRect(cont(mk, "G"), 32, 22, 0, 0, 3); addStroke(cont(mk, "G"), C.accent, 2);
        mk.inPoint = tk; K(tr(mk).property("ADBE Scale"), [[tk, [60, 60]], [tk + 0.3, [100, 100]]], "out"); fadeIn(mk, tk, 0.2);
    }
}
function s18v4() {
    var D = D4("18", 6.4), c = newComp("v4 18 Billboards", D); bgLayer(c);
    var nm = ["1 - Dhanmondi 27", "2 - Mirpur 10 Circle", "3 - Zigatola", "4 - Sonargaon Hotel Mor", "5 - Airport Circle", "6 - Gulshan Shooting Club"];
    var cells = [[0, 0], [3, 0], [6, 0], [0, 3], [3, 3], [6, 3]], first = null;
    for (var i = 0; i < 6; i++) {
        var m = phT(c, "CCTV " + (i + 1), imp(CCTV + "Billboard CCTV " + nm[i] + ".mp4"), G(cells[i][0], cells[i][1], 3, 3), i * 0.05, D, i, { src: 0.5, push: 0.002 });
        if (i == 0) first = m;
    }
    if (first && first.media) {        // feed 7 takes over screen 1 at 3.4 s (hard switch, like a monitor wall)
        first.media.outPoint = 3.4;
        media(c, imp(CCTV + "Billboard CCTV 7 - Science Lab.mp4"), first.tile, 3.4, D, { src: 0.5, push: 0.002, name: "CCTV 7 (cycles in)" });
    }
    var rr = G(9, 0, 3, 6), T = glassTile(c, "Daily", life(rr, 0.3, D, 6), 0.3, D);
    var pc = precomp("v4 18a Daily range", rr.w, rr.h, D); rangeDraw(pc, rr.w, rr.h, D);
    follow(c, pc, T, 0.3, D, "Daily range");
    drift(c, D); return c;
}

// ---- 23 byte-size media: the real posts on the day each page published them -------------------------------------------
function s23v4() {
    var D = D4("23", 6.2), c = newComp("v4 23 Byte-size media", D); bgLayer(c);
    var EP = FT + "External posts captures/", ay = 540, pw = 270, ph = 338, i, j;
    var t1 = text(c, "Byte-size media", "h2", C.ink, M, ay - 92 + 45.6, { tIn: 0.1, tOut: D, name: "Title" }); reveal(t1, 0.15, { by: 3, stagger: 0.05, dy: 24, tOut: D - 0.05 });
    var t2 = text(c, "Posts by 7 news pages.\rEach posted on Facebook and Instagram.", TX.small, C.muted, M, ay - 92 + 56.7 + 12 + 24.4, { tIn: 0.25, tOut: D, leading: 31.2, name: "Subtitle" });
    reveal(t2, 0.3, { by: 4, stagger: 0.1, dy: 16, tOut: D - 0.05 });
    var axis = lines(c, "Date axis", [[[620, ay + 1], [W - M, ay + 1]]], C.ink, 2, 18); drawOn(axis, 0.3, 1.0); fadeOutAt(axis, D - 0.55, 0.45);
    var days = [["24 June 2026", [["01", 640, "up", "The Front Page"], ["02", 926, "up", "Vault"], ["05", 783, "down", "The Headlines"]], 0.5],
                ["25 June 2026", [["04", 1282, "up", "Cablgram"], ["06", 1568, "up", "Infogram"], ["07", 1282, "down", "Dhaka Chronicles"], ["08", 1568, "down", "Sozoo Today"]], 1.4]];
    var n = 0;
    for (i = 0; i < days.length; i++) {
        var x0 = days[i][1][0][1], td = days[i][2];
        var tick = shp(c, "Date tick " + i, x0 + 1.5, ay + 1); grp(tick, "G"); addRect(cont(tick, "G"), 3, 28, 0, 0, 0); addFill(cont(tick, "G"), C.accent);
        tick.inPoint = td; K(tr(tick).property("ADBE Scale"), [[td, [100, 0]], [td + 0.3, [100, 100]]], "out"); fadeOutAt(tick, D - 0.55, 0.45);
        var dl = text(c, days[i][0], TX.date, C.ink, x0 + 26, ay + 6.5, { tIn: td, tOut: D, name: "Date " + i });
        var bx = shp(c, "Date box " + i); grp(bx, "G"); addRect(cont(bx, "G"), 100, 32, 0, 0, 0); addFill(cont(bx, "G"), C.bg);   // hides the axis behind the label
        cont(bx, "G").property(1).property("ADBE Vector Rect Size").expression = 'var r=thisComp.layer("Date ' + i + '").sourceRectAtTime(4,false);[r.width+24,32]';
        tr(bx).property("ADBE Position").expression = 'var r=thisComp.layer("Date ' + i + '").sourceRectAtTime(4,false);[' + (x0 + 14) + '+(r.width+24)/2,' + (ay - 3) + ']';
        bx.inPoint = td; bx.moveAfter(dl);
        reveal(dl, td + 0.04, { by: 3, stagger: 0.05, dy: 12, tOut: D - 0.05 });
        for (j = 0; j < days[i][1].length; j++) {
            var sp = days[i][1][j], px = sp[1], py = sp[2] == "up" ? ay - 52 - ph : ay + 52, t = td + 0.2 + j * 0.15;
            var rc = R(px, py, pw, ph); rc.r = 8;
            var st = seq([[t, cp(rc, { x: rc.x - 60, o: 0 }), "out"], [t + 0.8, cp(rc, { o: 100 })]], exitTo(rc, "shrink", D - EXT - 0.2 + Math.min(8, n) * 0.025, EXT));
            var mt = mtile(c, "Post " + sp[0], imp(EP + sp[0] + "_ig.png"), st, t, D, { push: 0, alignX: -1, zoom: 1 / 1.04, noGrade: true });
            var nl = text(c, sp[3], TX.post, C.ink, px, (sp[2] == "up" ? py - 36 : py + ph + 10) + 21.6, { tIn: t + 0.25, tOut: D, name: "Outlet " + sp[3] });
            reveal(nl, t + 0.28, { by: 3, stagger: 0.04, dy: 12 }); fadeWith(nl, mt.tile);
            n++;
        }
    }
    drift(c, D); return c;
}

// ---- 20 impact at a glance, the reach: the client-dropped figures are gone --------------------------------------------
function s20v4() {
    var D = D4("20", 6.0), c = newComp("v4 20 Impact - the reach", D); bgLayer(c);
    title(c, "Impact at a glance", DOT + " the reach", D);
    var gx = G(0, 1, 6, 5), x6 = M + 6 * (CW + GUT), w3 = 3 * CW + 2 * GUT, w6 = 6 * CW + 5 * GUT;
    statT(c, "R0", life(R(M, 225, gx.w, 791), 0.2, D, 0), 0.2, D, { role: "star", num: "45.4M+", numSty: "big", label: "Estimated media reach", tText: 0.5, pad: 40, countDur: 1.3 });
    statT(c, "R1", life(R(x6, 225, w3, 387.5), 0.28, D, 1), 0.28, D, { num: "412", numSty: "n66", label: "Media coverage\rinstances", labSty: "labelS", tText: 0.58 });
    statT(c, "R2", life(R(x6 + w3 + GUT, 225, w3, 387.5), 0.34, D, 2), 0.34, D, { num: APX + "2.97M", numSty: "n66", label: "Owned social visibility", labSty: "labelS", tText: 0.64 });
    statT(c, "R3", life(R(x6, 225 + 403.5, w6, 387.5), 0.40, D, 3), 0.40, D, { num: "5.6" + ND + "8.4M", numSty: "n66", label: "Daily billboard movement\racross 25 locations", labSty: "labelS", tText: 0.70 });
    drift(c, D); return c;
}

function s14v4() {                 // impact at a glance, the event (the approved sample); backs come from the statT wrapper
    var D = dur("14", 6.0), c = newComp("v4 14 Impact - the event", D); bgLayer(c);
    title(c, "Impact at a glance", DOT + " the event", D);
    var ev = [["10,000+", "Event footfall"], ["60+", "Sponsors & partners"], ["50+", "Exhibition stalls"], ["11", "Countries participated"],
              ["39", "Campus partners"], ["7", "International keynotes"], ["35+", "National speakers"], ["11", "Panel discussions"]];
    for (var k = 0; k < 8; k++) {
        var r = G((k % 4) * 3, 1 + Math.floor(k / 4) * 2, 3, 2), t = 0.2 + k * 0.06;
        statT(c, "G" + k, life(r, t, D, k), t, D, { num: ev[k][0], label: ev[k][1], role: k == 0 ? "star" : "plain", numSty: "numS", labSty: "labelS", tText: t + 0.3 });
    }
    var g5 = G(0, 5, 12, 1), rf = R(g5.x - g5.w / 2, g5.y - g5.h / 2, g5.w, 110);
    statT(c, "Workshops", life(rf, 0.7, D, 8, "fade"), 0.7, D, { note: "3 days of workshops  " + DOT + "  4 workshop topics  " + DOT + "  7 instructors  " + DOT + "  20 fellows  " + DOT + "  100+ workshop participants", tText: 0.9, pad: 32 });
    drift(c, D); return c;
}

// ---- 4:00 cut: the new beats (Storyboard v4.1, approved 23 Nov) ----------------------------------------
// Every picture is client footage; no text is added that the footage or the client's facts do not carry.
// Bite cuts sit in measured silences (scratchpad v4/a*.raw, 20 ms RMS) and were re-transcribed segment by segment.
CAM4["24"] = { f: ctr(G(5, 0, 7, 6)), s: [100, 102.5], why: "pushes toward the registration queue" };
CAM4["25"] = { f: [W * 0.56, H * 0.34], s: [100, 102], why: "pushes toward the stage screen" };
CAM4["26"] = { s: [100, 101], d: [0, -14], why: "rises" };
CAM4["27"] = { f: ctr(G(8, 4, 4, 2)), s: [100, 102], why: "pushes toward 100+" };
CAM4["28"] = { s: [100, 101], d: [0, 12], why: "settles" };
CAM4["29"] = { s: [100, 101], d: [18, 0], why: "travels right, toward the crests" };
CAM4["30"] = { s: [100, 101], d: [0, 14], why: "settles" };
CAM4["32"] = { s: [100, 101.5], d: [16, 0], why: "travels right along the walls" };
CAM4["33"] = { s: [100, 101], d: [18, 0], why: "travels right" };
CAM4["34"] = { s: [102.5, 100], why: "pulls back to everyone" };
ENTER4["24"] = "left"; ENTER4["27"] = "down"; ENTER4["29"] = "up"; ENTER4["32"] = "left";

function gradeL(L, item) { var gr = GRADE[item.name]; if (!gr) return; try {
    var cm = L.property("ADBE Effect Parade").addProperty("ADBE CHANNEL MIXER");
    cm.property("Red-Red").setValue(gr[0]); cm.property("Green-Green").setValue(gr[1]); cm.property("Blue-Blue").setValue(gr[2]);
    cm.property("Red-Const").setValue(gr[3]); cm.property("Green-Const").setValue(gr[3]); cm.property("Blue-Const").setValue(gr[3]);
    L.property("ADBE Effect Parade").addProperty("ADBE Vibrance").property(2).setValue(gr[4]); } catch (e) { log("grade err " + item.name + " " + emsg(e)); } }
// One full-frame shot between tIn and tOut (hard cuts): cover, its own push s0 -> s1, optional exposure. Named "BG ..." so no camera parents it.
function fullShot(c, item, tIn, tOut, src, s0, s1, name, exp) {
    if (!item) return null;
    var L = c.layers.add(item); L.name = name || ("BG " + item.name);
    try { L.audioEnabled = false; } catch (e) { }
    var need = tOut - tIn;
    if (!item.mainSource.isStill) {
        var sr = Math.max(0, Math.min(src, item.duration - need - 0.05));
        if (Math.abs(sr - src) > 0.001) log("SHOT " + item.name + ": src " + src + " -> " + sr.toFixed(2) + " (clip " + item.duration.toFixed(2) + " s, need " + need.toFixed(2) + " s)");
        if (item.duration - sr < need) log("SHORT shot " + item.name + ": " + (item.duration - sr).toFixed(2) + " s for " + need.toFixed(2) + " s");
        L.startTime = tIn - sr;
    } else L.startTime = tIn;
    L.inPoint = tIn; L.outPoint = tOut;
    var k = 100 * Math.max(W / item.width, H / item.height);
    tr(L).property("ADBE Position").setValue([W / 2, H / 2]);
    K(tr(L).property("ADBE Scale"), [[tIn, [k * s0, k * s0]], [tOut - 0.01, [k * s1, k * s1]]], "inout");
    gradeL(L, item);
    if (exp) L.property("ADBE Effect Parade").addProperty("ADBE Exposure2").property(3).setValue(exp);
    L.quality = LayerQuality.BEST; try { L.samplingQuality = LayerSamplingQuality.BICUBIC; } catch (e2) { }
    return L;
}

function s24() {                   // arrival: the venue, the gate road, then the registration queue (video, the star)
    var D = dur("24", 4.4), c = newComp("v4 24 Arrival", D); bgLayer(c);
    phT(c, "Venue (SK_06942)", P("SK_06942"), G(0, 0, 5, 3), 0, D, 0);
    phT(c, "Gate road (SK_06922)", P("SK_06922"), G(0, 3, 5, 3), 0.08, D, 1);
    phT(c, "Registration queue (C2150)", V("C2150.MP4"), G(5, 0, 7, 6), 0.16, D, 2, { src: 1.0, alignX: 0.35 });
    drift(c, D); return c;
}
function s25() {                   // opening ceremony: one photo, full frame; the stage screen says "Opening ceremony", so no added text
    var D = dur("25", 4.6), c = newComp("v4 25 Opening ceremony", D); bgLayer(c);
    var T = tile(c, "T Photo", [[0, cp(FULL)]], { tIn: 0, tOut: D, matte: true });
    media(c, P("SK_07551"), T, 0, D, { push: 0.012 });
    drift(c, D); return c;
}
function s26() {                   // the speaker, abroad, clip 28: her own English, every word lit as said
    return biteScene("v4 26 Voice - the speaker, abroad (clip 28)", {
        clip: imp(IV + "28.mp4"), src: 21.10, end: 27.20, D: dur("26", 0), sty: "h2", lead: 62,
        quote: Q1 + "Overall, Summit has got\ra very great vibe, with so many\ryouths coming in front." + Q2,
        lit: [21.18, 21.62, 22.10, 22.42, 22.86, 23.30, 23.50, 23.74, 24.58, 24.94, 25.42, 25.74, 25.96, 26.42, 26.56, 26.90],
        who: "the speaker " + DOT + " abroad", bg: P("SMA08461"),
        note: "Clip 28, 21.10-27.20 s, cuts in silence. She introduces herself: 'my name is the speaker, I'm from abroad'. Machine transcript hears 'Finnish Summit': confirm 'Phoenix' by ear."
    });
}
function s27() {                   // workshops: three round-table photos over the client's workshop facts; 100+ is the star
    var D = dur("27", 5.0), c = newComp("v4 27 Workshops", D); bgLayer(c);
    var ph = ["NMC08546", "NMC08590", "NMC08645"];
    for (var i = 0; i < 3; i++) phT(c, ph[i], P(ph[i]), G(i * 4, 0, 4, 4), i * 0.06, D, i);
    var f = [["3", "Days of\rworkshops"], ["4", "Workshop\rtopics"], ["7", "Instructors"], ["20", "Fellows"]];
    for (var k = 0; k < 4; k++) { var t = 0.2 + k * 0.06; statT(c, "W" + k, life(G(k * 2, 4, 2, 2), t, D, 3 + k), t, D, { num: f[k][0], label: f[k][1], numSty: "numS", labSty: "labelS", tText: t + 0.3 }); }
    statT(c, "W100", life(G(8, 4, 4, 2), 0.44, D, 7), 0.44, D, { num: "100+", label: "Workshop participants", role: "star", numSty: "numS", labSty: "labelS", tText: 0.74 });
    drift(c, D); return c;
}
function s28() {                   // the exhibition floor: four stall tours full frame, a guest's own words over them (clip 20), lit as said
    var clip = imp(IV + "20.mp4"), src = 38.79, end = 48.97, tP = 0.40, sT = function (s) { return tP + (s - src); }, tEnd = sT(end);
    var D = dur("28", Math.round((tEnd + 1.4) * FPS) / FPS), c = newComp("v4 28 Exhibition floor - voice (clip 20)", D), xo = D - 1.1;
    c.comment = "slot " + D + " | Clip 20, 38.79-48.97 s, cuts in silence. Speaker's name and company to confirm.";
    bgLayer(c);
    var shots = [["Azhar0097.MP4", 1.0, 0, 3.4], ["Azhar0125.MP4", 2.0, 3.4, 5.7], ["Azhar0108.MP4", 1.0, 5.7, 7.9], ["C2281.MP4", 1.0, 7.9, D]];   // cuts in his pauses
    for (var i = 0; i < shots.length; i++) { var s = shots[i]; fullShot(c, V(s[0]), s[2], Math.min(D, s[3]), s[1], i % 2 ? 1.06 : 1.02, i % 2 ? 1.02 : 1.06, "BG Stall tour " + (i + 1) + " (" + s[0].split(".")[0] + ")", -0.35); }
    var vg = vignette(c, 55, W * 0.5, H * 0.32, W * 0.78, H * 0.62, 420); vg.name = "Vignette";
    var th = 560, tw = Math.round(th * 9 / 16), clipR = R(M, H - M - th, tw, th);
    var CT = tile(c, "T Clip", [[0, cp(clipR, { y: clipR.y + 80, o: 0 }), "out"], [0.8, cp(clipR, { o: 100 }), "inout"], [xo, cp(clipR, { o: 100 }), "in"], [xo + 0.6, cp(clipR, { y: clipR.y + 60, o: 0 })]], { tIn: 0, tOut: D, matte: true });
    var CM = media(c, clip, CT, 0, D, { src: src, push: 0.002, name: "Clip " + clip.name, noGrade: true });
    holdFirst(CM, 0, src, tP); CM.audioEnabled = true;
    K(CM.property("ADBE Audio Group").property("ADBE Audio Levels"), [[tP, [-48, -48]], [tP + 0.06, [0, 0]], [tEnd, [0, 0]], [tEnd + 0.06, [-48, -48]]], ["out", "inout", "in"]);
    shadowFor(c, CT, 28, 0.5).moveAfter(CM);
    var st = sty("h2"), lead = 62, quote = Q1 + "There is a lot of local talent,\rwhich is building good solutions,\rscalable solutions in the market." + Q2;
    var qFirst = Math.round(57 + 26 + st.size * 0.8), chh = Math.round(qFirst + 2 * lead + st.size * 0.25 + 55);
    var cx = M + tw + 32, cw = Math.min(W - M - cx, 1120), cardR = R(cx, H - M - chh, cw, chh);
    var CTN = glassTile(c, "Card", [[0.24, cp(cardR, { y: cardR.y + 60, o: 0 }), "out"], [1.04, cp(cardR, { o: 100 }), "inout"], [xo - 0.1, cp(cardR, { o: 100 }), "in"], [xo + 0.42, cp(cardR, { y: cardR.y + 50, o: 0 })]], 0.24, D);
    var cardOp = 'thisComp.layer("' + CTN.name + '").transform.opacity';
    var who = text(c, "SUMMIT GUEST", "eyebrow", C.accent, 0, 0, { tIn: 0.24, tOut: D, name: "Who - summit guest" });
    pin(who, CTN, "tl", 48, 57); reveal(who, 0.42, { by: 1, stagger: 0.012, dy: 10 }); tr(who).property("ADBE Opacity").expression = cardOp;
    var dim = text(c, quote, st, C.ink, 0, 0, { tIn: 0.24, tOut: D, leading: lead, name: "Quote dim" });
    pin(dim, CTN, "tl", 46, qFirst); reveal(dim, 0.46, { by: 3, stagger: 0.04, dy: 24, dur: 0.6 }); tr(dim).property("ADBE Opacity").expression = cardOp + '*0.4';
    var lit = text(c, quote, st, C.ink, 0, 0, { tIn: 0.24, tOut: D, leading: lead, name: "Quote lit (as spoken)" });
    pin(lit, CTN, "tl", 46, qFirst); reveal(lit, 0.46, { by: 3, stagger: 0.04, dy: 24, dur: 0.6 }); tr(lit).property("ADBE Opacity").expression = cardOp;
    spoken(lit, [38.80, 38.94, 39.10, 39.18, 39.52, 40.10, 41.06, 42.50, 43.58, 43.86, 44.72, 45.22, 46.56, 47.06, 47.58, 48.56, 48.68], sT);
    drift(c, D); return c;
}
function s29() {                   // on stage: a crest handed over (video, the star) and two crest moments; names wait on the client
    var D = dur("29", 4.6), c = newComp("v4 29 On stage - crests", D); bgLayer(c);
    phT(c, "Crest handover (C2353)", V("C2353.MP4"), G(0, 0, 7, 6), 0, D, 0, { src: 1.0 });
    phT(c, "Crest (NMC08938)", P("NMC08938"), G(7, 0, 5, 3), 0.08, D, 1);
    phT(c, "Crest (SK_07605)", P("SK_07605"), G(7, 3, 5, 3), 0.16, D, 2);
    drift(c, D); return c;
}
function s30() {                   // returning partner, clip 15: two passages of his English, a punch-in jump cut between them
    var A = { src: 13.58, end: 18.58 }, B = { src: 32.90, end: 35.99 }, tP = 0.40, tA = tP + (A.end - A.src);
    var litA = [13.62, 13.80, 14.00, 14.18, 14.38, 14.94, 15.14, 15.27, 15.34, 15.48, 15.77, 16.06, 16.58, 16.80, 16.98, 17.32, 17.62, 17.74, 18.20];
    var litB = [32.96, 33.22, 33.60, 33.76, 33.84, 34.06, 34.32, 34.52, 34.82, 35.56], lit = litA.slice(0);
    for (var i = 0; i < litB.length; i++) lit.push(litB[i] - B.src + A.end);   // passage B on biteScene's single clock
    var clip = imp(IV + "15.mp4");
    var c = biteScene("v4 30 Voice - returning partner (clip 15)", {
        clip: clip, src: A.src, end: A.end + (B.end - B.src), D: dur("30", 0), sty: "h2", lead: 62,
        quote: Q1 + "\u2026was present over here last year\ras a gold partner too, and this\ryear also we are over here.\r\rAnd this is the right time\rto invest in Bangladesh." + Q2,
        lit: lit, who: "RETURNING PARTNER", bg: P("NMC08935"),
        note: "Clip 15, 13.58-18.58 + 32.90-35.99 s (jump cut, both in silence). The company name before 'was present' is not shown: name and company to confirm."
    });
    var CM = c.layer("Clip " + clip.name); if (!CM) { log("30: clip layer not found"); return c; }
    CM.outPoint = tA;
    var lv = CM.property("ADBE Audio Group").property("ADBE Audio Levels"); while (lv.numKeys) lv.removeKey(1);
    K(lv, [[tP, [-48, -48]], [tP + 0.06, [0, 0]], [tA - 0.04, [0, 0]], [tA, [-48, -48]]], ["out", "inout", "in"]);
    var CT = c.layer("T Clip"), CM2 = media(c, clip, CT, tA, c.duration, { src: B.src, push: 0.002, zoom: 1.1, name: "Clip " + clip.name + " (passage 2, punch-in)", noGrade: true });
    CM2.audioEnabled = true; CM2.parent = CM.parent; CM2.moveBefore(CM); CM2.setTrackMatte(CT, TrackMatteType.ALPHA);
    var tE = tA + (B.end - B.src);
    K(CM2.property("ADBE Audio Group").property("ADBE Audio Levels"), [[tA, [-48, -48]], [tA + 0.04, [0, 0]], [tE, [0, 0]], [tE + 0.04, [-48, -48]]], ["out", "inout", "in"]);
    return c;
}
function s31() {                   // evenings: the concert, three full-frame shots cut on the beat (3 + 3 + 2 beats at 95 BPM); no text
    var B = 60 / 95, D = dur("31", Math.round(8 * B * FPS) / FPS), c = newComp("v4 31 Evenings - concert", D); bgLayer(c);
    var t1 = Math.round(3 * B * FPS) / FPS, t2 = Math.round(6 * B * FPS) / FPS;
    fullShot(c, V("Azhar0240.MP4"), 0, t1, 1.0, 1.0, 1.05, "BG Concert lights (Azhar0240)");
    fullShot(c, V("Azhar0232.MP4"), t1, t2, 3.0, 1.07, 1.02, "BG Guitarist (Azhar0232)");
    fullShot(c, V("Azhar0229.MP4"), t2, D, 6.0, 1.02, 1.07, "BG Crowd (Azhar0229)");
    log("CAM " + c.name + ": own camera (each shot pushes)");
    return c;
}
function s32() {                   // the walls: the sponsor wall and the campus-partner wall, full width so the logo rows read; no text
    var D = dur("32", 3.8), c = newComp("v4 32 Partner walls", D); bgLayer(c);
    phT(c, "Sponsor wall (SK_06979)", P("SK_06979"), G(0, 0, 12, 3), 0, D, 0, { alignY: -0.4 });
    phT(c, "Campus partner wall (SK_07042)", P("SK_07042"), G(0, 3, 12, 3), 0.1, D, 1, { alignY: -0.55 });   // keeps the wall's CAMPUS PARTNERS title in frame
    drift(c, D); return c;
}
function s33() {                   // Ash, Malaysia, clip 27: his own English after a false start ("I'm... I'm honestly"), lit as said
    return biteScene("v4 33 Voice - Ash, Malaysia (clip 27)", {
        clip: imp(IV + "27.mp4"), src: 41.62, end: 45.16, D: dur("33", 0),
        quote: Q1 + "I" + AP + "m honestly flabbergasted\rby how amazing\rthis year has been." + Q2,
        lit: [41.68, 41.96, 42.70, 43.74, 43.88, 44.02, 44.36, 44.56, 44.70, 44.84],
        who: "ASH " + DOT + " MALAYSIA", bg: P("SK_07425"),
        note: "Clip 27, 41.62-45.16 s, cuts in silence; he introduces himself: 'I'm Ash from Malaysia'. Same interview is muted in 08 (2.0 s)."
    });
}
function s34() {                   // the people: four group photos, 2 x 2; the camera pulls back to show all of them
    var D = dur("34", 4.0), c = newComp("v4 34 The people", D); bgLayer(c);
    var ph = [["NMC08965", 0, 0], ["SK_07610", 6, 0], ["SMA08559", 0, 3], ["NMC08955", 6, 3]];
    for (var i = 0; i < 4; i++) phT(c, ph[i][0], P(ph[i][0]), G(ph[i][1], ph[i][2], 6, 3), i * 0.06, D, i, { alignY: -0.25 });
    drift(c, D); return c;
}

// ---- build ------------------------------------------------------------------------------------
// v3 scene functions rebuilt here to gain card backs and the per-scene camera (their code is unchanged): 02 03 06 07 08 09 10 11 12 13 16 19
var SCENES4 = [["02", s02], ["03", s03], ["05", s05v4], ["06", s06], ["10", s10], ["12", s12], ["07", s07], ["08", s08], ["09", s09], ["11", s11], ["13", s13], ["14", s14v4], ["15", s15P],
               ["16", s16], ["17", s17v4], ["18", s18v4], ["19", s19], ["23", s23v4], ["20", s20v4],
               ["24", s24], ["25", s25], ["26", s26], ["27", s27], ["28", s28], ["29", s29], ["30", s30], ["31", s31], ["32", s32], ["33", s33], ["34", s34]];
var ORDER4 = ["HOOK", "24", "02", "03", "SAMPLE", "25", "05", "06", "07", "26", "08", "09", "10", "11", "27", "12", "13", "28", "29", "14", "30", "31", "32", "15", "16", "17", "18", "19", "23", "20", "33", "34", "21", "22"];
var STILLS4 = { "05": [1.0, 2.2, 4.0], "14": [1.0, 2.0, 3.7], "15": [1.0, 2.2, 4.0], "17": [1.0, 2.2, 3.6], "18": [1.0, 2.2, 4.0], "23": [1.0, 2.3, 3.8],
               "28": [1.0, 4.6, 9.2], "30": [2.4, 6.4, 8.6], "31": [0.9, 2.8, 4.4], "26": [1.2, 4.0, 6.6], "33": [1.2, 3.6, 4.6] };
var V3F = null;
function sameF(a, b) { try { return a && b && a.id == b.id; } catch (e) { return false; } }
function sceneComp4(id) {
    if (id == "HOOK") return compBy(HOOK_NAME);
    if (id == "SAMPLE") return compBy(SAMPLE_NAME);
    var i, it;
    for (i = 1; i <= app.project.numItems; i++) { it = app.project.item(i); if (it instanceof CompItem && sameF(it.parentFolder, FOLDER) && it.name.indexOf("v4 " + id + " ") == 0) return it; }
    for (i = 1; i <= app.project.numItems; i++) { it = app.project.item(i); if (it instanceof CompItem && sameF(it.parentFolder, V3F) && it.name.indexOf("v3 " + id + " ") == 0) return it; }
    return null;
}
function jv(v) { return (v === null || v === undefined) ? "null" : (typeof v == "number" ? String(Math.round(v * 100) / 100) : JSON_str(v)); }
function writeNeeds() {
    var a = []; for (var i = 0; i < NEEDS.length; i++) { var o = NEEDS[i], kv = []; for (var k in o) kv.push(JSON_str(k) + ":" + jv(o[k])); a.push("{" + kv.join(",") + "}"); }
    var f = new File(S + "v4needs.json"); f.encoding = "UTF-8"; f.open("w"); f.write("[\n" + a.join(",\n") + "\n]"); f.close();
}

function main4() {
    app.beginSuppressDialogs();
    var cur = app.project && app.project.file ? app.project.file.fsName.replace(/\\/g, "/").toLowerCase() : "";
    var dirty = "n/a"; try { dirty = app.project.dirty; } catch (eD) { }
    log("open at start: " + (cur || "(untitled)") + " | dirty " + dirty + " | geo " + (GEO ? "yes" : "no") + " | geo_auto " + (GEO_AUTO ? "yes" : "no"));
    if (cur != V4.toLowerCase()) {
        if (dirty === true) throw new Error("another project with unsaved changes is open; not switching");
        if (!new File(V4).exists) throw new Error("v4 project missing: " + V4);
        app.open(new File(V4)); log("opened " + V4);
    }
    var only = null, of = new File(S + "v4only.txt");
    if (of.exists) { of.open("r"); var txt = of.read(); of.close(); only = {}; var ids = txt.replace(/\s/g, "").split(","); for (var q = 0; q < ids.length; q++) if (ids[q]) only[ids[q]] = true; }
    FOLDER = getFolder(FOLDER4_NAME); FOOTF = getFolder(FOOT_NAME); V3F = getFolder(FOLDER_NAME);
    for (var i = FOLDER.numItems; i >= 1; i--) {   // what this run rebuilds: scene comps and their precomps (v3-named sub-comps too), and the preview
        var it = FOLDER.item(i), m = it.name.match(/^v[34] (\d\d)/);
        if (it.name == MAIN4_NAME || (m && (!only || only[m[1]]))) it.remove();
    }
    var built = [];
    for (var s = 0; s < SCENES4.length; s++) {
        var id = SCENES4[s][0]; if (only && !only[id]) continue;
        var t0 = new Date().getTime();
        try { var cc = SCENES4[s][1](); cc.workAreaStart = 0; cc.workAreaDuration = slotOf(cc); built.push(cc); log("built " + cc.name + " | " + slotOf(cc) + " s | " + cc.numLayers + " layers | " + ((new Date().getTime() - t0) / 1000).toFixed(1) + " s"); }
        catch (e) { log("SCENE " + id + " FAILED: " + emsg(e)); }
    }
    log("card backs " + BACKS.length + ":\n  " + BACKS.join("\n  "));
    writeNeeds(); log("cards still needing geometry: " + NEEDS.length);
    // preview: film order, hard cuts; bites keep their levels; music is re-fitted to the new order later
    var parts = [], pids = [], total = 0;
    function slotFor(pid, cmp) { return (pid == "SAMPLE" && FIT && FIT.slots.SAMPLE) ? FIT.slots.SAMPLE : slotOf(cmp); }
    for (var o = 0; o < ORDER4.length; o++) { var sc = sceneComp4(ORDER4[o]); if (!sc) { log("ORDER missing " + ORDER4[o]); continue; } parts.push(sc); pids.push(ORDER4[o]); total += slotFor(ORDER4[o], sc); }
    var mainC = app.project.items.addComp(MAIN4_NAME, W, H, 1, total, FPS); mainC.parentFolder = FOLDER; mainC.bgColor = rgb(C.bg);
    var tc = 0, marks = [];
    for (var p = 0; p < parts.length; p++) {
        var sl = slotFor(pids[p], parts[p]);
        var L = mainC.layers.add(parts[p]); L.startTime = tc; L.inPoint = tc; L.outPoint = tc + sl; L.moveToEnd();
        var gdb = FIT && FIT.levels_db ? FIT.levels_db[pids[p]] : null;
        if (gdb !== null && gdb !== undefined) { try { L.property("ADBE Audio Group").property("ADBE Audio Levels").setValue([gdb, gdb]); } catch (eA) { log("level " + pids[p] + " " + emsg(eA)); } }
        marks.push(pids[p] + " " + parts[p].name + " @ " + tc.toFixed(2) + " (" + sl.toFixed(2) + ")"); tc += sl;
    }
    if (FIT4 && FIT4.music) {   // the v4 fitted, ducked music, film time 0
        var mu = imp(FIT4.music.file);
        if (mu) { var ML = mainC.layers.add(mu); ML.name = "Music - track A v4 fit (ducked under speech)"; ML.startTime = 0; ML.moveToBeginning(); marks.push("music " + mu.name + " " + mu.duration.toFixed(2) + " s"); }
    } else log("no v4 music fit: preview has no music");
    log("preview " + total.toFixed(2) + " s\n  " + marks.join("\n  "));
    app.project.save(new File(V4)); log("saved " + V4);
    var dir = new Folder(S + "v4stills"); if (!dir.exists) dir.create();
    var n = 0;
    for (var b = 0; b < built.length; b++) {
        var cb = built[b], sl2 = slotOf(cb), id2 = cb.name.substr(3, 2), tmS = (FIT && FIT.s16_tm) || 3.2;
        var ts = STILLS4[id2] || (id2 == "16" ? [0.4, tmS - 0.4, tmS + 1.0, sl2 - 0.7] : [1.0, 2.0, sl2 * 0.7]);
        for (var k = 0; k < ts.length; k++) { var tt = Math.round(ts[k] * FPS) / FPS; cb.saveFrameToPng(tt, new File(dir.fsName + "/" + id2 + "_" + k + "_" + tt.toFixed(2) + ".png")); n++; }
    }
    log("stills queued " + n);
    app.endSuppressDialogs(false);
}
try { main4(); } catch (eMain) { log("FATAL " + emsg(eMain)); }
flushLog();
var dn4 = new File(LOGPATH + ".done"); dn4.open("w"); dn4.write("ok"); dn4.close();
