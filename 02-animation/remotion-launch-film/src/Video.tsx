import React from "react";
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { clamp } from "./anim";
import { AUDIO, SCENES, TOTAL } from "./config";
import { Background } from "./components/ui";
import { S1Basics, S2Between, S3Missed, S4Night } from "./scenes/Problem";
import { S5Meet, S6Reception, S7Chat, S8Updates, S9Escalation, S10Outro } from "./scenes/Solution";

const ORDER: [keyof typeof SCENES, React.FC][] = [
  ["basics", S1Basics],
  ["between", S2Between],
  ["missed", S3Missed],
  ["night", S4Night],
  ["meet", S5Meet],
  ["reception", S6Reception],
  ["chat", S7Chat],
  ["updates", S8Updates],
  ["escalation", S9Escalation],
  ["outro", S10Outro],
];

// Music fades in over 0.5 s and out over the last 1.5 s.
const musicVolume = (fr: number) =>
  interpolate(fr, [0, 30, TOTAL - 90, TOTAL], [0, AUDIO.musicVolume, AUDIO.musicVolume, 0], clamp);

export const LaunchFilm: React.FC = () => {
  const f = useCurrentFrame();
  const [n0, n1] = SCENES.night;
  const night = interpolate(f, [n0 - 6, n0 + 20, n1 - 6, n1 + 30], [0, 1, 1, 0], clamp);
  return (
    <AbsoluteFill>
      <Background night={night} />
      {ORDER.map(([key, Scene]) => (
        <Sequence key={key} name={key} from={SCENES[key][0]} durationInFrames={SCENES[key][1] - SCENES[key][0]}>
          <Scene />
        </Sequence>
      ))}
      {/* A null track is skipped, so a fresh clone renders silent instead of failing on a missing file. */}
      {AUDIO.vo && <Audio src={staticFile(AUDIO.vo)} />}
      {AUDIO.music && <Audio src={staticFile(AUDIO.music)} volume={musicVolume} />}
    </AbsoluteFill>
  );
};
