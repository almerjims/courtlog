import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  ChevronRight,
  Clock,
  Cloud,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Save,
  Square,
  Target,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  computeAllDrillRankings,
  computeSessionSummary,
  computeStreaks,
  findPreviousSession,
  formatClock,
  formatDelta,
  formatDurationShort,
  formatPct,
  formatTimeOfDay,
  todayISO,
} from '../lib/stats.ts';
import {
  getSuggestedWorkoutKey,
  getTierProgress,
  getTotalActiveMinutes,
} from '../lib/handleEngine.ts';
import { useElapsedSeconds } from '../hooks/useTrackerStore.ts';
import type { WorkoutSession, WorkoutTemplate, WorkoutTimerState } from '../types.ts';
import type { HandleSessionLog } from '../types/handle.ts';

interface LoggerViewProps {
  draft: WorkoutSession;
  activeTemplate: WorkoutTemplate;
  templates: WorkoutTemplate[];
  sessions: WorkoutSession[];
  handleSessions: HandleSessionLog[];
  editingSessionId: string | null;
  hasActiveProgress: boolean;
  timer: WorkoutTimerState;
  weeklyGoal: number;
  onUpdateWeeklyGoal: (goal: number) => void;
  onPauseTimer: () => void;
  onResumeTimer: () => void;
  onDateChange: (date: string) => void;
  onMakesOnlyChange: (makesOnly: boolean) => void;
  onSwitchTemplate: (templateId: string) => void;
  onResetDraft: () => void;
  onSaveSession: () => {
    ok: boolean;
    error?: string;
    newPRs?: string[];
    savedSession?: WorkoutSession;
    previousSession?: WorkoutSession | null;
    wasEdit?: boolean;
  };
  onOpenWorkouts: (pickFirst?: boolean) => void;
  onOpenHandle: (action?: 'manual' | 'start' | null) => void;
  onOpenHistory: () => void;
  onPickRoutine: (templateId: string) => void;
  onOpenSync: () => void;
}

function getGoalMessage(pct: number, makes: number): string {
  if (makes === 0) return 'Open Workouts to enter your shots';
  if (pct >= 100) return 'Goal complete!';
  if (pct >= 75) return 'Almost there — finish strong';
  if (pct >= 50) return 'Halfway there';
  return 'In progress';
}

export function LoggerView({
  draft,
  activeTemplate,
  templates,
  sessions,
  handleSessions,
  editingSessionId,
  hasActiveProgress,
  timer,
  weeklyGoal,
  onUpdateWeeklyGoal,
  onPauseTimer,
  onResumeTimer,
  onDateChange,
  onMakesOnlyChange,
  onSwitchTemplate,
  onResetDraft,
  onSaveSession,
  onOpenWorkouts,
  onOpenHandle,
  onOpenHistory,
  onPickRoutine,
  onOpenSync,
}: LoggerViewProps) {
  const elapsedSeconds = useElapsedSeconds(timer);
  const [saveFeedback, setSaveFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(
    null,
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [editingWeeklyGoal, setEditingWeeklyGoal] = useState(false);
  const [welcomeDismissed, setWelcomeDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('courtlog_welcome_dismissed_v1') === '1';
    } catch {
      return false;
    }
  });

  const dismissWelcome = () => {
    setWelcomeDismissed(true);
    try {
      window.localStorage.setItem('courtlog_welcome_dismissed_v1', '1');
    } catch {
      // ignore storage errors
    }
  };
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showFeedback = (type: 'ok' | 'err', msg: string, ms: number) => {
    setSaveFeedback({ type, msg });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setSaveFeedback(null), ms);
  };

  const updateWeeklyGoal = (val: number) => {
    onUpdateWeeklyGoal(val);
  };

  const summary = useMemo(
    () => computeSessionSummary(draft, activeTemplate),
    [draft, activeTemplate],
  );

  const handleDates = useMemo(() => handleSessions.map((s) => s.date), [handleSessions]);
  const handleMinutes = useMemo(() => getTotalActiveMinutes(handleSessions), [handleSessions]);
  const handleProgress = useMemo(() => getTierProgress(handleMinutes), [handleMinutes]);
  const suggestedHandleKey = useMemo(
    () => getSuggestedWorkoutKey(handleSessions),
    [handleSessions],
  );

  const streaks = useMemo(
    () => computeStreaks(sessions, todayISO(), handleDates),
    [sessions, handleDates],
  );

  const weekDots = useMemo(() => {
    const shootingDates = new Set(sessions.map((s) => s.date));
    const handleDateSet = new Set(handleDates);
    const end = new Date(`${todayISO()}T00:00:00`);
    const dayLetters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    const dots: {
      iso: string;
      letter: string;
      active: boolean;
      label: string;
      isToday: boolean;
    }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(end);
      d.setDate(end.getDate() - i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate(),
      ).padStart(2, '0')}`;
      const didShoot = shootingDates.has(iso);
      const didHandle = handleDateSet.has(iso);
      const label =
        didShoot && didHandle
          ? 'Shooting + Handle Sprint'
          : didShoot
            ? 'Shooting'
            : didHandle
              ? 'Handle Sprint'
              : 'Rest day';
      dots.push({
        iso,
        letter: dayLetters[d.getDay()],
        active: didShoot || didHandle,
        label,
        isToday: i === 0,
      });
    }
    return dots;
  }, [sessions, handleDates]);

  const focusDrill = useMemo(() => {
    const recent = sessions.slice(0, 10);
    const { coldest } = computeAllDrillRankings(recent, templates);
    return coldest[0] ?? null;
  }, [sessions, templates]);

  const recentFeed = useMemo(() => {
    type FeedItem =
      | { kind: 'shooting'; date: string; createdAt: number; session: WorkoutSession }
      | { kind: 'handle'; date: string; createdAt: number; session: HandleSessionLog };
    const merged: FeedItem[] = [
      ...sessions.map((session) => ({
        kind: 'shooting' as const,
        date: session.date,
        createdAt: session.createdAt,
        session,
      })),
      ...handleSessions.map((session) => ({
        kind: 'handle' as const,
        date: session.date,
        createdAt: session.createdAt,
        session,
      })),
    ];
    merged.sort((a, b) =>
      a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date),
    );
    return merged.slice(0, 4);
  }, [sessions, handleSessions]);

  const progressPct =
    summary.grandTotal.targetMakes > 0
      ? Math.min(100, (summary.grandTotal.makes / summary.grandTotal.targetMakes) * 100)
      : 0;

  const handleSave = () => {
    const res = onSaveSession();
    if (res.ok) {
      const prMsg =
        res.newPRs && res.newPRs.length > 0 ? ` NEW PR: ${res.newPRs.join(' · ')}` : '';
      showFeedback(
        'ok',
        `${editingSessionId ? 'Workout updated!' : 'Workout saved!'}${prMsg}`,
        prMsg ? 4500 : 2800,
      );
    } else {
      showFeedback('err', res.error ?? 'Enter at least one shot first.', 3200);
    }
  };

  return (
    <div className="space-y-6 pb-36 lg:pb-16">
      {/* First-Time Welcome & Install Tip (auto-hides once a workout is logged or dismissed) */}
      {!welcomeDismissed && sessions.length === 0 && handleSessions.length === 0 && (
        <section className="rounded-3xl border border-[var(--accent-primary)]/35 bg-[var(--bg-surface)] p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--accent-primary)]">
                Welcome to CourtLog
              </div>
              <p className="text-sm font-semibold text-white">
                Track your shooting, dribbling, and streaks — 100% free &amp; works offline.
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Tip: Tap your browser&apos;s <strong className="text-white">Share → Add to Home Screen</strong> to use CourtLog like a full-screen phone app. Everything stays private on your device.
              </p>
            </div>
            <button
              type="button"
              onClick={dismissWelcome}
              aria-label="Dismiss welcome tip"
              className="btn-tactile flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-muted)] hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* Editorial Open-Canvas Today Hero (breaks stacked-card monotony) */}
      <section className="px-1 pt-1 pb-5 border-b border-[var(--border-subtle)]">
        <h2 className="sr-only">Today&apos;s Shooting Overview</h2>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <label
              htmlFor="session-date"
              className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 min-h-[44px] text-sm font-semibold text-white focus-within:border-[var(--accent-primary)]"
            >
              <Calendar className="h-4 w-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
              <input
                id="session-date"
                type="date"
                value={draft.date}
                onChange={(e) => onDateChange(e.target.value)}
                aria-label="Workout date"
                className="bg-transparent text-base sm:text-sm font-semibold text-white tabular [color-scheme:dark]"
              />
            </label>

            {templates.length > 1 && !editingSessionId && !hasActiveProgress && (
              <select
                aria-label="Choose routine"
                value={activeTemplate.id}
                onChange={(e) => onSwitchTemplate(e.target.value)}
                className="min-h-[44px] max-w-[180px] truncate rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 text-base sm:text-sm font-semibold text-white focus:border-[var(--accent-primary)]"
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {confirmReset ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetDraft();
                  setConfirmReset(false);
                }}
                className="btn-tactile min-h-[44px] rounded-xl border border-[var(--miss-border)] bg-[var(--miss-bg)] px-3.5 text-xs font-semibold text-[var(--miss-text)]"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                aria-label="Cancel clear"
                className="btn-tactile flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => (editingSessionId ? onResetDraft() : setConfirmReset(true))}
              title={editingSessionId ? 'Cancel edit' : 'Reset'}
              aria-label={editingSessionId ? 'Cancel edit' : 'Reset'}
              className="btn-tactile flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-white"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Clean Scoreboard */}
        <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[var(--text-muted)]">
              {editingSessionId
                ? 'Editing a saved workout'
                : getGoalMessage(progressPct, summary.grandTotal.makes)}
            </p>
            <div className="mt-1 flex items-baseline gap-2.5 tabular">
              <span className="font-display text-6xl sm:text-7xl font-bold leading-none tracking-tight text-white">
                {summary.grandTotal.makes}
              </span>
              <span className="text-base font-semibold text-[var(--text-muted)]">
                / {summary.grandTotal.targetMakes} made
              </span>
            </div>
          </div>

          {!draft.makesOnly && (
            <div className="text-right tabular">
              <div className="text-xs font-medium text-[var(--text-muted)]">Accuracy</div>
              <div className="font-display text-4xl font-bold leading-none text-[var(--accent-primary)]">
                {formatPct(summary.grandTotal.pct, 0)}
              </div>
            </div>
          )}
        </div>

        {/* Thin, Minimalist Progress Track */}
        <div
          className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-well)]"
          role="progressbar"
          aria-valuenow={Math.round(progressPct)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Daily shooting goal progress"
        >
          <div
            className={`progress-fill h-full w-full rounded-full ${
              progressPct >= 100 ? 'bg-[var(--make-solid)]' : 'bball-surface'
            }`}
            style={{ transform: `scaleX(${progressPct / 100})` }}
          />
        </div>

        {/* 3 Clean Split Cells */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <SimplePill label="Mid-Range" stat={summary.midRange} makesOnly={draft.makesOnly} />
          <SimplePill label="3-Pointers" stat={summary.threePoint} makesOnly={draft.makesOnly} />
          <SimplePill label="All Jumps" stat={summary.jumpShots} makesOnly={draft.makesOnly} />
        </div>

        {/* Strava-Style Live Workout Timer OR Split 75/25 Start + Manual log */}
        {!editingSessionId ? (
          timer.status === 'idle' ? (
            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onOpenWorkouts(true)}
                className="btn-tactile bball-surface flex-[3] min-h-[52px] flex items-center justify-center gap-2 rounded-full px-5 text-sm sm:text-base font-bold tracking-wide"
              >
                <Play className="h-4 w-4 fill-current shrink-0" aria-hidden="true" />
                <span>Start Workout</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenWorkouts(false)}
                className="btn-tactile flex-1 min-h-[52px] min-w-[96px] flex items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-white whitespace-nowrap"
              >
                Manual log
              </button>
            </div>
          ) : (
            <div className="mt-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-3.5 sm:p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      timer.status === 'running'
                        ? 'bg-[var(--make-solid)] animate-pulse'
                        : 'bg-[var(--warn-solid)]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="font-display text-3xl font-bold tracking-wider text-white tabular">
                    {formatClock(elapsedSeconds)}
                  </span>
                  <span className="rounded-full bg-white/5 px-2.5 py-0.5 text-xs font-semibold text-[var(--text-secondary)]">
                    {timer.status === 'running' ? 'Live' : 'Paused'}
                  </span>
                </div>

                {timer.startedAt && (
                  <span className="text-xs text-[var(--text-muted)] tabular">
                    Started {formatTimeOfDay(timer.startedAt)}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {timer.status === 'running' ? (
                  <button
                    type="button"
                    onClick={onPauseTimer}
                    className="btn-tactile flex-1 min-h-[46px] flex items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-sm font-bold text-white hover:border-[var(--warn-solid)]"
                  >
                    <Pause className="h-4 w-4 text-[var(--warn-solid)]" aria-hidden="true" />
                    <span>Pause</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onResumeTimer}
                    className="btn-tactile flex-1 min-h-[46px] flex items-center justify-center gap-2 rounded-full border border-[var(--make-border)] bg-[var(--make-bg)] px-4 text-sm font-bold text-[var(--make-text)]"
                  >
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>Resume</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleSave}
                  className="btn-tactile bball-surface flex-1 min-h-[46px] flex items-center justify-center gap-2 rounded-full px-4 text-sm font-bold"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>End &amp; Save</span>
                </button>
              </div>

              <div className="flex items-center justify-end border-t border-[var(--border-subtle)] pt-2.5">
                {confirmDiscard ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-[var(--text-muted)]">Discard this workout?</span>
                    <button
                      type="button"
                      onClick={() => {
                        onResetDraft();
                        setConfirmDiscard(false);
                      }}
                      className="btn-tactile min-h-[44px] rounded-full bg-[var(--miss-solid-btn)] px-4 text-xs font-bold text-white"
                    >
                      Yes, Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDiscard(false)}
                      className="btn-tactile min-h-[44px] rounded-full border border-[var(--border-subtle)] px-4 text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDiscard(true)}
                    className="btn-tactile inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-[var(--miss-text)] hover:bg-[var(--miss-bg)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Delete Workout</span>
                  </button>
                )}
              </div>
            </div>
          )
        ) : (
          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onOpenWorkouts(false)}
              className="btn-tactile bball-surface flex-1 min-h-[48px] flex items-center justify-center gap-2 rounded-full px-5 text-sm font-bold"
            >
              <span>Edit Shots</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="btn-tactile min-h-[48px] flex items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-5 text-sm font-bold text-white"
            >
              <Save className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>Update</span>
            </button>
          </div>
        )}

        <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={draft.makesOnly}
              onChange={(e) => onMakesOnlyChange(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-primary)] rounded"
            />
            <span>Just count makes (skip total shots)</span>
          </label>
        </div>
      </section>

      {/* First-Run Focused Welcome Card (collapses 3 empty cards when sessions.length === 0) */}
      {sessions.length === 0 && !hasActiveProgress ? (
        <section className="rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                Ready for Your First Session
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Pick a starter routine below to begin logging shots — or link your PC and phone first.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenSync}
              className="btn-tactile inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-4 text-xs font-bold text-white hover:border-[var(--accent-primary)]"
            >
              <Cloud className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>Sync PC &amp; Phone</span>
            </button>
          </div>

          <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-4">
            {templates.map((tpl) => {
              const goal = tpl.blocks.reduce(
                (sum, b) => sum + b.drills.reduce((ds, d) => ds + d.targetMakes, 0),
                0,
              );
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => onPickRoutine(tpl.id)}
                  className="btn-tactile flex w-full min-h-[54px] items-center justify-between gap-2 py-3 text-left hover:opacity-85"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">{tpl.name}</div>
                    <div className="text-xs text-[var(--text-muted)] tabular">
                      {tpl.blocks.length} sections · {goal} makes goal
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </section>
      ) : (
        <>
          {/* Active Workout Breakdown OR All Routines */}
          {timer.status !== 'idle' ||
          editingSessionId !== null ||
          summary.grandTotal.makes > 0 ||
          summary.grandTotal.attempts > 0 ? (
            <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-sm font-bold text-white">Workout Breakdown</h2>
                  <p className="text-xs text-[var(--text-muted)]">{activeTemplate.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenWorkouts(false)}
                  className="btn-tactile min-h-[36px] text-xs font-semibold text-[var(--accent-primary)] hover:underline"
                >
                  Continue →
                </button>
              </div>

              <div className="divide-y divide-[var(--border-subtle)]">
                {activeTemplate.blocks.map((block) => {
                  const bStat = summary.byBlock[block.id];
                  const done = bStat.targetMakes > 0 && bStat.makes >= bStat.targetMakes;
                  return (
                    <button
                      key={block.id}
                      type="button"
                      onClick={() => onOpenWorkouts(false)}
                      className="flex w-full items-center justify-between py-3 text-left text-sm hover:opacity-80 transition-opacity"
                    >
                      <span className="font-medium text-[var(--text-secondary)]">{block.name}</span>
                      <span
                        className={`font-semibold tabular ${
                          done ? 'text-[var(--make-text)]' : 'text-white'
                        }`}
                      >
                        {bStat.makes}/{bStat.targetMakes}
                        {!draft.makesOnly && bStat.attempts > 0 && (
                          <span className="ml-2 text-xs text-[var(--text-muted)]">
                            {formatPct(bStat.pct, 0)}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ) : (
            <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-white">Your Routines</h2>
                <button
                  type="button"
                  onClick={() => onOpenWorkouts(true)}
                  className="btn-tactile min-h-[36px] text-xs font-semibold text-[var(--accent-primary)] hover:underline"
                >
                  Choose →
                </button>
              </div>

              <div className="divide-y divide-[var(--border-subtle)]">
                {templates.map((tpl) => {
                  const goal = tpl.blocks.reduce(
                    (sum, b) => sum + b.drills.reduce((ds, d) => ds + d.targetMakes, 0),
                    0,
                  );
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => onPickRoutine(tpl.id)}
                      className="flex w-full items-center justify-between gap-2 py-3 text-left hover:opacity-80 transition-opacity"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">{tpl.name}</div>
                        <div className="text-xs text-[var(--text-muted)] tabular">
                          {tpl.blocks.length} sections · {goal} makes goal
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Handle Sprint Quick Launch Card */}
          <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--accent-primary)]">
                  <Zap className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Dribbling · Level {handleProgress.tier.level}</span>
                </div>
                <div className="mt-0.5 text-base font-bold text-white truncate">
                  {handleProgress.tier.name}
                </div>
                <p className="text-xs text-[var(--text-muted)] tabular">
                  {handleMinutes.toLocaleString()} mins done
                  {handleProgress.nextTier
                    ? ` · ${handleProgress.minutesRemaining}m to Level ${handleProgress.nextTier.level}`
                    : ' · Max Level'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenHandle(null)}
                className="btn-tactile min-h-[36px] shrink-0 text-xs font-semibold text-[var(--accent-primary)] hover:underline"
              >
                Open →
              </button>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-well)]">
              <div
                className="progress-fill h-full rounded-full bball-surface"
                style={{ width: `${handleProgress.progressPct}%` }}
              />
            </div>

            <div className="flex items-stretch gap-2">
              <button
                type="button"
                onClick={() => onOpenHandle('start')}
                className="btn-tactile bball-surface flex flex-1 min-h-[44px] items-center justify-center gap-1.5 rounded-full px-4 text-xs font-extrabold uppercase tracking-wide"
              >
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>Start Day {suggestedHandleKey}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenHandle('manual')}
                className="btn-tactile flex shrink-0 min-h-[44px] items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-3.5 text-xs font-bold text-white hover:border-[var(--accent-primary)]"
              >
                Manual log
              </button>
            </div>
          </section>

          {/* 1. Open-Canvas Streak & 7-Day Momentum Strip */}
          <section className="px-1 py-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4 tabular">
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
                    <Flame className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <div className="font-display text-2xl font-bold leading-none text-white">
                      {streaks.current}d
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">Day streak</div>
                  </div>
                </div>

                <div className="h-8 w-px bg-[var(--border-subtle)]" aria-hidden="true" />

                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-display text-2xl font-bold leading-none text-white">
                      {streaks.weeklyMakes.toLocaleString()}
                    </span>
                    {editingWeeklyGoal ? (
                      <input
                        type="number"
                        inputMode="numeric"
                        min={10}
                        step={50}
                        autoFocus
                        defaultValue={weeklyGoal}
                        onBlur={(e) => {
                          updateWeeklyGoal(parseInt(e.target.value, 10));
                          setEditingWeeklyGoal(false);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            updateWeeklyGoal(parseInt((e.target as HTMLInputElement).value, 10));
                            setEditingWeeklyGoal(false);
                          }
                        }}
                        aria-label="Weekly make goal"
                        className="w-20 rounded-lg border border-[var(--accent-primary)] bg-[var(--bg-well)] px-2 py-1 text-base sm:text-xs font-bold text-white"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setEditingWeeklyGoal(true)}
                        title="Tap to change your weekly make goal"
                        className="btn-tactile min-h-[36px] rounded-lg px-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-white"
                      >
                        / {weeklyGoal.toLocaleString()}
                      </button>
                    )}
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    Weekly goal ({Math.min(100, Math.round((streaks.weeklyMakes / weeklyGoal) * 100))}%)
                  </div>
                </div>
              </div>

              {/* 7-Day Check-In Dots */}
              <div className="flex items-center gap-1.5" aria-label="Last 7 days activity">
                {weekDots.map((dot) => (
                  <div key={dot.iso} className="flex flex-col items-center gap-1">
                    <span
                      title={`${dot.iso}: ${dot.label}`}
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                        dot.active
                          ? 'bball-surface'
                          : dot.isToday
                            ? 'border border-[var(--accent-primary)]/60 bg-[var(--bg-well)] text-white'
                            : 'border border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-muted)]'
                      }`}
                    >
                      {dot.letter}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Weekly Goal Progress Bar */}
            <div
              className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-well)]"
              role="progressbar"
              aria-valuenow={Math.min(100, Math.round((streaks.weeklyMakes / weeklyGoal) * 100))}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Weekly shooting goal progress"
            >
              <div
                className="progress-fill h-full w-full rounded-full bball-surface"
                style={{ transform: `scaleX(${Math.min(1, streaks.weeklyMakes / weeklyGoal)})` }}
              />
            </div>
          </section>

          {/* 2. Today's Focus Card (Coldest Recent Drill) */}
          {focusDrill && (
            <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-[var(--miss-border)] bg-[var(--miss-bg)] text-[var(--miss-text)]">
                    <Target className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Today&apos;s Focus
                    </h2>
                    <div className="mt-0.5 text-base font-bold text-white truncate">
                      {focusDrill.name}
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)] tabular">
                      Your coldest recent spot at{' '}
                      <strong className="text-[var(--miss-text)]">
                        {Math.round(focusDrill.pct)}%
                      </strong>{' '}
                      ({focusDrill.makes}/{focusDrill.attempts}) — lock this one in today.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* 3. Recent Activity Feed */}
          {recentFeed.length > 0 && (
            <section className="px-1 pt-2 border-t border-[var(--border-subtle)]">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                  Recent Activity
                </h2>
                <button
                  type="button"
                  onClick={onOpenHistory}
                  className="btn-tactile min-h-[36px] text-xs font-semibold text-[var(--accent-primary)] hover:underline"
                >
                  See all →
                </button>
              </div>

              <div className="divide-y divide-[var(--border-subtle)]">
                {recentFeed.map((item) => {
                  if (item.kind === 'handle') {
                    const hs = item.session;
                    const mins = Math.max(1, Math.round(hs.durationSeconds / 60));
                    return (
                      <button
                        key={hs.id}
                        type="button"
                        onClick={onOpenHistory}
                        className="flex w-full items-center justify-between gap-3 py-3.5 text-left hover:opacity-85 transition-opacity"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-white tabular">{hs.date}</span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-primary)]/15 px-2 py-0.5 text-[10px] font-bold text-[var(--accent-primary)]">
                              <Zap className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                              Handle {hs.workoutKey}
                            </span>
                            {hs.manual && (
                              <span className="text-[10px] font-semibold text-[var(--text-muted)]">
                                Manual
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-xs text-[var(--text-secondary)] tabular">
                            <span>Tier {hs.tierLevel}</span>
                            <span>· {hs.completedBlocks} blocks</span>
                            {hs.totalReps ? <span>· {hs.totalReps} reps</span> : null}
                          </div>
                        </div>

                        <div className="flex flex-col items-end shrink-0 tabular">
                          <span className="font-display text-2xl font-bold leading-none text-[var(--accent-primary)]">
                            {mins}m
                          </span>
                          <span className="mt-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
                            active
                          </span>
                        </div>
                      </button>
                    );
                  }

                  const sess = item.session;
                  const tpl = templates.find((t) => t.id === sess.templateId) ?? templates[0];
                  const sum = computeSessionSummary(sess, tpl);
                  const prev = findPreviousSession(sessions, sess.date, sess.id);
                  const prevTpl = prev
                    ? (templates.find((t) => t.id === prev.templateId) ?? templates[0])
                    : null;
                  const prevSum = prev && prevTpl ? computeSessionSummary(prev, prevTpl) : null;
                  const delta =
                    sum.grandTotal.pct !== null && prevSum?.grandTotal.pct != null
                      ? sum.grandTotal.pct - prevSum.grandTotal.pct
                      : null;

                  return (
                    <button
                      key={sess.id}
                      type="button"
                      onClick={onOpenHistory}
                      className="flex w-full items-center justify-between gap-3 py-3.5 text-left hover:opacity-85 transition-opacity"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white tabular">{sess.date}</span>
                          <span className="truncate text-xs text-[var(--text-muted)]">
                            {sess.templateName}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-xs text-[var(--text-secondary)] tabular">
                          <span>
                            <strong className="text-white">{sum.grandTotal.makes}</strong>
                            {!sess.makesOnly && `/${sum.grandTotal.attempts}`} shots
                          </span>
                          {sess.durationSeconds && sess.durationSeconds > 0 && (
                            <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                              <Clock className="h-3 w-3 text-[var(--accent-primary)]" aria-hidden="true" />
                              {formatDurationShort(sess.durationSeconds)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col items-end shrink-0 tabular">
                        <span className="font-display text-2xl font-bold leading-none text-[var(--accent-primary)]">
                          {sess.makesOnly
                            ? `${sum.grandTotal.makes}`
                            : formatPct(sum.grandTotal.pct, 0)}
                        </span>
                        {delta !== null && (
                          <span
                            className={`mt-0.5 text-xs font-bold ${
                              delta >= 0 ? 'text-[var(--make-text)]' : 'text-[var(--miss-text)]'
                            }`}
                          >
                            {delta >= 0 ? '↑' : '↓'} {formatDelta(delta)}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}

      {saveFeedback && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-24 lg:bottom-8 left-1/2 z-50 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-2xl border px-5 py-2.5 text-center text-xs font-bold shadow-2xl ${
            saveFeedback.type === 'ok'
              ? 'border-[var(--make-border)] bg-[var(--toast-ok-bg)] text-[var(--make-text)]'
              : 'border-[var(--miss-border)] bg-[var(--toast-err-bg)] text-[var(--miss-text)]'
          }`}
        >
          {saveFeedback.msg}
        </div>
      )}
    </div>
  );
}

function SimplePill({
  label,
  stat,
  makesOnly,
}: {
  label: string;
  stat: { makes: number; attempts: number; pct: number | null };
  makesOnly: boolean;
}) {
  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 py-2.5 text-center tabular">
      <div className="text-xs font-medium text-[var(--text-muted)] truncate">{label}</div>
      <div className="mt-0.5 text-base sm:text-lg font-bold text-white">
        {makesOnly ? stat.makes : formatPct(stat.pct, 0)}
      </div>
      <div className="text-xs text-[var(--text-muted)]">
        {makesOnly ? 'made' : `${stat.makes}/${stat.attempts}`}
      </div>
    </div>
  );
}
