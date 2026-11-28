import React from "react";
import { clamp, drift, ease, enter, fadeIn, pop } from "../anim";
import { COPY } from "../config";
import { C, E, FONT } from "../theme";
import { LogoMark, Wordmark } from "./Brand";
import { Headline } from "./motion";
import { Pos } from "./ui";

// Logo build + tagline. `f` is local: 0 = the moment the staff cards have collapsed into the hub.
export const OutroLogo: React.FC<{ f: number; offset: number }> = ({ f, offset }) => {
  if (f < -2) return null;
  const O = COPY.outro;
  const build = ease(f, 0, 26, 0, 1, E.out);
  const floorIn = pop(f, 18, 30);
  const word = ease(f, 26, 56, 0, 1, E.out);
  const settle = 1 + 0.06 * (1 - pop(f, 0, 40));
  return (
    <>
      <Pos y={-370 + drift(f, 3, 0.025)}>
        <div style={{ transform: `scale(${settle})`, opacity: fadeIn(f, 0, 6) }}>
          <LogoMark height={300} build={build} floorIn={floorIn} />
        </div>
      </Pos>
      <Pos y={-115}>
        <div style={{ opacity: fadeIn(f, 26, 10), transform: `translateY(${(1 - word) * 20}px)` }}>
          <Wordmark width={600} reveal={word} />
        </div>
      </Pos>
      <Headline lines={O.tagline} start={offset + 64} y={130} size={62} accent={["do@1", "the@1", "work.@1"]} />
      <div
        style={{
          position: "absolute",
          left: 54,
          right: 54,
          top: 960 + 290,
          textAlign: "center",
          fontFamily: FONT,
          fontSize: 34,
          fontWeight: 600,
          color: C.muted,
          ...enter(f, 92, { dy: 20 }),
        }}
      >
        {O.sub}
      </div>
      <Pos y={420}>
        <div style={enter(f, 106, { dy: 30, scaleFrom: 0.8 })}>
          <div
            style={{
              padding: "18px 44px",
              borderRadius: 999,
              background: C.pine,
              color: C.white,
              fontFamily: FONT,
              fontSize: 36,
              fontWeight: 800,
              letterSpacing: 0.5,
              boxShadow: "0 16px 40px rgba(30, 58, 95,0.3)",
            }}
          >
            {O.url}
          </div>
        </div>
      </Pos>
    </>
  );
};

export { clamp };
