import {loadFont as loadInterTight} from '@remotion/google-fonts/InterTight';
import {loadFont as loadMono} from '@remotion/google-fonts/DMMono';
import {loadFont as loadSerif} from '@remotion/google-fonts/InstrumentSerif';
import {Easing} from 'remotion';

// Fonts load before frame 0 (google-fonts uses delayRender internally).
export const sans = loadInterTight('normal', {weights: ['500', '600', '700', '800'], subsets: ['latin']}).fontFamily;
export const mono = loadMono('normal', {weights: ['400', '500'], subsets: ['latin']}).fontFamily;
export const serif = loadSerif('normal', {weights: ['400'], subsets: ['latin']}).fontFamily;
loadSerif('italic', {weights: ['400'], subsets: ['latin']});

// host's brief: black, off-white, one orange accent.
export const C = {
  paper: '#f4f3ef',
  paperDeep: '#e9e8e2',
  ink: '#171715',
  muted: '#5c5c56',
  line: '#cfcec7',
  orange: '#d55312',
  black: '#0d0d0c',
};

// A-roll is 23.976; 24 keeps source timestamps exact (time = frame / fps).
export const FPS = 24;

export const ease = {
  out: Easing.bezier(0.16, 1, 0.3, 1),
  inOut: Easing.bezier(0.65, 0, 0.35, 1),
  in: Easing.bezier(0.7, 0, 0.84, 0),
  overshoot: Easing.bezier(0.34, 1.56, 0.64, 1),
};
