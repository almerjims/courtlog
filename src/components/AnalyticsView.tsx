import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  BarChart2,
  Camera,
  Flame,
  Snowflake,
  TrendingUp,
  Trophy,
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
import type { StatLine, WorkoutSession, WorkoutTemplate, WorkoutTimerState } from '../types.ts';

interface AnalyticsViewProps {
  sessions: WorkoutSession[];
  activeTemplate: WorkoutTemplate;
  templates: WorkoutTemplate[];
  subTab: 'stats' | 'form';
  onSubTabChange: (tab: 'stats' | 'form') => void;
  returnToWorkout?: () => void;
  timer?: WorkoutTimerState;
  elapsedSeconds?: number;
  onPauseTimer?: () => void;
  onResumeTimer?: () => void;
}

type RangeKey = '7d' | '30d' | 'all';

export function AnalyticsView({
  sessions,
  activeTemplate,
  templates,
  subTab,
  onSubTabChange,
  returnToWorkout,
  timer,
  elapsedSeconds,
  onPauseTimer,
  onResumeTimer,
}: AnalyticsViewProps) {
  const [range, setRange] = useState<RangeKey>('30d');
  const [routineFilter, setRoutineFilter] = useState<string>('all');
  const [selectedBlockId, setSelectedBlockId] = useState<string>('none');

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

  const selectedBlockName =
    filterTemplate.blocks.find((b) => b.id === selectedBlockId)?.name ?? '';

  return (
    <div className="space-y-5 pb-32 lg:pb-12">
      {/* Sub-Tab Switcher: Shooting Stats | Form Check */}
      <div
        role="tablist"
        aria-label="Stats sections"
        className="grid grid-cols-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'stats'}
          onClick={() => onSubTabChange('stats')}
          className={`btn-tactile flex min-h-[42px] items-center justify-center gap-2 rounded-full text-xs sm:text-sm font-bold ${
            subTab === 'stats'
              ? 'bg-white text-[#0E0F13]'
              : 'text-[var(--text-secondary)] hover:text-white'
          }`}
        >
          <TrendingUp className="h-4 w-4" aria-hidden="true" />
          <span>Shooting Stats</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'form'}
          onClick={() => onSubTabChange('form')}
          className={`btn-tactile flex min-h-[42px] items-center justify-center gap-2 rounded-full text-xs sm:text-sm font-bold ${
            subTab === 'form'
              ? 'bball-surface'
              : 'text-[var(--text-secondary)] hover:text-white'
          }`}
        >
          <Camera className="h-4 w-4" aria-hidden="true" />
          <span>Form Check</span>
        </button>
      </div>

      {subTab === 'form' ? (
        <FormCheckView
          returnToWorkout={returnToWorkout}
          timer={timer}
          elapsedSeconds={elapsedSeconds}
          onPauseTimer={onPauseTimer}
          onResumeTimer={onResumeTimer}
        />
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
                className={`btn-tactile min-h-[36px] rounded-full px-3.5 text-xs font-bold ${
                  range === key
                    ? 'bg-white text-[#0E0F13]'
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
              className="min-h-[40px] max-w-[170px] truncate rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 text-xs font-semibold text-white outline-none"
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
            className="min-h-[40px] max-w-[180px] truncate rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 text-xs font-semibold text-white outline-none"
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

      {/* Court Map + Left vs Right Side */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <h2 className="text-base sm:text-lg font-bold text-white">Where You Shoot Best</h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Green = hot spot (55%+) · Orange = solid · Red = practice more
          </p>

          <div className="mt-4 relative mx-auto w-full max-w-[420px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-3">
            <svg viewBox="0 0 360 230" className="w-full h-auto" role="img" aria-label="Basketball court map showing your accuracy at each spot">
              <rect x="8" y="8" width="344" height="214" rx="12" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="1.5" />
              <rect x="128" y="8" width="104" height="108" fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
              <circle cx="180" cy="116" r="34" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
              <line x1="160" y1="24" x2="200" y2="24" stroke="rgba(255,255,255,0.3)" strokeWidth="2.5" />
              <circle cx="180" cy="34" r="7" fill="none" stroke="#FF6B2B" strokeWidth="2.2" />
              <path
                d="M36 8 V74 C36 154 100 198 180 198 C260 198 324 154 324 74 V8"
                fill="none"
                stroke="rgba(255,255,255,0.16)"
                strokeWidth="1.5"
              />

              <CourtNode x={96} y={96} label="Left Mid" pct={split.midLeft.pct} />
              <CourtNode x={264} y={96} label="Right Mid" pct={split.midRight.pct} />

              <CourtNode x={28} y={44} label="L Corner" pct={spotStats['3pt-left-corner'].pct} compact />
              <CourtNode x={60} y={162} label="L Wing" pct={spotStats['3pt-left-wing'].pct} />
              <CourtNode x={180} y={200} label="Top 3" pct={spotStats['3pt-top-of-key'].pct} />
              <CourtNode x={300} y={162} label="R Wing" pct={spotStats['3pt-right-wing'].pct} />
              <CourtNode x={332} y={44} label="R Corner" pct={spotStats['3pt-right-corner'].pct} compact />
            </svg>
          </div>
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
          <h2 className="text-base sm:text-lg font-bold text-white">Accuracy Over Time</h2>
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs font-medium text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#FF6B2B]" aria-hidden="true" />
              All Shots
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#22C55E]" aria-hidden="true" />
              Jump Shots
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#38BDF8]" aria-hidden="true" />
              3-Pointers
            </span>
            {selectedBlockId !== 'none' && (
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" aria-hidden="true" />
                {selectedBlockName}
              </span>
            )}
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
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke="#8B91A3"
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: 'rgba(255,255,255,0.08)' }}
                />
                <YAxis
                  domain={[0, 100]}
                  stroke="#8B91A3"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#171920',
                    borderColor: 'rgba(255,255,255,0.15)',
                    borderRadius: '14px',
                    fontSize: '12px',
                    color: '#F7F8FA',
                  }}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.fullDate ?? ''}
                  formatter={(value: number | string) => [`${value}%`]}
                />
                <Line
                  type="monotone"
                  dataKey="grandTotal"
                  name="All Shots"
                  stroke="#FF6B2B"
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#FF6B2B' }}
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="jumpShots"
                  name="Jump Shots"
                  stroke="#22C55E"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#22C55E' }}
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="threePoint"
                  name="3-Pointers"
                  stroke="#38BDF8"
                  strokeWidth={2.5}
                  strokeDasharray="5 4"
                  dot={{ r: 3.5, fill: '#38BDF8' }}
                  connectNulls
                />
                {selectedBlockId !== 'none' && (
                  <Line
                    type="monotone"
                    dataKey="blockPct"
                    name={selectedBlockName}
                    stroke="#F59E0B"
                    strokeWidth={2.5}
                    strokeDasharray="2 3"
                    dot={{ r: 3.5, fill: '#F59E0B' }}
                    connectNulls
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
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
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyVolume} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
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
                      return row ? `Week of ${row.weekStart} (${row.workouts} workout${row.workouts === 1 ? '' : 's'})` : '';
                    }}
                    formatter={(value: number | string) => [`${value} makes`, 'Made']}
                  />
                  <Bar dataKey="makes" fill="#FF6B2B" radius={[8, 8, 2, 2]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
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
      <div className="text-[11px] font-semibold text-[var(--text-muted)]">{label}</div>
      <div className="mt-1 font-display text-3xl font-bold leading-none text-white">{value}</div>
      <div className="mt-1 text-[11px] text-[var(--text-muted)] truncate">{sub}</div>
    </div>
  );
}

function CourtNode({
  x,
  y,
  label,
  pct,
  compact = false,
}: {
  x: number;
  y: number;
  label: string;
  pct: number | null;
  compact?: boolean;
}) {
  const fill =
    pct === null
      ? '#171920'
      : pct >= 55
        ? 'rgba(34, 197, 94, 0.24)'
        : pct >= 40
          ? 'rgba(255, 107, 43, 0.24)'
          : 'rgba(244, 63, 94, 0.24)';
  const stroke =
    pct === null
      ? 'rgba(255,255,255,0.18)'
      : pct >= 55
        ? '#22C55E'
        : pct >= 40
          ? '#FF6B2B'
          : '#F43F5E';
  const w = compact ? 48 : 56;
  const h = 32;
  return (
    <g transform={`translate(${x - w / 2}, ${y - h / 2})`}>
      <rect width={w} height={h} rx="10" fill={fill} stroke={stroke} strokeWidth="1.4" />
      <text
        x={w / 2}
        y="12.5"
        textAnchor="middle"
        fill="#C4C8D4"
        fontSize="7.5"
        fontWeight="600"
        fontFamily="Space Grotesk, sans-serif"
      >
        {label}
      </text>
      <text
        x={w / 2}
        y="25"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="10.5"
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
        <span className="whitespace-nowrap rounded-full bg-white/[0.08] px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent-primary)] tabular">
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
            <div className="h-full rounded-full bg-[#38BDF8]" style={{ width: `${left.pct ?? 0}%` }} />
          </div>
          <div className="mt-1 text-[11px] text-[var(--text-muted)]">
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
          <div className="mt-1 text-[11px] text-[var(--text-muted)]">
            {right.makes} of {right.attempts}
          </div>
        </div>
      </div>
    </div>
  );
}
