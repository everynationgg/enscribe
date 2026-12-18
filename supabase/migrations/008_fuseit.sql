-- Migration 008: FuseIt Single-Player Progression (30 Candy Stages + Endless Ladder & Compound)
-- Strictly additive; enforces RLS (service_role only) and atomic SECURITY INVOKER RPCs with fixed search_path.

CREATE TABLE IF NOT EXISTS public.fuseit_player_summary (
  player_id TEXT PRIMARY KEY,
  unlocked_easy INTEGER NOT NULL DEFAULT 1,
  unlocked_medium INTEGER NOT NULL DEFAULT 11,
  unlocked_hard INTEGER NOT NULL DEFAULT 21,
  last_difficulty TEXT NOT NULL DEFAULT 'easy',
  best_endless_ladder_score INTEGER NOT NULL DEFAULT 0,
  best_endless_compound_score INTEGER NOT NULL DEFAULT 0,
  highest_tier_forged INTEGER NOT NULL DEFAULT 0,
  total_compounds_made INTEGER NOT NULL DEFAULT 0,
  total_score BIGINT NOT NULL DEFAULT 0,
  completed_stages_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.fuseit_player_summary ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.fuseit_player_summary FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.fuseit_player_summary TO service_role;
DROP POLICY IF EXISTS "service_role_all_fuseit_player_summary" ON public.fuseit_player_summary;
CREATE POLICY "service_role_all_fuseit_player_summary"
  ON public.fuseit_player_summary
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.fuseit_stage_progress (
  player_id TEXT NOT NULL,
  stage_number INTEGER NOT NULL CHECK (stage_number >= 1 AND stage_number <= 30),
  completed BOOLEAN NOT NULL DEFAULT false,
  best_score INTEGER NOT NULL DEFAULT 0,
  best_stars INTEGER NOT NULL DEFAULT 0 CHECK (best_stars >= 0 AND best_stars <= 3),
  attempts INTEGER NOT NULL DEFAULT 0,
  completed_at TIMESTAMPTZ NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (player_id, stage_number)
);

CREATE INDEX IF NOT EXISTS idx_fuseit_stage_progress_player
  ON public.fuseit_stage_progress (player_id, stage_number ASC);

ALTER TABLE public.fuseit_stage_progress ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.fuseit_stage_progress FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.fuseit_stage_progress TO service_role;
DROP POLICY IF EXISTS "service_role_all_fuseit_stage_progress" ON public.fuseit_stage_progress;
CREATE POLICY "service_role_all_fuseit_stage_progress"
  ON public.fuseit_stage_progress
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.record_fuseit_stage_result(
  p_player_id TEXT,
  p_stage_number INTEGER,
  p_completed BOOLEAN,
  p_score INTEGER,
  p_stars INTEGER,
  p_highest_tier INTEGER,
  p_compounds_made INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_stage INTEGER := GREATEST(1, LEAST(30, coalesce(p_stage_number, 1)));
  v_score INTEGER := GREATEST(0, coalesce(p_score, 0));
  v_stars INTEGER := CASE WHEN coalesce(p_completed, false) THEN GREATEST(1, LEAST(3, coalesce(p_stars, 1))) ELSE 0 END;
  v_tier INTEGER := GREATEST(0, LEAST(7, coalesce(p_highest_tier, 0)));
  v_compounds INTEGER := GREATEST(0, coalesce(p_compounds_made, 0));
  v_difficulty TEXT := CASE WHEN v_stage <= 10 THEN 'easy' WHEN v_stage <= 20 THEN 'medium' ELSE 'hard' END;
  v_completed_count INTEGER := 0;
  v_max_easy INTEGER := 0;
  v_max_med INTEGER := 10;
  v_max_hard INTEGER := 20;
  v_total_best_score BIGINT := 0;
BEGIN
  IF p_player_id IS NULL OR length(trim(p_player_id)) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_player_id');
  END IF;

  INSERT INTO public.fuseit_stage_progress (
    player_id, stage_number, completed, best_score, best_stars, attempts, completed_at, updated_at
  ) VALUES (
    p_player_id, v_stage, coalesce(p_completed, false), v_score, v_stars, 1,
    CASE WHEN coalesce(p_completed, false) THEN NOW() ELSE NULL END, NOW()
  )
  ON CONFLICT (player_id, stage_number) DO UPDATE SET
    completed = public.fuseit_stage_progress.completed OR EXCLUDED.completed,
    best_score = GREATEST(public.fuseit_stage_progress.best_score, EXCLUDED.best_score),
    best_stars = GREATEST(public.fuseit_stage_progress.best_stars, EXCLUDED.best_stars),
    attempts = public.fuseit_stage_progress.attempts + 1,
    completed_at = COALESCE(public.fuseit_stage_progress.completed_at, EXCLUDED.completed_at),
    updated_at = NOW();

  SELECT
    COUNT(*) FILTER (WHERE completed)::INTEGER,
    COALESCE(MAX(stage_number) FILTER (WHERE completed AND stage_number <= 10), 0)::INTEGER,
    COALESCE(MAX(stage_number) FILTER (WHERE completed AND stage_number >= 11 AND stage_number <= 20), 10)::INTEGER,
    COALESCE(MAX(stage_number) FILTER (WHERE completed AND stage_number >= 21), 20)::INTEGER,
    COALESCE(SUM(best_score), 0)::BIGINT
  INTO v_completed_count, v_max_easy, v_max_med, v_max_hard, v_total_best_score
  FROM public.fuseit_stage_progress
  WHERE player_id = p_player_id;

  INSERT INTO public.fuseit_player_summary (
    player_id, unlocked_easy, unlocked_medium, unlocked_hard, last_difficulty,
    highest_tier_forged, total_compounds_made, total_score, completed_stages_count, updated_at
  ) VALUES (
    p_player_id,
    LEAST(10, GREATEST(1, v_max_easy + 1)),
    LEAST(20, GREATEST(11, v_max_med + 1)),
    LEAST(30, GREATEST(21, v_max_hard + 1)),
    v_difficulty, v_tier, v_compounds, v_total_best_score, v_completed_count, NOW()
  )
  ON CONFLICT (player_id) DO UPDATE SET
    unlocked_easy = GREATEST(public.fuseit_player_summary.unlocked_easy, EXCLUDED.unlocked_easy),
    unlocked_medium = GREATEST(public.fuseit_player_summary.unlocked_medium, EXCLUDED.unlocked_medium),
    unlocked_hard = GREATEST(public.fuseit_player_summary.unlocked_hard, EXCLUDED.unlocked_hard),
    last_difficulty = v_difficulty,
    highest_tier_forged = GREATEST(public.fuseit_player_summary.highest_tier_forged, v_tier),
    total_compounds_made = public.fuseit_player_summary.total_compounds_made + v_compounds,
    total_score = GREATEST(public.fuseit_player_summary.total_score, EXCLUDED.total_score),
    completed_stages_count = v_completed_count,
    updated_at = NOW();

  RETURN jsonb_build_object(
    'ok', true,
    'completedStagesCount', v_completed_count,
    'totalScore', v_total_best_score
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.record_fuseit_endless_result(
  p_player_id TEXT,
  p_mode TEXT,
  p_score INTEGER,
  p_highest_tier INTEGER,
  p_compounds_made INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_score INTEGER := GREATEST(0, coalesce(p_score, 0));
  v_tier INTEGER := GREATEST(0, LEAST(7, coalesce(p_highest_tier, 0)));
  v_compounds INTEGER := GREATEST(0, coalesce(p_compounds_made, 0));
BEGIN
  IF p_player_id IS NULL OR length(trim(p_player_id)) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_player_id');
  END IF;

  INSERT INTO public.fuseit_player_summary (
    player_id, best_endless_ladder_score, best_endless_compound_score,
    highest_tier_forged, total_compounds_made, updated_at
  ) VALUES (
    p_player_id,
    CASE WHEN p_mode = 'compound' THEN 0 ELSE v_score END,
    CASE WHEN p_mode = 'compound' THEN v_score ELSE 0 END,
    v_tier, v_compounds, NOW()
  )
  ON CONFLICT (player_id) DO UPDATE SET
    best_endless_ladder_score = CASE
      WHEN p_mode = 'compound' THEN public.fuseit_player_summary.best_endless_ladder_score
      ELSE GREATEST(public.fuseit_player_summary.best_endless_ladder_score, v_score)
    END,
    best_endless_compound_score = CASE
      WHEN p_mode = 'compound' THEN GREATEST(public.fuseit_player_summary.best_endless_compound_score, v_score)
      ELSE public.fuseit_player_summary.best_endless_compound_score
    END,
    highest_tier_forged = GREATEST(public.fuseit_player_summary.highest_tier_forged, v_tier),
    total_compounds_made = public.fuseit_player_summary.total_compounds_made + v_compounds,
    updated_at = NOW();

  RETURN jsonb_build_object('ok', true);
END;
$$;

REVOKE ALL ON FUNCTION public.record_fuseit_stage_result(TEXT, INTEGER, BOOLEAN, INTEGER, INTEGER, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_fuseit_stage_result(TEXT, INTEGER, BOOLEAN, INTEGER, INTEGER, INTEGER, INTEGER) TO service_role;
REVOKE ALL ON FUNCTION public.record_fuseit_endless_result(TEXT, TEXT, INTEGER, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_fuseit_endless_result(TEXT, TEXT, INTEGER, INTEGER, INTEGER) TO service_role;
