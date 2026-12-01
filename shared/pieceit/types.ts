export type PieceItDifficulty = 'easy' | 'medium' | 'hard';

export type PieceColor = 'teal' | 'pink' | 'lime' | 'violet' | 'amber' | 'cobalt';

export interface PieceCellOffset {
  dr: number;
  dc: number;
  letter?: string | null;
}

export interface PolyominoShapeDef {
  shapeId: string;
  cells: Array<{ dr: number; dc: number }>;
}

export interface TrayPiece {
  id: string;
  shapeId: string;
  color: PieceColor;
  /** Current 90-degree clockwise rotation steps (0, 1, 2, or 3). */
  rotation: number;
  /** Normalized cell offsets in current rotation (min dr = 0, min dc = 0), preserving attached letters. */
  cells: PieceCellOffset[];
}

export interface BoardCell {
  row: number;
  col: number;
  /** Unique identifier of the placed piece instance so separate same-color pieces keep distinct boundaries. */
  instanceId: string;
  color: PieceColor;
  letter: string | null;
}

export type PieceItBoardGrid = Array<Array<BoardCell | null>>;

export interface CollectedRackTile {
  id: string;
  letter: string;
  collectedAtTurn: number;
}

export interface VerifiedPlacementStep {
  trayIndex: 0 | 1 | 2;
  rotations: number;
  row: number;
  col: number;
}

export interface InitialPlacedPieceSpec {
  instanceId: string;
  color: PieceColor;
  cells: Array<{ row: number; col: number; letter?: string | null }>;
}

export interface ScriptedTrayPieceSpec {
  shapeId: string;
  color: PieceColor;
  /** Optional map of cell index (in base unrotated shape) -> uppercase letter */
  lettersByCellIndex?: Record<number, string>;
}

export interface PieceItStageConfig {
  stageNumber: number;
  id: string;
  title: string;
  difficulty: PieceItDifficulty;
  difficultyLabel: string;
  answer: string;
  clue: string;
  seed: number;
  parPiecesPlaced: number;
  rewardCoins: number;
  initialPieces: InitialPlacedPieceSpec[];
  scriptedTrays: Array<[ScriptedTrayPieceSpec, ScriptedTrayPieceSpec, ScriptedTrayPieceSpec]>;
  decoysPool: string[];
  verifiedMoves: VerifiedPlacementStep[];
}

export type PieceItPhase = 'placing' | 'answering' | 'won' | 'stuck';

export interface ClearedLineEvent {
  clearedRows: number[];
  clearedCols: number[];
  clearedCells: Array<{ row: number; col: number; letter: string | null; color: PieceColor }>;
  collectedTiles: CollectedRackTile[];
  unlockedAnswerNow: boolean;
}

export interface PieceItGameState {
  sessionId: string;
  stage: PieceItStageConfig;
  board: PieceItBoardGrid;
  tray: [TrayPiece | null, TrayPiece | null, TrayPiece | null];
  rack: CollectedRackTile[];
  /** Stores CollectedRackTile.id for each slot of `stage.answer` during answering/won phases. */
  answerSlots: Array<string | null>;
  phase: PieceItPhase;
  piecesPlaced: number;
  linesCleared: number;
  traysRefilled: number;
  wrongGuesses: number;
  score: number;
  starsEarned: number;
  nextInstanceSeq: number;
  nextTileSeq: number;
  nextScriptedTrayIndex: number;
  rngState: number;
}

export interface PieceItStageProgressRecord {
  stageNumber: number;
  completed: boolean;
  bestScore: number;
  bestStars: number;
  fewestPiecesPlaced: number | null;
  attempts: number;
  completedAtMs: number | null;
}

export interface PieceItProgressionState {
  playerId: string;
  /** Highest sequential unlocked stage in each difficulty band (Easy starts at 1, Medium at 11, Hard at 21). */
  unlockedUpToByDifficulty: Record<PieceItDifficulty, number>;
  lastSelectedDifficulty: PieceItDifficulty;
  totalScore: number;
  completedStagesCount: number;
  stages: Record<number, PieceItStageProgressRecord>;
  updatedAtMs: number;
}

export interface PieceItStageResultPayload {
  stageNumber: number;
  completed: boolean;
  score: number;
  stars: number;
  piecesPlaced: number;
  linesCleared: number;
  wrongGuesses: number;
}
