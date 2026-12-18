import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { FUSEIT_TOTAL_STAGES } from '../../../shared/fuseit/stagesCatalog.js';
import {
  FuseItDifficulty,
  FuseItEndlessResultPayload,
  FuseItProgressionState,
  FuseItStageProgressRecord,
  FuseItStageResultPayload,
} from '../../../shared/fuseit/types.js';

export function createEmptyFuseItProgression(playerId: string): FuseItProgressionState {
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

function clampStage(n: number): number {
  return Math.max(1, Math.min(FUSEIT_TOTAL_STAGES, Math.floor(Number(n) || 1)));
}

function stageDifficulty(sn: number): FuseItDifficulty {
  if (sn <= 10) return 'easy';
  if (sn <= 20) return 'medium';
  return 'hard';
}

export class FuseItStateStore {
  private supabase: SupabaseClient | null = null;
  private migrationPending = false;
  private loggedWarning = false;
  private memProgress = new Map<string, FuseItProgressionState>();
  private opLocks = new Map<string, Promise<void>>();

  constructor(options: { forceLocalMemory?: boolean } = {}) {
    if (!options.forceLocalMemory) {
      const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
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
        console.warn('[FuseItStateStore] Migration 008 not applied yet; continuing cleanly with in-memory store.');
      }
      return;
    }
    console.warn(`[FuseItStateStore] Supabase warning (${context}):`, error?.message || error);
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

  async getProgress(playerId: string): Promise<FuseItProgressionState> {
    const pid = String(playerId || '').trim();
    if (!pid) return createEmptyFuseItProgression('anonymous');

    if (this.usePostgres()) {
      try {
        const [{ data: sumRow, error: sumErr }, { data: stageRows, error: stErr }] = await Promise.all([
          this.supabase!.from('fuseit_player_summary').select('*').eq('player_id', pid).maybeSingle(),
          this.supabase!.from('fuseit_stage_progress').select('*').eq('player_id', pid),
        ]);
        if (sumErr) throw sumErr;
        if (stErr) throw stErr;

        const base = createEmptyFuseItProgression(pid);
        for (const r of stageRows || []) {
          const sn = clampStage(r.stage_number);
          base.stages[sn] = {
            stageNumber: sn,
            completed: Boolean(r.completed),
            bestScore: Number(r.best_score) || 0,
            bestStars: Number(r.best_stars) || 0,
            attempts: Number(r.attempts) || 0,
            completedAtMs: r.completed_at ? Date.parse(r.completed_at) : null,
          };
        }
        if (sumRow) {
          base.unlockedUpToByDifficulty = this.computeUnlockedMap(base.stages, {
            easy: Number(sumRow.unlocked_easy) || 1,
            medium: Number(sumRow.unlocked_medium) || 11,
            hard: Number(sumRow.unlocked_hard) || 21,
          });
          base.lastSelectedDifficulty = (sumRow.last_difficulty as FuseItDifficulty) || 'easy';
          base.bestEndlessLadderScore = Number(sumRow.best_endless_ladder_score) || 0;
          base.bestEndlessCompoundScore = Number(sumRow.best_endless_compound_score) || 0;
          base.highestTierForged = Number(sumRow.highest_tier_forged) || 0;
          base.totalCompoundsMade = Number(sumRow.total_compounds_made) || 0;
          base.totalScore = Number(sumRow.total_score) || 0;
          base.completedStagesCount = Number(sumRow.completed_stages_count) || 0;
          base.updatedAtMs = sumRow.updated_at ? Date.parse(sumRow.updated_at) : Date.now();
        } else {
          base.unlockedUpToByDifficulty = this.computeUnlockedMap(base.stages);
        }
        this.memProgress.set(pid, base);
        return base;
      } catch (err) {
        this.handleDbError(err, 'getProgress');
      }
    }

    const existing = this.memProgress.get(pid);
    if (existing) return existing;
    const fresh = createEmptyFuseItProgression(pid);
    this.memProgress.set(pid, fresh);
    return fresh;
  }

  async recordStageResult(playerId: string, payload: FuseItStageResultPayload): Promise<FuseItProgressionState> {
    const pid = String(playerId || '').trim();
    if (!pid) return createEmptyFuseItProgression('anonymous');

    return this.withPlayerLock(pid, async () => {
      const stageNumber = clampStage(payload.stageNumber);
      const completed = Boolean(payload.completed);
      const score = Math.max(0, Math.floor(Number(payload.score) || 0));
      const stars = completed ? Math.max(1, Math.min(3, Math.floor(Number(payload.stars) || 1))) : 0;
      const highestTier = Math.max(0, Math.min(7, Math.floor(Number(payload.highestTier) || 0)));
      const compoundsMade = Math.max(0, Math.floor(Number(payload.compoundsMade) || 0));

      if (this.usePostgres()) {
        try {
          const { error } = await this.supabase!.rpc('record_fuseit_stage_result', {
            p_player_id: pid,
            p_stage_number: stageNumber,
            p_completed: completed,
            p_score: score,
            p_stars: stars,
            p_highest_tier: highestTier,
            p_compounds_made: compoundsMade,
          });
          if (error) throw error;
          return await this.getProgress(pid);
        } catch (err) {
          this.handleDbError(err, 'recordStageResult');
        }
      }

      const cur = this.memProgress.get(pid) ?? createEmptyFuseItProgression(pid);
      const prev = cur.stages[stageNumber];
      const nextRec: FuseItStageProgressRecord = {
        stageNumber,
        completed: Boolean(prev?.completed || completed),
        bestScore: Math.max(prev?.bestScore ?? 0, score),
        bestStars: Math.max(prev?.bestStars ?? 0, stars),
        attempts: (prev?.attempts ?? 0) + 1,
        completedAtMs: prev?.completedAtMs ?? (completed ? Date.now() : null),
      };
      cur.stages[stageNumber] = nextRec;
      cur.unlockedUpToByDifficulty = this.computeUnlockedMap(cur.stages, cur.unlockedUpToByDifficulty);
      cur.lastSelectedDifficulty = stageDifficulty(stageNumber);
      cur.highestTierForged = Math.max(cur.highestTierForged, highestTier);
      cur.totalCompoundsMade += compoundsMade;
      cur.completedStagesCount = Object.values(cur.stages).filter((s) => s.completed).length;
      cur.totalScore = Object.values(cur.stages).reduce((acc, s) => acc + s.bestScore, 0);
      cur.updatedAtMs = Date.now();
      this.memProgress.set(pid, cur);
      return cur;
    });
  }

  async recordEndlessResult(playerId: string, payload: FuseItEndlessResultPayload): Promise<FuseItProgressionState> {
    const pid = String(playerId || '').trim();
    if (!pid) return createEmptyFuseItProgression('anonymous');

    return this.withPlayerLock(pid, async () => {
      const mode = payload.mode === 'compound' ? 'compound' : 'ladder';
      const score = Math.max(0, Math.floor(Number(payload.score) || 0));
      const highestTier = Math.max(0, Math.min(7, Math.floor(Number(payload.highestTier) || 0)));
      const compoundsMade = Math.max(0, Math.floor(Number(payload.compoundsMade) || 0));

      if (this.usePostgres()) {
        try {
          const { error } = await this.supabase!.rpc('record_fuseit_endless_result', {
            p_player_id: pid,
            p_mode: mode,
            p_score: score,
            p_highest_tier: highestTier,
            p_compounds_made: compoundsMade,
          });
          if (error) throw error;
          return await this.getProgress(pid);
        } catch (err) {
          this.handleDbError(err, 'recordEndlessResult');
        }
      }

      const cur = this.memProgress.get(pid) ?? createEmptyFuseItProgression(pid);
      if (mode === 'compound') {
        cur.bestEndlessCompoundScore = Math.max(cur.bestEndlessCompoundScore, score);
      } else {
        cur.bestEndlessLadderScore = Math.max(cur.bestEndlessLadderScore, score);
      }
      cur.highestTierForged = Math.max(cur.highestTierForged, highestTier);
      cur.totalCompoundsMade += compoundsMade;
      cur.updatedAtMs = Date.now();
      this.memProgress.set(pid, cur);
      return cur;
    });
  }
}
