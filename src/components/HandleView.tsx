import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Play,
  SlidersHorizontal,
  Trash2,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { unlockHandleAudio } from '../lib/handleAudio.ts';
import {
  formatDrillMeta,
  getSuggestedWorkoutKey,
  getTierProgress,
  getTotalActiveMinutes,
  loadHandleMuted,
  loadHandleSessions,
  loadHandleTemplate,
  resolveDrillParams,
  saveHandleMuted,
  saveHandleSessions,
  saveHandleTemplate,
} from '../lib/handleEngine.ts';
import { todayISO } from '../lib/stats.ts';
import { HandleLiveRunner } from './HandleLiveRunner.tsx';
import { HandleTemplateEditor } from './HandleTemplateEditor.tsx';
import type {
  HandleDrill,
  HandleRoutineTemplate,
  HandleSessionLog,
  HandleWorkoutKey,
} from '../types/handle.ts';

export function HandleView() {
  const [sessions, setSessions] = useState<HandleSessionLog[]>(() => loadHandleSessions());
  const [template, setTemplate] = useState<HandleRoutineTemplate>(() => loadHandleTemplate());
  const [muted, setMuted] = useState<boolean>(() => loadHandleMuted());

  const suggestedKey = useMemo(() => getSuggestedWorkoutKey(sessions), [sessions]);
  const [workoutKey, setWorkoutKey] = useState<HandleWorkoutKey>(() =>
    getSuggestedWorkoutKey(loadHandleSessions()),
  );

  const [expandedDrillId, setExpandedDrillId] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    saveHandleSessions(sessions);
  }, [sessions]);

  useEffect(() => {
    saveHandleTemplate(template);
  }, [template]);

  useEffect(() => {
    saveHandleMuted(muted);
  }, [muted]);

  const totalMinutes = useMemo(() => getTotalActiveMinutes(sessions), [sessions]);
  const progress = useMemo(() => getTierProgress(totalMinutes), [totalMinutes]);
  const activeBlocks = template[workoutKey];
  const enabledBlocks = useMemo(
    () => activeBlocks.filter((b) => b.enabled && b.drills.length > 0),
    [activeBlocks],
  );
  const plannedMinutes = useMemo(
    () => enabledBlocks.reduce((s, b) => s + b.targetMinutes, 0),
    [enabledBlocks],
  );

  const handleToggleMute = () => {
    setMuted((m) => !m);
  };

  const handleSaveDrillToTemplate = (blockId: string, drillId: string, updated: HandleDrill) => {
    setTemplate((prev) => ({
      ...prev,
      [workoutKey]: prev[workoutKey].map((b) =>
        b.id !== blockId
          ? b
          : {
              ...b,
              drills: b.drills.map((d) => (d.id === drillId ? updated : d)),
            },
      ),
    }));
  };

  const handleFinishSession = (result: {
    durationSeconds: number;
    completedBlocks: number;
    totalReps: number;
  }) => {
    const prevTier = progress.tier.level;
    const newLog: HandleSessionLog = {
      id: `handle-${Date.now()}`,
      date: todayISO(),
      workoutKey,
      durationSeconds: result.durationSeconds,
      tierLevel: progress.tier.level,
      completedBlocks: result.completedBlocks,
      totalReps: result.totalReps,
      createdAt: Date.now(),
    };
    const nextSessions = [newLog, ...sessions];
    setSessions(nextSessions);
    setIsLive(false);

    // Auto-advance suggested workout to the alternating split
    const nextSuggested = workoutKey === 'A' ? 'B' : 'A';
    setWorkoutKey(nextSuggested);

    const loggedMins = Math.max(1, Math.round(result.durationSeconds / 60));
    const nextTier = getTierProgress(getTotalActiveMinutes(nextSessions)).tier;
    const unlockedMsg =
      nextTier.level > prevTier ? ` TIER ${nextTier.level} UNLOCKED: ${nextTier.name}!` : '';
    setToast(`Logged ${loggedMins} min (Workout ${workoutKey}).${unlockedMsg}`);
    setTimeout(() => setToast(null), unlockedMsg ? 5000 : 3200);
  };

  if (isLive) {
    return (
      <HandleLiveRunner
        workoutKey={workoutKey}
        initialBlocks={activeBlocks}
        tier={progress.tier}
        muted={muted}
        onToggleMute={handleToggleMute}
        onSaveDrillToTemplate={handleSaveDrillToTemplate}
        onFinishSession={handleFinishSession}
        onDiscard={() => setIsLive(false)}
      />
    );
  }

  return (
    <div className="space-y-5 pb-36 lg:pb-14">
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-2xl border border-[var(--make-border)] bg-[var(--make-bg)] px-4 py-3 text-sm font-bold text-[var(--make-text)]"
        >
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {/* Progression Header Card */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/12 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[var(--accent-primary)]">
              <Zap className="h-3 w-3 fill-current" aria-hidden="true" />
              <span>Tier {progress.tier.level}</span>
            </div>
            <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold uppercase tracking-wide text-white leading-none">
              {progress.tier.name}
            </h2>
          </div>

          {/* Quick Header Controls: Audio Mute + Edit Routine */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute audio beeps' : 'Mute audio beeps'}
              title={muted ? 'Audio muted' : 'Audio cues on'}
              className="btn-tactile flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] text-white hover:border-[var(--border-strong)]"
            >
              {muted ? (
                <VolumeX className="h-4 w-4 text-[var(--miss-text)]" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowEditor(true)}
              className="btn-tactile flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-4 text-xs font-bold text-white hover:border-[var(--accent-primary)]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>Edit Routine</span>
            </button>
          </div>
        </div>

        {/* Total Time Logged + Next Tier Progress Bar */}
        <div className="space-y-2 tabular">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="font-bold text-white">
              {totalMinutes.toLocaleString()} mins{' '}
              <span className="font-normal text-[var(--text-muted)]">logged</span>
            </span>
            <span className="font-semibold text-[var(--text-muted)]">
              {progress.nextTier
                ? `${progress.minutesRemaining} mins to Tier ${progress.nextTier.level}: ${progress.nextTier.name}`
                : 'Max Tier Unlocked · Endless Mastery'}
            </span>
          </div>

          <div
            className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-well)]"
            role="progressbar"
            aria-valuenow={progress.progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Tier progression"
          >
            <div
              className="progress-fill h-full rounded-full bball-surface"
              style={{ width: `${progress.progressPct}%` }}
            />
          </div>
        </div>

        {/* Workout A / B Toggle + Start Sprint CTA */}
        <div className="pt-1 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {(['A', 'B'] as const).map((k) => {
              const active = workoutKey === k;
              const isSuggested = suggestedKey === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setWorkoutKey(k)}
                  className={`btn-tactile flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border px-3 text-sm font-bold ${
                    active
                      ? 'border-white bg-white text-[#0E0F13]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)] hover:text-white'
                  }`}
                >
                  <span>Workout {k}</span>
                  {isSuggested && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                        active
                          ? 'bg-[#FF6B2B] text-white'
                          : 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                      }`}
                    >
                      Next
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={enabledBlocks.length === 0}
            onClick={() => {
              unlockHandleAudio();
              setIsLive(true);
            }}
            className="btn-tactile bball-surface flex w-full min-h-[58px] items-center justify-center gap-2.5 rounded-full text-base font-extrabold uppercase tracking-wide disabled:opacity-45"
          >
            <Play className="h-5 w-5 fill-current" aria-hidden="true" />
            <span>
              Start Handle Sprint {workoutKey} ({plannedMinutes} min)
            </span>
          </button>
        </div>
      </section>

      {/* Clean 4-Block Drill List (Tap any drill to expand single-line Execution Cue) */}
      <section className="space-y-3">
        {activeBlocks.map((block) => (
          <div
            key={block.id}
            className={`overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] ${
              block.enabled ? '' : 'opacity-50'
            }`}
          >
            <div className="flex items-center justify-between gap-3 bg-[var(--bg-well)]/60 px-5 py-3">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-primary)]">
                  Block {block.blockNumber} · {block.targetMinutes} min
                </div>
                <h3 className="text-sm sm:text-base font-bold text-white truncate">
                  {block.title}
                </h3>
              </div>
              {!block.enabled && (
                <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--text-muted)]">
                  Skipped
                </span>
              )}
            </div>

            {block.enabled && (
              <div className="divide-y divide-[var(--border-subtle)]">
                {block.drills.map((drill) => {
                  const isOpen = expandedDrillId === drill.id;
                  const resolved = resolveDrillParams(drill, block.blockNumber, progress.tier);
                  return (
                    <div key={drill.id}>
                      <button
                        type="button"
                        onClick={() => setExpandedDrillId(isOpen ? null : drill.id)}
                        aria-expanded={isOpen}
                        className="flex w-full min-h-[54px] items-center justify-between gap-3 px-5 py-3 text-left hover:bg-white/[0.02] transition-colors"
                      >
                        <span className="text-sm font-semibold text-white truncate">
                          {resolved.displayName}
                        </span>
                        <div className="flex items-center gap-2 shrink-0 tabular">
                          <span className="text-xs font-semibold text-[var(--text-muted)]">
                            {formatDrillMeta(drill, block.blockNumber, progress.tier)}
                          </span>
                          {isOpen ? (
                            <ChevronUp className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                          )}
                        </div>
                      </button>

                      {isOpen && (
                        <div className="border-t border-[var(--border-subtle)]/60 bg-[var(--bg-well)]/60 px-5 py-2.5 text-xs text-[var(--text-secondary)]">
                          <strong className="text-[var(--accent-primary)]">Cue:</strong>{' '}
                          {resolved.displayCue}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </section>

      {/* Recent Handle Sprint Sessions */}
      {sessions.length > 0 && (
        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">
              Recent Handle Sessions
            </h3>
            <span className="text-xs font-semibold text-[var(--text-muted)] tabular">
              {sessions.length} logged
            </span>
          </div>

          <div className="divide-y divide-[var(--border-subtle)]">
            {sessions.slice(0, 6).map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-3 py-2.5 text-xs tabular"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary)]/15 font-extrabold text-[var(--accent-primary)]">
                    {s.workoutKey}
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-white">
                      {s.date} · Tier {s.tierLevel}
                    </div>
                    <div className="flex items-center gap-2 text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {Math.max(1, Math.round(s.durationSeconds / 60))} min
                      </span>
                      <span>· {s.completedBlocks} blocks</span>
                      {s.totalReps ? <span>· {s.totalReps} reps</span> : null}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSessions((prev) => prev.filter((item) => item.id !== s.id))}
                  aria-label="Delete handle session"
                  className="btn-tactile flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--miss-text)]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Offline Template Editor Modal */}
      {showEditor && (
        <HandleTemplateEditor
          template={template}
          initialWorkout={workoutKey}
          tier={progress.tier}
          onSave={(next) => {
            setTemplate(next);
            setToast('Handle Sprint routine saved.');
            setTimeout(() => setToast(null), 2400);
          }}
          onClose={() => setShowEditor(false)}
        />
      )}
    </div>
  );
}
