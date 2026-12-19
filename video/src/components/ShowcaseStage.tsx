import React from 'react';
import {
  AbsoluteFill,
  Easing,
  OffthreadVideo,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {
  FONTS,
  SPRINGS,
  STUDIO_TOKENS,
  type ShowcaseBeat,
  type ZoomFocusCue,
} from '../storyboard';

export interface ShowcaseStageProps {
  beat: ShowcaseBeat;
}

interface CameraState {
  scale: number;
  originX: number;
  originY: number;
}

function evaluateCamera(
  frame: number,
  durationInFrames: number,
  cues: readonly ZoomFocusCue[]
): CameraState {
  if (cues.length === 0) {
    return { scale: 1, originX: 50, originY: 50 };
  }
  if (cues.length === 1) {
    const only = cues[0];
    return { scale: Math.max(1, only.scale), originX: only.originX, originY: only.originY };
  }

  const ratio = Math.min(1, Math.max(0, frame / Math.max(1, durationInFrames - 1)));
  let prev = cues[0];
  let next = cues[cues.length - 1];

  for (let i = 0; i < cues.length - 1; i++) {
    if (ratio >= cues[i].atRatio && ratio <= cues[i + 1].atRatio) {
      prev = cues[i];
      next = cues[i + 1];
      break;
    }
  }

  if (prev.atRatio === next.atRatio) {
    return { scale: Math.max(1, next.scale), originX: next.originX, originY: next.originY };
  }

  const t = interpolate(ratio, [prev.atRatio, next.atRatio], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });

  return {
    scale: Math.max(1, prev.scale + (next.scale - prev.scale) * t),
    originX: Math.min(100, Math.max(0, prev.originX + (next.originX - prev.originX) * t)),
    originY: Math.min(100, Math.max(0, prev.originY + (next.originY - prev.originY) * t)),
  };
}

const FRAME_WIDTH = 1696;
const VIEWPORT_HEIGHT = 954;
const CHROME_HEIGHT = 44;
const FRAME_LEFT = (1920 - FRAME_WIDTH) / 2;
const FRAME_TOP = 34;

export const ShowcaseStage: React.FC<ShowcaseStageProps> = ({ beat }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const camera = evaluateCamera(frame, beat.durationInFrames, beat.zoomCues);

  const badgeSpring = spring({
    frame: frame - 6,
    fps,
    config: SPRINGS.snappy,
  });

  const captionSpring = spring({
    frame: frame - 10,
    fps,
    config: SPRINGS.smooth,
  });

  const chapterProgress = interpolate(
    frame,
    [0, Math.max(1, beat.durationInFrames - 1)],
    [0, 100],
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
        overflow: 'hidden',
      }}
    >
      {/* Subtle studio dot grid */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundSize: '28px 28px',
          backgroundImage: 'radial-gradient(circle, rgba(52, 211, 153, 0.14) 1.5px, transparent 1.5px)',
        }}
      />

      {/* Emerald ambient halo behind browser frame */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: 1640,
          height: 920,
          transform: 'translate(-50%, -50%)',
          borderRadius: 48,
          background:
            'radial-gradient(ellipse at center, rgba(16, 185, 129, 0.14) 0%, transparent 72%)',
          pointerEvents: 'none',
        }}
      />

      {/* Emerald Studio browser frame */}
      <div
        style={{
          position: 'absolute',
          left: FRAME_LEFT,
          top: FRAME_TOP,
          width: FRAME_WIDTH,
          borderRadius: 18,
          border: `1px solid ${STUDIO_TOKENS.borderBright}`,
          backgroundColor: STUDIO_TOKENS.surface,
          boxShadow:
            '0 32px 90px rgba(0, 0, 0, 0.72), 0 0 56px rgba(16, 185, 129, 0.12)',
          overflow: 'hidden',
        }}
      >
        {/* Studio browser titlebar */}
        <div
          style={{
            height: CHROME_HEIGHT,
            padding: '0 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: STUDIO_TOKENS.surface,
            borderBottom: `1px solid ${STUDIO_TOKENS.border}`,
          }}
        >
          {/* Left spacer reserving room for the floating top-left chapter badge */}
          <div style={{ flex: 1, minWidth: 0 }} />

          {/* Center offline URL indicator */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '4px 16px',
              borderRadius: 999,
              backgroundColor: STUDIO_TOKENS.bg,
              border: `1px solid ${STUDIO_TOKENS.border}`,
              fontFamily: FONTS.mono,
              fontSize: 12,
              color: STUDIO_TOKENS.textMuted,
              flexShrink: 0,
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                backgroundColor: STUDIO_TOKENS.emeraldGlow,
              }}
            />
            <span>kappa://localhost/edit · 100% offline</span>
          </div>

          {/* Right callout micro-chips */}
          <div
            style={{
              flex: 1,
              minWidth: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: 8,
            }}
          >
            {beat.calloutChips.map((chip) => (
              <span
                key={chip}
                style={{
                  padding: '3px 10px',
                  borderRadius: 999,
                  backgroundColor: STUDIO_TOKENS.surfaceElevated,
                  border: `1px solid ${STUDIO_TOKENS.border}`,
                  color: STUDIO_TOKENS.mint,
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: '0.02em',
                  whiteSpace: 'nowrap',
                }}
              >
                {chip}
              </span>
            ))}
          </div>
        </div>

        {/* Video viewport with smooth camera zoom/pan */}
        <div
          style={{
            width: FRAME_WIDTH,
            height: VIEWPORT_HEIGHT,
            overflow: 'hidden',
            position: 'relative',
            backgroundColor: STUDIO_TOKENS.bg,
          }}
        >
          <div
            style={{
              width: '100%',
              height: '100%',
              transform: `scale(${camera.scale})`,
              transformOrigin: `${camera.originX}% ${camera.originY}%`,
              willChange: 'transform',
            }}
          >
            <OffthreadVideo
              src={staticFile(beat.clip.file)}
              muted
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: 'block',
              }}
            />
          </div>

          {/* Subtle bottom gradient scrim so floating caption reads cleanly */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: 150,
              background:
                'linear-gradient(to top, rgba(11, 20, 16, 0.72) 0%, rgba(11, 20, 16, 0.22) 55%, transparent 100%)',
              pointerEvents: 'none',
            }}
          />
        </div>
      </div>

      {/* Top-left emerald pill badge */}
      <div
        style={{
          position: 'absolute',
          top: 18,
          left: FRAME_LEFT + 18,
          opacity: badgeSpring,
          transform: `translateY(${(1 - badgeSpring) * -14}px) scale(${0.94 + badgeSpring * 0.06})`,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '8px 18px',
          borderRadius: 999,
          backgroundColor: STUDIO_TOKENS.badgeBg,
          border: `1px solid ${STUDIO_TOKENS.emeraldBright}`,
          boxShadow: '0 10px 28px rgba(0, 0, 0, 0.5), 0 0 22px rgba(16, 185, 129, 0.25)',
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
            fontSize: 14,
            fontWeight: 700,
            letterSpacing: '0.1em',
          }}
        >
          {beat.badge}
        </span>
      </div>

      {/* Bottom floating frosted-glass kinetic caption bar & chapter progress */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          bottom: 24,
          transform: `translate(-50%, ${(1 - captionSpring) * 28}px)`,
          opacity: captionSpring,
          width: 980,
          borderRadius: 18,
          backgroundColor: STUDIO_TOKENS.glassBg,
          backdropFilter: 'blur(18px)',
          WebkitBackdropFilter: 'blur(18px)',
          border: '1px solid rgba(52, 211, 153, 0.34)',
          boxShadow: '0 22px 54px rgba(0, 0, 0, 0.62), 0 0 32px rgba(5, 150, 105, 0.14)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            padding: '16px 26px 14px 22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 24,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 0 }}>
            {/* Emerald vertical accent marker */}
            <div
              style={{
                width: 4,
                height: 46,
                borderRadius: 999,
                background: `linear-gradient(180deg, ${STUDIO_TOKENS.emeraldGlow}, ${STUDIO_TOKENS.emerald})`,
                flexShrink: 0,
              }}
            />
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  color: STUDIO_TOKENS.text,
                  fontSize: 27,
                  fontWeight: 700,
                  lineHeight: 1.2,
                  letterSpacing: '-0.015em',
                }}
              >
                {beat.title}
              </div>
              <div
                style={{
                  marginTop: 4,
                  color: STUDIO_TOKENS.mint,
                  fontSize: 16,
                  fontWeight: 500,
                  lineHeight: 1.3,
                  opacity: 0.92,
                }}
              >
                {beat.subtitle}
              </div>
            </div>
          </div>

          {/* Chapter pills indicator */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              gap: 8,
              flexShrink: 0,
            }}
          >
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: 13,
                fontWeight: 600,
                color: STUDIO_TOKENS.mintSoft,
              }}
            >
              0{beat.chapterIndex} / 0{beat.totalChapters}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {Array.from({ length: beat.totalChapters }).map((_, idx) => {
                const isActive = idx + 1 === beat.chapterIndex;
                const isDone = idx + 1 < beat.chapterIndex;
                return (
                  <span
                    key={idx}
                    style={{
                      width: isActive ? 24 : 8,
                      height: 6,
                      borderRadius: 999,
                      backgroundColor: isActive
                        ? STUDIO_TOKENS.emeraldGlow
                        : isDone
                          ? STUDIO_TOKENS.emerald
                          : STUDIO_TOKENS.borderBright,
                      boxShadow: isActive ? `0 0 10px ${STUDIO_TOKENS.emeraldGlow}` : 'none',
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Sleek chapter progress bar */}
        <div
          style={{
            height: 3,
            width: '100%',
            backgroundColor: 'rgba(31, 59, 46, 0.7)',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${chapterProgress}%`,
              background: `linear-gradient(90deg, ${STUDIO_TOKENS.emerald}, ${STUDIO_TOKENS.emeraldGlow}, ${STUDIO_TOKENS.mint})`,
            }}
          />
        </div>
      </div>
    </AbsoluteFill>
  );
};
