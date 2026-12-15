import React from 'react';
import {AbsoluteFill, Composition, OffthreadVideo, Sequence, registerRoot, staticFile} from 'remotion';
import {fps, viewport} from './format.mjs';

const endCardFrames = Math.round(1.3 * fps);

async function readRecording({abortSignal}) {
  const response = await fetch(staticFile('showcase.json'), {signal: abortSignal});
  if (!response.ok) throw new Error('Run npm run record before opening or rendering Showcase.');
  const {frameCount} = await response.json();
  return {durationInFrames: frameCount + endCardFrames, props: {frameCount}};
}

function Showcase({frameCount}) {
  return (
    <AbsoluteFill style={{background: '#f5f6f2'}}>
      <Sequence name="Live showcase" durationInFrames={frameCount}>
        <OffthreadVideo src={staticFile('showcase.mp4')} muted />
      </Sequence>
      <Sequence name="End card" from={frameCount} durationInFrames={endCardFrames}>
        <AbsoluteFill style={{
          alignItems: 'center', justifyContent: 'center', gap: 22,
          background: '#182d2b', color: '#f5f6f2', fontFamily: 'system-ui, sans-serif',
        }}>
          <div style={{fontSize: 94, fontWeight: 650, letterSpacing: -4}}>Create Graph</div>
          <div style={{fontSize: 32, color: '#bde3d7'}}>hyandrewlee.github.io/create-graph</div>
        </AbsoluteFill>
      </Sequence>
    </AbsoluteFill>
  );
}

function Root() {
  return <Composition id="Showcase" component={Showcase} {...viewport} fps={fps}
    defaultProps={{frameCount: 1}} calculateMetadata={readRecording} />;
}

registerRoot(Root);
