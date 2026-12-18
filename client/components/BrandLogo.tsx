import type { PuzzleSymbol } from '../../shared/types.ts';
import { PUZZLE_SYMBOL_META } from '../../shared/types.ts';

export function BrandLogo({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 510 148"
      className={className}
      role="img"
      aria-label="Skybound Chaos"
      fill="none"
    >
      {/* Riveted brass foundry gear crest */}
      <g transform="translate(56, 72)">
        <circle cx="0" cy="4" r="44" fill="#141a24" />
        <path
          d="M-8-46 H8 L12-34 A36 36 0 0 1 20-30 L32-36 L42-25 L34-14 A36 36 0 0 1 36-5 L48 0 L48 12 L35 16 A36 36 0 0 1 30 24 L37 35 L26 44 L14 36 A36 36 0 0 1 6 38 L0 48 L-10 48 L-15 36 A36 36 0 0 1-24 31 L-35 37 L-44 26 L-36 14 A36 36 0 0 1-38 5 L-48 0 L-48-12 L-35-16 A36 36 0 0 1-30-25 L-37-36 L-26-44 L-14-36 A36 36 0 0 1-8-34 Z"
          fill="#e2a743"
          stroke="#19212e"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <circle cx="0" cy="0" r="24" fill="#222c3c" stroke="#19212e" strokeWidth="4" />
        {/* Stylized friendly bean silhouette inside crest */}
        <path
          d="M-11 10 C-11 -6 -8 -15 0 -15 C8 -15 11 -6 11 10 C11 16 7 19 0 19 C-7 19 -11 16 -11 10 Z"
          fill="#f4ede0"
        />
        <circle cx="-4" cy="-2" r="2.2" fill="#19212e" />
        <circle cx="4" cy="-2" r="2.2" fill="#19212e" />
        <circle cx="-7.2" cy="2" r="1.5" fill="#e86f5c" />
        <circle cx="7.2" cy="2" r="1.5" fill="#e86f5c" />
      </g>

      {/* Extruded toy-foundry wordmark */}
      <g className="brand-wordmark">
        <text x="116" y="71" fontSize="54" letterSpacing="-1" fill="#141a24" stroke="#141a24" strokeWidth="14" strokeLinejoin="round">
          SKYBOUND
        </text>
        <text x="116" y="66" fontSize="54" letterSpacing="-1" fill="#fbf5e8" stroke="#19212e" strokeWidth="10" strokeLinejoin="round">
          SKYBOUND
        </text>

        <text x="116" y="124" fontSize="54" letterSpacing="0.5" fill="#141a24" stroke="#141a24" strokeWidth="13" strokeLinejoin="round">
          CHAOS
        </text>
        <text x="116" y="119" fontSize="54" letterSpacing="0.5" fill="#f3b648" stroke="#19212e" strokeWidth="9" strokeLinejoin="round">
          CHAOS
        </text>
      </g>
    </svg>
  );
}

export function CoinIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" fill="#19212e" />
      <circle cx="12" cy="12" r="8.6" fill="#f5b83d" />
      <circle cx="12" cy="12" r="6" fill="#fde07a" stroke="#b97b14" strokeWidth="1.2" />
      <polygon points="12,8 15,12 12,16 9,12" fill="#10b981" stroke="#19212e" strokeWidth="0.8" />
    </svg>
  );
}

export function PuzzleSymbolIcon({ symbol, className = 'w-4 h-4' }: { symbol: PuzzleSymbol; className?: string }) {
  const meta = PUZZLE_SYMBOL_META[symbol];
  return (
    <svg viewBox="0 0 24 24" className={className} aria-label={meta.label}>
      <circle cx="12" cy="12" r="11" fill="#1b2434" stroke={meta.color} strokeWidth="2" />
      {symbol === 'circle' && <circle cx="12" cy="12" r="6" fill={meta.color} />}
      {symbol === 'triangle' && <polygon points="12,6 18,17 6,17" fill={meta.color} />}
      {symbol === 'diamond' && <polygon points="12,5 19,12 12,19 5,12" fill={meta.color} />}
      {symbol === 'square' && <rect x="7" y="7" width="10" height="10" fill={meta.color} />}
    </svg>
  );
}
