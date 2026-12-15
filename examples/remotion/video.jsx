import React from 'react';
import {
  AbsoluteFill, Composition, Easing, Img, Sequence, interpolate, registerRoot, staticFile,
  useCurrentFrame, useVideoConfig,
} from 'remotion';
import {scenes, title} from './scenes.js';

const fps = 30;
const durationInFrames = scenes.reduce((frames, scene) => frames + scene.seconds * fps, 0);

function Scene({scene}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const frames = scene.seconds * fps;
  const zoom = interpolate(frame, [0, frames - 1], [1, 1.035], {
    easing: Easing.inOut(Easing.quad), extrapolateRight: 'clamp',
  });
  const entrance = interpolate(frame, [0, 9], [0, 1], {extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{padding: '58px 80px', background: '#f5f6f2'}}>
      <header style={{opacity: entrance}}>
        <div style={{fontFamily: 'monospace', fontSize: 22, letterSpacing: 3, color: '#006657'}}>
          {title.toUpperCase()}
        </div>
        <h1 style={{fontSize: 56, lineHeight: 1.1, margin: '14px 0 24px'}}>{scene.title}</h1>
      </header>
      <div style={{
        position: 'relative', flex: 1, overflow: 'hidden', border: '2px solid #cbd4ce',
        borderRadius: 20, background: '#fafbf8',
        backgroundImage: 'radial-gradient(#d8dfd9 1px, transparent 1px)',
        backgroundSize: '16px 16px',
      }}>
        <Img
          src={staticFile(`scenes/${scene.id}.svg`)}
          style={{
            width: '100%', height: '100%', objectFit: 'contain', padding: 26,
            boxSizing: 'border-box', transform: `scale(${zoom})`, opacity: entrance,
          }}
        />
      </div>
      <p style={{margin: '24px 0 0', fontSize: 29, opacity: entrance}}>{scene.caption}</p>
    </AbsoluteFill>
  );
}

function Showcase() {
  let from = 0;
  return (
    <AbsoluteFill style={{fontFamily: 'system-ui, sans-serif', color: '#182d2b'}}>
      {scenes.map((scene) => {
        const duration = scene.seconds * fps;
        const start = from;
        from += duration;
        return (
          <Sequence key={scene.id} from={start} durationInFrames={duration} name={scene.title}>
            <Scene scene={scene} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}

function Root() {
  return (
    <Composition id="Showcase" component={Showcase} width={1920} height={1080}
      fps={fps} durationInFrames={durationInFrames} />
  );
}

registerRoot(Root);
