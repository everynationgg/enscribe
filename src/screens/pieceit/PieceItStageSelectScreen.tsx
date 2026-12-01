import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Flame,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import {
  getPieceItStage,
  PIECEIT_DIFFICULTIES,
  PIECEIT_STAGES,
  PIECEIT_TOTAL_STAGES,
} from '../../../shared/pieceit/stagesCatalog';
import {
  PieceItDifficulty,
  PieceItProgressionState,
} from '../../../shared/pieceit/types';
import { isPieceItStageUnlocked } from '../../games/pieceit/progressionStore';

interface PieceItStageSelectScreenProps {
  progression: PieceItProgressionState;
  onExitToHub: () => void;
  onPlayStage: (stageNumber: number) => void;
}

export const PieceItStageSelectScreen: React.FC<PieceItStageSelectScreenProps> = ({
  progression,
  onExitToHub,
  onPlayStage,
}) => {
  const [selectedDifficulty, setSelectedDifficulty] = useState<PieceItDifficulty>(
    progression.lastSelectedDifficulty || 'easy'
  );

  const totalStars = useMemo(
    () =>
      Object.values(progression.stages).reduce((acc, rec) => acc + (rec.bestStars || 0), 0),
    [progression.stages]
  );
  const maxStars = PIECEIT_TOTAL_STAGES * 3;

  const activeDiffMeta = useMemo(
    () =>
      PIECEIT_DIFFICULTIES.find((d) => d.difficulty === selectedDifficulty) ??
      PIECEIT_DIFFICULTIES[0],
    [selectedDifficulty]
  );

  const stagesInDifficulty = useMemo(
    () => PIECEIT_STAGES.filter((s) => s.difficulty === selectedDifficulty),
    [selectedDifficulty]
  );

  // Highlight player's next uncompleted unlocked stage within the chosen difficulty
  const featuredStage = useMemo(() => {
    const nextUnfinished = stagesInDifficulty.find(
      (s) =>
        isPieceItStageUnlocked(progression, s.stageNumber) &&
        !progression.stages[s.stageNumber]?.completed
    );
    return nextUnfinished ?? stagesInDifficulty[0] ?? getPieceItStage(1)!;
  }, [progression, stagesInDifficulty]);

  return (
    <div className="pi7-shell">
      <div className="ens-sky-sparkles" aria-hidden="true" />

      <header
        className="pi7-topbar"
        style={{
          padding: 'max(10px, env(safe-area-inset-top)) 12px 8px',
          background:
            'linear-gradient(180deg, rgba(10, 20, 92, 0.92) 0%, rgba(10, 20, 92, 0.5) 100%)',
          borderBottom: '1px solid rgba(165, 198, 255, 0.24)',
        }}
      >
        <div className="pi7-topbar-left">
          <button
            type="button"
            className="pi7-icon-btn"
            onClick={onExitToHub}
            aria-label="Back to Enscribe Games Hub"
          >
            <ArrowLeft size={18} strokeWidth={2.8} />
          </button>

          <div className="pi7-brand-lockup">
            <img src="/art/brand-en-crown.png" alt="" className="pi7-brand-crown" />
            <div className="pi7-brand-text">
              <span className="pi7-brand-enscribe">Enscribe</span>
              <span className="pi7-brand-title">
                Piece<span className="pi7-brand-title-it">It</span>
              </span>
            </div>
          </div>
        </div>

        <div className="pi7-topbar-right">
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              height: 30,
              padding: '0 10px',
              borderRadius: 999,
              border: '1.5px solid rgba(253, 224, 71, 0.65)',
              background: 'rgba(120, 53, 15, 0.45)',
              fontSize: 12,
              fontWeight: 900,
            }}
          >
            <Star size={12} fill="#fde047" color="#fde047" />
            <span>
              {totalStars}/{maxStars}
            </span>
          </div>
        </div>
      </header>

      <div className="pi7-map-scroll">
        <div className="pi7-map-wrap">
          {/* Difficulty Selector (Easy 4-5 Letters | Medium 5-6 Letters | Hard 6-8 Letters) */}
          <section aria-label="Choose difficulty">
            <div
              style={{
                fontSize: 11,
                fontWeight: 900,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: '#a5f3fc',
                marginBottom: 6,
              }}
            >
              Pick Difficulty • {progression.completedStagesCount}/{PIECEIT_TOTAL_STAGES} Stages Cleared
            </div>

            <div className="pi7-diff-picker" role="tablist" aria-label="PieceIt difficulty">
              {PIECEIT_DIFFICULTIES.map((diff) => {
                const active = diff.difficulty === selectedDifficulty;
                const cleared = PIECEIT_STAGES.filter(
                  (s) =>
                    s.difficulty === diff.difficulty &&
                    progression.stages[s.stageNumber]?.completed
                ).length;

                return (
                  <button
                    key={diff.difficulty}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`pi7-diff-card ${active ? 'is-active' : ''}`}
                    style={active ? { background: diff.accentGradient } : undefined}
                    onClick={() => setSelectedDifficulty(diff.difficulty)}
                  >
                    <span style={{ fontSize: 13.5, fontWeight: 900 }}>{diff.label}</span>
                    <span style={{ fontSize: 10.5, fontWeight: 800, color: '#fef08a' }}>
                      {diff.wordLengthRange}
                    </span>
                    <span style={{ fontSize: 9.5, fontWeight: 800, opacity: 0.9 }}>
                      {cleared}/10 Solved
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Featured Stage Hero Card */}
          <section className="pi7-hero-card" aria-label="Featured PieceIt stage">
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: 11,
                    fontWeight: 900,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    color: '#fef08a',
                  }}
                >
                  <Sparkles size={13} />
                  <span>
                    Stage {featuredStage.stageNumber} of {PIECEIT_TOTAL_STAGES} •{' '}
                    {featuredStage.difficultyLabel} ({featuredStage.answer.length} Letters)
                  </span>
                </div>
                <h1 style={{ margin: '3px 0 0', fontSize: 21, fontWeight: 900, lineHeight: 1.15 }}>
                  {featuredStage.title}
                </h1>
                <p style={{ margin: '4px 0 0', fontSize: 12.5, fontWeight: 700, color: '#e0f2fe' }}>
                  Clue: “{featuredStage.clue}”
                </p>
              </div>
            </div>

            <button
              type="button"
              className="pi7-cta-primary"
              onClick={() => onPlayStage(featuredStage.stageNumber)}
            >
              <Play size={16} fill="currentColor" />
              <span>Play Stage {featuredStage.stageNumber}</span>
            </button>
          </section>

          {/* Active Difficulty Banner + Stage Cards */}
          <section style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div
              style={{
                borderRadius: 16,
                padding: '10px 13px',
                background: activeDiffMeta.accentGradient,
                border: '1.5px solid rgba(255, 255, 255, 0.5)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 15, fontWeight: 900 }}>
                  {activeDiffMeta.label} • {activeDiffMeta.wordLengthRange}
                </span>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 900,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: 'rgba(10, 16, 68, 0.42)',
                  }}
                >
                  {activeDiffMeta.rangeLabel}
                </span>
              </div>
              <p style={{ margin: '3px 0 0', fontSize: 11.5, fontWeight: 700, opacity: 0.95 }}>
                {activeDiffMeta.description}
              </p>
            </div>

            <div className="pi7-stage-grid">
              {stagesInDifficulty.map((st) => {
                const rec = progression.stages[st.stageNumber];
                const completed = Boolean(rec?.completed);
                const unlocked = isPieceItStageUnlocked(progression, st.stageNumber);
                const isNext = st.stageNumber === featuredStage.stageNumber && !completed;
                const bestStars = rec?.bestStars ?? 0;

                return (
                  <button
                    key={st.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => onPlayStage(st.stageNumber)}
                    className={`pi7-stage-card ${
                      !unlocked
                        ? 'is-locked'
                        : isNext
                          ? 'is-next'
                          : completed
                            ? 'is-completed'
                            : ''
                    }`}
                    aria-label={`Stage ${st.stageNumber}: ${st.title} (${st.answer.length} letters)${
                      !unlocked ? ' (Locked)' : completed ? ' (Completed)' : ''
                    }`}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        width: '100%',
                        gap: 4,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 10.5,
                          fontWeight: 900,
                          padding: '2px 7px',
                          borderRadius: 999,
                          background: isNext
                            ? '#fde047'
                            : completed
                              ? 'rgba(16, 185, 129, 0.3)'
                              : 'rgba(10, 16, 68, 0.6)',
                          color: isNext ? '#3b1700' : '#ffffff',
                        }}
                      >
                        Stage {st.stageNumber}
                      </span>

                      {!unlocked ? (
                        <Lock size={14} color="#94a3b8" />
                      ) : completed ? (
                        <CheckCircle2 size={15} color="#34d399" />
                      ) : isNext ? (
                        <Flame size={15} color="#fde047" />
                      ) : null}
                    </div>

                    <div style={{ fontSize: 13.5, fontWeight: 900, lineHeight: 1.2 }}>
                      {st.title}
                    </div>

                    <div style={{ fontSize: 11, fontWeight: 700, color: '#bae6fd' }}>
                      {st.answer.length}-letter clue
                    </div>

                    <div
                      style={{
                        marginTop: 'auto',
                        paddingTop: 4,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        width: '100%',
                      }}
                    >
                      {completed ? (
                        <>
                          <span style={{ display: 'inline-flex', gap: 2 }}>
                            {[1, 2, 3].map((n) => (
                              <Star
                                key={n}
                                size={12}
                                fill={n <= bestStars ? '#fde047' : 'rgba(255,255,255,0.16)'}
                                color={n <= bestStars ? '#fde047' : 'rgba(255,255,255,0.28)'}
                              />
                            ))}
                          </span>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 3,
                              fontSize: 10.5,
                              fontWeight: 900,
                              color: '#6ee7b7',
                            }}
                          >
                            <Trophy size={10} />
                            {(rec?.bestScore ?? 0).toLocaleString()}
                          </span>
                        </>
                      ) : unlocked ? (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 11,
                            fontWeight: 900,
                            color: '#fde047',
                          }}
                        >
                          {isNext ? <Play size={11} fill="currentColor" /> : <RotateCcw size={11} />}
                          <span>{isNext ? 'Play Now' : 'Open'}</span>
                        </span>
                      ) : (
                        <span style={{ fontSize: 10.5, fontWeight: 800, color: '#94a3b8' }}>
                          Clear Stage {st.stageNumber - 1}
                        </span>
                      )}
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
