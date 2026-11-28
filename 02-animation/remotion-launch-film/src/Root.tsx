import React from "react";
import { Composition, continueRender, delayRender } from "remotion";
import { FPS, H, TOTAL, W } from "./config";
import { LaunchFilm } from "./Video";
import "./theme"; // registers Google fonts (each loadFont holds the render until loaded)

// Belt-and-braces: never render frame 0 before every font face is ready.
if (typeof document !== "undefined") {
  const handle = delayRender("fonts");
  document.fonts.ready.then(() => continueRender(handle));
}

export const RemotionRoot: React.FC = () => (
  <Composition id="LaunchFilm" component={LaunchFilm} durationInFrames={TOTAL} fps={FPS} width={W} height={H} />
);
