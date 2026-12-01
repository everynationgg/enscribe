import { PieceCellOffset, PolyominoShapeDef, TrayPiece } from './types.js';

/**
 * Canonical polyomino shape catalog for PieceIt.
 * Coordinates are normalized with min(dr)=0, min(dc)=0 in row-major order.
 */
export const POLYOMINO_SHAPES: Record<string, PolyominoShapeDef> = {
  dot_1: {
    shapeId: 'dot_1',
    cells: [{ dr: 0, dc: 0 }],
  },
  bar_2h: {
    shapeId: 'bar_2h',
    cells: [
      { dr: 0, dc: 0 },
      { dr: 0, dc: 1 },
    ],
  },
  bar_2v: {
    shapeId: 'bar_2v',
    cells: [
      { dr: 0, dc: 0 },
      { dr: 1, dc: 0 },
    ],
  },
  bar_3h: {
    shapeId: 'bar_3h',
    cells: [
      { dr: 0, dc: 0 },
      { dr: 0, dc: 1 },
      { dr: 0, dc: 2 },
    ],
  },
  bar_3v: {
    shapeId: 'bar_3v',
    cells: [
      { dr: 0, dc: 0 },
      { dr: 1, dc: 0 },
      { dr: 2, dc: 0 },
    ],
  },
  bar_4h: {
    shapeId: 'bar_4h',
    cells: [
      { dr: 0, dc: 0 },
      { dr: 0, dc: 1 },
      { dr: 0, dc: 2 },
      { dr: 0, dc: 3 },
    ],
  },
  bar_5h: {
    shapeId: 'bar_5h',
    cells: [
      { dr: 0, dc: 0 },
      { dr: 0, dc: 1 },
      { dr: 0, dc: 2 },
      { dr: 0, dc: 3 },
      { dr: 0, dc: 4 },
    ],
  },
  sq_2x2: {
    shapeId: 'sq_2x2',
    cells: [
      { dr: 0, dc: 0 },
      { dr: 0, dc: 1 },
      { dr: 1, dc: 0 },
      { dr: 1, dc: 1 },
    ],
  },
  corner_3: {
    shapeId: 'corner_3',
    cells: [
      { dr: 0, dc: 0 },
      { dr: 1, dc: 0 },
      { dr: 1, dc: 1 },
    ],
  },
  corner_3_j: {
    shapeId: 'corner_3_j',
    cells: [
      { dr: 0, dc: 1 },
      { dr: 1, dc: 0 },
      { dr: 1, dc: 1 },
    ],
  },
  corner_3_tr: {
    shapeId: 'corner_3_tr',
    cells: [
      { dr: 0, dc: 0 },
      { dr: 0, dc: 1 },
      { dr: 1, dc: 1 },
    ],
  },
  l_4: {
    shapeId: 'l_4',
    cells: [
      { dr: 0, dc: 0 },
      { dr: 1, dc: 0 },
      { dr: 2, dc: 0 },
      { dr: 2, dc: 1 },
    ],
  },
  j_4: {
    shapeId: 'j_4',
    cells: [
      { dr: 0, dc: 1 },
      { dr: 1, dc: 1 },
      { dr: 2, dc: 0 },
      { dr: 2, dc: 1 },
    ],
  },
  t_4: {
    shapeId: 't_4',
    cells: [
      { dr: 0, dc: 0 },
      { dr: 0, dc: 1 },
      { dr: 0, dc: 2 },
      { dr: 1, dc: 1 },
    ],
  },
  s_4: {
    shapeId: 's_4',
    cells: [
      { dr: 0, dc: 1 },
      { dr: 0, dc: 2 },
      { dr: 1, dc: 0 },
      { dr: 1, dc: 1 },
    ],
  },
  z_4: {
    shapeId: 'z_4',
    cells: [
      { dr: 0, dc: 0 },
      { dr: 0, dc: 1 },
      { dr: 1, dc: 1 },
      { dr: 1, dc: 2 },
    ],
  },
  l_5: {
    shapeId: 'l_5',
    cells: [
      { dr: 0, dc: 0 },
      { dr: 1, dc: 0 },
      { dr: 2, dc: 0 },
      { dr: 2, dc: 1 },
      { dr: 2, dc: 2 },
    ],
  },
};

export function normalizePieceCells(cells: PieceCellOffset[]): PieceCellOffset[] {
  if (cells.length === 0) return [];
  let minR = Infinity;
  let minC = Infinity;
  for (const c of cells) {
    if (c.dr < minR) minR = c.dr;
    if (c.dc < minC) minC = c.dc;
  }
  return cells
    .map((c) => ({
      dr: c.dr - minR,
      dc: c.dc - minC,
      letter: c.letter ?? null,
    }))
    .sort((a, b) => (a.dr !== b.dr ? a.dr - b.dr : a.dc - b.dc));
}

/**
 * Rotates cell offsets 90 degrees clockwise around the piece's bounding box,
 * accurately relocating any off-center attached letters while keeping letters upright.
 */
export function rotateCells90CW(cells: PieceCellOffset[]): PieceCellOffset[] {
  if (cells.length === 0) return [];
  let maxR = 0;
  for (const c of cells) {
    if (c.dr > maxR) maxR = c.dr;
  }
  const rotated = cells.map((c) => ({
    dr: c.dc,
    dc: maxR - c.dr,
    letter: c.letter ?? null,
  }));
  return normalizePieceCells(rotated);
}

export function rotateTrayPiece(piece: TrayPiece, stepsCW = 1): TrayPiece {
  const steps = ((stepsCW % 4) + 4) % 4;
  if (steps === 0) return piece;
  let nextCells = piece.cells;
  for (let i = 0; i < steps; i++) {
    nextCells = rotateCells90CW(nextCells);
  }
  return {
    ...piece,
    rotation: (piece.rotation + steps) % 4,
    cells: nextCells,
  };
}

export function getPieceDimensions(cells: PieceCellOffset[]): { rows: number; cols: number } {
  let maxR = 0;
  let maxC = 0;
  for (const c of cells) {
    if (c.dr > maxR) maxR = c.dr;
    if (c.dc > maxC) maxC = c.dc;
  }
  return {
    rows: cells.length > 0 ? maxR + 1 : 0,
    cols: cells.length > 0 ? maxC + 1 : 0,
  };
}
