import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  EyeOff,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Square,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import {
  calcPct,
  computeSessionSummary,
  drillDelta,
  findPreviousSession,
  formatClock,
  formatDelta,
  formatPct,
} from '../lib/stats.ts';
import { useElapsedSeconds } from '../hooks/useTrackerStore.ts';
import {
  MOOD_TAGS,
  type DrillCategory,
  type DrillLog,
  type MoodTag,
  type ShotDirection,
  type TemplateDrill,
  type WorkoutSession,
  type WorkoutTemplate,
  type WorkoutTimerState,
} from '../types.ts';

interface WorkoutsViewProps {
  draft: WorkoutSession;
  activeTemplate: WorkoutTemplate;
  templates: WorkoutTemplate[];
  sessions: WorkoutSession[];
  editingSessionId: string | null;
  timer: WorkoutTimerState;
  showRoutinePicker: boolean;
  onChooseRoutine: (templateId: string, withTimer: boolean) => void;
  onBackToPicker: () => void;
  onDiscardWorkout: () => void;
  onOpenFormCheck: () => void;
  onStartTimer: () => void;
  onPauseTimer: () => void;
  onResumeTimer: () => void;
  onUpdateDrillLog: (drillId: string, updater: (prev: DrillLog) => DrillLog) => void;
  onToggleSkipDrill: (drillId: string) => void;
  onAddExtraDrill: (drill: TemplateDrill) => void;
  onDateChange: (date: string) => void;
  onMakesOnlyChange: (makesOnly: boolean) => void;
  onToggleMood: (tag: MoodTag) => void;
  onNotesChange: (notes: string) => void;
  onSaveSession: () => { ok: boolean; error?: string; newPRs?: string[] };
}

export function WorkoutsView({
  draft,
  activeTemplate,
  templates,
  sessions,
  editingSessionId,
  timer,
  showRoutinePicker,
  onChooseRoutine,
  onBackToPicker,
  onDiscardWorkout,
  onOpenFormCheck,
  onStartTimer,
  onPauseTimer,
  onResumeTimer,
  onUpdateDrillLog,
  onToggleSkipDrill,
  onAddExtraDrill,
  onDateChange,
  onMakesOnlyChange,
  onToggleMood,
  onNotesChange,
  onSaveSession,
}: WorkoutsViewProps) {
  const elapsedSeconds = useElapsedSeconds(timer);
  const [collapsedBlocks, setCollapsedBlocks] = useState<Record<string, boolean>>({});
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [showAddExtra, setShowAddExtra] = useState(false);
  const [extraName, setExtraName] = useState('');
  const [extraGoal, setExtraGoal] = useState(10);
  const [extraCategory, setExtraCategory] = useState<DrillCategory>('midrange');
  const [extraDirection, setExtraDirection] = useState<ShotDirection>('neutral');
  const [extraStreak, setExtraStreak] = useState(false);
  const [restSecondsLeft, setRestSecondsLeft] = useState<number | null>(null);
  const [showRestPicker, setShowRestPicker] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(
    null,
  );

  // Subtle Web Audio gym chime when rest timer finishes
  const playRestChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      [660, 880].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.18, ctx.currentTime + i * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.16 + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.16);
        osc.stop(ctx.currentTime + i * 0.16 + 0.26);
      });
    } catch {
      // Ignore if audio context is blocked
    }
  };

  useEffect(() => {
    if (restSecondsLeft === null) return;
    if (restSecondsLeft <= 0) {
      playRestChime();
      setSaveFeedback({ type: 'ok', msg: 'Rest done — back to shooting!' });
      setTimeout(() => setSaveFeedback(null), 2600);
      setRestSecondsLeft(null);
      return;
    }
    const id = window.setTimeout(() => setRestSecondsLeft((s) => (s !== null ? s - 1 : null)), 1000);
    return () => window.clearTimeout(id);
  }, [restSecondsLeft]);

  const summary = useMemo(
    () => computeSessionSummary(draft, activeTemplate),
    [draft, activeTemplate],
  );

  const previousSession = useMemo(
    () => findPreviousSession(sessions, draft.date, editingSessionId ?? undefined),
    [sessions, draft.date, editingSessionId],
  );

  // Find the most recent prior log per drill across all saved workouts so alternating routines still shows your score to beat
  const lastLogByDrill = useMemo(() => {
    const map = new Map<string, { log: DrillLog; makesOnly: boolean }>();
    const prior = sessions
      .filter((s) => s.id !== editingSessionId && s.date <= draft.date)
      .sort((a, b) =>
        a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date),
      );
    for (const s of prior) {
      for (const [id, log] of Object.entries(s.drills)) {
        if (map.has(id)) continue;
        if (log.makes > 0 || (log.attempts ?? 0) > 0) {
          map.set(id, { log, makesOnly: s.makesOnly });
        }
      }
    }
    return map;
  }, [sessions, draft.date, editingSessionId]);

  const progressPct =
    summary.grandTotal.targetMakes > 0
      ? Math.min(100, (summary.grandTotal.makes / summary.grandTotal.targetMakes) * 100)
      : 0;

  const toggleBlock = (blockId: string) => {
    setCollapsedBlocks((prev) => ({ ...prev, [blockId]: !prev[blockId] }));
  };

  const handleSave = () => {
    const res = onSaveSession();
    if (res.ok) {
      const prMsg =
        res.newPRs && res.newPRs.length > 0 ? ` NEW PR: ${res.newPRs.join(' · ')}` : '';
      setSaveFeedback({
        type: 'ok',
        msg: `${editingSessionId ? 'Workout updated!' : 'Workout saved!'}${prMsg}`,
      });
      setTimeout(() => setSaveFeedback(null), prMsg ? 4500 : 2800);
    } else {
      setSaveFeedback({ type: 'err', msg: res.error ?? 'Enter at least one shot first.' });
      setTimeout(() => setSaveFeedback(null), 3200);
    }
  };

  if (showRoutinePicker) {
    return (
      <div className="space-y-4 pb-36 lg:pb-12">
        <div className="px-1">
          <h2 className="text-2xl font-bold uppercase tracking-wide text-white">
            Choose Routine
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Pick a shooting routine to start with a timer or log manually
          </p>
        </div>

        <div className="space-y-3">
          {templates.map((tpl) => {
            const totalMakes = tpl.blocks.reduce(
              (sum, b) => sum + b.drills.reduce((ds, d) => ds + d.targetMakes, 0),
              0,
            );
            const drillCount = tpl.blocks.reduce((sum, b) => sum + b.drills.length, 0);
            const isCurrent = tpl.id === activeTemplate.id;

            return (
              <div
                key={tpl.id}
                className={`rounded-3xl border p-5 transition-colors ${
                  isCurrent
                    ? 'border-[var(--accent-primary)]/40 bg-[var(--bg-surface)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white">
                      {tpl.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)] tabular">
                      {tpl.blocks.length} sections · {drillCount} drills · {totalMakes} makes goal
                    </p>
                  </div>
                  <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 py-1 text-xs font-bold text-[var(--accent-primary)] tabular">
                    {totalMakes} makes
                  </span>
                </div>

                <div className="mt-4 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onChooseRoutine(tpl.id, true)}
                    className="btn-tactile bball-surface flex-[3] min-h-[48px] flex items-center justify-center gap-2 rounded-full px-5 text-sm font-bold"
                  >
                    <Play className="h-4 w-4 fill-current shrink-0" aria-hidden="true" />
                    <span>Start Workout</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChooseRoutine(tpl.id, false)}
                    className="btn-tactile flex-1 min-h-[48px] min-w-[96px] flex items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-white whitespace-nowrap"
                  >
                    Manual log
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-52 lg:pb-28">
      {/* Minimalist Top Bar + Live Timer Pill */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2.5 min-w-0">
          {!editingSessionId && timer.status === 'idle' && (
            <button
              type="button"
              onClick={onBackToPicker}
              aria-label="Choose a different routine"
              title="Change routine"
              className="btn-tactile flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <div className="min-w-0">
            <h2 className="text-xl font-bold uppercase tracking-wide text-white truncate">
              {activeTemplate.name}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)] tabular">
              <label
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-xs font-semibold text-white focus-within:border-[var(--accent-primary)]"
                title="Change workout date"
              >
                <CalendarDays className="h-3.5 w-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                <input
                  type="date"
                  aria-label="Workout date"
                  value={draft.date}
                  onChange={(e) => e.target.value && onDateChange(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-white outline-none [color-scheme:dark]"
                />
              </label>
              <span>
                {editingSessionId
                  ? 'Editing saved workout'
                  : timer.status === 'idle'
                    ? 'Manual log'
                    : 'Timer active'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenFormCheck}
            className="btn-tactile flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-white hover:border-[var(--accent-primary)]"
          >
            <Camera className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>Check Form</span>
          </button>

          {restSecondsLeft !== null ? (
            <button
              type="button"
              onClick={() => setRestSecondsLeft(null)}
              title="Tap to stop rest timer"
              className="btn-tactile flex items-center gap-1.5 rounded-xl border border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 px-3 py-2 text-xs font-bold text-[var(--accent-primary)] tabular"
            >
              <Timer className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
              <span>Rest {formatClock(restSecondsLeft)}</span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowRestPicker((v) => !v)}
              className="btn-tactile flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-white"
            >
              <Timer className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>Rest</span>
            </button>
          )}

          {!editingSessionId && (
            timer.status === 'idle' ? (
              <button
                type="button"
                onClick={onStartTimer}
                className="btn-tactile flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-white hover:border-[var(--accent-primary)]"
              >
                <Play className="h-3.5 w-3.5 text-[var(--accent-primary)] fill-current" aria-hidden="true" />
                <span>Start Timer</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={timer.status === 'running' ? onPauseTimer : onResumeTimer}
                className="btn-tactile flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-bold text-white tabular"
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    timer.status === 'running'
                      ? 'bg-[var(--make-solid)] animate-pulse'
                      : 'bg-[#F59E0B]'
                  }`}
                  aria-hidden="true"
                />
                <span>{formatClock(elapsedSeconds)}</span>
                {timer.status === 'running' ? (
                  <Pause className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5 text-[var(--make-text)] fill-current" aria-hidden="true" />
                )}
              </button>
            )
          )}

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={draft.makesOnly}
              onChange={(e) => onMakesOnlyChange(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--accent-primary)] rounded"
            />
            <span>Makes only</span>
          </label>

          {!editingSessionId && (timer.status !== 'idle' || summary.grandTotal.makes > 0 || summary.grandTotal.attempts > 0) && (
            confirmDiscard ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onDiscardWorkout();
                    setConfirmDiscard(false);
                  }}
                  className="btn-tactile rounded-xl bg-[var(--miss-solid)] px-3 py-2 text-xs font-bold text-white"
                >
                  Confirm Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(false)}
                  className="btn-tactile rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDiscard(true)}
                aria-label="Delete active workout"
                title="Delete workout"
                className="btn-tactile flex items-center gap-1.5 rounded-xl border border-[var(--miss-border)] bg-[var(--miss-bg)] px-3 py-2 text-xs font-semibold text-[var(--miss-text)] hover:bg-[var(--miss-solid)]/20"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Rest Timer Preset Bar */}
      {showRestPicker && restSecondsLeft === null && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs">
          <span className="font-semibold text-[var(--text-secondary)]">Water break countdown:</span>
          <div className="flex items-center gap-1.5">
            {[30, 45, 60, 90].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => {
                  setRestSecondsLeft(sec);
                  setShowRestPicker(false);
                }}
                className="btn-tactile rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-3 py-1 font-bold text-white hover:border-[var(--accent-primary)] tabular"
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Minimalist Drill Sections */}
      <div className="space-y-3">
        {[
          ...activeTemplate.blocks,
          ...((draft.extraDrills?.length ?? 0) > 0
            ? [{ id: 'extra-drills', name: 'Bonus Drills (Today)', drills: draft.extraDrills ?? [] }]
            : []),
        ].map((block) => {
          const skippedSet = new Set(draft.skippedDrillIds ?? []);
          const visibleDrills = block.drills.filter((d) => !skippedSet.has(d.id));
          if (visibleDrills.length === 0) return null;

          const blockStat = summary.byBlock[block.id] ?? {
            makes: 0,
            attempts: 0,
            targetMakes: 0,
            pct: null,
          };
          const isCollapsed = !!collapsedBlocks[block.id];
          const blockDone = blockStat.targetMakes > 0 && blockStat.makes >= blockStat.targetMakes;

          return (
            <section
              key={block.id}
              className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
            >
              <button
                type="button"
                onClick={() => toggleBlock(block.id)}
                aria-expanded={!isCollapsed}
                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-white/[0.02] transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                      blockDone ? 'bg-[var(--make-solid)]' : 'bball-surface'
                    }`}
                    aria-hidden="true"
                  />
                  <h3 className="text-sm sm:text-base font-bold text-white truncate">
                    {block.name}
                  </h3>
                </div>

                <div className="flex items-center gap-2.5 shrink-0 tabular">
                  <span
                    className={`text-xs font-semibold ${
                      blockDone ? 'text-[var(--make-text)]' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {blockStat.makes}/{blockStat.targetMakes}
                    {!draft.makesOnly && blockStat.attempts > 0
                      ? ` · ${formatPct(blockStat.pct, 0)}`
                      : ''}
                  </span>
                  {isCollapsed ? (
                    <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                  ) : (
                    <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                  )}
                </div>
              </button>

              {!isCollapsed && (
                <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
                  {visibleDrills.map((drill) => {
                    const log: DrillLog = draft.drills[drill.id] ?? {
                      drillId: drill.id,
                      makes: 0,
                      attempts: draft.makesOnly ? null : 0,
                      targetMakes: drill.targetMakes,
                    };
                    const pct = draft.makesOnly ? null : calcPct(log.makes, log.attempts);
                    const lastEntry = lastLogByDrill.get(drill.id);
                    const prevLog = previousSession?.drills[drill.id] ?? lastEntry?.log;
                    const prevMakesOnly = previousSession?.drills[drill.id]
                      ? previousSession.makesOnly
                      : (lastEntry?.makesOnly ?? true);
                    const prevPct =
                      prevLog && !prevMakesOnly ? calcPct(prevLog.makes, prevLog.attempts) : null;
                    const delta = drillDelta(log, prevLog, draft.makesOnly, prevMakesOnly);
                    const hitTarget = log.makes >= log.targetMakes;

                    return (
                      <div key={drill.id} className="px-4 py-3.5 sm:px-5">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          {/* Left: Drill Name, On-the-Fly Goal Edit & Skip */}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2 sm:justify-start">
                              <div className="flex items-center gap-2 min-w-0">
                                {hitTarget && (
                                  <Check
                                    className="h-4 w-4 shrink-0 text-[var(--make-text)]"
                                    aria-label="Goal reached"
                                  />
                                )}
                                <span className="text-sm sm:text-[15px] font-semibold text-white truncate">
                                  {drill.name}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() => onToggleSkipDrill(drill.id)}
                                title="Skip this drill today"
                                aria-label={`Skip ${drill.name} today`}
                                className="btn-tactile flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-white/5 hover:text-white"
                              >
                                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>

                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)] tabular">
                              {editingGoalId === drill.id ? (
                                <span className="inline-flex items-center gap-1.5">
                                  <span>Goal:</span>
                                  <input
                                    type="number"
                                    inputMode="numeric"
                                    min={1}
                                    autoFocus
                                    value={log.targetMakes}
                                    onChange={(e) =>
                                      onUpdateDrillLog(drill.id, (cur) => ({
                                        ...cur,
                                        targetMakes: Math.max(1, parseInt(e.target.value, 10) || 1),
                                      }))
                                    }
                                    onBlur={() => setEditingGoalId(null)}
                                    onKeyDown={(e) => e.key === 'Enter' && setEditingGoalId(null)}
                                    className="w-14 rounded-lg border border-[var(--accent-primary)] bg-[var(--bg-well)] px-1.5 py-0.5 text-center text-xs font-bold text-white outline-none"
                                  />
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setEditingGoalId(drill.id)}
                                  title="Tap to change today's goal"
                                  className="rounded-md border border-transparent px-1 -mx-1 hover:border-[var(--border-strong)] hover:text-white"
                                >
                                  Goal: {log.targetMakes}
                                </button>
                              )}

                              {drill.editableTarget && (
                                <div className="inline-flex items-center gap-1">
                                  {[5, 10, 30].map((preset) => (
                                    <button
                                      key={preset}
                                      type="button"
                                      onClick={() =>
                                        onUpdateDrillLog(drill.id, (cur) => ({
                                          ...cur,
                                          targetMakes: preset,
                                        }))
                                      }
                                      className={`btn-tactile rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${
                                        log.targetMakes === preset
                                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                                          : 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-muted)] hover:text-white'
                                      }`}
                                    >
                                      {preset}
                                    </button>
                                  ))}
                                </div>
                              )}

                              {!draft.makesOnly && pct !== null && (
                                <span className="font-semibold text-white">
                                  · {Math.round(pct)}%
                                </span>
                              )}

                              {delta !== null && (
                                <span
                                  className={`whitespace-nowrap font-semibold ${
                                    delta >= 0
                                      ? 'text-[var(--make-text)]'
                                      : 'text-[var(--miss-text)]'
                                  }`}
                                >
                                  ({delta >= 0 ? '↑' : '↓'} {formatDelta(delta)})
                                </span>
                              )}

                              {prevLog && (
                                <span className="whitespace-nowrap text-[11px] text-[var(--text-muted)]">
                                  · Last:{' '}
                                  <span className="text-[var(--text-secondary)] font-semibold">
                                    {prevLog.makes}
                                    {!prevMakesOnly && prevLog.attempts !== null
                                      ? `/${prevLog.attempts}`
                                      : ''}
                                    {prevPct !== null ? ` (${Math.round(prevPct)}%)` : ''}
                                  </span>
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Right: Minimalist Type-Only Numeric Controls (+ optional In-a-Row Streak) */}
                          <MinimalNumericInputs
                            drillName={drill.name}
                            makes={log.makes}
                            attempts={log.attempts}
                            makesOnly={draft.makesOnly}
                            trackStreak={drill.trackStreak}
                            bestStreak={log.bestStreak}
                            onChangeMakes={(val) =>
                              onUpdateDrillLog(drill.id, (cur) => ({
                                ...cur,
                                makes: val,
                              }))
                            }
                            onChangeAttempts={(val) =>
                              onUpdateDrillLog(drill.id, (cur) => ({
                                ...cur,
                                attempts: val,
                              }))
                            }
                            onChangeStreak={(val) =>
                              onUpdateDrillLog(drill.id, (cur) => ({
                                ...cur,
                                bestStreak: val,
                              }))
                            }
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Skipped Drills Restore Strip + On-the-Fly Add Extra Drill */}
      <div className="space-y-3">
        {(draft.skippedDrillIds?.length ?? 0) > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-xs">
            <span className="text-[var(--text-muted)]">
              {draft.skippedDrillIds?.length} skipped drill
              {(draft.skippedDrillIds?.length ?? 0) === 1 ? '' : 's'} hidden today
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(draft.skippedDrillIds ?? []).map((id) => {
                const found = [
                  ...activeTemplate.blocks.flatMap((b) => b.drills),
                  ...(draft.extraDrills ?? []),
                ].find((d) => d.id === id);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onToggleSkipDrill(id)}
                    className="btn-tactile inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-2.5 py-1 text-[11px] font-semibold text-white"
                  >
                    <RotateCcw className="h-3 w-3 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span>{found?.name ?? 'Restore'}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {showAddExtra ? (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-white">
              Add Bonus Drill for Today
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <input
                type="text"
                value={extraName}
                onChange={(e) => setExtraName(e.target.value)}
                placeholder="Drill name (e.g., Deep Logo 3s)"
                className="sm:col-span-5 min-h-[42px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 text-sm text-white outline-none focus:border-[var(--accent-primary)]"
              />
              <select
                value={extraCategory}
                onChange={(e) => setExtraCategory(e.target.value as DrillCategory)}
                aria-label="Bonus drill type"
                className="sm:col-span-2 min-h-[42px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-2 text-xs font-semibold text-white"
              >
                <option value="warmup">Warmup</option>
                <option value="midrange">Mid-Range</option>
                <option value="three">3-Pointer</option>
                <option value="freethrow">Free Throw</option>
              </select>
              <select
                value={extraDirection}
                onChange={(e) => setExtraDirection(e.target.value as ShotDirection)}
                aria-label="Bonus drill side"
                className="sm:col-span-2 min-h-[42px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-2 text-xs font-semibold text-white"
              >
                <option value="neutral">Center</option>
                <option value="left">Left</option>
                <option value="right">Right</option>
              </select>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                value={extraGoal}
                onChange={(e) => setExtraGoal(Math.max(1, parseInt(e.target.value, 10) || 1))}
                aria-label="Bonus drill goal"
                className="sm:col-span-1 min-h-[42px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-2 text-center text-sm font-bold text-white tabular"
              />
              <button
                type="button"
                onClick={() => {
                  const trimmed = extraName.trim();
                  if (!trimmed) return;
                  onAddExtraDrill({
                    id: `extra-${Date.now()}`,
                    name: trimmed,
                    targetMakes: Math.max(1, extraGoal),
                    category: extraCategory,
                    direction: extraDirection,
                    trackStreak: extraStreak,
                  });
                  setExtraName('');
                  setExtraGoal(10);
                  setExtraStreak(false);
                  setShowAddExtra(false);
                }}
                className="btn-tactile bball-surface sm:col-span-2 min-h-[42px] rounded-xl px-3 text-xs font-bold"
              >
                Add
              </button>
            </div>
            <div className="flex items-center justify-between text-xs">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={extraStreak}
                  onChange={(e) => setExtraStreak(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--accent-primary)] rounded"
                />
                <span>Track "In a row" streak</span>
              </label>
              <button
                type="button"
                onClick={() => setShowAddExtra(false)}
                className="text-[var(--text-muted)] hover:text-white"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowAddExtra(true)}
            className="btn-tactile flex w-full min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/60 text-xs font-bold text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-white"
          >
            <Plus className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>Add Extra Drill for Today</span>
          </button>
        )}
      </div>

      {/* End-of-Workout Feel & Notes */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-3.5">
        <div>
          <h3 className="text-sm font-bold text-white">How did this workout feel?</h3>
          <p className="text-xs text-[var(--text-muted)]">Optional — add before saving</p>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="How this workout felt">
          {MOOD_TAGS.map((tag) => {
            const active = draft.moodTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => onToggleMood(tag)}
                aria-pressed={active}
                className={`btn-tactile min-h-[38px] rounded-xl border px-3.5 text-xs font-semibold ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)] hover:text-white'
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>

        <textarea
          rows={3}
          value={draft.notes}
          onChange={(e) => onNotesChange(e.target.value)}
          placeholder="Quick notes about your shooting today..."
          aria-label="Workout notes"
          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-3.5 text-sm text-white placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent-primary)]"
        />
      </section>

      {/* Toast */}
      {saveFeedback && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-40 lg:bottom-24 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full border px-5 py-2.5 text-xs font-bold shadow-2xl ${
            saveFeedback.type === 'ok'
              ? 'border-[var(--make-border)] bg-[#0F2417] text-[var(--make-text)]'
              : 'border-[var(--miss-border)] bg-[#291016] text-[var(--miss-text)]'
          }`}
        >
          {saveFeedback.msg}
        </div>
      )}

      {/* Minimalist Floating Save Bar (sits cleanly above the lifted mobile pill dock) */}
      <div className="fixed bottom-[106px] lg:bottom-4 left-0 right-0 z-30 px-4 sm:px-6 pointer-events-none">
        <div className="pointer-events-auto relative mx-auto flex max-w-4xl items-center justify-between gap-3 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[#171920]/95 px-4 py-2.5 shadow-[0_12px_36px_rgba(0,0,0,0.6)] backdrop-blur-xl">
          <div
            className="absolute left-0 right-0 top-0 h-[2px] bg-white/5"
            role="progressbar"
            aria-valuenow={Math.round(progressPct)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Workout progress"
          >
            <div
              className="progress-fill bball-surface h-full"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="min-w-0 tabular">
            <span className="text-sm sm:text-base font-bold text-white">
              {summary.grandTotal.makes}
              <span className="text-[var(--text-muted)] font-normal">
                /{summary.grandTotal.targetMakes} made
              </span>
            </span>
            {!draft.makesOnly && summary.grandTotal.attempts > 0 && (
              <span className="ml-2.5 text-xs font-semibold text-[var(--accent-primary)]">
                {formatPct(summary.grandTotal.pct, 0)}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleSave}
            className="btn-tactile bball-surface flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl px-5 text-sm font-bold"
          >
            {!editingSessionId && timer.status !== 'idle' ? (
              <>
                <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>End &amp; Save</span>
              </>
            ) : (
              <>
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>{editingSessionId ? 'Update' : 'Save Workout'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function MinimalNumericInputs({
  drillName,
  makes,
  attempts,
  makesOnly,
  trackStreak,
  bestStreak,
  onChangeMakes,
  onChangeAttempts,
  onChangeStreak,
}: {
  drillName: string;
  makes: number;
  attempts: number | null;
  makesOnly: boolean;
  trackStreak?: boolean;
  bestStreak?: number;
  onChangeMakes: (val: number) => void;
  onChangeAttempts: (val: number) => void;
  onChangeStreak?: (val: number) => void;
}) {
  const [rawAttempts, setRawAttempts] = useState<string | null>(null);
  const displayAttempts =
    rawAttempts !== null ? rawAttempts : attempts === null || attempts === 0 ? '' : String(attempts);
  const parsedDraft = rawAttempts !== null && rawAttempts !== '' ? parseInt(rawAttempts, 10) : null;
  const belowMakes = parsedDraft !== null && !Number.isNaN(parsedDraft) && parsedDraft < makes;

  return (
    <div className="shrink-0">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 min-h-[46px] focus-within:border-[var(--accent-primary)]">
          <span className="text-[11px] font-semibold text-[var(--text-muted)]">Made</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            aria-label={`${drillName} made`}
            value={makes === 0 ? '' : makes}
            placeholder="0"
            onChange={(e) => {
              const val = e.target.value === '' ? 0 : parseInt(e.target.value, 10);
              onChangeMakes(Number.isNaN(val) ? 0 : Math.max(0, val));
            }}
            className="w-12 bg-transparent text-right text-base font-bold text-white tabular outline-none"
          />
        </label>

        {!makesOnly && (
          <>
            <span className="text-sm font-semibold text-[var(--text-muted)]" aria-hidden="true">
              /
            </span>
            <label
              className={`flex items-center gap-2 rounded-xl border bg-[var(--bg-well)] px-3 min-h-[46px] ${
                belowMakes
                  ? 'border-[var(--miss-solid)]'
                  : 'border-[var(--border-subtle)] focus-within:border-[var(--accent-primary)]'
              }`}
            >
              <span className="text-[11px] font-semibold text-[var(--text-muted)]">Total</span>
              <input
                type="number"
                inputMode="numeric"
                min={makes}
                aria-label={`${drillName} total shots`}
                aria-invalid={belowMakes}
                value={displayAttempts}
                placeholder={String(makes)}
                onFocus={() =>
                  setRawAttempts(attempts === null || attempts === 0 ? '' : String(attempts))
                }
                onChange={(e) => {
                  setRawAttempts(e.target.value);
                  const val = parseInt(e.target.value, 10);
                  if (!Number.isNaN(val) && val >= makes) {
                    onChangeAttempts(val);
                  }
                }}
                onBlur={() => {
                  const val = rawAttempts ? parseInt(rawAttempts, 10) : 0;
                  onChangeAttempts(Number.isNaN(val) ? makes : Math.max(makes, val));
                  setRawAttempts(null);
                }}
                className="w-12 bg-transparent text-right text-base font-bold text-white tabular outline-none"
              />
            </label>
          </>
        )}

        {trackStreak && onChangeStreak && (
          <label className="flex items-center gap-2 rounded-xl border border-[var(--accent-primary)]/35 bg-[var(--bg-well)] px-3 min-h-[46px] focus-within:border-[var(--accent-primary)]">
            <span className="text-[11px] font-semibold text-[var(--accent-primary)]">In a row</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={makes || undefined}
              aria-label={`${drillName} best streak in a row`}
              value={!bestStreak ? '' : bestStreak}
              placeholder="0"
              onChange={(e) => {
                const val = e.target.value === '' ? 0 : parseInt(e.target.value, 10);
                onChangeStreak(Number.isNaN(val) ? 0 : Math.max(0, val));
              }}
              className="w-10 bg-transparent text-right text-base font-bold text-white tabular outline-none"
            />
          </label>
        )}
      </div>
      {belowMakes && (
        <p className="mt-1 text-[11px] text-[var(--miss-text)]">
          Total must be at least {makes}.
        </p>
      )}
    </div>
  );
}
