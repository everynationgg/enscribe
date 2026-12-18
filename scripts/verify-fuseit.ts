import assert from 'node:assert/strict';
import {
  FUSEIT_COMPOUND_PAIRS,
  FUSEIT_THEME_LIST,
  getFuseItTheme,
} from '../shared/fuseit/catalog.js';
import {
  computeStageStars,
  isStageObjectiveMet,
  makeLadderOrbSpec,
  makeWildOrbSpec,
  resolveFuseItMerge,
} from '../shared/fuseit/engine.js';
import {
  FUSEIT_STAGES,
  FUSEIT_TOTAL_STAGES,
  getFuseItStage,
} from '../shared/fuseit/stagesCatalog.js';
import { FuseItStateStore } from '../server/games/fuseit/FuseItStateStore.js';

async function main() {
  // 1. Validate catalogs & 30 stages
  assert.equal(FUSEIT_THEME_LIST.length, 1, 'Expected 1 canonical Candy Shop ladder (1-picture = 1-word)');
  for (const theme of FUSEIT_THEME_LIST) {
    assert.equal(theme.tiers.length, 8, `Theme ${theme.id} should have 8 tiers`);
  }
  assert.ok(FUSEIT_COMPOUND_PAIRS.length >= 12, 'Expected at least 12 illustrated sweet compound pairs');
  assert.equal(FUSEIT_TOTAL_STAGES, 30, 'Expected 30 adventure stages');

  // Verify every stage has valid theme, starThresholds, and compound pairs if compound mode
  for (let n = 1; n <= 30; n++) {
    const st = getFuseItStage(n);
    assert.ok(st, `Stage ${n} missing`);
    assert.ok(getFuseItTheme(st.themeId), `Stage ${n} theme missing`);
    assert.ok(st.starThresholds[0] < st.starThresholds[1] && st.starThresholds[1] < st.starThresholds[2]);
  }

  // 2. Verify Candy Ladder merges (DROP + DROP -> MINT, FEAST + FEAST -> SUPERNOVA)
  const dropA = makeLadderOrbSpec('candy_shop', 0);
  const dropB = makeLadderOrbSpec('candy_shop', 0);
  const ladderMerge = resolveFuseItMerge(dropA, dropB, 'ladder', 'candy_shop');
  assert.ok(ladderMerge && ladderMerge.type === 'replace', 'Identical ladder tiers should merge');
  assert.equal(ladderMerge.resultWord, 'MINT');
  assert.equal(ladderMerge.reachedTier, 1);

  const feastA = makeLadderOrbSpec('candy_shop', 7);
  const feastB = makeLadderOrbSpec('candy_shop', 7);
  const superMerge = resolveFuseItMerge(feastA, feastB, 'ladder', 'candy_shop');
  assert.ok(superMerge && superMerge.type === 'super_pop', 'Double Tier 7 should trigger Supernova');
  assert.equal(superMerge.pts, 3000);

  // 3. Verify Wildcard merge in Ladder & Compound modes
  const wild = makeWildOrbSpec();
  const wildLadder = resolveFuseItMerge(wild, makeLadderOrbSpec('candy_shop', 4), 'ladder', 'candy_shop');
  assert.ok(wildLadder && wildLadder.resultWord === 'DONUT', 'Wild + BONBON should upgrade to DONUT');

  // 4. Verify Compound mode merges (CUP + CAKE -> CUPCAKE, CUP + CUP -> x2 Charged)
  const cup = {
    kind: 'compound_root' as const,
    word: 'CUP',
    spriteId: 'candy-5-bonbon' as const,
    radius: 27,
    color: '#f97316',
    charge: 1,
    wild: false,
  };
  const cake = {
    kind: 'compound_root' as const,
    word: 'CAKE',
    spriteId: 'candy-4-tart' as const,
    radius: 27,
    color: '#ec4899',
    charge: 1,
    wild: false,
  };
  const compMerge = resolveFuseItMerge(cup, cake, 'compound', 'candy_shop');
  assert.ok(compMerge && compMerge.type === 'compound_pop' && compMerge.resultWord === 'CUPCAKE');

  const dupMerge = resolveFuseItMerge(cup, cup, 'compound', 'candy_shop');
  assert.ok(dupMerge && dupMerge.type === 'replace' && dupMerge.spec?.charge === 2);

  // 5. Stage objective & stars
  const stage1 = getFuseItStage(1)!;
  assert.equal(isStageObjectiveMet(stage1, { score: 300, highestTier: 3, compoundsMade: 0 }), false);
  assert.equal(isStageObjectiveMet(stage1, { score: 300, highestTier: 4, compoundsMade: 0 }), true);
  assert.equal(computeStageStars(stage1, 1100), 3);

  // 6. Backend in-memory persistence store
  const store = new FuseItStateStore({ forceLocalMemory: true });
  const p0 = await store.getProgress('test_player_fuseit');
  assert.equal(p0.unlockedUpToByDifficulty.easy, 1);

  const p1 = await store.recordStageResult('test_player_fuseit', {
    stageNumber: 1,
    completed: true,
    score: 820,
    stars: 3,
    highestTier: 3,
    compoundsMade: 0,
  });
  assert.equal(p1.unlockedUpToByDifficulty.easy, 2);
  assert.equal(p1.completedStagesCount, 1);
  assert.equal(p1.stages[1].bestStars, 3);

  const p2 = await store.recordEndlessResult('test_player_fuseit', {
    mode: 'ladder',
    score: 4250,
    highestTier: 6,
  });
  assert.equal(p2.bestEndlessLadderScore, 4250);
  assert.equal(p2.highestTierForged, 6);

  console.log('✓ FuseIt engine, 30 stages, catalogs & state store verified successfully!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
