import { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Hash,
  RotateCcw,
  Save,
  Touchpad,
  Undo2,
  X,
} from 'lucide-react';
import {
  calcPct,
  computeSessionSummary,
  drillDelta,
  findPreviousSession,
  formatDelta,
  formatPct,
} from '../lib/stats.ts';
import {
  MOOD_TAGS,
  type DrillLog,
  type InputMode,
  type MoodTag,
  type WorkoutSession,
  type WorkoutTemplate,
} from '../types.ts';

interface LoggerViewProps {
  draft: WorkoutSession;
  activeTemplate: WorkoutTemplate;
  templates: WorkoutTemplate[];
  sessions: WorkoutSession[];
  editingSessionId: string | null;
  onRecordMake: (drillId: string) => void;
  onRecordMiss: (drillId: string) => void;
  onUndoLastShot: (drillId: string, type: 'make' | 'miss') => void;
  onUpdateDrillLog: (drillId: string, updater: (prev: DrillLog) => DrillLog) => void;
  onDateChange: (date: string) => void;
  onMakesOnlyChange: (makesOnly: boolean) => void;
  onToggleMood: (tag: MoodTag) => void;
  onNotesChange: (notes: string) => void;
  onSwitchTemplate: (templateId: string) => void;
  onResetDraft: () => void;
  onSaveSession: () => { ok: boolean; error?: string };
}

function getGoalMessage(pct: number, makes: number): string {
  if (makes === 0) return 'Tap "Made It" or "Missed" as you shoot';
  if (pct >= 100) return 'Goal complete! Amazing work!';
  if (pct >= 75) return 'Almost there — finish strong!';
  if (pct >= 50) return 'Halfway there — keep going!';
  return 'Great start — find your rhythm!';
}

export function LoggerView({
  draft,
  activeTemplate,
  templates,
  sessions,
  editingSessionId,
  onRecordMake,
  onRecordMiss,
  onUndoLastShot,
  onUpdateDrillLog,
  onDateChange,
  onMakesOnlyChange,
  onToggleMood,
  onNotesChange,
  onSwitchTemplate,
  onResetDraft,
  onSaveSession,
}: LoggerViewProps) {
  const [inputMode, setInputMode] = useState<InputMode>('tap');
  const [collapsedBlocks, setCollapsedBlocks] = useState<Record<string, boolean>>({});
  const [saveFeedback, setSaveFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(
    null,
  );
  const [confirmReset, setConfirmReset] = useState(false);

  const summary = useMemo(
    () => computeSessionSummary(draft, activeTemplate),
    [draft, activeTemplate],
  );

  const previousSession = useMemo(
    () => findPreviousSession(sessions, draft.date, editingSessionId ?? undefined),
    [sessions, draft.date, editingSessionId],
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
      setSaveFeedback({ type: 'err', msg: res.error ?? 'Log at least one shot first.' });
      setTimeout(() => setSaveFeedback(null), 3200);
    }
  };

  const toggleBlock = (blockId: string) => {
    setCollapsedBlocks((prev) => ({ ...prev, [blockId]: !prev[blockId] }));
  };

  return (
    <div className="space-y-5 pb-44 lg:pb-28">
      {/* Big, Friendly Today Goal Card */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-[0_12px_40px_rgba(0,0,0,0.28)]">
        {/* Top Row: Date + Simple Mode Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <label
              htmlFor="session-date"
              className="flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 min-h-[42px] text-sm font-semibold text-white focus-within:border-[var(--accent-primary)]"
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
                className="min-h-[42px] max-w-[160px] truncate rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 text-sm font-semibold text-white outline-none"
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="How to enter shots"
              className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] p-1"
            >
              <button
                type="button"
                onClick={() => setInputMode('tap')}
                aria-pressed={inputMode === 'tap'}
                className={`btn-tactile flex items-center gap-1.5 rounded-full px-3 min-h-[36px] text-xs font-bold ${
                  inputMode === 'tap'
                    ? 'bg-white text-[#0E0F13]'
                    : 'text-[var(--text-muted)] hover:text-white'
                }`}
              >
                <Touchpad className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tap</span>
              </button>
              <button
                type="button"
                onClick={() => setInputMode('numeric')}
                aria-pressed={inputMode === 'numeric'}
                className={`btn-tactile flex items-center gap-1.5 rounded-full px-3 min-h-[36px] text-xs font-bold ${
                  inputMode === 'numeric'
                    ? 'bg-white text-[#0E0F13]'
                    : 'text-[var(--text-muted)] hover:text-white'
                }`}
              >
                <Hash className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Type</span>
              </button>
            </div>

            {confirmReset ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onResetDraft();
                    setConfirmReset(false);
                  }}
                  className="btn-tactile min-h-[38px] rounded-full bg-[var(--miss-solid)] px-3 text-xs font-bold text-white"
                >
                  Clear All
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  aria-label="Cancel clear"
                  className="btn-tactile flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => (editingSessionId ? onResetDraft() : setConfirmReset(true))}
                title={editingSessionId ? 'Cancel edit' : 'Start over'}
                aria-label={editingSessionId ? 'Cancel edit' : 'Start over'}
                className="btn-tactile flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-muted)] hover:text-white"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Big Clear Goal Display */}
        <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[var(--text-secondary)]">
              {editingSessionId ? 'Editing a past workout' : getGoalMessage(progressPct, summary.grandTotal.makes)}
            </p>
            <div className="mt-1.5 flex items-baseline gap-2.5 tabular">
              <span className="text-5xl sm:text-6xl font-extrabold tracking-tight text-white">
                {summary.grandTotal.makes}
              </span>
              <span className="text-lg font-semibold text-[var(--text-muted)]">
                of {summary.grandTotal.targetMakes} made
              </span>
            </div>
          </div>

          {!draft.makesOnly && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-4 py-2.5 text-right tabular">
              <div className="text-xs font-semibold text-[var(--text-muted)]">Overall Accuracy</div>
              <div className="text-2xl font-extrabold text-[var(--accent-primary)]">
                {formatPct(summary.grandTotal.pct)}
              </div>
            </div>
          )}
        </div>

        {/* Thick, Candy-Smooth Progress Bar */}
        <div
          className="mt-4 h-3.5 w-full overflow-hidden rounded-full bg-[var(--bg-well)] p-0.5 ring-1 ring-inset ring-white/5"
          role="progressbar"
          aria-valuenow={Math.round(progressPct)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Daily shooting goal progress"
        >
          <div
            className={`progress-fill h-full rounded-full ${
              progressPct >= 100
                ? 'bg-[var(--make-solid)]'
                : 'bg-gradient-to-r from-[#FF6B2B] to-[#FF9457]'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* 3 Plain-English Summary Chips */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <SimplePill
            label="Mid-Range"
            stat={summary.midRange}
            makesOnly={draft.makesOnly}
            color="text-[#F59E0B]"
          />
          <SimplePill
            label="3-Pointers"
            stat={summary.threePoint}
            makesOnly={draft.makesOnly}
            color="text-[#38BDF8]"
          />
          <SimplePill
            label="All Jumps"
            stat={summary.jumpShots}
            makesOnly={draft.makesOnly}
            color="text-[var(--make-text)]"
          />
        </div>

        {/* Simple Makes-Only Option */}
        <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs">
          <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={draft.makesOnly}
              onChange={(e) => onMakesOnlyChange(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-primary)] rounded"
            />
            <span>Just count makes (skip misses)</span>
          </label>
          {previousSession && !draft.makesOnly && (
            <span className="text-[var(--text-muted)]">Arrows compare to last time</span>
          )}
        </div>
      </section>

      {/* Drill Sections */}
      <div className="space-y-4">
        {activeTemplate.blocks.map((block) => {
          const blockStat = summary.byBlock[block.id];
          const isCollapsed = !!collapsedBlocks[block.id];
          const blockDone = blockStat.targetMakes > 0 && blockStat.makes >= blockStat.targetMakes;

          return (
            <section
              key={block.id}
              className="overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
            >
              <button
                type="button"
                onClick={() => toggleBlock(block.id)}
                aria-expanded={!isCollapsed}
                className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-white/[0.02] transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                      blockDone
                        ? 'bg-[var(--make-solid)] text-[#0E0F13]'
                        : 'bg-[var(--bg-elevated)] text-[var(--accent-primary)]'
                    }`}
                    aria-hidden="true"
                  >
                    {blockDone ? (
                      <Check className="h-4 w-4" strokeWidth={3} />
                    ) : (
                      <span className="h-2.5 w-2.5 rounded-full bg-current" />
                    )}
                  </span>
                  <h2 className="text-base sm:text-lg font-bold text-white truncate">
                    {block.name}
                  </h2>
                </div>

                <div className="flex items-center gap-2.5 shrink-0 tabular">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      blockDone
                        ? 'bg-[var(--make-bg)] text-[var(--make-text)]'
                        : 'bg-[var(--bg-well)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {blockStat.makes} / {blockStat.targetMakes}
                    {!draft.makesOnly && blockStat.attempts > 0
                      ? ` · ${formatPct(blockStat.pct, 0)}`
                      : ''}
                  </span>
                  {isCollapsed ? (
                    <ChevronDown className="h-5 w-5 text-[var(--text-muted)]" aria-hidden="true" />
                  ) : (
                    <ChevronUp className="h-5 w-5 text-[var(--text-muted)]" aria-hidden="true" />
                  )}
                </div>
              </button>

              {!isCollapsed && (
                <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
                  {block.drills.map((drill) => {
                    const log: DrillLog = draft.drills[drill.id] ?? {
                      drillId: drill.id,
                      makes: 0,
                      attempts: draft.makesOnly ? null : 0,
                      targetMakes: drill.targetMakes,
                    };
                    const pct = draft.makesOnly ? null : calcPct(log.makes, log.attempts);
                    const delta = drillDelta(
                      log,
                      previousSession?.drills[drill.id],
                      draft.makesOnly,
                      previousSession?.makesOnly ?? true,
                    );
                    const hitTarget = log.makes >= log.targetMakes;
                    const misses = Math.max(0, (log.attempts ?? 0) - log.makes);
                    const drillPct = Math.min(100, (log.makes / Math.max(1, log.targetMakes)) * 100);

                    return (
                      <div
                        key={drill.id}
                        className={`p-4 sm:p-5 transition-colors ${
                          hitTarget ? 'bg-[var(--make-solid)]/[0.04]' : ''
                        }`}
                      >
                        {/* Drill Title & Progress */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="text-base font-bold leading-snug text-white">
                              {drill.name}
                            </h3>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold tabular">
                              <span
                                className={
                                  hitTarget ? 'text-[var(--make-text)]' : 'text-[var(--text-muted)]'
                                }
                              >
                                {hitTarget
                                  ? `Done! ${log.makes} of ${log.targetMakes} made`
                                  : `${log.makes} of ${log.targetMakes} made`}
                              </span>

                              {drill.editableTarget && (
                                <div className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-well)] p-0.5 border border-[var(--border-subtle)]">
                                  <span className="px-1.5 text-[11px] text-[var(--text-muted)]">
                                    Goal:
                                  </span>
                                  {[5, 30].map((preset) => (
                                    <button
                                      key={preset}
                                      type="button"
                                      onClick={() =>
                                        onUpdateDrillLog(drill.id, (cur) => ({
                                          ...cur,
                                          targetMakes: preset,
                                        }))
                                      }
                                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                        log.targetMakes === preset
                                          ? 'bg-[var(--accent-primary)] text-[var(--accent-on-primary)]'
                                          : 'text-[var(--text-secondary)] hover:text-white'
                                      }`}
                                    >
                                      {preset}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Right: Accuracy + Easy Up/Down Arrow */}
                          <div className="flex items-center gap-2 shrink-0 tabular">
                            {delta !== null && (
                              <span
                                className={`whitespace-nowrap shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                                  delta >= 0
                                    ? 'bg-[var(--make-bg)] text-[var(--make-text)]'
                                    : 'bg-[var(--miss-bg)] text-[var(--miss-text)]'
                                }`}
                              >
                                {delta >= 0 ? '↑' : '↓'} {formatDelta(delta)}
                              </span>
                            )}
                            {!draft.makesOnly && pct !== null && (
                              <span className="whitespace-nowrap shrink-0 text-base font-extrabold text-white">
                                {Math.round(pct)}%
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Mini Visual Progress Bar per Drill */}
                        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-well)]">
                          <div
                            className={`progress-fill h-full rounded-full ${
                              hitTarget ? 'bg-[var(--make-solid)]' : 'bg-[var(--accent-primary)]'
                            }`}
                            style={{ width: `${drillPct}%` }}
                          />
                        </div>

                        {/* Big, Toddler-Proof Buttons or Number Boxes */}
                        {inputMode === 'tap' ? (
                          <div className="mt-3.5 flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => onRecordMake(drill.id)}
                              className="btn-tactile flex-1 min-h-[54px] flex items-center justify-between rounded-2xl border border-[var(--make-border)] bg-[var(--make-bg)] px-4 text-sm sm:text-base font-bold text-white hover:bg-[var(--make-solid)]/25"
                            >
                              <span className="flex items-center gap-2">
                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--make-solid)] text-[#0E0F13]">
                                  <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
                                </span>
                                <span>Made It</span>
                              </span>
                              <span className="rounded-xl bg-black/30 px-2.5 py-0.5 text-base font-extrabold text-[var(--make-text)] tabular">
                                {log.makes}
                              </span>
                            </button>

                            {!draft.makesOnly && (
                              <button
                                type="button"
                                onClick={() => onRecordMiss(drill.id)}
                                className="btn-tactile flex-1 min-h-[54px] flex items-center justify-between rounded-2xl border border-[var(--miss-border)] bg-[var(--miss-bg)] px-4 text-sm sm:text-base font-bold text-white hover:bg-[var(--miss-solid)]/25"
                              >
                                <span className="flex items-center gap-2">
                                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--miss-solid)] text-white">
                                    <X className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
                                  </span>
                                  <span>Missed</span>
                                </span>
                                <span className="rounded-xl bg-black/30 px-2.5 py-0.5 text-base font-extrabold text-[var(--miss-text)] tabular">
                                  {misses}
                                </span>
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={log.makes === 0 && (log.attempts ?? 0) === 0}
                              onClick={() =>
                                onUndoLastShot(drill.id, misses > 0 ? 'miss' : 'make')
                              }
                              aria-label={`Undo last shot for ${drill.name}`}
                              title="Undo"
                              className="btn-tactile flex h-[54px] w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)] disabled:opacity-30 hover:text-white"
                            >
                              <Undo2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <NumericDrillInputs
                            drillName={drill.name}
                            makes={log.makes}
                            attempts={log.attempts}
                            makesOnly={draft.makesOnly}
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
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* How Did It Feel? */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white">How did today feel?</h2>
          <p className="text-xs text-[var(--text-muted)]">Optional — tap any that match</p>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="How today felt">
          {MOOD_TAGS.map((tag) => {
            const active = draft.moodTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => onToggleMood(tag)}
                aria-pressed={active}
                className={`btn-tactile min-h-[42px] rounded-full border px-4 text-sm font-semibold ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-on-primary)]'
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
          placeholder="Write any quick notes about your shooting today..."
          aria-label="Workout notes"
          className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-4 text-sm text-white placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent-primary)]"
        />
      </section>

      {/* Friendly Toast */}
      {saveFeedback && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-44 lg:bottom-24 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full border px-5 py-2.5 text-sm font-bold shadow-2xl ${
            saveFeedback.type === 'ok'
              ? 'border-[var(--make-border)] bg-[#0F2417] text-[var(--make-text)]'
              : 'border-[var(--miss-border)] bg-[#291016] text-[var(--miss-text)]'
          }`}
        >
          {saveFeedback.msg}
        </div>
      )}

      {/* Clean Floating Save Bar */}
      <div className="fixed bottom-[76px] lg:bottom-4 left-0 right-0 z-30 px-4 sm:px-6 pointer-events-none">
        <div className="pointer-events-auto mx-auto flex max-w-4xl items-center justify-between gap-3 rounded-full border border-[var(--border-strong)] bg-[#171920]/95 p-2 pl-5 shadow-[0_14px_40px_rgba(0,0,0,0.65)] backdrop-blur-xl">
          <div className="min-w-0 tabular">
            <div className="text-sm sm:text-base font-extrabold text-white truncate">
              {summary.grandTotal.makes} / {summary.grandTotal.targetMakes} made
            </div>
            {!draft.makesOnly && summary.grandTotal.attempts > 0 && (
              <div className="text-xs font-semibold text-[var(--text-muted)]">
                {formatPct(summary.grandTotal.pct, 0)} accuracy
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleSave}
            className="btn-tactile flex min-h-[48px] shrink-0 items-center gap-2 rounded-full bg-[var(--accent-primary)] px-6 text-sm font-extrabold text-[var(--accent-on-primary)] shadow-[0_6px_24px_rgba(255,107,43,0.4)] hover:bg-[var(--accent-primary-hover)]"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{editingSessionId ? 'Update' : 'Save Workout'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function SimplePill({
  label,
  stat,
  makesOnly,
  color,
}: {
  label: string;
  stat: { makes: number; attempts: number; pct: number | null };
  makesOnly: boolean;
  color: string;
}) {
  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 py-2.5 text-center tabular">
      <div className="text-[11px] font-semibold text-[var(--text-muted)] truncate">{label}</div>
      <div className={`mt-0.5 text-base sm:text-lg font-extrabold ${color}`}>
        {makesOnly ? stat.makes : formatPct(stat.pct, 0)}
      </div>
      <div className="text-[11px] text-[var(--text-muted)]">
        {makesOnly ? 'made' : `${stat.makes}/${stat.attempts}`}
      </div>
    </div>
  );
}

function NumericDrillInputs({
  drillName,
  makes,
  attempts,
  makesOnly,
  onChangeMakes,
  onChangeAttempts,
}: {
  drillName: string;
  makes: number;
  attempts: number | null;
  makesOnly: boolean;
  onChangeMakes: (val: number) => void;
  onChangeAttempts: (val: number) => void;
}) {
  const [rawAttempts, setRawAttempts] = useState<string | null>(null);
  const displayAttempts =
    rawAttempts !== null ? rawAttempts : attempts === null || attempts === 0 ? '' : String(attempts);
  const parsedDraft = rawAttempts !== null && rawAttempts !== '' ? parseInt(rawAttempts, 10) : null;
  const belowMakes = parsedDraft !== null && !Number.isNaN(parsedDraft) && parsedDraft < makes;

  return (
    <div className="mt-3.5">
      <div className="grid grid-cols-2 gap-3 sm:max-w-xs">
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-[var(--make-text)]">
            Shots Made
          </span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            aria-label={`${drillName} shots made`}
            value={makes === 0 ? '' : makes}
            placeholder="0"
            onChange={(e) => {
              const val = e.target.value === '' ? 0 : parseInt(e.target.value, 10);
              onChangeMakes(Number.isNaN(val) ? 0 : Math.max(0, val));
            }}
            className="min-h-[50px] w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-4 text-base font-bold text-white tabular outline-none focus:border-[var(--accent-primary)]"
          />
        </label>

        {!makesOnly && (
          <label className="block">
            <span className="mb-1.5 block text-xs font-bold text-[var(--text-secondary)]">
              Total Shots
            </span>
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
              className={`min-h-[50px] w-full rounded-2xl border bg-[var(--bg-well)] px-4 text-base font-bold text-white tabular outline-none ${
                belowMakes
                  ? 'border-[var(--miss-solid)]'
                  : 'border-[var(--border-subtle)] focus:border-[var(--accent-primary)]'
              }`}
            />
          </label>
        )}
      </div>
      {belowMakes && (
        <p className="mt-1.5 text-xs font-medium text-[var(--miss-text)]">
          Total shots must be at least {makes}.
        </p>
      )}
    </div>
  );
}
