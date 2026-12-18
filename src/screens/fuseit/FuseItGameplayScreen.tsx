import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ArrowLeft, RefreshCw, RotateCcw, Sparkles, Star, Wand2 } from 'lucide-react';
import { FUSEIT_COMPOUND_PAIRS, getFuseItTheme } from '../../../shared/fuseit/catalog';
import {
  computeStageStars,
  describeStageObjective,
  getStageActiveCompoundPairs,
  isStageObjectiveMet,
} from '../../../shared/fuseit/engine';
import { FUSEIT_TOTAL_STAGES, getFuseItStage } from '../../../shared/fuseit/stagesCatalog';
import {
  FuseItCompoundPair,
  FuseItEndlessResultPayload,
  FuseItMode,
  FuseItOrbSpec,
  FuseItProgressionState,
  FuseItStageResultPayload,
  FuseItThemeId,
} from '../../../shared/fuseit/types';
import { FuseItCanvas, FuseItCanvasHandle } from '../../games/fuseit/FuseItCanvas';

interface FuseItGameplayScreenProps {
  stageNumber: number | null; // null => Endless Mode
  endlessMode: FuseItMode;
  endlessThemeId: FuseItThemeId;
  progression: FuseItProgressionState;
  onBackToStages: () => void;
  onSelectStage: (stageNumber: number) => void;
  onStageFinished: (payload: FuseItStageResultPayload) => void;
  onEndlessFinished: (payload: FuseItEndlessResultPayload) => void;
}

export const FuseItGameplayScreen: React.FC<FuseItGameplayScreenProps> = ({
  stageNumber,
  endlessMode,
  endlessThemeId,
  progression,
  onBackToStages,
  onSelectStage,
  onStageFinished,
  onEndlessFinished,
}) => {
  const stage = useMemo(
    () => (stageNumber ? getFuseItStage(stageNumber) ?? getFuseItStage(1)! : null),
    [stageNumber]
  );

  const isEndless = !stage;
  const activeMode: FuseItMode = stage ? stage.mode : endlessMode;
  const activeThemeId: FuseItThemeId = stage ? stage.themeId : endlessThemeId;
  const theme = useMemo(() => getFuseItTheme(activeThemeId), [activeThemeId]);

  const initialPairs = useMemo(
    () =>
      stage
        ? getStageActiveCompoundPairs(stage)
        : FUSEIT_COMPOUND_PAIRS.slice(0, 4),
    [stage]
  );

  const canvasRef = useRef<FuseItCanvasHandle | null>(null);

  const [score, setScore] = useState(0);
  const [highestTier, setHighestTier] = useState(0);
  const [compoundsMade, setCompoundsMade] = useState(0);
  const [activePairs, setActivePairs] = useState<FuseItCompoundPair[]>(initialPairs);
  const [nextOrb, setNextOrb] = useState<FuseItOrbSpec | null>(null);
  const [removeMode, setRemoveMode] = useState(false);

  const [powerUps, setPowerUps] = useState(() =>
    stage
      ? { ...stage.startingPowerUps }
      : { universal: 2, swap: 3, remove: 2 }
  );

  const [resultModal, setResultModal] = useState<
    | null
    | { kind: 'win'; score: number; bonusPts: number; powerUpsLeft: number; stars: number }
    | { kind: 'overflow'; score: number }
  >(null);

  const powerUpsRef = useRef(powerUps);
  powerUpsRef.current = powerUps;

  const reportedRef = useRef(false);
  const winTimerRef = useRef<number | null>(null);

  const handleRestart = useCallback(() => {
    if (winTimerRef.current) {
      window.clearTimeout(winTimerRef.current);
      winTimerRef.current = null;
    }
    reportedRef.current = false;
    setResultModal(null);
    setRemoveMode(false);
    setScore(0);
    setHighestTier(0);
    setCompoundsMade(0);
    setActivePairs(initialPairs);
    setPowerUps(
      stage ? { ...stage.startingPowerUps } : { universal: 2, swap: 3, remove: 2 }
    );
    canvasRef.current?.resetBoard();
  }, [initialPairs, stage]);

  const handleScoreAndProgress = useCallback(
    (delta: {
      score: number;
      highestTier: number;
      compoundsMade: number;
      activePairs?: FuseItCompoundPair[];
    }) => {
      setScore(delta.score);
      setHighestTier(delta.highestTier);
      setCompoundsMade(delta.compoundsMade);
      if (delta.activePairs) setActivePairs(delta.activePairs);

      if (stage && !reportedRef.current) {
        if (
          isStageObjectiveMet(stage, {
            score: delta.score,
            highestTier: delta.highestTier,
            compoundsMade: delta.compoundsMade,
          })
        ) {
          reportedRef.current = true;
          const pu = powerUpsRef.current;
          const powerUpsLeft = pu.universal + pu.swap + pu.remove;
          const bonusPts = powerUpsLeft * 150;
          const finalScore = delta.score + bonusPts;
          const stars = computeStageStars(stage, delta.score, { powerUpsLeft });
          onStageFinished({
            stageNumber: stage.stageNumber,
            completed: true,
            score: finalScore,
            stars,
            highestTier: delta.highestTier,
            compoundsMade: delta.compoundsMade,
          });
          // Let the player enjoy the merge shockwave, bounce & confetti before showing Victory!
          winTimerRef.current = window.setTimeout(() => {
            setResultModal({
              kind: 'win',
              score: finalScore,
              bonusPts,
              powerUpsLeft,
              stars,
            });
            winTimerRef.current = null;
          }, 1150);
        }
      }
    },
    [onStageFinished, stage]
  );

  const handleOverflow = useCallback(
    (finalStats: { score: number; highestTier: number; compoundsMade: number }) => {
      if (reportedRef.current) return;
      reportedRef.current = true;
      setRemoveMode(false);
      setResultModal({ kind: 'overflow', score: finalStats.score });
      if (stage) {
        onStageFinished({
          stageNumber: stage.stageNumber,
          completed: false,
          score: finalStats.score,
          stars: 0,
          highestTier: finalStats.highestTier,
          compoundsMade: finalStats.compoundsMade,
        });
      } else {
        onEndlessFinished({
          mode: activeMode,
          score: finalStats.score,
          highestTier: finalStats.highestTier,
          compoundsMade: finalStats.compoundsMade,
        });
      }
    },
    [activeMode, onEndlessFinished, onStageFinished, stage]
  );

  const handleUseUniversal = () => {
    if (powerUps.universal <= 0 || resultModal) return;
    setRemoveMode(false);
    if (canvasRef.current?.activateUniversal()) {
      setPowerUps((p) => ({ ...p, universal: Math.max(0, p.universal - 1) }));
    }
  };

  const handleUseSwap = () => {
    if (powerUps.swap <= 0 || resultModal) return;
    setRemoveMode(false);
    if (canvasRef.current?.activateSwap()) {
      setPowerUps((p) => ({ ...p, swap: Math.max(0, p.swap - 1) }));
    }
  };

  const handleToggleRemove = () => {
    if (powerUps.remove <= 0 || resultModal) return;
    setRemoveMode((v) => !v);
  };

  const handleRemoveConsumed = useCallback(() => {
    setRemoveMode(false);
    setPowerUps((p) => ({ ...p, remove: Math.max(0, p.remove - 1) }));
  }, []);

  const totalStars = useMemo(
    () =>
      Object.values(progression.stages).reduce((acc, rec) => acc + (rec.bestStars || 0), 0),
    [progression.stages]
  );

  const endlessBest =
    activeMode === 'compound'
      ? Math.max(progression.bestEndlessCompoundScore, score)
      : Math.max(progression.bestEndlessLadderScore, score);

  const goalText = stage
    ? stage.objective.type === 'compounds'
      ? `${describeStageObjective(stage)} (${compoundsMade}/${stage.objective.targetCompounds})`
      : describeStageObjective(stage)
    : activeMode === 'compound'
    ? `Endless Compounds • ${compoundsMade} Fused`
    : `${theme.name} Endless • Best ${endlessBest.toLocaleString()}`;

  const goalTierIndex =
    stage && stage.objective.type === 'reach_tier' ? stage.objective.targetTier : undefined;
  const maxSpawnTier =
    goalTierIndex !== undefined ? Math.min(3, Math.max(1, goalTierIndex - 2)) : 3;

  return (
    <div className="fi8-play-shell">
      <div className="fi8-play-inner">
        {/* Top Bar */}
        <header className="fi8-topbar">
          <div className="fi8-topbar-left">
            <button
              type="button"
              className="fi8-icon-btn"
              onClick={onBackToStages}
              aria-label="Back to FuseIt Stages"
            >
              <ArrowLeft size={18} strokeWidth={2.8} />
            </button>
            <div className="fi8-brand-lockup">
              <img src="/art/brand-en-crown.png" alt="" className="fi8-brand-crown" />
              <div className="fi8-brand-text">
                <span className="fi8-brand-enscribe">Enscribe</span>
                <span className="fi8-brand-title">
                  Fuse<span className="fi8-brand-title-it">It</span>
                </span>
              </div>
            </div>
          </div>

          <div className="fi8-topbar-right">
            <button
              type="button"
              className="fi8-icon-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                handleRestart();
              }}
              aria-label="Restart Stage"
              title="Restart"
            >
              <RotateCcw size={16} strokeWidth={2.6} />
            </button>
            <div className="fi8-star-pill">
              <Star size={12} fill="#fde047" color="#fde047" />
              <span>{totalStars}</span>
            </div>
          </div>
        </header>

        {/* Gilded Satin Stage Ribbon */}
        <section className="fi8-ribbon" aria-label="Stage Objective and Score">
          <div style={{ minWidth: 0 }}>
            <span className="fi8-ribbon-tag">
              {stage
                ? `STAGE ${stage.stageNumber} • ${activeMode === 'compound' ? 'COMPOUND' : 'CANDY LADDER'}`
                : `ENDLESS • ${activeMode === 'compound' ? 'COMPOUNDS' : theme.name.toUpperCase()}`}
            </span>
            <div className="fi8-ribbon-goal">
              {removeMode ? 'Tap any candy inside the jar to POP it!' : goalText}
            </div>
          </div>

          <div className="fi8-ribbon-right">
            <div className="fi8-score-block">
              <div className="fi8-score-label">Score</div>
              <div className="fi8-score-value">{score.toLocaleString()}</div>
            </div>
            <div className="fi8-next-orb-wrap">
              <div className="fi8-next-orb-ring">
                {nextOrb ? (
                  <img src={`/art/fuseit/${nextOrb.spriteId}.png?v3`} alt={nextOrb.word} />
                ) : null}
              </div>
              <span className="fi8-next-pill">{nextOrb ? nextOrb.word : 'NEXT'}</span>
            </div>
          </div>
        </section>

        {/* Crystal & Gold Candy Jar Playfield */}
        <div className="fi8-jar-wrap">
          <FuseItCanvas
            ref={canvasRef}
            resetKey={stage ? `stage-${stage.stageNumber}` : `endless-${activeMode}-${activeThemeId}`}
            mode={activeMode}
            themeId={activeThemeId}
            activePairs={activePairs}
            maxSpawnTier={maxSpawnTier}
            isEndless={isEndless}
            removeMode={removeMode}
            paused={Boolean(resultModal)}
            onRemoveConsumed={handleRemoveConsumed}
            onNextOrbChange={setNextOrb}
            onScoreAndProgress={handleScoreAndProgress}
            onOverflow={handleOverflow}
          />
        </div>

        {/* Filigree 8-Candy Evolution Tray / Active Compound Pairs */}
        <section className="fi8-tray" aria-label="Candy Evolution Progress">
          {activeMode === 'ladder' ? (
            <div className="fi8-ladder-row">
              {theme.tiers.map((t, idx) => {
                const reached = idx <= highestTier;
                const isGoal = goalTierIndex === idx;
                const iconPx = 18 + idx * 1.4;
                return (
                  <div
                    key={t.word}
                    className={`fi8-ladder-cell ${reached ? 'is-reached' : ''} ${isGoal ? 'is-goal' : ''}`}
                  >
                    <div className="fi8-ladder-icon-wrap">
                      <img
                        src={`/art/fuseit/${t.spriteId}.png?v3`}
                        alt={t.word}
                        className="fi8-ladder-icon"
                        style={{ width: iconPx, height: iconPx }}
                      />
                    </div>
                    <span className="fi8-ladder-word">{t.word}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="fi8-compound-row">
              {activePairs.slice(0, 4).map((pair) => (
                <div key={pair.id} className="fi8-compound-chip">
                  <div className="fi8-compound-roots">
                    {pair.a} + {pair.b}
                  </div>
                  <div className="fi8-compound-result">{pair.result}</div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 3 Circular Jeweled Power-Up Medallions */}
        <footer className="fi8-medallion-dock" aria-label="Power-Up Medallions">
          <button
            type="button"
            className="fi8-medallion-btn"
            disabled={powerUps.universal <= 0 || Boolean(resultModal)}
            onClick={handleUseUniversal}
          >
            <div className="fi8-medallion-orb is-universal">
              <img
                src="/art/fuseit/candy-wild.png"
                alt=""
                style={{ width: 32, height: 32, objectFit: 'contain' }}
              />
              <span className="fi8-medallion-count">{powerUps.universal}</span>
            </div>
            <span className="fi8-medallion-label">Universal</span>
          </button>

          <button
            type="button"
            className="fi8-medallion-btn"
            disabled={powerUps.swap <= 0 || Boolean(resultModal)}
            onClick={handleUseSwap}
          >
            <div className="fi8-medallion-orb is-swap">
              <RefreshCw size={21} strokeWidth={2.8} />
              <span className="fi8-medallion-count">{powerUps.swap}</span>
            </div>
            <span className="fi8-medallion-label">Swap</span>
          </button>

          <button
            type="button"
            className={`fi8-medallion-btn ${removeMode ? 'is-active' : ''}`}
            disabled={powerUps.remove <= 0 || Boolean(resultModal)}
            onClick={handleToggleRemove}
          >
            <div className="fi8-medallion-orb is-remove">
              <Wand2 size={21} strokeWidth={2.6} />
              <span className="fi8-medallion-count">{powerUps.remove}</span>
            </div>
            <span className="fi8-medallion-label">Remove</span>
          </button>
        </footer>
      </div>

      {/* Stage Cleared / Jar Overflowed Modal */}
      {resultModal ? (
        <div className="fi8-modal-backdrop" role="dialog" aria-modal="true">
          <div className="fi8-modal-card">
            {resultModal.kind === 'win' ? (
              <>
                {goalTierIndex !== undefined && theme.tiers[goalTierIndex] ? (
                  <img
                    src={`/art/fuseit/${theme.tiers[goalTierIndex].spriteId}.png?v2`}
                    alt={theme.tiers[goalTierIndex].word}
                    className="fi8-modal-hero-img"
                  />
                ) : null}

                <div className="fi8-modal-stars">
                  {[1, 2, 3].map((n) => (
                    <Star
                      key={n}
                      size={n === 2 ? 36 : 28}
                      fill={n <= resultModal.stars ? '#fde047' : 'rgba(255,255,255,0.12)'}
                      color={n <= resultModal.stars ? '#f59e0b' : 'rgba(203,213,255,0.35)'}
                      style={{
                        transform: n === 2 ? 'translateY(-4px)' : undefined,
                        filter:
                          n <= resultModal.stars
                            ? 'drop-shadow(0 0 10px rgba(253, 224, 71, 0.7))'
                            : undefined,
                      }}
                    />
                  ))}
                </div>

                <h2 className="fi8-modal-title">Stage {stage?.stageNumber} Clear!</h2>

                <div className="fi8-modal-score-pill">
                  <span className="fi8-modal-score-num">
                    {resultModal.score.toLocaleString()}
                  </span>
                  <span className="fi8-modal-score-lbl">PTS</span>
                  {resultModal.bonusPts > 0 ? (
                    <span className="fi8-modal-bonus-tag">+{resultModal.bonusPts}</span>
                  ) : null}
                </div>

                <div className="fi8-modal-actions">
                  {stage && stage.stageNumber < FUSEIT_TOTAL_STAGES ? (
                    <button
                      type="button"
                      className="fi8-btn-gold"
                      onClick={() => {
                        reportedRef.current = false;
                        setResultModal(null);
                        onSelectStage(stage.stageNumber + 1);
                      }}
                    >
                      Next Stage
                    </button>
                  ) : null}
                  <div className="fi8-modal-sub-actions">
                    <button type="button" className="fi8-btn-glass" onClick={handleRestart}>
                      <RotateCcw size={14} /> Replay
                    </button>
                    <button type="button" className="fi8-btn-glass" onClick={onBackToStages}>
                      <ArrowLeft size={14} /> Stages
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <Sparkles size={34} color="#fde047" style={{ margin: '0 auto 8px', display: 'block' }} />
                <h2 className="fi8-modal-title">
                  {isEndless ? 'Sweet Run!' : 'Jar Full!'}
                </h2>
                <div className="fi8-modal-score-pill">
                  <span className="fi8-modal-score-num">
                    {resultModal.score.toLocaleString()}
                  </span>
                  <span className="fi8-modal-score-lbl">PTS</span>
                </div>
                <div className="fi8-modal-actions">
                  <button type="button" className="fi8-btn-gold" onClick={handleRestart}>
                    Play Again
                  </button>
                  <button type="button" className="fi8-btn-glass" onClick={onBackToStages}>
                    Stages
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};
