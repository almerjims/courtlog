import { useState } from 'react';
import type { DrillCategory, ShotDirection, TemplateDrill } from '../types.ts';

interface AddDrillFormProps {
  heading?: string;
  placeholder: string;
  idPrefix: 'extra' | 'drill';
  onAdd: (drill: TemplateDrill) => void;
  onCancel: () => void;
}

export function AddDrillForm({
  heading,
  placeholder,
  idPrefix,
  onAdd,
  onCancel,
}: AddDrillFormProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [goal, setGoal] = useState(10);
  const [category, setCategory] = useState<DrillCategory>('midrange');
  const [direction, setDirection] = useState<ShotDirection>('neutral');
  const [trackStreak, setTrackStreak] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError('Enter a drill name first.');
      return;
    }
    onAdd({
      id: `${idPrefix}-${Date.now()}`,
      name: trimmed,
      description: description.trim() || undefined,
      targetMakes: Math.max(1, goal),
      category,
      direction,
      trackStreak,
    });
    setName('');
    setDescription('');
    setGoal(10);
    setTrackStreak(false);
    setNameError(null);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3" noValidate>
      {heading && (
        <div className="text-xs font-bold uppercase tracking-wider text-white">{heading}</div>
      )}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
        <label className="sm:col-span-5 block space-y-1">
          <span className="block text-xs font-semibold text-[var(--text-muted)]">Drill Name</span>
          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (nameError) setNameError(null);
            }}
            placeholder={placeholder}
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? `${idPrefix}-name-error` : undefined}
            className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 text-base sm:text-sm text-white placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)]"
          />
        </label>

        <label className="sm:col-span-2 block space-y-1">
          <span className="block text-xs font-semibold text-[var(--text-muted)]">Shot Type</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as DrillCategory)}
            className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-2.5 text-base sm:text-xs font-semibold text-white focus:border-[var(--accent-primary)]"
          >
            <option value="warmup">Warmup</option>
            <option value="midrange">Mid-Range</option>
            <option value="three">3-Pointer</option>
            <option value="freethrow">Free Throw</option>
          </select>
        </label>

        <label className="sm:col-span-2 block space-y-1">
          <span className="block text-xs font-semibold text-[var(--text-muted)]">Side</span>
          <select
            value={direction}
            onChange={(e) => setDirection(e.target.value as ShotDirection)}
            className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-2.5 text-base sm:text-xs font-semibold text-white focus:border-[var(--accent-primary)]"
          >
            <option value="neutral">Center</option>
            <option value="left">Left</option>
            <option value="right">Right</option>
          </select>
        </label>

        <label className="sm:col-span-1 block space-y-1">
          <span className="block text-xs font-semibold text-[var(--text-muted)]">Goal</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            value={goal}
            onChange={(e) => setGoal(Math.max(1, parseInt(e.target.value, 10) || 1))}
            className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-2 text-center text-base sm:text-sm font-bold text-white tabular focus:border-[var(--accent-primary)]"
          />
        </label>

        <div className="sm:col-span-2 flex items-end">
          <button
            type="submit"
            className="btn-tactile bball-surface w-full min-h-[44px] rounded-full px-3 text-xs font-bold"
          >
            Add
          </button>
        </div>
      </div>

      {nameError && (
        <p id={`${idPrefix}-name-error`} role="alert" className="text-xs font-semibold text-[var(--miss-text)]">
          {nameError}
        </p>
      )}

      <label className="block space-y-1">
        <span className="block text-xs font-semibold text-[var(--text-muted)]">
          How to do it (optional)
        </span>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g. Start at wing, pump fake, 1 dribble middle, pull up"
          className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 text-base sm:text-xs text-white placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)]"
        />
      </label>

      <div className="flex items-center justify-between gap-2 text-xs">
        <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-[var(--text-secondary)]">
          <input
            type="checkbox"
            checked={trackStreak}
            onChange={(e) => setTrackStreak(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent-primary)] rounded"
          />
          <span>Track &quot;In a row&quot; streak</span>
        </label>
        <button
          type="button"
          onClick={onCancel}
          className="btn-tactile min-h-[44px] px-3 font-semibold text-[var(--text-muted)] hover:text-white"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
