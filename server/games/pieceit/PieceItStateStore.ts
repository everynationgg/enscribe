import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { PIECEIT_TOTAL_STAGES } from '../../../shared/pieceit/stagesCatalog.js';
import {
  PieceItDifficulty,
  PieceItProgressionState,
  PieceItStageProgressRecord,
  PieceItStageResultPayload,
} from '../../../shared/pieceit/types.js';

export function createEmptyPieceItProgression(playerId: string): PieceItProgressionState {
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

function clampStage(n: number): number {
  return Math.max(1, Math.min(PIECEIT_TOTAL_STAGES, Math.floor(Number(n) || 1)));
}

function stageDifficulty(sn: number): PieceItDifficulty {
  if (sn <= 10) return 'easy';
  if (sn <= 20) return 'medium';
  return 'hard';
}

export class PieceItStateStore {
  private supabase: SupabaseClient | null = null;
  private migrationPending = false;
  private loggedWarning = false;
  private memProgress = new Map<string, PieceItProgressionState>();
  private opLocks = new Map<string, Promise<void>>();

  constructor(options: { forceLocalMemory?: boolean } = {}) {
    if (!options.forceLocalMemory) {
      const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(
        /\/+$/,
        ''
      );
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
      if (url && serviceKey) {
        this.supabase = createClient(url, serviceKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
      }
    }
  }

  private usePostgres(): boolean {
    return Boolean(this.supabase && !this.migrationPending);
  }

  private isMissingTableOrRpc(error: any): boolean {
    const code = String(error?.code || '');
    const msg = String(error?.message || '').toLowerCase();
    return (
      code === '42P01' ||
      code === '42883' ||
      code === 'PGRST205' ||
      code === 'PGRST202' ||
      msg.includes('does not exist') ||
      msg.includes('could not find the table') ||
      msg.includes('could not find the function')
    );
  }

  private handleDbError(error: any, context: string): void {
    if (this.isMissingTableOrRpc(error)) {
      this.migrationPending = true;
      if (!this.loggedWarning) {
        this.loggedWarning = true;
        console.warn(
          '[PieceItStateStore] Migration 007 not applied yet; continuing cleanly with in-memory store.'
        );
      }
      return;
    }
    console.warn(`[PieceItStateStore] Supabase warning (${context}):`, error?.message || error);
  }

  private async withPlayerLock<T>(playerId: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.opLocks.get(playerId) ?? Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.opLocks.set(playerId, next);
    await prev.catch(() => undefined);
    try {
      return await fn();
    } finally {
      release();
      if (this.opLocks.get(playerId) === next) {
        this.opLocks.delete(playerId);
      }
    }
  }

  private computeUnlockedMap(
    stages: Record<number, PieceItStageProgressRecord>,
    prev?: Record<PieceItDifficulty, number>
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

  private updateMemProgress(
    playerId: string,
    payload: PieceItStageResultPayload
  ): PieceItProgressionState {
    const current = this.memProgress.get(playerId) ?? createEmptyPieceItProgression(playerId);
    const sn = clampStage(payload.stageNumber);
    const prev = current.stages[sn];
    const completed = Boolean(payload.completed);
    const score = Math.max(0, Math.floor(Number(payload.score) || 0));
    const stars = completed ? Math.max(1, Math.min(3, Math.floor(Number(payload.stars) || 1))) : 0;
    const pieces = Math.max(1, Math.floor(Number(payload.piecesPlaced) || 1));
    const now = Date.now();

    const mergedStage: PieceItStageProgressRecord = {
      stageNumber: sn,
      completed: Boolean(prev?.completed || completed),
      bestScore: Math.max(prev?.bestScore ?? 0, score),
      bestStars: Math.max(prev?.bestStars ?? 0, stars),
      fewestPiecesPlaced: completed
        ? prev?.fewestPiecesPlaced !== null && prev?.fewestPiecesPlaced !== undefined
          ? Math.min(prev.fewestPiecesPlaced, pieces)
          : pieces
        : (prev?.fewestPiecesPlaced ?? null),
      attempts: (prev?.attempts ?? 0) + 1,
      completedAtMs: prev?.completedAtMs ?? (completed ? now : null),
    };

    const nextStages = {
      ...current.stages,
      [sn]: mergedStage,
    };

    let completedCount = 0;
    let totalBestScore = 0;
    for (const rec of Object.values(nextStages)) {
      totalBestScore += rec.bestScore;
      if (rec.completed) completedCount++;
    }

    const updated: PieceItProgressionState = {
      playerId,
      unlockedUpToByDifficulty: this.computeUnlockedMap(
        nextStages,
        current.unlockedUpToByDifficulty
      ),
      lastSelectedDifficulty: stageDifficulty(sn),
      totalScore: Math.max(current.totalScore, totalBestScore),
      completedStagesCount: completedCount,
      stages: nextStages,
      updatedAtMs: now,
    };

    this.memProgress.set(playerId, updated);
    return updated;
  }

  async getProgress(playerId: string): Promise<PieceItProgressionState> {
    const pid = playerId.trim();
    if (!pid) return createEmptyPieceItProgression('');

    if (this.usePostgres()) {
      try {
        const [{ data: summary, error: sumErr }, { data: rows, error: rowErr }] = await Promise.all(
          [
            this.supabase!
              .from('pieceit_player_summary')
              .select('*')
              .eq('player_id', pid)
              .maybeSingle(),
            this.supabase!
              .from('pieceit_stage_progress')
              .select('*')
              .eq('player_id', pid)
              .order('stage_number', { ascending: true }),
          ]
        );
        if (sumErr) throw sumErr;
        if (rowErr) throw rowErr;

        const stages: Record<number, PieceItStageProgressRecord> = {};
        let completedCount = 0;
        let totalBestScore = 0;
        for (const r of rows ?? []) {
          const sn = clampStage(r.stage_number);
          const rec: PieceItStageProgressRecord = {
            stageNumber: sn,
            completed: Boolean(r.completed),
            bestScore: Number(r.best_score) || 0,
            bestStars: Number(r.best_stars) || 0,
            fewestPiecesPlaced:
              r.fewest_pieces_placed !== null && r.fewest_pieces_placed !== undefined
                ? Number(r.fewest_pieces_placed)
                : null,
            attempts: Number(r.attempts) || 0,
            completedAtMs: r.completed_at ? new Date(r.completed_at).getTime() : null,
          };
          stages[sn] = rec;
          totalBestScore += rec.bestScore;
          if (rec.completed) completedCount++;
        }

        const rawDiff = String(summary?.last_difficulty || 'easy');
        const lastDiff: PieceItDifficulty =
          rawDiff === 'medium' || rawDiff === 'hard' ? rawDiff : 'easy';

        const prog: PieceItProgressionState = {
          playerId: pid,
          unlockedUpToByDifficulty: this.computeUnlockedMap(stages, {
            easy: Number(summary?.unlocked_easy) || 1,
            medium: Number(summary?.unlocked_medium) || 11,
            hard: Number(summary?.unlocked_hard) || 21,
          }),
          lastSelectedDifficulty: lastDiff,
          totalScore: Math.max(Number(summary?.total_score) || 0, totalBestScore),
          completedStagesCount: completedCount,
          stages,
          updatedAtMs: summary?.updated_at ? new Date(summary.updated_at).getTime() : Date.now(),
        };
        this.memProgress.set(pid, prog);
        return prog;
      } catch (err) {
        this.handleDbError(err, 'getProgress');
      }
    }

    return this.memProgress.get(pid) ?? createEmptyPieceItProgression(pid);
  }

  async recordStageResult(
    playerId: string,
    payload: PieceItStageResultPayload
  ): Promise<PieceItProgressionState> {
    const pid = playerId.trim();
    if (!pid) return createEmptyPieceItProgression('');

    return this.withPlayerLock(pid, async () => {
      if (this.usePostgres()) {
        try {
          const { error } = await this.supabase!.rpc('record_pieceit_stage_result', {
            p_player_id: pid,
            p_stage_number: clampStage(payload.stageNumber),
            p_completed: Boolean(payload.completed),
            p_score: Math.max(0, Math.floor(Number(payload.score) || 0)),
            p_stars: Math.max(0, Math.min(3, Math.floor(Number(payload.stars) || 0))),
            p_pieces_placed: Math.max(1, Math.floor(Number(payload.piecesPlaced) || 1)),
          });
          if (error) throw error;
          return await this.getProgress(pid);
        } catch (err) {
          this.handleDbError(err, 'recordStageResult');
        }
      }

      return this.updateMemProgress(pid, payload);
    });
  }
}
