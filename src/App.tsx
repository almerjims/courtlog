import { Suspense, lazy, useEffect, useState } from 'react';
import {
  BarChart3,
  Calendar,
  Cloud,
  CloudOff,
  Download,
  Home,
  RecordRingIcon,
  Sliders,
  User,
  Zap,
} from './components/AppIcons.tsx';
import { usePwaInstall } from './hooks/usePwaInstall.ts';
import { InstallAppSheet } from './components/InstallAppSheet.tsx';
import { useTrackerStore } from './hooks/useTrackerStore.ts';
import { useGistSync } from './lib/sync.ts';
import { computeStreaks } from './lib/stats.ts';
import { LoggerView } from './components/LoggerView.tsx';
import { WorkoutsView } from './components/WorkoutsView.tsx';
import { HistoryView } from './components/HistoryView.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { OnboardingTutorial, TUTORIAL_DONE_KEY } from './components/OnboardingTutorial.tsx';
import { WorkoutCompleteSheet } from './components/WorkoutCompleteSheet.tsx';
import type { NavTab, TrainingPartnerMode, WorkoutSession } from './types.ts';

const AnalyticsView = lazy(() =>
  import('./components/AnalyticsView.tsx').then((m) => ({ default: m.AnalyticsView })),
);

const HandleView = lazy(() =>
  import('./components/HandleView.tsx').then((m) => ({ default: m.HandleView })),
);

const TemplatesView = lazy(() =>
  import('./components/TemplatesView.tsx').then((m) => ({ default: m.TemplatesView })),
);

const SyncDialog = lazy(() =>
  import('./components/SyncDialog.tsx').then((m) => ({ default: m.SyncDialog })),
);

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  hash: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}[] = [
  { id: 'logger', label: 'Home', hash: 'home', icon: Home },
  { id: 'history', label: 'History', hash: 'history', icon: Calendar },
  { id: 'workouts', label: 'Workout', hash: 'workout', icon: RecordRingIcon },
  { id: 'analytics', label: 'Stats', hash: 'stats', icon: BarChart3 },
  { id: 'templates', label: 'Settings', hash: 'settings', icon: Sliders },
];

function parseHashRoute(): {
  tab: NavTab;
  subTab: 'stats' | 'handle';
  workoutMode: 'shooting' | 'handle';
} {
  const raw = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  if (raw === 'handle-stats') return { tab: 'analytics', subTab: 'handle', workoutMode: 'shooting' };
  if (raw === 'handle') return { tab: 'workouts', subTab: 'stats', workoutMode: 'handle' };
  const match = NAV_ITEMS.find((n) => n.hash === raw || n.id === raw);
  return { tab: match ? match.id : 'logger', subTab: 'stats', workoutMode: 'shooting' };
}

function buildHash(
  tab: NavTab,
  subTab: 'stats' | 'handle',
  workoutMode: 'shooting' | 'handle',
): string {
  if (tab === 'analytics' && subTab === 'handle') return '#handle-stats';
  if (tab === 'workouts' && workoutMode === 'handle') return '#handle';
  return `#${NAV_ITEMS.find((n) => n.id === tab)?.hash ?? 'home'}`;
}

function formatRelativeSync(iso?: string): string {
  if (!iso) return 'Not synced yet';
  const diffSec = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000));
  if (!Number.isFinite(diffSec)) return 'Synced';
  if (diffSec < 60) return 'Last synced just now';
  if (diffSec < 3600) return `Last synced ${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `Last synced ${Math.floor(diffSec / 3600)}h ago`;
  return `Last synced ${Math.floor(diffSec / 86400)}d ago`;
}

export default function App() {
  const initial = parseHashRoute();
  const [tab, setTab] = useState<NavTab>(initial.tab);
  const [routinePicked, setRoutinePicked] = useState(false);
  const [workoutMode, setWorkoutMode] = useState<'shooting' | 'handle'>(initial.workoutMode);
  const [handleInitialAction, setHandleInitialAction] = useState<'manual' | 'start' | null>(null);
  const [handleIsLive, setHandleIsLive] = useState(false);
  const [statsSubTab, setStatsSubTab] = useState<'stats' | 'handle'>(initial.subTab);
  const [syncOpen, setSyncOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [installSheetOpen, setInstallSheetOpen] = useState(false);
  const pwaInstall = usePwaInstall();

  const handleInstallApp = async () => {
    const result = await pwaInstall.promptInstall();
    if (result === 'manual') {
      setInstallSheetOpen(true);
    }
  };
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return window.localStorage.getItem('courtlog_theme_v1') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [accent, setAccent] = useState<string>(() => {
    try {
      return window.localStorage.getItem('courtlog_accent_v1') || 'silver';
    } catch {
      return 'silver';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.dataset.theme = 'light';
      root.classList.remove('dark');
    } else {
      delete root.dataset.theme;
      root.classList.add('dark');
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#EAECF0' : '#121316');
    try {
      window.localStorage.setItem('courtlog_theme_v1', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    if (accent && accent !== 'silver') {
      root.dataset.accent = accent;
    } else {
      delete root.dataset.accent;
    }
    try {
      window.localStorage.setItem('courtlog_accent_v1', accent);
    } catch {
      // ignore storage errors
    }
  }, [accent]);
  const [completedWorkout, setCompletedWorkout] = useState<{
    session: WorkoutSession;
    previous: WorkoutSession | null;
    newPRs: string[];
  } | null>(null);
  const store = useTrackerStore();

  useEffect(() => {
    const isLiveSession = handleIsLive || store.timer.status === 'running';
    if (isLiveSession) {
      document.body.dataset.liveSession = 'true';
    } else {
      delete document.body.dataset.liveSession;
    }
    return () => {
      delete document.body.dataset.liveSession;
    };
  }, [handleIsLive, store.timer.status]);

  // Auto-open full walkthrough tutorial once for brand-new users
  useEffect(() => {
    try {
      const done = window.localStorage.getItem(TUTORIAL_DONE_KEY) === '1';
      if (!done && store.sessions.length === 0 && store.handleSessions.length === 0) {
        setTutorialOpen(true);
      }
    } catch {
      // ignore storage errors
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const closeTutorial = () => {
    setTutorialOpen(false);
    try {
      window.localStorage.setItem(TUTORIAL_DONE_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };
  const sync = useGistSync(
    store.activeProfileId,
    store.syncState,
    store.localTick,
    store.replaceFromRemote,
  );

  const handleSaveSession = () => {
    const res = store.saveCurrentSession();
    if (res.ok && res.savedSession && !res.wasEdit) {
      setCompletedWorkout({
        session: res.savedSession,
        previous: res.previousSession ?? null,
        newPRs: res.newPRs ?? [],
      });
    }
    return res;
  };

  const hasActiveProgress =
    store.timer.status !== 'idle' ||
    store.editingSessionId !== null ||
    Object.values(store.draft.drills).some((d) => d.makes > 0 || (d.attempts ?? 0) > 0);

  // Sync URL hash for deep links & hardware Back button navigation
  useEffect(() => {
    const nextHash = buildHash(tab, statsSubTab, workoutMode);
    if (window.location.hash === '') {
      window.history.replaceState(null, '', nextHash);
    } else if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash);
    }
  }, [tab, statsSubTab, workoutMode]);

  useEffect(() => {
    const onHashChange = () => {
      const route = parseHashRoute();
      setTab(route.tab);
      setStatsSubTab(route.subTab);
      setWorkoutMode(route.workoutMode);
    };
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('popstate', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('popstate', onHashChange);
    };
  }, []);

  const handleSelectNav = (nextTab: NavTab) => {
    if (nextTab === 'workouts' && !hasActiveProgress) {
      setRoutinePicked(false);
    }
    setTab(nextTab);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  return (
    <div className="min-h-dvh text-[var(--text-primary)]">
      {/* Skip to main content for keyboard navigation */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-[var(--accent-primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-[var(--accent-on-primary)]"
      >
        Skip to main content
      </a>

      {/* Minimalist Top Header (padded below iOS status bar / Dynamic Island safe area) */}
      <header
        className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 backdrop-blur-xl"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 sm:gap-4 px-4 py-3 sm:px-6">
          <div className="flex shrink-0 items-center gap-2.5">
            <img
              src="./logo.png"
              alt=""
              width={40}
              height={40}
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
            className="hidden lg:flex shrink-0 items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--nav-glass-bg)] p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] backdrop-blur-2xl"
          >
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-tour={`nav-${id}`}
                  onClick={() => handleSelectNav(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`btn-tactile flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-xs font-semibold ${
                    active
                      ? 'bg-white/[0.14] text-[var(--accent-nav)] shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                      : 'text-white/85 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden={true} />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Install + Theme Toggle + Active Player + Private Gist Sync Pill */}
          <div className="flex shrink-0 items-center gap-2">
            {!pwaInstall.isInstalled && (pwaInstall.canNativeInstall || pwaInstall.isIOS) && (
              <button
                type="button"
                onClick={handleInstallApp}
                aria-label="Install CourtLog app"
                title="Install CourtLog to your home screen"
                className="btn-tactile flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
              >
                <Download className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="btn-tactile flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
            >
              {theme === 'dark' ? (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M20.2 14.4A8.5 8.5 0 1 1 9.6 3.8a6.7 6.7 0 0 0 10.6 10.6Z" />
                </svg>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSyncOpen(true)}
              title={
                sync.config.enabled
                  ? `${store.activeProfile.name} · ${formatRelativeSync(sync.config.lastSyncedAt)}`
                  : `${store.activeProfile.name} · Local only (click to sync PC & phone)`
              }
              aria-label={`Players and device sync (${store.activeProfile.name}, ${sync.status})`}
              className="btn-tactile flex min-h-[40px] items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-white hover:border-[var(--accent-primary)]"
            >
              <User className="h-3.5 w-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
              <span className="max-w-[88px] truncate">{store.activeProfile.name}</span>
              <span
                className="h-3.5 w-px bg-[var(--border-subtle)]"
                aria-hidden="true"
              />
              {sync.status === 'offline' ? (
                <CloudOff className="h-3.5 w-3.5 text-[var(--warn-text)] shrink-0" aria-hidden="true" />
              ) : (
                <Cloud
                  className={`h-3.5 w-3.5 shrink-0 ${
                    sync.status === 'synced'
                      ? 'text-[var(--make-text)]'
                      : sync.status === 'error'
                        ? 'text-[var(--miss-text)]'
                        : sync.status === 'syncing'
                          ? 'text-[var(--accent-primary)] animate-pulse'
                          : 'text-[var(--text-muted)]'
                  }`}
                  aria-hidden="true"
                />
              )}
            </button>

            <span className="hidden xl:inline-block whitespace-nowrap rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-semibold text-[var(--text-secondary)] tabular">
              {store.sessions.length + store.handleSessions.length} saved
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-4xl px-4 pt-5 sm:px-6 outline-none">
        {handleIsLive && (tab !== 'workouts' || workoutMode !== 'handle') && (
          <button
            type="button"
            onClick={() => {
              setWorkoutMode('handle');
              setTab('workouts');
            }}
            className="btn-tactile bball-surface mb-4 flex w-full min-h-[46px] items-center justify-between gap-2 rounded-2xl px-4 text-xs sm:text-sm font-extrabold uppercase tracking-wide"
          >
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-current animate-pulse" aria-hidden="true" />
              Handle Drills Running
            </span>
            <span>Tap to Return →</span>
          </button>
        )}

        <ErrorBoundary>
        {tab === 'logger' && (
          <LoggerView
            draft={store.draft}
            activeTemplate={store.activeTemplate}
            templates={store.templates}
            sessions={store.sessions}
            handleSessions={store.handleSessions}
            editingSessionId={store.editingSessionId}
            hasActiveProgress={hasActiveProgress}
            timer={store.timer}
            weeklyGoal={store.weeklyGoal}
            onUpdateWeeklyGoal={store.updateWeeklyGoal}
            onPauseTimer={store.pauseTimer}
            onResumeTimer={store.resumeTimer}
            onDateChange={store.setDraftDate}
            onSwitchTemplate={store.switchDraftTemplate}
            onResetDraft={store.resetDraft}
            onSaveSession={handleSaveSession}
            onOpenWorkouts={(pickFirst = false) => {
              setWorkoutMode('shooting');
              if (!pickFirst && !tutorialOpen && store.timer.status === 'idle' && !store.editingSessionId) {
                store.startTimer();
              }
              setRoutinePicked(!pickFirst);
              setTab('workouts');
              window.scrollTo({ top: 0, behavior: 'auto' });
            }}
            onOpenHandle={(action = null) => {
              setWorkoutMode('handle');
              setHandleInitialAction(action);
              setTab('workouts');
              window.scrollTo({ top: 0, behavior: 'auto' });
            }}
            onOpenHistory={() => {
              setTab('history');
              window.scrollTo({ top: 0, behavior: 'auto' });
            }}
            onOpenSync={() => setSyncOpen(true)}
          />
        )}

        {tab === 'workouts' && (
          <div className="space-y-4">
            {/* Unified Workout Mode Switcher: Shooting | Handle Drills */}
            {!handleIsLive && (
              <div
                role="tablist"
                data-tour="workout-switcher"
                aria-label="Workout type"
                className="grid grid-cols-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={workoutMode === 'shooting'}
                  onClick={() => setWorkoutMode('shooting')}
                  className={`btn-tactile flex min-h-[44px] items-center justify-center gap-2 rounded-full text-xs sm:text-sm font-bold ${
                    workoutMode === 'shooting'
                      ? 'pill-active'
                      : 'text-[var(--text-secondary)] hover:text-white'
                  }`}
                >
                  <RecordRingIcon className="h-4 w-4" />
                  <span>Shooting</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  data-tour="tab-handle"
                  aria-selected={workoutMode === 'handle'}
                  onClick={() => setWorkoutMode('handle')}
                  className={`btn-tactile flex min-h-[44px] items-center justify-center gap-2 rounded-full text-xs sm:text-sm font-bold ${
                    workoutMode === 'handle'
                      ? 'bball-surface'
                      : 'text-[var(--text-secondary)] hover:text-white'
                  }`}
                >
                  <Zap className="h-4 w-4" aria-hidden="true" />
                  <span>Handle Drills</span>
                </button>
              </div>
            )}

            {workoutMode === 'shooting' && (
              <WorkoutsView
                draft={store.draft}
                activeTemplate={store.activeTemplate}
                templates={store.templates}
                sessions={store.sessions}
                editingSessionId={store.editingSessionId}
                timer={store.timer}
                showRoutinePicker={!routinePicked && !hasActiveProgress}
                onChooseRoutine={(
                  templateId,
                  withTimer,
                  options?: { partnerMode?: TrainingPartnerMode; skippedDrillIds?: string[] },
                ) => {
                  if (templateId !== store.activeTemplate.id || options !== undefined) {
                    store.switchDraftTemplate(templateId, options);
                  }
                  if (withTimer && store.timer.status === 'idle') {
                    store.startTimer();
                  }
                  setRoutinePicked(true);
                }}
                onBackToPicker={() => setRoutinePicked(false)}
                onEditRoutines={() => {
                  setTab('templates');
                  window.scrollTo({ top: 0, behavior: 'auto' });
                }}
                onDiscardWorkout={() => {
                  store.resetDraft();
                  setRoutinePicked(false);
                }}
                onStartTimer={store.startTimer}
                onPauseTimer={store.pauseTimer}
                onResumeTimer={store.resumeTimer}
                onUpdateDrillLog={store.updateDrillLog}
                onToggleSkipDrill={store.toggleSkipDrill}
                onAddExtraDrill={store.addExtraDrillToDraft}
                onDateChange={store.setDraftDate}
                onMakesOnlyChange={store.setDraftMakesOnly}
                onPartnerModeChange={store.setDraftPartnerMode}
                onToggleMood={store.toggleMoodTag}
                onNotesChange={store.setDraftNotes}
                onSaveSession={handleSaveSession}
              />
            )}
          </div>
        )}

        {/* Keep HandleView mounted while live so accidental tab switches never lose an active sprint */}
        {((tab === 'workouts' && workoutMode === 'handle') || handleIsLive) && (
          <div className={tab === 'workouts' && workoutMode === 'handle' ? '' : 'hidden'}>
            <Suspense
              fallback={
                <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-muted)]">
                  Loading Handle Drills...
                </div>
              }
            >
              <HandleView
                key={store.activeProfileId}
                sessions={store.handleSessions}
                template={store.handleTemplate}
                presets={store.handleTemplates}
                activePresetId={store.activeHandlePreset?.id ?? ''}
                onSelectPreset={store.selectHandleTemplate}
                onCreatePreset={store.createHandleTemplate}
                onRenamePreset={store.renameHandleTemplate}
                onDeletePreset={store.deleteHandleTemplate}
                onAddSession={store.addHandleSession}
                onDeleteSession={store.deleteHandleSession}
                onUpdateTemplate={store.updateHandleTemplate}
                initialAction={handleInitialAction}
                onInitialActionConsumed={() => setHandleInitialAction(null)}
                onLiveStateChange={setHandleIsLive}
              />
            </Suspense>
          </div>
        )}

        {tab === 'history' && (
          <HistoryView
            sessions={store.sessions}
            handleSessions={store.handleSessions}
            templates={store.templates}
            onEditSession={(session) => {
              store.startEditingSession(session);
              setWorkoutMode('shooting');
              setRoutinePicked(true);
              setTab('workouts');
            }}
            onUpdateSessionDate={store.updateSessionDate}
            onDeleteSession={store.deleteSession}
            onUpdateHandleDate={store.updateHandleSessionDate}
            onDeleteHandleSession={store.deleteHandleSession}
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
              handleSessions={store.handleSessions}
              activeTemplate={store.activeTemplate}
              templates={store.templates}
              subTab={statsSubTab}
              onSubTabChange={setStatsSubTab}
            />
          </Suspense>
        )}

        {tab === 'templates' && (
          <Suspense
            fallback={
              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-muted)]">
                Loading Settings...
              </div>
            }
          >
            <TemplatesView
              templates={store.templates}
              sessions={store.sessions}
              activeTemplateId={store.activeTemplate.id}
              activeProfileId={store.activeProfileId}
              activeProfileName={store.activeProfile.name}
              syncStatus={sync.status}
              theme={theme}
              onThemeChange={setTheme}
              accent={accent}
              onAccentChange={setAccent}
              isAppInstalled={pwaInstall.isInstalled}
              onInstallApp={handleInstallApp}
              onOpenSync={() => setSyncOpen(true)}
              onReplayTutorial={() => {
                setTab('logger');
                setWorkoutMode('shooting');
                setStatsSubTab('stats');
                setRoutinePicked(false);
                setTutorialOpen(true);
                window.scrollTo({ top: 0, behavior: 'auto' });
              }}
              onSelectTemplate={(id) => {
                store.switchDraftTemplate(id);
                setTab('workouts');
              }}
              onUpsertTemplate={store.upsertTemplate}
              onDeleteTemplate={store.deleteTemplate}
              onImportBackup={store.importBackup}
            />
          </Suspense>
        )}
        </ErrorBoundary>
      </main>

      {installSheetOpen && (
        <InstallAppSheet
          isIOS={pwaInstall.isIOS}
          onClose={() => setInstallSheetOpen(false)}
        />
      )}

      {syncOpen && (
        <Suspense fallback={null}>
          <SyncDialog
            profiles={store.profiles}
            activeProfile={store.activeProfile}
            sync={sync}
            onSwitchProfile={store.switchProfile}
            onCreateProfile={store.createProfile}
            onRenameProfile={store.renameProfile}
            onDeleteProfile={store.deleteProfile}
            onClose={() => setSyncOpen(false)}
          />
        </Suspense>
      )}

      {tutorialOpen && (
        <OnboardingTutorial
          currentTab={tab}
          currentWorkoutMode={workoutMode}
          showingRoutinePicker={tab === 'workouts' && workoutMode === 'shooting' && !routinePicked && !hasActiveProgress}
          hasLoggedDemoShot={Object.values(store.draft.drills).some((d) => d.makes > 0)}
          onComplete={(cleanDemo) => {
            closeTutorial();
            if (cleanDemo && store.sessions.length === 0) {
              store.resetDraft();
              setRoutinePicked(false);
            }
            setWorkoutMode('shooting');
            setTab('logger');
          }}
        />
      )}

      {completedWorkout && (
        <WorkoutCompleteSheet
          session={completedWorkout.session}
          template={
            store.templates.find((t) => t.id === completedWorkout.session.templateId) ??
            store.activeTemplate
          }
          previous={completedWorkout.previous}
          prevTemplate={
            completedWorkout.previous
              ? (store.templates.find((t) => t.id === completedWorkout.previous!.templateId) ??
                store.templates[0] ??
                null)
              : null
          }
          newPRs={completedWorkout.newPRs}
          streakDays={
            computeStreaks(
              store.sessions,
              undefined,
              store.handleSessions.map((h) => h.date),
            ).current
          }
          onClose={() => setCompletedWorkout(null)}
        />
      )}

      {/* Floating Liquid Glass Bottom Pill Bar (below z-[60] modals so sheets always sit cleanly on top) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed left-3 right-3 z-40 lg:hidden pointer-events-none"
        style={{ bottom: 'var(--mobile-nav-bottom)' }}
      >
        <div className="pointer-events-auto mx-auto grid max-w-md grid-cols-5 items-center rounded-full border border-[var(--border-strong)] bg-[var(--nav-glass-bg)] p-1.5 shadow-[0_14px_40px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.2)] backdrop-blur-2xl">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                data-tour={`nav-${id}`}
                onClick={() => handleSelectNav(id)}
                aria-current={active ? 'page' : undefined}
                className={`btn-tactile flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-full px-1 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-white/[0.15] text-[var(--accent-nav)] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]'
                    : 'text-white/90 hover:text-white'
                }`}
              >
                <Icon className="h-[22px] w-[22px]" aria-hidden={true} />
                <span className="truncate leading-tight">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
