import { POLYOMINO_SHAPES, rotateTrayPiece } from './shapes.js';
import {
  BoardCell,
  ClearedLineEvent,
  CollectedRackTile,
  PieceColor,
  PieceItBoardGrid,
  PieceItGameState,
  PieceItStageConfig,
  ScriptedTrayPieceSpec,
  TrayPiece,
} from './types.js';

export const PIECEIT_BOARD_SIZE = 8;

const FALLBACK_COLORS: PieceColor[] = ['teal', 'pink', 'lime', 'violet', 'cobalt'];
const EASY_FALLBACK_SHAPES = ['dot_1', 'bar_2h', 'bar_2v', 'bar_3h', 'bar_3v', 'corner_3', 'sq_2x2'];
const MED_FALLBACK_SHAPES = ['dot_1', 'bar_2h', 'bar_3h', 'bar_3v', 'corner_3', 'l_4', 'j_4', 't_4', 'sq_2x2'];
const HARD_FALLBACK_SHAPES = ['bar_2h', 'bar_3h', 'bar_4h', 'corner_3', 'l_4', 'j_4', 't_4', 's_4', 'z_4', 'sq_2x2'];

/**
 * Deterministic 32-bit PRNG (Mulberry32) so stage retries and fallback trays are 100% reproducible.
 */
export function nextDeterministicRandom(state: number): { value: number; nextState: number } {
  const nextState = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(nextState ^ (nextState >>> 15), 1 | nextState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextState };
}

export function createEmptyBoard(size = PIECEIT_BOARD_SIZE): PieceItBoardGrid {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => null));
}

export function getRequiredLetterCounts(answer: string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const ch of answer.trim().toUpperCase()) {
    if (ch >= 'A' && ch <= 'Z') {
      counts[ch] = (counts[ch] ?? 0) + 1;
    }
  }
  return counts;
}

export function getCollectedLetterCounts(rack: CollectedRackTile[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const t of rack) {
    const ch = t.letter.toUpperCase();
    counts[ch] = (counts[ch] ?? 0) + 1;
  }
  return counts;
}

/**
 * Checks whether the rack holds EVERY required letter of `answer`, including exact repeated copies.
 * Rack length alone can NEVER unlock answering (e.g. LEVEL requires 2 Ls, 2 Es, 1 V).
 */
export function isAnswerUnlocked(rack: CollectedRackTile[], answer: string): boolean {
  const needed = getRequiredLetterCounts(answer);
  const have = getCollectedLetterCounts(rack);
  for (const [ch, req] of Object.entries(needed)) {
    if ((have[ch] ?? 0) < req) return false;
  }
  return true;
}

/**
 * Computes any target letters not yet satisfied by (rack + remaining board letters + current tray letters).
 * Used by fallback PRNG tray generation so a player who took an alternate path can never get permanently starved.
 */
function getMissingLettersNotOnBoardOrTray(
  board: PieceItBoardGrid,
  rack: CollectedRackTile[],
  tray: Array<TrayPiece | null>,
  answer: string
): string[] {
  const needed = getRequiredLetterCounts(answer);
  const available = getCollectedLetterCounts(rack);

  for (const row of board) {
    for (const cell of row) {
      if (cell?.letter) {
        const ch = cell.letter.toUpperCase();
        available[ch] = (available[ch] ?? 0) + 1;
      }
    }
  }
  for (const p of tray) {
    if (!p) continue;
    for (const c of p.cells) {
      if (c.letter) {
        const ch = c.letter.toUpperCase();
        available[ch] = (available[ch] ?? 0) + 1;
      }
    }
  }

  const missing: string[] = [];
  for (const [ch, req] of Object.entries(needed)) {
    const deficit = req - (available[ch] ?? 0);
    for (let i = 0; i < deficit; i++) missing.push(ch);
  }
  return missing;
}

export function canPlacePieceAt(
  board: PieceItBoardGrid,
  piece: TrayPiece,
  anchorRow: number,
  anchorCol: number
): boolean {
  const size = board.length;
  for (const c of piece.cells) {
    const r = anchorRow + c.dr;
    const col = anchorCol + c.dc;
    if (r < 0 || r >= size || col < 0 || col >= size) return false;
    if (board[r][col] !== null) return false;
  }
  return true;
}

/**
 * Returns which rows and columns WOULD complete simultaneously if `piece` were placed at (anchorRow, anchorCol).
 * Used for live placement glow previews on the board.
 */
export function previewCompletedLines(
  board: PieceItBoardGrid,
  piece: TrayPiece,
  anchorRow: number,
  anchorCol: number
): { valid: boolean; rows: number[]; cols: number[] } {
  if (!canPlacePieceAt(board, piece, anchorRow, anchorCol)) {
    return { valid: false, rows: [], cols: [] };
  }

  const size = board.length;
  const placedSet = new Set(piece.cells.map((c) => `${anchorRow + c.dr},${anchorCol + c.dc}`));
  const rows: number[] = [];
  const cols: number[] = [];

  for (let r = 0; r < size; r++) {
    let full = true;
    for (let c = 0; c < size; c++) {
      if (!board[r][c] && !placedSet.has(`${r},${c}`)) {
        full = false;
        break;
      }
    }
    if (full) rows.push(r);
  }

  for (let c = 0; c < size; c++) {
    let full = true;
    for (let r = 0; r < size; r++) {
      if (!board[r][c] && !placedSet.has(`${r},${c}`)) {
        full = false;
        break;
      }
    }
    if (full) cols.push(c);
  }

  return { valid: true, rows, cols };
}

/**
 * Checks if `piece` fits anywhere on `board` in ANY of its 4 90-degree rotations.
 */
export function canPieceFitInAnyRotation(
  board: PieceItBoardGrid,
  piece: TrayPiece
): boolean {
  const size = board.length;
  let candidate = piece;
  for (let rot = 0; rot < 4; rot++) {
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (canPlacePieceAt(board, candidate, r, c)) {
          return true;
        }
      }
    }
    candidate = rotateTrayPiece(candidate, 1);
  }
  return false;
}

export function canAnyTrayPieceFit(
  board: PieceItBoardGrid,
  tray: Array<TrayPiece | null>
): boolean {
  for (const p of tray) {
    if (p && canPieceFitInAnyRotation(board, p)) {
      return true;
    }
  }
  return false;
}

function buildTrayPieceFromSpec(
  id: string,
  spec: ScriptedTrayPieceSpec
): TrayPiece {
  const shape = POLYOMINO_SHAPES[spec.shapeId] ?? POLYOMINO_SHAPES.dot_1;
  return {
    id,
    shapeId: shape.shapeId,
    color: spec.color,
    rotation: 0,
    cells: shape.cells.map((c, idx) => ({
      dr: c.dr,
      dc: c.dc,
      letter: spec.lettersByCellIndex?.[idx]?.toUpperCase() ?? null,
    })),
  };
}

function generateNextTray(
  stage: PieceItStageConfig,
  board: PieceItBoardGrid,
  rack: CollectedRackTile[],
  scriptedIdx: number,
  startInstanceSeq: number,
  rngStateIn: number
): {
  tray: [TrayPiece, TrayPiece, TrayPiece];
  nextScriptedIdx: number;
  nextInstanceSeq: number;
  nextRngState: number;
} {
  let seq = startInstanceSeq;
  if (scriptedIdx < stage.scriptedTrays.length) {
    const specs = stage.scriptedTrays[scriptedIdx];
    return {
      tray: [
        buildTrayPieceFromSpec(`tp_${seq++}`, specs[0]),
        buildTrayPieceFromSpec(`tp_${seq++}`, specs[1]),
        buildTrayPieceFromSpec(`tp_${seq++}`, specs[2]),
      ],
      nextScriptedIdx: scriptedIdx + 1,
      nextInstanceSeq: seq,
      nextRngState: rngStateIn,
    };
  }

  // Deterministic fallback PRNG tray generation
  let rng = rngStateIn;
  const pool =
    stage.difficulty === 'easy'
      ? EASY_FALLBACK_SHAPES
      : stage.difficulty === 'medium'
        ? MED_FALLBACK_SHAPES
        : HARD_FALLBACK_SHAPES;

  const missingLetters = getMissingLettersNotOnBoardOrTray(board, rack, [], stage.answer);
  const built: TrayPiece[] = [];

  for (let i = 0; i < 3; i++) {
    // Guarantee slot 0 is always a forgiving small piece (1x1 or 1x2) if board is crowded (>42 cells)
    let occupiedCount = 0;
    for (const row of board) for (const cell of row) if (cell) occupiedCount++;

    let shapeId: string;
    if (i === 0 && occupiedCount >= 42) {
      shapeId = 'dot_1';
    } else {
      const r1 = nextDeterministicRandom(rng);
      rng = r1.nextState;
      shapeId = pool[Math.floor(r1.value * pool.length)];
    }

    const r2 = nextDeterministicRandom(rng);
    rng = r2.nextState;
    const color = FALLBACK_COLORS[Math.floor(r2.value * FALLBACK_COLORS.length)];
    const shape = POLYOMINO_SHAPES[shapeId] ?? POLYOMINO_SHAPES.dot_1;

    let attachedLetter: string | null = null;
    let attachIdx = shape.cells.length - 1;
    if (i < missingLetters.length) {
      attachedLetter = missingLetters[i];
    } else if (rack.length < stage.answer.length + 5 && stage.decoysPool.length > 0) {
      const r3 = nextDeterministicRandom(rng);
      rng = r3.nextState;
      if (r3.value < 0.35) {
        const r4 = nextDeterministicRandom(rng);
        rng = r4.nextState;
        attachedLetter = stage.decoysPool[Math.floor(r4.value * stage.decoysPool.length)];
        const r5 = nextDeterministicRandom(rng);
        rng = r5.nextState;
        attachIdx = Math.floor(r5.value * shape.cells.length);
      }
    }

    built.push(
      buildTrayPieceFromSpec(`tp_${seq++}`, {
        shapeId,
        color,
        lettersByCellIndex: attachedLetter ? { [attachIdx]: attachedLetter } : undefined,
      })
    );
  }

  return {
    tray: [built[0], built[1], built[2]],
    nextScriptedIdx: scriptedIdx,
    nextInstanceSeq: seq,
    nextRngState: rng,
  };
}

/**
 * Ensures the rack is jumbled when answering begins (never accidentally spelling the target word
 * as a contiguous substring in reading order), while keeping already-jumbled racks stable
 * (preserving Stage 1's exact H, R, O, E, C acceptance layout).
 */
export function ensureJumbledRackForAnswering(
  rack: CollectedRackTile[],
  answer: string,
  seed: number
): CollectedRackTile[] {
  if (rack.length <= 1) return rack;
  const target = answer.trim().toUpperCase();
  const joined = rack.map((t) => t.letter.toUpperCase()).join('');
  if (!joined.includes(target)) {
    return rack;
  }

  // Deterministically shuffle until target is no longer a contiguous in-order substring
  let rng = seed ^ 0x9e3779b9;
  let candidate = [...rack];
  for (let attempt = 0; attempt < 16; attempt++) {
    candidate = [...candidate];
    for (let i = candidate.length - 1; i > 0; i--) {
      const step = nextDeterministicRandom(rng);
      rng = step.nextState;
      const j = Math.floor(step.value * (i + 1));
      const tmp = candidate[i];
      candidate[i] = candidate[j];
      candidate[j] = tmp;
    }
    const candStr = candidate.map((t) => t.letter.toUpperCase()).join('');
    if (!candStr.includes(target)) {
      return candidate;
    }
  }
  return candidate.reverse();
}

export function createPieceItGameState(stage: PieceItStageConfig): PieceItGameState {
  const board = createEmptyBoard(PIECEIT_BOARD_SIZE);
  for (const initPiece of stage.initialPieces) {
    for (const c of initPiece.cells) {
      if (
        c.row >= 0 &&
        c.row < PIECEIT_BOARD_SIZE &&
        c.col >= 0 &&
        c.col < PIECEIT_BOARD_SIZE
      ) {
        board[c.row][c.col] = {
          row: c.row,
          col: c.col,
          instanceId: initPiece.instanceId,
          color: initPiece.color,
          letter: c.letter ? c.letter.toUpperCase() : null,
        };
      }
    }
  }

  const initialTrayGen = generateNextTray(stage, board, [], 0, 100, stage.seed);

  return {
    sessionId: `pi7_${stage.stageNumber}_${Date.now()}`,
    stage,
    board,
    tray: initialTrayGen.tray,
    rack: [],
    answerSlots: Array.from({ length: stage.answer.length }, () => null),
    phase: 'placing',
    piecesPlaced: 0,
    linesCleared: 0,
    traysRefilled: 0,
    wrongGuesses: 0,
    score: 0,
    starsEarned: 0,
    nextInstanceSeq: initialTrayGen.nextInstanceSeq,
    nextTileSeq: 1,
    nextScriptedTrayIndex: initialTrayGen.nextScriptedIdx,
    rngState: initialTrayGen.nextRngState,
  };
}

export function rotateTraySlotInState(
  state: PieceItGameState,
  trayIndex: 0 | 1 | 2,
  stepsCW = 1
): PieceItGameState {
  if (state.phase !== 'placing') return state;
  const piece = state.tray[trayIndex];
  if (!piece) return state;

  const nextTray: [TrayPiece | null, TrayPiece | null, TrayPiece | null] = [...state.tray];
  nextTray[trayIndex] = rotateTrayPiece(piece, stepsCW);
  return {
    ...state,
    tray: nextTray,
  };
}

export interface PlacePieceResult {
  accepted: boolean;
  reason?: string;
  state: PieceItGameState;
  clearEvent?: ClearedLineEvent;
}

/**
 * Places the selected tray piece on the 8x8 board:
 * - Rejects out-of-bounds or overlapping placements leaving board & tray intact.
 * - Simultaneously clears all completed rows and columns (deduplicating intersections!).
 * - Collects letters ONLY from cleared cells into the mixed rack.
 * - Checks answer unlock BEFORE checking deadlock loss.
 * - Refills tray only after all 3 tray pieces have been placed.
 */
export function placeTrayPieceOnBoard(
  state: PieceItGameState,
  trayIndex: 0 | 1 | 2,
  anchorRow: number,
  anchorCol: number,
  overridePiece?: TrayPiece
): PlacePieceResult {
  if (state.phase !== 'placing') {
    return { accepted: false, reason: 'Piece placement is paused.', state };
  }

  const slotPiece = state.tray[trayIndex];
  if (!slotPiece) {
    return { accepted: false, reason: 'Selected tray slot is empty.', state };
  }

  const piece = overridePiece && overridePiece.id === slotPiece.id ? overridePiece : slotPiece;

  if (!canPlacePieceAt(state.board, piece, anchorRow, anchorCol)) {
    return { accepted: false, reason: 'Piece cannot be placed there.', state };
  }

  let nextInstanceSeq = state.nextInstanceSeq;
  const placedInstanceId = `placed_${nextInstanceSeq++}`;
  const nextBoard: PieceItBoardGrid = state.board.map((row) =>
    row.map((cell) => (cell ? { ...cell } : null))
  );

  for (const c of piece.cells) {
    const r = anchorRow + c.dr;
    const col = anchorCol + c.dc;
    nextBoard[r][col] = {
      row: r,
      col,
      instanceId: placedInstanceId,
      color: piece.color,
      letter: c.letter ? c.letter.toUpperCase() : null,
    };
  }

  // Simultaneous full-row and full-column detection
  const size = nextBoard.length;
  const clearedRows: number[] = [];
  const clearedCols: number[] = [];

  for (let r = 0; r < size; r++) {
    if (nextBoard[r].every((cell) => cell !== null)) {
      clearedRows.push(r);
    }
  }
  for (let c = 0; c < size; c++) {
    let full = true;
    for (let r = 0; r < size; r++) {
      if (nextBoard[r][c] === null) {
        full = false;
        break;
      }
    }
    if (full) clearedCols.push(c);
  }

  // Deduplicate cleared coordinates (intersections collected strictly ONCE!)
  const clearedKeySet = new Set<string>();
  const clearedOrderedCoords: Array<{ row: number; col: number }> = [];

  for (const r of clearedRows) {
    for (let c = 0; c < size; c++) {
      const k = `${r},${c}`;
      if (!clearedKeySet.has(k)) {
        clearedKeySet.add(k);
        clearedOrderedCoords.push({ row: r, col: c });
      }
    }
  }
  for (const c of clearedCols) {
    for (let r = 0; r < size; r++) {
      const k = `${r},${c}`;
      if (!clearedKeySet.has(k)) {
        clearedKeySet.add(k);
        clearedOrderedCoords.push({ row: r, col: c });
      }
    }
  }

  const clearedCells: ClearedLineEvent['clearedCells'] = [];
  const newlyCollected: CollectedRackTile[] = [];
  let nextTileSeq = state.nextTileSeq;
  const nextPiecesPlaced = state.piecesPlaced + 1;

  for (const coord of clearedOrderedCoords) {
    const cell = nextBoard[coord.row][coord.col]!;
    clearedCells.push({
      row: coord.row,
      col: coord.col,
      letter: cell.letter,
      color: cell.color,
    });
    if (cell.letter) {
      newlyCollected.push({
        id: `rk_${nextTileSeq++}`,
        letter: cell.letter,
        collectedAtTurn: nextPiecesPlaced,
      });
    }
    // Remove ONLY cleared cells; surviving fragments of cut pieces remain intact!
    nextBoard[coord.row][coord.col] = null;
  }

  let nextRack = [...state.rack, ...newlyCollected];
  const linesJustCleared = clearedRows.length + clearedCols.length;
  const placementPoints = piece.cells.length * 10;
  const lineBonus =
    linesJustCleared > 0 ? linesJustCleared * 120 + (linesJustCleared - 1) * 80 : 0;
  const letterBonus = newlyCollected.length * 40;
  const nextScore = state.score + placementPoints + lineBonus + letterBonus;

  let nextTray: [TrayPiece | null, TrayPiece | null, TrayPiece | null] = [...state.tray];
  nextTray[trayIndex] = null;

  let nextScriptedIdx = state.nextScriptedTrayIndex;
  let nextRng = state.rngState;
  let nextTraysRefilled = state.traysRefilled;

  // Rule 5 & 6: Check answer unlock BEFORE checking tray refill / deadlock loss!
  const unlockedNow = isAnswerUnlocked(nextRack, state.stage.answer);

  if (unlockedNow) {
    nextRack = ensureJumbledRackForAnswering(nextRack, state.stage.answer, state.stage.seed);
    const nextState: PieceItGameState = {
      ...state,
      board: nextBoard,
      tray: nextTray,
      rack: nextRack,
      answerSlots: Array.from({ length: state.stage.answer.length }, () => null),
      phase: 'answering',
      piecesPlaced: nextPiecesPlaced,
      linesCleared: state.linesCleared + linesJustCleared,
      traysRefilled: nextTraysRefilled,
      score: nextScore,
      nextInstanceSeq,
      nextTileSeq,
      nextScriptedTrayIndex: nextScriptedIdx,
      rngState: nextRng,
    };

    return {
      accepted: true,
      state: nextState,
      clearEvent: {
        clearedRows,
        clearedCols,
        clearedCells,
        collectedTiles: newlyCollected,
        unlockedAnswerNow: true,
      },
    };
  }

  // Refill tray only when all 3 pieces have been used
  if (nextTray.every((p) => p === null)) {
    const refilled = generateNextTray(
      state.stage,
      nextBoard,
      nextRack,
      nextScriptedIdx,
      nextInstanceSeq,
      nextRng
    );
    nextTray = refilled.tray;
    nextScriptedIdx = refilled.nextScriptedIdx;
    nextInstanceSeq = refilled.nextInstanceSeq;
    nextRng = refilled.nextRngState;
    nextTraysRefilled += 1;
  }

  // Check if any remaining tray piece fits in any rotation
  const hasLegalMove = canAnyTrayPieceFit(nextBoard, nextTray);

  const nextState: PieceItGameState = {
    ...state,
    board: nextBoard,
    tray: nextTray,
    rack: nextRack,
    phase: hasLegalMove ? 'placing' : 'stuck',
    piecesPlaced: nextPiecesPlaced,
    linesCleared: state.linesCleared + linesJustCleared,
    traysRefilled: nextTraysRefilled,
    score: nextScore,
    nextInstanceSeq,
    nextTileSeq,
    nextScriptedTrayIndex: nextScriptedIdx,
    rngState: nextRng,
  };

  return {
    accepted: true,
    state: nextState,
    clearEvent: {
      clearedRows,
      clearedCols,
      clearedCells,
      collectedTiles: newlyCollected,
      unlockedAnswerNow: false,
    },
  };
}

// ==================== ANSWERING PHASE HELPERS ====================

export function tapRackTileToSlot(
  state: PieceItGameState,
  rackTileId: string
): PieceItGameState {
  if (state.phase !== 'answering') return state;
  if (!state.rack.some((t) => t.id === rackTileId)) return state;

  // If already placed in a slot, tapping it in rack removes it from that slot
  const existingIdx = state.answerSlots.indexOf(rackTileId);
  if (existingIdx >= 0) {
    const nextSlots = [...state.answerSlots];
    nextSlots[existingIdx] = null;
    return { ...state, answerSlots: nextSlots };
  }

  const emptyIdx = state.answerSlots.indexOf(null);
  if (emptyIdx < 0) return state;

  const nextSlots = [...state.answerSlots];
  nextSlots[emptyIdx] = rackTileId;
  return { ...state, answerSlots: nextSlots };
}

export function removeSlotTile(
  state: PieceItGameState,
  slotIndex: number
): PieceItGameState {
  if (state.phase !== 'answering') return state;
  if (slotIndex < 0 || slotIndex >= state.answerSlots.length) return state;
  if (state.answerSlots[slotIndex] === null) return state;

  const nextSlots = [...state.answerSlots];
  nextSlots[slotIndex] = null;
  return { ...state, answerSlots: nextSlots };
}

export function swapAnswerSlots(
  state: PieceItGameState,
  slotA: number,
  slotB: number
): PieceItGameState {
  if (state.phase !== 'answering') return state;
  if (
    slotA < 0 ||
    slotA >= state.answerSlots.length ||
    slotB < 0 ||
    slotB >= state.answerSlots.length ||
    slotA === slotB
  ) {
    return state;
  }
  const nextSlots = [...state.answerSlots];
  const tmp = nextSlots[slotA];
  nextSlots[slotA] = nextSlots[slotB];
  nextSlots[slotB] = tmp;
  return { ...state, answerSlots: nextSlots };
}

export function clearAllAnswerSlots(state: PieceItGameState): PieceItGameState {
  if (state.phase !== 'answering') return state;
  return {
    ...state,
    answerSlots: state.answerSlots.map(() => null),
  };
}

export function shuffleRackTiles(state: PieceItGameState): PieceItGameState {
  if (state.phase !== 'answering' || state.rack.length <= 1) return state;
  let rng = state.rngState;
  const nextRack = [...state.rack];
  for (let i = nextRack.length - 1; i > 0; i--) {
    const step = nextDeterministicRandom(rng);
    rng = step.nextState;
    const j = Math.floor(step.value * (i + 1));
    const tmp = nextRack[i];
    nextRack[i] = nextRack[j];
    nextRack[j] = tmp;
  }
  return { ...state, rack: nextRack, rngState: rng };
}

export function getAssembledAnswerWord(state: PieceItGameState): string {
  const byId = new Map(state.rack.map((t) => [t.id, t.letter]));
  let out = '';
  for (const id of state.answerSlots) {
    if (!id) return '';
    const ch = byId.get(id);
    if (!ch) return '';
    out += ch;
  }
  return out.toUpperCase();
}

export function computePieceItStars(
  stage: PieceItStageConfig,
  piecesPlaced: number,
  wrongGuesses: number
): number {
  if (wrongGuesses === 0 && piecesPlaced <= stage.parPiecesPlaced + 2) {
    return 3;
  }
  if (wrongGuesses <= 1 && piecesPlaced <= stage.parPiecesPlaced + 6) {
    return 2;
  }
  return 1;
}

export interface SubmitAnswerResult {
  correct: boolean;
  submittedWord: string;
  message: string;
  state: PieceItGameState;
}

/**
 * Evaluates the player's arranged answer slots against the stage's hidden word.
 * A wrong guess keeps the rack & tiles available for another try!
 */
export function submitPieceItAnswer(state: PieceItGameState): SubmitAnswerResult {
  if (state.phase !== 'answering') {
    return {
      correct: false,
      submittedWord: '',
      message: 'Collect all missing letters first.',
      state,
    };
  }

  if (state.answerSlots.some((s) => s === null)) {
    return {
      correct: false,
      submittedWord: '',
      message: `Fill all ${state.stage.answer.length} slots to submit.`,
      state,
    };
  }

  const word = getAssembledAnswerWord(state);
  const target = state.stage.answer.trim().toUpperCase();

  if (word !== target) {
    const nextState: PieceItGameState = {
      ...state,
      wrongGuesses: state.wrongGuesses + 1,
    };
    return {
      correct: false,
      submittedWord: word,
      message: `"${word}" doesn't match the clue — try rearranging!`,
      state: nextState,
    };
  }

  const stars = computePieceItStars(state.stage, state.piecesPlaced, state.wrongGuesses);
  const solveBonus =
    target.length * 150 + (state.wrongGuesses === 0 ? 250 : 100);
  const finalScore = state.score + solveBonus;

  const wonState: PieceItGameState = {
    ...state,
    phase: 'won',
    score: finalScore,
    starsEarned: stars,
  };

  return {
    correct: true,
    submittedWord: word,
    message: `Solved! ${target}`,
    state: wonState,
  };
}
