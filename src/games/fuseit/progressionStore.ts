import {
  FuseItDifficulty,
  FuseItEndlessResultPayload,
  FuseItProgressionState,
  FuseItStageProgressRecord,
  FuseItStageResultPayload,
} from '../../../shared/fuseit/types';
import { api } from '../../services/api';

const STORAGE_KEY_PREFIX = 'enscribe_fuseit_progress_v1_';

export function createDefaultFuseItProgress(playerId: string): FuseItProgressionState {
  return {
    playerId,
    unlockedUpToByDifficulty: {
      easy: 1,
      medium: 11,
      hard: 21,
    },
    lastSelectedDifficulty: 'easy',
    bestEndlessLadderScore: 0,
    bestEndlessCompoundScore: 0,
    highestTierForged: 0,
    totalCompoundsMade: 0,
    totalScore: 0,
    completedStagesCount: 0,
    stages: {},
    updatedAtMs: Date.now(),
  };
}

function stageDifficulty(stageNumber: number): FuseItDifficulty {
  if (stageNumber <= 10) return 'easy';
  if (stageNumber <= 20) return 'medium';
  return 'hard';
}

export function isFuseItStageUnlocked(
  progression: FuseItProgressionState,
  stageNumber: number
): boolean {
  const diff = stageDifficulty(stageNumber);
  const unlockedUpTo = progression.unlockedUpToByDifficulty?.[diff] ?? (diff === 'easy' ? 1 : diff === 'medium' ? 11 : 21);
  return stageNumber <= unlockedUpTo;
}

function computeUnlockedMap(
  stages: Record<number, FuseItStageProgressRecord>,
  prev?: Record<FuseItDifficulty, number>
): Record<FuseItDifficulty, number> {
  let maxEasy = 0;
  let maxMed = 10;
  let maxHard = 20;
  for (const rec of Object.values(stages)) {
    if (!rec.completed) continue;
    if (rec.stageNumber <= 10 && rec.stageNumber > maxEasy) maxEasy = rec.stageNumber;
    else if (rec.stageNumber <= 20 && rec.stageNumber > maxMed) maxMed = rec.stageNumber;
    else if (rec.stageNumber > maxHard) maxHard = rec.stageNumber;
  }
  return {
    easy: Math.min(10, Math.max(1, prev?.easy ?? 1, maxEasy + 1)),
    medium: Math.min(20, Math.max(11, prev?.medium ?? 11, maxMed + 1)),
    hard: Math.min(30, Math.max(21, prev?.hard ?? 21, maxHard + 1)),
  };
}

function mergeProgress(a: FuseItProgressionState, b: FuseItProgressionState): FuseItProgressionState {
  const mergedStages: Record<number, FuseItStageProgressRecord> = { ...a.stages };
  for (const [k, rec] of Object.entries(b.stages || {})) {
    const sn = Number(k);
    const prev = mergedStages[sn];
    if (!prev) {
      mergedStages[sn] = rec;
    } else {
      mergedStages[sn] = {
        stageNumber: sn,
        completed: prev.completed || rec.completed,
        bestScore: Math.max(prev.bestScore, rec.bestScore),
        bestStars: Math.max(prev.bestStars, rec.bestStars),
        attempts: Math.max(prev.attempts, rec.attempts),
        completedAtMs: prev.completedAtMs ?? rec.completedAtMs,
      };
    }
  }
  const unlocked = computeUnlockedMap(mergedStages, {
    easy: Math.max(a.unlockedUpToByDifficulty.easy, b.unlockedUpToByDifficulty.easy),
    medium: Math.max(a.unlockedUpToByDifficulty.medium, b.unlockedUpToByDifficulty.medium),
    hard: Math.max(a.unlockedUpToByDifficulty.hard, b.unlockedUpToByDifficulty.hard),
  });
  return {
    playerId: b.playerId || a.playerId,
    unlockedUpToByDifficulty: unlocked,
    lastSelectedDifficulty: b.updatedAtMs >= a.updatedAtMs ? b.lastSelectedDifficulty : a.lastSelectedDifficulty,
    bestEndlessLadderScore: Math.max(a.bestEndlessLadderScore, b.bestEndlessLadderScore),
    bestEndlessCompoundScore: Math.max(a.bestEndlessCompoundScore, b.bestEndlessCompoundScore),
    highestTierForged: Math.max(a.highestTierForged, b.highestTierForged),
    totalCompoundsMade: Math.max(a.totalCompoundsMade, b.totalCompoundsMade),
    completedStagesCount: Object.values(mergedStages).filter((s) => s.completed).length,
    totalScore: Object.values(mergedStages).reduce((acc, s) => acc + s.bestScore, 0),
    stages: mergedStages,
    updatedAtMs: Math.max(a.updatedAtMs, b.updatedAtMs),
  };
}

export function loadLocalFuseItProgress(playerId: string): FuseItProgressionState {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_KEY_PREFIX}${playerId}`);
    if (!raw) return createDefaultFuseItProgress(playerId);
    const parsed = JSON.parse(raw) as FuseItProgressionState;
    return mergeProgress(createDefaultFuseItProgress(playerId), parsed);
  } catch {
    return createDefaultFuseItProgress(playerId);
  }
}

export function saveLocalFuseItProgress(state: FuseItProgressionState): void {
  try {
    window.localStorage.setItem(`${STORAGE_KEY_PREFIX}${state.playerId}`, JSON.stringify(state));
  } catch {
    // ignore quota issues
  }
}

export async function loadFuseItProgressSynced(playerId: string): Promise<FuseItProgressionState> {
  const local = loadLocalFuseItProgress(playerId);
  try {
    const remote = await api.getFuseItProgress(playerId);
    const merged = mergeProgress(local, remote);
    saveLocalFuseItProgress(merged);
    return merged;
  } catch {
    return local;
  }
}

export async function recordFuseItStageResultSynced(
  playerId: string,
  payload: FuseItStageResultPayload
): Promise<FuseItProgressionState> {
  const local = loadLocalFuseItProgress(playerId);
  const prev = local.stages[payload.stageNumber];
  const nextRec: FuseItStageProgressRecord = {
    stageNumber: payload.stageNumber,
    completed: Boolean(prev?.completed || payload.completed),
    bestScore: Math.max(prev?.bestScore ?? 0, payload.score),
    bestStars: Math.max(prev?.bestStars ?? 0, payload.completed ? payload.stars : 0),
    attempts: (prev?.attempts ?? 0) + 1,
    completedAtMs: prev?.completedAtMs ?? (payload.completed ? Date.now() : null),
  };
  local.stages[payload.stageNumber] = nextRec;
  local.unlockedUpToByDifficulty = computeUnlockedMap(local.stages, local.unlockedUpToByDifficulty);
  local.lastSelectedDifficulty = stageDifficulty(payload.stageNumber);
  local.highestTierForged = Math.max(local.highestTierForged, payload.highestTier ?? 0);
  local.totalCompoundsMade += payload.compoundsMade ?? 0;
  local.completedStagesCount = Object.values(local.stages).filter((s) => s.completed).length;
  local.totalScore = Object.values(local.stages).reduce((acc, s) => acc + s.bestScore, 0);
  local.updatedAtMs = Date.now();
  saveLocalFuseItProgress(local);

  try {
    const remote = await api.recordFuseItStageResult(playerId, payload);
    const merged = mergeProgress(local, remote);
    saveLocalFuseItProgress(merged);
    return merged;
  } catch {
    return local;
  }
}

export async function recordFuseItEndlessResultSynced(
  playerId: string,
  payload: FuseItEndlessResultPayload
): Promise<FuseItProgressionState> {
  const local = loadLocalFuseItProgress(playerId);
  if (payload.mode === 'compound') {
    local.bestEndlessCompoundScore = Math.max(local.bestEndlessCompoundScore, payload.score);
  } else {
    local.bestEndlessLadderScore = Math.max(local.bestEndlessLadderScore, payload.score);
  }
  local.highestTierForged = Math.max(local.highestTierForged, payload.highestTier ?? 0);
  local.totalCompoundsMade += payload.compoundsMade ?? 0;
  local.updatedAtMs = Date.now();
  saveLocalFuseItProgress(local);

  try {
    const remote = await api.recordFuseItEndlessResult(playerId, payload);
    const merged = mergeProgress(local, remote);
    saveLocalFuseItProgress(merged);
    return merged;
  } catch {
    return local;
  }
}
