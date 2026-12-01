import {
  InitialPlacedPieceSpec,
  PieceColor,
  PieceItDifficulty,
  PieceItStageConfig,
  ScriptedTrayPieceSpec,
  VerifiedPlacementStep,
} from './types.js';

export interface PieceItDifficultyMeta {
  difficulty: PieceItDifficulty;
  label: string;
  rangeLabel: string;
  wordLengthRange: string;
  startStage: number;
  endStage: number;
  description: string;
  accentGradient: string;
}

export const PIECEIT_DIFFICULTIES: PieceItDifficultyMeta[] = [
  {
    difficulty: 'easy',
    label: 'Easy',
    rangeLabel: 'Stages 1–10',
    wordLengthRange: '4–5 Letters',
    startStage: 1,
    endStage: 10,
    description: '4-letter openers progressing to 5-letter clues with forgiving shapes.',
    accentGradient: 'linear-gradient(135deg, #10b981 0%, #0ea5e9 100%)',
  },
  {
    difficulty: 'medium',
    label: 'Medium',
    rangeLabel: 'Stages 11–20',
    wordLengthRange: '5–6 Letters',
    startStage: 11,
    endStage: 20,
    description: 'Repeated letters, crossing line clears, rotated pieces, and clever decoys.',
    accentGradient: 'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)',
  },
  {
    difficulty: 'hard',
    label: 'Hard',
    rangeLabel: 'Stages 21–30',
    wordLengthRange: '6–8 Letters',
    startStage: 21,
    endStage: 30,
    description: '6-to-8 letter clues with multi-tray clears, tight polyomino fits, and rich decoys.',
    accentGradient: 'linear-gradient(135deg, #ec4899 0%, #f59e0b 100%)',
  },
];

/**
 * Handcrafted Stage 1 ("ECHO" — "It repeats what you say.") matching the mockup & acceptance spec:
 * - Move 1: Place lime 1x1 square (tray slot 2) at (1, 7) -> clears Row 1, collecting H, R, O, E
 *   (4 tiles collected, decoy R included, answer STILL LOCKED!).
 * - Move 2: Place pink corner piece (tray slot 0) at (3, 6) -> fills (3,6),(3,7),(4,7), completing
 *   Row 4's iconic 7-cell teal bar (cols 0..6 with "C" on (4,6))!
 *   Row 4 clears, C moves into the rack -> [H, R, O, E, C] -> 4 answer slots unlock!
 *   Surviving pink fragment at (3,6)-(3,7) stays cleanly on the board.
 * - Solve: Player taps E, C, H, O -> Stage 1 clears, leaving decoy R unused!
 */
const STAGE_01_ECHO: PieceItStageConfig = {
  stageNumber: 1,
  id: 'pieceit_stage_01',
  title: 'Echo Chamber',
  difficulty: 'easy',
  difficultyLabel: 'Easy',
  answer: 'ECHO',
  clue: 'It repeats what you say.',
  seed: 10101,
  parPiecesPlaced: 2,
  rewardCoins: 30,
  decoysPool: ['R', 'A', 'T', 'S'],
  initialPieces: [
    // Decorative top row pieces matching mockup aesthetic
    {
      instanceId: 's1_top_pink',
      color: 'pink',
      cells: [
        { row: 0, col: 0 },
        { row: 0, col: 1 },
      ],
    },
    {
      instanceId: 's1_top_lime',
      color: 'lime',
      cells: [
        { row: 0, col: 6 },
        { row: 0, col: 7 },
      ],
    },
    // Row 1: 7 cells across cols 0..6 carrying H, R (decoy), O, E — leaving (1, 7) open for Move 1!
    {
      instanceId: 's1_r1_teal',
      color: 'teal',
      cells: [
        { row: 1, col: 0, letter: 'H' },
        { row: 1, col: 1 },
        { row: 1, col: 2, letter: 'R' },
      ],
    },
    {
      instanceId: 's1_r1_pink',
      color: 'pink',
      cells: [
        { row: 1, col: 3 },
        { row: 1, col: 4, letter: 'O' },
      ],
    },
    {
      instanceId: 's1_r1_lime',
      color: 'lime',
      cells: [
        { row: 1, col: 5 },
        { row: 1, col: 6, letter: 'E' },
      ],
    },
    // Mid-board pieces matching mockup (including pink "A" decoy at (3,1)!)
    {
      instanceId: 's1_r2_pink',
      color: 'pink',
      cells: [
        { row: 2, col: 4 },
        { row: 2, col: 5 },
      ],
    },
    {
      instanceId: 's1_r3_a',
      color: 'pink',
      cells: [{ row: 3, col: 1, letter: 'A' }],
    },
    {
      instanceId: 's1_r3_mid',
      color: 'pink',
      cells: [
        { row: 3, col: 4 },
        { row: 3, col: 5 },
      ],
    },
    // Iconic 7-cell unified TEAL bar across Row 4 (cols 0..6) with "C" printed on its final cell (4, 6)!
    {
      instanceId: 's1_r4_teal7',
      color: 'teal',
      cells: [
        { row: 4, col: 0 },
        { row: 4, col: 1 },
        { row: 4, col: 2 },
        { row: 4, col: 3 },
        { row: 4, col: 4 },
        { row: 4, col: 5 },
        { row: 4, col: 6, letter: 'C' },
      ],
    },
    // Lower board pieces matching mockup (including "T" decoy!)
    {
      instanceId: 's1_r5_pink',
      color: 'pink',
      cells: [
        { row: 5, col: 0 },
        { row: 5, col: 1 },
      ],
    },
    {
      instanceId: 's1_r5_lime',
      color: 'lime',
      cells: [
        { row: 5, col: 3 },
        { row: 5, col: 4 },
      ],
    },
    {
      instanceId: 's1_r6_lime_l',
      color: 'lime',
      cells: [
        { row: 6, col: 0 },
        { row: 6, col: 1 },
        { row: 7, col: 0 },
      ],
    },
    {
      instanceId: 's1_r6_pink',
      color: 'pink',
      cells: [
        { row: 6, col: 6 },
        { row: 6, col: 7 },
      ],
    },
    {
      instanceId: 's1_r7_teal',
      color: 'teal',
      cells: [
        { row: 7, col: 4 },
        { row: 7, col: 5, letter: 'T' },
      ],
    },
    {
      instanceId: 's1_r7_dot',
      color: 'pink',
      cells: [{ row: 7, col: 6 }],
    },
  ],
  scriptedTrays: [
    [
      { shapeId: 'corner_3_tr', color: 'pink' },
      { shapeId: 'bar_3h', color: 'teal' },
      { shapeId: 'dot_1', color: 'lime' },
    ],
  ],
  verifiedMoves: [
    { trayIndex: 2, rotations: 0, row: 1, col: 7 },
    { trayIndex: 0, rotations: 0, row: 3, col: 6 },
  ],
};

interface StageBlueprint {
  stageNumber: number;
  title: string;
  difficulty: PieceItDifficulty;
  answer: string;
  clue: string;
  decoys: string[];
  patternVariant: number;
}

const STAGE_BLUEPRINTS: StageBlueprint[] = [
  // ==================== EASY (Stages 2–10: 4 -> 5 letters) ====================
  {
    stageNumber: 2,
    title: 'Coastal Rhythm',
    difficulty: 'easy',
    answer: 'TIDE',
    clue: "The ocean's daily rise and fall.",
    decoys: ['R', 'S'],
    patternVariant: 0,
  },
  {
    stageNumber: 3,
    title: 'Bedside Glow',
    difficulty: 'easy',
    answer: 'LAMP',
    clue: 'A bedside light with a shade.',
    decoys: ['C', 'S'],
    patternVariant: 1,
  },
  {
    stageNumber: 4,
    title: 'Breezy Flyer',
    difficulty: 'easy',
    answer: 'KITE',
    clue: 'Diamond toy that dances on a windy string.',
    decoys: ['B', 'N'],
    patternVariant: 2,
  },
  {
    stageNumber: 5,
    title: 'High Sun',
    difficulty: 'easy',
    answer: 'NOON',
    clue: 'Midday when both clock hands point straight up.',
    decoys: ['M', 'S'],
    patternVariant: 3,
  },
  {
    stageNumber: 6,
    title: 'Stone Span',
    difficulty: 'easy',
    answer: 'ARCH',
    clue: 'Curved stone doorway or bridge support.',
    decoys: ['M', 'T'],
    patternVariant: 0,
  },
  {
    stageNumber: 7,
    title: 'Candle Spark',
    difficulty: 'easy',
    answer: 'FLAME',
    clue: 'Bright flickering tongue of fire on a candle.',
    decoys: ['R', 'S'],
    patternVariant: 1,
  },
  {
    stageNumber: 8,
    title: 'Even Ground',
    difficulty: 'easy',
    answer: 'LEVEL',
    clue: 'Perfectly flat, or a stage in a game.',
    decoys: ['R', 'S'],
    patternVariant: 2,
  },
  {
    stageNumber: 9,
    title: 'Sky Lifter',
    difficulty: 'easy',
    answer: 'CRANE',
    clue: 'Tall wading bird, or a tower machine that lifts steel.',
    decoys: ['T', 'L'],
    patternVariant: 3,
  },
  {
    stageNumber: 10,
    title: 'Rainbow Glass',
    difficulty: 'easy',
    answer: 'PRISM',
    clue: 'Glass wedge that splits white light into a rainbow.',
    decoys: ['T', 'E'],
    patternVariant: 0,
  },

  // ==================== MEDIUM (Stages 11–20: 5 -> 6 letters) ====================
  {
    stageNumber: 11,
    title: 'Star Loop',
    difficulty: 'medium',
    answer: 'ORBIT',
    clue: 'Curved path a planet travels around a star.',
    decoys: ['S', 'A', 'N'],
    patternVariant: 1,
  },
  {
    stageNumber: 12,
    title: 'Ticking Face',
    difficulty: 'medium',
    answer: 'CLOCK',
    clue: 'Wall timepiece with sweeping hands.',
    decoys: ['F', 'B', 'R'],
    patternVariant: 2,
  },
  {
    stageNumber: 13,
    title: 'Sky Sweep',
    difficulty: 'medium',
    answer: 'RADAR',
    clue: 'System that spots distant planes using radio waves.',
    decoys: ['L', 'T', 'E'],
    patternVariant: 3,
  },
  {
    stageNumber: 14,
    title: 'Winter Pane',
    difficulty: 'medium',
    answer: 'FROST',
    clue: 'Feathery ice crystals on a cold morning window.',
    decoys: ['M', 'E', 'N'],
    patternVariant: 0,
  },
  {
    stageNumber: 15,
    title: 'Cave Beacon',
    difficulty: 'medium',
    answer: 'TORCH',
    clue: 'Blazing handheld light carried into a dark cavern.',
    decoys: ['P', 'N', 'S'],
    patternVariant: 1,
  },
  {
    stageNumber: 16,
    title: 'Harbor Hold',
    difficulty: 'medium',
    answer: 'ANCHOR',
    clue: 'Heavy iron hook dropped to hold a ship in place.',
    decoys: ['T', 'S', 'E'],
    patternVariant: 2,
  },
  {
    stageNumber: 17,
    title: 'River Crossing',
    difficulty: 'medium',
    answer: 'BRIDGE',
    clue: 'Roadway built high above a river or canyon.',
    decoys: ['S', 'L', 'A'],
    patternVariant: 3,
  },
  {
    stageNumber: 18,
    title: 'Silver Glass',
    difficulty: 'medium',
    answer: 'MIRROR',
    clue: 'Polished glass that reflects your face.',
    decoys: ['A', 'T', 'S'],
    patternVariant: 0,
  },
  {
    stageNumber: 19,
    title: 'Royal Keep',
    difficulty: 'medium',
    answer: 'CASTLE',
    clue: 'Fortified stone palace with towers and a moat.',
    decoys: ['R', 'N', 'D'],
    patternVariant: 1,
  },
  {
    stageNumber: 20,
    title: 'Table Spice',
    difficulty: 'medium',
    answer: 'PEPPER',
    clue: 'Cracked black seasoning paired with salt.',
    decoys: ['S', 'A', 'L'],
    patternVariant: 2,
  },

  // ==================== HARD (Stages 21–30: 6 -> 8 letters) ====================
  {
    stageNumber: 21,
    title: 'Deep World',
    difficulty: 'hard',
    answer: 'PLANET',
    clue: 'Large world such as Mars, Saturn, or Neptune.',
    decoys: ['S', 'R', 'O', 'D'],
    patternVariant: 3,
  },
  {
    stageNumber: 22,
    title: 'Mountain Bore',
    difficulty: 'hard',
    answer: 'TUNNEL',
    clue: 'Underground passage carved straight through rock.',
    decoys: ['F', 'R', 'S', 'A'],
    patternVariant: 0,
  },
  {
    stageNumber: 23,
    title: 'Emerald Canopy',
    difficulty: 'hard',
    answer: 'JUNGLE',
    clue: 'Dense tropical rainforest tangled with vines.',
    decoys: ['R', 'S', 'T', 'A'],
    patternVariant: 1,
  },
  {
    stageNumber: 24,
    title: 'Ancient Imprint',
    difficulty: 'hard',
    answer: 'FOSSIL',
    clue: 'Prehistoric bone or shell preserved in stone.',
    decoys: ['R', 'T', 'E', 'A'],
    patternVariant: 2,
  },
  {
    stageNumber: 25,
    title: 'True North',
    difficulty: 'hard',
    answer: 'COMPASS',
    clue: 'Magnetic pocket instrument whose needle points north.',
    decoys: ['R', 'T', 'E', 'L'],
    patternVariant: 3,
  },
  {
    stageNumber: 26,
    title: 'Night Watch',
    difficulty: 'hard',
    answer: 'LANTERN',
    clue: 'Portable camp light enclosed in a glass frame.',
    decoys: ['S', 'O', 'D', 'C'],
    patternVariant: 0,
  },
  {
    stageNumber: 27,
    title: 'Molten Peak',
    difficulty: 'hard',
    answer: 'VOLCANO',
    clue: 'Fiery mountain that erupts with lava and ash.',
    decoys: ['R', 'S', 'T', 'E'],
    patternVariant: 1,
  },
  {
    stageNumber: 28,
    title: 'Frozen River',
    difficulty: 'hard',
    answer: 'GLACIER',
    clue: 'Massive slow-moving river of ancient solid ice.',
    decoys: ['S', 'T', 'N', 'O'],
    patternVariant: 2,
  },
  {
    stageNumber: 29,
    title: 'Pirate Hoard',
    difficulty: 'hard',
    answer: 'TREASURE',
    clue: 'Buried chest overflowing with gold coins and gems.',
    decoys: ['N', 'L', 'C', 'O'],
    patternVariant: 3,
  },
  {
    stageNumber: 30,
    title: 'Timeless Tribute',
    difficulty: 'hard',
    answer: 'MONUMENT',
    clue: 'Grand stone landmark built to honor history.',
    decoys: ['S', 'R', 'A', 'L'],
    patternVariant: 2,
  },
];

const PALETTE: PieceColor[] = ['teal', 'pink', 'lime', 'violet', 'cobalt'];

function splitRowIntoSegmentedPieces(
  stageNum: number,
  row: number,
  filledCols: number[],
  lettersByCol: Map<number, string>,
  colorSeed: number
): InitialPlacedPieceSpec[] {
  const sorted = [...filledCols].sort((a, b) => a - b);
  const out: InitialPlacedPieceSpec[] = [];
  let idx = 0;
  let seg = 0;

  while (idx < sorted.length) {
    // Group contiguous columns into chunks of 2..5 so the board shows varied molded bars
    const maxChunk = (stageNum + row + seg) % 3 === 0 ? 4 : (stageNum + seg) % 2 === 0 ? 3 : 2;
    const chunk: Array<{ row: number; col: number; letter?: string | null }> = [];
    chunk.push({
      row,
      col: sorted[idx],
      letter: lettersByCol.get(sorted[idx]) ?? null,
    });
    idx++;
    while (
      idx < sorted.length &&
      sorted[idx] === chunk[chunk.length - 1].col + 1 &&
      chunk.length < maxChunk
    ) {
      chunk.push({
        row,
        col: sorted[idx],
        letter: lettersByCol.get(sorted[idx]) ?? null,
      });
      idx++;
    }
    out.push({
      instanceId: `s${stageNum}_r${row}_p${seg}`,
      color: PALETTE[(colorSeed + seg) % PALETTE.length],
      cells: chunk,
    });
    seg++;
  }

  return out;
}

/**
 * Deterministic puzzle architect for Stages 2–30:
 * Builds rich, varied multi-line & crossing-clear boards with letters mixed across
 * both board pieces and rotated incoming tray pieces, plus a 100% verified move sequence.
 */
function buildBlueprintStage(bp: StageBlueprint): PieceItStageConfig {
  const sn = bp.stageNumber;
  const diffMeta = PIECEIT_DIFFICULTIES.find((d) => d.difficulty === bp.difficulty)!;

  // Deterministic jumbled token list mixing ALL required answer letters + stage decoys
  const combinedLetters: string[] = [];
  const ansChars = bp.answer.split('');
  // Interleave answer letters in non-sequential order with decoys
  for (let i = 0; i < ansChars.length; i++) {
    const pickIdx = (i * 3 + 1) % ansChars.length;
    combinedLetters.push(ansChars[pickIdx]);
  }
  // Verify permutation visits every index when gcd(3, len) === 1; otherwise use deterministic odd/even weave
  if (ansChars.length % 3 === 0) {
    combinedLetters.length = 0;
    for (let i = 1; i < ansChars.length; i += 2) combinedLetters.push(ansChars[i]);
    for (let i = 0; i < ansChars.length; i += 2) combinedLetters.push(ansChars[i]);
  }
  // Insert decoys near the front/middle so early clears collect decoys alongside real letters
  const tokens: string[] = [];
  let dIdx = 0;
  for (let i = 0; i < combinedLetters.length; i++) {
    if (i > 0 && i % 2 === 1 && dIdx < bp.decoys.length) {
      tokens.push(bp.decoys[dIdx++]);
    }
    tokens.push(combinedLetters[i]);
  }
  while (dIdx < bp.decoys.length - 1) {
    tokens.splice(Math.min(tokens.length - 1, 2 + dIdx), 0, bp.decoys[dIdx++]);
  }
  // Keep 1 uncollected board decoy on a non-clearing decorative piece too
  const decorativeDecoy = bp.decoys[bp.decoys.length - 1] ?? 'S';

  const initialPieces: InitialPlacedPieceSpec[] = [];
  const scriptedTrays: Array<
    [ScriptedTrayPieceSpec, ScriptedTrayPieceSpec, ScriptedTrayPieceSpec]
  > = [];
  const verifiedMoves: VerifiedPlacementStep[] = [];

  if (bp.difficulty === 'easy') {
    // 3-line clear puzzle using 1 full tray (including a 90°-rotated bar with an off-center letter!)
    // Rows cleared: row 1 (missing cols 6,7 -> bar_2h), row 3 (missing cols 0,1,2 -> rotated bar_3v), row 5 (missing col 4 -> corner/dot)
    const r1Letters = new Map<number, string>();
    const r3Letters = new Map<number, string>();
    const r5Letters = new Map<number, string>();

    // Reserve last token for an incoming rotated piece cell so player collects letters from pieces too!
    const pieceToken = tokens[tokens.length - 1];
    const boardTokens = tokens.slice(0, -1);

    boardTokens.forEach((ch, idx) => {
      if (idx % 3 === 0) r1Letters.set((idx % 5) + 1, ch);
      else if (idx % 3 === 1) {
        const col = 3 + ((idx * 2) % 5);
        if (!r3Letters.has(col)) r3Letters.set(col, ch);
        else r5Letters.set(idx % 4, ch);
      } else {
        const col = [0, 1, 2, 3, 5, 6, 7][idx % 7];
        if (!r5Letters.has(col)) r5Letters.set(col, ch);
        else r1Letters.set(0, ch);
      }
    });
    // Ensure every boardToken was placed
    const placedCount = r1Letters.size + r3Letters.size + r5Letters.size;
    if (placedCount < boardTokens.length) {
      const freeR1 = [0, 1, 2, 3, 4, 5].filter((c) => !r1Letters.has(c));
      let cursor = 0;
      const usedArr = [
        ...r1Letters.values(),
        ...r3Letters.values(),
        ...r5Letters.values(),
      ];
      for (const ch of boardTokens) {
        const needed = boardTokens.filter((x) => x === ch).length;
        const have = usedArr.filter((x) => x === ch).length;
        if (have < needed && cursor < freeR1.length) {
          r1Letters.set(freeR1[cursor++], ch);
          usedArr.push(ch);
        }
      }
    }

    initialPieces.push(
      ...splitRowIntoSegmentedPieces(sn, 1, [0, 1, 2, 3, 4, 5], r1Letters, sn),
      ...splitRowIntoSegmentedPieces(sn, 3, [3, 4, 5, 6, 7], r3Letters, sn + 1),
      ...splitRowIntoSegmentedPieces(sn, 5, [0, 1, 2, 3, 5, 6, 7], r5Letters, sn + 2),
      // Decorative ambient blocks
      {
        instanceId: `s${sn}_dec_top`,
        color: PALETTE[(sn + 3) % PALETTE.length],
        cells: [
          { row: 0, col: 0 },
          { row: 0, col: 1, letter: decorativeDecoy },
        ],
      },
      {
        instanceId: `s${sn}_dec_bot`,
        color: PALETTE[(sn + 4) % PALETTE.length],
        cells: [
          { row: 7, col: 6 },
          { row: 7, col: 7 },
        ],
      }
    );

    scriptedTrays.push([
      { shapeId: 'bar_2h', color: 'teal' },
      // bar_3v rotated 1 step CW becomes horizontal 1x3 bar! Off-center letter at index 2!
      { shapeId: 'bar_3v', color: 'pink', lettersByCellIndex: { 2: pieceToken } },
      { shapeId: 'bar_2v', color: 'lime' },
    ]);

    verifiedMoves.push(
      { trayIndex: 0, rotations: 0, row: 1, col: 6 }, // clears row 1
      { trayIndex: 1, rotations: 1, row: 3, col: 0 }, // rotated 90° CW -> fills (3,0),(3,1),(3,2) with pieceToken -> clears row 3!
      { trayIndex: 2, rotations: 0, row: 5, col: 4 }  // fills (5,4),(6,4) -> clears row 5, leaving (6,4) surviving!
    );
  } else if (bp.difficulty === 'medium') {
    // Medium: 4 clears across 2 trays, INCLUDING a simultaneous ROW + COLUMN crossing clear!
    // Tray 1:
    //  - Move 1: bar_3h at (1, 5) -> clears Row 1 (cols 0..4 prefilled)
    //  - Move 2: l_4 rotated 1 CW at (3, 0) -> fills (3,0),(3,1),(3,2),(4,0); Row 3 has cols 3..7 prefilled -> clears Row 3!
    //  - Move 3: sq_2x2 at (6, 0) -> fills (6,0),(6,1),(7,0),(7,1) (setup block)
    // Tray 2:
    //  - Move 4: CROSSING CLEAR! Row 5 has cols 0,1,2,3,5,6,7 filled AND Col 4 has rows 0,1(cleared->refill!), wait:
    //    Put Col 7 crossing Row 5! Make Col 7 filled at rows 0, 2, 4, 6, 7 and place bar_3v at (3, 7)? No, even cleaner:
    //    Row 5 has cols 0..6 filled, AND Col 7 has rows 0, 1?, wait Row 1 cleared col 7!
    //    Use Col 3 (untouched by gaps!) or clear Row 5 + Row 6 simultaneously with bar_2v at (5, 7),(6, 7)!
    //    AND for true simultaneous Row + Col crossing clear: keep Row 0..4 untouched in Col 7:
    //    - Move 1 clears Row 2 (cols 0..4 prefilled, bar_3h at (2,5) clears (2,7) — so fill Col 7 AFTER Move 1, or cross on Move 1!).
    //    Let's make Move 1 a TRUE simultaneous ROW 2 + COL 6 CROSSING CLEAR!
    //    - Row 2 has cols 0,1,2,3,4,5,7 prefilled (only (2,6) empty!)
    //    - Col 6 has rows 0,1,3,4,5,6,7 prefilled (only (2,6) empty!)
    //    - Move 1 places `dot_1` (with letter at (0,0)!) at `(2, 6)` -> simultaneously clears BOTH Row 2 AND Col 6, intersecting at `(2,6)`!
    //    - Move 2 places rotated `bar_3v` (1 CW -> 1x3) at `(4, 0)` where Row 4 had cols 3,4,5,7 prefilled + `(4,6)` was cleared by Move 1! So make Move 2 place `bar_4h` at `(4, 3)` where Row 4 had cols 0,1,2,7 prefilled!
    //    - Move 3 places `bar_2h` at `(0, 0)` (neutral empty space) to finish Tray 1 and trigger Tray 2 refill!
    //    - Move 4 (Tray 2, slot 0) places rotated `l_4` (1 CW -> `[(0,0),(0,1),(0,2),(1,0)]`) at `(6, 3)` where Row 6 had cols 0,1,2,7 + `(6,6)` empty? Let's place `bar_4h` at `(6, 3)` where Row 6 had cols 0,1,2,7 prefilled (since Col 6 cleared `(6,6)`, `bar_4h` at `(6,3)` fills cols `3,4,5,6` -> completing Row 6 `0..7`!!)!

    const pieceToken1 = tokens[0];
    const pieceToken2 = tokens[tokens.length - 1];
    const boardTokens = tokens.slice(1, -1);

    // Available cells that will definitely clear:
    // Clear 1 (Row 2 + Col 6): (2,0),(2,1),(2,2),(2,3),(2,4),(2,5),(2,7) and (0,6),(1,6),(3,6),(4,6),(5,6),(6,6),(7,6)
    // Clear 2 (Row 4): (4,0),(4,1),(4,2),(4,7)  [note (4,6) already cleared in Clear 1!]
    // Clear 3 (Row 6): (6,0),(6,1),(6,2),(6,7)  [note (6,6) already cleared in Clear 1!]
    const slotsForTokens: Array<{ r: number; c: number }> = [
      { r: 2, c: 1 },
      { r: 0, c: 6 },
      { r: 2, c: 4 },
      { r: 5, c: 6 },
      { r: 4, c: 1 },
      { r: 4, c: 7 },
      { r: 6, c: 1 },
      { r: 6, c: 7 },
      { r: 3, c: 6 },
      { r: 7, c: 6 },
    ];
    const letterAt = new Map<string, string>();
    boardTokens.forEach((ch, idx) => {
      const pos = slotsForTokens[idx % slotsForTokens.length];
      letterAt.set(`${pos.r},${pos.c}`, ch);
    });

    const getL = (r: number, c: number) => letterAt.get(`${r},${c}`) ?? null;

    initialPieces.push(
      // Col 6 vertical segments (rows 0..1, rows 3..7)
      {
        instanceId: `s${sn}_c6_top`,
        color: 'teal',
        cells: [
          { row: 0, col: 6, letter: getL(0, 6) },
          { row: 1, col: 6, letter: getL(1, 6) },
        ],
      },
      {
        instanceId: `s${sn}_c6_bot`,
        color: 'violet',
        cells: [
          { row: 3, col: 6, letter: getL(3, 6) },
          { row: 4, col: 6, letter: getL(4, 6) },
          { row: 5, col: 6, letter: getL(5, 6) },
          { row: 6, col: 6, letter: getL(6, 6) },
          { row: 7, col: 6, letter: getL(7, 6) },
        ],
      },
      // Row 2 segments (cols 0..5, col 7)
      {
        instanceId: `s${sn}_r2_a`,
        color: 'pink',
        cells: [
          { row: 2, col: 0 },
          { row: 2, col: 1, letter: getL(2, 1) },
          { row: 2, col: 2 },
        ],
      },
      {
        instanceId: `s${sn}_r2_b`,
        color: 'lime',
        cells: [
          { row: 2, col: 3 },
          { row: 2, col: 4, letter: getL(2, 4) },
          { row: 2, col: 5 },
        ],
      },
      {
        instanceId: `s${sn}_r2_end`,
        color: 'cobalt',
        cells: [{ row: 2, col: 7 }],
      },
      // Row 4 segments (cols 0..2, col 7)
      {
        instanceId: `s${sn}_r4_a`,
        color: 'teal',
        cells: [
          { row: 4, col: 0 },
          { row: 4, col: 1, letter: getL(4, 1) },
          { row: 4, col: 2 },
        ],
      },
      {
        instanceId: `s${sn}_r4_end`,
        color: 'pink',
        cells: [{ row: 4, col: 7, letter: getL(4, 7) }],
      },
      // Row 6 segments (cols 0..2, col 7)
      {
        instanceId: `s${sn}_r6_a`,
        color: 'lime',
        cells: [
          { row: 6, col: 0 },
          { row: 6, col: 1, letter: getL(6, 1) },
          { row: 6, col: 2 },
        ],
      },
      {
        instanceId: `s${sn}_r6_end`,
        color: 'teal',
        cells: [{ row: 6, col: 7, letter: getL(6, 7) }],
      },
      // Decorative piece with decoy
      {
        instanceId: `s${sn}_dec`,
        color: 'pink',
        cells: [
          { row: 0, col: 3, letter: decorativeDecoy },
          { row: 0, col: 4 },
        ],
      }
    );

    scriptedTrays.push(
      [
        { shapeId: 'dot_1', color: 'lime', lettersByCellIndex: { 0: pieceToken1 } },
        { shapeId: 'bar_4h', color: 'teal' },
        { shapeId: 'bar_2v', color: 'violet' },
      ],
      [
        // bar_4h rotated 2 steps (or l_4 / bar_4h with off-center letter at index 3 -> rotated 2 CW puts letter at index 0!)
        { shapeId: 'bar_4h', color: 'pink', lettersByCellIndex: { 3: pieceToken2 } },
        { shapeId: 'corner_3', color: 'teal' },
        { shapeId: 'dot_1', color: 'lime' },
      ]
    );

    verifiedMoves.push(
      { trayIndex: 0, rotations: 0, row: 2, col: 6 }, // Crossing clear Row 2 + Col 6!
      { trayIndex: 1, rotations: 0, row: 4, col: 3 }, // Clears Row 4 (since (4,6) became empty in Move 1!)
      { trayIndex: 2, rotations: 1, row: 0, col: 0 }, // Rotated bar_2v -> (0,0),(0,1) finishes Tray 1
      { trayIndex: 0, rotations: 2, row: 6, col: 3 }  // Tray 2: rotated bar_4h fills (6,3..6) -> clears Row 6 with pieceToken2!
    );
  } else {
    // Hard (6..8 letters + 4 decoys = up to 11-12 tokens):
    // 5 line clears across 2 trays, featuring crossing clear + rotated L-piece + multi-row combo!
    const pieceToken1 = tokens[0];
    const pieceToken2 = tokens[tokens.length - 2];
    const pieceToken3 = tokens[tokens.length - 1];
    const boardTokens = tokens.slice(1, -2);

    // Clear 1: Crossing Row 1 + Col 5 via dot_1 at (1, 5) -> clears 15 cells!
    // Clear 2: Row 3 via rotated l_4 (1 CW: [(0,0),(0,1),(0,2),(1,0)]) at (3, 3) -> fills (3,3),(3,4),(3,5),(4,3) -> clears Row 3!
    // Clear 3: Row 5 via bar_3h at (5, 3) -> fills (5,3),(5,4),(5,5) -> clears Row 5! (Finishes Tray 1!)
    // Clear 4 (Tray 2): Row 7 via bar_4h at (7, 2) -> fills (7,2),(7,3),(7,4),(7,5) -> clears Row 7!
    const clearSlots: Array<{ r: number; c: number }> = [
      { r: 1, c: 0 },
      { r: 1, c: 2 },
      { r: 1, c: 7 },
      { r: 0, c: 5 },
      { r: 2, c: 5 },
      { r: 4, c: 5 },
      { r: 6, c: 5 },
      { r: 3, c: 1 },
      { r: 3, c: 6 },
      { r: 5, c: 1 },
      { r: 5, c: 7 },
      { r: 7, c: 0 },
      { r: 7, c: 6 },
    ];
    const letterAt = new Map<string, string>();
    boardTokens.forEach((ch, idx) => {
      const pos = clearSlots[idx % clearSlots.length];
      letterAt.set(`${pos.r},${pos.c}`, ch);
    });
    const getL = (r: number, c: number) => letterAt.get(`${r},${c}`) ?? null;

    initialPieces.push(
      // Col 5 segments (row 0, rows 2..7)
      {
        instanceId: `s${sn}_c5_0`,
        color: 'cobalt',
        cells: [{ row: 0, col: 5, letter: getL(0, 5) }],
      },
      {
        instanceId: `s${sn}_c5_mid`,
        color: 'teal',
        cells: [
          { row: 2, col: 5, letter: getL(2, 5) },
          { row: 3, col: 5 },
          { row: 4, col: 5, letter: getL(4, 5) },
        ],
      },
      {
        instanceId: `s${sn}_c5_bot`,
        color: 'violet',
        cells: [
          { row: 5, col: 5 },
          { row: 6, col: 5, letter: getL(6, 5) },
          { row: 7, col: 5 },
        ],
      },
      // Row 1 segments (cols 0..4, cols 6..7)
      {
        instanceId: `s${sn}_r1_l`,
        color: 'pink',
        cells: [
          { row: 1, col: 0, letter: getL(1, 0) },
          { row: 1, col: 1 },
          { row: 1, col: 2, letter: getL(1, 2) },
          { row: 1, col: 3 },
          { row: 1, col: 4 },
        ],
      },
      {
        instanceId: `s${sn}_r1_r`,
        color: 'lime',
        cells: [
          { row: 1, col: 6 },
          { row: 1, col: 7, letter: getL(1, 7) },
        ],
      },
      // Row 3 segments (cols 0..2, cols 6..7; cols 3,4 + cleared 5 filled by rotated l_4!)
      {
        instanceId: `s${sn}_r3_l`,
        color: 'teal',
        cells: [
          { row: 3, col: 0 },
          { row: 3, col: 1, letter: getL(3, 1) },
          { row: 3, col: 2 },
        ],
      },
      {
        instanceId: `s${sn}_r3_r`,
        color: 'pink',
        cells: [
          { row: 3, col: 6, letter: getL(3, 6) },
          { row: 3, col: 7 },
        ],
      },
      // Row 5 segments (cols 0..2, cols 6..7; cols 3,4 + cleared 5 filled by bar_3h!)
      {
        instanceId: `s${sn}_r5_l`,
        color: 'lime',
        cells: [
          { row: 5, col: 0 },
          { row: 5, col: 1, letter: getL(5, 1) },
          { row: 5, col: 2 },
        ],
      },
      {
        instanceId: `s${sn}_r5_r`,
        color: 'cobalt',
        cells: [
          { row: 5, col: 6 },
          { row: 5, col: 7, letter: getL(5, 7) },
        ],
      },
      // Row 7 segments (cols 0..1, cols 6..7; cols 2,3,4 + cleared 5 filled by bar_4h!)
      {
        instanceId: `s${sn}_r7_l`,
        color: 'pink',
        cells: [
          { row: 7, col: 0, letter: getL(7, 0) },
          { row: 7, col: 1 },
        ],
      },
      {
        instanceId: `s${sn}_r7_r`,
        color: 'teal',
        cells: [
          { row: 7, col: 6, letter: getL(7, 6) },
          { row: 7, col: 7 },
        ],
      },
      // Decorative piece
      {
        instanceId: `s${sn}_dec`,
        color: 'violet',
        cells: [
          { row: 0, col: 0, letter: decorativeDecoy },
          { row: 0, col: 1 },
        ],
      }
    );

    scriptedTrays.push(
      [
        { shapeId: 'dot_1', color: 'lime', lettersByCellIndex: { 0: pieceToken1 } },
        // l_4: [(0,0),(1,0),(2,0),(2,1)] -> rotated 1 CW: [(0,0),(0,1),(0,2),(1,0)]!
        // Index 0 (0,0) rotates to (0,2) = row 3, col 5 (which clears in Row 3)!
        { shapeId: 'l_4', color: 'violet', lettersByCellIndex: { 0: pieceToken2 } },
        { shapeId: 'bar_3h', color: 'teal' },
      ],
      [
        { shapeId: 'bar_4h', color: 'pink', lettersByCellIndex: { 2: pieceToken3 } },
        { shapeId: 'sq_2x2', color: 'lime' },
        { shapeId: 'corner_3', color: 'cobalt' },
      ]
    );

    verifiedMoves.push(
      { trayIndex: 0, rotations: 0, row: 1, col: 5 }, // Crossing clear Row 1 + Col 5!
      { trayIndex: 1, rotations: 1, row: 3, col: 3 }, // Rotated l_4 clears Row 3 (leaving (4,3) fragment!)
      { trayIndex: 2, rotations: 0, row: 5, col: 3 }, // bar_3h clears Row 5 -> triggers Tray 2 refill!
      { trayIndex: 0, rotations: 0, row: 7, col: 2 }  // bar_4h clears Row 7 -> unlocks 6..8 letter answer!
    );
  }

  return {
    stageNumber: sn,
    id: `pieceit_stage_${String(sn).padStart(2, '0')}`,
    title: bp.title,
    difficulty: bp.difficulty,
    difficultyLabel: diffMeta.label,
    answer: bp.answer,
    clue: bp.clue,
    seed: 70000 + sn * 977,
    parPiecesPlaced: verifiedMoves.length,
    rewardCoins: 30 + sn * 5,
    decoysPool: bp.decoys,
    initialPieces,
    scriptedTrays,
    verifiedMoves,
  };
}

export const PIECEIT_STAGES: PieceItStageConfig[] = [
  STAGE_01_ECHO,
  ...STAGE_BLUEPRINTS.map(buildBlueprintStage),
];

export const PIECEIT_TOTAL_STAGES = PIECEIT_STAGES.length; // 30

export function getPieceItStage(stageNumber: number): PieceItStageConfig | undefined {
  if (
    !Number.isInteger(stageNumber) ||
    stageNumber < 1 ||
    stageNumber > PIECEIT_STAGES.length
  ) {
    return undefined;
  }
  return PIECEIT_STAGES[stageNumber - 1];
}
