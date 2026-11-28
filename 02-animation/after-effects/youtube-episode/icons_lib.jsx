// EP1 icon set. One family: drawn on a 96-unit grid, one stroke weight (7 units), butt caps, mitre joins,
// built from circles and straight lines. Same idea, same glyph: Payroll and "the money" share the banknote,
// Lunch and Meals share the cutlery. Everything is a path, so a single Trim Paths draws the whole icon on.
// Needs lib.jsx and anim_lib.jsx.
var ICON_SW = 7;

function Pth() { this.v = []; this.i = []; this.o = []; this.closed = false; }
Pth.prototype.P = function (x, y) { this.v.push([x, y]); this.i.push([0, 0]); this.o.push([0, 0]); return this; };
Pth.prototype.C = function (x1, y1, x2, y2, x, y) {
  var n = this.v.length - 1;
  this.o[n] = [x1 - this.v[n][0], y1 - this.v[n][1]];
  this.v.push([x, y]); this.i.push([x2 - x, y2 - y]); this.o.push([0, 0]);
  return this;
};
// arc on circle (cx, cy, r); degrees, 0 = east, increasing clockwise on screen
Pth.prototype.A = function (cx, cy, r, a0, a1) {
  var segs = Math.max(1, Math.ceil(Math.abs(a1 - a0) / 90)), d = (a1 - a0) / segs * Math.PI / 180, a = a0 * Math.PI / 180, q;
  var t = 4 / 3 * Math.tan(d / 4) * r;
  var x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
  var n = this.v.length - 1;
  if (n < 0 || Math.abs(this.v[n][0] - x) > 0.01 || Math.abs(this.v[n][1] - y) > 0.01) this.P(x, y);
  for (q = 0; q < segs; q++) {
    var a2 = a + d, x2 = cx + r * Math.cos(a2), y2 = cy + r * Math.sin(a2);
    this.C(x - t * Math.sin(a), y + t * Math.cos(a), x2 + t * Math.sin(a2), y2 - t * Math.cos(a2), x2, y2);
    a = a2; x = x2; y = y2;
  }
  return this;
};
Pth.prototype.Z = function () {
  var n = this.v.length - 1;
  if (n > 0 && Math.abs(this.v[n][0] - this.v[0][0]) < 0.01 && Math.abs(this.v[n][1] - this.v[0][1]) < 0.01) {
    this.i[0] = this.i[n]; this.v.pop(); this.i.pop(); this.o.pop();
  }
  this.closed = true;
  return this;
};
function icRing(cx, cy, r) { return new Pth().A(cx, cy, r, -90, 270).Z(); }
function icLine(pts, closed) { var p = new Pth(), q; for (q = 0; q < pts.length; q++) p.P(pts[q][0], pts[q][1]); if (closed) p.closed = true; return p; }
function icRect(x, y, w, h) { return icLine([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true); }

var IC = {
  crew: function () { return [icRing(33, 28, 15), new Pth().A(33, 88, 27, 180, 360), icRing(69, 33, 11), new Pth().A(68, 88, 21, 256, 360)]; },
  client: function () { return [icRing(48, 27, 17), new Pth().A(48, 88, 36, 180, 360), icLine([[37, 53.7], [48, 70], [59, 53.7]]), icLine([[48, 70], [48, 88]])]; },
  camera: function () { return [icRect(8, 50, 62, 38), icLine([[70, 60], [90, 50], [90, 88], [70, 78]], true), icRing(25, 33, 17), icRing(58, 38, 12)]; },
  banknote: function () { return [icRect(5, 24, 86, 48), icRing(48, 48, 12), icLine([[19, 40], [19, 56]]), icLine([[77, 40], [77, 56]])]; },
  cutlery: function () {
    return [new Pth().P(14, 8).P(14, 32).C(14, 42, 20, 50, 28, 50).C(36, 50, 42, 42, 42, 32).P(42, 8), icLine([[28, 8], [28, 88]]),
            new Pth().P(68, 88).P(68, 8).C(80, 14, 84, 30, 84, 58).P(68, 58)];
  },
  percent: function () { return [icRing(25, 27, 15), icRing(71, 69, 15), icLine([[74, 10], [22, 86]])]; },
  pin: function () { return [new Pth().P(48, 90).C(48, 90, 21, 58, 21, 36).A(48, 36, 27, 180, 360).C(75, 58, 48, 90, 48, 90).Z(), icRing(48, 36, 9)]; },
  frame: function () {
    return [icLine([[8, 28], [8, 8], [28, 8]]), icLine([[68, 8], [88, 8], [88, 28]]), icLine([[88, 68], [88, 88], [68, 88]]), icLine([[28, 88], [8, 88], [8, 68]]), icRing(48, 48, 11)];
  },
  tripod: function () {
    return [icRect(14, 8, 44, 30), icLine([[58, 15], [80, 8], [80, 38], [58, 31]], true), icLine([[36, 38], [36, 52]]),
            icLine([[12, 88], [36, 52], [60, 88]]), icLine([[36, 52], [36, 88]])];
  },
  shield: function () { return [new Pth().P(48, 8).P(84, 20).P(84, 46).C(84, 68, 66, 82, 48, 90).C(30, 82, 12, 68, 12, 46).P(12, 20).Z(), icLine([[31, 47], [44, 60], [66, 35]])]; },
  parking: function () { return [icRect(10, 10, 76, 76), new Pth().P(38, 70).P(38, 26).P(52, 26).C(62, 26, 68, 32, 68, 40).C(68, 48, 62, 54, 52, 54).P(38, 54)]; },
  clock: function () { return [icRing(48, 48, 40), icLine([[48, 22], [48, 48], [66, 60]])]; }
};

function icBox(paths) {                                       // bounding box, sampling the curves
  var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, a, b, s;
  function take(x, y) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  for (a = 0; a < paths.length; a++) {
    var p = paths[a], n = p.v.length, m = p.closed ? n : n - 1;
    for (b = 0; b < m; b++) {
      var A = p.v[b], B = p.v[(b + 1) % n], o = p.o[b], i = p.i[(b + 1) % n];
      for (s = 0; s <= 12; s++) {
        var t = s / 12, u = 1 - t, c0 = u * u * u, c1 = 3 * u * u * t, c2 = 3 * u * t * t, c3 = t * t * t;
        take(c0 * A[0] + c1 * (A[0] + o[0]) + c2 * (B[0] + i[0]) + c3 * B[0], c0 * A[1] + c1 * (A[1] + o[1]) + c2 * (B[1] + i[1]) + c3 * B[1]);
      }
    }
  }
  return [x0, y0, x1, y1];
}

// h = the height, in px, that the 96-grid's live area (80 units + stroke) takes; every icon at one h shares a stroke.
// The layer's position is the centre of the icon's bounding box. o.left: position is the icon's left ink edge instead.
function icon(comp, key, x, y, h, color, name, o) {
  o = o || {};
  var k = h / 87, ps = IC[key](), b = icBox(ps), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, q, r;
  var l = shapeLayer(comp, name || ("ICON " + key)), g = grp(l, "icon");
  for (q = 0; q < ps.length; q++) {
    var V = [], I = [], O = [];
    for (r = 0; r < ps[q].v.length; r++) {
      V.push([(ps[q].v[r][0] - cx) * k, (ps[q].v[r][1] - cy) * k]);
      I.push([ps[q].i[r][0] * k, ps[q].i[r][1] * k]);
      O.push([ps[q].o[r][0] * k, ps[q].o[r][1] * k]);
    }
    pathShape(g, V, ps[q].closed, I, O);
  }
  addTrim(g);
  addStroke(g, color, o.sw || ICON_SW * k, 100);
  var st = icStroke(l);
  st.property("ADBE Vector Stroke Line Join").setValue(1);
  var half = (b[2] - b[0]) / 2 * k + ICON_SW * k / 2;
  POS(l).setValue([o.left ? x + half : x, y]);
  return l;
}
function icStroke(l) { return l.property("ADBE Root Vectors Group").property("icon").property("ADBE Vectors Group").property("ADBE Vector Graphic - Stroke"); }
function icEnd(l) { return l.property("ADBE Root Vectors Group").property("icon").property("ADBE Vectors Group").property("ADBE Vector Filter - Trim").property("ADBE Vector Trim End"); }
