import React from 'react';
import {Composition} from 'remotion';
import {Ep1, EP1_FRAMES} from './Ep1';
import {CallSheet, MapGraphic, MythCard, OwnedList, RoomSplit} from './graphics';
import {FPS} from './theme';

export const Root: React.FC = () => (
  <>
    <Composition id="Ep1" component={Ep1} durationInFrames={EP1_FRAMES} fps={FPS} width={1920} height={1080} />
    {/* Isolated graphics for stills / review */}
    <Composition id="G-Map" component={MapGraphic} durationInFrames={120} fps={FPS} width={1920} height={1080} />
    <Composition id="G-Myth" component={() => <MythCard strikeAt={20} />} durationInFrames={72} fps={FPS} width={1920} height={1080} />
    <Composition id="G-Room" component={() => <RoomSplit secondAt={30} />} durationInFrames={120} fps={FPS} width={1920} height={1080} />
    <Composition id="G-CallSheet" component={() => <CallSheet highlightAt={30} />} durationInFrames={120} fps={FPS} width={1920} height={1080} />
    <Composition id="G-Owned" component={() => <OwnedList times={[6, 18, 30, 42, 54]} />} durationInFrames={110} fps={FPS} width={1920} height={1080} />
  </>
);
