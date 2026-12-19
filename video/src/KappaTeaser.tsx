import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  getStaticFiles,
  interpolate,
  staticFile,
} from 'remotion';
import { TransitionSeries, linearTiming } from '@remotion/transitions';
import { fade } from '@remotion/transitions/fade';
import { slide } from '@remotion/transitions/slide';
import { wipe } from '@remotion/transitions/wipe';
import { BrandIntro } from './components/BrandIntro';
import { FeatureOutro } from './components/FeatureOutro';
import { ShowcaseStage } from './components/ShowcaseStage';
import {
  INTRO_DURATION_FRAMES,
  OUTRO_DURATION_FRAMES,
  OUTRO_START_FRAME,
  OUTRO_TRANSITION,
  SHOWCASE_BEATS,
  STUDIO_TOKENS,
  TRANSITION_DURATION_FRAMES,
  TRANSITION_START_FRAMES,
  type TransitionKind,
} from './storyboard';

function hasStaticAsset(assetPath: string): boolean {
  try {
    const normalized = assetPath.replace(/^\/+/, '');
    return getStaticFiles().some(
      (file) => file.name.replace(/\\/g, '/').replace(/^\/+/, '') === normalized
    );
  } catch {
    return false;
  }
}

function renderTransition(kind: TransitionKind, key: string): React.ReactNode {
  const timing = linearTiming({ durationInFrames: TRANSITION_DURATION_FRAMES });
  switch (kind) {
    case 'slide':
      return (
        <TransitionSeries.Transition
          key={key}
          presentation={slide({ direction: 'from-right' })}
          timing={timing}
        />
      );
    case 'wipe':
      return (
        <TransitionSeries.Transition
          key={key}
          presentation={wipe({ direction: 'from-left' })}
          timing={timing}
        />
      );
    case 'fade':
    default:
      return <TransitionSeries.Transition key={key} presentation={fade()} timing={timing} />;
  }
}

export const KappaTeaser: React.FC = () => {
  const hasVoiceover = hasStaticAsset('audio/custom-voiceover.wav');
  const hasCustomMusic = hasStaticAsset('audio/custom-music.wav');

  // Build flat TransitionSeries children (no React.Fragment wrappers).
  const timelineNodes: React.ReactNode[] = [
    <TransitionSeries.Sequence key="beat-intro" durationInFrames={INTRO_DURATION_FRAMES}>
      <BrandIntro />
    </TransitionSeries.Sequence>,
  ];

  for (const beat of SHOWCASE_BEATS) {
    timelineNodes.push(renderTransition(beat.transitionFromPrev, `tr-to-${beat.clipId}`));
    timelineNodes.push(
      <TransitionSeries.Sequence key={`beat-${beat.clipId}`} durationInFrames={beat.durationInFrames}>
        <ShowcaseStage beat={beat} />
      </TransitionSeries.Sequence>
    );
  }

  timelineNodes.push(renderTransition(OUTRO_TRANSITION, 'tr-to-outro'));
  timelineNodes.push(
    <TransitionSeries.Sequence key="beat-outro" durationInFrames={OUTRO_DURATION_FRAMES}>
      <FeatureOutro />
    </TransitionSeries.Sequence>
  );

  return (
    <AbsoluteFill style={{ backgroundColor: STUDIO_TOKENS.bg }}>
      <TransitionSeries>{timelineNodes}</TransitionSeries>

      {/* Intro ambient emerald synth bed */}
      <Sequence from={0} durationInFrames={INTRO_DURATION_FRAMES}>
        <Audio
          src={staticFile('audio/intro-bed.wav')}
          volume={(f) =>
            interpolate(
              f,
              [0, 20, Math.max(21, INTRO_DURATION_FRAMES - 36), INTRO_DURATION_FRAMES],
              [0, 0.24, 0.24, 0],
              { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
            )
          }
        />
      </Sequence>

      {/* Subtle transition whooshes aligned to every beat handoff */}
      {TRANSITION_START_FRAMES.map((startFrame, idx) => (
        <Sequence key={`sfx-whoosh-${idx}`} from={startFrame} durationInFrames={45}>
          <Audio src={staticFile('audio/whoosh.wav')} volume={0.18} />
        </Sequence>
      ))}

      {/* UI highlight pop & completion chime cues per showcase beat */}
      {SHOWCASE_BEATS.map((beat) => {
        const cueOffset = Math.round(beat.durationInFrames * beat.highlightCueRatio);
        const cueDuration = beat.highlightSound === 'chime' ? 72 : 36;
        const cueVolume = beat.highlightSound === 'chime' ? 0.22 : 0.2;
        const cueFile = beat.highlightSound === 'chime' ? 'audio/chime.wav' : 'audio/pop.wav';

        return (
          <Sequence
            key={`sfx-cue-${beat.clipId}`}
            from={beat.startFrame + cueOffset}
            durationInFrames={cueDuration}
          >
            <Audio src={staticFile(cueFile)} volume={cueVolume} />
          </Sequence>
        );
      })}

      {/* Outro resolving emerald chord */}
      <Sequence from={OUTRO_START_FRAME} durationInFrames={OUTRO_DURATION_FRAMES}>
        <Audio
          src={staticFile('audio/outro-bed.wav')}
          volume={(f) =>
            interpolate(
              f,
              [0, 22, Math.max(23, OUTRO_DURATION_FRAMES - 34), OUTRO_DURATION_FRAMES],
              [0, 0.24, 0.24, 0],
              { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
            )
          }
        />
      </Sequence>

      {/* Optional user-dropped narration or music overrides */}
      {hasCustomMusic ? <Audio src={staticFile('audio/custom-music.wav')} volume={0.16} /> : null}
      {hasVoiceover ? <Audio src={staticFile('audio/custom-voiceover.wav')} volume={0.85} /> : null}
    </AbsoluteFill>
  );
};
