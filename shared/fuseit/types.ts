export type FuseItDifficulty = 'easy' | 'medium' | 'hard';

export type FuseItMode = 'ladder' | 'compound';

export type FuseItThemeId = 'candy_shop' | 'berry_bakery' | 'choco_factory' | 'soda_parlor';

export type FuseItCandySpriteId = string;

export interface FuseItTierSpec {
  tier: number; // 0..7
  word: string;
  spriteId: FuseItCandySpriteId;
  radius: number;
  color: string;
  pts: number;
}

export interface FuseItThemePack {
  id: FuseItThemeId;
  name: string;
  subtitle: string;
  accentColor: string;
  tiers: FuseItTierSpec[];
}

export interface FuseItCompoundPair {
  id: string;
  a: string;
  b: string;
  result: string;
  colorA: string;
  colorB: string;
  spriteA: FuseItCandySpriteId;
  spriteB: FuseItCandySpriteId;
  resultSprite: FuseItCandySpriteId;
  pts: number;
}

export interface FuseItStageObjective {
  type: 'reach_tier' | 'score' | 'compounds';
  targetTier?: number; // 0..7 for ladder
  targetScore?: number;
  targetCompounds?: number;
}

export interface FuseItStageDefinition {
  stageNumber: number; // 1..30
  difficulty: FuseItDifficulty;
  title: string;
  mode: FuseItMode;
  themeId: FuseItThemeId;
  objective: FuseItStageObjective;
  compoundPairIds?: string[];
  starThresholds: [number, number, number];
  startingPowerUps: {
    universal: number;
    swap: number;
    remove: number;
  };
}

export interface FuseItOrbSpec {
  kind: 'ladder' | 'compound_root' | 'wild';
  tier?: number;
  word: string;
  spriteId: FuseItCandySpriteId;
  radius: number;
  color: string;
  charge?: number; // 1..3 in compound mode
  wild: boolean;
}

export interface FuseItMergeResolution {
  type: 'replace' | 'compound_pop' | 'super_pop';
  spec?: FuseItOrbSpec;
  resultWord: string;
  resultSpriteId?: FuseItCandySpriteId;
  pts: number;
  isCompound: boolean;
  reachedTier?: number;
  label: string;
}

export interface FuseItStageProgressRecord {
  stageNumber: number;
  completed: boolean;
  bestScore: number;
  bestStars: number;
  attempts: number;
  completedAtMs: number | null;
}

export interface FuseItProgressionState {
  playerId: string;
  unlockedUpToByDifficulty: Record<FuseItDifficulty, number>;
  lastSelectedDifficulty: FuseItDifficulty;
  bestEndlessLadderScore: number;
  bestEndlessCompoundScore: number;
  highestTierForged: number;
  totalCompoundsMade: number;
  totalScore: number;
  completedStagesCount: number;
  stages: Record<number, FuseItStageProgressRecord>;
  updatedAtMs: number;
}

export interface FuseItStageResultPayload {
  stageNumber: number;
  completed: boolean;
  score: number;
  stars: number;
  highestTier?: number;
  compoundsMade?: number;
}

export interface FuseItEndlessResultPayload {
  mode: FuseItMode;
  score: number;
  highestTier?: number;
  compoundsMade?: number;
}
