import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { FEATURE_OUTRO_COPY, FONTS, SPRINGS, STUDIO_TOKENS } from '../storyboard';
import { KappaGraphLogo } from './BrandIntro';

export const FeatureOutro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const lockupSpring = spring({
    frame,
    fps,
    config: SPRINGS.snappy,
  });

  const headlineSpring = spring({
    frame: frame - 14,
    fps,
    config: SPRINGS.smooth,
  });

  const terminalSpring = spring({
    frame: frame - 32,
    fps,
    config: SPRINGS.smooth,
  });

  // Typewriter reveal for `bun run build && bun run serve`
  const cmd = FEATURE_OUTRO_COPY.command;
  const typedChars = Math.floor(
    interpolate(frame, [38, 92], [0, cmd.length], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    })
  );
  const typedCommand = cmd.slice(0, typedChars);
  const cursorVisible = frame < 95 || Math.floor(frame / 18) % 2 === 0;

  // Smooth fade to dark spruce canvas at the very end for clean loop/ending
  const outroFadeOut = interpolate(
    frame,
    [Math.max(0, durationInFrames - 14), durationInFrames],
    [1, 0],
    {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: STUDIO_TOKENS.bg,
        fontFamily: FONTS.sans,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
      }}
    >
      {/* Matching Emerald Studio dot-grid */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundSize: '28px 28px',
          backgroundImage: 'radial-gradient(circle, rgba(52, 211, 153, 0.16) 1.5px, transparent 1.5px)',
        }}
      />

      {/* Ambient radial emerald glow */}
      <div
        style={{
          position: 'absolute',
          width: 1180,
          height: 1180,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(16, 185, 129, 0.2) 0%, rgba(5, 150, 105, 0.06) 46%, transparent 72%)',
          pointerEvents: 'none',
        }}
      />

      <div
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 34,
          opacity: outroFadeOut,
          zIndex: 1,
        }}
      >
        {/* Graph-Node Kappa lockup */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 26,
            opacity: lockupSpring,
            transform: `translateY(${(1 - lockupSpring) * 24}px) scale(${0.92 + lockupSpring * 0.08})`,
          }}
        >
          <div style={{ filter: 'drop-shadow(0 18px 40px rgba(16, 185, 129, 0.28))' }}>
            <KappaGraphLogo idPrefix="kappa-outro" size={128} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span
              style={{
                fontSize: 78,
                fontWeight: 800,
                lineHeight: 1.0,
                letterSpacing: '-0.03em',
                color: STUDIO_TOKENS.text,
              }}
            >
              {FEATURE_OUTRO_COPY.brandTitle}
            </span>
            <span
              style={{
                fontSize: 22,
                fontWeight: 500,
                color: STUDIO_TOKENS.mint,
                letterSpacing: '0.02em',
              }}
            >
              {FEATURE_OUTRO_COPY.brandSubtitle}
            </span>
          </div>
        </div>

        {/* Main CTA headline */}
        <h2
          style={{
            margin: 0,
            fontSize: 40,
            fontWeight: 700,
            letterSpacing: '-0.02em',
            color: STUDIO_TOKENS.text,
            opacity: headlineSpring,
            transform: `translateY(${(1 - headlineSpring) * 20}px)`,
            textAlign: 'center',
          }}
        >
          {FEATURE_OUTRO_COPY.title}
        </h2>

        {/* Feature pills */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 16,
          }}
        >
          {FEATURE_OUTRO_COPY.pills.map((pill, idx) => {
            const pillSpring = spring({
              frame: frame - (20 + idx * 7),
              fps,
              config: SPRINGS.bounce,
            });
            return (
              <div
                key={pill}
                style={{
                  opacity: pillSpring,
                  transform: `scale(${0.86 + pillSpring * 0.14})`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '12px 24px',
                  borderRadius: 999,
                  backgroundColor: STUDIO_TOKENS.surface,
                  border: `1px solid ${STUDIO_TOKENS.borderBright}`,
                  boxShadow: '0 10px 26px rgba(0, 0, 0, 0.36)',
                }}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    backgroundColor: STUDIO_TOKENS.emeraldGlow,
                    boxShadow: `0 0 10px ${STUDIO_TOKENS.emeraldGlow}`,
                  }}
                />
                <span
                  style={{
                    color: STUDIO_TOKENS.text,
                    fontSize: 20,
                    fontWeight: 600,
                  }}
                >
                  {pill}
                </span>
              </div>
            );
          })}
        </div>

        {/* Animated terminal command pill */}
        <div
          style={{
            marginTop: 8,
            opacity: terminalSpring,
            transform: `translateY(${(1 - terminalSpring) * 22}px)`,
            display: 'flex',
            alignItems: 'center',
            gap: 20,
            padding: '18px 28px',
            borderRadius: 16,
            backgroundColor: '#060e0a',
            border: `1px solid ${STUDIO_TOKENS.emerald}`,
            boxShadow:
              '0 18px 46px rgba(0, 0, 0, 0.56), 0 0 36px rgba(16, 185, 129, 0.18)',
            fontFamily: FONTS.mono,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              fontSize: 26,
              fontWeight: 600,
              minWidth: 530,
            }}
          >
            <span style={{ color: STUDIO_TOKENS.emeraldGlow, marginRight: 14 }}>$</span>
            <span style={{ color: STUDIO_TOKENS.text }}>{typedCommand}</span>
            <span
              style={{
                display: 'inline-block',
                width: 12,
                height: 28,
                marginLeft: 4,
                backgroundColor: STUDIO_TOKENS.emeraldGlow,
                opacity: cursorVisible ? 1 : 0,
              }}
            />
          </div>

          <span
            style={{
              padding: '6px 14px',
              borderRadius: 999,
              backgroundColor: STUDIO_TOKENS.surfaceElevated,
              border: `1px solid ${STUDIO_TOKENS.borderBright}`,
              color: STUDIO_TOKENS.mint,
              fontSize: 14,
              fontWeight: 600,
            }}
          >
            {FEATURE_OUTRO_COPY.urlHint}
          </span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
