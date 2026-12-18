import { FuseItDifficulty, FuseItStageDefinition } from './types.js';

export const FUSEIT_DIFFICULTIES: Array<{
  difficulty: FuseItDifficulty;
  label: string;
  tagline: string;
  stageRange: [number, number];
}> = [
  {
    difficulty: 'easy',
    label: 'Sweet Start',
    tagline: 'Gentle Candy Ladders & starter sweet compounds',
    stageRange: [1, 10],
  },
  {
    difficulty: 'medium',
    label: 'Sugar Rush',
    tagline: 'Higher candy tiers, bakery themes & juicy combos',
    stageRange: [11, 20],
  },
  {
    difficulty: 'hard',
    label: 'Master Confectioner',
    tagline: 'Grand Cake & Feast goals with brisk compound chains',
    stageRange: [21, 30],
  },
];

export const FUSEIT_STAGES: FuseItStageDefinition[] = [
  // ── EASY (Stages 1–10) ────────────────────────────────────────────────
  {
    stageNumber: 1,
    difficulty: 'easy',
    title: 'First Sugar Drop',
    mode: 'ladder',
    themeId: 'candy_shop',
    objective: { type: 'reach_tier', targetTier: 4 }, // BONBON
    starThresholds: [350, 650, 1000],
    startingPowerUps: { universal: 2, swap: 3, remove: 2 },
  },
  {
    stageNumber: 2,
    difficulty: 'easy',
    title: 'Sweet Pairings',
    mode: 'compound',
    themeId: 'candy_shop',
    objective: { type: 'compounds', targetCompounds: 4 },
    compoundPairIds: ['cupcake', 'gumdrop', 'jellybean', 'milkshake'],
    starThresholds: [900, 1300, 1800],
    startingPowerUps: { universal: 2, swap: 3, remove: 2 },
  },
  {
    stageNumber: 3,
    difficulty: 'easy',
    title: 'Bonbon Boutique',
    mode: 'ladder',
    themeId: 'candy_shop',
    objective: { type: 'reach_tier', targetTier: 4 }, // BONBON
    starThresholds: [500, 900, 1400],
    startingPowerUps: { universal: 2, swap: 3, remove: 2 },
  },
  {
    stageNumber: 4,
    difficulty: 'easy',
    title: 'Berry Pie Warmup',
    mode: 'ladder',
    themeId: 'berry_bakery',
    objective: { type: 'reach_tier', targetTier: 4 }, // MOCHI
    starThresholds: [550, 950, 1500],
    startingPowerUps: { universal: 2, swap: 3, remove: 2 },
  },
  {
    stageNumber: 5,
    difficulty: 'easy',
    title: 'Glazed Donut Dash',
    mode: 'ladder',
    themeId: 'candy_shop',
    objective: { type: 'reach_tier', targetTier: 5 }, // DONUT
    starThresholds: [1100, 1800, 2600],
    startingPowerUps: { universal: 2, swap: 3, remove: 2 },
  },
  {
    stageNumber: 6,
    difficulty: 'easy',
    title: 'Honeycomb Mix',
    mode: 'compound',
    themeId: 'candy_shop',
    objective: { type: 'compounds', targetCompounds: 5 },
    compoundPairIds: ['pancake', 'honeycomb', 'candycane', 'strawberry'],
    starThresholds: [1200, 1750, 2400],
    startingPowerUps: { universal: 2, swap: 3, remove: 2 },
  },
  {
    stageNumber: 7,
    difficulty: 'easy',
    title: 'Cocoa Truffle Run',
    mode: 'ladder',
    themeId: 'choco_factory',
    objective: { type: 'reach_tier', targetTier: 4 }, // ECLAIR
    starThresholds: [650, 1100, 1700],
    startingPowerUps: { universal: 2, swap: 3, remove: 2 },
  },
  {
    stageNumber: 8,
    difficulty: 'easy',
    title: 'Soda Pop Fizz',
    mode: 'ladder',
    themeId: 'soda_parlor',
    objective: { type: 'score', targetScore: 1000 },
    starThresholds: [1000, 1600, 2300],
    startingPowerUps: { universal: 2, swap: 3, remove: 2 },
  },
  {
    stageNumber: 9,
    difficulty: 'easy',
    title: 'Shortcake Swirl',
    mode: 'compound',
    themeId: 'berry_bakery',
    objective: { type: 'compounds', targetCompounds: 6 },
    compoundPairIds: ['snowcone', 'icecream', 'popcorn', 'moonpie'],
    starThresholds: [1500, 2100, 2900],
    startingPowerUps: { universal: 2, swap: 3, remove: 2 },
  },
  {
    stageNumber: 10,
    difficulty: 'easy',
    title: 'Bakery Finale',
    mode: 'ladder',
    themeId: 'berry_bakery',
    objective: { type: 'reach_tier', targetTier: 5 }, // WAFFLE
    starThresholds: [1200, 1950, 2800],
    startingPowerUps: { universal: 2, swap: 3, remove: 2 },
  },

  // ── MEDIUM (Stages 11–20) ─────────────────────────────────────────────
  {
    stageNumber: 11,
    difficulty: 'medium',
    title: 'Candy Cake Quest',
    mode: 'ladder',
    themeId: 'candy_shop',
    objective: { type: 'reach_tier', targetTier: 6 }, // CAKE
    starThresholds: [2200, 3200, 4500],
    startingPowerUps: { universal: 2, swap: 2, remove: 2 },
  },
  {
    stageNumber: 12,
    difficulty: 'medium',
    title: 'Gingerbread Rush',
    mode: 'compound',
    themeId: 'choco_factory',
    objective: { type: 'compounds', targetCompounds: 7 },
    compoundPairIds: ['cupcake', 'pancake', 'honeycomb', 'strawberry'],
    starThresholds: [1800, 2500, 3400],
    startingPowerUps: { universal: 2, swap: 2, remove: 2 },
  },
  {
    stageNumber: 13,
    difficulty: 'medium',
    title: 'Brownie Factory',
    mode: 'ladder',
    themeId: 'choco_factory',
    objective: { type: 'reach_tier', targetTier: 5 }, // BROWNIE
    starThresholds: [1400, 2200, 3200],
    startingPowerUps: { universal: 2, swap: 2, remove: 2 },
  },
  {
    stageNumber: 14,
    difficulty: 'medium',
    title: 'Gelato Groove',
    mode: 'ladder',
    themeId: 'soda_parlor',
    objective: { type: 'reach_tier', targetTier: 5 }, // GELATO
    starThresholds: [1500, 2300, 3300],
    startingPowerUps: { universal: 2, swap: 2, remove: 2 },
  },
  {
    stageNumber: 15,
    difficulty: 'medium',
    title: 'Lollipop Party',
    mode: 'compound',
    themeId: 'candy_shop',
    objective: { type: 'compounds', targetCompounds: 8 },
    compoundPairIds: ['gumdrop', 'jellybean', 'candycane', 'popcorn'],
    starThresholds: [2100, 2900, 3900],
    startingPowerUps: { universal: 2, swap: 2, remove: 2 },
  },
  {
    stageNumber: 16,
    difficulty: 'medium',
    title: 'Sugar High Score',
    mode: 'ladder',
    themeId: 'candy_shop',
    objective: { type: 'score', targetScore: 2600 },
    starThresholds: [2600, 3600, 4800],
    startingPowerUps: { universal: 2, swap: 2, remove: 2 },
  },
  {
    stageNumber: 17,
    difficulty: 'medium',
    title: 'Berry Torte Tower',
    mode: 'ladder',
    themeId: 'berry_bakery',
    objective: { type: 'reach_tier', targetTier: 6 }, // TORTE
    starThresholds: [2400, 3500, 4900],
    startingPowerUps: { universal: 2, swap: 2, remove: 2 },
  },
  {
    stageNumber: 18,
    difficulty: 'medium',
    title: 'Ice Cream Social',
    mode: 'compound',
    themeId: 'soda_parlor',
    objective: { type: 'compounds', targetCompounds: 8 },
    compoundPairIds: ['milkshake', 'snowcone', 'icecream', 'moonpie'],
    starThresholds: [2200, 3100, 4200],
    startingPowerUps: { universal: 2, swap: 2, remove: 2 },
  },
  {
    stageNumber: 19,
    difficulty: 'medium',
    title: 'Gateau Grand',
    mode: 'ladder',
    themeId: 'choco_factory',
    objective: { type: 'reach_tier', targetTier: 6 }, // GATEAU
    starThresholds: [2500, 3600, 5000],
    startingPowerUps: { universal: 2, swap: 2, remove: 2 },
  },
  {
    stageNumber: 20,
    difficulty: 'medium',
    title: 'Parfait Summit',
    mode: 'ladder',
    themeId: 'soda_parlor',
    objective: { type: 'reach_tier', targetTier: 6 }, // PARFAIT
    starThresholds: [2600, 3700, 5200],
    startingPowerUps: { universal: 2, swap: 2, remove: 2 },
  },

  // ── HARD (Stages 21–30) ───────────────────────────────────────────────
  {
    stageNumber: 21,
    difficulty: 'hard',
    title: 'Double Cake Rush',
    mode: 'ladder',
    themeId: 'candy_shop',
    objective: { type: 'score', targetScore: 3800 },
    starThresholds: [3800, 5200, 6800],
    startingPowerUps: { universal: 1, swap: 2, remove: 2 },
  },
  {
    stageNumber: 22,
    difficulty: 'hard',
    title: 'Confection Chaos',
    mode: 'compound',
    themeId: 'candy_shop',
    objective: { type: 'compounds', targetCompounds: 10 },
    compoundPairIds: ['cupcake', 'honeycomb', 'candycane', 'icecream'],
    starThresholds: [2800, 3900, 5200],
    startingPowerUps: { universal: 1, swap: 2, remove: 2 },
  },
  {
    stageNumber: 23,
    difficulty: 'hard',
    title: 'Royal Sundae',
    mode: 'ladder',
    themeId: 'berry_bakery',
    objective: { type: 'reach_tier', targetTier: 6 }, // TORTE
    starThresholds: [3000, 4400, 6000],
    startingPowerUps: { universal: 1, swap: 2, remove: 2 },
  },
  {
    stageNumber: 24,
    difficulty: 'hard',
    title: 'Butterscotch Blitz',
    mode: 'compound',
    themeId: 'choco_factory',
    objective: { type: 'compounds', targetCompounds: 11 },
    compoundPairIds: ['pancake', 'strawberry', 'popcorn', 'moonpie'],
    starThresholds: [3100, 4300, 5800],
    startingPowerUps: { universal: 1, swap: 2, remove: 2 },
  },
  {
    stageNumber: 25,
    difficulty: 'hard',
    title: 'Cocoa Crown',
    mode: 'ladder',
    themeId: 'choco_factory',
    objective: { type: 'score', targetScore: 4500 },
    starThresholds: [4500, 6000, 7800],
    startingPowerUps: { universal: 1, swap: 2, remove: 2 },
  },
  {
    stageNumber: 26,
    difficulty: 'hard',
    title: 'Sweetheart Frenzy',
    mode: 'compound',
    themeId: 'berry_bakery',
    objective: { type: 'compounds', targetCompounds: 12 },
    compoundPairIds: ['cupcake', 'milkshake', 'strawberry', 'snowcone'],
    starThresholds: [3400, 4700, 6200],
    startingPowerUps: { universal: 1, swap: 2, remove: 2 },
  },
  {
    stageNumber: 27,
    difficulty: 'hard',
    title: 'Soda Kingdom',
    mode: 'ladder',
    themeId: 'soda_parlor',
    objective: { type: 'score', targetScore: 5200 },
    starThresholds: [5200, 6800, 8600],
    startingPowerUps: { universal: 1, swap: 2, remove: 2 },
  },
  {
    stageNumber: 28,
    difficulty: 'hard',
    title: 'Grand Sugar Rush',
    mode: 'compound',
    themeId: 'candy_shop',
    objective: { type: 'compounds', targetCompounds: 13 },
    compoundPairIds: ['gumdrop', 'jellybean', 'honeycomb', 'candycane'],
    starThresholds: [3800, 5200, 6800],
    startingPowerUps: { universal: 1, swap: 2, remove: 2 },
  },
  {
    stageNumber: 29,
    difficulty: 'hard',
    title: 'Golden Banquet',
    mode: 'ladder',
    themeId: 'candy_shop',
    objective: { type: 'score', targetScore: 6000 },
    starThresholds: [6000, 7800, 9800],
    startingPowerUps: { universal: 1, swap: 2, remove: 2 },
  },
  {
    stageNumber: 30,
    difficulty: 'hard',
    title: 'The Royal Feast',
    mode: 'ladder',
    themeId: 'candy_shop',
    objective: { type: 'reach_tier', targetTier: 7 }, // FEAST
    starThresholds: [5500, 7500, 10000],
    startingPowerUps: { universal: 2, swap: 2, remove: 2 },
  },
];

export const FUSEIT_TOTAL_STAGES = FUSEIT_STAGES.length;

export function getFuseItStage(stageNumber: number): FuseItStageDefinition | undefined {
  return FUSEIT_STAGES.find((s) => s.stageNumber === stageNumber);
}
