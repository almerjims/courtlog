import { useCallback, useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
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
  /** If set, the user taps the real highlighted button to advance. Otherwise shows a compact Next button. */
  isComplete?: (tab: NavTab, workoutMode: 'shooting' | 'handle') => boolean;
}

const STEPS: InteractiveStep[] = [
  {
    id: 'home-start',
    target: 'home-start',
    title: 'Home · Start Fast',
    body: 'Tap Start Workout for a timed session, or Manual log to enter shots anytime.',
  },
  {
    id: 'tap-workout',
    target: 'nav-workouts',
    title: 'Tap Workout',
    body: 'Press the glowing Workout button to open your routines.',
    isComplete: (tab) => tab === 'workouts',
  },
  {
    id: 'inside-shooting',
    target: 'workout-switcher',
    title: 'Shooting Routines',
    body: 'Pick a routine below. Shoot your spot, then tap how many shots you missed in 1 tap.',
  },
  {
    id: 'tap-handle',
    target: 'tab-handle',
    title: 'Tap Handle Sprint',
    body: 'Press Handle Sprint to switch to guided dribbling drills.',
    isComplete: (tab, mode) => tab === 'workouts' && mode === 'handle',
  },
  {
    id: 'inside-handle',
    target: 'handle-card',
    title: 'Dribbling & Levels',
    body: 'Audio beeps guide every round. Every minute unlocks harder Levels — or tap Manual log if you forgot your phone.',
  },
  {
    id: 'tap-history',
    target: 'nav-history',
    title: 'Tap History',
    body: 'Press History to see your past workouts and streaks.',
    isComplete: (tab) => tab === 'history',
  },
  {
    id: 'inside-history',
    target: 'history-calendar',
    title: 'Practice Calendar',
    body: 'Orange = shooting, amber = handles. Tap any saved workout below to edit its date or make a Share Card.',
  },
  {
    id: 'tap-stats',
    target: 'nav-analytics',
    title: 'Tap Stats',
    body: 'Press Stats to check your shot chart and records.',
    isComplete: (tab) => tab === 'analytics',
  },
  {
    id: 'inside-stats',
    target: 'stats-switcher',
    title: 'Shot Map & Records',
    body: 'See hot (green) vs. cold (red) spots below, or tap Handle here to track your weekly dribbling minutes.',
  },
  {
    id: 'tap-settings',
    target: 'nav-templates',
    title: 'Tap Settings',
    body: 'Press Settings to customize routines and backups.',
    isComplete: (tab) => tab === 'templates',
  },
  {
    id: 'inside-settings',
    target: 'settings-backup',
    title: 'Backup & Phone App',
    body: 'Sync devices, edit routines, or tap Share → Add to Home Screen to use CourtLog offline like a real app!',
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
  const isTapStep = Boolean(step.isComplete);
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
    const timers = [40, 150, 350, 600].map((ms) =>
      window.setTimeout(() => {
        const nodes = document.querySelectorAll<HTMLElement>(`[data-tour="${step.target}"]`);
        for (const el of nodes) {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) {
            if (r.top < 64 || r.bottom > window.innerHeight - 130) {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            break;
          }
        }
        measure();
      }, ms),
    );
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
  }, [measure, step.target, stepIdx]);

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
  const cardWidth = Math.min(264, viewport.w - 24);
  const estCardHeight = isTapStep ? 106 : 148;

  let placeBelow = true;
  let cardTop = Math.max(80, (viewport.h - estCardHeight) / 2);
  let cardLeft = (viewport.w - cardWidth) / 2;
  let arrowLeftPct = 50;

  if (rect) {
    const spaceBelow = viewport.h - holeBottom;
    const spaceAbove = holeTop;
    placeBelow = spaceBelow >= estCardHeight + 16 && spaceBelow >= spaceAbove;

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
      {/* 4 Dark Backdrop Panels leave a real clickable hole over the highlighted element */}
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
          <div
            aria-hidden="true"
            className={`fixed rounded-2xl border-2 border-[#FF6B2B] pointer-events-none transition-all duration-200 ${
              isTapStep ? 'animate-pulse' : ''
            }`}
            style={{
              top: holeTop,
              left: holeLeft,
              width: holeWidth,
              height: holeHeight,
              boxShadow: '0 0 22px rgba(255, 107, 43, 0.72)',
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

          {!isTapStep && (
            <button
              type="button"
              onClick={() => {
                if (isFinal) onComplete();
                else setStepIdx((i) => i + 1);
              }}
              className="btn-tactile bball-surface flex w-full min-h-[36px] items-center justify-center gap-1 rounded-full text-xs font-extrabold uppercase tracking-wide"
            >
              <span>{isFinal ? "Let's Hoop!" : 'Next'}</span>
              {!isFinal && <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />}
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
