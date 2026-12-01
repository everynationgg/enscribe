import React, { memo, useId } from 'react';
import {
  buildConnectedPieceGeometry,
  MoldedPieceGeometry,
} from '../../../shared/pieceit/contour';
import { getPieceDimensions } from '../../../shared/pieceit/shapes';
import { PieceColor, TrayPiece } from '../../../shared/pieceit/types';

export const PIECE_PALETTE_STOPS: Record<
  PieceColor,
  { top: string; mid: string; bot: string; stroke: string; groove: string; ink: string }
> = {
  teal: {
    top: '#5efce8',
    mid: '#22d3ee',
    bot: '#0891b2',
    stroke: '#a5f3fc',
    groove: 'rgba(6, 78, 99, 0.28)',
    ink: '#132a4a',
  },
  pink: {
    top: '#ff85d8',
    mid: '#f43f9e',
    bot: '#be185d',
    stroke: '#fbcfe8',
    groove: 'rgba(112, 16, 60, 0.28)',
    ink: '#2d0b38',
  },
  lime: {
    top: '#9eff78',
    mid: '#34d94e',
    bot: '#15803d',
    stroke: '#bbf7d0',
    groove: 'rgba(15, 82, 35, 0.28)',
    ink: '#0f2e1c',
  },
  violet: {
    top: '#d8b4fe',
    mid: '#9333ea',
    bot: '#581c87',
    stroke: '#f3e8ff',
    groove: 'rgba(59, 7, 100, 0.3)',
    ink: '#ffffff',
  },
  cobalt: {
    top: '#93c5fd',
    mid: '#3b82f6',
    bot: '#1d4ed8',
    stroke: '#dbeafe',
    groove: 'rgba(23, 37, 84, 0.3)',
    ink: '#ffffff',
  },
  amber: {
    top: '#fef08a',
    mid: '#f59e0b',
    bot: '#b45309',
    stroke: '#fef9c3',
    groove: 'rgba(120, 53, 15, 0.28)',
    ink: '#3b1700',
  },
};

export const PieceGradientDefs: React.FC<{ idPrefix: string }> = memo(({ idPrefix }) => (
  <defs>
    {(Object.keys(PIECE_PALETTE_STOPS) as PieceColor[]).map((color) => {
      const s = PIECE_PALETTE_STOPS[color];
      return (
        <linearGradient
          key={color}
          id={`${idPrefix}-grad-${color}`}
          x1="0%"
          y1="0%"
          x2="0%"
          y2="100%"
        >
          <stop offset="0%" stopColor={s.top} />
          <stop offset="52%" stopColor={s.mid} />
          <stop offset="100%" stopColor={s.bot} />
        </linearGradient>
      );
    })}
  </defs>
));
PieceGradientDefs.displayName = 'PieceGradientDefs';

interface MoldedGeometrySvgGroupProps {
  geom: MoldedPieceGeometry;
  gradPrefix: string;
  opacity?: number;
  isPreview?: boolean;
}

/**
 * Renders a single molded polyomino piece (or surviving cut fragment) inside a 1-unit-per-cell SVG:
 * - One continuous fill
 * - One rounded outer silhouette
 * - Inner glossy bevel highlight
 * - Faint internal cell grooves
 * - Crisp printed letters directly on its surface
 */
export const MoldedGeometrySvgGroup: React.FC<MoldedGeometrySvgGroupProps> = memo(
  ({ geom, gradPrefix, opacity = 1, isPreview = false }) => {
    const color = isPreview ? 'amber' : geom.color;
    const palette = PIECE_PALETTE_STOPS[color];

    return (
      <g opacity={opacity}>
        {/* Soft under-bevel shadow */}
        {!isPreview && (
          <path
            d={geom.outerPath}
            transform="translate(0, 0.045)"
            fill="rgba(4, 9, 42, 0.55)"
          />
        )}

        {/* Continuous molded body */}
        <path
          d={geom.outerPath}
          fill={`url(#${gradPrefix}-grad-${color})`}
          stroke={isPreview ? '#fde047' : palette.stroke}
          strokeWidth={isPreview ? 0.065 : 0.042}
          strokeLinejoin="round"
        />

        {/* Glossy inner highlight rim */}
        {geom.highlightPath && (
          <path
            d={geom.highlightPath}
            fill="none"
            stroke="rgba(255, 255, 255, 0.42)"
            strokeWidth={0.032}
            strokeLinejoin="round"
          />
        )}

        {/* Faint internal cell grooves */}
        {geom.grooves.map((g, idx) => (
          <line
            key={idx}
            x1={g.x1}
            y1={g.y1}
            x2={g.x2}
            y2={g.y2}
            stroke={palette.groove}
            strokeWidth={0.03}
            strokeLinecap="round"
          />
        ))}

        {/* Letters printed directly onto individual cells (same visual treatment for target & decoys) */}
        {geom.letters.map((item, idx) => (
          <text
            key={idx}
            x={item.x}
            y={item.y + 0.03}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={0.56}
            fontWeight={900}
            fontFamily="var(--font-display)"
            fill={palette.ink}
            stroke={palette.ink === '#ffffff' ? 'rgba(15, 12, 60, 0.45)' : 'rgba(255, 255, 255, 0.45)'}
            strokeWidth={0.025}
            paintOrder="stroke fill"
            style={{ pointerEvents: 'none', userSelect: 'none' }}
          >
            {item.letter}
          </text>
        ))}
      </g>
    );
  }
);
MoldedGeometrySvgGroup.displayName = 'MoldedGeometrySvgGroup';

interface StandaloneMoldedPieceProps {
  piece: TrayPiece;
  cellPx?: number;
  maxWidthPx?: number;
  maxHeightPx?: number;
}

/**
 * Renders a standalone molded piece for the 3-piece tray or floating drag preview.
 */
export const StandaloneMoldedPiece: React.FC<StandaloneMoldedPieceProps> = memo(
  ({ piece, cellPx = 20, maxWidthPx, maxHeightPx }) => {
    const uid = useId().replace(/:/g, '');
    const dims = getPieceDimensions(piece.cells);
    const geom = buildConnectedPieceGeometry(
      piece.id,
      piece.color,
      piece.cells.map((c) => ({ row: c.dr, col: c.dc, letter: c.letter }))
    );

    let effectiveCellPx = cellPx;
    if (maxWidthPx && dims.cols * effectiveCellPx > maxWidthPx) {
      effectiveCellPx = maxWidthPx / dims.cols;
    }
    if (maxHeightPx && dims.rows * effectiveCellPx > maxHeightPx) {
      effectiveCellPx = maxHeightPx / dims.rows;
    }

    const pad = 0.08;
    const vw = dims.cols + pad * 2;
    const vh = dims.rows + pad * 2;

    return (
      <svg
        width={vw * effectiveCellPx}
        height={vh * effectiveCellPx}
        viewBox={`${-pad} ${-pad} ${vw} ${vh}`}
        style={{ display: 'block', overflow: 'visible', pointerEvents: 'none' }}
        aria-hidden="true"
      >
        <PieceGradientDefs idPrefix={uid} />
        <MoldedGeometrySvgGroup geom={geom} gradPrefix={uid} />
      </svg>
    );
  }
);
StandaloneMoldedPiece.displayName = 'StandaloneMoldedPiece';
