import { PIECEIT_TOTAL_STAGES } from '../../../shared/pieceit/stagesCatalog';
import {
  PieceItDifficulty,
  PieceItProgressionState,
  PieceItStageProgressRecord,
  PieceItStageResultPayload,
} from '../../../shared/pieceit/types';
import { api } from '../../services/api';

const STORAGE_KEY_PREFIX = 'enscribe_pieceit_progress_v1_';

export function createDefaultPieceItProgress(playerId: string): PieceItProgressionState {
  return {
    playerId,
    unlockedUpToByDifficulty: {
      easy: 1,
      medium: 11,
      hard: 21,
    },
    lastSelectedDifficulty: 'easy',
    totalScore: 0,
    completedStagesCount: 0,
    stages: {},
    updatedAtMs: Date.now(),
  };
}

function getStorageKey(playerId: string): string {
  const safe = (playerId || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${STORAGE_KEY_PREFIX}${safe}`;
}

function stageDifficulty(sn: number): PieceItDifficulty {
  if (sn <= 10) return 'easy';
  if (sn <= 20) return 'medium';
  return 'hard';
}

export function isPieceItStageUnlocked(
  progression: PieceItProgressionState,
  stageNumber: number
): boolean {
  if (progression.stages[stageNumber]?.completed) return true;
  if (stageNumber === 1 || stageNumber === 11 || stageNumber === 21) return true;
  if (stageNumber <= 10) {
    return stageNumber <= (progression.unlockedUpToByDifficulty?.easy ?? 1);
  }
  if (stageNumber <= 20) {
    return stageNumber <= (progression.unlockedUpToByDifficulty?.medium ?? 11);
  }
  return stageNumber <= (progression.unlockedUpToByDifficulty?.hard ?? 21);
}

function computeUnlockedMap(
  stages: Record<number, PieceItStageProgressRecord>,
  prev?: Partial<Record<PieceItDifficulty, number>>
): Record<PieceItDifficulty, number> {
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
    easy: Math.max(prev?.easy ?? 1, Math.min(10, maxEasy + 1)),
    medium: Math.max(prev?.medium ?? 11, Math.min(20, maxMed + 1)),
    hard: Math.max(prev?.hard ?? 21, Math.min(30, maxHard + 1)),
  };
}

export function loadLocalPieceItProgress(playerId: string): PieceItProgressionState {
  try {
    const raw = localStorage.getItem(getStorageKey(playerId));
    if (!raw) return createDefaultPieceItProgress(playerId);
    const parsed = JSON.parse(raw) as PieceItProgressionState;
    if (!parsed || typeof parsed !== 'object') return createDefaultPieceItProgress(playerId);
    const stages = parsed.stages && typeof parsed.stages === 'object' ? parsed.stages : {};
    return {
      ...createDefaultPieceItProgress(playerId),
      ...parsed,
      playerId,
      stages,
      unlockedUpToByDifficulty: computeUnlockedMap(stages, parsed.unlockedUpToByDifficulty),
    };
  } catch {
    return createDefaultPieceItProgress(playerId);
  }
}

export function saveLocalPieceItProgress(progress: PieceItProgressionState): void {
  try {
    localStorage.setItem(getStorageKey(progress.playerId), JSON.stringify(progress));
  } catch {
    // ignore storage quota errors
  }
}

export function mergePieceItProgress(
  local: PieceItProgressionState,
  remote: PieceItProgressionState
): PieceItProgressionState {
  const stages: Record<number, PieceItStageProgressRecord> = {};
  const allNums = new Set<number>([
    ...Object.keys(local.stages).map(Number),
    ...Object.keys(remote.stages).map(Number),
  ]);

  let completedCount = 0;
  let totalBestScore = 0;

  for (const sn of allNums) {
    if (!Number.isInteger(sn) || sn < 1 || sn > PIECEIT_TOTAL_STAGES) continue;
    const a = local.stages[sn];
    const b = remote.stages[sn];
    let fewest: number | null = null;
    if (a?.fewestPiecesPlaced != null && b?.fewestPiecesPlaced != null) {
      fewest = Math.min(a.fewestPiecesPlaced, b.fewestPiecesPlaced);
    } else {
      fewest = a?.fewestPiecesPlaced ?? b?.fewestPiecesPlaced ?? null;
    }

    const merged: PieceItStageProgressRecord = {
      stageNumber: sn,
      completed: Boolean(a?.completed || b?.completed),
      bestScore: Math.max(a?.bestScore ?? 0, b?.bestScore ?? 0),
      bestStars: Math.max(a?.bestStars ?? 0, b?.bestStars ?? 0),
      fewestPiecesPlaced: fewest,
      attempts: Math.max(a?.attempts ?? 0, b?.attempts ?? 0),
      completedAtMs: a?.completedAtMs ?? b?.completedAtMs ?? null,
    };
    stages[sn] = merged;
    totalBestScore += merged.bestScore;
    if (merged.completed) completedCount++;
  }

  return {
    playerId: local.playerId || remote.playerId,
    unlockedUpToByDifficulty: {
      easy: Math.max(
        local.unlockedUpToByDifficulty?.easy ?? 1,
        remote.unlockedUpToByDifficulty?.easy ?? 1,
        computeUnlockedMap(stages).easy
      ),
      medium: Math.max(
        local.unlockedUpToByDifficulty?.medium ?? 11,
        remote.unlockedUpToByDifficulty?.medium ?? 11,
        computeUnlockedMap(stages).medium
      ),
      hard: Math.max(
        local.unlockedUpToByDifficulty?.hard ?? 21,
        remote.unlockedUpToByDifficulty?.hard ?? 21,
        computeUnlockedMap(stages).hard
      ),
    },
    lastSelectedDifficulty:
      local.updatedAtMs >= remote.updatedAtMs
        ? local.lastSelectedDifficulty
        : remote.lastSelectedDifficulty,
    totalScore: Math.max(local.totalScore, remote.totalScore, totalBestScore),
    completedStagesCount: completedCount,
    stages,
    updatedAtMs: Math.max(local.updatedAtMs, remote.updatedAtMs, Date.now()),
  };
}

export function applyPieceItStageResultLocally(
  current: PieceItProgressionState,
  payload: PieceItStageResultPayload
): PieceItProgressionState {
  const sn = Math.max(1, Math.min(PIECEIT_TOTAL_STAGES, payload.stageNumber));
  const prev = current.stages[sn];
  const now = Date.now();
  const completed = Boolean(payload.completed);
  const stars = completed ? Math.max(1, Math.min(3, payload.stars)) : 0;

  const updatedStage: PieceItStageProgressRecord = {
    stageNumber: sn,
    completed: Boolean(prev?.completed || completed),
    bestScore: Math.max(prev?.bestScore ?? 0, payload.score),
    bestStars: Math.max(prev?.bestStars ?? 0, stars),
    fewestPiecesPlaced: completed
      ? prev?.fewestPiecesPlaced != null
        ? Math.min(prev.fewestPiecesPlaced, payload.piecesPlaced)
        : payload.piecesPlaced
      : (prev?.fewestPiecesPlaced ?? null),
    attempts: (prev?.attempts ?? 0) + 1,
    completedAtMs: prev?.completedAtMs ?? (completed ? now : null),
  };

  const nextStages = {
    ...current.stages,
    [sn]: updatedStage,
  };

  let completedCount = 0;
  let totalBestScore = 0;
  for (const rec of Object.values(nextStages)) {
    totalBestScore += rec.bestScore;
    if (rec.completed) completedCount++;
  }

  const next: PieceItProgressionState = {
    ...current,
    unlockedUpToByDifficulty: computeUnlockedMap(nextStages, current.unlockedUpToByDifficulty),
    lastSelectedDifficulty: stageDifficulty(sn),
    totalScore: Math.max(current.totalScore, totalBestScore),
    completedStagesCount: completedCount,
    stages: nextStages,
    updatedAtMs: now,
  };

  saveLocalPieceItProgress(next);
  return next;
}

export async function loadPieceItProgressSynced(
  playerId: string,
  isOffline: boolean
): Promise<PieceItProgressionState> {
  const local = loadLocalPieceItProgress(playerId);
  if (isOffline || !playerId || playerId.startsWith('guest_offline_')) {
    return local;
  }

  try {
    const remote = await api.getPieceItProgress(playerId);
    const merged = mergePieceItProgress(local, remote);
    saveLocalPieceItProgress(merged);
    return merged;
  } catch {
    return local;
  }
}

export async function recordPieceItStageResultSynced(
  playerId: string,
  current: PieceItProgressionState,
  payload: PieceItStageResultPayload,
  isOffline: boolean
): Promise<PieceItProgressionState> {
  const localUpdated = applyPieceItStageResultLocally(current, payload);
  if (isOffline || !playerId || playerId.startsWith('guest_offline_')) {
    return localUpdated;
  }

  try {
    const remote = await api.recordPieceItStageResult(playerId, payload);
    const merged = mergePieceItProgress(localUpdated, remote);
    saveLocalPieceItProgress(merged);
    return merged;
  } catch {
    return localUpdated;
  }
}
