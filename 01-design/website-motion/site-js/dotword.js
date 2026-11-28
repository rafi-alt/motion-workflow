// A word or a logo drawn as a field of dots or small characters; on the home page, the dim field behind the
// booking calendar, in the shape of Kite's logo.
//
// The shape is a word (KITE) set in Funnel Display 800, or an SVG, sampled onto a grid. Each covered cell becomes
// a round dot, or in 'chars' mode one small character. Two faint echoes of the shape sit behind it, offset and
// slightly rotated, like the reference's layered ribbon strokes. A slow diagonal band of colour crosses the shape
// left to right every 12 s, a sine drift of 3 px or less keeps it alive, and a fine pointer pushes dots aside.
//
// An SVG is fetched and drawn into the sampling canvas in place of the word, fitted to its ink by the same FIT_W
// and FIT_H. Parts of it narrower than a tenth of its height are left out (PART_MIN). In Kite's logo that is the
// small PROJECT line: its letters come out 3.1–3.8 cells wide at 1440 and 1.3–1.5 at 390, with strokes 1.2 to
// 0.5 cells thick, so they break into stray characters, and at 1440 the line would sit right behind the section's
// heading. The circle stays; it is also the i's dot. The first layout waits for the SVG; if it can't be loaded or read back from a
// canvas, the word is drawn instead.
//
// Drawn as WebGL points: the drift and the colour band run in the shader, so script only moves the dots near
// the pointer. On our test PC Canvas 2D drawImage costs about 1.2 µs a call (11 ms for ~9,000 dots) and
// batched arcs 2–3 ms, with no way to batch the characters. Without WebGL it draws one still Canvas 2D frame.
//
//   initDotWord(canvas, {
//     text = 'KITE',         the word, and the stand-in when the shape fails
//     shape,                 URL of an SVG with a viewBox to sample instead of the word, e.g. '/assets/img/kite-logo.svg'
//     still = () => false,   called every frame; true holds the current frame (the page's "Pause motion")
//     mode = 'dots',         'dots' or 'chars'
//     chars = 'KITE✦26',     chars mode: the characters, one per grid cell
//     alpha,                 alpha for the whole layer: 1 for dots, 0.35 for chars unless given
//   }) → { stop() }
//
// The page sets the canvas's CSS size (behind the calendar it fills the #book section); the backing store follows
// it, at a device pixel ratio capped at 2.

const DOT_PITCH = 7; // CSS px between dot centres at 1440 wide, scaled with the canvas width
const DOT_PITCH_MIN = 4;
const DOT_RADIUS = 0.38; // share of the pitch
const CHAR_PX = 11; // chars mode: font size at 1440 wide
const CHAR_PX_MIN = 7;
const CHAR_PITCH = 1.1; // chars mode: cell size as a multiple of the font size
const REF_WIDTH = 1440;

const FIT_W = 0.9; // the main shape's ink fills 90% of the width...
const FIT_H = 0.7; // ...or 70% of the height, whichever is smaller
const COVER = 0.5; // a cell takes a dot when the glyph covers half of it
const PART_MIN = 0.1; // SVG shapes: a part whose box is narrower than this share of the shape's height is left out

// Main shape, then the two echoes behind it: offset as a share of the canvas size, rotation in degrees.
// The word sits at 0.85 so a field of solid bone dots doesn't glare: dots fill ~45% of each cell, far more
// ink than the reference's thin glyph strokes.
const LAYERS = [
  { dx: 0, dy: 0, rot: 0, alpha: 0.85 },
  { dx: -0.03, dy: 0.06, rot: -4, alpha: 0.25 },
  { dx: 0.035, dy: -0.065, rot: -3, alpha: 0.12 },
];

const BAND_SECONDS = 12; // one crossing, left to right
const BAND_WIDTH = 0.34; // share of the canvas width
const BAND_LEAN = 0.58; // tan of the band's lean from vertical (about 30°), top edge ahead
const BAND_DENSITY = 0.36; // share of the main shape's dots that take colour at the band's middle
const BAND_DENSITY_ECHO = 0.9; // the same for the echoes
const BAND_DITHER = 0.5; // per-dot jitter of the colour order, in band half-widths
const BAND_START = 0.35; // phase when the loop first starts: the band is entering the K
const BAND_STILL = 0.5; // phase of the reduced-motion frame: the band sits in the middle of the shape

const WAVE_PX = 3; // largest drift in any direction, CSS px
const WAVE_SHARE = 0.4; // drift as a share of the pitch, so small grids drift less
const WAVE_X = 0.45; // the sideways sine's share of the vertical one

const PUSH_RADIUS = 110; // CSS px around the cursor
const PUSH_PX = 30; // push at the cursor, CSS px, falling smoothly to 0 at the radius
// Critically damped springs (no overshoot): stiff while under the cursor, softer on the way home, where they
// start from rest, ease in and out, and settle within about 400 ms (4% left at 400 ms).
const PUSH_IN = 28; // rad/s
const PUSH_OUT = 12.5; // rad/s

const STRIDE = 6; // floats per dot: x, y, three seeds, layer alpha

const VERT = `
attribute vec2 a_pos;
attribute vec3 a_seed;
attribute float a_layer;
attribute vec2 a_off;
uniform vec2 u_res;
uniform vec2 u_k;
uniform float u_time;
uniform float u_amp;
uniform float u_band;
uniform float u_half;
uniform float u_lean;
uniform float u_dither;
uniform vec2 u_density;
uniform float u_alpha;
uniform mediump float u_size;
uniform mediump float u_glyphs;
uniform vec3 u_bone;
uniform vec3 u_jade;
uniform vec3 u_sky;
uniform vec3 u_wasabi;
uniform vec3 u_persimmon;
varying vec3 v_col;
varying float v_a;
varying float v_glyph;

void main() {
  vec2 p = a_pos;
  // Drift: two slow travelling sines, mostly vertical, moving left to right like the band.
  float wy = sin(p.x * u_k.x - u_time * 1.05 + p.y * u_k.y * 0.35);
  float wx = sin(p.y * u_k.y + u_time * 0.8 + p.x * u_k.x * 0.25);
  p += u_amp * vec2(${WAVE_X} * wx, wy) + a_off;

  // Colour band: d is the dot's place across the band (-1 trailing edge, 1 leading edge). A share of the dots
  // takes colour, most at the band's middle and none at its edges, so the band reads as a soft diagonal
  // sprinkle. As on the reference, the dim echoes carry most of the colour and the word a lighter sprinkle.
  // Across the band the colours run head to tail: a few persimmon sparks, wasabi, sky, then jade.
  float q = a_pos.x - (u_res.y - a_pos.y) * u_lean;
  float d = (q - u_band) / u_half;
  float density = a_layer > 0.5 ? u_density.x : u_density.y;
  vec3 c = u_bone;
  if (a_seed.x < density * (1.0 - smoothstep(0.0, 1.0, abs(d)))) {
    float e = d + (a_seed.y - 0.5) * u_dither;
    if (e > 0.5) c = fract(a_seed.y * 41.3) < 0.2 ? u_persimmon : u_wasabi;
    else if (e > -0.2) c = u_wasabi;
    else if (e > -0.6) c = u_sky;
    else c = u_jade;
  }
  v_col = c;
  v_a = a_layer * u_alpha;
  v_glyph = floor(a_seed.z * u_glyphs);
  gl_Position = vec4(p.x / u_res.x * 2.0 - 1.0, 1.0 - p.y / u_res.y * 2.0, 0.0, 1.0);
  gl_PointSize = u_size;
}`;

const FRAG_DOTS = `
precision mediump float;
uniform mediump float u_size;
uniform float u_radius;
varying vec3 v_col;
varying float v_a;
void main() {
  vec2 p = (gl_PointCoord - 0.5) * u_size;
  float a = clamp(u_radius - length(p) + 0.5, 0.0, 1.0) * v_a;
  if (a < 0.003) discard;
  gl_FragColor = vec4(v_col * a, a);
}`;

const FRAG_CHARS = `
precision mediump float;
uniform mediump float u_glyphs;
uniform sampler2D u_atlas;
varying vec3 v_col;
varying float v_a;
varying float v_glyph;
void main() {
  float a = texture2D(u_atlas, vec2((v_glyph + gl_PointCoord.x) / u_glyphs, gl_PointCoord.y)).a * v_a;
  if (a < 0.003) discard;
  gl_FragColor = vec4(v_col * a, a);
}`;

export function initDotWord(canvas, { text = 'KITE', shape: shapeSrc, still = () => false, mode = 'dots', chars = 'KITE✦26', alpha } = {}) {
  const isChars = mode === 'chars';
  const layerAlpha = alpha ?? (isChars ? 0.35 : 1);
  const glyphs = Array.from(chars || 'KITE');
  const reducedMq = matchMedia('(prefers-reduced-motion: reduce)');
  const fineMq = matchMedia('(hover: hover) and (pointer: fine)');

  let stopped = false;
  let ready = false;
  let reduced = reducedMq.matches;
  let onScreen = false;
  let raf = 0;
  let last = 0;
  let resizeTimer = 0;
  let clock = -1; // motion clock in seconds; it only runs while the shape moves
  let tokens = null;
  let shape = null; // the loaded SVG, { img, w, h, box }; null draws the word

  // Grid, in device pixels.
  let W = 0, H = 0, dpr = 0, pitch = 0, cols = 0, rows = 0, gx = 0, gy = 0, N = 0;
  let data = null; // Float32Array, STRIDE per dot
  let off = null; // Float32Array, pointer push per dot (x, y)
  let vel = null; // Float32Array, velocity of that push
  let cellDot = null; // Int32Array, cell → dot index or -1
  let active = null; // Uint8Array, 1 while a dot is pushed or easing home
  const moving = []; // indices of active dots
  let bandHalf = 0, bandSpan = 0;

  // Pointer, in client pixels.
  let ptrX = 0, ptrY = 0, ptrOn = false;

  // WebGL, or the Canvas 2D fallback.
  let gl = null, prog = null, U = {}, staticBuf = null, offBuf = null, atlas = null, lost = false;
  let ctx2d = null;
  let pointMax = 64;

  gl = makeGL();
  if (!gl) ctx2d = canvas.getContext('2d');

  // ---- set-up ----

  function makeGL() {
    const opts = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' };
    const g = canvas.getContext('webgl2', opts) || canvas.getContext('webgl', opts);
    if (!g) return null;
    if (!buildProgram(g)) return null;
    return g;
  }

  function buildProgram(g) {
    const compile = (type, src) => {
      const s = g.createShader(type);
      g.shaderSource(s, src);
      g.compileShader(s);
      if (!g.getShaderParameter(s, g.COMPILE_STATUS) && !g.isContextLost()) {
        console.warn('dotword: shader failed to compile', g.getShaderInfoLog(s));
        return null;
      }
      return s;
    };
    const vs = compile(g.VERTEX_SHADER, VERT);
    const fs = compile(g.FRAGMENT_SHADER, isChars ? FRAG_CHARS : FRAG_DOTS);
    if (!vs || !fs) return false;
    prog = g.createProgram();
    g.attachShader(prog, vs);
    g.attachShader(prog, fs);
    g.linkProgram(prog);
    g.deleteShader(vs);
    g.deleteShader(fs);
    if (!g.getProgramParameter(prog, g.LINK_STATUS) && !g.isContextLost()) {
      console.warn('dotword: shader program failed to link', g.getProgramInfoLog(prog));
      return false;
    }
    g.useProgram(prog);
    U = {};
    const n = g.getProgramParameter(prog, g.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const name = g.getActiveUniform(prog, i).name;
      U[name] = g.getUniformLocation(prog, name);
    }
    staticBuf = g.createBuffer();
    offBuf = g.createBuffer();
    if (isChars) atlas = g.createTexture();
    g.enable(g.BLEND);
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    g.disable(g.DEPTH_TEST);
    pointMax = g.getParameter(g.ALIASED_POINT_SIZE_RANGE)[1] || 64;
    return true;
  }

  function readTokens() {
    const cs = getComputedStyle(document.documentElement);
    const v = (name, fallback) => cs.getPropertyValue(name).trim() || fallback;
    const probe = document.createElement('canvas').getContext('2d');
    const rgb = (value) => {
      probe.fillStyle = '#000';
      probe.fillStyle = value;
      const s = probe.fillStyle;
      if (s[0] === '#') return [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
      const m = s.match(/[\d.]+/g) || [255, 255, 255];
      return m.slice(0, 3).map((x) => Number(x) / 255);
    };
    // Kite's palette, from the shared tokens: bone (ink), jade, sky, wasabi (accent), persimmon.
    const css = {
      bone: v('--ink', '#eee6e2'),
      jade: v('--jade', '#aeb8a0'),
      sky: v('--sky', '#d7efff'),
      wasabi: v('--accent', '#e9f056'),
      persimmon: v('--ai', '#ff5c34'),
    };
    return {
      display: v('--font-display', '"Funnel Display", system-ui, sans-serif'),
      sans: v('--font-sans', '"Funnel Sans", system-ui, sans-serif'),
      css,
      rgb: Object.fromEntries(Object.entries(css).map(([k, c]) => [k, rgb(c)])),
    };
  }

  // ---- layout: size the backing store, sample the word or the SVG onto the grid ----

  function layout() {
    const box = canvas.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) return false;
    const nextDpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(box.width * nextDpr);
    const h = Math.round(box.height * nextDpr);
    if (w === W && h === H && nextDpr === dpr && data) return false;
    W = w; H = h; dpr = nextDpr;
    canvas.width = W;
    canvas.height = H;

    const scale = box.width / REF_WIDTH;
    let fontPx = 0;
    if (isChars) {
      fontPx = Math.max(CHAR_PX_MIN, CHAR_PX * scale) * dpr;
      pitch = Math.max(2, Math.round(fontPx * CHAR_PITCH));
    } else {
      pitch = Math.max(Math.round(DOT_PITCH_MIN * dpr), Math.round(DOT_PITCH * scale * dpr));
    }
    cols = Math.floor(W / pitch);
    rows = Math.floor(H / pitch);
    gx = Math.round((W - cols * pitch) / 2);
    gy = Math.round((H - rows * pitch) / 2);

    const cover = sampleWord();
    cellDot = new Int32Array(cols * rows).fill(-1);
    const layerOf = new Int8Array(cols * rows).fill(-1);
    N = 0;
    for (let i = 0; i < cols * rows; i++) {
      for (let l = 0; l < LAYERS.length; l++) {
        if (cover[l][i] >= COVER) { layerOf[i] = l; N++; break; }
      }
    }
    data = new Float32Array(N * STRIDE);
    off = new Float32Array(N * 2);
    vel = new Float32Array(N * 2);
    active = new Uint8Array(N);
    moving.length = 0;
    let n = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = r * cols + c;
        const l = layerOf[cell];
        if (l < 0) continue;
        const o = n * STRIDE;
        data[o] = gx + (c + 0.5) * pitch;
        data[o + 1] = gy + (r + 0.5) * pitch;
        data[o + 2] = hash(c, r, 1);
        data[o + 3] = hash(c, r, 2);
        data[o + 4] = hash(c, r, 3);
        data[o + 5] = LAYERS[l].alpha;
        cellDot[cell] = n++;
      }
    }

    bandHalf = (BAND_WIDTH * W) / 2;
    bandSpan = W + H * BAND_LEAN + 2 * bandHalf;
    if (clock < 0) clock = BAND_START * BAND_SECONDS;

    if (gl && !lost) upload(fontPx);
    return true;
  }

  // Coverage of each grid cell by each layer, from a mask of the word or the SVG drawn at 4×4 samples per cell.
  function sampleWord() {
    const SS = 4;
    const mw = cols * SS;
    const mh = rows * SS;
    const cv = document.createElement('canvas');
    cv.width = mw;
    cv.height = mh;
    const m = cv.getContext('2d', { willReadFrequently: true });
    let draw;
    if (shape) {
      // The SVG, scaled to fit and centred by the ink it keeps, as the word is by its glyphs' ink.
      const { img, w, h, box } = shape;
      const s = Math.min((W * FIT_W) / box.w, (H * FIT_H) / box.h);
      const x = -(box.x + box.w / 2) * s;
      const y = -(box.y + box.h / 2) * s;
      draw = () => m.drawImage(img, x, y, w * s, h * s);
    } else {
      const family = tokens.display;
      m.font = `800 100px ${family}`;
      let t = m.measureText(text);
      const w100 = t.actualBoundingBoxLeft + t.actualBoundingBoxRight;
      const h100 = t.actualBoundingBoxAscent + t.actualBoundingBoxDescent;
      const size = w100 > 0 && h100 > 0 ? 100 * Math.min((W * FIT_W) / w100, (H * FIT_H) / h100) : H * 0.5;
      m.font = `800 ${size}px ${family}`;
      t = m.measureText(text);
      const ox = -(t.actualBoundingBoxRight - t.actualBoundingBoxLeft) / 2;
      const oy = (t.actualBoundingBoxAscent - t.actualBoundingBoxDescent) / 2;
      draw = () => m.fillText(text, ox, oy);
    }
    const k = SS / pitch;
    const full = 255 * SS * SS;
    return LAYERS.map((layer) => {
      m.setTransform(1, 0, 0, 1, 0, 0);
      m.clearRect(0, 0, mw, mh);
      m.setTransform(k, 0, 0, k, -gx * k, -gy * k);
      m.translate(W / 2 + layer.dx * W, H / 2 + layer.dy * H);
      m.rotate((layer.rot * Math.PI) / 180);
      m.fillStyle = '#fff';
      draw();
      const px = m.getImageData(0, 0, mw, mh).data;
      const cover = new Float32Array(cols * rows);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          let sum = 0;
          for (let y = 0; y < SS; y++) {
            let o = ((r * SS + y) * mw + c * SS) * 4 + 3;
            for (let x = 0; x < SS; x++, o += 4) sum += px[o];
          }
          cover[r * cols + c] = sum / full;
        }
      }
      return cover;
    });
  }

  function upload(fontPx) {
    gl.viewport(0, 0, W, H);
    gl.useProgram(prog);

    gl.bindBuffer(gl.ARRAY_BUFFER, staticBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    attrib('a_pos', 2, STRIDE, 0);
    attrib('a_seed', 3, STRIDE, 2);
    attrib('a_layer', 1, STRIDE, 5);
    gl.bindBuffer(gl.ARRAY_BUFFER, offBuf);
    gl.bufferData(gl.ARRAY_BUFFER, off, gl.DYNAMIC_DRAW);
    attrib('a_off', 2, 2, 0);

    const pal = tokens.rgb;
    gl.uniform3fv(U.u_bone, pal.bone);
    gl.uniform3fv(U.u_jade, pal.jade);
    gl.uniform3fv(U.u_sky, pal.sky);
    gl.uniform3fv(U.u_wasabi, pal.wasabi);
    gl.uniform3fv(U.u_persimmon, pal.persimmon);
    gl.uniform2f(U.u_res, W, H);
    gl.uniform2f(U.u_k, (Math.PI * 2) / (0.55 * W), (Math.PI * 2) / (0.9 * H));
    gl.uniform1f(U.u_half, bandHalf);
    gl.uniform1f(U.u_lean, BAND_LEAN);
    gl.uniform1f(U.u_dither, BAND_DITHER);
    gl.uniform2f(U.u_density, BAND_DENSITY, BAND_DENSITY_ECHO);
    gl.uniform1f(U.u_alpha, layerAlpha);
    gl.uniform1f(U.u_glyphs, glyphs.length);

    if (isChars) {
      const cell = Math.min(pitch, pointMax);
      gl.uniform1f(U.u_size, cell);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, atlas);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, glyphAtlas(cell, fontPx));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(U.u_atlas, 0);
    } else {
      const radius = DOT_RADIUS * pitch;
      gl.uniform1f(U.u_radius, radius);
      gl.uniform1f(U.u_size, Math.min(Math.ceil(radius * 2 + 2), pointMax));
    }
  }

  function attrib(name, size, stride, offset) {
    const loc = gl.getAttribLocation(prog, name);
    if (loc < 0) return;
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, offset * 4);
  }

  // One row of white glyphs, each centred on its own ink in a square cell.
  function glyphAtlas(cell, fontPx) {
    const cv = document.createElement('canvas');
    cv.width = cell * glyphs.length;
    cv.height = cell;
    const c = cv.getContext('2d');
    c.font = `500 ${fontPx}px ${tokens.sans}`;
    c.textAlign = 'center';
    c.fillStyle = '#fff';
    glyphs.forEach((g, i) => {
      const m = c.measureText(g);
      c.fillText(g, i * cell + cell / 2, cell / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    });
    return cv;
  }

  // ---- drawing ----

  function bandAt(phase) {
    return -H * BAND_LEAN - bandHalf + (phase - Math.floor(phase)) * bandSpan;
  }

  function render() {
    if (!N) {
      if (gl && !lost) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
      else if (ctx2d) ctx2d.clearRect(0, 0, W, H);
      return;
    }
    if (!gl) return draw2D();
    if (lost) return;
    const phase = reduced ? BAND_STILL : clock / BAND_SECONDS;
    // Scaled so the two sines together never move a dot more than WAVE_PX.
    const amp = reduced ? 0 : (Math.min(WAVE_PX, (WAVE_SHARE * pitch) / dpr) * dpr) / Math.hypot(1, WAVE_X);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(U.u_time, clock);
    gl.uniform1f(U.u_amp, amp);
    gl.uniform1f(U.u_band, bandAt(phase));
    gl.drawArrays(gl.POINTS, 0, N);
  }

  // Fallback without WebGL: one still frame, same colours.
  function draw2D() {
    const css = tokens.css;
    const order = [css.bone, css.jade, css.sky, css.wasabi, css.persimmon];
    const band = bandAt(BAND_STILL);
    const radius = DOT_RADIUS * pitch;
    ctx2d.setTransform(1, 0, 0, 1, 0, 0);
    ctx2d.clearRect(0, 0, W, H);
    if (isChars) {
      ctx2d.font = `500 ${Math.round(pitch / CHAR_PITCH)}px ${tokens.sans}`;
      ctx2d.textAlign = 'center';
      ctx2d.textBaseline = 'middle';
    }
    for (let i = 0; i < N; i++) {
      const o = i * STRIDE;
      const x = data[o], y = data[o + 1];
      const c = bandColour((x - (H - y) * BAND_LEAN - band) / bandHalf, data[o + 2], data[o + 3], data[o + 5] > 0.5);
      ctx2d.globalAlpha = data[o + 5] * layerAlpha;
      ctx2d.fillStyle = order[c];
      if (isChars) {
        ctx2d.fillText(glyphs[Math.floor(data[o + 4] * glyphs.length)], x, y);
      } else {
        ctx2d.beginPath();
        ctx2d.arc(x, y, radius, 0, Math.PI * 2);
        ctx2d.fill();
      }
    }
    ctx2d.globalAlpha = 1;
  }

  // ---- pointer push ----

  function stepPush(dt) {
    let px = 0, py = 0, on = false;
    const R = PUSH_RADIUS * dpr;
    if (ptrOn && fineMq.matches) {
      const box = canvas.getBoundingClientRect();
      if (box.width > 0) {
        px = (ptrX - box.left) * (W / box.width);
        py = (ptrY - box.top) * (H / box.height);
        on = px > -R && py > -R && px < W + R && py < H + R;
      }
    }
    const R2 = R * R;
    if (on) {
      const c0 = Math.max(0, Math.floor((px - R - gx) / pitch));
      const c1 = Math.min(cols - 1, Math.floor((px + R - gx) / pitch));
      const r0 = Math.max(0, Math.floor((py - R - gy) / pitch));
      const r1 = Math.min(rows - 1, Math.floor((py + R - gy) / pitch));
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const i = cellDot[r * cols + c];
          if (i < 0 || active[i]) continue;
          const dx = data[i * STRIDE] - px;
          const dy = data[i * STRIDE + 1] - py;
          if (dx * dx + dy * dy >= R2) continue;
          active[i] = 1;
          moving.push(i);
        }
      }
    }
    if (!moving.length) return;

    const push = PUSH_PX * dpr;
    const eIn = Math.exp(-PUSH_IN * dt);
    const eOut = Math.exp(-PUSH_OUT * dt);
    let lo = N, hi = -1;
    for (let j = moving.length - 1; j >= 0; j--) {
      const i = moving[j];
      const dx = data[i * STRIDE] - px;
      const dy = data[i * STRIDE + 1] - py;
      const d2 = dx * dx + dy * dy;
      let tx = 0, ty = 0, w = PUSH_OUT, e = eOut;
      const under = on && d2 < R2;
      if (under) {
        const d = Math.sqrt(d2);
        const f = 1 - d2 / R2;
        if (d > 0.5) { tx = (dx / d) * push * f * f; ty = (dy / d) * push * f * f; }
        else ty = -push;
        w = PUSH_IN;
        e = eIn;
      }
      // One exact step of a critically damped spring toward (tx, ty), stable at any dt.
      const o = i * 2;
      const x = off[o] - tx, y = off[o + 1] - ty;
      const kx = (vel[o] + w * x) * dt, ky = (vel[o + 1] + w * y) * dt;
      off[o] = tx + (x + kx) * e;
      off[o + 1] = ty + (y + ky) * e;
      vel[o] = (vel[o] - w * kx) * e;
      vel[o + 1] = (vel[o + 1] - w * ky) * e;
      if (!under && Math.abs(off[o]) + Math.abs(off[o + 1]) < 0.03 && Math.abs(vel[o]) + Math.abs(vel[o + 1]) < 0.3) {
        off[o] = 0;
        off[o + 1] = 0;
        vel[o] = 0;
        vel[o + 1] = 0;
        active[i] = 0;
        moving[j] = moving[moving.length - 1];
        moving.pop();
      }
      if (i < lo) lo = i;
      if (i > hi) hi = i;
    }
    if (gl && !lost && hi >= lo) {
      gl.bindBuffer(gl.ARRAY_BUFFER, offBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, lo * 8, off.subarray(lo * 2, hi * 2 + 2));
    }
  }

  function clearPush() {
    if (!off || !moving.length) return;
    off.fill(0);
    vel.fill(0);
    active.fill(0);
    moving.length = 0;
    if (gl && !lost) {
      gl.bindBuffer(gl.ARRAY_BUFFER, offBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, off);
    }
  }

  // ---- the loop: only while on screen, the tab is visible and motion is allowed ----

  function frame(now) {
    raf = 0;
    if (still()) return; // hold the current frame: no drift, no band, no push, and no more frames asked for (motion() starts it again)
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    clock += dt;
    stepPush(dt);
    render();
  }

  function schedule() {
    const run = ready && !stopped && !!gl && !lost && !reduced && !still() && onScreen && document.visibilityState === 'visible';
    if (run && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    } else if (!run && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  function relayout() {
    if (stopped || lost) return;
    if (layout()) render();
  }

  // ---- events ----

  const onMove = (e) => {
    if (e.pointerType === 'touch') return;
    ptrX = e.clientX;
    ptrY = e.clientY;
    ptrOn = true;
  };
  const onLeave = () => { ptrOn = false; };
  const onVisibility = () => schedule();
  const onReduced = () => {
    reduced = reducedMq.matches;
    if (reduced) clearPush();
    schedule();
    if (ready) render();
  };
  const onLost = (e) => {
    e.preventDefault();
    lost = true;
    schedule();
  };
  const onRestored = () => {
    lost = false;
    if (!buildProgram(gl)) return;
    W = 0; // force a fresh upload
    clearPush();
    relayout();
    schedule();
  };

  const io = new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting;
    schedule();
  });
  const ro = new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(relayout, 150);
  });

  window.addEventListener('pointermove', onMove, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);
  window.addEventListener('blur', onLeave);
  document.addEventListener('visibilitychange', onVisibility);
  reducedMq.addEventListener('change', onReduced);
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  // Fonts and the SVG first: the word is sampled from the real glyphs, and a shape waits for its SVG. If the SVG
  // fails, the word stands in.
  const fontLoads = [document.fonts.load('800 100px "Funnel Display"')];
  if (isChars) fontLoads.push(document.fonts.load(`500 ${CHAR_PX}px "Funnel Sans"`));
  const shapeLoad = shapeSrc
    ? loadShape(shapeSrc).catch((err) => {
        console.warn(`dotword: couldn't use the shape ${shapeSrc} (${err.message}), so the word ${text} is drawn instead`);
        return null;
      })
    : null;
  Promise.all([Promise.all(fontLoads).catch(() => {}), shapeLoad])
    .then(([, loaded]) => {
      if (stopped) return;
      shape = loaded;
      tokens = readTokens();
      layout();
      ready = true;
      render();
      io.observe(canvas);
      ro.observe(canvas);
      schedule();
    });

  return {
    motion: schedule, // the Pause motion setting changed
    stop() {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(raf);
      raf = 0;
      clearTimeout(resizeTimer);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('blur', onLeave);
      document.removeEventListener('visibilitychange', onVisibility);
      reducedMq.removeEventListener('change', onReduced);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      if (gl && !gl.isContextLost()) {
        gl.deleteBuffer(staticBuf);
        gl.deleteBuffer(offBuf);
        if (atlas) gl.deleteTexture(atlas);
        gl.deleteProgram(prog);
      }
    },
  };
}

// The shader's band colour in script, for the Canvas 2D fallback: 0 bone, 1 jade, 2 sky, 3 wasabi, 4 persimmon.
function bandColour(d, s1, s2, word) {
  const a = Math.min(1, Math.abs(d));
  if (s1 >= (word ? BAND_DENSITY : BAND_DENSITY_ECHO) * (1 - a * a * (3 - 2 * a))) return 0;
  const e = d + (s2 - 0.5) * BAND_DITHER;
  if (e > 0.5) return (s2 * 41.3) % 1 < 0.2 ? 4 : 3;
  return e > -0.2 ? 3 : e > -0.6 ? 2 : 1;
}

// Stable 0..1 noise per grid cell, so a cell keeps its colour threshold and glyph from frame to frame.
function hash(a, b, salt) {
  let h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 1, 668265263) ^ Math.imul(salt, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// Fetches the SVG for the shape and leaves out the parts too fine for the grid (PART_MIN). Resolves to
// { img, w, h, box }: the image, its viewBox size, and the box of the ink it keeps, from the viewBox's top left.
async function loadShape(src) {
  const res = await fetch(src);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const doc = new DOMParser().parseFromString(await res.text(), 'image/svg+xml');
  const svg = doc.documentElement;
  const vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).filter(Boolean).map(Number);
  if (svg.localName !== 'svg' || vb.length !== 4 || !(vb[2] > 0 && vb[3] > 0)) throw new Error('not an SVG with a viewBox');
  const [, , w, h] = vb;
  // A size of its own, so every browser will draw it to a canvas.
  svg.setAttribute('width', w);
  svg.setAttribute('height', h);

  // Measure each part in a hidden copy on the page, converted back to SVG units in case the page's CSS scales it.
  const PARTS = 'path, polygon, polyline, circle, ellipse, rect, line, text, use, image';
  const probe = document.importNode(svg, true);
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = `position: fixed; left: 0; top: 0; width: ${w}px; height: ${h}px; max-width: none; max-height: none; visibility: hidden; pointer-events: none`;
  document.body.append(probe);
  const o = probe.getBoundingClientRect();
  const sx = w / o.width;
  const sy = h / o.height;
  const boxes = !(o.width > 0 && o.height > 0) ? [] : [...probe.querySelectorAll(PARTS)].map((el) => {
    if (el.closest('defs, clipPath, mask, marker, pattern, symbol')) return null; // not drawn on its own
    const b = el.getBoundingClientRect();
    return { x: (b.left - o.left) * sx, y: (b.top - o.top) * sy, w: b.width * sx, h: b.height * sy };
  });
  probe.remove();

  // Leave out the parts narrower than PART_MIN of the whole shape's height; the fit uses the ink that stays.
  const minSide = PART_MIN * union(boxes).h;
  const kept = [];
  [...svg.querySelectorAll(PARTS)].forEach((el, i) => {
    const b = boxes[i];
    if (!b) return;
    if (Math.min(b.w, b.h) < minSide) el.remove();
    else kept.push(b);
  });
  const box = union(kept);
  if (!(box.w > 0 && box.h > 0)) throw new Error('no part of it is large enough to draw');

  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
  await img.decode();
  // Throws in a browser that won't let script read back an SVG drawn to a canvas.
  const test = document.createElement('canvas').getContext('2d');
  test.drawImage(img, 0, 0, 1, 1);
  test.getImageData(0, 0, 1, 1);
  return { img, w, h, box };
}

// The box around a list of boxes, skipping nulls and empty ones.
function union(boxes) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const b of boxes) {
    if (!b || !(b.w > 0 || b.h > 0)) continue;
    x0 = Math.min(x0, b.x);
    y0 = Math.min(y0, b.y);
    x1 = Math.max(x1, b.x + b.w);
    y1 = Math.max(y1, b.y + b.h);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
