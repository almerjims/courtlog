import { useCallback, useEffect, useState } from 'react';
import type { NavTab } from '../types.ts';

export const TUTORIAL_DONE_KEY = 'courtlog_tutorial_done_v1';

interface OnboardingTutorialProps {
  currentTab: NavTab;
  currentWorkoutMode: 'shooting' | 'handle';
  onComplete: () => void;
}

interface InteractiveStep {
  id: string;
  target: string;
  title: string;
  body: string;
  isComplete?: (tab: NavTab, workoutMode: 'shooting' | 'handle') => boolean;
}

const STEPS: InteractiveStep[] = [
  {
    id: 'tap-workout',
    target: 'nav-workouts',
    title: 'Tap Workout',
    body: 'Pick a shooting routine or log shots fast.',
    isComplete: (tab) => tab === 'workouts',
  },
  {
    id: 'tap-handle',
    target: 'tab-handle',
    title: 'Tap Handle Sprint',
    body: 'Switch here for guided dribbling drills & audio cues.',
    isComplete: (tab, mode) => tab === 'workouts' && mode === 'handle',
  },
  {
    id: 'tap-history',
    target: 'nav-history',
    title: 'Tap History',
    body: 'See your practice calendar, streaks & share cards.',
    isComplete: (tab) => tab === 'history',
  },
  {
    id: 'tap-stats',
    target: 'nav-analytics',
    title: 'Tap Stats',
    body: 'Check your court shot map, PRs & handle progress.',
    isComplete: (tab) => tab === 'analytics',
  },
  {
    id: 'tap-settings',
    target: 'nav-templates',
    title: 'Tap Settings',
    body: 'Edit routines, backup data, or replay this tour.',
    isComplete: (tab) => tab === 'templates',
  },
  {
    id: 'done',
    target: 'settings-backup',
    title: "You're ready!",
    body: 'Tip: Add CourtLog to your Home Screen to use it offline like an app.',
  },
];

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function findVisibleRect(selector: string): TargetRect | null {
  const nodes = document.querySelectorAll<HTMLElement>(`[data-tour="${selector}"]`);
  for (const el of nodes) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      return { top: r.top, left: r.left, width: r.width, height: r.height };
    }
  }
  return null;
}

export function OnboardingTutorial({
  currentTab,
  currentWorkoutMode,
  onComplete,
}: OnboardingTutorialProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 390,
    h: typeof window !== 'undefined' ? window.innerHeight : 844,
  }));

  const step = STEPS[stepIdx];
  const isFinal = stepIdx === STEPS.length - 1;

  // Automatically advance the instant the user actually taps the highlighted button/tab
  useEffect(() => {
    if (step.isComplete && step.isComplete(currentTab, currentWorkoutMode)) {
      setStepIdx((i) => Math.min(STEPS.length - 1, i + 1));
    }
  }, [currentTab, currentWorkoutMode, step]);

  const measure = useCallback(() => {
    setViewport({ w: window.innerWidth, h: window.innerHeight });
    setRect(findVisibleRect(step.target));
  }, [step.target]);

  useEffect(() => {
    measure();
    const timers = [40, 150, 350].map((ms) => window.setTimeout(measure, ms));
    const observer = new MutationObserver(() => measure());
    observer.observe(document.body, { childList: true, subtree: true });

    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      observer.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [measure, stepIdx]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onComplete();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onComplete]);

  // Spotlight cutout coordinates
  const pad = 5;
  const holeTop = rect ? Math.max(0, rect.top - pad) : 0;
  const holeLeft = rect ? Math.max(0, rect.left - pad) : 0;
  const holeWidth = rect ? Math.min(viewport.w - holeLeft, rect.width + pad * 2) : 0;
  const holeHeight = rect ? Math.min(viewport.h - holeTop, rect.height + pad * 2) : 0;
  const holeRight = holeLeft + holeWidth;
  const holeBottom = holeTop + holeHeight;

  // Compact floating tooltip card geometry
  const cardWidth = Math.min(256, viewport.w - 24);
  const estCardHeight = isFinal ? 142 : 112;

  let placeBelow = true;
  let cardTop = Math.max(80, (viewport.h - estCardHeight) / 2);
  let cardLeft = (viewport.w - cardWidth) / 2;
  let arrowLeftPct = 50;

  if (rect) {
    const spaceBelow = viewport.h - holeBottom;
    const spaceAbove = holeTop;
    placeBelow = spaceBelow >= estCardHeight + 18 && spaceBelow >= spaceAbove;

    const targetCenterX = rect.left + rect.width / 2;
    cardLeft = Math.max(12, Math.min(viewport.w - cardWidth - 12, targetCenterX - cardWidth / 2));
    arrowLeftPct = Math.max(12, Math.min(88, ((targetCenterX - cardLeft) / cardWidth) * 100));

    cardTop = placeBelow
      ? Math.min(viewport.h - estCardHeight - 12, holeBottom + 14)
      : Math.max(12, holeTop - estCardHeight - 14);
  }

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="tour-step-title"
      className="fixed inset-0 z-[70] pointer-events-none"
    >
      {/* 4 Dark Backdrop Panels leave a real clickable hole directly over the highlighted button */}
      {rect ? (
        <>
          <div
            aria-hidden="true"
            className="fixed left-0 right-0 top-0 bg-black/72 pointer-events-auto"
            style={{ height: holeTop }}
          />
          <div
            aria-hidden="true"
            className="fixed bottom-0 left-0 right-0 bg-black/72 pointer-events-auto"
            style={{ top: holeBottom }}
          />
          <div
            aria-hidden="true"
            className="fixed left-0 bg-black/72 pointer-events-auto"
            style={{ top: holeTop, height: holeHeight, width: holeLeft }}
          />
          <div
            aria-hidden="true"
            className="fixed right-0 bg-black/72 pointer-events-auto"
            style={{ top: holeTop, height: holeHeight, left: holeRight }}
          />
          {/* Glowing orange ring around the live clickable button */}
          <div
            aria-hidden="true"
            className="fixed rounded-2xl border-2 border-[#FF6B2B] pointer-events-none transition-all duration-200 animate-pulse"
            style={{
              top: holeTop,
              left: holeLeft,
              width: holeWidth,
              height: holeHeight,
              boxShadow: '0 0 22px rgba(255, 107, 43, 0.75)',
            }}
          />
        </>
      ) : (
        <div className="fixed inset-0 bg-black/72 pointer-events-auto" aria-hidden="true" />
      )}

      {/* Compact Pointer Tooltip Box */}
      <div
        className="fixed pointer-events-auto transition-all duration-200"
        style={{
          top: cardTop,
          left: cardLeft,
          width: cardWidth,
        }}
      >
        {rect && placeBelow && (
          <div
            aria-hidden="true"
            className="absolute -top-2 h-4 w-4 -translate-x-1/2 rotate-45 border-l-2 border-t-2 border-[#FF6B2B] bg-[var(--bg-surface)]"
            style={{ left: `${arrowLeftPct}%` }}
          />
        )}

        <div className="relative rounded-2xl border-2 border-[#FF6B2B]/80 bg-[var(--bg-surface)] px-3.5 py-3 shadow-[0_14px_40px_rgba(0,0,0,0.85)] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--accent-primary)] tabular">
              {stepIdx + 1} / {STEPS.length}
            </span>
            <button
              type="button"
              onClick={onComplete}
              className="btn-tactile rounded-full px-2 py-0.5 text-[11px] font-bold text-[var(--text-muted)] hover:text-white"
            >
              Skip
            </button>
          </div>

          <div>
            <h2
              id="tour-step-title"
              className="font-display text-lg font-bold uppercase tracking-wide text-white leading-tight"
            >
              {step.title}
            </h2>
            <p className="mt-0.5 text-xs leading-snug text-[var(--text-secondary)]">
              {step.body}
            </p>
          </div>

          {isFinal && (
            <button
              type="button"
              onClick={onComplete}
              className="btn-tactile bball-surface w-full min-h-[38px] rounded-full text-xs font-extrabold uppercase tracking-wide"
            >
              Let&apos;s Hoop!
            </button>
          )}
        </div>

        {rect && !placeBelow && (
          <div
            aria-hidden="true"
            className="absolute -bottom-2 h-4 w-4 -translate-x-1/2 rotate-45 border-b-2 border-r-2 border-[#FF6B2B] bg-[var(--bg-surface)]"
            style={{ left: `${arrowLeftPct}%` }}
          />
        )}
      </div>
    </div>
  );
}
