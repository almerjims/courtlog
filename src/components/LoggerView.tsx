import { useMemo, useState } from 'react';
import { Calendar, ChevronRight, Pause, Play, RotateCcw, Save, Square, Trash2, X } from 'lucide-react';
import { computeSessionSummary, formatClock, formatPct, formatTimeOfDay } from '../lib/stats.ts';
import type { WorkoutSession, WorkoutTemplate, WorkoutTimerState } from '../types.ts';

interface LoggerViewProps {
  draft: WorkoutSession;
  activeTemplate: WorkoutTemplate;
  templates: WorkoutTemplate[];
  editingSessionId: string | null;
  timer: WorkoutTimerState;
  elapsedSeconds: number;
  onStartTimer: () => void;
  onPauseTimer: () => void;
  onResumeTimer: () => void;
  onResetTimer: () => void;
  onDateChange: (date: string) => void;
  onMakesOnlyChange: (makesOnly: boolean) => void;
  onSwitchTemplate: (templateId: string) => void;
  onResetDraft: () => void;
  onSaveSession: () => { ok: boolean; error?: string };
  onOpenWorkouts: (pickFirst?: boolean) => void;
  onPickRoutine: (templateId: string) => void;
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
  editingSessionId,
  timer,
  elapsedSeconds,
  onStartTimer: _onStartTimer,
  onPauseTimer,
  onResumeTimer,
  onResetTimer: _onResetTimer,
  onDateChange,
  onMakesOnlyChange,
  onSwitchTemplate,
  onResetDraft,
  onSaveSession,
  onOpenWorkouts,
  onPickRoutine,
}: LoggerViewProps) {
  const [saveFeedback, setSaveFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(
    null,
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const summary = useMemo(
    () => computeSessionSummary(draft, activeTemplate),
    [draft, activeTemplate],
  );

  const progressPct =
    summary.grandTotal.targetMakes > 0
      ? Math.min(100, (summary.grandTotal.makes / summary.grandTotal.targetMakes) * 100)
      : 0;

  const handleSave = () => {
    const res = onSaveSession();
    if (res.ok) {
      setSaveFeedback({
        type: 'ok',
        msg: editingSessionId ? 'Workout updated!' : 'Workout saved!',
      });
      setTimeout(() => setSaveFeedback(null), 2800);
    } else {
      setSaveFeedback({ type: 'err', msg: res.error ?? 'Enter at least one shot first.' });
      setTimeout(() => setSaveFeedback(null), 3200);
    }
  };

  return (
    <div className="space-y-5 pb-36 lg:pb-16">
      {/* Minimalist Today Overview Card */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <label
              htmlFor="session-date"
              className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 min-h-[42px] text-sm font-semibold text-white focus-within:border-[var(--accent-primary)]"
            >
              <Calendar className="h-4 w-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
              <input
                id="session-date"
                type="date"
                value={draft.date}
                onChange={(e) => onDateChange(e.target.value)}
                aria-label="Workout date"
                className="bg-transparent text-sm font-semibold text-white outline-none tabular"
              />
            </label>

            {templates.length > 1 && !editingSessionId && (
              <select
                aria-label="Choose routine"
                value={activeTemplate.id}
                onChange={(e) => onSwitchTemplate(e.target.value)}
                className="min-h-[42px] max-w-[160px] truncate rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 text-sm font-semibold text-white outline-none"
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
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onResetDraft();
                  setConfirmReset(false);
                }}
                className="btn-tactile min-h-[38px] rounded-xl border border-[var(--miss-border)] bg-[var(--miss-bg)] px-3 text-xs font-semibold text-[var(--miss-text)]"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                aria-label="Cancel clear"
                className="btn-tactile flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)]"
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
              className="btn-tactile flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-white"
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
            className={`progress-fill h-full rounded-full ${
              progressPct >= 100 ? 'bg-[var(--make-solid)]' : 'bball-surface'
            }`}
            style={{ width: `${progressPct}%` }}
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
                onClick={() => onOpenWorkouts(true)}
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
                        : 'bg-[#F59E0B]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="font-display text-3xl font-bold tracking-wider text-white tabular">
                    {formatClock(elapsedSeconds)}
                  </span>
                  <span className="rounded-full bg-white/5 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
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
                    className="btn-tactile flex-1 min-h-[46px] flex items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-sm font-bold text-white hover:border-[#F59E0B]"
                  >
                    <Pause className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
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
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[var(--text-muted)]">Discard this workout?</span>
                    <button
                      type="button"
                      onClick={() => {
                        onResetDraft();
                        setConfirmDiscard(false);
                      }}
                      className="btn-tactile min-h-[34px] rounded-full bg-[var(--miss-solid)] px-3.5 text-xs font-bold text-white"
                    >
                      Yes, Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDiscard(false)}
                      className="btn-tactile min-h-[34px] rounded-full border border-[var(--border-subtle)] px-3 text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDiscard(true)}
                    className="btn-tactile inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-[var(--miss-text)] hover:bg-[var(--miss-bg)]"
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
              className="btn-tactile bball-surface flex-1 min-h-[48px] flex items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold"
            >
              <span>Edit Shots</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="btn-tactile min-h-[48px] flex items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-well)] px-5 text-sm font-bold text-white"
            >
              <Save className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>Update</span>
            </button>
          </div>
        )}

        <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-secondary)]">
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

      {/* Active Workout Breakdown OR All Routines (never locked to one routine) */}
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
              className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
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
              className="text-xs font-semibold text-[var(--accent-primary)] hover:underline"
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

      {saveFeedback && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-24 lg:bottom-8 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full border px-5 py-2.5 text-xs font-bold shadow-2xl ${
            saveFeedback.type === 'ok'
              ? 'border-[var(--make-border)] bg-[#0F2417] text-[var(--make-text)]'
              : 'border-[var(--miss-border)] bg-[#291016] text-[var(--miss-text)]'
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
      <div className="text-[11px] font-medium text-[var(--text-muted)] truncate">{label}</div>
      <div className="mt-0.5 text-base sm:text-lg font-bold text-white">
        {makesOnly ? stat.makes : formatPct(stat.pct, 0)}
      </div>
      <div className="text-[11px] text-[var(--text-muted)]">
        {makesOnly ? 'made' : `${stat.makes}/${stat.attempts}`}
      </div>
    </div>
  );
}
