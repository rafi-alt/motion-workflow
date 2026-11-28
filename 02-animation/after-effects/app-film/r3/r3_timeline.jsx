// The verse breakdown's timeline, in film frames, and where the verse sits at each stage. One set of words and one rail run through all of it.
var T1 = 408, T2 = 600, T3 = 768, T4 = 932, T5 = 1108, T6 = 1276, END = 1470;
var AT_HAND = 268, AT_HAND1 = 276, AT_HAND2 = 282;  // on the plate's black hold the vector letters melt in over the plate's, then the black comes up under them
var GROW0 = 282, GROW1 = 314;                    // the verse expands on the black
var LIFT0 = 404, LIFT1 = 444;                    // it flies up to the top of the cards, slowly enough to stay one line the eye can follow
var WIDE0 = 1104, WIDE1 = 1136;                  // it opens out for Together
// The camera's path over all of it is in camera_rig.jsx.
var SWEEP0 = 324, SWEEP1 = 348, SWEEP2 = 376;    // the light crosses word 1, takes a breath, crosses word 2
var VERSE_CX = 1027, VERSE_CY = 785;             // the verse's centre on the plate; a word's offset from here keeps its place in the line
var ST = {
  P: {c: [1027, 785], s: 1},
  A: {c: [1027, 785], s: 1473 / 1201, rail: 936},    // the Highlight
  C: {c: [1244, 250], s: 1240 / 1201, rail: 384},    // the word cards
  T: {c: [1024, 250], s: 1680 / 1201, rail: 416}     // Together
};
var IDS = ["1:2:1", "1:2:2", "1:2:3", "1:2:4", "1:2:m"];
var RTL = [0, 1, 2, 3, 3];                       // the line moves a touch from the right, as it reads. The marker goes with its word
var RTL_LIFT = [0, 1, 1, 2, 2];                  // on the lift the whole line leaves together and only lands a touch from the right: it has to stay one line

function vPos(id, st, k) { var d = ARABIC.verse[id], s = st.s * (k || 1); return [st.c[0] + (d.cx - VERSE_CX) * s, st.c[1] + (d.cy - VERSE_CY) * s]; }
// A word's left and right edges at a stage.
function vBox(id, st, k) { var d = ARABIC.verse[id], s = st.s * (k || 1), p = vPos(id, st, k); return [p[0] - d.w * s / 2, p[0] + d.w * s / 2]; }
