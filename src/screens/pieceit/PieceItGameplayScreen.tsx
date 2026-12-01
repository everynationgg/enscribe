import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Crown,
  Delete,
  HelpCircle,
  Lock,
  RotateCcw,
  RotateCw,
  Shuffle,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  buildBoardPieceGeometries,
  buildConnectedPieceGeometry,
} from '../../../shared/pieceit/contour';
import {
  clearAllAnswerSlots,
  createPieceItGameState,
  PIECEIT_BOARD_SIZE,
  placeTrayPieceOnBoard,
  previewCompletedLines,
  removeSlotTile,
  rotateTraySlotInState,
  shuffleRackTiles,
  submitPieceItAnswer,
  swapAnswerSlots,
  tapRackTileToSlot,
} from '../../../shared/pieceit/engine';
import { getPieceDimensions } from '../../../shared/pieceit/shapes';
import {
  getPieceItStage,
  PIECEIT_STAGES,
  PIECEIT_TOTAL_STAGES,
} from '../../../shared/pieceit/stagesCatalog';
import {
  PieceItGameState,
  PieceItProgressionState,
  PieceItStageResultPayload,
} from '../../../shared/pieceit/types';
import {
  MoldedGeometrySvgGroup,
  PieceGradientDefs,
  StandaloneMoldedPiece,
} from '../../games/pieceit/MoldedPieceSvg';
import {
  crushItSfx,
  isSfxMuted,
  setSfxMuted,
  subscribeSfxMute,
} from '../../services/soundEffects';

interface PieceItGameplayScreenProps {
  stageNumber: number;
  progression: PieceItProgressionState;
  onBackToStages: () => void;
  onSelectStage: (stageNumber: number) => void;
  onRecordStageResult: (payload: PieceItStageResultPayload) => void;
}

interface HoverPlacementPreview {
  anchorRow: number;
  anchorCol: number;
  valid: boolean;
  clearingRows: number[];
  clearingCols: number[];
}

interface DragState {
  trayIndex: 0 | 1 | 2;
  pointerId: number;
  isTouch: boolean;
  startX: number;
  startY: number;
  clientX: number;
  clientY: number;
  movedBeyondTap: boolean;
}

export const PieceItGameplayScreen: React.FC<PieceItGameplayScreenProps> = ({
  stageNumber,
  progression,
  onBackToStages,
  onSelectStage,
  onRecordStageResult,
}) => {
  const boardSvgGradId = useId().replace(/:/g, '');
  const stageConfig = useMemo(
    () => getPieceItStage(stageNumber) ?? PIECEIT_STAGES[0],
    [stageNumber]
  );

  const [gameState, setGameState] = useState<PieceItGameState>(() =>
    createPieceItGameState(stageConfig)
  );
  const [selectedTrayIdx, setSelectedTrayIdx] = useState<0 | 1 | 2 | null>(null);
  const [hoverPreview, setHoverPreview] = useState<HoverPlacementPreview | null>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [boardCellPx, setBoardCellPx] = useState(44);
  const [invalidBoardPulse, setInvalidBoardPulse] = useState(false);

  // Golden line-clear beam animation state
  const [activeClearLines, setActiveClearLines] = useState<{
    id: string;
    rows: number[];
    cols: number[];
  } | null>(null);

  // Answering UX states
  const [selectedSlotForSwap, setSelectedSlotForSwap] = useState<number | null>(null);
  const [wrongGuessMessage, setWrongGuessMessage] = useState<string | null>(null);
  const [wrongGuessShake, setWrongGuessShake] = useState(false);

  // Modals & audio
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showOutcomeModal, setShowOutcomeModal] = useState(false);
  const [muted, setMuted] = useState<boolean>(() => isSfxMuted());

  const boardFrameRef = useRef<HTMLDivElement | null>(null);
  const recordedSessionRef = useRef<string | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const t of timersRef.current) window.clearTimeout(t);
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => subscribeSfxMute(setMuted), []);

  const resetStage = useCallback(
    (targetStage = stageConfig) => {
      clearTimers();
      const fresh = createPieceItGameState(targetStage);
      recordedSessionRef.current = null;
      setGameState(fresh);
      setSelectedTrayIdx(null);
      setHoverPreview(null);
      setDragState(null);
      setActiveClearLines(null);
      setSelectedSlotForSwap(null);
      setWrongGuessMessage(null);
      setWrongGuessShake(false);
      setShowOutcomeModal(false);
    },
    [clearTimers, stageConfig]
  );

  useEffect(() => {
    resetStage(stageConfig);
    return () => clearTimers();
  }, [stageConfig, resetStage, clearTimers]);

  // Clear selection if the selected slot was consumed or placement ended
  useEffect(() => {
    if (gameState.phase !== 'placing') {
      setSelectedTrayIdx(null);
      setHoverPreview(null);
      return;
    }
    if (selectedTrayIdx !== null && gameState.tray[selectedTrayIdx] === null) {
      setSelectedTrayIdx(null);
      setHoverPreview(null);
    }
  }, [gameState.phase, gameState.tray, selectedTrayIdx]);

  // Measure board cell pixel size for accurate floating drag ghost scaling
  useEffect(() => {
    const el = boardFrameRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        setBoardCellPx((rect.width - 12) / PIECEIT_BOARD_SIZE);
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const activePiece =
    selectedTrayIdx !== null ? gameState.tray[selectedTrayIdx] : null;

  // Compute anchor cell on 8x8 board from pointer clientX/clientY
  const computeAnchorFromPoint = useCallback(
    (
      clientX: number,
      clientY: number,
      pieceCells: Array<{ dr: number; dc: number }>,
      centerPiece = false
    ): { row: number; col: number } | null => {
      const el = boardFrameRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      const pad = 6;
      const gridW = rect.width - pad * 2;
      const gridH = rect.height - pad * 2;
      if (gridW <= 0 || gridH <= 0) return null;

      const rx = clientX - (rect.left + pad);
      const ry = clientY - (rect.top + pad);
      const cellW = gridW / PIECEIT_BOARD_SIZE;
      const cellH = gridH / PIECEIT_BOARD_SIZE;

      // Reject if pointer is well outside the board
      if (
        rx < -cellW * 0.6 ||
        ry < -cellH * 0.6 ||
        rx > gridW + cellW * 0.6 ||
        ry > gridH + cellH * 0.6
      ) {
        return null;
      }

      const dims = getPieceDimensions(pieceCells);
      let anchorCol: number;
      let anchorRow: number;

      if (centerPiece) {
        anchorCol = Math.round(rx / cellW - dims.cols / 2);
        anchorRow = Math.round(ry / cellH - dims.rows / 2);
      } else {
        anchorCol = Math.floor(rx / cellW);
        anchorRow = Math.floor(ry / cellH);
        // Clamp slightly near right/bottom edge so tapping the rightmost cell of a 1x2 bar can still preview cleanly
        if (anchorCol + dims.cols > PIECEIT_BOARD_SIZE) {
          anchorCol = Math.max(0, PIECEIT_BOARD_SIZE - dims.cols);
        }
        if (anchorRow + dims.rows > PIECEIT_BOARD_SIZE) {
          anchorRow = Math.max(0, PIECEIT_BOARD_SIZE - dims.rows);
        }
      }

      if (
        anchorRow < 0 ||
        anchorCol < 0 ||
        anchorRow + dims.rows > PIECEIT_BOARD_SIZE ||
        anchorCol + dims.cols > PIECEIT_BOARD_SIZE
      ) {
        return null;
      }

      return { row: anchorRow, col: anchorCol };
    },
    []
  );

  const commitPlacement = useCallback(
    (trayIdx: 0 | 1 | 2, anchorRow: number, anchorCol: number) => {
      const res = placeTrayPieceOnBoard(gameState, trayIdx, anchorRow, anchorCol);
      if (!res.accepted) {
        crushItSfx.wordInvalid();
        setInvalidBoardPulse(true);
        schedule(() => setInvalidBoardPulse(false), 300);
        return;
      }

      setHoverPreview(null);
      setGameState(res.state);

      const ev = res.clearEvent;
      if (ev && (ev.clearedRows.length > 0 || ev.clearedCols.length > 0)) {
        setActiveClearLines({
          id: `clr_${Date.now()}`,
          rows: ev.clearedRows,
          cols: ev.clearedCols,
        });
        crushItSfx.wordValid(3 + ev.clearedRows.length + ev.clearedCols.length);
        if (ev.unlockedAnswerNow) {
          schedule(() => crushItSfx.objectiveComplete(), 160);
        }
        schedule(() => setActiveClearLines(null), 500);
      } else {
        crushItSfx.tileSelect(2);
      }

      if (res.state.phase === 'stuck') {
        schedule(() => {
          if (recordedSessionRef.current !== res.state.sessionId) {
            recordedSessionRef.current = res.state.sessionId;
            onRecordStageResult({
              stageNumber: res.state.stage.stageNumber,
              completed: false,
              score: res.state.score,
              stars: 0,
              piecesPlaced: res.state.piecesPlaced,
              linesCleared: res.state.linesCleared,
              wrongGuesses: res.state.wrongGuesses,
            });
          }
          crushItSfx.stageLose();
          setShowOutcomeModal(true);
        }, 420);
      }
    },
    [gameState, onRecordStageResult, schedule]
  );

  const handleRotateSelected = useCallback(
    (targetIdx?: 0 | 1 | 2) => {
      const idx = targetIdx ?? selectedTrayIdx;
      if (idx === null || gameState.phase !== 'placing' || !gameState.tray[idx]) return;
      setGameState((prev) => rotateTraySlotInState(prev, idx, 1));
      setHoverPreview(null);
      crushItSfx.tileSelect(1);
    },
    [gameState.phase, gameState.tray, selectedTrayIdx]
  );

  // Tray slot pointer handlers: supports BOTH tap-to-select/rotate AND press-and-drag onto board!
  const handleTraySlotPointerDown = (
    trayIdx: 0 | 1 | 2,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    if (gameState.phase !== 'placing') return;
    const piece = gameState.tray[trayIdx];
    if (!piece) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    setDragState({
      trayIndex: trayIdx,
      pointerId: e.pointerId,
      isTouch: e.pointerType === 'touch',
      startX: e.clientX,
      startY: e.clientY,
      clientX: e.clientX,
      clientY: e.clientY,
      movedBeyondTap: false,
    });
  };

  const handleTraySlotPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState || dragState.pointerId !== e.pointerId) return;
    const piece = gameState.tray[dragState.trayIndex];
    if (!piece) return;

    const dist = Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY);
    const moved = dragState.movedBeyondTap || dist > 9;
    const liftY = dragState.isTouch ? -54 : 0;

    setDragState((prev) =>
      prev
        ? {
            ...prev,
            clientX: e.clientX,
            clientY: e.clientY,
            movedBeyondTap: moved,
          }
        : null
    );

    if (moved) {
      if (selectedTrayIdx !== dragState.trayIndex) {
        setSelectedTrayIdx(dragState.trayIndex);
      }
      const anchor = computeAnchorFromPoint(
        e.clientX,
        e.clientY + liftY,
        piece.cells,
        true
      );
      if (anchor) {
        const linePrev = previewCompletedLines(
          gameState.board,
          piece,
          anchor.row,
          anchor.col
        );
        setHoverPreview({
          anchorRow: anchor.row,
          anchorCol: anchor.col,
          valid: linePrev.valid,
          clearingRows: linePrev.rows,
          clearingCols: linePrev.cols,
        });
      } else {
        setHoverPreview(null);
      }
    }
  };

  const handleTraySlotPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState || dragState.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const { trayIndex, movedBeyondTap, isTouch } = dragState;
    const piece = gameState.tray[trayIndex];
    setDragState(null);

    if (!piece) return;

    if (!movedBeyondTap) {
      // Tap on tray slot: if already selected, rotate 90° CW; otherwise select it!
      if (selectedTrayIdx === trayIndex) {
        handleRotateSelected(trayIndex);
      } else {
        setSelectedTrayIdx(trayIndex);
        setHoverPreview(null);
        crushItSfx.tileSelect(0);
      }
      return;
    }

    // Drag release: place if over a valid board anchor
    const liftY = isTouch ? -54 : 0;
    const anchor = computeAnchorFromPoint(
      e.clientX,
      e.clientY + liftY,
      piece.cells,
      true
    );
    if (anchor) {
      commitPlacement(trayIndex, anchor.row, anchor.col);
    } else {
      setHoverPreview(null);
    }
  };

  // Direct board hover & tap-to-place handlers
  const handleBoardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (gameState.phase !== 'placing' || dragState || !activePiece) return;
    const anchor = computeAnchorFromPoint(e.clientX, e.clientY, activePiece.cells, false);
    if (!anchor) {
      setHoverPreview(null);
      return;
    }
    const linePrev = previewCompletedLines(
      gameState.board,
      activePiece,
      anchor.row,
      anchor.col
    );
    setHoverPreview({
      anchorRow: anchor.row,
      anchorCol: anchor.col,
      valid: linePrev.valid,
      clearingRows: linePrev.rows,
      clearingCols: linePrev.cols,
    });
  };

  const handleBoardPointerLeave = () => {
    if (!dragState) setHoverPreview(null);
  };

  const handleBoardClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (gameState.phase !== 'placing' || selectedTrayIdx === null || !activePiece) return;
    const anchor = computeAnchorFromPoint(e.clientX, e.clientY, activePiece.cells, false);
    if (!anchor) return;
    commitPlacement(selectedTrayIdx, anchor.row, anchor.col);
  };

  // Answering Phase Interactions
  const handleTapRackTile = (tileId: string) => {
    if (gameState.phase !== 'answering') return;
    setWrongGuessMessage(null);
    setSelectedSlotForSwap(null);
    setGameState((prev) => tapRackTileToSlot(prev, tileId));
    crushItSfx.tileSelect(2);
  };

  const handleTapAnswerSlot = (slotIdx: number) => {
    if (gameState.phase !== 'answering') return;
    setWrongGuessMessage(null);

    if (selectedSlotForSwap !== null) {
      if (selectedSlotForSwap === slotIdx) {
        // Second tap on same slot removes its tile
        setSelectedSlotForSwap(null);
        setGameState((prev) => removeSlotTile(prev, slotIdx));
        crushItSfx.tileUndo();
      } else {
        setGameState((prev) => swapAnswerSlots(prev, selectedSlotForSwap, slotIdx));
        setSelectedSlotForSwap(null);
        crushItSfx.tileSelect(1);
      }
      return;
    }

    if (gameState.answerSlots[slotIdx] !== null) {
      // Remove immediately on tap for crisp mobile speed (or swap via rack)
      setGameState((prev) => removeSlotTile(prev, slotIdx));
      crushItSfx.tileUndo();
    }
  };

  const handleSubmitClueAnswer = useCallback(() => {
    if (gameState.phase !== 'answering') return;
    const res = submitPieceItAnswer(gameState);
    setGameState(res.state);

    if (!res.correct) {
      crushItSfx.wordInvalid();
      setWrongGuessMessage(res.message);
      setWrongGuessShake(true);
      schedule(() => setWrongGuessShake(false), 380);
      return;
    }

    setWrongGuessMessage(null);
    if (recordedSessionRef.current !== res.state.sessionId) {
      recordedSessionRef.current = res.state.sessionId;
      onRecordStageResult({
        stageNumber: res.state.stage.stageNumber,
        completed: true,
        score: res.state.score,
        stars: res.state.starsEarned,
        piecesPlaced: res.state.piecesPlaced,
        linesCleared: res.state.linesCleared,
        wrongGuesses: res.state.wrongGuesses,
      });
    }
    crushItSfx.stageWin();
    schedule(() => setShowOutcomeModal(true), 240);
  }, [gameState, onRecordStageResult, schedule]);

  // Desktop keyboard convenience (R = rotate in placing; A-Z, Backspace, Enter in answering)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showHelpModal || showOutcomeModal) return;

      if (gameState.phase === 'placing') {
        if (e.key === 'r' || e.key === 'R' || e.key === ' ') {
          e.preventDefault();
          handleRotateSelected();
        }
        return;
      }

      if (gameState.phase === 'answering') {
        if (e.key === 'Backspace') {
          e.preventDefault();
          for (let i = gameState.answerSlots.length - 1; i >= 0; i--) {
            if (gameState.answerSlots[i] !== null) {
              setGameState((prev) => removeSlotTile(prev, i));
              crushItSfx.tileUndo();
              break;
            }
          }
          return;
        }
        if (e.key === 'Enter') {
          if (gameState.answerSlots.every((s) => s !== null)) {
            e.preventDefault();
            handleSubmitClueAnswer();
          }
          return;
        }
        const upper = e.key.toUpperCase();
        if (/^[A-Z]$/.test(upper)) {
          const usedSet = new Set(gameState.answerSlots.filter(Boolean) as string[]);
          const match = gameState.rack.find(
            (t) => t.letter.toUpperCase() === upper && !usedSet.has(t.id)
          );
          if (match) {
            setWrongGuessMessage(null);
            setGameState((prev) => tapRackTileToSlot(prev, match.id));
            crushItSfx.tileSelect(2);
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showHelpModal,
    showOutcomeModal,
    gameState,
    handleRotateSelected,
    handleSubmitClueAnswer,
  ]);

  // Unified Molded Geometries for Placed Pieces & Hover Preview
  const placedGeometries = useMemo(
    () => buildBoardPieceGeometries(gameState.board),
    [gameState.board]
  );

  const previewGeometry = useMemo(() => {
    if (!hoverPreview || !activePiece || gameState.phase !== 'placing') return null;
    return buildConnectedPieceGeometry(
      `preview_${activePiece.id}`,
      'amber',
      activePiece.cells.map((c) => ({
        row: hoverPreview.anchorRow + c.dr,
        col: hoverPreview.anchorCol + c.dc,
        letter: c.letter,
      }))
    );
  }, [hoverPreview, activePiece, gameState.phase]);

  const clearingPreviewCells = useMemo(() => {
    const coords: Array<{ r: number; c: number }> = [];
    if (!hoverPreview || !hoverPreview.valid) return coords;
    const seen = new Set<string>();
    for (const r of hoverPreview.clearingRows) {
      for (let c = 0; c < PIECEIT_BOARD_SIZE; c++) {
        const k = `${r},${c}`;
        if (!seen.has(k)) {
          seen.add(k);
          coords.push({ r, c });
        }
      }
    }
    for (const c of hoverPreview.clearingCols) {
      for (let r = 0; r < PIECEIT_BOARD_SIZE; r++) {
        const k = `${r},${c}`;
        if (!seen.has(k)) {
          seen.add(k);
          coords.push({ r, c });
        }
      }
    }
    return coords;
  }, [hoverPreview]);

  const rackById = useMemo(
    () => new Map(gameState.rack.map((t) => [t.id, t])),
    [gameState.rack]
  );
  const usedTileIds = useMemo(
    () => new Set(gameState.answerSlots.filter((id): id is string => id !== null)),
    [gameState.answerSlots]
  );

  const answerLen = stageConfig.answer.length;
  const useCompactRack = gameState.rack.length > 7;
  const useCompactSlots = answerLen >= 7;
  const allSlotsFilled = gameState.answerSlots.every((id) => id !== null);
  const hasAnyFilledSlot = gameState.answerSlots.some((id) => id !== null);
  const hasNextStage = stageConfig.stageNumber < PIECEIT_TOTAL_STAGES;
  const nextStage = hasNextStage ? getPieceItStage(stageConfig.stageNumber + 1) : null;
  const draggingPiece =
    dragState && dragState.movedBeyondTap ? gameState.tray[dragState.trayIndex] : null;

  return (
    <div className="pi7-play-shell" data-phase={gameState.phase}>
      <div className="ens-sky-sparkles" aria-hidden="true" />

      <div className="pi7-play-inner">
        {/* TOP HEADER */}
        <header className="pi7-topbar">
          <div className="pi7-topbar-left">
            <button
              type="button"
              className="pi7-icon-btn"
              onClick={onBackToStages}
              aria-label="Back to PieceIt stages"
            >
              <ArrowLeft size={18} strokeWidth={2.8} />
            </button>

            <div className="pi7-brand-lockup">
              <img src="/art/brand-en-crown.png" alt="" className="pi7-brand-crown" />
              <div className="pi7-brand-text">
                <span className="pi7-brand-enscribe">Enscribe</span>
                <span className="pi7-brand-title">
                  Piece<span className="pi7-brand-title-it">It</span>
                </span>
              </div>
            </div>
          </div>

          <div className="pi7-topbar-right">
            <button
              type="button"
              className="pi7-icon-btn"
              onClick={() => resetStage(stageConfig)}
              aria-label="Restart stage"
              title="Restart Stage"
            >
              <RotateCcw size={15} />
            </button>
            <button
              type="button"
              className="pi7-icon-btn"
              onClick={() => setSfxMuted(!muted)}
              aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            >
              {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
            <button
              type="button"
              className="pi7-icon-btn"
              onClick={() => setShowHelpModal(true)}
              aria-label="How to play PieceIt"
            >
              <HelpCircle size={17} />
            </button>
          </div>
        </header>

        {/* CLUE BANNER ABOVE THE BOARD */}
        <section className="pi7-clue-card" aria-label="Stage clue">
          <div className="pi7-clue-meta">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Sparkles size={12} />
              Stage {stageConfig.stageNumber} • {stageConfig.difficultyLabel}
            </span>
            <span className="pi7-clue-len-pill">{answerLen}-Letter Word</span>
          </div>
          <p className="pi7-clue-text">{stageConfig.clue}</p>
        </section>

        {/* 8x8 UNIFIED POLYOMINO BOARD */}
        <div className="pi7-board-wrap">
          <div
            ref={boardFrameRef}
            className={`pi7-board-frame ${
              gameState.phase === 'answering' || gameState.phase === 'won' ? 'is-paused' : ''
            } ${invalidBoardPulse ? 'is-invalid-pulse' : ''}`}
            onPointerMove={handleBoardPointerMove}
            onPointerLeave={handleBoardPointerLeave}
            onClick={handleBoardClick}
            role="application"
            aria-label="PieceIt 8 by 8 puzzle board"
          >
            <svg
              className="pi7-board-svg"
              viewBox="0 0 8 8"
              preserveAspectRatio="xMidYMid meet"
            >
              <PieceGradientDefs idPrefix={boardSvgGradId} />

              {/* Recessed 8x8 empty cell sockets */}
              {Array.from({ length: PIECEIT_BOARD_SIZE }).map((_, r) =>
                Array.from({ length: PIECEIT_BOARD_SIZE }).map((__, c) => (
                  <rect
                    key={`cell_${r}_${c}`}
                    x={c + 0.055}
                    y={r + 0.055}
                    width={0.89}
                    height={0.89}
                    rx={0.16}
                    fill="rgba(16, 29, 104, 0.65)"
                    stroke="rgba(99, 134, 238, 0.16)"
                    strokeWidth={0.02}
                  />
                ))
              )}

              {/* Subtle golden glow on lines that WILL complete if previewed piece is placed */}
              {clearingPreviewCells.map((cell) => (
                <rect
                  key={`hl_${cell.r}_${cell.c}`}
                  x={cell.c + 0.02}
                  y={cell.r + 0.02}
                  width={0.96}
                  height={0.96}
                  rx={0.18}
                  fill="rgba(253, 224, 71, 0.24)"
                  stroke="rgba(253, 224, 71, 0.72)"
                  strokeWidth={0.03}
                />
              ))}

              {/* Placed Unified Molded Polyomino Pieces & Surviving Cut Fragments */}
              {placedGeometries.map((geom) => (
                <MoldedGeometrySvgGroup
                  key={geom.key}
                  geom={geom}
                  gradPrefix={boardSvgGradId}
                />
              ))}

              {/* Placement Preview (Golden Molded Silhouette) */}
              {previewGeometry && hoverPreview && (
                <MoldedGeometrySvgGroup
                  geom={previewGeometry}
                  gradPrefix={boardSvgGradId}
                  opacity={hoverPreview.valid ? 0.86 : 0.34}
                  isPreview={true}
                />
              )}
            </svg>

            {/* Golden Sparkle Line-Clear Beams */}
            {activeClearLines && (
              <div className="pi7-clear-fx-layer" aria-hidden="true">
                {activeClearLines.rows.map((r) => (
                  <div
                    key={`br_${r}`}
                    className="pi7-clear-beam-h"
                    style={{ top: `${(r / PIECEIT_BOARD_SIZE) * 100}%` }}
                  />
                ))}
                {activeClearLines.cols.map((c) => (
                  <div
                    key={`bc_${c}`}
                    className="pi7-clear-beam-v"
                    style={{ left: `${(c / PIECEIT_BOARD_SIZE) * 100}%` }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 3-PIECE TRAY (Shown during Placing Phase; Paused/Collapsed when Answering Unlocks!) */}
        {gameState.phase === 'placing' || gameState.phase === 'stuck' ? (
          <section className="pi7-tray-bar" aria-label="Three-piece tray">
            <div className="pi7-tray-slots">
              {([0, 1, 2] as const).map((idx) => {
                const piece = gameState.tray[idx];
                const isSelected = selectedTrayIdx === idx && piece !== null;
                const isBeingDragged =
                  dragState?.trayIndex === idx && dragState.movedBeyondTap;

                return (
                  <div
                    key={idx}
                    role="button"
                    tabIndex={piece ? 0 : -1}
                    aria-label={
                      piece
                        ? `Tray piece ${idx + 1}${isSelected ? ' (selected — tap again to rotate)' : ''}`
                        : `Tray slot ${idx + 1} empty`
                    }
                    aria-pressed={isSelected}
                    className={`pi7-tray-slot ${!piece ? 'is-empty' : ''} ${
                      isSelected ? 'is-selected' : ''
                    }`}
                    style={{ opacity: isBeingDragged ? 0.25 : undefined }}
                    onPointerDown={(e) => handleTraySlotPointerDown(idx, e)}
                    onPointerMove={handleTraySlotPointerMove}
                    onPointerUp={handleTraySlotPointerUp}
                    onPointerCancel={handleTraySlotPointerUp}
                  >
                    {piece && (
                      <StandaloneMoldedPiece
                        piece={piece}
                        cellPx={19}
                        maxWidthPx={86}
                        maxHeightPx={54}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              className="pi7-rotate-btn"
              disabled={!activePiece || gameState.phase !== 'placing'}
              onClick={() => handleRotateSelected()}
              aria-label="Rotate selected piece 90 degrees"
              title="Rotate 90°"
            >
              <RotateCw size={18} strokeWidth={2.6} />
              <span>Rotate</span>
            </button>
          </section>
        ) : null}

        {/* COLLECTED LETTERS RACK & LOCKED / UNLOCKED ANSWER SLOTS */}
        <section className="pi7-rack-dock" aria-label="Collected letters and answer area">
          <div className="pi7-rack-row" role="list" aria-label="Collected letter rack">
            {gameState.rack.length === 0 ? (
              <span className="pi7-rack-empty-hint">
                Complete rows or columns with letters to collect tiles
              </span>
            ) : (
              gameState.rack.map((tile) => {
                const isUsed = usedTileIds.has(tile.id);
                const isLocked = gameState.phase === 'placing' || gameState.phase === 'stuck';
                return (
                  <button
                    key={tile.id}
                    type="button"
                    disabled={isLocked}
                    className={`pi7-rack-tile ${useCompactRack ? 'is-compact' : ''} ${
                      isLocked ? 'is-locked-rack' : ''
                    } ${isUsed ? 'is-used-in-slot' : ''}`}
                    onClick={() => handleTapRackTile(tile.id)}
                    aria-label={`Collected letter ${tile.letter}${isUsed ? ' (placed in slot)' : ''}`}
                  >
                    {tile.letter}
                  </button>
                );
              })
            )}
          </div>

          {gameState.phase === 'placing' || gameState.phase === 'stuck' ? (
            <div className="pi7-locked-bar" role="status" aria-live="polite">
              <Lock size={15} color="#cbd5e1" />
              <span>
                Clear lines to collect the missing letters ({answerLen} letters)
              </span>
            </div>
          ) : (
            <div
              className={`pi7-answer-panel ${wrongGuessShake ? 'is-wrong-shake' : ''}`}
              aria-label="Answer slots"
            >
              <div className="pi7-slots-line-wrap">
                <span className="pi7-slots-hairline" aria-hidden="true" />
                <div className="pi7-slots-row">
                  {gameState.answerSlots.map((tileId, slotIdx) => {
                    const tile = tileId ? rackById.get(tileId) : null;
                    const isSwapSel = selectedSlotForSwap === slotIdx;
                    return (
                      <button
                        key={slotIdx}
                        type="button"
                        className={`pi7-answer-slot ${useCompactSlots ? 'is-compact' : ''} ${
                          tile ? 'is-filled' : ''
                        } ${isSwapSel ? 'is-swap-selected' : ''}`}
                        onClick={() => handleTapAnswerSlot(slotIdx)}
                        aria-label={
                          tile
                            ? `Answer slot ${slotIdx + 1}: ${tile.letter} (tap to remove)`
                            : `Answer slot ${slotIdx + 1}: empty`
                        }
                      >
                        {tile ? tile.letter : ''}
                      </button>
                    );
                  })}
                </div>
                <span className="pi7-slots-hairline" aria-hidden="true" />
              </div>

              <div
                className={`pi7-choose-caption ${wrongGuessMessage ? 'is-error' : ''}`}
                role="status"
                aria-live="polite"
              >
                {wrongGuessMessage || `Choose ${answerLen} letters`}
              </div>

              <div className="pi7-answer-actions">
                <button
                  type="button"
                  className="pi7-util-btn"
                  onClick={() => {
                    setGameState((prev) => shuffleRackTiles(prev));
                    crushItSfx.tileSelect(0);
                  }}
                  aria-label="Shuffle rack letters"
                  title="Shuffle Rack"
                >
                  <Shuffle size={14} />
                </button>

                <button
                  type="button"
                  className="pi7-util-btn"
                  disabled={!hasAnyFilledSlot}
                  onClick={() => {
                    setWrongGuessMessage(null);
                    setGameState((prev) => clearAllAnswerSlots(prev));
                    crushItSfx.tileUndo();
                  }}
                  aria-label="Clear answer slots"
                >
                  <Delete size={14} />
                  <span>Clear</span>
                </button>

                <button
                  type="button"
                  className="pi7-submit-btn"
                  disabled={!allSlotsFilled || gameState.phase !== 'answering'}
                  onClick={handleSubmitClueAnswer}
                  aria-label="Submit answer"
                >
                  <span>Submit</span>
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* FLOATING MOLDED PIECE WHILE DRAGGING */}
      {draggingPiece && dragState && (
        <div
          className="pi7-drag-ghost"
          style={{
            left: dragState.clientX,
            top: dragState.clientY + (dragState.isTouch ? -54 : 0),
          }}
          aria-hidden="true"
        >
          <StandaloneMoldedPiece piece={draggingPiece} cellPx={boardCellPx} />
        </div>
      )}

      {/* OPTIONAL HELP MODAL */}
      {showHelpModal && (
        <div
          className="pi7-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="How to play PieceIt"
          onClick={() => setShowHelpModal(false)}
        >
          <div className="pi7-modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 19, fontWeight: 900 }}>How to Play PieceIt</div>
              <button
                type="button"
                className="pi7-icon-btn"
                onClick={() => setShowHelpModal(false)}
                aria-label="Close guide"
              >
                <X size={17} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, lineHeight: 1.45, color: '#dbeafe', fontWeight: 700 }}>
              <p style={{ margin: 0 }}>
                <strong>1. Place &amp; Rotate Shapes:</strong> Drag pieces onto the 8×8 board, or tap
                a piece to select/rotate it 90° and tap an empty board spot to place it.
              </p>
              <p style={{ margin: 0 }}>
                <strong>2. Clear Lines to Collect Letters:</strong> Completing any full row or column
                clears it and sends every printed letter on those cleared cells into your rack. Watch
                out — decoy letters are mixed in!
              </p>
              <p style={{ margin: 0 }}>
                <strong>3. Solve the Clue:</strong> As soon as your rack contains every letter needed
                for the hidden word (including repeated copies), answer slots unlock. Tap the right
                letters in order to solve the clue!
              </p>
            </div>

            <button
              type="button"
              className="pi7-cta-primary"
              onClick={() => setShowHelpModal(false)}
            >
              Got It!
            </button>
          </div>
        </div>
      )}

      {/* VICTORY / NO-MOVES RETRY MODAL */}
      {showOutcomeModal && (gameState.phase === 'won' || gameState.phase === 'stuck') && (
        <div
          className="pi7-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={gameState.phase === 'won' ? 'Stage Solved' : 'No Moves Left'}
        >
          <div className="pi7-modal-card">
            <div style={{ textAlign: 'center' }}>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 900,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: gameState.phase === 'won' ? '#5eead4' : '#fda4af',
                }}
              >
                Stage {stageConfig.stageNumber} of {PIECEIT_TOTAL_STAGES} • {stageConfig.difficultyLabel}
              </div>
              <div style={{ fontSize: 24, fontWeight: 900, marginTop: 2 }}>
                {gameState.phase === 'won'
                  ? stageConfig.stageNumber === PIECEIT_TOTAL_STAGES
                    ? 'PieceIt Mastered!'
                    : 'Clue Solved!'
                  : 'No Space Left'}
              </div>
              {gameState.phase === 'won' && (
                <div
                  style={{
                    marginTop: 5,
                    fontSize: 18,
                    fontWeight: 900,
                    letterSpacing: '0.14em',
                    color: '#fde047',
                  }}
                >
                  {stageConfig.answer}
                </div>
              )}
              {gameState.phase === 'won' &&
                stageConfig.stageNumber === PIECEIT_TOTAL_STAGES && (
                  <div
                    style={{
                      marginTop: 4,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      fontSize: 12,
                      fontWeight: 800,
                      color: '#fde68a',
                    }}
                  >
                    <Crown size={14} />
                    <span>All 30 PieceIt Stages Completed!</span>
                  </div>
                )}
              {gameState.phase === 'stuck' && (
                <p style={{ margin: '6px 0 0', fontSize: 12.5, color: '#cbd5e1', fontWeight: 700 }}>
                  None of the remaining tray pieces fit on the board in any rotation. Retry to clear
                  the missing letters!
                </p>
              )}
            </div>

            {gameState.phase === 'won' && (
              <div
                style={{ display: 'flex', justifyContent: 'center', gap: 10 }}
                aria-label={`${gameState.starsEarned} of 3 stars`}
              >
                {[1, 2, 3].map((n) => {
                  const earned = n <= gameState.starsEarned;
                  return (
                    <Star
                      key={n}
                      size={n === 2 ? 40 : 32}
                      fill={earned ? '#fde047' : 'rgba(255,255,255,0.12)'}
                      color={earned ? '#fde047' : 'rgba(255,255,255,0.3)'}
                    />
                  );
                })}
              </div>
            )}

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 7,
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  padding: '8px 6px',
                  borderRadius: 12,
                  background: 'rgba(10, 16, 68, 0.72)',
                  border: '1px solid rgba(165, 180, 252, 0.25)',
                }}
              >
                <div style={{ fontSize: 17, fontWeight: 900, color: '#fde047' }}>
                  {gameState.score.toLocaleString()}
                </div>
                <div style={{ fontSize: 10, fontWeight: 800, color: '#a5b4fc' }}>Score</div>
              </div>
              <div
                style={{
                  padding: '8px 6px',
                  borderRadius: 12,
                  background: 'rgba(10, 16, 68, 0.72)',
                  border: '1px solid rgba(165, 180, 252, 0.25)',
                }}
              >
                <div style={{ fontSize: 17, fontWeight: 900, color: '#5eead4' }}>
                  {gameState.linesCleared}
                </div>
                <div style={{ fontSize: 10, fontWeight: 800, color: '#a5b4fc' }}>Lines</div>
              </div>
              <div
                style={{
                  padding: '8px 6px',
                  borderRadius: 12,
                  background: 'rgba(10, 16, 68, 0.72)',
                  border: '1px solid rgba(165, 180, 252, 0.25)',
                }}
              >
                <div style={{ fontSize: 17, fontWeight: 900, color: '#f9a8d4' }}>
                  {gameState.piecesPlaced}
                </div>
                <div style={{ fontSize: 10, fontWeight: 800, color: '#a5b4fc' }}>Pieces</div>
              </div>
            </div>

            {(progression.stages[stageConfig.stageNumber]?.bestScore ?? 0) > 0 && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  fontSize: 12,
                  fontWeight: 800,
                  color: '#fde68a',
                }}
              >
                <Trophy size={14} />
                <span>
                  Personal Best:{' '}
                  {Math.max(
                    progression.stages[stageConfig.stageNumber]?.bestScore ?? 0,
                    gameState.score
                  ).toLocaleString()}
                </span>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 2 }}>
              {gameState.phase === 'won' && nextStage && (
                <button
                  type="button"
                  className="pi7-cta-primary"
                  onClick={() => onSelectStage(nextStage.stageNumber)}
                >
                  <CheckCircle2 size={16} />
                  <span>
                    Next: Stage {nextStage.stageNumber} — {nextStage.title}
                  </span>
                  <ArrowRight size={16} />
                </button>
              )}

              <button
                type="button"
                className={gameState.phase === 'stuck' ? 'pi7-cta-primary' : 'pi7-cta-secondary'}
                onClick={() => resetStage(stageConfig)}
              >
                <RotateCcw size={15} />
                <span>{gameState.phase === 'won' ? 'Replay Stage' : 'Retry Stage'}</span>
              </button>

              <button type="button" className="pi7-cta-secondary" onClick={onBackToStages}>
                <ArrowLeft size={15} />
                <span>Back to Stage Map</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
