import { useCallback, useEffect, useState } from 'react';
import type { NavTab } from '../types.ts';

export const TUTORIAL_DONE_KEY = 'courtlog_tutorial_done_v1';

interface OnboardingTutorialProps {
  currentTab: NavTab;
  currentWorkoutMode: 'shooting' | 'handle';
  showingRoutinePicker: boolean;
  hasLoggedDemoShot: boolean;
  onComplete: (cleanDemo: boolean) => void;
}

interface TourContext {
  tab: NavTab;
  mode: 'shooting' | 'handle';
  showingRoutinePicker: boolean;
  hasLoggedDemoShot: boolean;
  expandedHandleDrill: boolean;
}

interface InteractiveStep {
  id: string;
  target: string;
  title: string;
  body: string;
  isComplete?: (ctx: TourContext) => boolean;
}

const STEPS: InteractiveStep[] = [
  {
    id: 'start-workout',
    target: 'btn-start-workout',
    title: 'Tap Start Workout',
    body: 'Start a shooting session from Home anytime.',
    isComplete: (c) => c.tab === 'workouts',
  },
  {
    id: 'pick-routine',
    target: 'routine-first',
    title: 'Pick a Routine',
    body: 'Tap Start Workout or Manual log on any routine to open its drills.',
    isComplete: (c) => c.tab === 'workouts' && c.mode === 'shooting' && !c.showingRoutinePicker,
  },
  {
    id: 'log-misses',
    target: 'focus-tally',
    title: 'Tap Your Misses',
    body: 'Finish a spot, then tap how many shots you missed — try tapping any number!',
    isComplete: (c) => c.hasLoggedDemoShot,
  },
  {
    id: 'switch-handle',
    target: 'tab-handle',
    title: 'Tap Handle Sprint',
    body: 'Switch here for guided dribbling drills with audio beeps.',
    isComplete: (c) => c.tab === 'workouts' && c.mode === 'handle',
  },
  {
    id: 'expand-cue',
    target: 'handle-first-drill',
    title: 'Tap a Drill for Tips',
    body: 'Tap this drill to see how to do it. Every minute unlocks harder Levels.',
    isComplete: (c) => c.expandedHandleDrill,
  },
  {
    id: 'open-stats',
    target: 'nav-analytics',
    title: 'Tap Stats',
    body: 'Open Stats to see your shooting chart and personal records.',
    isComplete: (c) => c.tab === 'analytics',
  },
  {
    id: 'court-map',
    target: 'stats-court',
    title: 'Your Shot Map',
    body: 'Green = hot spot, Red = practice more. You are ready to hoop!',
  },
];

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function findVisibleEl(selector: string): HTMLElement | null {
  const nodes = document.querySelectorAll<HTMLElement>(`[data-tour="${selector}"]`);
  for (const el of nodes) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

export function OnboardingTutorial({
  currentTab,
  currentWorkoutMode,
  showingRoutinePicker,
  hasLoggedDemoShot,
  onComplete,
}: OnboardingTutorialProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [expandedHandleDrill, setExpandedHandleDrill] = useState(false);
  const [usedDemoShot, setUsedDemoShot] = useState(false);
  const [rect, setRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 390,
    h: typeof window !== 'undefined' ? window.innerHeight : 844,
  }));

  const step = STEPS[stepIdx];
  const isFinal = stepIdx === STEPS.length - 1;

  useEffect(() => {
    if (hasLoggedDemoShot && step.id === 'log-misses') {
      setUsedDemoShot(true);
    }
  }, [hasLoggedDemoShot, step.id]);

  // Watch for the user tapping the first Handle Sprint drill to expand its tip
  useEffect(() => {
    if (step.id !== 'expand-cue') return;
    const checkExpanded = () => {
      const el = findVisibleEl('handle-first-drill');
      if (el && el.getAttribute('aria-expanded') === 'true') {
        setExpandedHandleDrill(true);
      }
    };
    const observer = new MutationObserver(checkExpanded);
    observer.observe(document.body, { attributes: true, subtree: true, attributeFilter: ['aria-expanded'] });
    return () => observer.disconnect();
  }, [step.id]);

  // Auto-advance the instant the user completes the hands-on action
  useEffect(() => {
    const ctx: TourContext = {
      tab: currentTab,
      mode: currentWorkoutMode,
      showingRoutinePicker,
      hasLoggedDemoShot,
      expandedHandleDrill,
    };
    if (step.isComplete && step.isComplete(ctx)) {
      const delay = step.id === 'expand-cue' || step.id === 'log-misses' ? 450 : 60;
      const t = window.setTimeout(() => {
        setStepIdx((i) => Math.min(STEPS.length - 1, i + 1));
      }, delay);
      return () => window.clearTimeout(t);
    }
  }, [currentTab, currentWorkoutMode, showingRoutinePicker, hasLoggedDemoShot, expandedHandleDrill, step]);

  const measure = useCallback(() => {
    setViewport({ w: window.innerWidth, h: window.innerHeight });
    const el = findVisibleEl(step.target);
    if (el) {
      const r = el.getBoundingClientRect();
      setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
    } else {
      setRect(null);
    }
  }, [step.target]);

  useEffect(() => {
    measure();
    const timers = [40, 160, 360].map((ms) =>
      window.setTimeout(() => {
        const el = findVisibleEl(step.target);
        if (el) {
          const r = el.getBoundingClientRect();
          if (r.top < 72 || r.bottom > window.innerHeight - 130) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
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
        onComplete(usedDemoShot);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onComplete, usedDemoShot]);

  // Spotlight cutout coordinates
  const pad = 5;
  const holeTop = rect ? Math.max(0, rect.top - pad) : 0;
  const holeLeft = rect ? Math.max(0, rect.left - pad) : 0;
  const holeWidth = rect ? Math.min(viewport.w - holeLeft, rect.width + pad * 2) : 0;
  const holeHeight = rect ? Math.min(viewport.h - holeTop, rect.height + pad * 2) : 0;
  const holeRight = holeLeft + holeWidth;
  const holeBottom = holeTop + holeHeight;

  // Ultra-compact floating tooltip card geometry
  const cardWidth = Math.min(252, viewport.w - 24);
  const estCardHeight = isFinal ? 136 : 108;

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
      {/* 4 Backdrop Panels leave a live clickable hole directly over the highlighted control */}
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

      {/* Compact Pointer Tooltip */}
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

        <div className="relative rounded-2xl border-2 border-[#FF6B2B]/80 bg-[var(--bg-surface)] px-3.5 py-2.5 shadow-[0_14px_40px_rgba(0,0,0,0.85)] space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--accent-primary)] tabular">
              {stepIdx + 1} / {STEPS.length}
            </span>
            <button
              type="button"
              onClick={() => onComplete(usedDemoShot)}
              className="btn-tactile rounded-full px-2 py-0.5 text-[11px] font-bold text-[var(--text-muted)] hover:text-white"
            >
              Skip
            </button>
          </div>

          <div>
            <h2
              id="tour-step-title"
              className="font-display text-base font-bold uppercase tracking-wide text-white leading-tight"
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
              onClick={() => onComplete(usedDemoShot)}
              className="btn-tactile bball-surface w-full min-h-[36px] rounded-full text-xs font-extrabold uppercase tracking-wide"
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
