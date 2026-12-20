import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { BUILTIN_TEMPLATES } from '../data/defaultTemplate.ts';
import { buildSessionsCSV } from '../lib/stats.ts';
import { exportBackupJSON } from '../lib/storage.ts';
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
  const [newDrillName, setNewDrillName] = useState('');
  const [newDrillTarget, setNewDrillTarget] = useState(10);
  const [newDrillCategory, setNewDrillCategory] = useState<DrillCategory>('midrange');
  const [newDrillDirection, setNewDrillDirection] = useState<ShotDirection>('neutral');
  const [newDrillStreak, setNewDrillStreak] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedTemplate = templates.find((t) => t.id === editingId) ?? templates[0];
  const builtinMatch = BUILTIN_TEMPLATES.find((b) => b.id === selectedTemplate.id);
  const totalTarget = selectedTemplate.blocks.reduce(
    (sum, b) => sum + b.drills.reduce((ds, d) => ds + d.targetMakes, 0),
    0,
  );

  const showStatus = (type: 'ok' | 'err', msg: string) => {
    setStatus({ type, msg });
    setTimeout(() => setStatus(null), 3200);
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

  const handleAddDrill = (blockId: string) => {
    const trimmed = newDrillName.trim();
    if (!trimmed) return;
    const drill: TemplateDrill = {
      id: `drill-${Date.now()}`,
      name: trimmed,
      targetMakes: Math.max(1, newDrillTarget),
      category: newDrillCategory,
      direction: newDrillDirection,
      trackStreak: newDrillStreak,
    };
    updateSelected((tpl) => ({
      ...tpl,
      blocks: tpl.blocks.map((b) =>
        b.id === blockId ? { ...b, drills: [...b.drills, drill] } : b,
      ),
    }));
    setNewDrillName('');
    setNewDrillTarget(10);
    setNewDrillStreak(false);
    setAddingBlockId(null);
    showStatus('ok', `Added "${trimmed}".`);
  };

  const handleAddSection = () => {
    const trimmed = newSectionName.trim();
    if (!trimmed) return;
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
    if (!trimmed) return;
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
    const json = exportBackupJSON(templates, sessions);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `courtlog-backup-${new Date().toISOString().slice(0, 10)}.json`;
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
    a.download = `courtlog-workouts-${new Date().toISOString().slice(0, 10)}.csv`;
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

      {/* Backup */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <h2 className="text-base sm:text-lg font-bold text-white">Backup Your Workouts</h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Download a backup file to keep your history safe or move it to another phone.
        </p>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="btn-tactile bball-surface flex min-h-[48px] items-center gap-2 rounded-full px-5 text-sm font-extrabold"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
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
                }}
                className={`btn-tactile flex min-h-[42px] items-center gap-2 rounded-full border px-4 text-sm font-bold ${
                  isSelected
                    ? 'border-white bg-white text-[#0E0F13]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)] hover:text-white'
                }`}
              >
                <span>{t.name}</span>
                {isActive && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      isSelected
                        ? 'bg-[#0E0F13]/15 text-[#0E0F13]'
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
              className="btn-tactile flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--make-border)] bg-[var(--make-bg)] px-4 text-xs font-bold text-[var(--make-text)]"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Use Routine</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleDuplicateRoutine}
            className="btn-tactile flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-4 text-xs font-bold text-white"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Duplicate</span>
          </button>

          {builtinMatch ? (
            <button
              type="button"
              onClick={handleResetBuiltin}
              className="btn-tactile flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-4 text-xs font-semibold text-[var(--text-secondary)] hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Default</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onDeleteTemplate(selectedTemplate.id);
                setEditingId(templates[0].id);
              }}
              className="btn-tactile flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--miss-border)] bg-[var(--miss-bg)] px-4 text-xs font-bold text-[var(--miss-text)]"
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
            className="min-h-[46px] flex-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-4 text-sm text-white placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent-primary)]"
          />
          <button
            type="button"
            onClick={handleCreateRoutine}
            className="btn-tactile flex min-h-[46px] shrink-0 items-center gap-1.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 text-sm font-bold text-white"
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
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Routine Name
            </span>
            <input
              type="text"
              value={selectedTemplate.name}
              onChange={(e) => updateSelected((tpl) => ({ ...tpl, name: e.target.value }))}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 text-base font-bold text-white outline-none focus:border-[var(--accent-primary)]"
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
                  className="min-w-0 flex-1 bg-transparent text-sm font-bold text-white outline-none focus:text-[var(--accent-primary)]"
                />

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={bIdx === 0}
                    onClick={() =>
                      updateSelected((tpl) => ({
                        ...tpl,
                        blocks: moveItem(tpl.blocks, bIdx, bIdx - 1),
                      }))
                    }
                    aria-label="Move section up"
                    className="btn-tactile flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] disabled:opacity-25 hover:text-white"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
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
                    aria-label="Move section down"
                    className="btn-tactile flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] disabled:opacity-25 hover:text-white"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  {selectedTemplate.blocks.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateSelected((tpl) => ({
                          ...tpl,
                          blocks: tpl.blocks.filter((b) => b.id !== block.id),
                        }))
                      }
                      aria-label={`Delete section ${block.name}`}
                      className="btn-tactile flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--miss-text)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {/* Drills Inside Section */}
              <div className="divide-y divide-[var(--border-subtle)]">
                {block.drills.map((drill, dIdx) => (
                  <div key={drill.id} className="p-3.5 space-y-2.5">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        aria-label="Drill name"
                        value={drill.name}
                        onChange={(e) =>
                          updateDrill(block.id, drill.id, { name: e.target.value })
                        }
                        className="min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 min-h-[40px] text-sm font-semibold text-white outline-none focus:border-[var(--accent-primary)]"
                      />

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
                        className="min-h-[40px] w-16 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-2 text-center text-sm font-bold text-white tabular outline-none focus:border-[var(--accent-primary)]"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <select
                          value={drill.category}
                          onChange={(e) =>
                            updateDrill(block.id, drill.id, {
                              category: e.target.value as DrillCategory,
                            })
                          }
                          aria-label="Shot type"
                          className="min-h-[34px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-well)] px-2 text-[11px] font-semibold text-[var(--text-secondary)]"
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
                          className="min-h-[34px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-well)] px-2 text-[11px] font-semibold text-[var(--text-secondary)]"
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
                          className={`btn-tactile min-h-[34px] rounded-lg border px-2.5 text-[11px] font-bold ${
                            drill.trackStreak
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-muted)]'
                          }`}
                        >
                          In a row
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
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
                          aria-label="Move drill up"
                          className="btn-tactile flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] disabled:opacity-25 hover:text-white"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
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
                          aria-label="Move drill down"
                          className="btn-tactile flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] disabled:opacity-25 hover:text-white"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        {block.drills.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateSelected((tpl) => ({
                                ...tpl,
                                blocks: tpl.blocks.map((b) =>
                                  b.id === block.id
                                    ? { ...b, drills: b.drills.filter((d) => d.id !== drill.id) }
                                    : b,
                                ),
                              }))
                            }
                            aria-label={`Remove ${drill.name}`}
                            className="btn-tactile flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--miss-text)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add Drill Inline Per Section */}
              <div className="border-t border-[var(--border-subtle)] p-3">
                {addingBlockId === block.id ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                      <input
                        type="text"
                        value={newDrillName}
                        onChange={(e) => setNewDrillName(e.target.value)}
                        placeholder="Shot name (e.g., Corner Drift 3s)"
                        className="sm:col-span-5 min-h-[42px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 text-sm text-white outline-none focus:border-[var(--accent-primary)]"
                      />
                      <select
                        value={newDrillCategory}
                        onChange={(e) => setNewDrillCategory(e.target.value as DrillCategory)}
                        aria-label="New shot type"
                        className="sm:col-span-2 min-h-[42px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-2 text-xs font-semibold text-white"
                      >
                        <option value="warmup">Warmup</option>
                        <option value="midrange">Mid-Range</option>
                        <option value="three">3-Pointer</option>
                        <option value="freethrow">Free Throw</option>
                      </select>
                      <select
                        value={newDrillDirection}
                        onChange={(e) => setNewDrillDirection(e.target.value as ShotDirection)}
                        aria-label="New shot side"
                        className="sm:col-span-2 min-h-[42px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-2 text-xs font-semibold text-white"
                      >
                        <option value="neutral">Center</option>
                        <option value="left">Left</option>
                        <option value="right">Right</option>
                      </select>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        value={newDrillTarget}
                        onChange={(e) =>
                          setNewDrillTarget(Math.max(1, parseInt(e.target.value, 10) || 1))
                        }
                        aria-label="New shot goal"
                        className="sm:col-span-1 min-h-[42px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-2 text-center text-sm font-bold text-white tabular"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddDrill(block.id)}
                        className="btn-tactile bball-surface sm:col-span-2 min-h-[42px] rounded-xl px-3 text-xs font-bold"
                      >
                        Add
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-[var(--text-secondary)]">
                        <input
                          type="checkbox"
                          checked={newDrillStreak}
                          onChange={(e) => setNewDrillStreak(e.target.checked)}
                          className="h-3.5 w-3.5 accent-[var(--accent-primary)] rounded"
                        />
                        <span>Track "In a row" streak</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setAddingBlockId(null)}
                        className="text-[var(--text-muted)] hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddingBlockId(block.id)}
                    className="btn-tactile inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent-primary)] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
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
            className="min-h-[44px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 text-sm text-white placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent-primary)]"
          />
          <button
            type="button"
            onClick={handleAddSection}
            className="btn-tactile flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 text-xs font-bold text-white"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Section</span>
          </button>
        </div>
      </section>
    </div>
  );
}
