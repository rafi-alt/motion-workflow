// Kite's marks and signal devices, shared by the closing kite scene (fly.js) and the menu's map (menu-map.js).
// GLYPHS: [path, filled?, own colour?, stroke width?] on a 24-unit grid. MARKS: the five signals, in turn. HOME: Bangladesh.
// CITIES: the world's biggest cities, largest first (longitude, latitude); no names, they say "audiences everywhere".

// ----- Marks, on a 24-unit grid: [path, filled?, own colour?, stroke width?]. Strokes are 2 units, round ended. -----
const rr = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;
const circ = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
export const GLYPHS = {
  // The services' marks (build-cue.mjs picks one per service)
  post: [[rr(3.5, 3.5, 7.5, 7.5, 1.8)], [rr(13, 3.5, 7.5, 7.5, 1.8)], [rr(3.5, 13, 7.5, 7.5, 1.8)], [rr(13, 13, 7.5, 7.5, 1.8), 1]],
  bars: [[rr(3.5, 13, 4.5, 7.5, 1.3), 1], [rr(9.75, 8.5, 4.5, 12, 1.3), 1], [rr(16, 3.5, 4.5, 17, 1.3), 1]],
  play: [['M8 5.2v13.6a1 1 0 0 0 1.53.85l10.6-6.8a1 1 0 0 0 0-1.7L9.53 4.35A1 1 0 0 0 8 5.2z', 1]],
  web: [[rr(3, 4.5, 18, 15, 2.5)], ['M3 9.5h18'], [rr(6.5, 12.5, 6, 4, 1), 1]],
  // AI: the site's AI tag, persimmon with AI in night, on every panel (a night edge keeps it off the wasabi).
  ai: [[rr(1.5, 6, 21, 12, 6), 1, 'ai'], [rr(1.5, 6, 21, 12, 6), 0, 'night', 1.5], ['M7.2 15.4 10 8.6l2.8 6.8M8.3 12.9h3.4', 0, 'night', 1.9], ['M16.8 8.6v6.8', 0, 'night', 1.9]],
  frame: [[rr(6, 6, 12, 12, 0.5)], [rr(4, 4, 4, 4, 0.6), 1], [rr(16, 4, 4, 4, 0.6), 1], [rr(16, 16, 4, 4, 0.6), 1], [rr(4, 16, 4, 4, 0.6), 1]],
  target: [[circ(12, 12, 8.5)], [circ(12, 12, 4.5)], [circ(12, 12, 1.6), 1]],
  live: [[rr(2.5, 7, 19, 10, 5)], [circ(7.6, 12, 1.9), 1], ['M11.6 12h6']],
  founder: [[circ(12, 8.3, 3.8)], ['M4.5 20.5c.9-4.1 3.9-6.6 7.5-6.6s6.6 2.5 7.5 6.6']],
  show: [[rr(3, 7.5, 18, 12.5, 2.5)], ['M8.5 3.5 12 7.3l3.5-3.8'], ['M10.6 11.2v5.2l4.3-2.6z', 1]],
  dot: [[circ(12, 12, 3.5), 1]],
  // Kite's signal devices, for the map: a heart, a comment, the views bubble, the LIVE tag, the verified seal.
  heart: [['M12 19.6s-7.2-4.4-7.2-9.6a4.1 4.1 0 0 1 7.2-2.7 4.1 4.1 0 0 1 7.2 2.7c0 5.2-7.2 9.6-7.2 9.6z']],
  bubble: [['M5.5 5h13A2.5 2.5 0 0 1 21 7.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 3.5V17h-1A2.5 2.5 0 0 1 3 14.5v-7A2.5 2.5 0 0 1 5.5 5z']],
  views: [['M5.5 4.5h13A2.5 2.5 0 0 1 21 7v8a2.5 2.5 0 0 1-2.5 2.5h-4.3L12 20l-2.2-2.5H5.5A2.5 2.5 0 0 1 3 15V7a2.5 2.5 0 0 1 2.5-2.5z'], ['M10.2 8v6l5-3z', 1]],
  seal: [[circ(12, 12, 8.5)], ['M8.4 12.3l2.5 2.5 4.8-5.2']],
};
export const MARKS = ['heart', 'bubble', 'views', 'live', 'seal'];
export const HOME = [90.4, 23.7]; // Bangladesh: longitude, latitude
// The marks sit on the world's biggest cities, largest first, so where two would crowd each other the bigger one
// stays. No names: they say "audiences everywhere", not "clients here". The menu's map shows the ones on its crop of the
// world, Europe to Japan (menu-map.js). Longitude, latitude.
export const CITIES = [
  [139.69, 35.69], [77.21, 28.61], [121.47, 31.23], [-46.63, -23.55], [-99.13, 19.43], [31.24, 30.04], [72.88, 19.08],
  [116.41, 39.9], [-74.01, 40.71], [67.01, 24.86], [106.55, 29.56], [28.98, 41.01], [-58.38, -34.6], [3.38, 6.52],
  [15.27, -4.44], [120.98, 14.6], [113.26, 23.13], [-118.24, 34.05], [37.62, 55.76], [77.59, 12.97], [106.85, -6.21],
  [-77.04, -12.05], [100.5, 13.75], [126.98, 37.57], [-0.13, 51.51], [51.39, 35.69], [-74.07, 4.71], [106.63, 10.82],
  [-87.63, 41.88], [28.05, -26.2], [46.68, 24.71], [36.82, -1.29], [-3.7, 40.42], [-79.38, 43.65], [103.82, 1.35],
  [38.75, 9.03], [13.4, 52.52], [151.21, -33.87], [55.27, 25.2], [12.5, 41.9], [144.96, -37.81],
];
