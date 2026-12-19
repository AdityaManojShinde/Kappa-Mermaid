import React from 'react';
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { BRAND_INTRO_COPY, FONTS, SPRINGS, STUDIO_TOKENS } from '../storyboard';

export interface KappaGraphLogoProps {
  idPrefix: string;
  size?: number;
  stemProgress?: number;
  upperBranchProgress?: number;
  lowerBranchProgress?: number;
  arrowProgress?: number;
  nodeScales?: {
    stemTop: number;
    stemBottom: number;
    center: number;
    upperRight: number;
    lowerRight: number;
  };
  pulseProgress?: number;
}

const DEFAULT_NODE_SCALES = {
  stemTop: 1,
  stemBottom: 1,
  center: 1,
  upperRight: 1,
  lowerRight: 1,
};

function scaleAround(cx: number, cy: number, scale: number): string {
  return `translate(${cx}, ${cy}) scale(${scale}) translate(${-cx}, ${-cy})`;
}

/** Graph-Node Kappa vector logo matching static/icons/kappa.svg. */
export const KappaGraphLogo: React.FC<KappaGraphLogoProps> = ({
  idPrefix,
  size = 216,
  stemProgress = 1,
  upperBranchProgress = 1,
  lowerBranchProgress = 1,
  arrowProgress = 1,
  nodeScales = DEFAULT_NODE_SCALES,
  pulseProgress = 0,
}) => {
  const tileGradId = `${idPrefix}-tile-grad`;
  const glowGradId = `${idPrefix}-glow`;

  const stemLen = 248;
  const upperLen = Math.hypot(354 - 154, 132 - 256);
  const lowerLen = Math.hypot(358 - 154, 380 - 256);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      width={size}
      height={size}
      fill="none"
      style={{ overflow: 'visible' }}
    >
      <defs>
        <linearGradient id={tileGradId} x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#064E3B" />
          <stop offset="48%" stopColor="#047857" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
        <radialGradient
          id={glowGradId}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(136 120) rotate(45) scale(360)"
        >
          <stop offset="0%" stopColor="#6EE7B7" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#047857" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Emerald-to-forest rounded studio tile */}
      <rect x="0" y="0" width="512" height="512" rx="112" fill={`url(#${tileGradId})`} />
      <rect x="0" y="0" width="512" height="512" rx="112" fill={`url(#${glowGradId})`} />
      <rect
        x="8"
        y="8"
        width="496"
        height="496"
        rx="104"
        stroke="#A7F3D0"
        strokeOpacity="0.24"
        strokeWidth="4"
      />

      {/* Subtle studio corner grid markers */}
      <circle cx="88" cy="88" r="5" fill="#A7F3D0" fillOpacity="0.28" />
      <circle cx="424" cy="88" r="5" fill="#A7F3D0" fillOpacity="0.28" />
      <circle cx="88" cy="424" r="5" fill="#A7F3D0" fillOpacity="0.28" />
      <circle cx="424" cy="424" r="5" fill="#A7F3D0" fillOpacity="0.28" />

      {/* Soft node halos */}
      <circle cx="154" cy="256" r="52" fill="#A7F3D0" fillOpacity={0.18 * nodeScales.center} />
      <circle cx="354" cy="132" r="46" fill="#A7F3D0" fillOpacity={0.18 * nodeScales.upperRight} />
      <circle cx="358" cy="380" r="46" fill="#A7F3D0" fillOpacity={0.18 * nodeScales.lowerRight} />

      {/* Expanding emerald pulse waves from terminal & hub nodes */}
      {pulseProgress > 0 && (
        <g opacity={Math.max(0, 1 - pulseProgress) * 0.55}>
          <circle
            cx="154"
            cy="256"
            r={38 + pulseProgress * 36}
            stroke="#A7F3D0"
            strokeWidth={4}
          />
          <circle
            cx="354"
            cy="132"
            r={34 + pulseProgress * 32}
            stroke="#ECFDF5"
            strokeWidth={3.5}
          />
          <circle
            cx="358"
            cy="380"
            r={34 + pulseProgress * 32}
            stroke="#A7F3D0"
            strokeWidth={3.5}
          />
        </g>
      )}

      {/* Graph-Node Kappa directional edges */}
      <line
        x1="154"
        y1="132"
        x2="154"
        y2="380"
        stroke="#ECFDF5"
        strokeWidth="30"
        strokeLinecap="round"
        strokeDasharray={stemLen}
        strokeDashoffset={stemLen * (1 - stemProgress)}
        opacity={stemProgress > 0.01 ? 1 : 0}
      />
      <line
        x1="154"
        y1="256"
        x2="354"
        y2="132"
        stroke="#ECFDF5"
        strokeWidth="28"
        strokeLinecap="round"
        strokeDasharray={upperLen}
        strokeDashoffset={upperLen * (1 - upperBranchProgress)}
        opacity={upperBranchProgress > 0.01 ? 1 : 0}
      />
      <line
        x1="154"
        y1="256"
        x2="358"
        y2="380"
        stroke="#A7F3D0"
        strokeWidth="28"
        strokeLinecap="round"
        strokeDasharray={lowerLen}
        strokeDashoffset={lowerLen * (1 - lowerBranchProgress)}
        opacity={lowerBranchProgress > 0.01 ? 1 : 0}
      />

      {/* Directional arrowheads toward terminal nodes */}
      <g opacity={arrowProgress}>
        <polygon points="315,156 266,154 294,199" fill="#ECFDF5" />
        <polygon points="319,356 297,312 270,358" fill="#A7F3D0" />
      </g>

      {/* Stem top & bottom graph nodes */}
      <g transform={scaleAround(154, 132, nodeScales.stemTop)}>
        <circle cx="154" cy="132" r="30" fill="#A7F3D0" stroke="#FFFFFF" strokeWidth="10" />
      </g>
      <g transform={scaleAround(154, 380, nodeScales.stemBottom)}>
        <circle cx="154" cy="380" r="30" fill="#A7F3D0" stroke="#FFFFFF" strokeWidth="10" />
      </g>

      {/* Center junction hub node */}
      <g transform={scaleAround(154, 256, nodeScales.center)}>
        <circle cx="154" cy="256" r="38" fill="#FFFFFF" />
        <circle cx="154" cy="256" r="15" fill="#047857" />
      </g>

      {/* Upper-right and lower-right terminal nodes */}
      <g transform={scaleAround(354, 132, nodeScales.upperRight)}>
        <circle cx="354" cy="132" r="34" fill="#FFFFFF" />
        <circle cx="354" cy="132" r="14" fill="#059669" />
      </g>
      <g transform={scaleAround(358, 380, nodeScales.lowerRight)}>
        <circle cx="358" cy="380" r="34" fill="#A7F3D0" stroke="#FFFFFF" strokeWidth="10" />
        <circle cx="358" cy="380" r="11" fill="#064E3B" />
      </g>
    </svg>
  );
};

export const BrandIntro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const tileScale = spring({
    frame,
    fps,
    config: SPRINGS.snappy,
    from: 0.72,
    to: 1,
  });

  const tileOpacity = interpolate(frame, [0, 16], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const stemProgress = interpolate(frame, [10, 42], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  const upperBranchProgress = interpolate(frame, [28, 62], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  const lowerBranchProgress = interpolate(frame, [34, 68], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  const arrowProgress = interpolate(frame, [54, 72], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const nodeScales = {
    stemTop: spring({ frame: frame - 10, fps, config: SPRINGS.bounce }),
    center: spring({ frame: frame - 20, fps, config: SPRINGS.bounce }),
    stemBottom: spring({ frame: frame - 28, fps, config: SPRINGS.bounce }),
    upperRight: spring({ frame: frame - 52, fps, config: SPRINGS.bounce }),
    lowerRight: spring({ frame: frame - 58, fps, config: SPRINGS.bounce }),
  };

  const pulseProgress = interpolate(frame, [66, 130], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.quad),
  });

  const eyebrowProgress = spring({
    frame: frame - 46,
    fps,
    config: SPRINGS.smooth,
  });

  const titleProgress = spring({
    frame: frame - 56,
    fps,
    config: SPRINGS.snappy,
  });

  const subtitleProgress = spring({
    frame: frame - 76,
    fps,
    config: SPRINGS.smooth,
  });

  const gridDriftX = interpolate(frame, [0, 270], [0, 28]);
  const gridDriftY = interpolate(frame, [0, 270], [0, 14]);
  const glowScale = interpolate(frame, [0, 140, 270], [0.92, 1.06, 1.0]);

  const subtitleSegments = ['Diagrams.', 'Zero Network.', 'Zero Limits.'];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: STUDIO_TOKENS.bg,
        fontFamily: FONTS.sans,
        overflow: 'hidden',
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      {/* Subtle drifting Emerald dot-grid matching Kappa canvas */}
      <div
        style={{
          position: 'absolute',
          inset: -56,
          backgroundSize: '28px 28px',
          backgroundImage: 'radial-gradient(circle, rgba(52, 211, 153, 0.17) 1.5px, transparent 1.5px)',
          transform: `translate3d(${gridDriftX}px, ${gridDriftY}px, 0)`,
        }}
      />

      {/* Ambient radial emerald studio illumination */}
      <div
        style={{
          position: 'absolute',
          width: 1120,
          height: 1120,
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(16, 185, 129, 0.18) 0%, rgba(5, 150, 105, 0.06) 45%, transparent 72%)',
          transform: `scale(${glowScale})`,
          pointerEvents: 'none',
        }}
      />

      {/* Subtle corner vignette */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(ellipse at center, transparent 48%, rgba(4, 10, 7, 0.72) 100%)',
          pointerEvents: 'none',
        }}
      />

      {/* Center hero composition */}
      <div
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 28,
          zIndex: 1,
        }}
      >
        <div
          style={{
            opacity: tileOpacity,
            transform: `scale(${tileScale})`,
            filter: 'drop-shadow(0 28px 64px rgba(16, 185, 129, 0.28))',
          }}
        >
          <KappaGraphLogo
            idPrefix="kappa-intro"
            size={212}
            stemProgress={stemProgress}
            upperBranchProgress={upperBranchProgress}
            lowerBranchProgress={lowerBranchProgress}
            arrowProgress={arrowProgress}
            nodeScales={nodeScales}
            pulseProgress={pulseProgress}
          />
        </div>

        {/* Eyebrow pill */}
        <div
          style={{
            opacity: eyebrowProgress,
            transform: `translateY(${(1 - eyebrowProgress) * 18}px)`,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '8px 20px',
            borderRadius: 999,
            backgroundColor: STUDIO_TOKENS.surface,
            border: `1px solid ${STUDIO_TOKENS.borderBright}`,
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
          }}
        >
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: '50%',
              backgroundColor: STUDIO_TOKENS.emeraldGlow,
              boxShadow: `0 0 12px ${STUDIO_TOKENS.emeraldGlow}`,
            }}
          />
          <span
            style={{
              color: STUDIO_TOKENS.mint,
              fontSize: 16,
              fontWeight: 600,
              letterSpacing: '0.16em',
            }}
          >
            {BRAND_INTRO_COPY.eyebrow}
          </span>
        </div>

        {/* Display headline */}
        <div
          style={{
            overflow: 'hidden',
            paddingBottom: 6,
          }}
        >
          <h1
            style={{
              margin: 0,
              fontSize: 128,
              lineHeight: 1.0,
              fontWeight: 800,
              letterSpacing: '-0.03em',
              color: STUDIO_TOKENS.text,
              opacity: titleProgress,
              transform: `translateY(${(1 - titleProgress) * 44}px)`,
              textShadow: '0 12px 40px rgba(16, 185, 129, 0.2)',
            }}
          >
            {BRAND_INTRO_COPY.title}
          </h1>
        </div>

        {/* Kinetic tagline */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            fontSize: 38,
            fontWeight: 600,
            letterSpacing: '-0.01em',
          }}
        >
          {subtitleSegments.map((segment, index) => {
            const segSpring = spring({
              frame: frame - (76 + index * 10),
              fps,
              config: SPRINGS.smooth,
            });
            const isHighlight = index > 0;
            return (
              <span
                key={segment}
                style={{
                  opacity: segSpring,
                  transform: `translateY(${(1 - segSpring) * 24}px)`,
                  color: isHighlight ? STUDIO_TOKENS.mint : STUDIO_TOKENS.text,
                }}
              >
                {segment}
              </span>
            );
          })}
        </div>

        {/* Subtle capability strip */}
        <div
          style={{
            marginTop: 14,
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            opacity: interpolate(subtitleProgress, [0.4, 1], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
          }}
        >
          {BRAND_INTRO_COPY.pillars.map((pillar, idx) => {
            const chipSpring = spring({
              frame: frame - (102 + idx * 6),
              fps,
              config: SPRINGS.smooth,
            });
            return (
              <div
                key={pillar}
                style={{
                  opacity: chipSpring,
                  transform: `translateY(${(1 - chipSpring) * 14}px)`,
                  padding: '8px 18px',
                  borderRadius: 12,
                  backgroundColor: 'rgba(16, 29, 23, 0.78)',
                  border: `1px solid ${STUDIO_TOKENS.border}`,
                  color: STUDIO_TOKENS.textMuted,
                  fontSize: 16,
                  fontWeight: 500,
                }}
              >
                {pillar}
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
