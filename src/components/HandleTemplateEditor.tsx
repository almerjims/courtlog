import { useRef, useState } from 'react';
import { useModalDialog } from '../hooks/useModalDialog.ts';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  X,
} from './AppIcons.tsx';
import {
  HANDLE_DRILL_LIBRARY,
  cloneBlocks,
  createDefaultHandleTemplate,
  formatDrillMeta,
} from '../lib/handleEngine.ts';
import type {
  HandleDrill,
  HandleDrillType,
  HandleRoutineTemplate,
  HandleTierConfig,
  HandleWorkoutKey,
} from '../types/handle.ts';

interface HandleTemplateEditorProps {
  template: HandleRoutineTemplate;
  initialWorkout: HandleWorkoutKey;
  tier: HandleTierConfig;
  onSave: (next: HandleRoutineTemplate) => void;
  onClose: () => void;
}

function moveItem<T>(arr: T[], from: number, to: number): T[] {
  if (to < 0 || to >= arr.length) return arr;
  const copy = [...arr];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

const DRILL_TYPE_LABELS: Record<HandleDrillType, string> = {
  interval: 'Timed Interval',
  countdown: 'Countdown',
  reps: 'Reps / Sets',
  live_attacks: 'Live Attacks',
};

export function HandleTemplateEditor({
  template,
  initialWorkout,
  tier,
  onSave,
  onClose,
}: HandleTemplateEditorProps) {
  const [draft, setDraft] = useState<HandleRoutineTemplate>(() => ({
    A: cloneBlocks(template.A),
    B: cloneBlocks(template.B),
  }));
  const [workoutKey, setWorkoutKey] = useState<HandleWorkoutKey>(initialWorkout);
  const [editingDrillId, setEditingDrillId] = useState<string | null>(null);
  const [swappingDrill, setSwappingDrill] = useState<{ blockId: string; drillId: string } | null>(
    null,
  );
  const [addingBlockId, setAddingBlockId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newCue, setNewCue] = useState('');
  const [newType, setNewType] = useState<HandleDrillType>('countdown');
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteDrillKey, setConfirmDeleteDrillKey] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useModalDialog(dialogRef, true, onClose);

  const blocks = draft[workoutKey];

  const updateBlocks = (updater: (cur: HandleRoutineTemplate['A']) => HandleRoutineTemplate['A']) => {
    setDraft((prev) => ({
      ...prev,
      [workoutKey]: updater(prev[workoutKey]),
    }));
  };

  const updateDrill = (blockId: string, drillId: string, patch: Partial<HandleDrill>) => {
    updateBlocks((cur) =>
      cur.map((b) =>
        b.id !== blockId
          ? b
          : {
              ...b,
              drills: b.drills.map((d) => (d.id === drillId ? { ...d, ...patch } : d)),
            },
      ),
    );
  };

  const handleAddDrill = (blockId: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const drill: HandleDrill = {
      id: `custom-${Date.now()}`,
      name: trimmed,
      cue: newCue.trim() || 'Stay low, eyes up, snap every dribble hard',
      type: newType,
    };
    updateBlocks((cur) =>
      cur.map((b) => (b.id === blockId ? { ...b, drills: [...b.drills, drill] } : b)),
    );
    setNewName('');
    setNewCue('');
    setAddingBlockId(null);
  };

  const handleResetDefault = () => {
    const fresh = createDefaultHandleTemplate();
    setDraft(fresh);
    setConfirmReset(false);
    setEditingDrillId(null);
    setSwappingDrill(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="handle-editor-title"
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="sheet-enter flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)] pb-[env(safe-area-inset-bottom,0px)] shadow-2xl outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
          <div>
            <h2
              id="handle-editor-title"
              className="font-display text-xl font-bold uppercase tracking-wide text-white"
            >
              Edit Handle Routine
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Leave timing blank for Auto (scales with Tier {tier.level}: {tier.name})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="btn-tactile flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)] hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Workout A / B Switcher + Reset */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-well)]/60 px-5 py-3">
          <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] p-1">
            {(['A', 'B'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setWorkoutKey(k);
                  setEditingDrillId(null);
                  setSwappingDrill(null);
                }}
                className={`btn-tactile min-h-[36px] rounded-full px-4 text-xs font-bold ${
                  workoutKey === k
                    ? 'pill-active'
                    : 'text-[var(--text-muted)] hover:text-white'
                }`}
              >
                Workout {k}
              </button>
            ))}
          </div>

          {confirmReset ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleResetDefault}
                className="btn-tactile keep-white min-h-[44px] rounded-full bg-[var(--miss-solid-btn)] px-4 text-xs font-bold text-white"
              >
                Tap to Reset Defaults
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="btn-tactile flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                aria-label="Cancel reset"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="btn-tactile flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset to Default</span>
            </button>
          )}
        </div>

        {/* Scrollable Blocks */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {blocks.map((block) => (
            <div
              key={block.id}
              className={`rounded-2xl border transition-opacity ${
                block.enabled
                  ? 'border-[var(--border-subtle)] bg-[var(--bg-well)]/70'
                  : 'border-[var(--border-subtle)]/50 bg-[var(--bg-well)]/30 opacity-60'
              }`}
            >
              {/* Block Header with Enable Toggle */}
              <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-primary)]">
                    Block {block.blockNumber} · {block.targetMinutes} min
                  </div>
                  <div className="text-sm font-bold leading-snug text-white break-words">
                    {block.title}
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={block.enabled}
                  onClick={() =>
                    updateBlocks((cur) =>
                      cur.map((b) => (b.id === block.id ? { ...b, enabled: !b.enabled } : b)),
                    )
                  }
                  className={`btn-tactile min-h-[34px] rounded-full border px-3 text-xs font-bold ${
                    block.enabled
                      ? 'border-[var(--make-border)] bg-[var(--make-bg)] text-[var(--make-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                  }`}
                >
                  {block.enabled ? 'Enabled' : 'Skipped'}
                </button>
              </div>

              {/* Drills List */}
              {block.enabled && (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {block.drills.map((drill, dIdx) => {
                    const isEditing = editingDrillId === drill.id;
                    const isSwapping =
                      swappingDrill?.blockId === block.id && swappingDrill?.drillId === drill.id;
                    const hasCustomOverride =
                      drill.workSeconds !== undefined ||
                      drill.restSeconds !== undefined ||
                      drill.rounds !== undefined ||
                      drill.durationSeconds !== undefined ||
                      drill.repsPerSide !== undefined ||
                      drill.sets !== undefined ||
                      drill.targetReps !== undefined;

                    return (
                      <div key={drill.id} className="p-3.5 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold leading-snug text-white break-words">
                                {drill.name}
                              </span>
                              <span className="shrink-0 rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                                {hasCustomOverride ? 'Custom' : 'Auto (Tier)'}
                              </span>
                            </div>
                            <div className="mt-0.5 text-xs text-[var(--text-muted)] tabular">
                              {formatDrillMeta(drill, block.blockNumber, tier)}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setSwappingDrill(
                                  isSwapping ? null : { blockId: block.id, drillId: drill.id },
                                )
                              }
                              title="Swap drill from library"
                              aria-label={`Swap ${drill.name}`}
                              className={`btn-tactile flex h-11 w-11 items-center justify-center rounded-xl border text-xs ${
                                isSwapping
                                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-white'
                              }`}
                            >
                              <RefreshCw className="h-4 w-4" aria-hidden="true" />
                            </button>

                            <button
                              type="button"
                              onClick={() => setEditingDrillId(isEditing ? null : drill.id)}
                              className={`btn-tactile min-h-[44px] rounded-xl border px-3 text-xs font-bold ${
                                isEditing
                                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-white'
                              }`}
                            >
                              {isEditing ? 'Done' : 'Edit'}
                            </button>

                            <button
                              type="button"
                              disabled={dIdx === 0}
                              onClick={() =>
                                updateBlocks((cur) =>
                                  cur.map((b) =>
                                    b.id === block.id
                                      ? { ...b, drills: moveItem(b.drills, dIdx, dIdx - 1) }
                                      : b,
                                  ),
                                )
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
                                updateBlocks((cur) =>
                                  cur.map((b) =>
                                    b.id === block.id
                                      ? { ...b, drills: moveItem(b.drills, dIdx, dIdx + 1) }
                                      : b,
                                  ),
                                )
                              }
                              aria-label={`Move ${drill.name} down`}
                              className="btn-tactile flex h-11 w-11 items-center justify-center rounded-xl text-[var(--text-muted)] disabled:opacity-25 hover:text-white"
                            >
                              <ArrowDown className="h-4 w-4" aria-hidden="true" />
                            </button>

                            {block.drills.length > 1 &&
                              (confirmDeleteDrillKey === `${block.id}:${drill.id}` ? (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      updateBlocks((cur) =>
                                        cur.map((b) =>
                                          b.id === block.id
                                            ? {
                                                ...b,
                                                drills: b.drills.filter((d) => d.id !== drill.id),
                                              }
                                            : b,
                                        ),
                                      );
                                      setConfirmDeleteDrillKey(null);
                                    }}
                                    className="btn-tactile keep-white min-h-[44px] rounded-xl bg-[var(--miss-solid-btn)] px-3 text-xs font-bold text-white"
                                  >
                                    Delete?
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteDrillKey(null)}
                                    aria-label="Cancel delete"
                                    className="btn-tactile flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                                  >
                                    <X className="h-4 w-4" aria-hidden="true" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmDeleteDrillKey(`${block.id}:${drill.id}`)
                                  }
                                  aria-label={`Delete ${drill.name}`}
                                  className="btn-tactile flex h-11 w-11 items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--miss-text)]"
                                >
                                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                                </button>
                              ))}
                          </div>
                        </div>

                        {/* Quick Swap Picker */}
                        {isSwapping && (
                          <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2.5 space-y-1.5">
                            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                              Swap with drill from library
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto">
                              {HANDLE_DRILL_LIBRARY.map((lib) => (
                                <button
                                  key={lib.name}
                                  type="button"
                                  onClick={() => {
                                    updateDrill(block.id, drill.id, {
                                      name: lib.name,
                                      cue: lib.cue,
                                      type: lib.type,
                                    });
                                    setSwappingDrill(null);
                                  }}
                                  className="btn-tactile rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-well)] px-2.5 py-2 text-left hover:border-[var(--accent-primary)]"
                                >
                                  <div className="text-xs font-semibold leading-snug text-white break-words">
                                    {lib.name}
                                  </div>
                                  <div className="text-[10px] text-[var(--text-muted)] truncate">
                                    {DRILL_TYPE_LABELS[lib.type]}
                                  </div>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Inline Drill Editor */}
                        {isEditing && (
                          <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <label className="block space-y-1">
                                <span className="text-xs font-semibold text-[var(--text-muted)]">
                                  Drill Name
                                </span>
                                <input
                                  type="text"
                                  value={drill.name}
                                  onChange={(e) =>
                                    updateDrill(block.id, drill.id, { name: e.target.value })
                                  }
                                  className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 text-base sm:text-xs font-semibold text-white focus:border-[var(--accent-primary)]"
                                />
                              </label>

                              <label className="block space-y-1">
                                <span className="text-xs font-semibold text-[var(--text-muted)]">
                                  Drill Type
                                </span>
                                <select
                                  value={drill.type}
                                  onChange={(e) =>
                                    updateDrill(block.id, drill.id, {
                                      type: e.target.value as HandleDrillType,
                                    })
                                  }
                                  className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 text-base sm:text-xs font-semibold text-white focus:border-[var(--accent-primary)]"
                                >
                                  <option value="interval">Timed Interval (ON / OFF)</option>
                                  <option value="countdown">Countdown Timer</option>
                                  <option value="reps">Reps / Sets + Rest</option>
                                  <option value="live_attacks">Live Attacks (+1 Rep Counter)</option>
                                </select>
                              </label>
                            </div>

                            <label className="block space-y-1">
                              <span className="text-xs font-semibold text-[var(--text-muted)]">
                                How to do it (coaching cue)
                              </span>
                              <input
                                type="text"
                                value={drill.cue}
                                onChange={(e) =>
                                  updateDrill(block.id, drill.id, { cue: e.target.value })
                                }
                                className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 text-base sm:text-xs text-white focus:border-[var(--accent-primary)]"
                              />
                            </label>

                            {/* Override Controls */}
                            <div className="space-y-2 border-t border-[var(--border-subtle)] pt-2.5">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                                  Timing / Target Override
                                </span>
                                {hasCustomOverride && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateDrill(block.id, drill.id, {
                                        workSeconds: undefined,
                                        restSeconds: undefined,
                                        rounds: undefined,
                                        durationSeconds: undefined,
                                        repsPerSide: undefined,
                                        sets: undefined,
                                        targetReps: undefined,
                                      })
                                    }
                                    className="text-[11px] font-bold text-[var(--accent-primary)] hover:underline"
                                  >
                                    Reset to Auto (Tier)
                                  </button>
                                )}
                              </div>

                              {drill.type === 'interval' && (
                                <div className="grid grid-cols-3 gap-2">
                                  <NumOverride
                                    label="Work (s)"
                                    placeholder={`Auto (${tier.block1Work})`}
                                    value={drill.workSeconds}
                                    onChange={(v) =>
                                      updateDrill(block.id, drill.id, { workSeconds: v })
                                    }
                                  />
                                  <NumOverride
                                    label="Rest (s)"
                                    placeholder={`Auto (${tier.block1Rest})`}
                                    value={drill.restSeconds}
                                    allowZero
                                    onChange={(v) =>
                                      updateDrill(block.id, drill.id, { restSeconds: v })
                                    }
                                  />
                                  <NumOverride
                                    label="Rounds"
                                    placeholder={`Auto (${tier.block1Rounds})`}
                                    value={drill.rounds}
                                    onChange={(v) => updateDrill(block.id, drill.id, { rounds: v })}
                                  />
                                </div>
                              )}

                              {drill.type === 'countdown' && (
                                <NumOverride
                                  label="Duration (seconds)"
                                  placeholder={`Auto (${tier.block2Duration}s)`}
                                  value={drill.durationSeconds}
                                  onChange={(v) =>
                                    updateDrill(block.id, drill.id, { durationSeconds: v })
                                  }
                                />
                              )}

                              {drill.type === 'reps' && (
                                <div className="grid grid-cols-3 gap-2">
                                  <NumOverride
                                    label="Reps / side"
                                    placeholder={`Auto (${tier.block3RepsPerSide})`}
                                    value={drill.repsPerSide}
                                    onChange={(v) =>
                                      updateDrill(block.id, drill.id, { repsPerSide: v })
                                    }
                                  />
                                  <NumOverride
                                    label="Sets"
                                    placeholder={`Auto (${tier.block3Sets})`}
                                    value={drill.sets}
                                    onChange={(v) => updateDrill(block.id, drill.id, { sets: v })}
                                  />
                                  <NumOverride
                                    label="Rest (s)"
                                    placeholder={`Auto (${tier.block3Rest})`}
                                    value={drill.restSeconds}
                                    allowZero
                                    onChange={(v) =>
                                      updateDrill(block.id, drill.id, { restSeconds: v })
                                    }
                                  />
                                </div>
                              )}

                              {drill.type === 'live_attacks' && (
                                <NumOverride
                                  label="Target Reps"
                                  placeholder={`Auto (${tier.block4TargetReps})`}
                                  value={drill.targetReps}
                                  onChange={(v) =>
                                    updateDrill(block.id, drill.id, { targetReps: v })
                                  }
                                />
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Add Custom Drill to Block */}
                  <div className="p-3">
                    {addingBlockId === block.id ? (
                      <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 space-y-2.5">
                        <input
                          type="text"
                          aria-label="New drill name"
                          value={newName}
                          onChange={(e) => setNewName(e.target.value)}
                          placeholder="Custom drill name (e.g., 2-Ball Pound)"
                          className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 text-base sm:text-xs font-semibold text-white focus:border-[var(--accent-primary)]"
                        />
                        <input
                          type="text"
                          aria-label="How to do this drill"
                          value={newCue}
                          onChange={(e) => setNewCue(e.target.value)}
                          placeholder="How to do it (coaching cue)..."
                          className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 text-base sm:text-xs text-white focus:border-[var(--accent-primary)]"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <select
                            aria-label="New drill type"
                            value={newType}
                            onChange={(e) => setNewType(e.target.value as HandleDrillType)}
                            className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 text-base sm:text-xs font-semibold text-white focus:border-[var(--accent-primary)]"
                          >
                            <option value="interval">Timed Interval</option>
                            <option value="countdown">Countdown</option>
                            <option value="reps">Reps / Sets</option>
                            <option value="live_attacks">Live Attacks</option>
                          </select>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setAddingBlockId(null)}
                              className="btn-tactile min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 text-xs font-semibold text-[var(--text-secondary)]"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={!newName.trim()}
                              onClick={() => handleAddDrill(block.id)}
                              className="btn-tactile bball-surface min-h-[44px] rounded-xl px-4 text-xs font-bold disabled:opacity-40"
                            >
                              Add Drill
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setAddingBlockId(block.id);
                          setNewType(
                            block.blockNumber === 1
                              ? 'interval'
                              : block.blockNumber === 3
                                ? 'reps'
                                : 'countdown',
                          );
                        }}
                        className="btn-tactile flex w-full min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--border-strong)] text-xs font-bold text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-white"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add Drill to Block {block.blockNumber}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Footer Save */}
        <div className="flex items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            className="btn-tactile min-h-[46px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-5 text-sm font-bold text-[var(--text-secondary)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="btn-tactile bball-surface flex min-h-[46px] items-center gap-2 rounded-full px-6 text-sm font-extrabold"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>Save Routine</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function NumOverride({
  label,
  placeholder,
  value,
  allowZero = false,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: number | undefined;
  allowZero?: boolean;
  onChange: (next: number | undefined) => void;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-semibold text-[var(--text-muted)]">{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={allowZero ? 0 : 1}
        placeholder={placeholder}
        value={value === undefined ? '' : value}
        onChange={(e) => {
          const raw = e.target.value.trim();
          if (raw === '') {
            onChange(undefined);
            return;
          }
          const n = parseInt(raw, 10);
          if (!Number.isNaN(n)) {
            onChange(Math.max(allowZero ? 0 : 1, n));
          }
        }}
        className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-2.5 text-base sm:text-xs font-bold text-white placeholder:text-[var(--text-muted)]/70 focus:border-[var(--accent-primary)] tabular"
      />
    </label>
  );
}
