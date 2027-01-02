import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Clock,
  Cloud,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Save,
  Square,
  Trash2,
  X,
  Zap,
} from './AppIcons.tsx';
import { getTodayWeeklyPlanDay, templateSupportsPartnerMode } from '../data/defaultTemplate.ts';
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
  onOpenSync: () => void;
}

function getGoalMessage(pct: number, makes: number): string {
  if (makes === 0) return 'Open Workout to enter your shots';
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
  onSwitchTemplate,
  onResetDraft,
  onSaveSession,
  onOpenWorkouts,
  onOpenHandle,
  onOpenHistory,
  onOpenSync,
}: LoggerViewProps) {
  const elapsedSeconds = useElapsedSeconds(timer);
  const [saveFeedback, setSaveFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(
    null,
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [editingWeeklyGoal, setEditingWeeklyGoal] = useState(false);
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
          ? 'Shooting + Handle Drills'
          : didShoot
            ? 'Shooting'
            : didHandle
              ? 'Handle Drills'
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

  const todayPlan = useMemo(
    () => getTodayWeeklyPlanDay(activeTemplate, draft.date),
    [activeTemplate, draft.date],
  );
  const supportsPartner = useMemo(
    () => templateSupportsPartnerMode(activeTemplate),
    [activeTemplate],
  );

  const showLiveScoreboard =
    hasActiveProgress || timer.status !== 'idle' || Boolean(editingSessionId);

  return (
    <div className="px-1 pt-1 space-y-6 pb-36 lg:pb-16">
      <h2 className="sr-only">Home Overview</h2>

      {/* 1. Nike Run Club Open-Canvas Weekly Momentum Hero (zero boxed cards) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-extrabold uppercase tracking-[0.16em] text-[var(--accent-primary)]">
            This Week
          </span>
        </div>

        <div className="tabular">
          <div className="font-display text-7xl sm:text-8xl font-bold leading-[0.9] tracking-tight text-white">
            {streaks.weeklyMakes.toLocaleString()}
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1">
              <span>of</span>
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
                  className="w-24 min-h-[44px] rounded-lg border border-[var(--accent-primary)] bg-[var(--bg-well)] px-2.5 py-1 text-base sm:text-sm font-bold text-white"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingWeeklyGoal(true)}
                  title="Tap to edit weekly make goal"
                  className="btn-tactile min-h-[44px] -my-2 px-1.5 font-semibold text-[var(--text-secondary)] underline decoration-[var(--border-strong)] underline-offset-4 hover:text-white"
                >
                  {weeklyGoal.toLocaleString()}
                </button>
              )}
              <span>makes goal</span>
            </span>

            <span aria-hidden="true" className="text-[var(--border-strong)]">
              ·
            </span>

            <span className="inline-flex items-center gap-1 font-bold text-[var(--accent-primary)]">
              <Flame className="h-4 w-4" aria-hidden="true" />
              <span>{streaks.current}d streak</span>
            </span>
          </div>
        </div>

        {/* Full-Width 7-Day Check-In Dots */}
        <div
          className="flex items-center justify-between gap-2 pt-1"
          aria-label="Last 7 days activity"
        >
          {weekDots.map((dot) => (
            <span
              key={dot.iso}
              title={`${dot.iso}: ${dot.label}`}
              className={`flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full text-xs font-bold transition-transform ${
                dot.active
                  ? 'bball-surface'
                  : dot.isToday
                    ? 'border-2 border-[var(--accent-primary)]/70 bg-[var(--bg-well)] text-white'
                    : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-subtle)]'
              }`}
            >
              {dot.letter}
            </span>
          ))}
        </div>
      </section>

      <hr className="border-[var(--border-subtle)]" />

      {/* 2. Next Up / Active Shooting Session (pure open canvas) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold uppercase tracking-[0.14em] text-[var(--text-muted)]">
            {editingSessionId
              ? 'Editing Saved Workout'
              : showLiveScoreboard
                ? 'Active Session'
                : 'Next Up'}
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="session-date"
              className="flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 min-h-[44px] text-xs font-semibold text-[var(--text-secondary)] focus-within:border-[var(--accent-primary)]"
            >
              <Calendar className="h-3.5 w-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
              <input
                id="session-date"
                type="date"
                value={draft.date}
                onChange={(e) => onDateChange(e.target.value)}
                aria-label="Session date"
                className="bg-transparent text-base sm:text-xs font-semibold text-white tabular"
              />
            </label>

            {templates.length > 1 && !editingSessionId && !hasActiveProgress && (
              <select
                aria-label="Choose routine"
                value={activeTemplate.id}
                onChange={(e) => onSwitchTemplate(e.target.value)}
                className="min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 text-base sm:text-xs font-bold text-[var(--accent-primary)] cursor-pointer focus:border-[var(--accent-primary)]"
              >
                {templates.map((t) => (
                  <option
                    key={t.id}
                    value={t.id}
                    className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
                  >
                    {t.name}
                  </option>
                ))}
              </select>
            )}

            {showLiveScoreboard &&
              (confirmReset ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onResetDraft();
                      setConfirmReset(false);
                    }}
                    className="btn-tactile min-h-[44px] rounded-full border border-[var(--miss-border)] bg-[var(--miss-bg)] px-3.5 text-xs font-bold text-[var(--miss-text)]"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    aria-label="Cancel clear"
                    className="btn-tactile flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-secondary)]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => (editingSessionId ? onResetDraft() : setConfirmReset(true))}
                  title={editingSessionId ? 'Cancel edit' : 'Reset session'}
                  aria-label={editingSessionId ? 'Cancel edit' : 'Reset session'}
                  className="btn-tactile flex h-11 w-11 items-center justify-center rounded-full text-[var(--text-muted)] hover:text-white"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>
              ))}
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-wide text-white leading-none">
              {activeTemplate.name}
            </div>
            {supportsPartner && showLiveScoreboard && (
              <span className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent-primary)]">
                {draft.partnerMode === 'partner'
                  ? (activeTemplate.partnerLabel ?? 'With Partner')
                  : 'Solo'}
              </span>
            )}
          </div>
          {todayPlan && !showLiveScoreboard && (
            <p className="mt-1.5 text-xs sm:text-sm font-semibold text-[var(--accent-primary)]">
              Today ({todayPlan.shortDay}): {todayPlan.label} · {todayPlan.duration}
            </p>
          )}
          <p className="mt-1.5 text-xs sm:text-sm text-[var(--text-muted)] tabular">
            {focusDrill && !showLiveScoreboard ? (
              <>
                Focus:{' '}
                <strong className="font-semibold text-[var(--text-secondary)]">
                  {focusDrill.name}
                </strong>{' '}
                (<span className="text-[var(--miss-text)] font-semibold">{Math.round(focusDrill.pct)}%</span>{' '}
                last 10)
              </>
            ) : (
              `${activeTemplate.blocks.length} sections · ${summary.grandTotal.targetMakes} makes goal`
            )}
          </p>
        </div>

        {/* Live Progress Strip (only visible once shooting starts) */}
        {showLiveScoreboard && (
          <div className="space-y-3 pt-1">
            <div className="flex items-baseline justify-between tabular">
              <div className="flex items-baseline gap-2">
                <span className="font-display text-4xl font-bold text-white leading-none">
                  {summary.grandTotal.makes}
                </span>
                <span className="text-xs font-semibold text-[var(--text-muted)]">
                  / {summary.grandTotal.targetMakes} made · {getGoalMessage(progressPct, summary.grandTotal.makes)}
                </span>
              </div>
              {!draft.makesOnly && (
                <span className="font-display text-2xl font-bold text-[var(--accent-primary)]">
                  {formatPct(summary.grandTotal.pct, 0)}
                </span>
              )}
            </div>

            <div
              className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-well)]"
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

            <div className="grid grid-cols-3 gap-2">
              <SimplePill label="Mid-Range" stat={summary.midRange} makesOnly={draft.makesOnly} />
              <SimplePill label="3-Pointers" stat={summary.threePoint} makesOnly={draft.makesOnly} />
              <SimplePill label="All Jumps" stat={summary.jumpShots} makesOnly={draft.makesOnly} />
            </div>
          </div>
        )}

        {/* Primary CTA Row */}
        {!editingSessionId ? (
          timer.status === 'idle' ? (
            <div data-tour="home-start" className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                data-tour="btn-start-workout"
                onClick={() => onOpenWorkouts(false)}
                className="btn-tactile bball-surface flex-[2.2] min-h-[54px] flex items-center justify-center gap-2 rounded-full px-5 text-sm sm:text-base font-extrabold uppercase tracking-wide"
              >
                <Play className="h-4 w-4 fill-current shrink-0" aria-hidden="true" />
                <span>Start Workout</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenWorkouts(true)}
                className="btn-tactile flex-1 min-h-[54px] flex items-center justify-center rounded-full border border-[var(--border-strong)] bg-transparent px-4 text-xs sm:text-sm font-bold text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-white whitespace-nowrap"
              >
                All Routines
              </button>
            </div>
          ) : (
            <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3">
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
                  <span className="text-xs font-semibold text-[var(--text-muted)]">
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
                    className="btn-tactile flex-1 min-h-[48px] flex items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] px-4 text-sm font-bold text-white hover:border-[var(--warn-solid)]"
                  >
                    <Pause className="h-4 w-4 text-[var(--warn-solid)]" aria-hidden="true" />
                    <span>Pause</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onResumeTimer}
                    className="btn-tactile flex-1 min-h-[48px] flex items-center justify-center gap-2 rounded-full border border-[var(--make-border)] bg-[var(--make-bg)] px-4 text-sm font-bold text-[var(--make-text)]"
                  >
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>Resume</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleSave}
                  className="btn-tactile bball-surface flex-1 min-h-[48px] flex items-center justify-center gap-2 rounded-full px-4 text-sm font-bold"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>End &amp; Save</span>
                </button>
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => onOpenWorkouts(false)}
                  className="btn-tactile min-h-[44px] text-xs font-bold text-[var(--accent-primary)] hover:underline"
                >
                  Continue Entering Shots →
                </button>
                {confirmDiscard ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onResetDraft();
                        setConfirmDiscard(false);
                      }}
                      className="btn-tactile keep-white min-h-[44px] rounded-full bg-[var(--miss-solid-btn)] px-4 text-xs font-bold text-white"
                    >
                      Yes, Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDiscard(false)}
                      className="btn-tactile min-h-[44px] px-2 text-xs font-semibold text-[var(--text-muted)]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDiscard(true)}
                    className="btn-tactile inline-flex min-h-[44px] items-center gap-1 px-2 text-xs font-semibold text-[var(--miss-text)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Discard</span>
                  </button>
                )}
              </div>
            </div>
          )
        ) : (
          <div className="flex items-center gap-2.5">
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
              className="btn-tactile min-h-[48px] flex items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] px-5 text-sm font-bold text-white"
            >
              <Save className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>Update</span>
            </button>
          </div>
        )}
      </section>

      <hr className="border-[var(--border-subtle)]" />

      {/* 3. Handle Drills Open Row (zero stacked card bloat) */}
      <section className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onOpenHandle(null)}
          className="min-w-0 text-left hover:opacity-80 transition-opacity"
        >
          <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-white">
            <Zap className="h-4 w-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
            <span className="truncate">
              Handle Drills · Tier {handleProgress.tier.level}
            </span>
          </div>
          <div className="mt-0.5 text-xs text-[var(--text-muted)] tabular">
            {handleProgress.tier.name} · {handleMinutes.toLocaleString()}m logged
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenHandle('manual')}
            className="btn-tactile min-h-[44px] px-2.5 text-xs font-semibold text-[var(--text-muted)] hover:text-white"
          >
            Manual
          </button>
          <button
            type="button"
            onClick={() => onOpenHandle('start')}
            className="btn-tactile min-h-[44px] rounded-full px-3 text-xs sm:text-sm font-bold text-[var(--accent-primary)] hover:underline whitespace-nowrap"
          >
            Start Day {suggestedHandleKey} →
          </button>
        </div>
      </section>

      <hr className="border-[var(--border-subtle)]" />

      {/* 4. Recent Activity Feed OR Minimal First-Run Starter */}
      {recentFeed.length > 0 ? (
        <section>
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[var(--text-muted)]">
              Recent Activity
            </h2>
            <button
              type="button"
              onClick={onOpenHistory}
              className="btn-tactile min-h-[36px] text-xs font-bold text-[var(--accent-primary)] hover:underline"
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
                    className="flex w-full items-center justify-between gap-3 py-3.5 text-left hover:opacity-80 transition-opacity"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white">
                          Handle Drills · Day {hs.workoutKey}
                        </span>
                        {hs.manual && (
                          <span className="text-[10px] font-semibold text-[var(--text-muted)]">
                            Manual
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-[var(--text-muted)] tabular">
                        {hs.date} · Tier {hs.tierLevel} · {hs.completedBlocks} blocks
                      </div>
                    </div>

                    <span className="font-display text-2xl font-bold leading-none text-[var(--accent-primary)] shrink-0 tabular">
                      {mins}m
                    </span>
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
                  className="flex w-full items-center justify-between gap-3 py-3.5 text-left hover:opacity-80 transition-opacity"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold leading-snug text-white break-words">
                      {sess.templateName}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[var(--text-muted)] tabular">
                      <span>{sess.date}</span>
                      <span>
                        · {sum.grandTotal.makes}
                        {!sess.makesOnly && `/${sum.grandTotal.attempts}`}
                      </span>
                      {sess.durationSeconds && sess.durationSeconds > 0 && (
                        <span className="inline-flex items-center gap-1">
                          · <Clock className="h-3 w-3" aria-hidden="true" />
                          {formatDurationShort(sess.durationSeconds)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-end shrink-0 tabular">
                    <span className="font-display text-2xl font-bold leading-none text-[var(--make-text)]">
                      {sess.makesOnly
                        ? `${sum.grandTotal.makes}`
                        : formatPct(sum.grandTotal.pct, 0)}
                    </span>
                    {delta !== null && (
                      <span
                        className={`mt-0.5 text-[11px] font-bold ${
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
      ) : (
        <section className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-white">Ready for your first session</div>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Hit Start Workout above or sync an existing backup.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSync}
            className="btn-tactile inline-flex shrink-0 min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--border-strong)] px-3.5 text-xs font-bold text-white hover:border-[var(--accent-primary)]"
          >
            <Cloud className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>Sync</span>
          </button>
        </section>
      )}

      {saveFeedback && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-[calc(var(--mobile-nav-bottom)+4.75rem)] lg:bottom-8 left-1/2 z-50 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-2xl border px-5 py-2.5 text-center text-xs font-bold shadow-2xl ${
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
