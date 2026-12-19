import { Suspense, lazy, useState } from 'react';
import { BarChart3, Calendar, Home, Sliders } from 'lucide-react';
import { useTrackerStore } from './hooks/useTrackerStore.ts';
import { LoggerView } from './components/LoggerView.tsx';
import { WorkoutsView } from './components/WorkoutsView.tsx';
import { HistoryView } from './components/HistoryView.tsx';
import { TemplatesView } from './components/TemplatesView.tsx';
import type { NavTab } from './types.ts';

const AnalyticsView = lazy(() =>
  import('./components/AnalyticsView.tsx').then((m) => ({ default: m.AnalyticsView })),
);

function RecordRingIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="2.1" />
      <circle cx="12" cy="12" r="5" fill="currentColor" />
    </svg>
  );
}

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'logger', label: 'Home', icon: Home },
  { id: 'history', label: 'History', icon: Calendar },
  { id: 'workouts', label: 'Workout', icon: RecordRingIcon },
  { id: 'analytics', label: 'Stats', icon: BarChart3 },
  { id: 'templates', label: 'Settings', icon: Sliders },
];

export default function App() {
  const [tab, setTab] = useState<NavTab>('logger');
  const [routinePicked, setRoutinePicked] = useState(false);
  const [statsSubTab, setStatsSubTab] = useState<'stats' | 'form'>('stats');
  const [fromWorkout, setFromWorkout] = useState(false);
  const store = useTrackerStore();

  const hasActiveProgress =
    store.timer.status !== 'idle' ||
    store.editingSessionId !== null ||
    Object.values(store.draft.drills).some((d) => d.makes > 0 || (d.attempts ?? 0) > 0);

  const handleSelectNav = (nextTab: NavTab) => {
    if (nextTab === 'workouts' && !hasActiveProgress) {
      setRoutinePicked(false);
    }
    if (nextTab !== 'analytics') {
      setFromWorkout(false);
    }
    setTab(nextTab);
  };

  return (
    <div className="min-h-screen text-[var(--text-primary)]">
      {/* Minimalist Top Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[#0E0F13]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <img
              src="./logo.png"
              alt=""
              aria-hidden="true"
              className="h-10 w-10 rounded-xl object-cover ring-1 ring-white/10"
            />
            <h1 className="font-display text-2xl font-bold uppercase tracking-wider text-white">
              CourtLog
            </h1>
          </div>

          {/* Desktop Liquid Glass Pill Navigation */}
          <nav
            aria-label="Main navigation"
            className="hidden lg:flex items-center gap-1 rounded-full border border-white/15 bg-[#121318]/80 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] backdrop-blur-2xl"
          >
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectNav(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`btn-tactile flex min-h-[38px] items-center gap-2 rounded-full px-4 text-xs font-semibold ${
                    active
                      ? 'bg-white/[0.14] text-[#FF6B2B] shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                      : 'text-white/85 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Saved Counter */}
          <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-semibold text-[var(--text-secondary)] tabular">
            {store.sessions.length} saved
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-4xl px-4 pt-5 sm:px-6">
        {tab === 'logger' && (
          <LoggerView
            draft={store.draft}
            activeTemplate={store.activeTemplate}
            templates={store.templates}
            sessions={store.sessions}
            editingSessionId={store.editingSessionId}
            timer={store.timer}
            elapsedSeconds={store.elapsedSeconds}
            onStartTimer={store.startTimer}
            onPauseTimer={store.pauseTimer}
            onResumeTimer={store.resumeTimer}
            onResetTimer={store.resetTimer}
            onDateChange={store.setDraftDate}
            onMakesOnlyChange={store.setDraftMakesOnly}
            onSwitchTemplate={store.switchDraftTemplate}
            onResetDraft={store.resetDraft}
            onSaveSession={store.saveCurrentSession}
            onOpenWorkouts={(pickFirst = false) => {
              setRoutinePicked(!pickFirst);
              setTab('workouts');
            }}
            onOpenHistory={() => setTab('history')}
            onPickRoutine={(templateId) => {
              if (templateId !== store.activeTemplate.id) {
                store.switchDraftTemplate(templateId);
              }
              setRoutinePicked(true);
              setTab('workouts');
            }}
          />
        )}

        {tab === 'workouts' && (
          <WorkoutsView
            draft={store.draft}
            activeTemplate={store.activeTemplate}
            templates={store.templates}
            sessions={store.sessions}
            editingSessionId={store.editingSessionId}
            timer={store.timer}
            elapsedSeconds={store.elapsedSeconds}
            showRoutinePicker={!routinePicked && !hasActiveProgress}
            onChooseRoutine={(templateId, withTimer) => {
              if (templateId !== store.activeTemplate.id) {
                store.switchDraftTemplate(templateId);
              }
              if (withTimer && store.timer.status === 'idle') {
                store.startTimer();
              }
              setRoutinePicked(true);
            }}
            onBackToPicker={() => setRoutinePicked(false)}
            onDiscardWorkout={() => {
              store.resetDraft();
              setRoutinePicked(false);
            }}
            onOpenFormCheck={() => {
              setStatsSubTab('form');
              setFromWorkout(true);
              setTab('analytics');
            }}
            onStartTimer={store.startTimer}
            onPauseTimer={store.pauseTimer}
            onResumeTimer={store.resumeTimer}
            onUpdateDrillLog={store.updateDrillLog}
            onToggleSkipDrill={store.toggleSkipDrill}
            onAddExtraDrill={store.addExtraDrillToDraft}
            onDateChange={store.setDraftDate}
            onMakesOnlyChange={store.setDraftMakesOnly}
            onToggleMood={store.toggleMoodTag}
            onNotesChange={store.setDraftNotes}
            onSaveSession={store.saveCurrentSession}
          />
        )}

        {tab === 'history' && (
          <HistoryView
            sessions={store.sessions}
            templates={store.templates}
            onEditSession={(session) => {
              store.startEditingSession(session);
              setRoutinePicked(true);
              setTab('workouts');
            }}
            onUpdateSessionDate={store.updateSessionDate}
            onDeleteSession={store.deleteSession}
          />
        )}

        {tab === 'analytics' && (
          <Suspense
            fallback={
              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-muted)]">
                Loading Stats...
              </div>
            }
          >
            <AnalyticsView
              sessions={store.sessions}
              activeTemplate={store.activeTemplate}
              templates={store.templates}
              subTab={statsSubTab}
              onSubTabChange={(next) => {
                setStatsSubTab(next);
                if (next === 'stats') setFromWorkout(false);
              }}
              returnToWorkout={
                fromWorkout
                  ? () => {
                      setFromWorkout(false);
                      setRoutinePicked(true);
                      setTab('workouts');
                    }
                  : undefined
              }
              timer={store.timer}
              elapsedSeconds={store.elapsedSeconds}
              onPauseTimer={store.pauseTimer}
              onResumeTimer={store.resumeTimer}
            />
          </Suspense>
        )}

        {tab === 'templates' && (
          <TemplatesView
            templates={store.templates}
            sessions={store.sessions}
            activeTemplateId={store.activeTemplate.id}
            onSelectTemplate={(id) => {
              store.switchDraftTemplate(id);
              setTab('workouts');
            }}
            onUpsertTemplate={store.upsertTemplate}
            onDeleteTemplate={store.deleteTemplate}
            onImportBackup={store.importBackup}
          />
        )}
      </main>

      {/* Strava-Style Floating Liquid Glass Bottom Pill Bar (lifted above bottom edge to stay clear of Netlify badge) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed left-3 right-3 z-50 lg:hidden pointer-events-none"
        style={{ bottom: 'max(1.75rem, calc(env(safe-area-inset-bottom) + 1rem))' }}
      >
        <div className="pointer-events-auto mx-auto grid max-w-md grid-cols-5 items-center rounded-full border border-white/15 bg-[#121318]/82 p-1.5 shadow-[0_14px_40px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.2)] backdrop-blur-2xl">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`btn-tactile flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'bg-white/[0.15] text-[#FF6B2B] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]'
                    : 'text-white/90 hover:text-white'
                }`}
              >
                <Icon className="h-[22px] w-[22px]" />
                <span className="truncate leading-tight">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
