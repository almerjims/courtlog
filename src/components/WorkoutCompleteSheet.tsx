import { useEffect, useRef, useState } from 'react';
import { Clock, Flame, Share2, Trophy, X } from './AppIcons.tsx';
import { shareWorkoutCardPNG } from '../lib/shareCard.ts';
import {
  computeSessionSummary,
  formatDelta,
  formatDurationShort,
  formatPct,
} from '../lib/stats.ts';
import type { WorkoutSession, WorkoutTemplate } from '../types.ts';

interface WorkoutCompleteSheetProps {
  session: WorkoutSession;
  template: WorkoutTemplate;
  previous: WorkoutSession | null;
  prevTemplate: WorkoutTemplate | null;
  newPRs: string[];
  streakDays: number;
  onClose: () => void;
}

export function WorkoutCompleteSheet({
  session,
  template,
  previous,
  prevTemplate,
  newPRs,
  streakDays,
  onClose,
}: WorkoutCompleteSheetProps) {
  const [sharing, setSharing] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    triggerRef.current = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    dialog?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialog) {
        const focusables = dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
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
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.requestAnimationFrame(() => triggerRef.current?.focus());
    };
  }, [onClose]);

  const summary = computeSessionSummary(session, template);
  const prevSummary =
    previous && prevTemplate ? computeSessionSummary(previous, prevTemplate) : null;
  const grandDelta =
    summary.grandTotal.pct !== null && prevSummary?.grandTotal.pct != null
      ? summary.grandTotal.pct - prevSummary.grandTotal.pct
      : null;

  const handleShare = async () => {
    setSharing(true);
    try {
      await shareWorkoutCardPNG(session, template, previous, streakDays, prevTemplate);
    } finally {
      setSharing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="workout-complete-title"
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="sheet-enter max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] shadow-2xl outline-none space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="workout-complete-title"
              className="font-display text-2xl font-bold uppercase tracking-wide text-white"
            >
              Workout Logged
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)] tabular">
              {session.templateName} · {session.date}
              {session.durationSeconds && session.durationSeconds > 0
                ? ` · ${formatDurationShort(session.durationSeconds)}`
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close workout summary"
            className="btn-tactile flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)] hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Hero Scoreboard */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-5 text-center tabular">
          <div className="font-display text-6xl font-bold leading-none text-white">
            {session.makesOnly
              ? `${summary.grandTotal.makes}`
              : formatPct(summary.grandTotal.pct, 1)}
          </div>
          <div className="mt-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            {session.makesOnly
              ? `Shots made (goal ${summary.grandTotal.targetMakes})`
              : `Overall FG% · ${summary.grandTotal.makes} / ${summary.grandTotal.attempts}`}
          </div>

          {grandDelta !== null && (
            <div className="mt-3 inline-flex items-center rounded-full px-3 py-1 text-xs font-bold bg-white/5">
              <span
                className={
                  grandDelta >= 0 ? 'text-[var(--make-text)]' : 'text-[var(--miss-text)]'
                }
              >
                {grandDelta >= 0 ? '↑' : '↓'} {formatDelta(grandDelta)} vs last workout
              </span>
            </div>
          )}
        </div>

        {/* New Personal Record Badges */}
        {newPRs.length > 0 && (
          <div className="space-y-2 rounded-2xl border border-[var(--make-border)] bg-[var(--make-bg)] p-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--make-text)]">
              <Trophy className="h-4 w-4" aria-hidden="true" />
              <span>New Personal Record{newPRs.length > 1 ? 's' : ''}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {newPRs.map((pr) => (
                <span
                  key={pr}
                  className="rounded-full bg-[var(--bg-canvas)]/60 px-3 py-1 text-xs font-bold text-white"
                >
                  {pr}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* 3-Cell Summary Strip */}
        <div className="grid grid-cols-3 gap-2 tabular text-center">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-3">
            <div className="text-xs text-[var(--text-muted)]">Makes</div>
            <div className="mt-1 font-display text-2xl font-bold text-white">
              {summary.grandTotal.makes}
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-3">
            <div className="text-xs text-[var(--text-muted)]">
              {session.durationSeconds ? 'Time' : '3PT'}
            </div>
            <div className="mt-1 font-display text-2xl font-bold text-[var(--accent-primary)] flex items-center justify-center gap-1">
              {session.durationSeconds ? (
                <>
                  <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="text-lg">{formatDurationShort(session.durationSeconds)}</span>
                </>
              ) : (
                formatPct(summary.threePoint.pct, 0)
              )}
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-3">
            <div className="text-xs text-[var(--text-muted)]">Streak</div>
            <div className="mt-1 font-display text-2xl font-bold text-[var(--make-text)] flex items-center justify-center gap-1">
              <Flame className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>{streakDays}d</span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            disabled={sharing}
            onClick={handleShare}
            className="btn-tactile bball-surface flex flex-[2] min-h-[48px] items-center justify-center gap-2 rounded-full px-5 text-sm font-bold disabled:opacity-60"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span>{sharing ? 'Creating Card…' : 'Share Card PNG'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="btn-tactile flex-1 min-h-[48px] rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-4 text-sm font-bold text-white hover:border-[var(--accent-primary)]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
