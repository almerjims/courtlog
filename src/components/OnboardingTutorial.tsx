import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { NavTab } from '../types.ts';

export const TUTORIAL_DONE_KEY = 'courtlog_tutorial_done_v1';

export interface TourRoute {
  tab: NavTab;
  workoutMode?: 'shooting' | 'handle';
  statsSubTab?: 'stats' | 'handle';
}

interface OnboardingTutorialProps {
  onNavigate: (route: TourRoute) => void;
  onComplete: () => void;
}

interface TourStep {
  id: string;
  route: TourRoute;
  target: string;
  fallbackTarget: string;
  title: string;
  body: string;
  tip: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'home',
    route: { tab: 'logger' },
    target: 'home-start',
    fallbackTarget: 'nav-logger',
    title: 'Home — Start or Log Fast',
    body: 'Tap Start Workout to run a timed session, or Manual log to enter shots anytime. Your daily streak and 7-day dots live right below.',
    tip: '100% free & works offline — even with no gym Wi-Fi.',
  },
  {
    id: 'workout-shooting',
    route: { tab: 'workouts', workoutMode: 'shooting' },
    target: 'workout-switcher',
    fallbackTarget: 'nav-workouts',
    title: 'Workout — Shooting & Handles',
    body: 'Switch between Shooting routines (like 200-Make or 150 3PTs) and Handle Sprint dribbling right here at the top.',
    tip: 'In Shooting, just finish your set and tap how many shots you missed.',
  },
  {
    id: 'workout-handle',
    route: { tab: 'workouts', workoutMode: 'handle' },
    target: 'handle-card',
    fallbackTarget: 'nav-workouts',
    title: 'Handle Sprint — Level Up',
    body: 'Guided dribbling workouts with audio beeps. Every minute you log unlocks harder Levels — and tap Manual log if you left your phone off-court.',
    tip: 'Tap any drill row below to see how to do it.',
  },
  {
    id: 'history',
    route: { tab: 'history' },
    target: 'history-calendar',
    fallbackTarget: 'nav-history',
    title: 'History — Practice Calendar',
    body: 'Watch your 12-week calendar fill up with shooting (orange) and dribbling (amber) days. Tap any workout to edit its date or make a Share Card.',
    tip: 'Both shooting and dribbling days count toward your streak.',
  },
  {
    id: 'stats',
    route: { tab: 'analytics', statsSubTab: 'stats' },
    target: 'stats-switcher',
    fallbackTarget: 'nav-analytics',
    title: 'Stats — Shot Map & Records',
    body: 'Check your Court Shot Map (green = hot, red = practice more), Personal Records, Left vs. Right splits, and Handle minutes.',
    tip: 'Switch between Shooting and Handle stats anytime.',
  },
  {
    id: 'settings',
    route: { tab: 'templates' },
    target: 'settings-backup',
    fallbackTarget: 'nav-templates',
    title: 'Settings — Backup & Phone App',
    body: 'Customize routines, export backups, sync across your phone & computer, or replay this tour anytime.',
    tip: 'Install tip: Safari Share → Add to Home Screen (iOS) or ⋮ → Install App (Android).',
  },
];

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function findVisibleTargetRect(selector: string): TargetRect | null {
  const nodes = document.querySelectorAll<HTMLElement>(`[data-tour="${selector}"]`);
  for (const el of nodes) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      return { top: r.top, left: r.left, width: r.width, height: r.height };
    }
  }
  return null;
}

export function OnboardingTutorial({ onNavigate, onComplete }: OnboardingTutorialProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 390,
    h: typeof window !== 'undefined' ? window.innerHeight : 844,
  }));

  const step = TOUR_STEPS[stepIdx];

  const measure = useCallback(() => {
    setViewport({ w: window.innerWidth, h: window.innerHeight });
    const found =
      findVisibleTargetRect(step.target) ?? findVisibleTargetRect(step.fallbackTarget);
    setRect(found);
  }, [step.target, step.fallbackTarget]);

  // Navigate to the step's menu and scroll target into view
  useEffect(() => {
    onNavigate(step.route);
    window.scrollTo({ top: 0, behavior: 'auto' });

    // Re-measure a few times while lazy chunks (HandleView, AnalyticsView, TemplatesView) mount
    const timers = [40, 140, 320, 600].map((ms) =>
      window.setTimeout(() => {
        const nodes = document.querySelectorAll<HTMLElement>(`[data-tour="${step.target}"]`);
        for (const el of nodes) {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) {
            if (r.top < 72 || r.bottom > window.innerHeight - 160) {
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIdx]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onComplete();
      } else if (e.key === 'ArrowRight') {
        setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        setStepIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onComplete]);

  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TOUR_STEPS.length - 1;

  // Compute spotlight box & tooltip placement (above or below target, clamped to viewport)
  const pad = 6;
  const cardWidth = Math.min(360, viewport.w - 24);
  const estCardHeight = 250;

  let placeBelow = true;
  let cardTop = Math.max(80, (viewport.h - estCardHeight) / 2);
  let cardLeft = (viewport.w - cardWidth) / 2;
  let arrowLeftPct = 50;

  if (rect) {
    const spaceBelow = viewport.h - (rect.top + rect.height + pad);
    const spaceAbove = rect.top - pad;
    placeBelow = spaceBelow >= estCardHeight + 20 || spaceBelow >= spaceAbove;

    const targetCenterX = rect.left + rect.width / 2;
    cardLeft = Math.max(12, Math.min(viewport.w - cardWidth - 12, targetCenterX - cardWidth / 2));
    arrowLeftPct = Math.max(
      12,
      Math.min(88, ((targetCenterX - cardLeft) / cardWidth) * 100),
    );

    if (placeBelow) {
      cardTop = Math.min(
        viewport.h - estCardHeight - 16,
        rect.top + rect.height + pad + 16,
      );
    } else {
      cardTop = Math.max(16, rect.top - pad - estCardHeight - 16);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour-step-title"
      className="fixed inset-0 z-[70] pointer-events-auto"
    >
      {/* Backdrop + Spotlight Cutout Ring */}
      {rect ? (
        <div
          aria-hidden="true"
          className="fixed rounded-3xl border-2 border-[#FF6B2B] transition-all duration-300 pointer-events-none"
          style={{
            top: Math.max(4, rect.top - pad),
            left: Math.max(4, rect.left - pad),
            width: Math.min(viewport.w - 8, rect.width + pad * 2),
            height: rect.height + pad * 2,
            boxShadow:
              '0 0 0 9999px rgba(8, 9, 13, 0.78), 0 0 28px rgba(255, 107, 43, 0.65)',
          }}
        />
      ) : (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs" aria-hidden="true" />
      )}

      {/* Floating Pointer Tooltip Card */}
      <div
        className="fixed transition-all duration-300"
        style={{
          top: cardTop,
          left: cardLeft,
          width: cardWidth,
        }}
      >
        {/* Pointer Arrow pointing UP at spotlight above */}
        {rect && placeBelow && (
          <div
            aria-hidden="true"
            className="absolute -top-2.5 h-5 w-5 -translate-x-1/2 rotate-45 border-l-2 border-t-2 border-[#FF6B2B] bg-[var(--bg-surface)]"
            style={{ left: `${arrowLeftPct}%` }}
          />
        )}

        <div className="relative rounded-3xl border-2 border-[#FF6B2B]/70 bg-[var(--bg-surface)] p-5 shadow-[0_20px_60px_rgba(0,0,0,0.85)] space-y-3.5">
          {/* Header: Step Pill + Skip */}
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-[var(--accent-primary)]/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[var(--accent-primary)]">
              Step {stepIdx + 1} of {TOUR_STEPS.length}
            </span>
            <button
              type="button"
              onClick={onComplete}
              className="btn-tactile min-h-[34px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 text-xs font-bold text-[var(--text-secondary)] hover:text-white"
            >
              Skip
            </button>
          </div>

          {/* Copy */}
          <div className="space-y-1.5">
            <h2
              id="tour-step-title"
              className="font-display text-2xl font-bold uppercase tracking-wide text-white leading-tight"
            >
              {step.title}
            </h2>
            <p className="text-xs sm:text-sm leading-relaxed text-white/90">{step.body}</p>
            <p className="rounded-xl bg-[var(--bg-well)] px-3 py-2 text-[11px] font-medium text-[var(--text-secondary)]">
              <strong className="text-[var(--accent-primary)]">Tip:</strong> {step.tip}
            </p>
          </div>

          {/* Progress Dots */}
          <div className="flex items-center justify-center gap-1.5 pt-0.5" aria-hidden="true">
            {TOUR_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                tabIndex={-1}
                onClick={() => setStepIdx(idx)}
                className={`h-2 rounded-full transition-all ${
                  idx === stepIdx
                    ? 'w-6 bg-[var(--accent-primary)]'
                    : 'w-2 bg-white/20 hover:bg-white/40'
                }`}
              />
            ))}
          </div>

          {/* Controls */}
          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="btn-tactile flex min-h-[44px] items-center justify-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-3.5 text-xs font-bold text-white"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) onComplete();
                else setStepIdx((i) => i + 1);
              }}
              className="btn-tactile bball-surface flex flex-1 min-h-[44px] items-center justify-center gap-1.5 rounded-full px-4 text-xs sm:text-sm font-extrabold uppercase tracking-wide"
            >
              <span>{isLast ? "Let's Hoop!" : 'Next'}</span>
              {!isLast && <ChevronRight className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Pointer Arrow pointing DOWN at spotlight below */}
        {rect && !placeBelow && (
          <div
            aria-hidden="true"
            className="absolute -bottom-2.5 h-5 w-5 -translate-x-1/2 rotate-45 border-b-2 border-r-2 border-[#FF6B2B] bg-[var(--bg-surface)]"
            style={{ left: `${arrowLeftPct}%` }}
          />
        )}
      </div>
    </div>
  );
}
