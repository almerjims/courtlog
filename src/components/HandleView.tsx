import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useModalDialog } from '../hooks/useModalDialog.ts';
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Pencil,
  Play,
  Plus,
  SlidersHorizontal,
  Trash2,
  Volume2,
  VolumeX,
  X,
  Zap,
} from './AppIcons.tsx';
import { unlockHandleAudio } from '../lib/handleAudio.ts';
import {
  FULL_DYLAN_SEGMENTS,
  formatDrillMeta,
  getSuggestedWorkoutKey,
  getTierProgress,
  getTotalActiveMinutes,
  loadHandleMuted,
  resolveDrillParams,
  saveHandleMuted,
} from '../lib/handleEngine.ts';
import { todayISO } from '../lib/stats.ts';
import { HandleLiveRunner } from './HandleLiveRunner.tsx';
import { HandleTemplateEditor } from './HandleTemplateEditor.tsx';
import type {
  HandleDrill,
  HandleRoutinePreset,
  HandleRoutineTemplate,
  HandleSessionLog,
  HandleWorkoutKey,
} from '../types/handle.ts';

interface HandleViewProps {
  sessions: HandleSessionLog[];
  template: HandleRoutineTemplate;
  presets: HandleRoutinePreset[];
  activePresetId: string;
  onSelectPreset: (id: string) => void;
  onCreatePreset: (name: string, baseTemplate?: HandleRoutineTemplate) => HandleRoutinePreset | null;
  onRenamePreset: (id: string, name: string) => void;
  onDeletePreset: (id: string) => void;
  onAddSession: (session: HandleSessionLog) => void;
  onDeleteSession: (id: string) => void;
  onUpdateTemplate: (next: HandleRoutineTemplate) => void;
  initialAction?: 'manual' | 'start' | null;
  onInitialActionConsumed?: () => void;
  onLiveStateChange?: (isLive: boolean) => void;
}

export function HandleView({
  sessions,
  template,
  presets,
  activePresetId,
  onSelectPreset,
  onCreatePreset,
  onRenamePreset,
  onDeletePreset,
  onAddSession,
  onDeleteSession,
  onUpdateTemplate,
  initialAction = null,
  onInitialActionConsumed,
  onLiveStateChange,
}: HandleViewProps) {
  const [muted, setMuted] = useState<boolean>(() => loadHandleMuted());

  const suggestedKey = useMemo(() => getSuggestedWorkoutKey(sessions), [sessions]);
  const [workoutKey, setWorkoutKey] = useState<HandleWorkoutKey>(() =>
    getSuggestedWorkoutKey(sessions),
  );

  const [expandedDrillId, setExpandedDrillId] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [showNewRoutine, setShowNewRoutine] = useState(false);
  const [newRoutineName, setNewRoutineName] = useState('');
  const [newRoutineBase, setNewRoutineBase] = useState<'default' | 'current'>('default');
  const [renamingRoutine, setRenamingRoutine] = useState(false);
  const [renameText, setRenameText] = useState('');
  const [confirmDeleteRoutineId, setConfirmDeleteRoutineId] = useState<string | null>(null);
  const [showManualLog, setShowManualLog] = useState(false);
  const [manualDate, setManualDate] = useState<string>(() => todayISO());
  const [manualWorkout, setManualWorkout] = useState<HandleWorkoutKey>(workoutKey);
  const [manualMinutes, setManualMinutes] = useState<number>(25);
  const [manualBlocks, setManualBlocks] = useState<number>(4);
  const [fullDylanMode, setFullDylanMode] = useState<boolean>(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isLive, setIsLive] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const manualDialogRef = useRef<HTMLDivElement>(null);
  const newRoutineDialogRef = useRef<HTMLDivElement>(null);

  const showToast = useCallback((msg: string, ms = 2800) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), ms);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const closeManualLog = useCallback(() => setShowManualLog(false), []);
  const closeNewRoutine = useCallback(() => setShowNewRoutine(false), []);
  useModalDialog(manualDialogRef, showManualLog, closeManualLog);
  useModalDialog(newRoutineDialogRef, showNewRoutine, closeNewRoutine);

  useEffect(() => {
    saveHandleMuted(muted);
  }, [muted]);

  useEffect(() => {
    onLiveStateChange?.(isLive);
    return () => onLiveStateChange?.(false);
  }, [isLive, onLiveStateChange]);

  const totalMinutes = useMemo(() => getTotalActiveMinutes(sessions), [sessions]);
  const progress = useMemo(() => getTierProgress(totalMinutes), [totalMinutes]);
  const activeBlocks = template[workoutKey];
  const enabledBlocks = useMemo(
    () => activeBlocks.filter((b) => b.enabled && b.drills.length > 0),
    [activeBlocks],
  );
  const plannedMinutes = useMemo(
    () =>
      enabledBlocks.reduce(
        (s, b) => s + b.targetMinutes + (b.blockNumber === 4 && fullDylanMode ? 8 : 0),
        0,
      ),
    [enabledBlocks, fullDylanMode],
  );

  useEffect(() => {
    if (!initialAction) return;
    if (isLive) {
      onInitialActionConsumed?.();
      return;
    }
    if (initialAction === 'manual') {
      setManualDate(todayISO());
      setManualWorkout(suggestedKey);
      setManualMinutes(Math.max(1, plannedMinutes || 25));
      setManualBlocks(Math.max(1, enabledBlocks.length || 4));
      setShowManualLog(true);
    } else if (initialAction === 'start' && enabledBlocks.length > 0) {
      setWorkoutKey(suggestedKey);
      unlockHandleAudio();
      setIsLive(true);
    }
    onInitialActionConsumed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialAction]);

  const handleToggleMute = () => {
    setMuted((m) => !m);
  };

  const handleSaveDrillToTemplate = (blockId: string, drillId: string, updated: HandleDrill) => {
    onUpdateTemplate({
      ...template,
      [workoutKey]: template[workoutKey].map((b) =>
        b.id !== blockId
          ? b
          : {
              ...b,
              drills: b.drills.map((d) => (d.id === drillId ? updated : d)),
            },
      ),
    });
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
    onAddSession(newLog);
    setIsLive(false);

    const nextSuggested = workoutKey === 'A' ? 'B' : 'A';
    setWorkoutKey(nextSuggested);

    const loggedMins = Math.max(1, Math.round(result.durationSeconds / 60));
    const nextTier = getTierProgress(getTotalActiveMinutes([newLog, ...sessions])).tier;
    const unlockedMsg =
      nextTier.level > prevTier ? ` TIER ${nextTier.level} UNLOCKED: ${nextTier.name}!` : '';
    showToast(`Logged ${loggedMins} min (Day ${workoutKey}).${unlockedMsg}`, unlockedMsg ? 5000 : 3200);
  };

  const openManualLog = () => {
    setManualDate(todayISO());
    setManualWorkout(workoutKey);
    setManualMinutes(Math.max(1, plannedMinutes || 25));
    setManualBlocks(Math.max(1, enabledBlocks.length || 4));
    setShowManualLog(true);
  };

  const handleSaveManualLog = () => {
    const mins = Math.max(1, Math.min(240, Math.floor(manualMinutes) || 25));
    const prevTier = progress.tier.level;
    const newLog: HandleSessionLog = {
      id: `handle-manual-${Date.now()}`,
      date: manualDate || todayISO(),
      workoutKey: manualWorkout,
      durationSeconds: mins * 60,
      tierLevel: progress.tier.level,
      completedBlocks: Math.max(1, Math.min(4, manualBlocks)),
      manual: true,
      createdAt: Date.now(),
    };
    onAddSession(newLog);
    setShowManualLog(false);

    const nextSuggested = manualWorkout === 'A' ? 'B' : 'A';
    setWorkoutKey(nextSuggested);

    const nextTier = getTierProgress(getTotalActiveMinutes([newLog, ...sessions])).tier;
    const unlockedMsg =
      nextTier.level > prevTier ? ` TIER ${nextTier.level} UNLOCKED: ${nextTier.name}!` : '';
    showToast(`Manually logged ${mins} min (Day ${manualWorkout}).${unlockedMsg}`, unlockedMsg ? 5000 : 3200);
  };

  if (isLive) {
    return (
      <HandleLiveRunner
        workoutKey={workoutKey}
        initialBlocks={activeBlocks}
        tier={progress.tier}
        muted={muted}
        fullDylanMode={fullDylanMode}
        onToggleFullDylanMode={setFullDylanMode}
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

      {/* Routine Switcher & Custom Routine Creator */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Handle Routine
          </span>
          <div className="flex items-center gap-2">
            {!renamingRoutine && (
              <button
                type="button"
                onClick={() => {
                  const active = presets.find((p) => p.id === activePresetId);
                  setRenameText(active?.name ?? '');
                  setRenamingRoutine(true);
                }}
                aria-label="Rename routine"
                className="btn-tactile flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 text-xs font-bold text-[var(--text-secondary)] hover:text-white"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Rename</span>
              </button>
            )}
            {presets.length > 1 &&
              (confirmDeleteRoutineId === activePresetId ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onDeletePreset(activePresetId);
                      setConfirmDeleteRoutineId(null);
                      showToast('Routine deleted.', 2600);
                    }}
                    className="btn-tactile keep-white flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--miss-solid-btn)] px-3.5 text-xs font-bold text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Confirm?</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteRoutineId(null)}
                    aria-label="Cancel delete routine"
                    className="btn-tactile flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteRoutineId(activePresetId)}
                  className="btn-tactile flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 text-xs font-bold text-[var(--text-muted)] hover:text-[var(--miss-text)]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              ))}
          </div>
        </div>

        {renamingRoutine && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (renameText.trim()) {
                onRenamePreset(activePresetId, renameText.trim());
                setRenamingRoutine(false);
                showToast('Routine renamed.', 2200);
              }
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <input
              type="text"
              aria-label="Routine name"
              value={renameText}
              onChange={(e) => setRenameText(e.target.value)}
              placeholder="Routine name"
              autoFocus
              className="min-w-[160px] flex-1 min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-well)] px-3 text-base sm:text-xs font-semibold text-white focus:border-[var(--accent-primary)]"
            />
            <button
              type="submit"
              disabled={!renameText.trim()}
              className="btn-tactile pill-active min-h-[44px] rounded-xl px-4 text-xs font-bold disabled:opacity-40"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setRenamingRoutine(false)}
              className="btn-tactile min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 text-xs font-bold text-[var(--text-muted)]"
            >
              Cancel
            </button>
          </form>
        )}

        <div role="group" aria-label="Choose Handle routine" className="flex flex-wrap items-center gap-2">
          {presets.map((p) => {
            const isSelected = p.id === activePresetId;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  onSelectPreset(p.id);
                  setConfirmDeleteRoutineId(null);
                  setRenamingRoutine(false);
                }}
                className={`btn-tactile min-h-[44px] rounded-full border px-3.5 text-xs font-bold ${
                  isSelected
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/18 text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)] hover:text-white'
                }`}
              >
                {p.name}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setNewRoutineName('');
              setNewRoutineBase('default');
              setShowNewRoutine(true);
            }}
            className="btn-tactile flex min-h-[38px] items-center gap-1 rounded-full border border-dashed border-[var(--border-strong)] bg-transparent px-3.5 text-xs font-bold text-[var(--accent-primary)] hover:border-[var(--accent-primary)]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Routine</span>
          </button>
        </div>
      </section>

      {/* Progression Header Card */}
      <section
        data-tour="handle-card"
        className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4"
      >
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
              className="progress-fill h-full w-full rounded-full bball-surface"
              style={{ transform: `scaleX(${Math.min(1, progress.progressPct / 100)})` }}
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
                      ? 'pill-active'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)] hover:text-white'
                  }`}
                >
                  <span>Day {k}</span>
                  {isSuggested && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-extrabold uppercase ${
                        active
                          ? 'bball-surface'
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

          <div className="flex items-stretch gap-2">
            <button
              type="button"
              disabled={enabledBlocks.length === 0}
              onClick={() => {
                unlockHandleAudio();
                setIsLive(true);
              }}
              className="btn-tactile bball-surface flex flex-1 min-h-[56px] items-center justify-center gap-2 rounded-full px-4 text-sm sm:text-base font-extrabold uppercase tracking-wide disabled:opacity-45"
            >
              <Play className="h-5 w-5 fill-current shrink-0" aria-hidden="true" />
              <span className="truncate">
                Start Day {workoutKey} ({plannedMinutes}m)
              </span>
            </button>

            <button
              type="button"
              onClick={openManualLog}
              title="Forgot your phone? Log a completed Handle Drills manually"
              className="btn-tactile flex shrink-0 min-h-[56px] items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-4 text-xs sm:text-sm font-bold text-white hover:border-[var(--accent-primary)]"
            >
              Manual log
            </button>
          </div>
        </div>
      </section>

      {/* Clean 4-Block Drill List (Tap any drill to expand single-line Execution Cue) */}
      <section className="space-y-3">
        <p className="px-1 text-xs font-medium text-[var(--text-muted)]">
          Tap any drill below to see how to do it.
        </p>
        {activeBlocks.map((block, bIdx) => (
          <div
            key={block.id}
            className={`overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] ${
              block.enabled ? '' : 'opacity-50'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[var(--bg-well)]/60 px-5 py-3">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-primary)]">
                  Block {block.blockNumber} ·{' '}
                  {block.targetMinutes + (block.blockNumber === 4 && fullDylanMode ? 8 : 0)} min
                </div>
                <h3 className="text-sm sm:text-base font-bold leading-snug text-white break-words">
                  {block.title}
                </h3>
              </div>

              {block.blockNumber === 4 && block.enabled && (
                <div
                  role="group"
                  aria-label="Block 4 attack mode"
                  className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
                >
                  <button
                    type="button"
                    onClick={() => setFullDylanMode(false)}
                    aria-pressed={!fullDylanMode}
                    className={`btn-tactile rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      !fullDylanMode
                        ? 'pill-active'
                        : 'text-[var(--text-muted)] hover:text-white'
                    }`}
                  >
                    1 Move (7m)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFullDylanMode(true)}
                    aria-pressed={fullDylanMode}
                    className={`btn-tactile rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      fullDylanMode
                        ? 'bball-surface'
                        : 'text-[var(--text-muted)] hover:text-white'
                    }`}
                  >
                    {activePresetId === 'my-personal-handle'
                      ? 'Full Dylan · 3 Moves (15m)'
                      : 'All 3 Moves (15m)'}
                  </button>
                </div>
              )}

              {!block.enabled && (
                <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--text-muted)]">
                  Skipped
                </span>
              )}
            </div>

            {block.enabled && (
              <div className="divide-y divide-[var(--border-subtle)]">
                {block.drills.map((drill, dIdx) => {
                  if (block.blockNumber === 4 && drill.type === 'live_attacks' && fullDylanMode) {
                    return (
                      <div key={drill.id} className="divide-y divide-[var(--border-subtle)]/70">
                        {FULL_DYLAN_SEGMENTS.map((seg, idx) => {
                          const segKey = `${drill.id}-seg-${idx}`;
                          const segOpen = expandedDrillId === segKey;
                          return (
                            <div key={segKey}>
                              <button
                                type="button"
                                onClick={() => setExpandedDrillId(segOpen ? null : segKey)}
                                aria-expanded={segOpen}
                                className="flex w-full min-h-[54px] items-center justify-between gap-3 px-5 py-3 text-left hover:bg-white/[0.02] transition-colors"
                              >
                                <div className="min-w-0">
                                  <div className="text-sm font-semibold leading-snug text-white break-words">
                                    {seg.move}
                                  </div>
                                  <div className="text-[11px] font-medium text-[var(--text-muted)]">
                                    Spot: {seg.spot}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0 tabular">
                                  <span className="rounded-full bg-[var(--accent-primary)]/15 px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent-primary)]">
                                    {seg.windowLabel}
                                  </span>
                                  {segOpen ? (
                                    <ChevronUp className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                                  ) : (
                                    <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                                  )}
                                </div>
                              </button>
                              {segOpen && (
                                <div className="border-t border-[var(--border-subtle)]/60 bg-[var(--bg-well)]/60 px-5 py-2.5 text-xs text-[var(--text-secondary)]">
                                  <strong className="text-[var(--accent-primary)]">Cue:</strong>{' '}
                                  {seg.cue}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  }

                  const isOpen = expandedDrillId === drill.id;
                  const resolved = resolveDrillParams(drill, block.blockNumber, progress.tier);
                  return (
                    <div key={drill.id}>
                      <button
                        type="button"
                        data-tour={bIdx === 0 && dIdx === 0 ? 'handle-first-drill' : undefined}
                        onClick={() => setExpandedDrillId(isOpen ? null : drill.id)}
                        aria-expanded={isOpen}
                        className="flex w-full min-h-[54px] items-center justify-between gap-3 px-5 py-3 text-left hover:bg-white/[0.02] transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold leading-snug text-white break-words">
                            {resolved.displayName}
                          </div>
                          {resolved.startingSpot && (
                            <div className="text-[11px] font-medium text-[var(--text-muted)]">
                              Spot: {resolved.startingSpot}
                            </div>
                          )}
                        </div>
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

      {/* Recent Handle Drills Sessions */}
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
                    <div className="flex items-center gap-1.5 font-bold text-white">
                      <span>
                        {s.date} · Tier {s.tierLevel}
                      </span>
                      {s.manual && (
                        <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                          Manual
                        </span>
                      )}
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

                {confirmDeleteId === s.id ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteSession(s.id);
                        setConfirmDeleteId(null);
                      }}
                      className="btn-tactile keep-white min-h-[44px] rounded-xl bg-[var(--miss-solid-btn)] px-3 text-xs font-bold text-white"
                    >
                      Delete?
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      aria-label="Cancel delete"
                      className="btn-tactile flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(s.id)}
                    aria-label="Delete handle session"
                    className="btn-tactile flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--miss-text)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Manual Log Modal (Forgot phone / quick check-in) */}
      {showManualLog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="handle-manual-title"
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4 backdrop-blur-sm"
          onClick={closeManualLog}
        >
          <div
            ref={manualDialogRef}
            tabIndex={-1}
            className="sheet-enter max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 pb-[max(1.75rem,env(safe-area-inset-bottom))] sm:p-6 shadow-2xl space-y-5 outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="handle-manual-title"
                  className="font-display text-2xl font-bold uppercase tracking-wide text-white"
                >
                  Manual Log
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Left your phone off-court? Log it here to count toward your Tier &amp; Home streak.
                </p>
              </div>
              <button
                type="button"
                onClick={closeManualLog}
                aria-label="Close manual log"
                className="btn-tactile flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)] hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Date */}
              <label className="block space-y-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Date
                </span>
                <div className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 min-h-[46px] focus-within:border-[var(--accent-primary)]">
                  <CalendarDays className="h-4 w-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                  <input
                    type="date"
                    value={manualDate}
                    onChange={(e) => e.target.value && setManualDate(e.target.value)}
                    className="w-full bg-transparent text-base sm:text-sm font-bold text-white tabular"
                  />
                </div>
              </label>

              {/* Day A / B */}
              <div className="space-y-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Day
                </span>
                <div role="group" aria-label="Handle day" className="grid grid-cols-2 gap-2">
                  {(['A', 'B'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={manualWorkout === k}
                      onClick={() => setManualWorkout(k)}
                      className={`btn-tactile min-h-[44px] rounded-2xl border text-sm font-bold ${
                        manualWorkout === k
                          ? 'pill-active'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)]'
                      }`}
                    >
                      Day {k}
                    </button>
                  ))}
                </div>
              </div>

              {/* Minutes Logged */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Active Minutes
                  </span>
                  <span className="text-xs font-bold text-[var(--accent-primary)] tabular">
                    +{manualMinutes} mins to Tier
                  </span>
                </div>

                <div role="group" aria-label="Minute presets" className="grid grid-cols-5 gap-1.5">
                  {[10, 15, 20, 25, 30].map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={manualMinutes === m}
                      onClick={() => setManualMinutes(m)}
                      className={`btn-tactile min-h-[44px] rounded-xl border text-xs font-bold tabular ${
                        manualMinutes === m
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {m}m
                    </button>
                  ))}
                </div>

                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={240}
                  value={manualMinutes}
                  onChange={(e) => setManualMinutes(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  aria-label="Custom minutes"
                  className="w-full min-h-[44px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 text-base sm:text-sm font-bold text-white focus:border-[var(--accent-primary)] tabular"
                />
              </div>

              {/* Blocks Completed */}
              <div className="space-y-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Blocks Completed
                </span>
                <div role="group" aria-label="Blocks completed" className="grid grid-cols-4 gap-2">
                  {[1, 2, 3, 4].map((b) => (
                    <button
                      key={b}
                      type="button"
                      aria-pressed={manualBlocks === b}
                      onClick={() => setManualBlocks(b)}
                      className={`btn-tactile min-h-[44px] rounded-xl border text-xs font-bold tabular ${
                        manualBlocks === b
                          ? 'pill-active'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {b} / 4
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveManualLog}
              className="btn-tactile bball-surface flex w-full min-h-[54px] items-center justify-center gap-2 rounded-full text-sm font-extrabold uppercase tracking-wide"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Log Day {manualWorkout} ({manualMinutes}m)</span>
            </button>
          </div>
        </div>
      )}

      {/* New Custom Handle Routine Modal */}
      {showNewRoutine && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="handle-new-routine-title"
          onClick={closeNewRoutine}
        >
          <div
            ref={newRoutineDialogRef}
            tabIndex={-1}
            className="sheet-enter max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 pb-[max(1.75rem,env(safe-area-inset-bottom))] sm:p-6 space-y-4 shadow-2xl outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="handle-new-routine-title"
                className="font-display text-xl font-bold uppercase tracking-wide text-white"
              >
                New Handle Routine
              </h2>
              <button
                type="button"
                onClick={closeNewRoutine}
                aria-label="Close"
                className="btn-tactile flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-muted)] hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="new-handle-routine-name"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]"
                >
                  Routine Name
                </label>
                <input
                  id="new-handle-routine-name"
                  type="text"
                  value={newRoutineName}
                  onChange={(e) => setNewRoutineName(e.target.value)}
                  placeholder="e.g., Game-Day Warmup or Tight Space Handle"
                  autoFocus
                  className="w-full min-h-[44px] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-well)] px-3.5 py-2.5 text-base sm:text-sm font-semibold text-white focus:border-[var(--accent-primary)]"
                />
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Start From
                </span>
                <div role="group" aria-label="Starting template" className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    aria-pressed={newRoutineBase === 'default'}
                    onClick={() => setNewRoutineBase('default')}
                    className={`btn-tactile min-h-[44px] rounded-2xl border px-3 py-2.5 text-xs font-bold ${
                      newRoutineBase === 'default'
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/18 text-white'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)]'
                    }`}
                  >
                    Pro Default Template
                  </button>
                  <button
                    type="button"
                    aria-pressed={newRoutineBase === 'current'}
                    onClick={() => setNewRoutineBase('current')}
                    className={`btn-tactile min-h-[44px] rounded-2xl border px-3 py-2.5 text-xs font-bold ${
                      newRoutineBase === 'current'
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/18 text-white'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)]'
                    }`}
                  >
                    Copy Current Routine
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={closeNewRoutine}
                className="btn-tactile min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-4 text-xs font-bold text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!newRoutineName.trim()}
                onClick={() => {
                  const created = onCreatePreset(
                    newRoutineName.trim(),
                    newRoutineBase === 'current' ? template : undefined,
                  );
                  if (created) {
                    setShowNewRoutine(false);
                    setShowEditor(true);
                    showToast(`Created "${created.name}". Customize your blocks & drills below.`, 3200);
                  }
                }}
                className="btn-tactile bball-surface min-h-[44px] rounded-full px-5 text-xs font-extrabold uppercase tracking-wide disabled:opacity-40"
              >
                Create &amp; Edit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Offline Template Editor Modal */}
      {showEditor && (
        <HandleTemplateEditor
          template={template}
          initialWorkout={workoutKey}
          tier={progress.tier}
          onSave={(next) => {
            onUpdateTemplate(next);
            showToast('Handle Drills routine saved.', 2400);
          }}
          onClose={() => setShowEditor(false)}
        />
      )}
    </div>
  );
}
