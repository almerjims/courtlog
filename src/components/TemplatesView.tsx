import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Cloud,
  Copy,
  Download,
  FileSpreadsheet,
  HelpCircle,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from './AppIcons.tsx';
import {
  BUILTIN_TEMPLATES,
  getDrillDescription,
  templateSupportsPartnerMode,
} from '../data/defaultTemplate.ts';
import { buildSessionsCSV, todayISO } from '../lib/stats.ts';
import { exportBackupJSON } from '../lib/storage.ts';
import type { SyncStatus } from '../lib/sync.ts';
import { AddDrillForm } from './AddDrillForm.tsx';
import type {
  DrillCategory,
  ShotDirection,
  TemplateDrill,
  WorkoutSession,
  WorkoutTemplate,
} from '../types.ts';

interface TemplatesViewProps {
  templates: WorkoutTemplate[];
  sessions: WorkoutSession[];
  activeTemplateId: string;
  activeProfileId: string;
  activeProfileName: string;
  syncStatus: SyncStatus;
  theme: 'dark' | 'light';
  onThemeChange: (next: 'dark' | 'light') => void;
  accent: string;
  onAccentChange: (next: string) => void;
  isAppInstalled: boolean;
  onInstallApp: () => void;
  onOpenSync: () => void;
  onReplayTutorial: () => void;
  onSelectTemplate: (id: string) => void;
  onUpsertTemplate: (template: WorkoutTemplate) => void;
  onDeleteTemplate: (id: string) => void;
  onImportBackup: (rawJson: string) => { templateCount: number; sessionCount: number };
}

function moveItem<T>(arr: T[], from: number, to: number): T[] {
  if (to < 0 || to >= arr.length) return arr;
  const copy = [...arr];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

export function TemplatesView({
  templates,
  sessions,
  activeTemplateId,
  activeProfileId,
  activeProfileName,
  syncStatus,
  theme,
  onThemeChange,
  accent,
  onAccentChange,
  isAppInstalled,
  onInstallApp,
  onOpenSync,
  onReplayTutorial,
  onSelectTemplate,
  onUpsertTemplate,
  onDeleteTemplate,
  onImportBackup,
}: TemplatesViewProps) {
  const [editingId, setEditingId] = useState<string>(activeTemplateId);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [newRoutineName, setNewRoutineName] = useState('');
  const [newSectionName, setNewSectionName] = useState('');
  const [addingBlockId, setAddingBlockId] = useState<string | null>(null);
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const statusTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current !== null) window.clearTimeout(statusTimerRef.current);
    };
  }, []);

  const selectedTemplate = templates.find((t) => t.id === editingId) ?? templates[0];
  const builtinMatch = BUILTIN_TEMPLATES.find((b) => b.id === selectedTemplate.id);
  const totalTarget = selectedTemplate.blocks.reduce(
    (sum, b) => sum + b.drills.reduce((ds, d) => ds + d.targetMakes, 0),
    0,
  );

  const showStatus = (type: 'ok' | 'err', msg: string) => {
    setStatus({ type, msg });
    if (statusTimerRef.current !== null) window.clearTimeout(statusTimerRef.current);
    statusTimerRef.current = window.setTimeout(() => setStatus(null), 3200);
  };

  const updateSelected = (updater: (tpl: WorkoutTemplate) => WorkoutTemplate) => {
    onUpsertTemplate(updater(selectedTemplate));
  };

  const updateDrill = (
    blockId: string,
    drillId: string,
    patch: Partial<TemplateDrill>,
  ) => {
    updateSelected((tpl) => ({
      ...tpl,
      blocks: tpl.blocks.map((b) =>
        b.id !== blockId
          ? b
          : {
              ...b,
              drills: b.drills.map((d) => (d.id === drillId ? { ...d, ...patch } : d)),
            },
      ),
    }));
  };

  const handleAddDrill = (blockId: string, drill: TemplateDrill) => {
    updateSelected((tpl) => ({
      ...tpl,
      blocks: tpl.blocks.map((b) =>
        b.id === blockId ? { ...b, drills: [...b.drills, drill] } : b,
      ),
    }));
    setAddingBlockId(null);
    showStatus('ok', `Added "${drill.name}".`);
  };

  const handleAddSection = () => {
    const trimmed = newSectionName.trim();
    if (!trimmed) {
      showStatus('err', 'Enter a section name first.');
      return;
    }
    const blockId = `block-${Date.now()}`;
    updateSelected((tpl) => ({
      ...tpl,
      blocks: [
        ...tpl.blocks,
        {
          id: blockId,
          name: trimmed,
          drills: [
            {
              id: `drill-${Date.now()}`,
              name: 'New Shot',
              targetMakes: 10,
              category: 'midrange',
              direction: 'neutral',
            },
          ],
        },
      ],
    }));
    setNewSectionName('');
    showStatus('ok', `Added section "${trimmed}".`);
  };

  const handleCreateRoutine = () => {
    const trimmed = newRoutineName.trim();
    if (!trimmed) {
      showStatus('err', 'Enter a routine name first.');
      return;
    }
    const created: WorkoutTemplate = {
      id: `routine-${Date.now()}`,
      name: trimmed,
      blocks: [
        {
          id: `block-${Date.now()}`,
          name: 'Warmup',
          drills: [
            {
              id: `drill-${Date.now()}-1`,
              name: 'Form Shooting',
              targetMakes: 20,
              category: 'warmup',
              direction: 'neutral',
            },
          ],
        },
      ],
    };
    onUpsertTemplate(created);
    setEditingId(created.id);
    setNewRoutineName('');
    showStatus('ok', `Created "${trimmed}".`);
  };

  const handleDuplicateRoutine = () => {
    const now = Date.now();
    const copy: WorkoutTemplate = {
      id: `routine-${now}`,
      name: `${selectedTemplate.name} (Copy)`,
      blocks: selectedTemplate.blocks.map((b, bi) => ({
        ...b,
        id: `block-${now}-${bi}`,
        drills: b.drills.map((d, di) => ({
          ...d,
          id: `drill-${now}-${bi}-${di}`,
        })),
      })),
    };
    onUpsertTemplate(copy);
    setEditingId(copy.id);
    showStatus('ok', `Duplicated "${selectedTemplate.name}".`);
  };

  const handleResetBuiltin = () => {
    if (!builtinMatch) return;
    onUpsertTemplate(builtinMatch);
    showStatus('ok', `Reset "${builtinMatch.name}" to default.`);
  };

  const handleExport = () => {
    const json = exportBackupJSON(templates, sessions, activeProfileId);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `courtlog-backup-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showStatus('ok', `Saved backup file with ${sessions.length} workouts.`);
  };

  const handleExportCSV = () => {
    const csv = buildSessionsCSV(sessions, templates);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `courtlog-workouts-${todayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showStatus('ok', `Exported ${sessions.length} workouts to CSV.`);
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const res = onImportBackup(text);
      showStatus('ok', `Restored ${res.sessionCount} workouts!`);
    } catch (err) {
      showStatus('err', err instanceof Error ? err.message : 'Could not read that file.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-5 pb-32 lg:pb-12">
      {status && (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-2xl border px-4 py-3 text-sm font-bold ${
            status.type === 'ok'
              ? 'border-[var(--make-border)] bg-[var(--make-bg)] text-[var(--make-text)]'
              : 'border-[var(--miss-border)] bg-[var(--miss-bg)] text-[var(--miss-text)]'
          }`}
        >
          {status.msg}
        </div>
      )}

      {/* Appearance: Dark (Default) / Light Mode + Accent Color Picker */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white">Appearance</h2>
            <p className="mt-0.5 text-sm text-[var(--text-muted)]">
              Concrete blacktop dark mode is default. Switch to Light Mode or pick your court accent.
            </p>
          </div>
          <div
            role="radiogroup"
            aria-label="Theme mode"
            className="inline-flex rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] p-1"
          >
            <button
              type="button"
              role="radio"
              aria-checked={theme === 'dark'}
              onClick={() => onThemeChange('dark')}
              className={`btn-tactile min-h-[40px] rounded-full px-4 text-xs font-bold ${
                theme === 'dark'
                  ? 'bball-surface'
                  : 'text-[var(--text-secondary)] hover:text-white'
              }`}
            >
              Dark
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={theme === 'light'}
              onClick={() => onThemeChange('light')}
              className={`btn-tactile min-h-[40px] rounded-full px-4 text-xs font-bold ${
                theme === 'light'
                  ? 'bball-surface'
                  : 'text-[var(--text-secondary)] hover:text-white'
              }`}
            >
              Light
            </button>
          </div>
        </div>

        <div className="border-t border-[var(--border-subtle)] pt-3.5">
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2.5">
            Court Accent
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'silver', label: 'Chain Silver', swatch: '#CBD5E1' },
              { id: 'orange', label: 'Rim Orange', swatch: '#F25C19' },
              { id: 'crimson', label: 'Bred Red', swatch: '#E11D2E' },
              { id: 'volt', label: 'Court Volt', swatch: '#D4FF00' },
              { id: 'cobalt', label: 'Arena Blue', swatch: '#3B82F6' },
              { id: 'gold', label: 'Varsity Gold', swatch: '#E5A93B' },
            ].map((opt) => {
              const selected = accent === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onAccentChange(opt.id)}
                  aria-pressed={selected}
                  className={`btn-tactile inline-flex min-h-[38px] items-center gap-2 rounded-full border px-3 text-xs font-bold ${
                    selected
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)] hover:text-white'
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-black/20 shrink-0"
                    style={{ backgroundColor: opt.swatch }}
                    aria-hidden="true"
                  />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Sync & Players + Backup */}
      <section
        data-tour="settings-backup"
        className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white">
              Device Sync &amp; Backup ({activeProfileName})
            </h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Sync PC and phone privately via GitHub Gist, manage multiple players, or export a manual backup file.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onOpenSync}
            className="btn-tactile bball-surface flex min-h-[48px] items-center gap-2 rounded-full px-5 text-sm font-extrabold"
          >
            <Cloud className="h-4 w-4" aria-hidden="true" />
            <span>
              {syncStatus === 'synced' ? 'Players & Sync (Linked)' : 'Players & Device Sync'}
            </span>
          </button>

          {isAppInstalled ? (
            <span className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-[var(--make-border)] bg-[var(--make-bg)] px-5 text-sm font-bold text-[var(--make-text)]">
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>App Installed</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={onInstallApp}
              className="btn-tactile flex min-h-[48px] items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-5 text-sm font-bold text-white hover:border-[var(--accent-primary)]"
            >
              <Download className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>Install App</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExport}
            className="btn-tactile flex min-h-[48px] items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-5 text-sm font-bold text-white"
          >
            <Download className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>Save Backup ({sessions.length})</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="btn-tactile flex min-h-[48px] items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-5 text-sm font-bold text-white"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Restore Backup</span>
          </button>

          {sessions.length > 0 && (
            <button
              type="button"
              onClick={handleExportCSV}
              className="btn-tactile flex min-h-[48px] items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-5 text-sm font-bold text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-white"
            >
              <FileSpreadsheet className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          )}

          <button
            type="button"
            onClick={onReplayTutorial}
            className="btn-tactile flex min-h-[48px] items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-5 text-sm font-bold text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-white"
          >
            <HelpCircle className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>Replay Tutorial</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => handleImportFile(e.target.files?.[0])}
          />
        </div>
      </section>

      {/* Routine Picker & Create */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-bold text-white">Workout Routines</h2>
          <span className="rounded-full bg-[var(--bg-well)] px-3 py-1 text-xs font-bold text-[var(--accent-primary)] tabular">
            Goal: {totalTarget} makes
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {templates.map((t) => {
            const isSelected = t.id === selectedTemplate.id;
            const isActive = t.id === activeTemplateId;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setEditingId(t.id);
                  setAddingBlockId(null);
                  setConfirmKey(null);
                }}
                aria-pressed={isSelected}
                className={`btn-tactile flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-sm font-bold ${
                  isSelected
                    ? 'pill-active'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)] hover:text-white'
                }`}
              >
                <span>{t.name}</span>
                {isActive && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                      isSelected
                        ? 'bg-[var(--pill-active-text)]/15'
                        : 'bg-[var(--make-bg)] text-[var(--make-text)]'
                    }`}
                  >
                    Active
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedTemplate.id !== activeTemplateId && (
            <button
              type="button"
              onClick={() => {
                onSelectTemplate(selectedTemplate.id);
                showStatus('ok', `Switched to "${selectedTemplate.name}".`);
              }}
              className="btn-tactile flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--make-border)] bg-[var(--make-bg)] px-4 text-xs font-bold text-[var(--make-text)]"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Use Routine</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleDuplicateRoutine}
            className="btn-tactile flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-4 text-xs font-bold text-white"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Duplicate</span>
          </button>

          {builtinMatch ? (
            confirmKey === `reset:${selectedTemplate.id}` ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    handleResetBuiltin();
                    setConfirmKey(null);
                  }}
                  className="btn-tactile min-h-[44px] rounded-full bg-[var(--miss-solid-btn)] px-4 text-xs font-bold text-white"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmKey(null)}
                  className="btn-tactile min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmKey(`reset:${selectedTemplate.id}`)}
                className="btn-tactile flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-4 text-xs font-semibold text-[var(--text-secondary)] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Default</span>
              </button>
            )
          ) : confirmKey === `delete-tpl:${selectedTemplate.id}` ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const fallbackId = templates.find((t) => t.id !== selectedTemplate.id)?.id ?? templates[0].id;
                  onDeleteTemplate(selectedTemplate.id);
                  setEditingId(fallbackId);
                  setConfirmKey(null);
                  showStatus('ok', `Deleted "${selectedTemplate.name}".`);
                }}
                className="btn-tactile min-h-[44px] rounded-full bg-[var(--miss-solid-btn)] px-4 text-xs font-bold text-white"
              >
                Confirm Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmKey(null)}
                className="btn-tactile min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 text-xs font-semibold text-[var(--text-secondary)]"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmKey(`delete-tpl:${selectedTemplate.id}`)}
              className="btn-tactile flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--miss-border)] bg-[var(--miss-bg)] px-4 text-xs font-bold text-[var(--miss-text)]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Delete</span>
            </button>
          )}
        </div>

        <div className="flex gap-2 border-t border-[var(--border-subtle)] pt-4">
          <input
            type="text"
            value={newRoutineName}
            onChange={(e) => setNewRoutineName(e.target.value)}
            placeholder="Create a brand new routine..."
            aria-label="New routine name"
            className="min-h-[46px] flex-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-4 text-base sm:text-sm text-white placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)]"
          />
          <button
            type="button"
            onClick={handleCreateRoutine}
            className="btn-tactile flex min-h-[46px] shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-5 text-sm font-bold text-white"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New</span>
          </button>
        </div>
      </section>

      {/* Full Routine Builder */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="space-y-2">
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Routine Name
            </span>
            <input
              type="text"
              value={selectedTemplate.name}
              onChange={(e) => updateSelected((tpl) => ({ ...tpl, name: e.target.value }))}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 text-base font-bold text-white focus:border-[var(--accent-primary)]"
            />
          </label>
        </div>

        {/* Sections */}
        <div className="space-y-3.5">
          {selectedTemplate.blocks.map((block, bIdx) => (
            <div
              key={block.id}
              className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)]/40"
            >
              {/* Section Header: Rename, Reorder, Delete */}
              <div className="flex items-center justify-between gap-2 bg-[var(--bg-well)] px-3.5 py-2.5">
                <input
                  type="text"
                  aria-label="Section name"
                  value={block.name}
                  onChange={(e) =>
                    updateSelected((tpl) => ({
                      ...tpl,
                      blocks: tpl.blocks.map((b) =>
                        b.id === block.id ? { ...b, name: e.target.value } : b,
                      ),
                    }))
                  }
                  className="min-w-0 flex-1 bg-transparent text-base sm:text-sm font-bold text-white focus:text-[var(--accent-primary)]"
                />

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={bIdx === 0}
                    onClick={() =>
                      updateSelected((tpl) => ({
                        ...tpl,
                        blocks: moveItem(tpl.blocks, bIdx, bIdx - 1),
                      }))
                    }
                    aria-label={`Move ${block.name} up`}
                    className="btn-tactile flex h-11 w-11 items-center justify-center rounded-xl text-[var(--text-muted)] disabled:opacity-25 hover:text-white"
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={bIdx === selectedTemplate.blocks.length - 1}
                    onClick={() =>
                      updateSelected((tpl) => ({
                        ...tpl,
                        blocks: moveItem(tpl.blocks, bIdx, bIdx + 1),
                      }))
                    }
                    aria-label={`Move ${block.name} down`}
                    className="btn-tactile flex h-11 w-11 items-center justify-center rounded-xl text-[var(--text-muted)] disabled:opacity-25 hover:text-white"
                  >
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                  {selectedTemplate.blocks.length > 1 && (
                    confirmKey === `del-block:${block.id}` ? (
                      <button
                        type="button"
                        onClick={() => {
                          updateSelected((tpl) => ({
                            ...tpl,
                            blocks: tpl.blocks.filter((b) => b.id !== block.id),
                          }));
                          setConfirmKey(null);
                        }}
                        className="btn-tactile min-h-[44px] rounded-xl bg-[var(--miss-solid-btn)] px-3 text-xs font-bold text-white"
                      >
                        Delete?
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmKey(`del-block:${block.id}`)}
                        aria-label={`Delete section ${block.name}`}
                        className="btn-tactile flex h-11 w-11 items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--miss-text)]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Drills Inside Section */}
              <div className="divide-y divide-[var(--border-subtle)]">
                {block.drills.map((drill, dIdx) => (
                  <div key={drill.id} className="p-3.5 space-y-2.5">
                    <div className="flex items-end gap-2">
                      <label className="min-w-0 flex-1 space-y-1">
                        <span className="block text-xs font-semibold text-[var(--text-muted)]">
                          Drill Name
                        </span>
                        <input
                          type="text"
                          value={drill.name}
                          onChange={(e) =>
                            updateDrill(block.id, drill.id, { name: e.target.value })
                          }
                          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 min-h-[44px] text-base sm:text-sm font-semibold text-white focus:border-[var(--accent-primary)]"
                        />
                      </label>

                      <label className="w-20 shrink-0 space-y-1">
                        <span className="block text-xs font-semibold text-[var(--text-muted)] text-center">
                          Goal
                        </span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={1}
                          aria-label={`Goal for ${drill.name}`}
                          value={drill.targetMakes}
                          onChange={(e) =>
                            updateDrill(block.id, drill.id, {
                              targetMakes: Math.max(1, parseInt(e.target.value, 10) || 1),
                            })
                          }
                          className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-2 text-center text-base sm:text-sm font-bold text-white tabular focus:border-[var(--accent-primary)]"
                        />
                      </label>
                    </div>

                    <label className="block space-y-1">
                      <span className="block text-xs font-semibold text-[var(--text-muted)]">
                        {templateSupportsPartnerMode(selectedTemplate)
                          ? 'How to do it — Solo (shown on court)'
                          : 'How to do it (shown on court)'}
                      </span>
                      <input
                        type="text"
                        value={drill.description ?? ''}
                        placeholder={
                          getDrillDescription({ id: drill.id, name: drill.name }, 'solo') ??
                          'e.g. Start at right wing, 1 hard dribble left to the elbow, pull up'
                        }
                        onChange={(e) =>
                          updateDrill(block.id, drill.id, {
                            description: e.target.value || undefined,
                          })
                        }
                        className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 text-base sm:text-xs text-white placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)]"
                      />
                    </label>

                    {(templateSupportsPartnerMode(selectedTemplate) || drill.partnerDescription) && (
                      <label className="block space-y-1">
                        <span className="block text-xs font-semibold text-[var(--text-muted)]">
                          How to do it — {selectedTemplate.partnerLabel ?? 'With Partner'} (shown on court)
                        </span>
                        <input
                          type="text"
                          value={drill.partnerDescription ?? ''}
                          placeholder={
                            getDrillDescription({ id: drill.id, name: drill.name }, 'partner') ??
                            'e.g. Partner rebounds, passes on target, and plays controlled closeouts'
                          }
                          onChange={(e) =>
                            updateDrill(block.id, drill.id, {
                              partnerDescription: e.target.value || undefined,
                            })
                          }
                          className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 text-base sm:text-xs text-white placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)]"
                        />
                      </label>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={drill.category}
                          onChange={(e) =>
                            updateDrill(block.id, drill.id, {
                              category: e.target.value as DrillCategory,
                            })
                          }
                          aria-label="Shot type"
                          className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 text-base sm:text-xs font-semibold text-[var(--text-secondary)]"
                        >
                          <option value="warmup">Warmup / Finish</option>
                          <option value="midrange">Mid-Range</option>
                          <option value="three">3-Pointer</option>
                          <option value="freethrow">Free Throw</option>
                        </select>

                        <select
                          value={drill.direction}
                          onChange={(e) =>
                            updateDrill(block.id, drill.id, {
                              direction: e.target.value as ShotDirection,
                            })
                          }
                          aria-label="Court side"
                          className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 text-base sm:text-xs font-semibold text-[var(--text-secondary)]"
                        >
                          <option value="neutral">Center</option>
                          <option value="left">Left Side</option>
                          <option value="right">Right Side</option>
                        </select>

                        <button
                          type="button"
                          onClick={() =>
                            updateDrill(block.id, drill.id, {
                              trackStreak: !drill.trackStreak,
                            })
                          }
                          aria-pressed={!!drill.trackStreak}
                          className={`btn-tactile min-h-[44px] rounded-xl border px-3 text-xs font-bold ${
                            drill.trackStreak
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-muted)]'
                          }`}
                        >
                          In a row
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={dIdx === 0}
                          onClick={() =>
                            updateSelected((tpl) => ({
                              ...tpl,
                              blocks: tpl.blocks.map((b) =>
                                b.id === block.id
                                  ? { ...b, drills: moveItem(b.drills, dIdx, dIdx - 1) }
                                  : b,
                              ),
                            }))
                          }
                          aria-label={`Move ${drill.name} up`}
                          className="btn-tactile flex h-11 w-11 items-center justify-center rounded-xl text-[var(--text-muted)] disabled:opacity-25 hover:text-white"
                        >
                          <ArrowUp className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={dIdx === block.drills.length - 1}
                          onClick={() =>
                            updateSelected((tpl) => ({
                              ...tpl,
                              blocks: tpl.blocks.map((b) =>
                                b.id === block.id
                                  ? { ...b, drills: moveItem(b.drills, dIdx, dIdx + 1) }
                                  : b,
                              ),
                            }))
                          }
                          aria-label={`Move ${drill.name} down`}
                          className="btn-tactile flex h-11 w-11 items-center justify-center rounded-xl text-[var(--text-muted)] disabled:opacity-25 hover:text-white"
                        >
                          <ArrowDown className="h-4 w-4" aria-hidden="true" />
                        </button>
                        {block.drills.length > 1 && (
                          confirmKey === `del-drill:${drill.id}` ? (
                            <button
                              type="button"
                              onClick={() => {
                                updateSelected((tpl) => ({
                                  ...tpl,
                                  blocks: tpl.blocks.map((b) =>
                                    b.id === block.id
                                      ? { ...b, drills: b.drills.filter((d) => d.id !== drill.id) }
                                      : b,
                                  ),
                                }));
                                setConfirmKey(null);
                              }}
                              className="btn-tactile min-h-[44px] rounded-xl bg-[var(--miss-solid-btn)] px-3 text-xs font-bold text-white"
                            >
                              Delete?
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmKey(`del-drill:${drill.id}`)}
                              aria-label={`Remove ${drill.name}`}
                              className="btn-tactile flex h-11 w-11 items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--miss-text)]"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add Drill Inline Per Section */}
              <div className="border-t border-[var(--border-subtle)] p-3">
                {addingBlockId === block.id ? (
                  <AddDrillForm
                    placeholder="e.g., Corner Drift 3s"
                    idPrefix="drill"
                    onAdd={(drill) => handleAddDrill(block.id, drill)}
                    onCancel={() => setAddingBlockId(null)}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddingBlockId(block.id)}
                    className="btn-tactile inline-flex min-h-[44px] items-center gap-1.5 px-1 text-xs font-bold text-[var(--accent-primary)] hover:underline"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Add drill to {block.name}</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Add New Section */}
        <div className="flex gap-2 border-t border-[var(--border-subtle)] pt-4">
          <input
            type="text"
            value={newSectionName}
            onChange={(e) => setNewSectionName(e.target.value)}
            placeholder="Add new section (e.g., Off-the-Dribble 3s)..."
            aria-label="New section name"
            className="min-h-[46px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 text-base sm:text-sm text-white placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)]"
          />
          <button
            type="button"
            onClick={handleAddSection}
            className="btn-tactile flex min-h-[46px] shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-5 text-xs font-bold text-white"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Section</span>
          </button>
        </div>
      </section>
    </div>
  );
}
