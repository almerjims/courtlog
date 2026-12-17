import { useState } from 'react';
import { BarChart3, Calendar, CircleDot, Sliders } from 'lucide-react';
import { useTrackerStore } from './hooks/useTrackerStore.ts';
import { LoggerView } from './components/LoggerView.tsx';
import { HistoryView } from './components/HistoryView.tsx';
import { AnalyticsView } from './components/AnalyticsView.tsx';
import { TemplatesView } from './components/TemplatesView.tsx';
import type { NavTab } from './types.ts';

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof CircleDot }[] = [
  { id: 'logger', label: 'Today', icon: CircleDot },
  { id: 'history', label: 'Past Days', icon: Calendar },
  { id: 'analytics', label: 'Stats', icon: BarChart3 },
  { id: 'templates', label: 'Settings', icon: Sliders },
];

export default function App() {
  const [tab, setTab] = useState<NavTab>('logger');
  const store = useTrackerStore();

  return (
    <div className="min-h-screen text-[var(--text-primary)]">
      {/* Clean, Friendly Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[#0E0F13]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-primary)] text-[var(--accent-on-primary)] shadow-[0_6px_20px_rgba(255,107,43,0.3)]"
              aria-hidden="true"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.3">
                <circle cx="12" cy="12" r="9" />
                <path d="M3.5 12h17" />
                <path d="M12 3a13 13 0 0 1 0 18" />
                <path d="M12 3a13 13 0 0 0 0 18" />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-extrabold leading-tight tracking-tight text-white">
                CourtLog
              </h1>
              <p className="text-xs font-medium text-[var(--text-muted)]">
                {store.activeTemplate.name}
              </p>
            </div>
          </div>

          {/* Desktop Navigation Pills */}
          <nav
            aria-label="Main navigation"
            className="hidden lg:flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
          >
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`btn-tactile flex min-h-[38px] items-center gap-2 rounded-full px-4 text-sm font-semibold ${
                    active
                      ? 'bg-white text-[#0E0F13] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Simple Saved Counter */}
          <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] tabular">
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
            onRecordMake={store.recordMake}
            onRecordMiss={store.recordMiss}
            onUndoLastShot={store.undoLastShot}
            onUpdateDrillLog={store.updateDrillLog}
            onDateChange={store.setDraftDate}
            onMakesOnlyChange={store.setDraftMakesOnly}
            onToggleMood={store.toggleMoodTag}
            onNotesChange={store.setDraftNotes}
            onSwitchTemplate={store.switchDraftTemplate}
            onResetDraft={store.resetDraft}
            onSaveSession={store.saveCurrentSession}
          />
        )}

        {tab === 'history' && (
          <HistoryView
            sessions={store.sessions}
            templates={store.templates}
            onEditSession={(session) => {
              store.startEditingSession(session);
              setTab('logger');
            }}
            onDeleteSession={store.deleteSession}
          />
        )}

        {tab === 'analytics' && (
          <AnalyticsView
            sessions={store.sessions}
            activeTemplate={store.activeTemplate}
          />
        )}

        {tab === 'templates' && (
          <TemplatesView
            templates={store.templates}
            sessions={store.sessions}
            activeTemplateId={store.activeTemplate.id}
            onSelectTemplate={(id) => {
              store.switchDraftTemplate(id);
              setTab('logger');
            }}
            onUpsertTemplate={store.upsertTemplate}
            onDeleteTemplate={store.deleteTemplate}
            onImportBackup={store.importBackup}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--border-subtle)] bg-[#0E0F13]/95 backdrop-blur-xl pb-safe lg:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-4 px-2 pt-1.5">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`btn-tactile flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-2xl text-xs font-semibold ${
                  active ? 'text-white' : 'text-[var(--text-muted)]'
                }`}
              >
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                    active ? 'bg-[var(--accent-primary)]/20 text-[var(--accent-primary)]' : ''
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
