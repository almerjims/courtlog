import { useRef, useState } from 'react';
import { Check, Download, Plus, Trash2, Upload } from 'lucide-react';
import { exportBackupJSON } from '../lib/storage.ts';
import type {
  DrillCategory,
  ShotDirection,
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
  const [newDrillName, setNewDrillName] = useState('');
  const [newDrillTarget, setNewDrillTarget] = useState(10);
  const [newDrillCategory, setNewDrillCategory] = useState<DrillCategory>('midrange');
  const [newDrillDirection, setNewDrillDirection] = useState<ShotDirection>('neutral');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedTemplate = templates.find((t) => t.id === editingId) ?? templates[0];
  const totalTarget = selectedTemplate.blocks.reduce(
    (sum, b) => sum + b.drills.reduce((ds, d) => ds + d.targetMakes, 0),
    0,
  );

  const showStatus = (type: 'ok' | 'err', msg: string) => {
    setStatus({ type, msg });
    setTimeout(() => setStatus(null), 3200);
  };

  const handleTargetChange = (blockId: string, drillId: string, targetMakes: number) => {
    const clean = Math.max(1, Math.floor(targetMakes || 1));
    const next: WorkoutTemplate = {
      ...selectedTemplate,
      blocks: selectedTemplate.blocks.map((b) =>
        b.id !== blockId
          ? b
          : {
              ...b,
              drills: b.drills.map((d) =>
                d.id === drillId ? { ...d, targetMakes: clean } : d,
              ),
            },
      ),
    };
    onUpsertTemplate(next);
  };

  const handleAddDrillToLastBlock = () => {
    const trimmed = newDrillName.trim();
    if (!trimmed) return;
    const blockIndex = selectedTemplate.blocks.length - 1;
    const drill = {
      id: `drill-${Date.now()}`,
      name: trimmed,
      targetMakes: Math.max(1, newDrillTarget),
      category: newDrillCategory,
      direction: newDrillDirection,
    };
    const next: WorkoutTemplate = {
      ...selectedTemplate,
      blocks: selectedTemplate.blocks.map((b, i) =>
        i === blockIndex ? { ...b, drills: [...b.drills, drill] } : b,
      ),
    };
    onUpsertTemplate(next);
    setNewDrillName('');
    showStatus('ok', `Added "${trimmed}".`);
  };

  const handleRemoveDrill = (blockId: string, drillId: string) => {
    const next: WorkoutTemplate = {
      ...selectedTemplate,
      blocks: selectedTemplate.blocks.map((b) =>
        b.id !== blockId ? b : { ...b, drills: b.drills.filter((d) => d.id !== drillId) },
      ),
    };
    onUpsertTemplate(next);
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
          name: 'My Shots',
          drills: [
            {
              id: `drill-${Date.now()}-1`,
              name: '3-Pointers',
              targetMakes: 25,
              category: 'three',
              direction: 'neutral',
            },
            {
              id: `drill-${Date.now()}-2`,
              name: 'Free Throws',
              targetMakes: 10,
              category: 'freethrow',
              direction: 'neutral',
              editableTarget: true,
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
    <div className="space-y-5 pb-24 lg:pb-12">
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

      {/* Save / Restore Backup */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <h2 className="text-base sm:text-lg font-bold text-white">Backup Your Workouts</h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Download a backup file to keep your history safe or move it to another phone.
        </p>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="btn-tactile flex min-h-[48px] items-center gap-2 rounded-full bg-[var(--accent-primary)] px-5 text-sm font-extrabold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)]"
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
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => handleImportFile(e.target.files?.[0])}
          />
        </div>
      </section>

      {/* Routines */}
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
                onClick={() => setEditingId(t.id)}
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
              className="btn-tactile flex min-h-[42px] items-center gap-1.5 rounded-full border border-[var(--make-border)] bg-[var(--make-bg)] px-4 text-xs font-bold text-[var(--make-text)]"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Use This Routine</span>
            </button>
          )}
          {!selectedTemplate.isDefault && (
            <button
              type="button"
              onClick={() => {
                onDeleteTemplate(selectedTemplate.id);
                setEditingId(templates[0].id);
              }}
              className="btn-tactile flex min-h-[42px] items-center gap-1.5 rounded-full border border-[var(--miss-border)] bg-[var(--miss-bg)] px-4 text-xs font-bold text-[var(--miss-text)]"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Delete Routine</span>
            </button>
          )}
        </div>

        <div className="flex gap-2 border-t border-[var(--border-subtle)] pt-4">
          <input
            type="text"
            value={newRoutineName}
            onChange={(e) => setNewRoutineName(e.target.value)}
            placeholder="Make a new routine..."
            aria-label="New routine name"
            className="min-h-[46px] flex-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-4 text-sm text-white placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent-primary)]"
          />
          <button
            type="button"
            onClick={handleCreateRoutine}
            className="btn-tactile flex min-h-[46px] shrink-0 items-center gap-1.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 text-sm font-bold text-white"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add</span>
          </button>
        </div>
      </section>

      {/* Edit Goals */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <h3 className="text-base sm:text-lg font-bold text-white">
          Shot Goals — {selectedTemplate.name}
        </h3>

        <div className="space-y-3">
          {selectedTemplate.blocks.map((block) => (
            <div
              key={block.id}
              className="overflow-hidden rounded-2xl border border-[var(--border-subtle)]"
            >
              <div className="bg-[var(--bg-well)] px-4 py-2.5 text-xs font-bold text-[var(--text-secondary)]">
                {block.name}
              </div>
              <div className="divide-y divide-[var(--border-subtle)]">
                {block.drills.map((drill) => (
                  <div
                    key={drill.id}
                    className="flex items-center justify-between gap-2 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{drill.name}</div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        aria-label={`Goal for ${drill.name}`}
                        value={drill.targetMakes}
                        onChange={(e) =>
                          handleTargetChange(block.id, drill.id, parseInt(e.target.value, 10))
                        }
                        className="min-h-[42px] w-16 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-2 text-center text-sm font-bold text-white tabular outline-none focus:border-[var(--accent-primary)]"
                      />
                      {!selectedTemplate.isDefault && block.drills.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveDrill(block.id, drill.id)}
                          aria-label={`Remove ${drill.name}`}
                          className="btn-tactile flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--miss-border)] bg-[var(--miss-bg)] text-[var(--miss-text)]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {!selectedTemplate.isDefault && (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-4 space-y-2.5">
            <div className="text-xs font-bold text-[var(--text-secondary)]">Add a New Shot</div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <input
                type="text"
                value={newDrillName}
                onChange={(e) => setNewDrillName(e.target.value)}
                placeholder="Shot name (e.g., Corner 3s)"
                className="sm:col-span-5 min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-white outline-none"
              />
              <select
                value={newDrillCategory}
                onChange={(e) => setNewDrillCategory(e.target.value as DrillCategory)}
                aria-label="Shot type"
                className="sm:col-span-2 min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs font-semibold text-white"
              >
                <option value="warmup">Warmup</option>
                <option value="midrange">Mid-Range</option>
                <option value="three">3-Pointer</option>
                <option value="freethrow">Free Throw</option>
              </select>
              <select
                value={newDrillDirection}
                onChange={(e) => setNewDrillDirection(e.target.value as ShotDirection)}
                aria-label="Court side"
                className="sm:col-span-2 min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs font-semibold text-white"
              >
                <option value="neutral">Center</option>
                <option value="left">Left Side</option>
                <option value="right">Right Side</option>
              </select>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                value={newDrillTarget}
                onChange={(e) => setNewDrillTarget(Math.max(1, parseInt(e.target.value, 10) || 1))}
                aria-label="Goal makes"
                className="sm:col-span-1 min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-center text-sm font-bold text-white tabular"
              />
              <button
                type="button"
                onClick={handleAddDrillToLastBlock}
                className="btn-tactile sm:col-span-2 min-h-[44px] rounded-xl bg-[var(--accent-primary)] px-3 text-xs font-bold text-[var(--accent-on-primary)]"
              >
                Add Shot
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
