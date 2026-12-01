import assert from 'node:assert/strict';
import {
  buildBoardPieceGeometries,
  buildConnectedPieceGeometry,
} from '../shared/pieceit/contour.js';
import {
  clearAllAnswerSlots,
  createEmptyBoard,
  createPieceItGameState,
  isAnswerUnlocked,
  placeTrayPieceOnBoard,
  rotateTraySlotInState,
  submitPieceItAnswer,
  tapRackTileToSlot,
} from '../shared/pieceit/engine.js';
import { rotateTrayPiece } from '../shared/pieceit/shapes.js';
import {
  getPieceItStage,
  PIECEIT_STAGES,
  PIECEIT_TOTAL_STAGES,
} from '../shared/pieceit/stagesCatalog.js';
import { TrayPiece } from '../shared/pieceit/types.js';
import { HUB_GAME_TILES, REGISTERED_GAMES } from '../shared/gameRegistry.js';
import { PieceItStateStore } from '../server/games/pieceit/PieceItStateStore.js';

async function main() {
  console.log('=== Verifying Enscribe Game 07: PieceIt ===');

  // 1. Catalog & exact naming + tagline
  assert.equal(REGISTERED_GAMES.length, 7, 'Enscribe must contain 7 playable games');
  assert.equal(HUB_GAME_TILES.length, 7, 'Hub must contain 7 game cards');
  assert.deepEqual(
    REGISTERED_GAMES.map((g) => g.name),
    ['ChainIt', 'GridIt', 'GuessIt', 'TwistIt', 'ChangeIt', 'CrushIt', 'PieceIt']
  );
  const pieceTile = HUB_GAME_TILES.find((t) => t.gameId === 'pieceit');
  assert.ok(pieceTile);
  assert.equal(pieceTile.name, 'PieceIt');
  assert.equal(pieceTile.tagline, 'Clear lines. Collect letters. Solve the clue!');
  console.log('✓ 1. Game registry contains all 7 games with exact PieceIt name & tagline');

  // 2. Stage 1 ("ECHO") exact acceptance walk-through!
  const stage1 = getPieceItStage(1)!;
  assert.equal(stage1.answer, 'ECHO');
  assert.equal(stage1.clue, 'It repeats what you say.');

  // Verify the iconic 7-cell teal bar on Stage 1 renders as 1 unified piece with 6 internal grooves and "C" on its end
  let s1State = createPieceItGameState(stage1);
  const teal7Cells = s1State.board[4].filter(Boolean);
  assert.equal(teal7Cells.length, 7, 'Row 4 starts with 7-cell teal bar');
  const teal7Geom = buildConnectedPieceGeometry(
    's1_r4_teal7',
    'teal',
    teal7Cells.map((c) => ({ row: c!.row, col: c!.col, letter: c!.letter }))
  );
  assert.equal(teal7Geom.grooves.length, 6, '7-cell teal bar must have 6 faint internal grooves');
  assert.deepEqual(teal7Geom.letters, [{ x: 6.5, y: 4.5, letter: 'C' }]);

  // Move 1: Place slot 2 (dot_1) at (1, 7) -> clears Row 1 -> rack = H, R, O, E (4 tiles, STILL LOCKED!)
  const m1 = placeTrayPieceOnBoard(s1State, 2, 1, 7);
  assert.equal(m1.accepted, true);
  s1State = m1.state;
  assert.deepEqual(
    s1State.rack.map((t) => t.letter),
    ['H', 'R', 'O', 'E'],
    'Rack must be H, R, O, E after first clear'
  );
  assert.equal(s1State.phase, 'placing', '4 tiles H, R, O, E must keep answer LOCKED');

  // Invalid placement leaves board & tray intact
  const badMove = placeTrayPieceOnBoard(s1State, 0, 4, 0);
  assert.equal(badMove.accepted, false);
  assert.ok(badMove.state.tray[0] !== null);

  // Move 2: Place slot 0 (pink corner) at (3, 6) -> clears Row 4 containing C -> unlocks 4 answer slots!
  const m2 = placeTrayPieceOnBoard(s1State, 0, 3, 6);
  assert.equal(m2.accepted, true);
  s1State = m2.state;
  assert.deepEqual(
    s1State.rack.map((t) => t.letter),
    ['H', 'R', 'O', 'E', 'C'],
    'C moves into rack -> H, R, O, E, C'
  );
  assert.equal(s1State.phase, 'answering', 'Collecting C immediately pauses placement & unlocks answering');
  assert.equal(s1State.answerSlots.length, 4, '4 empty answer slots revealed');
  // Surviving cut fragment of the pink corner at (3,6)-(3,7) remains on board!
  assert.ok(s1State.board[3][6] !== null && s1State.board[3][7] !== null);
  assert.equal(s1State.board[4][7], null);

  // Wrong guess ("HERO" using decoy R) keeps rack available for retry
  for (const ch of ['H', 'E', 'R', 'O']) {
    const tile = s1State.rack.find((t) => t.letter === ch)!;
    s1State = tapRackTileToSlot(s1State, tile.id);
  }
  const wrongAttempt = submitPieceItAnswer(s1State);
  assert.equal(wrongAttempt.correct, false);
  assert.equal(wrongAttempt.state.phase, 'answering');
  assert.equal(wrongAttempt.state.wrongGuesses, 1);

  // Clear and enter correct answer E, C, H, O -> Stage 1 clears, leaving R unused!
  s1State = clearAllAnswerSlots(wrongAttempt.state);
  for (const ch of ['E', 'C', 'H', 'O']) {
    const tile = s1State.rack.find((t) => t.letter === ch)!;
    s1State = tapRackTileToSlot(s1State, tile.id);
  }
  const usedIds = new Set(s1State.answerSlots);
  const unusedLetters = s1State.rack.filter((t) => !usedIds.has(t.id)).map((t) => t.letter);
  assert.deepEqual(unusedLetters, ['R'], 'Decoy R remains unused in rack');

  const solved1 = submitPieceItAnswer(s1State);
  assert.equal(solved1.correct, true);
  assert.equal(solved1.state.phase, 'won');
  console.log('✓ 2. Stage 1 (ECHO) acceptance check verified (H,R,O,E locked -> +C unlocks -> wrong guess HERO -> ECHO solves leaving R unused)');

  // 3. Rotation with an off-center letter
  const testPiece: TrayPiece = {
    id: 'rot_test',
    shapeId: 'l_4',
    color: 'teal',
    rotation: 0,
    cells: [
      { dr: 0, dc: 0 },
      { dr: 1, dc: 0 },
      { dr: 2, dc: 0 },
      { dr: 2, dc: 1, letter: 'K' },
    ],
  };
  const rot90 = rotateTrayPiece(testPiece, 1);
  // (2,1,'K') with maxR=2 -> (1, 2-2) = (1, 0, 'K')!
  const kCell90 = rot90.cells.find((c) => c.letter === 'K');
  assert.deepEqual(kCell90, { dr: 1, dc: 0, letter: 'K' });
  const rot360 = rotateTrayPiece(testPiece, 4);
  assert.deepEqual(rot360.cells, testPiece.cells, '4 x 90° rotations return exact original coordinates & letter');
  console.log('✓ 3. 90° step rotation with off-center letter verified');

  // 4. Simultaneous crossing row-and-column clear (shared cell collected ONCE + surviving cut fragments + separate same-color boundaries)
  const crossBoard = createEmptyBoard(8);
  // Two adjacent separate teal pieces in Row 0 to verify boundary separation
  crossBoard[0][0] = { row: 0, col: 0, instanceId: 'sep_a', color: 'teal', letter: null };
  crossBoard[0][1] = { row: 0, col: 1, instanceId: 'sep_b', color: 'teal', letter: null };
  const sepGeoms = buildBoardPieceGeometries(crossBoard);
  assert.equal(sepGeoms.length, 2, 'Separate adjacent same-color pieces must NOT merge');

  // Fill Row 3 (except col 4) and Col 4 (except row 3); place vertical 5-cell piece at Col 2 rows 1..5 so Row 3 cuts it in half!
  const clearTestBoard = createEmptyBoard(8);
  for (let c = 0; c < 8; c++) {
    if (c === 4) continue;
    clearTestBoard[3][c] = {
      row: 3,
      col: c,
      instanceId: c === 2 ? 'long_vert' : `r3_${c}`,
      color: 'teal',
      letter: c === 1 ? 'A' : null,
    };
  }
  for (const r of [1, 2, 4, 5]) {
    clearTestBoard[r][2] = { row: r, col: 2, instanceId: 'long_vert', color: 'teal', letter: null };
  }
  for (let r = 0; r < 8; r++) {
    if (r === 3) continue;
    clearTestBoard[r][4] = {
      row: r,
      col: 4,
      instanceId: `c4_${r}`,
      color: 'pink',
      letter: r === 6 ? 'B' : null,
    };
  }

  const crossStage = { ...stage1, answer: 'XAB' };
  let crossState = createPieceItGameState(crossStage);
  crossState = {
    ...crossState,
    board: clearTestBoard,
    tray: [
      {
        id: 'center_x',
        shapeId: 'dot_1',
        color: 'lime',
        rotation: 0,
        cells: [{ dr: 0, dc: 0, letter: 'X' }],
      },
      crossState.tray[1],
      crossState.tray[2],
    ],
  };

  const crossRes = placeTrayPieceOnBoard(crossState, 0, 3, 4);
  assert.equal(crossRes.accepted, true);
  assert.deepEqual(crossRes.clearEvent?.clearedRows, [3]);
  assert.deepEqual(crossRes.clearEvent?.clearedCols, [4]);
  assert.equal(crossRes.clearEvent?.clearedCells.length, 15, '8 + 8 - 1 intersection = 15 cells');
  const xCount = crossRes.state.rack.filter((t) => t.letter === 'X').length;
  assert.equal(xCount, 1, 'Shared intersection cell X must be collected strictly ONCE');
  // Check long_vert was sliced into 2 surviving fragments: (1,2)-(2,2) and (4,2)-(5,2)!
  const postGeoms = buildBoardPieceGeometries(crossRes.state.board).filter((g) =>
    g.key.startsWith('long_vert')
  );
  assert.equal(postGeoms.length, 2, 'Sliced long piece must render as 2 separate surviving fragments');
  console.log('✓ 4. Crossing row+col clear deduplication, surviving fragments & separate piece boundaries verified');

  // 5. Repeated-letter multiset locking ("LEVEL" requires 2 Ls, 2 Es, 1 V)
  const makeRack = (letters: string[]) =>
    letters.map((letter, idx) => ({ id: `t_${idx}`, letter, collectedAtTurn: 1 }));
  assert.equal(isAnswerUnlocked(makeRack(['L', 'E', 'V', 'R', 'S']), 'LEVEL'), false);
  assert.equal(isAnswerUnlocked(makeRack(['L', 'E', 'V', 'E', 'R']), 'LEVEL'), false);
  assert.equal(isAnswerUnlocked(makeRack(['L', 'E', 'V', 'E', 'L']), 'LEVEL'), true);
  assert.equal(isAnswerUnlocked(makeRack(['R', 'E', 'L', 'V', 'S', 'L', 'E']), 'LEVEL'), true);
  console.log('✓ 5. Repeated-letter multiset locking (LEVEL) verified');

  // 6. Execute verifiedMoves across ALL 30 STAGES (Stages 1–30: Easy, Medium, Hard)!
  assert.equal(PIECEIT_TOTAL_STAGES, 30);
  assert.equal(PIECEIT_STAGES.length, 30);

  for (const stage of PIECEIT_STAGES) {
    let st = createPieceItGameState(stage);
    for (const move of stage.verifiedMoves) {
      if (st.phase === 'answering') break;
      if (move.rotations > 0) {
        st = rotateTraySlotInState(st, move.trayIndex, move.rotations);
      }
      const placed = placeTrayPieceOnBoard(st, move.trayIndex, move.row, move.col);
      assert.equal(
        placed.accepted,
        true,
        `Stage ${stage.stageNumber} (${stage.answer}) move failed at (${move.row},${move.col}): ${placed.reason}`
      );
      st = placed.state;
    }

    assert.equal(
      st.phase,
      'answering',
      `Stage ${stage.stageNumber} (${stage.answer}) verifiedMoves did not unlock answering (rack=${st.rack.map((r) => r.letter).join('')})`
    );

    // Ensure rack is jumbled (never contains target word in contiguous reading order)
    assert.equal(
      st.rack.map((r) => r.letter).join('').includes(stage.answer),
      false,
      `Stage ${stage.stageNumber} rack should be jumbled`
    );

    // Tap required letters into answer slots and submit!
    const used = new Set<string>();
    for (const ch of stage.answer) {
      const tile = st.rack.find((t) => t.letter === ch && !used.has(t.id));
      assert.ok(tile, `Missing letter ${ch} in rack on Stage ${stage.stageNumber}`);
      used.add(tile.id);
      st = tapRackTileToSlot(st, tile.id);
    }
    const sub = submitPieceItAnswer(st);
    assert.equal(sub.correct, true, `Stage ${stage.stageNumber} failed final submit`);
    assert.equal(sub.state.phase, 'won');
  }
  console.log('✓ 6. ALL 30 STAGES (Easy 1–10, Medium 11–20, Hard 21–30) verified solvable end-to-end!');

  // 7. Persistence & difficulty unlocking
  const store = new PieceItStateStore({ forceLocalMemory: true });
  const initP = await store.getProgress('p7_tester');
  assert.deepEqual(initP.unlockedUpToByDifficulty, { easy: 1, medium: 11, hard: 21 });
  const afterS1 = await store.recordStageResult('p7_tester', {
    stageNumber: 1,
    completed: true,
    score: 940,
    stars: 3,
    piecesPlaced: 2,
    linesCleared: 2,
    wrongGuesses: 0,
  });
  assert.equal(afterS1.unlockedUpToByDifficulty.easy, 2);
  assert.equal(afterS1.stages[1].bestScore, 940);
  console.log('✓ 7. Difficulty selection unlocking & monotonic stage persistence verified');

  console.log('=== ALL PIECEIT ENGINE & 30-STAGE SOLVER CHECKS PASSED ===');
}

main().catch((err) => {
  console.error('PieceIt verification failed:', err);
  process.exit(1);
});
