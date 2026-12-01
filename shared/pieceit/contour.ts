import { BoardCell, PieceColor, PieceItBoardGrid } from './types.js';

export interface PieceContourCell {
  row: number;
  col: number;
  letter?: string | null;
}

export interface InternalGrooveLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface MoldedPieceGeometry {
  key: string;
  color: PieceColor;
  /** Unified rounded outer contour path in cell-unit coordinates (1 cell = 1.0 unit). */
  outerPath: string;
  /** Subtle inner specular rim path slightly inset inside outerPath. */
  highlightPath: string;
  /** Faint internal cell-boundary grooves across the continuous surface. */
  grooves: InternalGrooveLine[];
  /** Letters printed directly onto individual cells of this piece. */
  letters: Array<{ x: number; y: number; letter: string }>;
  bounds: { minRow: number; maxRow: number; minCol: number; maxCol: number };
}

interface DirectedEdge {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  dx: number;
  dy: number;
  used: boolean;
}

function cellKey(r: number, c: number): string {
  return `${r},${c}`;
}

/**
 * Splits a set of cells sharing an instanceId into 4-connected orthogonal components.
 * If a line clear cuts through the middle of a placed piece, each surviving section
 * becomes its own independent molded fragment with fresh rounded outer corners.
 */
export function splitIntoConnectedComponents(
  cells: PieceContourCell[]
): PieceContourCell[][] {
  if (cells.length <= 1) return cells.length === 1 ? [cells] : [];

  const byKey = new Map<string, PieceContourCell>();
  for (const c of cells) byKey.set(cellKey(c.row, c.col), c);

  const visited = new Set<string>();
  const components: PieceContourCell[][] = [];
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  for (const start of cells) {
    const sk = cellKey(start.row, start.col);
    if (visited.has(sk)) continue;
    visited.add(sk);
    const comp: PieceContourCell[] = [];
    const queue: PieceContourCell[] = [start];

    while (queue.length > 0) {
      const cur = queue.shift()!;
      comp.push(cur);
      for (const [dr, dc] of dirs) {
        const nk = cellKey(cur.row + dr, cur.col + dc);
        if (!visited.has(nk) && byKey.has(nk)) {
          visited.add(nk);
          queue.push(byKey.get(nk)!);
        }
      }
    }
    components.push(comp);
  }

  return components;
}

function buildRoundedPolygonSvgPath(
  ComponentCells: PieceContourCell[],
  inset: number,
  convexRadius: number,
  concaveRadius: number
): string {
  const occupied = new Set<string>();
  for (const c of ComponentCells) occupied.add(cellKey(c.row, c.col));

  // Collect clockwise exposed boundary unit half-edges
  const edges: DirectedEdge[] = [];
  const outgoingByVertex = new Map<string, DirectedEdge[]>();

  const addEdge = (x1: number, y1: number, x2: number, y2: number) => {
    const edge: DirectedEdge = {
      x1,
      y1,
      x2,
      y2,
      dx: x2 - x1,
      dy: y2 - y1,
      used: false,
    };
    edges.push(edge);
    const vk = `${x1},${y1}`;
    const arr = outgoingByVertex.get(vk);
    if (arr) arr.push(edge);
    else outgoingByVertex.set(vk, [edge]);
  };

  for (const c of ComponentCells) {
    const r = c.row;
    const col = c.col;
    // Top exposed: left -> right
    if (!occupied.has(cellKey(r - 1, col))) addEdge(col, r, col + 1, r);
    // Right exposed: top -> bottom
    if (!occupied.has(cellKey(r, col + 1))) addEdge(col + 1, r, col + 1, r + 1);
    // Bottom exposed: right -> left
    if (!occupied.has(cellKey(r + 1, col))) addEdge(col + 1, r + 1, col, r + 1);
    // Left exposed: bottom -> top
    if (!occupied.has(cellKey(r, col - 1))) addEdge(col, r + 1, col, r);
  }

  const subPaths: string[] = [];

  for (const startEdge of edges) {
    if (startEdge.used) continue;

    const loopEdges: DirectedEdge[] = [];
    let cur: DirectedEdge | undefined = startEdge;

    while (cur && !cur.used) {
      cur.used = true;
      loopEdges.push(cur);
      const nextCandidates: DirectedEdge[] = (
        outgoingByVertex.get(`${cur.x2},${cur.y2}`) ?? []
      ).filter((e: DirectedEdge) => !e.used);
      if (nextCandidates.length === 0) break;
      if (nextCandidates.length === 1) {
        cur = nextCandidates[0];
      } else {
        // At a pinch vertex, prefer right-turn to keep simple non-crossing loops
        const rightTurnDx: number = -cur.dy;
        const rightTurnDy: number = cur.dx;
        cur =
          nextCandidates.find(
            (e: DirectedEdge): boolean => e.dx === rightTurnDx && e.dy === rightTurnDy
          ) ?? nextCandidates[0];
      }
    }

    if (loopEdges.length < 4) continue;

    // Merge consecutive colinear unit half-edges into maximal straight segments
    interface Segment {
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      dx: number;
      dy: number;
      len: number;
    }

    const merged: Segment[] = [];
    for (const e of loopEdges) {
      const prev = merged[merged.length - 1];
      if (prev && prev.dx === e.dx && prev.dy === e.dy) {
        prev.x2 = e.x2;
        prev.y2 = e.y2;
        prev.len += 1;
      } else {
        merged.push({
          x1: e.x1,
          y1: e.y1,
          x2: e.x2,
          y2: e.y2,
          dx: e.dx,
          dy: e.dy,
          len: 1,
        });
      }
    }
    // Merge wrap-around if first and last segments are colinear
    if (
      merged.length >= 2 &&
      merged[0].dx === merged[merged.length - 1].dx &&
      merged[0].dy === merged[merged.length - 1].dy
    ) {
      const last = merged.pop()!;
      merged[0].x1 = last.x1;
      merged[0].y1 = last.y1;
      merged[0].len += last.len;
    }

    const n = merged.length;
    if (n < 4) continue;

    // Compute inward-offset corner vertices:
    // For a CW loop in screen coords (x right, y down), inward normal of (dx, dy) is (-dy, dx).
    // At corner i between prevSeg (merged[(i-1+n)%n]) and curSeg (merged[i]),
    // the offset lines intersect cleanly at vertex + inset * (inwardNormal(prev) + inwardNormal(cur))!
    interface Corner {
      x: number;
      y: number;
      isConvex: boolean;
      inDx: number;
      inDy: number;
      outDx: number;
      outDy: number;
      inLen: number;
      outLen: number;
    }

    const corners: Corner[] = [];
    for (let i = 0; i < n; i++) {
      const prev = merged[(i - 1 + n) % n];
      const curr = merged[i];
      const n1x = -prev.dy;
      const n1y = prev.dx;
      const n2x = -curr.dy;
      const n2y = curr.dx;
      // Cross product in screen coords (y down): prev.dx * curr.dy - prev.dy * curr.dx
      // > 0 means right turn (convex corner on CW outer boundary); < 0 means left turn (concave inner corner)
      const cross = prev.dx * curr.dy - prev.dy * curr.dx;
      corners.push({
        x: curr.x1 + inset * (n1x + n2x),
        y: curr.y1 + inset * (n1y + n2y),
        isConvex: cross > 0,
        inDx: prev.dx,
        inDy: prev.dy,
        outDx: curr.dx,
        outDy: curr.dy,
        inLen: prev.len,
        outLen: curr.len,
      });
    }

    // Build smooth rounded path across all corners
    const cmds: string[] = [];
    for (let i = 0; i < n; i++) {
      const c = corners[i];
      const nextC = corners[(i + 1) % n];
      const prevC = corners[(i - 1 + n) % n];

      const segInDist = Math.hypot(c.x - prevC.x, c.y - prevC.y);
      const segOutDist = Math.hypot(nextC.x - c.x, nextC.y - c.y);
      const targetR = c.isConvex ? convexRadius : concaveRadius;
      const r = Math.min(targetR, segInDist * 0.46, segOutDist * 0.46);

      const startX = c.x - c.inDx * r;
      const startY = c.y - c.inDy * r;
      const endX = c.x + c.outDx * r;
      const endY = c.y + c.outDy * r;

      if (i === 0) {
        cmds.push(`M ${startX.toFixed(4)} ${startY.toFixed(4)}`);
      } else {
        cmds.push(`L ${startX.toFixed(4)} ${startY.toFixed(4)}`);
      }
      cmds.push(
        `Q ${c.x.toFixed(4)} ${c.y.toFixed(4)} ${endX.toFixed(4)} ${endY.toFixed(4)}`
      );
    }
    cmds.push('Z');
    subPaths.push(cmds.join(' '));
  }

  return subPaths.join(' ');
}

/**
 * Builds unified physical-piece geometry (continuous outer silhouette, highlight rim,
 * faint internal grooves, and cell-centered printed letters) for one connected piece.
 */
export function buildConnectedPieceGeometry(
  key: string,
  color: PieceColor,
  cells: PieceContourCell[],
  inset = 0.048
): MoldedPieceGeometry {
  const occupied = new Set<string>();
  let minRow = Infinity;
  let maxRow = -Infinity;
  let minCol = Infinity;
  let maxCol = -Infinity;

  for (const c of cells) {
    occupied.add(cellKey(c.row, c.col));
    if (c.row < minRow) minRow = c.row;
    if (c.row > maxRow) maxRow = c.row;
    if (c.col < minCol) minCol = c.col;
    if (c.col > maxCol) maxCol = c.col;
  }

  const outerPath = buildRoundedPolygonSvgPath(cells, inset, 0.24, 0.09);
  const highlightPath = buildRoundedPolygonSvgPath(cells, inset + 0.055, 0.19, 0.07);

  // Faint internal grooves between adjacent cells of the SAME piece
  const grooves: InternalGrooveLine[] = [];
  const grooveTrim = inset + 0.07;

  for (const c of cells) {
    // Shared vertical boundary with right neighbor (c.row, c.col + 1)
    if (occupied.has(cellKey(c.row, c.col + 1))) {
      const topExposed =
        !occupied.has(cellKey(c.row - 1, c.col)) ||
        !occupied.has(cellKey(c.row - 1, c.col + 1));
      const botExposed =
        !occupied.has(cellKey(c.row + 1, c.col)) ||
        !occupied.has(cellKey(c.row + 1, c.col + 1));
      grooves.push({
        x1: c.col + 1,
        y1: c.row + (topExposed ? grooveTrim : 0.02),
        x2: c.col + 1,
        y2: c.row + 1 - (botExposed ? grooveTrim : 0.02),
      });
    }

    // Shared horizontal boundary with bottom neighbor (c.row + 1, c.col)
    if (occupied.has(cellKey(c.row + 1, c.col))) {
      const leftExposed =
        !occupied.has(cellKey(c.row, c.col - 1)) ||
        !occupied.has(cellKey(c.row + 1, c.col - 1));
      const rightExposed =
        !occupied.has(cellKey(c.row, c.col + 1)) ||
        !occupied.has(cellKey(c.row + 1, c.col + 1));
      grooves.push({
        x1: c.col + (leftExposed ? grooveTrim : 0.02),
        y1: c.row + 1,
        x2: c.col + 1 - (rightExposed ? grooveTrim : 0.02),
        y2: c.row + 1,
      });
    }
  }

  const letters: Array<{ x: number; y: number; letter: string }> = [];
  for (const c of cells) {
    if (c.letter && c.letter.trim()) {
      letters.push({
        x: c.col + 0.5,
        y: c.row + 0.5,
        letter: c.letter.trim().toUpperCase(),
      });
    }
  }

  return {
    key,
    color,
    outerPath,
    highlightPath,
    grooves,
    letters,
    bounds: { minRow, maxRow, minCol, maxCol },
  };
}

/**
 * Extracts all molded physical piece & fragment geometries currently on the 8x8 board.
 * Separate placements (different instanceId) NEVER merge, even if adjacent and same color.
 */
export function buildBoardPieceGeometries(board: PieceItBoardGrid): MoldedPieceGeometry[] {
  const byInstance = new Map<string, { color: PieceColor; cells: BoardCell[] }>();

  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      const cell = board[r][c];
      if (!cell) continue;
      const group = byInstance.get(cell.instanceId);
      if (group) {
        group.cells.push(cell);
      } else {
        byInstance.set(cell.instanceId, { color: cell.color, cells: [cell] });
      }
    }
  }

  const geometries: MoldedPieceGeometry[] = [];
  for (const [instanceId, group] of byInstance.entries()) {
    const components = splitIntoConnectedComponents(group.cells);
    components.forEach((comp, idx) => {
      geometries.push(
        buildConnectedPieceGeometry(`${instanceId}_f${idx}`, group.color, comp)
      );
    });
  }

  return geometries;
}
