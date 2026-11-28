import {FPS} from './theme';

// One timeline item: an A-roll cut (source in/out in seconds) or a silent chapter card.
// the reference channel alternates wide / tight on jump cuts.
export type Cut =
  | {in: number; out: number; framing?: 'wide' | 'tight'}
  | {card: string; index?: string; seconds: number};

export type Placed = Cut & {start: number; frames: number};

export const buildTimeline = (cuts: Cut[]) => {
  let acc = 0;
  const placed: Placed[] = cuts.map((c) => {
    const frames = Math.round(('card' in c ? c.seconds : c.out - c.in) * FPS);
    const p = {...c, start: acc, frames};
    acc += frames;
    return p;
  });
  // Map a source timestamp (seconds into the A-roll) to a timeline frame.
  const at = (src: number) => {
    const c = placed.find((p) => !('card' in p) && src >= p.in && src <= p.out) as (Placed & {in: number}) | undefined;
    if (!c) throw new Error(`source ${src}s is not inside any cut`);
    return c.start + Math.round((src - c.in) * FPS);
  };
  return {placed, total: acc, at};
};
