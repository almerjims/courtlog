import { useEffect, useState } from 'react';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Flame,
  Smartphone,
  Target,
  Zap,
} from 'lucide-react';

export const TUTORIAL_DONE_KEY = 'courtlog_tutorial_done_v1';

interface OnboardingTutorialProps {
  onComplete: () => void;
}

interface TutorialStep {
  badge: string;
  title: string;
  subtitle: string;
  bullets: string[];
  visual: React.ReactNode;
}

const STEPS: TutorialStep[] = [
  {
    badge: 'Step 1 of 5',
    title: 'Welcome to CourtLog',
    subtitle: 'Your personal basketball gym log — built for fast, one-handed courtside use.',
    bullets: [
      'Track daily shooting workouts and dribbling drills in one place.',
      'Works 100% offline — no account or login required.',
      'Everything stays private on your phone (with easy Backup & Sync).',
    ],
    visual: (
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl border border-white/15 bg-[var(--bg-well)] shadow-lg overflow-hidden">
        <img src="./logo.png" alt="" aria-hidden="true" className="h-20 w-20 object-cover" />
      </div>
    ),
  },
  {
    badge: 'Step 2 of 5',
    title: 'Log Shooting in Seconds',
    subtitle: 'Open the Workout tab to pick a routine (like 200-Make or 150 3PTs).',
    bullets: [
      'After Set (Misses): shoot your spot, then tap how many you missed in 1 tap.',
      'Every Shot: tap +Make / +Miss live if you prefer counting as you go.',
      'Hit Save Workout at the bottom to record your accuracy and PRs.',
    ],
    visual: (
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl bball-surface shadow-lg">
        <Target className="h-10 w-10 text-white" aria-hidden="true" />
      </div>
    ),
  },
  {
    badge: 'Step 3 of 5',
    title: 'Level Up Your Handles',
    subtitle: 'Switch to Handle Sprint inside Workout (or tap the card on Home).',
    bullets: [
      'Audio beeps guide every round — tap any drill row to read how to do it.',
      'Every minute logged unlocks harder Levels (from Foundation to Game Speed).',
      'Forgot your phone? Tap Manual log to still count the workout.',
    ],
    visual: (
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] shadow-lg">
        <Zap className="h-10 w-10 fill-current" aria-hidden="true" />
      </div>
    ),
  },
  {
    badge: 'Step 4 of 5',
    title: 'Streaks, Shot Map & Stats',
    subtitle: 'Every shooting or dribbling workout builds your daily streak.',
    bullets: [
      'History shows your 12-week Practice Calendar and lets you share PNG cards.',
      'Stats shows your Court Shot Map — green spots are hot, red spots need work.',
      'Tap any saved workout in History to edit the date, view splits, or copy.',
    ],
    visual: (
      <div className="flex h-20 w-20 items-center justify-center gap-1 rounded-3xl border border-[var(--make-border)] bg-[var(--make-bg)] text-[var(--make-text)] shadow-lg">
        <Flame className="h-8 w-8 text-[var(--accent-primary)]" aria-hidden="true" />
        <BarChart3 className="h-8 w-8" aria-hidden="true" />
      </div>
    ),
  },
  {
    badge: 'Step 5 of 5',
    title: 'Install Like a Phone App',
    subtitle: 'Add CourtLog to your Home Screen for full-screen offline gym sessions.',
    bullets: [
      'iPhone (Safari): tap the Share icon at the bottom → Add to Home Screen.',
      'Android (Chrome): tap the ⋮ menu at the top right → Install App.',
      'You can replay this tutorial anytime inside Settings.',
    ],
    visual: (
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl border border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#38BDF8] shadow-lg">
        <Smartphone className="h-10 w-10" aria-hidden="true" />
      </div>
    ),
  },
];

export function OnboardingTutorial({ onComplete }: OnboardingTutorialProps) {
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onComplete();
      } else if (e.key === 'ArrowRight') {
        setStepIdx((i) => Math.min(STEPS.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        setStepIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onComplete]);

  const step = STEPS[stepIdx];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === STEPS.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-step-title"
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/85 p-0 sm:p-4 backdrop-blur-sm"
    >
      <div className="sheet-enter flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl">
        {/* Top Bar: Step Badge + Skip Button */}
        <div className="flex items-center justify-between gap-3 px-5 pt-5">
          <span className="rounded-full border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/12 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[var(--accent-primary)]">
            {step.badge}
          </span>

          <button
            type="button"
            onClick={onComplete}
            className="btn-tactile min-h-[38px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 text-xs font-bold text-[var(--text-secondary)] hover:text-white"
          >
            Skip
          </button>
        </div>

        {/* Slide Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          <div className="flex flex-col items-center text-center space-y-3">
            {step.visual}
            <h2
              id="tutorial-step-title"
              className="font-display text-3xl font-bold uppercase tracking-wide text-white leading-tight"
            >
              {step.title}
            </h2>
            <p className="text-sm font-medium text-[var(--text-secondary)]">{step.subtitle}</p>
          </div>

          <ul className="space-y-2.5">
            {step.bullets.map((line) => (
              <li
                key={line}
                className="flex items-start gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-4 py-3 text-xs sm:text-sm text-[var(--text-secondary)]"
              >
                <span
                  className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--accent-primary)]"
                  aria-hidden="true"
                />
                <span className="leading-relaxed text-white/90">{line}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Footer: Progress Dots + Back / Next */}
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4">
          <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
            {STEPS.map((s, idx) => (
              <button
                key={s.badge}
                type="button"
                tabIndex={-1}
                onClick={() => setStepIdx(idx)}
                className={`h-2 rounded-full transition-all ${
                  idx === stepIdx
                    ? 'w-7 bg-[var(--accent-primary)]'
                    : 'w-2 bg-white/20 hover:bg-white/35'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="btn-tactile flex min-h-[50px] items-center justify-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-4 text-sm font-bold text-white"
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
              className="btn-tactile bball-surface flex flex-1 min-h-[50px] items-center justify-center gap-1.5 rounded-full px-5 text-sm font-extrabold uppercase tracking-wide"
            >
              <span>{isLast ? "Let's Hoop!" : 'Next'}</span>
              {!isLast && <ChevronRight className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
