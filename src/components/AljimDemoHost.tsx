import { lazy, Suspense, useRef } from 'react';
import { User, Users, X } from './AppIcons.tsx';
import { hasAljimAnimation } from '../anim/aljimDrills.ts';
import { useModalDialog } from '../hooks/useModalDialog.ts';
import type { TemplateDrill, TrainingPartnerMode } from '../types.ts';

const LazyAljimDrillDemo3D = lazy(() => import('./AljimDrillDemo3D.tsx'));

export { hasAljimAnimation };

function DemoStageSkeleton({ expanded }: { expanded?: boolean }) {
  return (
    <div
      className={`flex w-full items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] text-xs font-semibold text-[var(--text-muted)] ${
        expanded ? 'aspect-[16/10] min-h-[280px]' : 'aspect-[16/10] min-h-[210px]'
      }`}
    >
      Loading 3D FIBA court demo...
    </div>
  );
}

export function AljimInlineDemo({
  drill,
  partnerMode,
  partnerLabel,
  onExpand,
}: {
  drill: Pick<TemplateDrill, 'id' | 'name'>;
  partnerMode: TrainingPartnerMode;
  partnerLabel?: string;
  onExpand: () => void;
}) {
  if (!hasAljimAnimation(drill)) return null;
  return (
    <div className="mt-2.5">
      <Suspense fallback={<DemoStageSkeleton />}>
        <LazyAljimDrillDemo3D
          drill={drill}
          partnerMode={partnerMode}
          partnerLabel={partnerLabel}
          onRequestExpand={onExpand}
        />
      </Suspense>
    </div>
  );
}

export function AljimDemoModal({
  drill,
  guide,
  partnerMode,
  partnerLabel = 'With Brother',
  onPartnerModeChange,
  onClose,
}: {
  drill: Pick<TemplateDrill, 'id' | 'name'> | null;
  guide?: string;
  partnerMode: TrainingPartnerMode;
  partnerLabel?: string;
  onPartnerModeChange?: (mode: TrainingPartnerMode) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const isOpen = drill !== null && hasAljimAnimation(drill);
  useModalDialog(dialogRef, isOpen, onClose);

  if (!isOpen || !drill) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`3D demo for ${drill.name}`}
        tabIndex={-1}
        className="sheet-enter w-full max-w-3xl max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6 shadow-2xl space-y-3.5"
      >
        {/* Mobile sheet grab handle */}
        <div className="mx-auto h-1 w-10 rounded-full bg-[var(--border-strong)] sm:hidden" aria-hidden="true" />

        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[var(--accent-primary)]">
              Aljim Workout · Interactive 3D Court Demo
            </div>
            <h3 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold uppercase leading-tight text-white">
              {drill.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close 3D demo"
            className="btn-tactile flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)] hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Solo / With Brother Live Toggle Inside Modal */}
        {onPartnerModeChange && (
          <div
            role="radiogroup"
            aria-label="Demo partner mode"
            className="grid grid-cols-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-1"
          >
            <button
              type="button"
              role="radio"
              aria-checked={partnerMode === 'solo'}
              onClick={() => onPartnerModeChange('solo')}
              className={`btn-tactile flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold ${
                partnerMode === 'solo'
                  ? 'pill-active shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-white'
              }`}
            >
              <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Solo (Self-Toss / Cone)</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={partnerMode === 'partner'}
              onClick={() => onPartnerModeChange('partner')}
              className={`btn-tactile flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold ${
                partnerMode === 'partner'
                  ? 'pill-active shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-white'
              }`}
            >
              <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{partnerLabel}</span>
            </button>
          </div>
        )}

        {/* Expanded 3D Canvas & Controls */}
        <Suspense fallback={<DemoStageSkeleton expanded />}>
          <LazyAljimDrillDemo3D
            drill={drill}
            partnerMode={partnerMode}
            partnerLabel={partnerLabel}
            expanded
          />
        </Suspense>

        {/* Full Coaching Guide */}
        {guide && (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-3.5 text-sm leading-relaxed text-[var(--text-secondary)]">
            {guide}
          </div>
        )}
      </div>
    </div>
  );
}
