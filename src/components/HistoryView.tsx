import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  Check,
  Clock,
  Copy,
  Flame,
  Pencil,
  Search,
  Share2,
  Trash2,
  Trophy,
  X,
  Zap,
} from './AppIcons.tsx';
import { shareWorkoutCardPNG } from '../lib/shareCard.ts';
import {
  buildTextSummary,
  calcPct,
  computeSessionSummary,
  computeStreaks,
  drillDelta,
  findPreviousSession,
  formatDelta,
  formatDurationShort,
  formatPct,
  formatTimeOfDay,
  todayISO,
} from '../lib/stats.ts';
import type { WorkoutSession, WorkoutTemplate } from '../types.ts';
import type { HandleSessionLog } from '../types/handle.ts';

interface HistoryViewProps {
  sessions: WorkoutSession[];
  handleSessions: HandleSessionLog[];
  templates: WorkoutTemplate[];
  onEditSession: (session: WorkoutSession) => void;
  onUpdateSessionDate: (sessionId: string, nextDate: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onUpdateHandleDate: (id: string, nextDate: string) => void;
  onDeleteHandleSession: (id: string) => void;
}

export function HistoryView({
  sessions,
  handleSessions,
  templates,
  onEditSession,
  onUpdateSessionDate,
  onDeleteSession,
  onUpdateHandleDate,
  onDeleteHandleSession,
}: HistoryViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [routineFilter, setRoutineFilter] = useState<string>('all');
  const [moodFilter, setMoodFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sharingId, setSharingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [dateSavedId, setDateSavedId] = useState<string | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);

  const openSessionModal = useCallback((id: string) => {
    lastTriggerRef.current = document.activeElement as HTMLElement | null;
    setSelectedId(id);
  }, []);

  const closeSessionModal = useCallback(() => {
    setSelectedId(null);
    setConfirmDeleteId(null);
    window.requestAnimationFrame(() => {
      lastTriggerRef.current?.focus();
    });
  }, []);

  // Modal Escape key, initial focus, and Tab focus trap
  useEffect(() => {
    if (!selectedId) return;
    const dialog = modalRef.current;
    dialog?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeSessionModal();
        return;
      }
      if (e.key === 'Tab' && dialog) {
        const focusables = dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, closeSessionModal]);

  const handleDates = useMemo(() => handleSessions.map((h) => h.date), [handleSessions]);
  const streaks = useMemo(
    () => computeStreaks(sessions, todayISO(), handleDates),
    [sessions, handleDates],
  );
  const getTemplate = useCallback(
    (id: string) => templates.find((t) => t.id === id) ?? templates[0],
    [templates],
  );

  // Precompute summaries and previous sessions in one pass (avoids O(n^2 log n) sorting per card)
  const sessionMeta = useMemo(() => {
    const ordered = [...sessions].sort((a, b) =>
      a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date),
    );
    const map = new Map<
      string,
      {
        tpl: WorkoutTemplate;
        sum: ReturnType<typeof computeSessionSummary>;
        prev: WorkoutSession | null;
        prevTpl: WorkoutTemplate | null;
        grandDelta: number | null;
      }
    >();
    const sumById = new Map<string, { tpl: WorkoutTemplate; sum: ReturnType<typeof computeSessionSummary> }>();
    for (const s of ordered) {
      const tpl = getTemplate(s.templateId);
      sumById.set(s.id, { tpl, sum: computeSessionSummary(s, tpl) });
    }
    for (let i = 0; i < ordered.length; i++) {
      const s = ordered[i];
      const entry = sumById.get(s.id)!;
      // Prefer strictly earlier date; fall back to next earlier same-day entry
      let prev: WorkoutSession | null = null;
      let sameDayFallback: WorkoutSession | null = null;
      for (let j = i + 1; j < ordered.length; j++) {
        if (ordered[j].date < s.date) {
          prev = ordered[j];
          break;
        }
        if (!sameDayFallback) sameDayFallback = ordered[j];
      }
      prev = prev ?? sameDayFallback;
      const prevEntry = prev ? sumById.get(prev.id) ?? null : null;
      const grandDelta =
        entry.sum.grandTotal.pct !== null && prevEntry?.sum.grandTotal.pct != null
          ? entry.sum.grandTotal.pct - prevEntry.sum.grandTotal.pct
          : null;
      map.set(s.id, {
        tpl: entry.tpl,
        sum: entry.sum,
        prev,
        prevTpl: prevEntry?.tpl ?? null,
        grandDelta,
      });
    }
    return map;
  }, [sessions, getTemplate]);

  const heatmapDays = useMemo(() => {
    const byDate = new Map<
      string,
      { makes: number; target: number; handleMins: number; sessionId?: string }
    >();
    for (const s of sessions) {
      const tpl = templates.find((t) => t.id === s.templateId) ?? templates[0];
      const sum = computeSessionSummary(s, tpl);
      const cur = byDate.get(s.date);
      byDate.set(s.date, {
        makes: (cur?.makes ?? 0) + sum.grandTotal.makes,
        target: Math.max(cur?.target ?? 0, sum.grandTotal.targetMakes),
        handleMins: cur?.handleMins ?? 0,
        sessionId: cur?.sessionId ?? s.id,
      });
    }
    for (const h of handleSessions) {
      const cur = byDate.get(h.date);
      const mins = Math.max(1, Math.round(h.durationSeconds / 60));
      byDate.set(h.date, {
        makes: cur?.makes ?? 0,
        target: cur?.target ?? 0,
        handleMins: (cur?.handleMins ?? 0) + mins,
        sessionId: cur?.sessionId,
      });
    }

    const days: {
      date: string;
      makes: number;
      target: number;
      handleMins: number;
      sessionId?: string;
    }[] = [];
    const end = new Date(`${todayISO()}T00:00:00`);
    for (let i = 83; i >= 0; i--) {
      const d = new Date(end);
      d.setDate(end.getDate() - i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate(),
      ).padStart(2, '0')}`;
      const hit = byDate.get(iso);
      days.push({
        date: iso,
        makes: hit?.makes ?? 0,
        target: hit?.target ?? 0,
        handleMins: hit?.handleMins ?? 0,
        sessionId: hit?.sessionId,
      });
    }
    return days;
  }, [sessions, handleSessions, templates]);

  const goalsHitCount = useMemo(
    () =>
      sessions.filter((s) => {
        const tpl = templates.find((t) => t.id === s.templateId) ?? templates[0];
        const sum = computeSessionSummary(s, tpl);
        return sum.grandTotal.targetMakes > 0 && sum.grandTotal.makes >= sum.grandTotal.targetMakes;
      }).length,
    [sessions, templates],
  );

  const usedMoods = useMemo(
    () => Array.from(new Set(sessions.flatMap((s) => s.moodTags))),
    [sessions],
  );

  const unifiedFeed = useMemo(() => {
    type HistoryEntry =
      | { kind: 'shooting'; date: string; createdAt: number; session: WorkoutSession }
      | { kind: 'handle'; date: string; createdAt: number; session: HandleSessionLog };

    const q = searchQuery.trim().toLowerCase();
    const out: HistoryEntry[] = [];

    if (routineFilter !== 'handle') {
      for (const s of sessions) {
        if (routineFilter !== 'all' && s.templateId !== routineFilter) continue;
        if (moodFilter !== 'all' && !s.moodTags.includes(moodFilter as typeof s.moodTags[number])) {
          continue;
        }
        if (q) {
          const hay = `${s.date} ${s.templateName} ${s.notes} ${s.moodTags.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }
        out.push({ kind: 'shooting', date: s.date, createdAt: s.createdAt, session: s });
      }
    }

    if ((routineFilter === 'all' || routineFilter === 'handle') && moodFilter === 'all') {
      for (const h of handleSessions) {
        if (q) {
          const hay = `${h.date} handle drills workout ${h.workoutKey} tier ${h.tierLevel} ${h.manual ? 'manual' : ''}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }
        out.push({ kind: 'handle', date: h.date, createdAt: h.createdAt, session: h });
      }
    }

    return out.sort((a, b) =>
      a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date),
    );
  }, [sessions, handleSessions, routineFilter, moodFilter, searchQuery]);

  const totalSavedCount = sessions.length + handleSessions.length;

  const usedTemplateIds = useMemo(
    () => Array.from(new Set(sessions.map((s) => s.templateId))),
    [sessions],
  );

  const selectedSession = sessions.find((s) => s.id === selectedId) ?? null;
  const selectedMeta = selectedSession ? sessionMeta.get(selectedSession.id) ?? null : null;
  const selectedTemplate = selectedMeta?.tpl ?? null;
  const selectedSummary = selectedMeta?.sum ?? null;
  const selectedPrev = selectedMeta?.prev ?? null;

  const handleCopy = async (session: WorkoutSession) => {
    const meta = sessionMeta.get(session.id);
    const tpl = meta?.tpl ?? getTemplate(session.templateId);
    const prev = meta?.prev ?? findPreviousSession(sessions, session.date, session.id);
    const prevTpl = meta?.prevTpl ?? (prev ? getTemplate(prev.templateId) : null);
    const text = buildTextSummary(session, tpl, prev, prevTpl);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(session.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      window.prompt('Copy workout summary:', text);
    }
  };

  const handleShareCard = async (session: WorkoutSession) => {
    const meta = sessionMeta.get(session.id);
    const tpl = meta?.tpl ?? getTemplate(session.templateId);
    const prev = meta?.prev ?? findPreviousSession(sessions, session.date, session.id);
    const prevTpl = meta?.prevTpl ?? (prev ? getTemplate(prev.templateId) : null);
    setSharingId(session.id);
    try {
      await shareWorkoutCardPNG(session, tpl, prev, streaks.current, prevTpl);
    } finally {
      setSharingId(null);
    }
  };

  return (
    <div className="space-y-5 pb-32 lg:pb-12">
      {/* Friendly Streak & Totals */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MetricTile
          icon={<Flame className="h-5 w-5 text-[var(--accent-primary)]" aria-hidden="true" />}
          label="Day Streak"
          value={`${streaks.current}`}
          sub={`Best: ${streaks.best} days`}
        />
        <MetricTile
          icon={<CalendarDays className="h-5 w-5 text-[var(--chart-three)]" aria-hidden="true" />}
          label="This Week"
          value={streaks.weeklyMakes.toLocaleString()}
          sub="shots made"
        />
        <MetricTile
          icon={<Trophy className="h-5 w-5 text-[var(--make-text)]" aria-hidden="true" />}
          label="All-Time Makes"
          value={streaks.totalMakes.toLocaleString()}
          sub={`${sessions.length} workout${sessions.length === 1 ? '' : 's'}`}
        />
        <MetricTile
          icon={<Check className="h-5 w-5 text-[var(--warn-solid)]" aria-hidden="true" />}
          label="Goals Hit"
          value={String(goalsHitCount)}
          sub="routines finished"
        />
      </section>

      {/* Simple Practice Calendar */}
      <section
        data-tour="history-calendar"
        className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white">Practice Calendar</h2>
            <p className="text-xs text-[var(--text-muted)]">Brighter orange = more shots made</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <span>Rest</span>
            <span className="h-3.5 w-3.5 rounded-md bg-[var(--bg-well)] border border-[var(--border-subtle)]" />
            <span className="h-3.5 w-3.5 rounded-md bg-[#F59E0B]/55 border border-[#F59E0B]/75" />
            <span>Handle</span>
            <span className="h-3.5 w-3.5 rounded-md bg-[var(--accent-primary)]/35" />
            <span className="h-3.5 w-3.5 rounded-md bg-[var(--accent-primary)]/70" />
            <span className="h-3.5 w-3.5 rounded-md bball-surface" />
            <span>Goal</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="grid grid-flow-col grid-rows-7 gap-2 w-max sm:w-full sm:grid-cols-12">
            {heatmapDays.map((day) => {
              const ratio = day.target > 0 ? day.makes / day.target : 0;
              const tone =
                day.makes === 0 && day.handleMins === 0
                  ? 'bg-[var(--bg-well)] border-[var(--border-subtle)]'
                  : day.makes === 0 && day.handleMins > 0
                    ? 'bg-[#F59E0B]/55 border-[#F59E0B]/75'
                    : ratio < 0.5
                      ? 'bg-[var(--accent-primary)]/35 border-[var(--accent-primary)]/40'
                      : ratio < 1
                        ? 'bg-[var(--accent-primary)]/70 border-[var(--accent-primary)]/75'
                        : 'bball-surface border-[var(--accent-nav)]/70';
              const tip =
                day.makes > 0 && day.handleMins > 0
                  ? `${day.date}: ${day.makes} shots + ${day.handleMins}m Handle Drills`
                  : day.handleMins > 0
                    ? `${day.date}: ${day.handleMins}m Handle Drills`
                    : `${day.date}: ${day.makes} shots made`;
              const clickable = Boolean(day.sessionId || day.handleMins > 0);
              return (
                <button
                  key={day.date}
                  type="button"
                  disabled={!clickable}
                  onClick={() => {
                    if (day.sessionId) {
                      openSessionModal(day.sessionId);
                    } else if (day.handleMins > 0) {
                      setRoutineFilter('handle');
                      setMoodFilter('all');
                      setSearchQuery(day.date);
                    }
                  }}
                  title={tip}
                  aria-label={tip}
                  className={`h-6 w-6 sm:h-7 sm:w-full rounded-md border transition-opacity ${tone} ${
                    clickable ? 'cursor-pointer hover:opacity-85' : 'cursor-default'
                  }`}
                />
              );
            })}
          </div>
        </div>
      </section>

      {/* Saved Workouts + Routine Filter */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-bold text-white">Saved Workouts</h2>
          {(usedTemplateIds.length > 1 || handleSessions.length > 0) && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setRoutineFilter('all')}
                aria-pressed={routineFilter === 'all'}
                className={`btn-tactile min-h-[40px] rounded-full px-3.5 text-xs font-bold ${
                  routineFilter === 'all'
                    ? 'bg-white text-[var(--bg-canvas)]'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                All
              </button>
              {handleSessions.length > 0 && (
                <button
                  type="button"
                  onClick={() => setRoutineFilter('handle')}
                  aria-pressed={routineFilter === 'handle'}
                  className={`btn-tactile inline-flex items-center gap-1.5 min-h-[40px] rounded-full px-3.5 text-xs font-bold ${
                    routineFilter === 'handle'
                      ? 'bball-surface'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Handle ({handleSessions.length})</span>
                </button>
              )}
              {usedTemplateIds.map((tid) => {
                const tpl = getTemplate(tid);
                return (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => setRoutineFilter(tid)}
                    aria-pressed={routineFilter === tid}
                    className={`btn-tactile min-h-[40px] rounded-full px-3.5 text-xs font-bold ${
                      routineFilter === tid
                        ? 'bg-white text-[var(--bg-canvas)]'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {tpl?.name ?? 'Routine'}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {totalSavedCount >= 2 && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative flex-1 min-w-[180px]">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notes, date, or routine..."
                aria-label="Search saved workouts"
                className="w-full min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-10 pr-4 text-base sm:text-xs font-medium text-white placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)]"
              />
            </label>
            {usedMoods.length > 0 && (
              <select
                aria-label="Filter by feel"
                value={moodFilter}
                onChange={(e) => setMoodFilter(e.target.value)}
                className="min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-base sm:text-xs font-semibold text-white focus:border-[var(--accent-primary)]"
              >
                <option value="all">All Feels</option>
                {usedMoods.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        {unifiedFeed.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-8 text-center">
            <p className="text-base font-bold text-white">
              {totalSavedCount === 0 ? 'No workouts saved yet' : 'No matching workouts'}
            </p>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              {totalSavedCount === 0 ? (
                <>
                  Go to <strong>Home</strong>, start a workout, and hit <strong>Save Workout</strong>.
                </>
              ) : (
                'Try clearing your search or filter.'
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {unifiedFeed.map((item) => {
              if (item.kind === 'handle') {
                const hs = item.session;
                const mins = Math.max(1, Math.round(hs.durationSeconds / 60));
                return (
                  <div
                    key={hs.id}
                    className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="date"
                            aria-label={`Change date for Handle Workout ${hs.workoutKey}`}
                            value={hs.date}
                            onChange={(e) => e.target.value && onUpdateHandleDate(hs.id, e.target.value)}
                            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-well)] px-2 py-0.5 text-sm font-bold text-white outline-none focus:border-[var(--accent-primary)] [color-scheme:dark] tabular"
                          />
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-primary)]/15 px-2.5 py-0.5 text-xs font-bold text-[var(--accent-primary)]">
                            <Zap className="h-3 w-3 fill-current" aria-hidden="true" />
                            Handle Drills {hs.workoutKey}
                          </span>
                          {hs.manual && (
                            <span className="rounded-full bg-[var(--bg-well)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
                              Manual
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-[var(--text-secondary)] tabular">
                          <span>Tier {hs.tierLevel}</span>
                          <span>· {hs.completedBlocks} blocks</span>
                          {hs.totalReps ? <span>· {hs.totalReps} reps</span> : null}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 tabular">
                        <div className="text-right">
                          <div className="font-display text-2xl font-extrabold leading-none text-[var(--accent-primary)]">
                            {mins}m
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">active</div>
                        </div>
                        {confirmDeleteId === hs.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteHandleSession(hs.id);
                                setConfirmDeleteId(null);
                              }}
                              className="btn-tactile min-h-[36px] rounded-xl bg-[var(--miss-solid)] px-2.5 text-xs font-bold text-white"
                            >
                              Delete?
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              aria-label="Cancel delete"
                              className="btn-tactile flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)]"
                            >
                              <X className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(hs.id)}
                            aria-label="Delete handle session"
                            className="btn-tactile flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-muted)] hover:text-[var(--miss-text)]"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              }

              const session = item.session;
              const meta = sessionMeta.get(session.id);
              const sum = meta?.sum ?? computeSessionSummary(session, getTemplate(session.templateId));
              const grandDelta = meta?.grandDelta ?? null;

              return (
                <button
                  key={session.id}
                  type="button"
                  onClick={() => openSessionModal(session.id)}
                  className="btn-tactile w-full rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 text-left hover:border-[var(--border-strong)]"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-base font-bold text-white tabular">
                          {session.date}
                        </span>
                        <span className="truncate text-xs font-medium text-[var(--text-muted)]">
                          {session.templateName}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--text-secondary)] tabular">
                        <span>
                          <strong className="text-white">{sum.grandTotal.makes}</strong> made
                          {!session.makesOnly && ` out of ${sum.grandTotal.attempts} shots`}
                        </span>
                        {session.durationSeconds && session.durationSeconds > 0 && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-muted)]">
                            <Clock className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                            {formatDurationShort(session.durationSeconds)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0 tabular">
                      <span className="text-2xl font-extrabold leading-none text-[var(--accent-primary)]">
                        {session.makesOnly
                          ? `${sum.grandTotal.makes}`
                          : formatPct(sum.grandTotal.pct, 0)}
                      </span>
                      {grandDelta !== null && (
                        <span
                          className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold ${
                            grandDelta >= 0
                              ? 'bg-[var(--make-bg)] text-[var(--make-text)]'
                              : 'bg-[var(--miss-bg)] text-[var(--miss-text)]'
                          }`}
                        >
                          {grandDelta >= 0 ? '↑' : '↓'} {formatDelta(grandDelta)}
                        </span>
                      )}
                    </div>
                  </div>

                  {session.moodTags.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {session.moodTags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-[var(--bg-well)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Workout Detail Sheet */}
      {selectedSession && selectedTemplate && selectedSummary && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="session-detail-title"
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4 backdrop-blur-sm"
          onClick={closeSessionModal}
        >
          <div
            ref={modalRef}
            tabIndex={-1}
            className="sheet-enter max-h-[88dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 pb-[max(1.75rem,env(safe-area-inset-bottom))] sm:p-6 shadow-2xl outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
              <div className="min-w-0">
                <h2 id="session-detail-title" className="sr-only">
                  Workout details for {selectedSession.date} — {selectedSession.templateName}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <label
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 py-1.5 text-sm font-extrabold text-white tabular focus-within:border-[var(--accent-primary)]"
                    title="Change workout date"
                  >
                    <CalendarDays className="h-4 w-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                    <input
                      type="date"
                      aria-label="Workout date"
                      value={selectedSession.date}
                      onChange={(e) => {
                        const next = e.target.value;
                        if (next) {
                          onUpdateSessionDate(selectedSession.id, next);
                          setDateSavedId(selectedSession.id);
                          setTimeout(() => setDateSavedId(null), 1800);
                        }
                      }}
                      className="bg-transparent text-base font-extrabold text-white [color-scheme:dark]"
                    />
                  </label>
                  {dateSavedId === selectedSession.id && (
                    <span
                      role="status"
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--make-bg)] px-2.5 py-0.5 text-xs font-bold text-[var(--make-text)]"
                    >
                      <Check className="h-3 w-3" aria-hidden="true" />
                      Date updated
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                  {selectedSession.templateName}
                  {selectedSession.durationSeconds && selectedSession.durationSeconds > 0
                    ? ` · ${formatDurationShort(selectedSession.durationSeconds)}${
                        selectedSession.startedAt && selectedSession.endedAt
                          ? ` (${formatTimeOfDay(selectedSession.startedAt)} – ${formatTimeOfDay(
                              selectedSession.endedAt,
                            )})`
                          : ''
                      }`
                    : ''}
                  {selectedPrev ? ` · Compared to ${selectedPrev.date}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={closeSessionModal}
                aria-label="Close workout details"
                className="btn-tactile flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)] hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={sharingId === selectedSession.id}
                onClick={() => handleShareCard(selectedSession)}
                className="btn-tactile bball-surface flex min-h-[44px] items-center gap-2 rounded-full px-4 text-xs font-bold disabled:opacity-60"
              >
                <Share2 className="h-4 w-4" aria-hidden="true" />
                <span>{sharingId === selectedSession.id ? 'Creating...' : 'Share Card'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleCopy(selectedSession)}
                className="btn-tactile flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-4 text-xs font-bold text-white"
              >
                {copiedId === selectedSession.id ? (
                  <>
                    <Check className="h-4 w-4 text-[var(--make-text)]" aria-hidden="true" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>Copy Summary</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  onEditSession(selectedSession);
                  setSelectedId(null);
                }}
                className="btn-tactile flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-4 text-xs font-bold text-white"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
                <span>Edit</span>
              </button>

              {confirmDeleteId === selectedSession.id ? (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteSession(selectedSession.id);
                    closeSessionModal();
                  }}
                  className="btn-tactile flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--miss-solid-btn)] px-4 text-xs font-bold text-white"
                >
                  Tap Again to Delete
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(selectedSession.id)}
                  className="btn-tactile flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--miss-border)] bg-[var(--miss-bg)] px-4 text-xs font-bold text-[var(--miss-text)]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              )}
            </div>

            <div className="mt-4 space-y-3.5">
              {[
                ...selectedTemplate.blocks,
                ...((selectedSession.extraDrills?.length ?? 0) > 0
                  ? [
                      {
                        id: 'extra-drills',
                        name: 'Bonus Drills',
                        drills: selectedSession.extraDrills ?? [],
                      },
                    ]
                  : []),
              ].map((block) => {
                const skippedSet = new Set(selectedSession.skippedDrillIds ?? []);
                const activeDrills = block.drills.filter((d) => !skippedSet.has(d.id));
                if (activeDrills.length === 0) return null;
                const blockSum = selectedSummary.byBlock[block.id];
                if (!blockSum) return null;
                return (
                  <div
                    key={block.id}
                    className="overflow-hidden rounded-2xl border border-[var(--border-subtle)]"
                  >
                    <div className="flex items-center justify-between bg-[var(--bg-well)] px-4 py-2.5 text-xs font-bold text-[var(--text-secondary)] tabular">
                      <span>{block.name}</span>
                      <span>
                        {blockSum.makes}
                        {!selectedSession.makesOnly &&
                          `/${blockSum.attempts} · ${formatPct(blockSum.pct, 0)}`}
                      </span>
                    </div>
                    <table className="w-full text-left text-xs sm:text-sm">
                      <tbody className="divide-y divide-[var(--border-subtle)] tabular">
                        {activeDrills.map((drill) => {
                          const log = selectedSession.drills[drill.id];
                          const pct = selectedSession.makesOnly
                            ? null
                            : calcPct(log?.makes ?? 0, log?.attempts ?? null);
                          const delta = drillDelta(
                            log,
                            selectedPrev?.drills[drill.id],
                            selectedSession.makesOnly,
                            selectedPrev?.makesOnly ?? true,
                          );
                          return (
                            <tr key={drill.id}>
                              <td className="px-4 py-2.5 text-white">
                                <span>{drill.name}</span>
                                {log?.bestStreak && log.bestStreak > 0 ? (
                                  <span className="ml-2 inline-block rounded-full bg-[var(--accent-primary)]/15 px-2 py-0.5 text-xs font-bold text-[var(--accent-primary)]">
                                    {log.bestStreak} in a row
                                  </span>
                                ) : null}
                              </td>
                              <td className="px-2 py-2.5 text-right text-[var(--text-secondary)] whitespace-nowrap">
                                {log?.makes ?? 0}
                                {!selectedSession.makesOnly && `/${log?.attempts ?? 0}`}
                              </td>
                              {!selectedSession.makesOnly && (
                                <td className="px-2 py-2.5 text-right font-bold text-white whitespace-nowrap">
                                  {formatPct(pct, 0)}
                                </td>
                              )}
                              {!selectedSession.makesOnly && (
                                <td className="px-4 py-2.5 text-right whitespace-nowrap">
                                  {delta !== null ? (
                                    <span
                                      className={`font-bold ${
                                        delta >= 0
                                          ? 'text-[var(--make-text)]'
                                          : 'text-[var(--miss-text)]'
                                      }`}
                                    >
                                      {delta >= 0 ? '↑' : '↓'} {formatDelta(delta)}
                                    </span>
                                  ) : (
                                    <span className="text-[var(--text-muted)]">—</span>
                                  )}
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })}

              {selectedSession.notes.trim() && (
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-4 text-sm text-[var(--text-secondary)]">
                  <div className="text-xs font-bold text-[var(--text-muted)] mb-1">Notes</div>
                  <p className="whitespace-pre-wrap">{selectedSession.notes}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MetricTile({
  icon,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[var(--text-muted)]">{label}</span>
        {icon}
      </div>
      <div className="mt-2 font-display text-4xl font-bold leading-none text-white tabular">{value}</div>
      <div className="mt-1 text-xs font-medium text-[var(--text-muted)] tabular">{sub}</div>
    </div>
  );
}
