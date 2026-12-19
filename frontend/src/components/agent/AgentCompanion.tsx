import React from 'react';
import { motion } from 'framer-motion';
import { AgentCompanionState } from '../../types/agent';

interface AgentCompanionProps {
  state: AgentCompanionState;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
}

interface StatePalette {
  primary: string;
  secondary: string;
  glow: string;
  ring: string;
  label: string;
  subtitle: string;
}

const STATE_PALETTES: Record<AgentCompanionState, StatePalette> = {
  IDLE: {
    primary: '#10b981',
    secondary: '#8b5cf6',
    glow: 'rgba(16, 185, 129, 0.35)',
    ring: 'rgba(139, 92, 246, 0.45)',
    label: 'STANDBY // IDLE',
    subtitle: 'Holographic core nominal. Ready for coding mission.',
  },
  THINKING: {
    primary: '#8b5cf6',
    secondary: '#22d3ee',
    glow: 'rgba(139, 92, 246, 0.5)',
    ring: 'rgba(34, 211, 238, 0.6)',
    label: 'NEURAL ANALYSIS',
    subtitle: 'Parsing requirements and evaluating constraints.',
  },
  PLANNING: {
    primary: '#d4a853',
    secondary: '#8b5cf6',
    glow: 'rgba(212, 168, 83, 0.45)',
    ring: 'rgba(212, 168, 83, 0.65)',
    label: 'ARCHITECTURE PLANNING',
    subtitle: 'Mapping execution plan and dependency boundaries.',
  },
  CODING: {
    primary: '#a855f7',
    secondary: '#10b981',
    glow: 'rgba(168, 85, 247, 0.55)',
    ring: 'rgba(16, 185, 129, 0.6)',
    label: 'SYNTHESIZING CODE',
    subtitle: 'Generating structured Python source code.',
  },
  EXECUTING: {
    primary: '#22d3ee',
    secondary: '#10b981',
    glow: 'rgba(34, 211, 238, 0.55)',
    ring: 'rgba(16, 185, 129, 0.7)',
    label: 'SANDBOX EXECUTION',
    subtitle: 'Running code in an isolated sandbox.',
  },
  SUCCESS: {
    primary: '#10b981',
    secondary: '#34d399',
    glow: 'rgba(16, 185, 129, 0.65)',
    ring: 'rgba(52, 211, 153, 0.8)',
    label: 'VERIFIED // SUCCESS',
    subtitle: 'Output validated. Execution completed cleanly.',
  },
  ERROR: {
    primary: '#f43f5e',
    secondary: '#f59e0b',
    glow: 'rgba(244, 63, 94, 0.55)',
    ring: 'rgba(245, 158, 11, 0.65)',
    label: 'ANOMALY DETECTED',
    subtitle: 'Execution fault captured. Inspect trace or self-correct.',
  },
  SLEEPING: {
    primary: '#64748b',
    secondary: '#475569',
    glow: 'rgba(100, 116, 139, 0.2)',
    ring: 'rgba(100, 116, 139, 0.25)',
    label: 'LOW-POWER // SLEEP',
    subtitle: 'Hologram dimmed in standby conservation mode.',
  },
};

export const AgentCompanion: React.FC<AgentCompanionProps> = ({
  state,
  size = 'lg',
  showLabel = true,
}) => {
  const palette = STATE_PALETTES[state];
  const dims =
    size === 'sm' ? 'w-20 h-20' : size === 'md' ? 'w-36 h-36' : 'w-52 h-52 sm:w-60 sm:h-60';

  const floatDuration =
    state === 'SLEEPING' ? 7 : state === 'EXECUTING' || state === 'CODING' ? 2.4 : 4.2;

  const spinDuration =
    state === 'THINKING'
      ? 4
      : state === 'PLANNING'
        ? 5.5
        : state === 'CODING'
          ? 3.2
          : state === 'EXECUTING'
            ? 2.2
            : state === 'SLEEPING'
              ? 24
              : 12;

  const isDimmed = state === 'SLEEPING';

  return (
    <div className="flex flex-col items-center justify-center select-none">
      <div className={`relative flex items-center justify-center ${dims}`}>
        {/* Ambient Holographic Aura */}
        <motion.div
          className="absolute inset-2 rounded-full blur-2xl pointer-events-none"
          animate={{
            scale: state === 'EXECUTING' || state === 'SUCCESS' ? [1, 1.18, 1] : [0.94, 1.05, 0.94],
            opacity: isDimmed ? 0.22 : state === 'THINKING' || state === 'CODING' ? 0.72 : 0.5,
          }}
          transition={{ duration: floatDuration, repeat: Infinity, ease: 'easeInOut' }}
          style={{ background: `radial-gradient(circle, ${palette.glow} 0%, transparent 70%)` }}
        />

        {/* Orbiting Holographic Rings */}
        <motion.svg
          viewBox="0 0 240 240"
          className="absolute inset-0 w-full h-full pointer-events-none"
          animate={{ rotate: 360 }}
          transition={{ duration: spinDuration, repeat: Infinity, ease: 'linear' }}
        >
          <defs>
            <linearGradient id={`ringGrad-${state}-${size}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={palette.primary} stopOpacity="0.9" />
              <stop offset="50%" stopColor={palette.secondary} stopOpacity="0.2" />
              <stop offset="100%" stopColor={palette.primary} stopOpacity="0.85" />
            </linearGradient>
          </defs>

          <circle
            cx="120"
            cy="120"
            r="106"
            fill="none"
            stroke={`url(#ringGrad-${state}-${size})`}
            strokeWidth="1.5"
            strokeDasharray={state === 'PLANNING' ? '14 8 4 8' : '28 16'}
            opacity={isDimmed ? 0.25 : 0.75}
          />
          <circle cx="120" cy="14" r="3.5" fill={palette.primary} opacity={isDimmed ? 0.3 : 0.95} />
          <circle cx="226" cy="120" r="2.5" fill={palette.secondary} opacity={isDimmed ? 0.3 : 0.85} />
        </motion.svg>

        {/* Counter-rotating Inner Arc */}
        <motion.svg
          viewBox="0 0 240 240"
          className="absolute inset-0 w-full h-full pointer-events-none"
          animate={{ rotate: -360 }}
          transition={{ duration: spinDuration * 1.4, repeat: Infinity, ease: 'linear' }}
        >
          <circle
            cx="120"
            cy="120"
            r="84"
            fill="none"
            stroke={palette.ring}
            strokeWidth="1.25"
            strokeDasharray="10 14 40 14"
            opacity={isDimmed ? 0.2 : 0.7}
          />
          {state === 'PLANNING' && (
            <>
              <circle cx="36" cy="120" r="4" fill="#d4a853" />
              <circle cx="204" cy="120" r="4" fill="#22d3ee" />
            </>
          )}
        </motion.svg>

        {/* Floating Holographic Entity Body */}
        <motion.div
          className="relative z-10 w-[68%] h-[68%]"
          animate={{
            y: isDimmed ? [0, -3, 0] : [0, -9, 0],
            scale: state === 'SUCCESS' ? [1, 1.06, 1] : state === 'ERROR' ? [1, 0.97, 1.02, 1] : 1,
          }}
          transition={{
            duration: floatDuration,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        >
          <svg viewBox="0 0 180 180" className="w-full h-full drop-shadow-[0_0_14px_rgba(16,185,129,0.28)]">
            <defs>
              <linearGradient id={`holoShell-${state}-${size}`} x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#1e293b" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#090d16" stopOpacity="0.98" />
              </linearGradient>
              <linearGradient id={`visorGrad-${state}-${size}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={palette.primary} stopOpacity="0.35" />
                <stop offset="100%" stopColor={palette.secondary} stopOpacity="0.2" />
              </linearGradient>
            </defs>

            {/* Holographic Projection Cone Base */}
            <ellipse
              cx="90"
              cy="160"
              rx="42"
              ry="7"
              fill={palette.primary}
              opacity={isDimmed ? 0.12 : 0.28}
            />
            <polygon
              points="52,160 128,160 112,130 68,130"
              fill={palette.primary}
              opacity={isDimmed ? 0.04 : 0.1}
            />

            {/* Sleek Levitating Torso Core */}
            <path
              d="M64 114 C64 102, 116 102, 116 114 L108 140 C105 148, 75 148, 72 140 Z"
              fill={`url(#holoShell-${state}-${size})`}
              stroke={palette.primary}
              strokeWidth="1.8"
              strokeOpacity={isDimmed ? 0.35 : 0.85}
            />

            {/* Chest Energy Core */}
            <circle
              cx="90"
              cy="126"
              r="7"
              fill={palette.primary}
              opacity={isDimmed ? 0.25 : 0.9}
            />
            <circle
              cx="90"
              cy="126"
              r="11"
              fill="none"
              stroke={palette.secondary}
              strokeWidth="1"
              opacity={isDimmed ? 0.15 : 0.65}
            />

            {/* Floating Shoulder Stabilizers */}
            <path
              d="M42 108 Q50 96 58 106 L55 122 Q46 124 42 115 Z"
              fill="#0f172a"
              stroke={palette.secondary}
              strokeWidth="1.4"
              opacity={isDimmed ? 0.4 : 0.9}
            />
            <path
              d="M138 108 Q130 96 122 106 L125 122 Q134 124 138 115 Z"
              fill="#0f172a"
              stroke={palette.secondary}
              strokeWidth="1.4"
              opacity={isDimmed ? 0.4 : 0.9}
            />

            {/* Futuristic Sculpted Head / Neural Helmet */}
            <path
              d="M50 64 C50 38, 130 38, 130 64 L126 88 C124 102, 56 102, 54 88 Z"
              fill={`url(#holoShell-${state}-${size})`}
              stroke={palette.primary}
              strokeWidth="2"
              strokeOpacity={isDimmed ? 0.4 : 0.95}
            />

            {/* Top Crest Antenna / Emitter */}
            <path
              d="M84 44 L90 30 L96 44"
              fill="none"
              stroke={palette.secondary}
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <circle cx="90" cy="27" r="3" fill={palette.primary} opacity={isDimmed ? 0.3 : 1} />

            {/* Glass Holographic Visor */}
            <rect
              x="58"
              y="58"
              width="64"
              height="28"
              rx="13"
              fill={`url(#visorGrad-${state}-${size})`}
              stroke={palette.primary}
              strokeWidth="1.3"
              strokeOpacity={isDimmed ? 0.3 : 0.8}
            />

            {/* Expressive Visor Optics by State */}
            {state === 'SLEEPING' ? (
              <>
                <path d="M70 73 Q76 77 82 73" fill="none" stroke="#94a3b8" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M98 73 Q104 77 110 73" fill="none" stroke="#94a3b8" strokeWidth="2.2" strokeLinecap="round" />
              </>
            ) : state === 'ERROR' ? (
              <>
                <path d="M71 67 L81 77 M81 67 L71 77" stroke="#f43f5e" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M99 67 L109 77 M109 67 L99 77" stroke="#f43f5e" strokeWidth="2.4" strokeLinecap="round" />
              </>
            ) : state === 'SUCCESS' ? (
              <>
                <path d="M69 74 Q76 64 83 74" fill="none" stroke="#34d399" strokeWidth="2.6" strokeLinecap="round" />
                <path d="M97 74 Q104 64 111 74" fill="none" stroke="#34d399" strokeWidth="2.6" strokeLinecap="round" />
              </>
            ) : state === 'CODING' ? (
              <>
                <text x="67" y="76" fill={palette.primary} fontSize="12" fontFamily="monospace" fontWeight="bold">
                  &lt;/&gt;
                </text>
                <text x="97" y="76" fill={palette.secondary} fontSize="11" fontFamily="monospace" fontWeight="bold">
                  {`{}`}
                </text>
              </>
            ) : (
              <>
                <rect x="70" y="66" width="11" height="12" rx="5.5" fill={palette.primary} />
                <rect x="99" y="66" width="11" height="12" rx="5.5" fill={palette.primary} />
                <circle cx="74" cy="70" r="2" fill="#ffffff" opacity="0.85" />
                <circle cx="103" cy="70" r="2" fill="#ffffff" opacity="0.85" />
              </>
            )}
          </svg>
        </motion.div>

        {/* Active State Particle Effects */}
        {state === 'CODING' && (
          <div className="absolute inset-0 pointer-events-none">
            {['def', 'λ', '0x', 'py'].map((glyph, idx) => (
              <motion.span
                key={glyph}
                className="absolute font-mono text-[10px] font-semibold text-purple-300/90"
                style={{
                  left: `${18 + idx * 20}%`,
                  top: `${20 + (idx % 2) * 52}%`,
                }}
                animate={{ y: [-6, -22], opacity: [0, 1, 0] }}
                transition={{ duration: 1.6, repeat: Infinity, delay: idx * 0.35 }}
              >
                {glyph}
              </motion.span>
            ))}
          </div>
        )}

        {state === 'EXECUTING' && (
          <motion.div
            className="absolute inset-3 rounded-full border-2 border-cyan-400/40 pointer-events-none"
            animate={{ scale: [0.9, 1.12], opacity: [0.8, 0] }}
            transition={{ duration: 1.25, repeat: Infinity, ease: 'easeOut' }}
          />
        )}

        {state === 'SUCCESS' && (
          <motion.div
            className="absolute inset-1 rounded-full border border-emerald-400/60 pointer-events-none"
            animate={{ scale: [0.85, 1.18], opacity: [0.9, 0] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: 'easeOut' }}
          />
        )}
      </div>

      {showLabel && (
        <div className="mt-3 text-center max-w-xs">
          <div
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-mono tracking-wider border bg-slate-950/75"
            style={{ borderColor: palette.ring, color: palette.primary }}
          >
            <span
              className="w-2 h-2 rounded-full animate-pulse"
              style={{ backgroundColor: palette.primary }}
            />
            {palette.label}
          </div>
          <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">{palette.subtitle}</p>
        </div>
      )}
    </div>
  );
};
