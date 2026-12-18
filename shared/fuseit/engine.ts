import {
  FUSEIT_COMPOUND_PAIRS,
  getCompoundPairsByIds,
  getFuseItTheme,
} from './catalog.js';
import {
  FuseItCompoundPair,
  FuseItMergeResolution,
  FuseItMode,
  FuseItOrbSpec,
  FuseItStageDefinition,
  FuseItThemeId,
} from './types.js';

export function makeLadderOrbSpec(themeId: FuseItThemeId, tier: number): FuseItOrbSpec {
  const theme = getFuseItTheme(themeId);
  const clamped = Math.max(0, Math.min(theme.tiers.length - 1, tier));
  const spec = theme.tiers[clamped];
  return {
    kind: 'ladder',
    tier: clamped,
    word: spec.word,
    spriteId: spec.spriteId,
    radius: spec.radius,
    color: spec.color,
    wild: false,
  };
}

export function makeWildOrbSpec(): FuseItOrbSpec {
  return {
    kind: 'wild',
    word: 'WILD',
    spriteId: 'candy-wild',
    radius: 25,
    color: '#facc15',
    wild: true,
  };
}

export function spawnRandomLadderOrb(
  themeId: FuseItThemeId,
  rng: () => number = Math.random,
  maxSpawnTier = 3
): FuseItOrbSpec {
  const cap = Math.max(1, Math.min(3, maxSpawnTier));
  const fullWeights = [0.46, 0.30, 0.16, 0.08].slice(0, cap + 1);
  const sum = fullWeights.reduce((a, b) => a + b, 0);
  const roll = rng() * sum;
  let acc = 0;
  let tier = 0;
  for (let i = 0; i < fullWeights.length; i++) {
    acc += fullWeights[i];
    if (roll <= acc) {
      tier = i;
      break;
    }
  }
  return makeLadderOrbSpec(themeId, tier);
}

export function spawnRandomCompoundOrb(
  activePairs: FuseItCompoundPair[],
  rng: () => number = Math.random
): FuseItOrbSpec {
  const pool = activePairs.length > 0 ? activePairs : FUSEIT_COMPOUND_PAIRS.slice(0, 4);
  const pair = pool[Math.floor(rng() * pool.length) % pool.length];
  const pickA = rng() < 0.5;
  return {
    kind: 'compound_root',
    word: pickA ? pair.a : pair.b,
    spriteId: pickA ? pair.spriteA : pair.spriteB,
    radius: 27,
    color: pickA ? pair.colorA : pair.colorB,
    charge: 1,
    wild: false,
  };
}

export function findMatchingCompoundPair(
  wordA: string,
  wordB: string,
  pairs: FuseItCompoundPair[] = FUSEIT_COMPOUND_PAIRS
): FuseItCompoundPair | undefined {
  return pairs.find(
    (p) => (p.a === wordA && p.b === wordB) || (p.b === wordA && p.a === wordB)
  );
}

export function resolveFuseItMerge(
  a: FuseItOrbSpec,
  b: FuseItOrbSpec,
  mode: FuseItMode,
  themeId: FuseItThemeId,
  activePairs: FuseItCompoundPair[] = FUSEIT_COMPOUND_PAIRS
): FuseItMergeResolution | null {
  // 1. Universal Wildcard merges with any non-wild orb
  if (a.wild || b.wild) {
    const target = a.wild ? b : a;
    if (target.wild) return null;

    if (mode === 'ladder' && target.kind === 'ladder') {
      const theme = getFuseItTheme(themeId);
      const nextTier = Math.min((target.tier ?? 0) + 1, theme.tiers.length - 1);
      const nextSpec = makeLadderOrbSpec(themeId, nextTier);
      return {
        type: 'replace',
        spec: nextSpec,
        resultWord: nextSpec.word,
        pts: theme.tiers[nextTier].pts,
        isCompound: false,
        reachedTier: nextTier,
        label: `WILD + ${target.word} → ${nextSpec.word}`,
      };
    }

    if (mode === 'compound' && target.kind === 'compound_root') {
      const pair =
        activePairs.find((p) => p.a === target.word || p.b === target.word) ??
        FUSEIT_COMPOUND_PAIRS.find((p) => p.a === target.word || p.b === target.word);
      if (pair) {
        const mult = target.charge ?? 1;
        return {
          type: 'compound_pop',
          resultWord: pair.result,
          resultSpriteId: pair.resultSprite,
          pts: pair.pts * mult,
          isCompound: true,
          label: `WILD + ${target.word} → ${pair.result}!`,
        };
      }
    }
    return null;
  }

  // 2. Candy Ladder mode: identical tiers evolve upward; double Tier 7 triggers Sugar Supernova
  if (mode === 'ladder' && a.kind === 'ladder' && b.kind === 'ladder' && a.tier === b.tier) {
    const theme = getFuseItTheme(themeId);
    const tier = a.tier ?? 0;
    if (tier >= theme.tiers.length - 1) {
      return {
        type: 'super_pop',
        resultWord: theme.tiers[tier].word,
        pts: 3000,
        isCompound: false,
        reachedTier: tier,
        label: `SUGAR SUPERNOVA!`,
      };
    }
    const nextTier = tier + 1;
    const nextSpec = makeLadderOrbSpec(themeId, nextTier);
    return {
      type: 'replace',
      spec: nextSpec,
      resultWord: nextSpec.word,
      pts: theme.tiers[nextTier].pts,
      isCompound: false,
      reachedTier: nextTier,
      label: `${a.word} + ${b.word} → ${nextSpec.word}`,
    };
  }

  // 3. Candy Compound mode: valid pairs fuse & pop; duplicate roots merge into x2/x3 Charged bonbons
  if (mode === 'compound' && a.kind === 'compound_root' && b.kind === 'compound_root') {
    const pair = findMatchingCompoundPair(a.word, b.word, activePairs) ??
      findMatchingCompoundPair(a.word, b.word, FUSEIT_COMPOUND_PAIRS);
    if (pair) {
      const mult = (a.charge ?? 1) + (b.charge ?? 1) - 1;
      return {
        type: 'compound_pop',
        resultWord: pair.result,
        resultSpriteId: pair.resultSprite,
        pts: pair.pts * mult,
        isCompound: true,
        label: `${a.word} + ${b.word} → ${pair.result}${mult > 1 ? ` x${mult}` : ''}!`,
      };
    }

    if (a.word === b.word && (a.charge ?? 1) < 3 && (b.charge ?? 1) < 3) {
      const newCharge = Math.min(3, (a.charge ?? 1) + (b.charge ?? 1));
      const nextSpec: FuseItOrbSpec = {
        ...a,
        radius: Math.min(35, 27 + (newCharge - 1) * 4),
        charge: newCharge,
      };
      return {
        type: 'replace',
        spec: nextSpec,
        resultWord: `${a.word} x${newCharge}`,
        pts: 40 * newCharge,
        isCompound: false,
        label: `${a.word} charged x${newCharge}!`,
      };
    }
  }

  return null;
}

export function isStageObjectiveMet(
  stage: FuseItStageDefinition,
  state: { score: number; highestTier: number; compoundsMade: number }
): boolean {
  const obj = stage.objective;
  if (obj.type === 'reach_tier') {
    return state.highestTier >= (obj.targetTier ?? 4);
  }
  if (obj.type === 'compounds') {
    return state.compoundsMade >= (obj.targetCompounds ?? 5);
  }
  return state.score >= (obj.targetScore ?? 1000);
}

export function computeStageStars(
  stage: FuseItStageDefinition,
  score: number,
  bonus?: { powerUpsLeft?: number }
): number {
  const powerUpsLeft = Math.max(0, bonus?.powerUpsLeft ?? 0);
  const totalScore = score + powerUpsLeft * 150;
  const [, twoStar, threeStar] = stage.starThresholds;
  if (totalScore >= threeStar || powerUpsLeft >= 4) return 3;
  if (totalScore >= twoStar || powerUpsLeft >= 2) return 2;
  return 1;
}

export function describeStageObjective(stage: FuseItStageDefinition): string {
  const theme = getFuseItTheme(stage.themeId);
  if (stage.objective.type === 'reach_tier') {
    const tierIdx = stage.objective.targetTier ?? 4;
    const word = theme.tiers[tierIdx]?.word ?? 'CAKE';
    return `Forge a ${word} candy!`;
  }
  if (stage.objective.type === 'compounds') {
    const count = stage.objective.targetCompounds ?? 5;
    return `Fuse ${count} sweet compounds!`;
  }
  return `Reach ${(stage.objective.targetScore ?? 1000).toLocaleString()} points!`;
}

export function getStageActiveCompoundPairs(stage: FuseItStageDefinition): FuseItCompoundPair[] {
  return getCompoundPairsByIds(stage.compoundPairIds);
}
