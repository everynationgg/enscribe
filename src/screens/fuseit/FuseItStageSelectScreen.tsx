import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Infinity as InfinityIcon,
  Lock,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import { describeStageObjective } from '../../../shared/fuseit/engine';
import {
  FUSEIT_DIFFICULTIES,
  FUSEIT_STAGES,
  FUSEIT_TOTAL_STAGES,
} from '../../../shared/fuseit/stagesCatalog';
import {
  FuseItDifficulty,
  FuseItMode,
  FuseItProgressionState,
  FuseItThemeId,
} from '../../../shared/fuseit/types';
import { isFuseItStageUnlocked } from '../../games/fuseit/progressionStore';

interface FuseItStageSelectScreenProps {
  progression: FuseItProgressionState;
  onExitToHub: () => void;
  onPlayStage: (stageNumber: number) => void;
  onPlayEndless: (mode: FuseItMode, themeId: FuseItThemeId) => void;
}

export const FuseItStageSelectScreen: React.FC<FuseItStageSelectScreenProps> = ({
  progression,
  onExitToHub,
  onPlayStage,
  onPlayEndless,
}) => {
  const [selectedDifficulty, setSelectedDifficulty] = useState<FuseItDifficulty>(
    progression.lastSelectedDifficulty || 'easy'
  );
  const endlessTheme: FuseItThemeId = 'candy_shop';

  const totalStars = useMemo(
    () =>
      Object.values(progression.stages).reduce((acc, rec) => acc + (rec.bestStars || 0), 0),
    [progression.stages]
  );
  const maxStars = FUSEIT_TOTAL_STAGES * 3;

  const stagesInDifficulty = useMemo(
    () => FUSEIT_STAGES.filter((s) => s.difficulty === selectedDifficulty),
    [selectedDifficulty]
  );

  return (
    <div className="fi8-shell">
      <header
        className="fi8-topbar"
        style={{
          padding: 'max(10px, env(safe-area-inset-top)) 14px 10px',
          background:
            'linear-gradient(180deg, rgba(12, 18, 78, 0.92) 0%, rgba(12, 18, 78, 0.45) 100%)',
          borderBottom: '1px solid rgba(247, 210, 108, 0.28)',
        }}
      >
        <div className="fi8-topbar-left">
          <button
            type="button"
            className="fi8-icon-btn"
            onClick={onExitToHub}
            aria-label="Back to Enscribe Games Hub"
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
          <div className="fi8-star-pill">
            <Star size={13} fill="#fde047" color="#fde047" />
            <span>
              {totalStars}/{maxStars}
            </span>
          </div>
        </div>
      </header>

      <div className="fi8-scroll">
        <div className="fi8-select-inner">
          {/* Endless Modes */}
          <section aria-label="Endless Modes" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 900,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: '#fde68a',
                }}
              >
                Endless Candy Modes
              </span>
            </div>

            <div className="fi8-endless-grid">
              <button
                type="button"
                className="fi8-endless-card is-ladder"
                onClick={() => onPlayEndless('ladder', endlessTheme)}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10, fontWeight: 900, color: '#fef08a' }}>
                    <InfinityIcon size={13} /> ENDLESS
                  </span>
                  <img
                    src="/art/fuseit/candy-7-cake.png"
                    alt=""
                    style={{ width: 28, height: 28, objectFit: 'contain' }}
                  />
                </div>
                <div style={{ fontSize: 15, fontWeight: 900, lineHeight: 1.15 }}>Candy Ladder</div>
                <div style={{ fontSize: 11, color: '#fce7f3', marginTop: 2 }}>
                  Best: {progression.bestEndlessLadderScore.toLocaleString()}
                </div>
              </button>

              <button
                type="button"
                className="fi8-endless-card is-compound"
                onClick={() => onPlayEndless('compound', 'candy_shop')}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10, fontWeight: 900, color: '#fef08a' }}>
                    <Sparkles size={13} /> ENDLESS
                  </span>
                  <img
                    src="/art/fuseit/candy-5-bonbon.png"
                    alt=""
                    style={{ width: 28, height: 28, objectFit: 'contain' }}
                  />
                </div>
                <div style={{ fontSize: 15, fontWeight: 900, lineHeight: 1.15 }}>Sweet Compounds</div>
                <div style={{ fontSize: 11, color: '#e0f2fe', marginTop: 2 }}>
                  Best: {progression.bestEndlessCompoundScore.toLocaleString()}
                </div>
              </button>
            </div>
          </section>

          {/* 30-Stage Adventure */}
          <section aria-label="Candy Adventure Stages" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 900,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: '#fde68a',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <Trophy size={13} /> 30-Stage Candy Adventure
              </span>
              <span style={{ fontSize: 11, fontWeight: 800, color: '#e2e8f0' }}>
                {progression.completedStagesCount}/{FUSEIT_TOTAL_STAGES} Cleared
              </span>
            </div>

            <div className="fi8-diff-tabs" role="tablist">
              {FUSEIT_DIFFICULTIES.map((d) => (
                <button
                  key={d.difficulty}
                  type="button"
                  role="tab"
                  aria-selected={selectedDifficulty === d.difficulty}
                  className={`fi8-diff-tab ${selectedDifficulty === d.difficulty ? 'is-active' : ''}`}
                  onClick={() => setSelectedDifficulty(d.difficulty)}
                >
                  {d.label}
                </button>
              ))}
            </div>

            <div className="fi8-stage-grid">
              {stagesInDifficulty.map((stage) => {
                const unlocked = isFuseItStageUnlocked(progression, stage.stageNumber);
                const rec = progression.stages[stage.stageNumber];
                const stars = rec?.bestStars ?? 0;

                return (
                  <button
                    key={stage.stageNumber}
                    type="button"
                    className="fi8-stage-card"
                    disabled={!unlocked}
                    onClick={() => onPlayStage(stage.stageNumber)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 900,
                          padding: '2px 7px',
                          borderRadius: 999,
                          background:
                            stage.mode === 'compound'
                              ? 'rgba(56, 189, 248, 0.25)'
                              : 'rgba(244, 114, 182, 0.28)',
                          color: stage.mode === 'compound' ? '#bae6fd' : '#fbcfe8',
                        }}
                      >
                        #{stage.stageNumber} • {stage.mode === 'compound' ? 'COMPOUND' : 'LADDER'}
                      </span>
                      {!unlocked ? (
                        <Lock size={14} color="#cbd5ff" />
                      ) : rec?.completed ? (
                        <CheckCircle2 size={15} color="#4ade80" />
                      ) : null}
                    </div>

                    <div style={{ fontSize: 13.5, fontWeight: 900, lineHeight: 1.2 }}>{stage.title}</div>
                    <div style={{ fontSize: 10.5, color: '#cbd5ff', lineHeight: 1.25 }}>
                      {describeStageObjective(stage)}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 2, width: '100%' }}>
                      <div style={{ display: 'inline-flex', gap: 2 }}>
                        {[1, 2, 3].map((n) => (
                          <Star
                            key={n}
                            size={12}
                            fill={n <= stars ? '#fde047' : 'transparent'}
                            color={n <= stars ? '#fde047' : 'rgba(203, 213, 255, 0.45)'}
                          />
                        ))}
                      </div>
                      {rec?.bestScore ? (
                        <span style={{ fontSize: 10, fontWeight: 800, color: '#fde68a' }}>
                          {rec.bestScore.toLocaleString()}
                        </span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
