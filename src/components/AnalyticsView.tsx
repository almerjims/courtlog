import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  BarChart2,
  Camera,
  Check,
  Flame,
  Snowflake,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  HANDLE_TIERS,
  getTierProgress,
  getTotalActiveMinutes,
} from '../lib/handleEngine.ts';
import {
  computeAllDirectionalSplit,
  computeAllDrillRankings,
  computeCourtZoneStats,
  computeMoodInsights,
  computePersonalRecords,
  computeSessionSummary,
  computeWeeklyVolume,
  formatDurationShort,
  formatPct,
  todayISO,
} from '../lib/stats.ts';
import { FormCheckView } from './FormCheckView.tsx';
import type { SavedFormCheck } from '../lib/formAnalyzer.ts';
import type { StatLine, WorkoutSession, WorkoutTemplate, WorkoutTimerState } from '../types.ts';
import type { HandleSessionLog } from '../types/handle.ts';

interface AnalyticsViewProps {
  sessions: WorkoutSession[];
  handleSessions: HandleSessionLog[];
  activeTemplate: WorkoutTemplate;
  templates: WorkoutTemplate[];
  subTab: 'stats' | 'handle' | 'form';
  onSubTabChange: (tab: 'stats' | 'handle' | 'form') => void;
  returnToWorkout?: () => void;
  timer?: WorkoutTimerState;
  onPauseTimer?: () => void;
  onResumeTimer?: () => void;
  savedChecks: SavedFormCheck[];
  onAddFormCheck: (entry: SavedFormCheck) => void;
  onDeleteFormCheck: (id: string) => void;
}

type RangeKey = '7d' | '30d' | 'all';

export function AnalyticsView({
  sessions,
  handleSessions,
  activeTemplate,
  templates,
  subTab,
  onSubTabChange,
  returnToWorkout,
  timer,
  onPauseTimer,
  onResumeTimer,
  savedChecks,
  onAddFormCheck,
  onDeleteFormCheck,
}: AnalyticsViewProps) {
  const [range, setRange] = useState<RangeKey>('30d');
  const [routineFilter, setRoutineFilter] = useState<string>('all');
  const [selectedBlockId, setSelectedBlockId] = useState<string>('none');
  const [selectedCourtZone, setSelectedCourtZone] = useState<string | null>(null);
  const [hiddenSeries, setHiddenSeries] = useState<Record<string, boolean>>({});
  const [showDataTable, setShowDataTable] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const toggleSeries = (key: string) => {
    setHiddenSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const usedTemplateIds = useMemo(
    () => Array.from(new Set(sessions.map((s) => s.templateId))),
    [sessions],
  );

  const routineSessions = useMemo(
    () =>
      routineFilter === 'all'
        ? sessions
        : sessions.filter((s) => s.templateId === routineFilter),
    [sessions, routineFilter],
  );

  const filteredSessions = useMemo(() => {
    const refMs = Date.parse(`${todayISO()}T00:00:00Z`);
    const cutoff =
      range === '7d'
        ? refMs - 6 * 86_400_000
        : range === '30d'
          ? refMs - 29 * 86_400_000
          : -Infinity;

    return [...routineSessions]
      .filter((s) => !s.makesOnly && Date.parse(`${s.date}T00:00:00Z`) >= cutoff)
      .sort((a, b) => (a.date === b.date ? a.createdAt - b.createdAt : a.date.localeCompare(b.date)));
  }, [routineSessions, range]);

  const filterTemplate =
    routineFilter === 'all'
      ? activeTemplate
      : (templates.find((t) => t.id === routineFilter) ?? activeTemplate);

  const chartData = useMemo(() => {
    return filteredSessions.map((s) => {
      const tpl = templates.find((t) => t.id === s.templateId) ?? activeTemplate;
      const sum = computeSessionSummary(s, tpl);
      const blockStat = selectedBlockId !== 'none' ? sum.byBlock[selectedBlockId] : null;
      return {
        date: s.date.slice(5),
        fullDate: s.date,
        grandTotal: sum.grandTotal.pct !== null ? Number(sum.grandTotal.pct.toFixed(1)) : null,
        jumpShots: sum.jumpShots.pct !== null ? Number(sum.jumpShots.pct.toFixed(1)) : null,
        threePoint: sum.threePoint.pct !== null ? Number(sum.threePoint.pct.toFixed(1)) : null,
        blockPct:
          blockStat && blockStat.pct !== null ? Number(blockStat.pct.toFixed(1)) : null,
      };
    });
  }, [filteredSessions, templates, activeTemplate, selectedBlockId]);

  const rankings = useMemo(
    () => computeAllDrillRankings(filteredSessions, templates),
    [filteredSessions, templates],
  );

  const split = useMemo(
    () => computeAllDirectionalSplit(filteredSessions, templates),
    [filteredSessions, templates],
  );

  const prs = useMemo(
    () => computePersonalRecords(sessions, templates),
    [sessions, templates],
  );

  const spotStats = useMemo(
    () => computeCourtZoneStats(filteredSessions, templates),
    [filteredSessions, templates],
  );

  const weeklyVolume = useMemo(
    () => computeWeeklyVolume(routineSessions, 8),
    [routineSessions],
  );

  const hasAnyWeeklyVolume = useMemo(
    () => weeklyVolume.some((w) => w.makes > 0),
    [weeklyVolume],
  );

  const moodInsights = useMemo(
    () => computeMoodInsights(filteredSessions, templates),
    [filteredSessions, templates],
  );

  const handleStats = useMemo(() => {
    const totalMinutes = getTotalActiveMinutes(handleSessions);
    const progress = getTierProgress(totalMinutes);
    const countA = handleSessions.filter((s) => s.workoutKey === 'A').length;
    const countB = handleSessions.filter((s) => s.workoutKey === 'B').length;
    const totalReps = handleSessions.reduce((sum, s) => sum + (s.totalReps ?? 0), 0);

    // Build 8-week Monday-to-Sunday active minutes chart
    const ref = new Date(`${todayISO()}T00:00:00Z`);
    const day = ref.getUTCDay();
    const mondayOffset = day === 0 ? -6 : 1 - day;
    const currentMondayMs = ref.getTime() + mondayOffset * 86_400_000;
    const weeks: {
      startMs: number;
      endMs: number;
      weekStart: string;
      weekLabel: string;
      minutes: number;
      sessions: number;
    }[] = [];
    for (let i = 7; i >= 0; i--) {
      const startMs = currentMondayMs - i * 7 * 86_400_000;
      const endMs = startMs + 6 * 86_400_000;
      const d = new Date(startMs);
      weeks.push({
        startMs,
        endMs,
        weekStart: d.toISOString().slice(0, 10),
        weekLabel: `${d.getUTCMonth() + 1}/${d.getUTCDate()}`,
        minutes: 0,
        sessions: 0,
      });
    }
    for (const s of handleSessions) {
      const ms = Date.parse(`${s.date}T00:00:00Z`);
      if (Number.isNaN(ms)) continue;
      for (const w of weeks) {
        if (ms >= w.startMs && ms <= w.endMs) {
          w.minutes += Math.max(1, Math.round(s.durationSeconds / 60));
          w.sessions += 1;
          break;
        }
      }
    }

    return {
      totalMinutes,
      progress,
      countA,
      countB,
      totalReps,
      weekly: weeks,
      hasWeekly: weeks.some((w) => w.minutes > 0),
    };
  }, [handleSessions]);

  const selectedBlockName =
    filterTemplate.blocks.find((b) => b.id === selectedBlockId)?.name ?? '';

  return (
    <div className="space-y-5 pb-32 lg:pb-12">
      {/* Sub-Tab Switcher: Shooting | Handle | Form Check */}
      <div
        role="tablist"
        aria-label="Stats sections"
        className="grid grid-cols-3 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'stats'}
          onClick={() => onSubTabChange('stats')}
          className={`btn-tactile flex min-h-[44px] items-center justify-center gap-1.5 rounded-full text-xs sm:text-sm font-bold ${
            subTab === 'stats'
              ? 'bg-white text-[var(--bg-canvas)]'
              : 'text-[var(--text-secondary)] hover:text-white'
          }`}
        >
          <TrendingUp className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Shooting</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'handle'}
          onClick={() => onSubTabChange('handle')}
          className={`btn-tactile flex min-h-[44px] items-center justify-center gap-1.5 rounded-full text-xs sm:text-sm font-bold ${
            subTab === 'handle'
              ? 'bball-surface'
              : 'text-[var(--text-secondary)] hover:text-white'
          }`}
        >
          <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Handle</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'form'}
          onClick={() => onSubTabChange('form')}
          className={`btn-tactile flex min-h-[44px] items-center justify-center gap-1.5 rounded-full text-xs sm:text-sm font-bold ${
            subTab === 'form'
              ? 'bg-white text-[var(--bg-canvas)]'
              : 'text-[var(--text-secondary)] hover:text-white'
          }`}
        >
          <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Form</span>
        </button>
      </div>

      {subTab === 'form' ? (
        <FormCheckView
          returnToWorkout={returnToWorkout}
          timer={timer}
          onPauseTimer={onPauseTimer}
          onResumeTimer={onResumeTimer}
          savedChecks={savedChecks}
          onAddFormCheck={onAddFormCheck}
          onDeleteFormCheck={onDeleteFormCheck}
        />
      ) : subTab === 'handle' ? (
        <div className="space-y-5">
          {/* Handle Key Totals */}
          <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center gap-2 mb-3.5">
              <Zap className="h-5 w-5 text-[var(--accent-primary)]" aria-hidden="true" />
              <h2 className="text-base sm:text-lg font-bold uppercase tracking-wide text-white">
                Handle Sprint Stats
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <PRTile
                label="Active Time"
                value={`${handleStats.totalMinutes}m`}
                sub={`Tier ${handleStats.progress.tier.level}: ${handleStats.progress.tier.name}`}
              />
              <PRTile
                label="Sessions"
                value={String(handleSessions.length)}
                sub={
                  handleStats.progress.nextTier
                    ? `${handleStats.progress.minutesRemaining}m to Tier ${handleStats.progress.nextTier.level}`
                    : 'Max Tier Unlocked'
                }
              />
              <PRTile
                label="A / B Split"
                value={`${handleStats.countA} / ${handleStats.countB}`}
                sub="Workout A vs B"
              />
              <PRTile
                label="Attack Reps"
                value={handleStats.totalReps.toLocaleString()}
                sub="Logged in live runner"
              />
            </div>
          </section>

          {/* 4-Tier Progression Roadmap */}
          <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3.5">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">Tier Roadmap</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Unlocks automatically from total active minutes logged
              </p>
            </div>

            <div className="space-y-2.5">
              {HANDLE_TIERS.map((t) => {
                const unlocked = handleStats.totalMinutes >= t.minMinutes;
                const isCurrent = handleStats.progress.tier.level === t.level;
                return (
                  <div
                    key={t.level}
                    className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 ${
                      isCurrent
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10'
                        : unlocked
                          ? 'border-[var(--make-border)] bg-[var(--make-bg)]/50'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-well)] opacity-65'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--accent-primary)]">
                          Tier {t.level}
                        </span>
                        <span className="text-sm font-bold text-white truncate">{t.name}</span>
                        {isCurrent && (
                          <span className="rounded-full bg-[var(--accent-primary)] px-2 py-0.5 text-[10px] font-extrabold text-white">
                            Current
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--text-muted)] tabular">
                        {t.maxMinutes !== null
                          ? `${t.minMinutes}–${t.maxMinutes} mins`
                          : `${t.minMinutes}+ mins (Endless)`}{' '}
                        · {t.block1Work}s/{t.block1Rest}s · {t.block4TargetReps}+ attacks
                      </p>
                    </div>
                    {unlocked && (
                      <Check
                        className="h-5 w-5 shrink-0 text-[var(--make-text)]"
                        aria-label="Unlocked"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Weekly Handle Minutes Bar Chart */}
          <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center gap-2 mb-1">
              <BarChart2 className="h-5 w-5 text-[var(--accent-primary)]" aria-hidden="true" />
              <h2 className="text-base sm:text-lg font-bold text-white">Weekly Handle Minutes</h2>
            </div>
            <p className="text-xs text-[var(--text-muted)] mb-4">
              Active minutes logged per week (last 8 weeks)
            </p>

            {!handleStats.hasWeekly ? (
              <div className="flex h-48 items-center justify-center rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-well)] px-4 text-center text-xs text-[var(--text-muted)]">
                Log a Handle Sprint session (live or manual) to see your weekly minutes build up.
              </div>
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={handleStats.weekly} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="weekLabel"
                      stroke="#8B91A3"
                      fontSize={11}
                      tickLine={false}
                      axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                    />
                    <YAxis
                      stroke="#8B91A3"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      allowDecimals={false}
                      tickFormatter={(v) => `${v}m`}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                      contentStyle={{
                        backgroundColor: '#171920',
                        borderColor: 'rgba(255,255,255,0.15)',
                        borderRadius: '14px',
                        fontSize: '12px',
                        color: '#F7F8FA',
                      }}
                      labelFormatter={(_, payload) => {
                        const row = payload?.[0]?.payload;
                        return row
                          ? `Week of ${row.weekStart} (${row.sessions} session${row.sessions === 1 ? '' : 's'})`
                          : '';
                      }}
                      formatter={(value: number | string) => [`${value} mins`, 'Active']}
                    />
                    <Bar dataKey="minutes" fill="#FF6B2B" radius={[8, 8, 2, 2]} maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>
        </div>
      ) : (
        <>
          {/* Personal Records (PRs) Trophy Card */}
          <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center gap-2 mb-3.5">
              <Trophy className="h-5 w-5 text-[var(--accent-primary)]" aria-hidden="true" />
              <h2 className="text-base sm:text-lg font-bold uppercase tracking-wide text-white">
                Personal Records
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <PRTile
                label="Best Accuracy"
                value={prs.bestAccuracy ? formatPct(prs.bestAccuracy.pct, 1) : '—'}
                sub={
                  prs.bestAccuracy
                    ? `${prs.bestAccuracy.makes}/${prs.bestAccuracy.attempts} · ${prs.bestAccuracy.date}`
                    : 'Min 10 shots'
                }
              />
              <PRTile
                label="Best 3-Point"
                value={prs.bestThreePct ? formatPct(prs.bestThreePct.pct, 1) : '—'}
                sub={
                  prs.bestThreePct
                    ? `${prs.bestThreePct.makes}/${prs.bestThreePct.attempts} · ${prs.bestThreePct.date}`
                    : 'Min 10 3PTs'
                }
              />
              <PRTile
                label="Most Makes"
                value={prs.mostMakes ? String(prs.mostMakes.makes) : '—'}
                sub={prs.mostMakes ? prs.mostMakes.date : 'Single workout'}
              />
              <PRTile
                label="Best In a Row"
                value={prs.bestMakeStreak ? `${prs.bestMakeStreak.streak}` : '—'}
                sub={prs.bestMakeStreak ? prs.bestMakeStreak.date : 'Consecutive makes'}
              />
              <PRTile
                label="Fastest Goal"
                value={
                  prs.fastestGoal ? formatDurationShort(prs.fastestGoal.durationSeconds) : '—'
                }
                sub={prs.fastestGoal ? prs.fastestGoal.date : 'Timed routine'}
              />
              <PRTile
                label="Longest Streak"
                value={`${prs.longestDayStreak}d`}
                sub="Consecutive days"
              />
            </div>
          </section>

          {/* Simple Time Filter */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4">
        <div className="flex items-center gap-2.5">
          <TrendingUp className="h-5 w-5 text-[var(--accent-primary)]" aria-hidden="true" />
          <h2 className="text-lg font-extrabold text-white">Your Progress</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Timeframe"
            className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] p-1"
          >
            {(
              [
                ['7d', '7 Days'],
                ['30d', '30 Days'],
                ['all', 'All Time'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRange(key)}
                aria-pressed={range === key}
                className={`btn-tactile min-h-[40px] rounded-full px-3.5 text-xs font-bold ${
                  range === key
                    ? 'bg-white text-[var(--bg-canvas)]'
                    : 'text-[var(--text-muted)] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {usedTemplateIds.length > 1 && (
            <select
              aria-label="Filter by routine"
              value={routineFilter}
              onChange={(e) => {
                setRoutineFilter(e.target.value);
                setSelectedBlockId('none');
              }}
              className="min-h-[44px] max-w-[180px] truncate rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 text-base sm:text-xs font-semibold text-white focus:border-[var(--accent-primary)]"
            >
              <option value="all">All Routines</option>
              {usedTemplateIds.map((id) => {
                const tpl = templates.find((t) => t.id === id);
                return (
                  <option key={id} value={id}>
                    {tpl?.name ?? 'Routine'}
                  </option>
                );
              })}
            </select>
          )}

          <select
            aria-label="Add section to chart"
            value={selectedBlockId}
            onChange={(e) => setSelectedBlockId(e.target.value)}
            className="min-h-[44px] max-w-[190px] truncate rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 text-base sm:text-xs font-semibold text-white focus:border-[var(--accent-primary)]"
          >
            <option value="none">+ Compare a Drill Group</option>
            {filterTemplate.blocks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Interactive 9-Zone Court Map + Left vs Right Side */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">Where You Shoot Best</h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Tap any spot · Green = Hot (55%+) · Orange = Solid (40–54%) · Red = Practice (&lt;40%)
              </p>
            </div>
          </div>

          {(() => {
            const courtZones = [
              { id: 'paint', x: 180, y: 62, label: 'Paint', fullLabel: 'Paint / Finishing', stat: spotStats.paint, compact: true },
              { id: 'freethrow', x: 180, y: 118, label: 'FT Line', fullLabel: 'Free Throws', stat: spotStats.freethrow, compact: true },
              { id: 'mid-left', x: 94, y: 98, label: 'Left Mid', fullLabel: 'Left Mid-Range', stat: split.midLeft, compact: false },
              { id: 'mid-right', x: 266, y: 98, label: 'Right Mid', fullLabel: 'Right Mid-Range', stat: split.midRight, compact: false },
              { id: '3pt-left-corner', x: 32, y: 46, label: 'L Corner', fullLabel: 'Left Corner 3', stat: spotStats['3pt-left-corner'], compact: true },
              { id: '3pt-left-wing', x: 62, y: 162, label: 'L Wing', fullLabel: 'Left Wing 3', stat: spotStats['3pt-left-wing'], compact: false },
              { id: '3pt-top-of-key', x: 180, y: 204, label: 'Top 3', fullLabel: 'Top of Key 3', stat: spotStats['3pt-top-of-key'], compact: false },
              { id: '3pt-right-wing', x: 298, y: 162, label: 'R Wing', fullLabel: 'Right Wing 3', stat: spotStats['3pt-right-wing'], compact: false },
              { id: '3pt-right-corner', x: 328, y: 46, label: 'R Corner', fullLabel: 'Right Corner 3', stat: spotStats['3pt-right-corner'], compact: true },
            ];
            const activeZone = courtZones.find((z) => z.id === selectedCourtZone) ?? null;

            return (
              <>
                <div className="mt-4 relative mx-auto w-full max-w-[440px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-3">
                  <svg
                    viewBox="0 0 360 236"
                    className="w-full h-auto"
                    role="img"
                    aria-label="Interactive basketball half-court shooting accuracy map with 9 zones"
                  >
                    <rect x="8" y="8" width="344" height="220" rx="12" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="1.5" />
                    <rect x="128" y="8" width="104" height="110" fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
                    <circle cx="180" cy="118" r="34" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
                    <line x1="160" y1="22" x2="200" y2="22" stroke="rgba(255,255,255,0.3)" strokeWidth="2.5" />
                    <circle cx="180" cy="31" r="6.5" fill="none" stroke="var(--accent-primary)" strokeWidth="2.2" />
                    <path
                      d="M36 8 V74 C36 154 100 198 180 198 C260 198 324 154 324 74 V8"
                      fill="none"
                      stroke="rgba(255,255,255,0.16)"
                      strokeWidth="1.5"
                    />

                    {courtZones.map((z) => (
                      <CourtNode
                        key={z.id}
                        x={z.x}
                        y={z.y}
                        label={z.label}
                        pct={z.stat.pct}
                        compact={z.compact}
                        selected={selectedCourtZone === z.id}
                        onSelect={() =>
                          setSelectedCourtZone((cur) => (cur === z.id ? null : z.id))
                        }
                      />
                    ))}
                  </svg>
                  <ul className="sr-only">
                    {courtZones.map((z) => (
                      <li key={z.id}>
                        {z.fullLabel}: {formatPct(z.stat.pct, 0)} ({z.stat.makes}/{z.stat.attempts})
                      </li>
                    ))}
                  </ul>
                </div>

                {activeZone && (
                  <div
                    role="status"
                    className="sheet-enter mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-well)] px-4 py-3 text-xs tabular"
                  >
                    <div>
                      <div className="font-bold text-white">{activeZone.fullLabel}</div>
                      <div className="text-[var(--text-muted)]">
                        {activeZone.stat.attempts > 0
                          ? `${activeZone.stat.makes} made out of ${activeZone.stat.attempts} shots`
                          : 'No tracked shots in this spot yet'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-2xl font-bold text-white">
                        {formatPct(activeZone.stat.pct, 1)}
                      </span>
                      {activeZone.stat.pct !== null && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-bold ${
                            activeZone.stat.pct >= 55
                              ? 'bg-[var(--make-bg)] text-[var(--make-text)]'
                              : activeZone.stat.pct >= 40
                                ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                                : 'bg-[var(--miss-bg)] text-[var(--miss-text)]'
                          }`}
                        >
                          {activeZone.stat.pct >= 55
                            ? 'Hot'
                            : activeZone.stat.pct >= 40
                              ? 'Solid'
                              : 'Practice'}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </section>

        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="h-5 w-5 text-[var(--accent-primary)]" aria-hidden="true" />
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">Left Side vs. Right Side</h2>
              <p className="text-xs text-[var(--text-muted)]">See which side of the court is stronger</p>
            </div>
          </div>

          <div className="space-y-3">
            <DirectionRow title="Mid-Range Shots" left={split.midLeft} right={split.midRight} />
            <DirectionRow title="3-Point Shots" left={split.threeLeft} right={split.threeRight} />
            <DirectionRow title="Overall Left vs. Right" left={split.overallLeft} right={split.overallRight} highlight />
          </div>
        </section>
      </div>

      {/* Best Shots vs Practice Next */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <h2 className="text-base sm:text-lg font-bold text-white mb-4">
          Best Shots vs. Practice Next
        </h2>

        {rankings.hottest.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">
            Save a workout with both makes and misses to see your best and toughest shots.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <div className="mb-3 flex items-center gap-1.5 text-sm font-bold text-[var(--make-text)]">
                <Flame className="h-4 w-4" aria-hidden="true" />
                <span>Your Top 3 Strengths</span>
              </div>
              <div className="space-y-3">
                {rankings.hottest.map((d) => (
                  <DrillRankRow
                    key={d.drillId}
                    name={d.name}
                    makes={d.makes}
                    attempts={d.attempts}
                    pct={d.pct}
                    tone="hot"
                  />
                ))}
              </div>
            </div>

            <div className="border-t border-[var(--border-subtle)] pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-5">
              <div className="mb-3 flex items-center gap-1.5 text-sm font-bold text-[var(--miss-text)]">
                <Snowflake className="h-4 w-4" aria-hidden="true" />
                <span>Practice These 3 Next</span>
              </div>
              <div className="space-y-3">
                {rankings.coldest.map((d) => (
                  <DrillRankRow
                    key={d.drillId}
                    name={d.name}
                    makes={d.makes}
                    attempts={d.attempts}
                    pct={d.pct}
                    tone="cold"
                  />
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Accuracy Over Time Chart */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="mb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base sm:text-lg font-bold text-white">Accuracy Over Time</h2>
            {chartData.length >= 2 && (
              <button
                type="button"
                onClick={() => setShowDataTable((v) => !v)}
                aria-expanded={showDataTable}
                className="btn-tactile min-h-[36px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:text-white"
              >
                {showDataTable ? 'Hide table' : 'View data table'}
              </button>
            )}
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs font-medium">
            {[
              { key: 'grandTotal', label: 'All Shots', swatch: 'bg-[var(--chart-grand)]' },
              { key: 'jumpShots', label: 'Jump Shots', swatch: 'bg-[var(--chart-jump)]' },
              { key: 'threePoint', label: '3-Pointers', swatch: 'bg-[var(--chart-three)]' },
              ...(selectedBlockId !== 'none'
                ? [{ key: 'blockPct', label: selectedBlockName, swatch: 'bg-[var(--chart-mid)]' }]
                : []),
            ].map((item) => {
              const hidden = !!hiddenSeries[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => toggleSeries(item.key)}
                  aria-pressed={!hidden}
                  className={`btn-tactile inline-flex min-h-[36px] items-center gap-2 rounded-full border px-3 text-xs font-semibold ${
                    hidden
                      ? 'border-[var(--border-subtle)] bg-[var(--bg-well)]/50 text-[var(--text-muted)] line-through opacity-60'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)] hover:text-white'
                  }`}
                >
                  <span className={`h-2.5 w-2.5 rounded-full ${item.swatch}`} aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {chartData.length < 2 ? (
          <div className="flex h-52 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-well)] px-4 text-center">
            <p className="text-sm font-bold text-white">
              Save at least 2 workouts to see your progress graph
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Make sure you track both Made and Missed shots so we can calculate accuracy.
            </p>
          </div>
        ) : (
          <>
            <div
              className="h-64 w-full"
              role="img"
              aria-label={`Accuracy trend across ${chartData.length} workouts from ${chartData[0].fullDate} to ${chartData[chartData.length - 1].fullDate}`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="date"
                    stroke="var(--text-muted)"
                    fontSize={11}
                    tickLine={false}
                    axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    stroke="var(--text-muted)"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                      borderRadius: '14px',
                      fontSize: '12px',
                      color: 'var(--text-primary)',
                    }}
                    labelFormatter={(_, payload) => payload?.[0]?.payload?.fullDate ?? ''}
                    formatter={(value: number | string) => [`${value}%`]}
                  />
                  {!hiddenSeries.grandTotal && (
                    <Line
                      type="monotone"
                      dataKey="grandTotal"
                      name="All Shots"
                      stroke="var(--chart-grand)"
                      strokeWidth={3}
                      dot={{ r: 4, fill: 'var(--chart-grand)' }}
                      isAnimationActive={!reducedMotion}
                      connectNulls
                    />
                  )}
                  {!hiddenSeries.jumpShots && (
                    <Line
                      type="monotone"
                      dataKey="jumpShots"
                      name="Jump Shots"
                      stroke="var(--chart-jump)"
                      strokeWidth={2.5}
                      dot={{ r: 3.5, fill: 'var(--chart-jump)' }}
                      isAnimationActive={!reducedMotion}
                      connectNulls
                    />
                  )}
                  {!hiddenSeries.threePoint && (
                    <Line
                      type="monotone"
                      dataKey="threePoint"
                      name="3-Pointers"
                      stroke="var(--chart-three)"
                      strokeWidth={2.5}
                      strokeDasharray="5 4"
                      dot={{ r: 3.5, fill: 'var(--chart-three)' }}
                      isAnimationActive={!reducedMotion}
                      connectNulls
                    />
                  )}
                  {selectedBlockId !== 'none' && !hiddenSeries.blockPct && (
                    <Line
                      type="monotone"
                      dataKey="blockPct"
                      name={selectedBlockName}
                      stroke="var(--chart-mid)"
                      strokeWidth={2.5}
                      strokeDasharray="2 3"
                      dot={{ r: 3.5, fill: 'var(--chart-mid)' }}
                      isAnimationActive={!reducedMotion}
                      connectNulls
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className={showDataTable ? 'mt-4 overflow-x-auto rounded-2xl border border-[var(--border-subtle)]' : 'sr-only'}>
              <table className="w-full text-left text-xs tabular">
                <thead className="bg-[var(--bg-well)] text-[var(--text-muted)]">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Date</th>
                    <th className="px-3 py-2 font-semibold text-right">All</th>
                    <th className="px-3 py-2 font-semibold text-right">Jump</th>
                    <th className="px-3 py-2 font-semibold text-right">3PT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-secondary)]">
                  {chartData.map((row) => (
                    <tr key={row.fullDate}>
                      <td className="px-3 py-2 text-white font-semibold">{row.fullDate}</td>
                      <td className="px-3 py-2 text-right">{row.grandTotal !== null ? `${row.grandTotal}%` : '—'}</td>
                      <td className="px-3 py-2 text-right">{row.jumpShots !== null ? `${row.jumpShots}%` : '—'}</td>
                      <td className="px-3 py-2 text-right">{row.threePoint !== null ? `${row.threePoint}%` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Weekly Volume Bar Chart + Feel vs. Accuracy */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center gap-2 mb-1">
            <BarChart2 className="h-5 w-5 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 className="text-base sm:text-lg font-bold text-white">Weekly Volume</h2>
          </div>
          <p className="text-xs text-[var(--text-muted)] mb-4">
            Total shots made per week (last 8 weeks)
          </p>

          {!hasAnyWeeklyVolume ? (
            <div className="flex h-48 items-center justify-center rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-well)] px-4 text-center text-xs text-[var(--text-muted)]">
              Log workouts to watch your weekly volume stack up.
            </div>
          ) : (
            <>
              <div className="h-52 w-full" role="img" aria-label="Weekly shooting volume bar chart for the last 8 weeks">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyVolume} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="weekLabel"
                      stroke="var(--text-muted)"
                      fontSize={11}
                      tickLine={false}
                      axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                    />
                    <YAxis
                      stroke="var(--text-muted)"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      allowDecimals={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                      contentStyle={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-strong)',
                        borderRadius: '14px',
                        fontSize: '12px',
                        color: 'var(--text-primary)',
                      }}
                      labelFormatter={(_, payload) => {
                        const row = payload?.[0]?.payload;
                        return row ? `Week of ${row.weekStart} (${row.workouts} workout${row.workouts === 1 ? '' : 's'})` : '';
                      }}
                      formatter={(value: number | string) => [`${value} makes`, 'Made']}
                    />
                    <Bar
                      dataKey="makes"
                      fill="var(--chart-grand)"
                      radius={[8, 8, 2, 2]}
                      maxBarSize={36}
                      isAnimationActive={!reducedMotion}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <ul className="sr-only">
                {weeklyVolume.map((w) => (
                  <li key={w.weekStart}>
                    Week of {w.weekStart}: {w.makes} makes across {w.workouts} workouts
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center gap-2 mb-1">
            <Activity className="h-5 w-5 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 className="text-base sm:text-lg font-bold text-white">Feel vs. Accuracy</h2>
          </div>
          <p className="text-xs text-[var(--text-muted)] mb-4">
            How your body & mindset tags affect your shooting %
          </p>

          {moodInsights.length === 0 ? (
            <div className="flex h-48 items-center justify-center rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-well)] px-4 text-center text-xs text-[var(--text-muted)]">
              Tag how you felt at the bottom of your workouts (Hot, Locked In, Tired Legs) to unlock insights.
            </div>
          ) : (
            <div className="space-y-3">
              {moodInsights.map((m) => (
                <div key={m.tag} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-sm tabular">
                    <span className="font-semibold text-white">
                      {m.tag}{' '}
                      <span className="text-xs font-normal text-[var(--text-muted)]">
                        ({m.workouts} {m.workouts === 1 ? 'session' : 'sessions'})
                      </span>
                    </span>
                    <strong className="text-[var(--accent-primary)]">
                      {m.pct !== null ? `${Math.round(m.pct)}%` : `${m.makes} made`}
                    </strong>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-well)]">
                    <div
                      className="h-full rounded-full bball-surface"
                      style={{ width: `${Math.min(100, m.pct ?? 0)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
        </>
      )}
    </div>
  );
}

function PRTile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-3.5 tabular">
      <div className="text-xs font-semibold text-[var(--text-muted)]">{label}</div>
      <div className="mt-1 font-display text-3xl font-bold leading-none text-white">{value}</div>
      <div className="mt-1 text-xs text-[var(--text-muted)] truncate">{sub}</div>
    </div>
  );
}

function CourtNode({
  x,
  y,
  label,
  pct,
  compact = false,
  selected = false,
  onSelect,
}: {
  x: number;
  y: number;
  label: string;
  pct: number | null;
  compact?: boolean;
  selected?: boolean;
  onSelect: () => void;
}) {
  const fill =
    pct === null
      ? 'var(--bg-surface)'
      : pct >= 55
        ? 'rgba(34, 197, 94, 0.24)'
        : pct >= 40
          ? 'rgba(255, 107, 43, 0.24)'
          : 'rgba(244, 63, 94, 0.24)';
  const stroke = selected
    ? '#FFFFFF'
    : pct === null
      ? 'rgba(255,255,255,0.18)'
      : pct >= 55
        ? 'var(--make-solid)'
        : pct >= 40
          ? 'var(--accent-primary)'
          : 'var(--miss-solid)';
  const dash = selected
    ? undefined
    : pct === null
      ? undefined
      : pct >= 55
        ? undefined
        : pct >= 40
          ? '4 2'
          : '2 2';
  const tier = pct === null ? 'No data' : pct >= 55 ? 'Hot' : pct >= 40 ? 'Solid' : 'Practice';
  const w = compact ? 54 : 64;
  const h = 36;
  return (
    <g
      transform={`translate(${x - w / 2}, ${y - h / 2})`}
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={`${label}: ${pct === null ? 'No shots' : `${Math.round(pct)}% (${tier})`}`}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className="cursor-pointer outline-none"
    >
      <title>
        {label}: {pct === null ? 'No shots' : `${Math.round(pct)}% (${tier})`}
      </title>
      <rect
        width={w}
        height={h}
        rx="10"
        fill={fill}
        stroke={stroke}
        strokeWidth={selected ? '2.4' : '1.6'}
        strokeDasharray={dash}
      />
      <text
        x={w / 2}
        y="13.5"
        textAnchor="middle"
        fill="var(--text-secondary)"
        fontSize="9"
        fontWeight="600"
        fontFamily="Space Grotesk, sans-serif"
      >
        {label}
      </text>
      <text
        x={w / 2}
        y="28"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="11.5"
        fontWeight="800"
        fontFamily="Space Grotesk, sans-serif"
      >
        {pct === null ? '—' : `${Math.round(pct)}%`}
      </text>
    </g>
  );
}

function DrillRankRow({
  name,
  makes,
  attempts,
  pct,
  tone,
}: {
  name: string;
  makes: number;
  attempts: number;
  pct: number;
  tone: 'hot' | 'cold';
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-semibold text-white truncate">{name}</span>
        <span className="shrink-0 tabular">
          <span className="text-[var(--text-muted)] mr-2 text-xs">
            {makes}/{attempts}
          </span>
          <strong className={tone === 'hot' ? 'text-[var(--make-text)]' : 'text-[var(--miss-text)]'}>
            {Math.round(pct)}%
          </strong>
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-well)]">
        <div
          className={`h-full rounded-full ${
            tone === 'hot' ? 'bg-[var(--make-solid)]' : 'bg-[var(--miss-solid)]'
          }`}
          style={{ width: `${Math.min(100, pct)}%` }}
        />
      </div>
    </div>
  );
}

function DirectionRow({
  title,
  left,
  right,
  highlight = false,
}: {
  title: string;
  left: StatLine;
  right: StatLine;
  highlight?: boolean;
}) {
  const gap = left.pct !== null && right.pct !== null ? left.pct - right.pct : null;
  const edgeLabel =
    gap === null
      ? 'No shots yet'
      : Math.abs(gap) < 1
        ? 'Even'
        : gap > 0
          ? `Left is +${Math.round(gap)}% better`
          : `Right is +${Math.round(Math.abs(gap))}% better`;

  return (
    <div
      className={`rounded-2xl border p-4 ${
        highlight
          ? 'border-[var(--accent-primary)]/35 bg-[var(--bg-elevated)]'
          : 'border-[var(--border-subtle)] bg-[var(--bg-well)]'
      }`}
    >
      <div className="flex items-center justify-between gap-2 text-xs mb-2.5">
        <span className="font-bold text-white">{title}</span>
        <span className="whitespace-nowrap rounded-full bg-white/[0.08] px-2.5 py-0.5 text-xs font-bold text-[var(--accent-primary)] tabular">
          {edgeLabel}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 tabular">
        <div>
          <div className="flex items-baseline justify-between text-xs">
            <span className="text-[var(--text-muted)] font-semibold">Left</span>
            <span className="font-bold text-white">{formatPct(left.pct, 0)}</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/5">
            <div
              className="h-full rounded-full bg-[var(--chart-three)]"
              style={{ width: `${left.pct ?? 0}%` }}
            />
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">
            {left.makes} of {left.attempts}
          </div>
        </div>

        <div>
          <div className="flex items-baseline justify-between text-xs">
            <span className="text-[var(--text-muted)] font-semibold">Right</span>
            <span className="font-bold text-white">{formatPct(right.pct, 0)}</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/5">
            <div className="h-full rounded-full bball-surface" style={{ width: `${right.pct ?? 0}%` }} />
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">
            {right.makes} of {right.attempts}
          </div>
        </div>
      </div>
    </div>
  );
}
