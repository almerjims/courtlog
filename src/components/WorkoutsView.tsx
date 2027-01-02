import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  EyeOff,
  HelpCircle,
  List,
  Maximize2,
  MoreHorizontal,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Square,
  Timer,
  Trash2,
  Undo2,
  User,
  Users,
  Video,
  X,
} from './AppIcons.tsx';
import {
  ALJIM_WORKOUT_ID,
  getDrillDescription,
  getLightDaySkipIds,
  getTodayWeeklyPlanDay,
  templateSupportsPartnerMode,
} from '../data/defaultTemplate.ts';
import {
  applySpotTally,
  calcPct,
  computeSessionSummary,
  drillDelta,
  findPreviousSession,
  formatClock,
  formatDelta,
  formatPct,
} from '../lib/stats.ts';
import { useElapsedSeconds } from '../hooks/useTrackerStore.ts';
import { useWakeLock } from '../hooks/useWakeLock.ts';
import { AddDrillForm } from './AddDrillForm.tsx';
import { AljimDemoModal, AljimInlineDemo, hasAljimAnimation } from './AljimDemoHost.tsx';
import {
  MOOD_TAGS,
  type DrillLog,
  type MoodTag,
  type TemplateDrill,
  type TrainingPartnerMode,
  type WeeklyPlanDay,
  type WorkoutSession,
  type WorkoutTemplate,
  type WorkoutTimerState,
} from '../types.ts';

interface WorkoutsViewProps {
  draft: WorkoutSession;
  activeTemplate: WorkoutTemplate;
  templates: WorkoutTemplate[];
  sessions: WorkoutSession[];
  editingSessionId: string | null;
  timer: WorkoutTimerState;
  showRoutinePicker: boolean;
  onChooseRoutine: (
    templateId: string,
    withTimer: boolean,
    options?: { partnerMode?: TrainingPartnerMode; skippedDrillIds?: string[] },
  ) => void;
  onBackToPicker: () => void;
  onEditRoutines?: () => void;
  onDiscardWorkout: () => void;
  onStartTimer: () => void;
  onPauseTimer: () => void;
  onResumeTimer: () => void;
  onUpdateDrillLog: (drillId: string, updater: (prev: DrillLog) => DrillLog) => void;
  onToggleSkipDrill: (drillId: string) => void;
  onAddExtraDrill: (drill: TemplateDrill) => void;
  onDateChange: (date: string) => void;
  onMakesOnlyChange: (makesOnly: boolean) => void;
  onPartnerModeChange: (mode: TrainingPartnerMode) => void;
  onToggleMood: (tag: MoodTag) => void;
  onNotesChange: (notes: string) => void;
  onSaveSession: () => {
    ok: boolean;
    error?: string;
    newPRs?: string[];
    savedSession?: WorkoutSession;
    previousSession?: WorkoutSession | null;
    wasEdit?: boolean;
  };
}

export function WorkoutsView({
  draft,
  activeTemplate,
  templates,
  sessions,
  editingSessionId,
  timer,
  showRoutinePicker,
  onChooseRoutine,
  onBackToPicker,
  onEditRoutines,
  onDiscardWorkout,
  onStartTimer,
  onPauseTimer,
  onResumeTimer,
  onUpdateDrillLog,
  onToggleSkipDrill,
  onAddExtraDrill,
  onDateChange,
  onMakesOnlyChange,
  onPartnerModeChange,
  onToggleMood,
  onNotesChange,
  onSaveSession,
}: WorkoutsViewProps) {
  const elapsedSeconds = useElapsedSeconds(timer);
  const [collapsedBlocks, setCollapsedBlocks] = useState<Record<string, boolean>>({});
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [showAddExtra, setShowAddExtra] = useState(false);
  const [restSecondsLeft, setRestSecondsLeft] = useState<number | null>(null);
  const [showRestPicker, setShowRestPicker] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [pickerPartnerModes, setPickerPartnerModes] = useState<
    Record<string, TrainingPartnerMode>
  >({});
  const [expandedPlanIds, setExpandedPlanIds] = useState<Record<string, boolean>>({});
  const [showActiveWeeklyPlan, setShowActiveWeeklyPlan] = useState(false);
  const [demoModalDrill, setDemoModalDrill] = useState<TemplateDrill | null>(null);
  const [focusMode, setFocusMode] = useState(true);
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(min-width: 1024px)').matches;
  });
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = () => setIsDesktop(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const isAljimTemplate =
    activeTemplate.id === ALJIM_WORKOUT_ID ||
    activeTemplate.name.toLowerCase().includes('aljim');
  const [focusDrillId, setFocusDrillId] = useState<string | null>(null);
  const wakeLocked = useWakeLock(!showRoutinePicker && (timer.status === 'running' || focusMode));
  const [undoCounts, setUndoCounts] = useState<Record<string, number>>({});
  const [focusInputMode, setFocusInputMode] = useState<'bench' | 'live'>('bench');
  const [showDrillGuide, setShowDrillGuide] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('courtlog_drill_guide_v2');
      if (saved === '1') return true;
      if (saved === '0') return false;
      // Default collapsed on phones so Scoreboard + Tally stay above the fold with zero scroll
      return typeof window !== 'undefined' && window.innerWidth >= 1024;
    } catch {
      return false;
    }
  });
  const toggleDrillGuide = useCallback(() => {
    setShowDrillGuide((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('courtlog_drill_guide_v2', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);
  const [customMissesOpen, setCustomMissesOpen] = useState(false);
  const [customMisses, setCustomMisses] = useState(11);
  const [lastTallyUndo, setLastTallyUndo] = useState<{
    drillId: string;
    prevLog: DrillLog;
  } | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(
    null,
  );
  const shotHistoryRef = useRef<
    Record<string, ('make' | 'miss' | { prevMakes: number; prevAttempts: number | null })[]>
  >({});
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Reset per-workout undo stacks & focus pointer whenever a new draft starts
  useEffect(() => {
    shotHistoryRef.current = {};
    setUndoCounts({});
    setLastTallyUndo(null);
    setFocusDrillId(null);
    setCustomMissesOpen(false);
    setCustomMisses(11);
  }, [draft.id]);

  const showFeedback = useCallback((type: 'ok' | 'err', msg: string, ms: number) => {
    setLastTallyUndo(null);
    setSaveFeedback({ type, msg });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setSaveFeedback(null);
      setLastTallyUndo(null);
    }, ms);
  }, []);

  // Subtle Web Audio chime helper (closes context cleanly to prevent browser cap leak)
  const playTone = useCallback((freqs: number[]) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      freqs.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.16, ctx.currentTime + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.14);
        osc.stop(ctx.currentTime + i * 0.14 + 0.24);
      });
      window.setTimeout(() => {
        ctx.close().catch(() => {});
      }, freqs.length * 160 + 350);
    } catch {
      // Ignore if audio context is blocked
    }
  }, []);

  useEffect(() => {
    if (restSecondsLeft === null) return;
    if (restSecondsLeft <= 0) {
      playTone([660, 880]);
      showFeedback('ok', 'Rest done — back to shooting!', 2600);
      setRestSecondsLeft(null);
      return;
    }
    const id = window.setTimeout(() => setRestSecondsLeft((s) => (s !== null ? s - 1 : null)), 1000);
    return () => window.clearTimeout(id);
  }, [restSecondsLeft, playTone, showFeedback]);

  const activeDrills = useMemo(() => {
    const skippedSet = new Set(draft.skippedDrillIds ?? []);
    const blocks = [
      ...activeTemplate.blocks,
      ...((draft.extraDrills?.length ?? 0) > 0
        ? [{ id: 'extra-drills', name: 'Bonus Drills (Today)', drills: draft.extraDrills ?? [] }]
        : []),
    ];
    return blocks.flatMap((block) =>
      block.drills
        .filter((d) => !skippedSet.has(d.id))
        .map((drill) => ({ drill, blockName: block.name })),
    );
  }, [activeTemplate.blocks, draft.extraDrills, draft.skippedDrillIds]);

  const handleQuickShot = useCallback(
    (drillId: string, type: 'make' | 'miss') => {
      try {
        navigator.vibrate?.(type === 'make' ? 12 : 8);
      } catch {
        // ignore unsupported vibrate
      }
      const curLog = draft.drills[drillId];
      const curMakes = curLog?.makes ?? 0;
      const targetMakes =
        curLog?.targetMakes ??
        activeDrills.find((item) => item.drill.id === drillId)?.drill.targetMakes ??
        10;

      const stack = shotHistoryRef.current[drillId] ?? [];
      const nextStack = [...stack.slice(-49), type];
      shotHistoryRef.current[drillId] = nextStack;
      setUndoCounts((prev) => ({ ...prev, [drillId]: nextStack.length }));

      onUpdateDrillLog(drillId, (cur) =>
        type === 'make'
          ? {
              ...cur,
              makes: cur.makes + 1,
              attempts: cur.attempts === null ? null : cur.attempts + 1,
            }
          : {
              ...cur,
              attempts: cur.attempts === null ? cur.makes + 1 : cur.attempts + 1,
            },
      );

      if (type === 'make' && curMakes + 1 === targetMakes) {
        playTone([784, 1046]);
      }
    },
    [draft.drills, activeDrills, onUpdateDrillLog, playTone],
  );

  const handleUndoShot = useCallback(
    (drillId: string) => {
      const stack = shotHistoryRef.current[drillId];
      if (!stack || stack.length === 0) return;
      const last = stack[stack.length - 1];
      const nextStack = stack.slice(0, -1);
      shotHistoryRef.current[drillId] = nextStack;
      setUndoCounts((prev) => ({ ...prev, [drillId]: nextStack.length }));

      onUpdateDrillLog(drillId, (cur) => {
        if (typeof last === 'object') {
          return { ...cur, makes: last.prevMakes, attempts: last.prevAttempts };
        }
        if (last === 'make') {
          const makes = Math.max(0, cur.makes - 1);
          const attempts = cur.attempts === null ? null : Math.max(makes, cur.attempts - 1);
          return { ...cur, makes, attempts };
        }
        const attempts = cur.attempts === null ? null : Math.max(cur.makes, cur.attempts - 1);
        return { ...cur, attempts };
      });
    },
    [onUpdateDrillLog],
  );

  const focusIndex = useMemo(() => {
    if (activeDrills.length === 0) return 0;
    if (focusDrillId) {
      const idx = activeDrills.findIndex((item) => item.drill.id === focusDrillId);
      if (idx >= 0) return idx;
    }
    const firstIncomplete = activeDrills.findIndex(({ drill }) => {
      const log = draft.drills[drill.id];
      return (log?.makes ?? 0) < (log?.targetMakes ?? drill.targetMakes);
    });
    return firstIncomplete >= 0 ? firstIncomplete : 0;
  }, [activeDrills, focusDrillId, draft.drills]);

  const currentFocusDrillId = activeDrills[focusIndex]?.drill.id ?? null;

  useEffect(() => {
    setCustomMissesOpen(false);
    setCustomMisses(11);
  }, [currentFocusDrillId]);

  const handleSpotTally = useCallback(
    (drill: TemplateDrill, misses: number) => {
      try {
        navigator.vibrate?.(18);
      } catch {
        // ignore unsupported vibrate
      }
      const prevLog: DrillLog = draft.drills[drill.id] ?? {
        drillId: drill.id,
        makes: 0,
        attempts: draft.makesOnly ? null : 0,
        targetMakes: drill.targetMakes,
      };
      const nextLog = applySpotTally(prevLog, misses, draft.makesOnly);

      const stack = shotHistoryRef.current[drill.id] ?? [];
      const nextStack = [
        ...stack.slice(-49),
        { prevMakes: prevLog.makes, prevAttempts: prevLog.attempts },
      ];
      shotHistoryRef.current[drill.id] = nextStack;
      setUndoCounts((prev) => ({ ...prev, [drill.id]: nextStack.length }));

      onUpdateDrillLog(drill.id, (cur) => applySpotTally(cur, misses, draft.makesOnly));
      playTone([784, 1046]);

      setCustomMissesOpen(false);
      setCustomMisses(11);

      const summaryText = draft.makesOnly
        ? `Logged ${drill.name}: ${nextLog.makes} makes`
        : `Logged ${drill.name}: ${nextLog.makes}/${nextLog.attempts} (${formatPct(
            calcPct(nextLog.makes, nextLog.attempts),
            0,
          )})`;
      showFeedback('ok', summaryText, 5000);
      setLastTallyUndo({ drillId: drill.id, prevLog });

      // Advance to the next incomplete drill after this one (or immediate next if all others done)
      const nextAfter = activeDrills.slice(focusIndex + 1).find(({ drill: item }) => {
        const l = draft.drills[item.id];
        return (l?.makes ?? 0) < (l?.targetMakes ?? item.targetMakes);
      });
      const fallbackNext = nextAfter ?? activeDrills[focusIndex + 1];
      if (fallbackNext) {
        setFocusDrillId(fallbackNext.drill.id);
      }
    },
    [draft.drills, draft.makesOnly, activeDrills, focusIndex, onUpdateDrillLog, playTone, showFeedback],
  );

  const handleUndoLastTally = useCallback(() => {
    if (!lastTallyUndo) return;
    const { drillId, prevLog } = lastTallyUndo;
    const stack = shotHistoryRef.current[drillId] ?? [];
    if (stack.length > 0 && typeof stack[stack.length - 1] === 'object') {
      const nextStack = stack.slice(0, -1);
      shotHistoryRef.current[drillId] = nextStack;
      setUndoCounts((prev) => ({ ...prev, [drillId]: nextStack.length }));
    }
    onUpdateDrillLog(drillId, (cur) => ({
      ...cur,
      makes: prevLog.makes,
      attempts: prevLog.attempts,
    }));
    setFocusDrillId(drillId);
    setLastTallyUndo(null);
    setSaveFeedback(null);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
  }, [lastTallyUndo, onUpdateDrillLog]);

  // Desktop keyboard shortcuts in Focus Mode (M=Make, X=Miss, Z=Undo, Left/Right=Prev/Next drill)
  useEffect(() => {
    if (!focusMode || showRoutinePicker || activeDrills.length === 0) return;
    const current = activeDrills[focusIndex];
    if (!current) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'm') {
        e.preventDefault();
        handleQuickShot(current.drill.id, 'make');
      } else if (key === 'x' && !draft.makesOnly) {
        e.preventDefault();
        handleQuickShot(current.drill.id, 'miss');
      } else if (key === 'z') {
        e.preventDefault();
        handleUndoShot(current.drill.id);
      } else if (e.key === 'ArrowRight' && focusIndex < activeDrills.length - 1) {
        e.preventDefault();
        setFocusDrillId(activeDrills[focusIndex + 1].drill.id);
      } else if (e.key === 'ArrowLeft' && focusIndex > 0) {
        e.preventDefault();
        setFocusDrillId(activeDrills[focusIndex - 1].drill.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    focusMode,
    showRoutinePicker,
    activeDrills,
    focusIndex,
    draft.makesOnly,
    handleQuickShot,
    handleUndoShot,
  ]);

  const summary = useMemo(
    () => computeSessionSummary(draft, activeTemplate),
    [draft, activeTemplate],
  );

  const previousSession = useMemo(
    () => findPreviousSession(sessions, draft.date, editingSessionId ?? undefined),
    [sessions, draft.date, editingSessionId],
  );

  // Find the most recent prior log per drill across all saved workouts so alternating routines still shows your score to beat
  const lastLogByDrill = useMemo(() => {
    const map = new Map<string, { log: DrillLog; makesOnly: boolean }>();
    const prior = sessions
      .filter((s) => s.id !== editingSessionId && s.date <= draft.date)
      .sort((a, b) =>
        a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date),
      );
    for (const s of prior) {
      for (const [id, log] of Object.entries(s.drills)) {
        if (map.has(id)) continue;
        if (log.makes > 0 || (log.attempts ?? 0) > 0) {
          map.set(id, { log, makesOnly: s.makesOnly });
        }
      }
    }
    return map;
  }, [sessions, draft.date, editingSessionId]);

  const progressPct =
    summary.grandTotal.targetMakes > 0
      ? Math.min(100, (summary.grandTotal.makes / summary.grandTotal.targetMakes) * 100)
      : 0;

  const toggleBlock = (blockId: string) => {
    setCollapsedBlocks((prev) => ({ ...prev, [blockId]: !prev[blockId] }));
  };

  const handleSave = () => {
    const res = onSaveSession();
    if (res.ok) {
      const prMsg =
        res.newPRs && res.newPRs.length > 0 ? ` NEW PR: ${res.newPRs.join(' · ')}` : '';
      showFeedback(
        'ok',
        `${editingSessionId ? 'Workout updated!' : 'Workout saved!'}${prMsg}`,
        prMsg ? 4500 : 2800,
      );
    } else {
      showFeedback('err', res.error ?? 'Enter at least one shot first.', 3200);
    }
  };

  if (showRoutinePicker) {
    return (
      <div className="space-y-4 pb-36 lg:pb-12">
        <div className="flex flex-wrap items-end justify-between gap-2 px-1">
          <div>
            <h2 className="text-2xl font-bold uppercase tracking-wide text-white">
              Choose Routine
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Pick a shooting routine to start with a timer or log manually
            </p>
          </div>
          {onEditRoutines && (
            <button
              type="button"
              onClick={onEditRoutines}
              className="btn-tactile min-h-[44px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-xs font-bold text-[var(--accent-primary)] hover:border-[var(--accent-primary)]"
            >
              Edit / New Routine →
            </button>
          )}
        </div>

        <div className="space-y-3">
          {templates.map((tpl, tplIdx) => {
            const totalMakes = tpl.blocks.reduce(
              (sum, b) => sum + b.drills.reduce((ds, d) => ds + d.targetMakes, 0),
              0,
            );
            const drillCount = tpl.blocks.reduce((sum, b) => sum + b.drills.length, 0);
            const isCurrent = tpl.id === activeTemplate.id;
            const supportsPartner = templateSupportsPartnerMode(tpl);
            const partnerLabel = tpl.partnerLabel ?? 'With Partner';
            const chosenMode: TrainingPartnerMode =
              pickerPartnerModes[tpl.id] ??
              (isCurrent && draft.partnerMode ? draft.partnerMode : 'solo');
            const todayPlan = getTodayWeeklyPlanDay(tpl);
            const planOpen = !!expandedPlanIds[tpl.id];
            const lightDaySkipIds = getLightDaySkipIds(tpl);
            const lightDayMakes =
              lightDaySkipIds.length > 0
                ? tpl.blocks.reduce(
                    (sum, b) =>
                      sum +
                      b.drills
                        .filter((d) => !d.highImpact)
                        .reduce((ds, d) => ds + d.targetMakes, 0),
                    0,
                  )
                : 0;

            return (
              <div
                key={tpl.id}
                className={`rounded-3xl border p-5 transition-colors ${
                  isCurrent
                    ? 'border-[var(--accent-primary)]/40 bg-[var(--bg-surface)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display text-xl font-bold uppercase tracking-wide text-white">
                      {tpl.name}
                    </h3>
                    {tpl.subtitle && (
                      <p className="mt-0.5 text-xs font-medium text-[var(--text-secondary)]">
                        {tpl.subtitle}
                      </p>
                    )}
                    <p className="mt-0.5 text-xs text-[var(--text-muted)] tabular">
                      {tpl.blocks.length} sections · {drillCount} drills · {totalMakes} makes goal
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 py-1 text-xs font-bold text-[var(--accent-primary)] tabular">
                    {totalMakes} makes
                  </span>
                </div>

                {supportsPartner && (
                  <div className="mt-3.5 space-y-1.5">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Training Mode
                    </span>
                    <div
                      role="radiogroup"
                      aria-label={`${tpl.name} training mode`}
                      className="grid grid-cols-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-1"
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={chosenMode === 'solo'}
                        onClick={() =>
                          setPickerPartnerModes((prev) => ({ ...prev, [tpl.id]: 'solo' }))
                        }
                        className={`btn-tactile flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold ${
                          chosenMode === 'solo'
                            ? 'pill-active shadow-sm'
                            : 'text-[var(--text-secondary)] hover:text-white'
                        }`}
                      >
                        <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Solo</span>
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={chosenMode === 'partner'}
                        onClick={() =>
                          setPickerPartnerModes((prev) => ({ ...prev, [tpl.id]: 'partner' }))
                        }
                        className={`btn-tactile flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold ${
                          chosenMode === 'partner'
                            ? 'pill-active shadow-sm'
                            : 'text-[var(--text-secondary)] hover:text-white'
                        }`}
                      >
                        <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{partnerLabel}</span>
                      </button>
                    </div>
                  </div>
                )}

                {tpl.weeklyPlan && tpl.weeklyPlan.length > 0 && (
                  <div className="mt-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)]/70">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedPlanIds((prev) => ({ ...prev, [tpl.id]: !prev[tpl.id] }))
                      }
                      aria-expanded={planOpen}
                      className="flex w-full min-h-[44px] items-center justify-between gap-2 px-3.5 py-2.5 text-left"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <CalendarDays
                          className="h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {todayPlan
                              ? `Today (${todayPlan.shortDay}): ${todayPlan.label}`
                              : 'Weekly Training Schedule'}
                          </div>
                          {todayPlan && (
                            <div className="text-[11px] text-[var(--text-muted)]">
                              {todayPlan.duration} · Tap to view 7-day plan
                            </div>
                          )}
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[var(--accent-primary)]">
                        <span>{planOpen ? 'Hide' : 'Weekly Plan'}</span>
                        {planOpen ? (
                          <ChevronUp className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        )}
                      </span>
                    </button>

                    {planOpen && (
                      <div className="border-t border-[var(--border-subtle)] px-3.5 pb-3.5 pt-3 space-y-3">
                        <WeeklyPlanList
                          weeklyPlan={tpl.weeklyPlan}
                          weeklyRule={tpl.weeklyRule}
                          todayDayIndex={todayPlan?.dayIndex ?? null}
                        />
                        {lightDaySkipIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              onChooseRoutine(tpl.id, true, {
                                ...(supportsPartner ? { partnerMode: chosenMode } : {}),
                                skippedDrillIds: lightDaySkipIds,
                              })
                            }
                            className="btn-tactile flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/12 px-4 text-xs font-bold text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/20"
                          >
                            <Play className="h-3.5 w-3.5 fill-current shrink-0" aria-hidden="true" />
                            <span>
                              Start Light Day ({lightDayMakes} makes · Skips heavy jumping)
                            </span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div
                  data-tour={tplIdx === 0 ? 'routine-first' : undefined}
                  className="mt-4 flex items-center gap-2.5"
                >
                  <button
                    type="button"
                    onClick={() =>
                      onChooseRoutine(
                        tpl.id,
                        true,
                        supportsPartner ? { partnerMode: chosenMode } : undefined,
                      )
                    }
                    className="btn-tactile bball-surface flex-[3] min-h-[48px] flex items-center justify-center gap-2 rounded-full px-5 text-sm font-bold"
                  >
                    <Play className="h-4 w-4 fill-current shrink-0" aria-hidden="true" />
                    <span>Start Workout</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChooseRoutine(
                        tpl.id,
                        false,
                        supportsPartner ? { partnerMode: chosenMode } : undefined,
                      )
                    }
                    className="btn-tactile flex-1 min-h-[48px] min-w-[96px] flex items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-white whitespace-nowrap"
                  >
                    Manual log
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-52 lg:pb-28">
      {/* Focused Top Bar: Routine Title + Live Controls (Timer, Rest, Focus, Overflow) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-1">
        <div className="flex items-center gap-2.5 min-w-0">
          {!editingSessionId && timer.status === 'idle' && (
            <button
              type="button"
              onClick={onBackToPicker}
              aria-label="Choose a different routine"
              title="Change routine"
              className="btn-tactile flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <div className="min-w-0">
            <h2 className="text-xl font-bold uppercase tracking-wide leading-tight text-white break-words">
              {activeTemplate.name}
            </h2>
            <p className="text-xs text-[var(--text-muted)] tabular">
              {draft.date} ·{' '}
              {editingSessionId
                ? 'Editing workout'
                : timer.status === 'idle'
                  ? 'Manual log'
                  : 'Timer active'}
              {wakeLocked ? ' · Screen awake' : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!editingSessionId && (
            timer.status === 'idle' ? (
              <button
                type="button"
                onClick={onStartTimer}
                className="btn-tactile flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-white hover:border-[var(--accent-primary)]"
              >
                <Play className="h-3.5 w-3.5 text-[var(--accent-primary)] fill-current" aria-hidden="true" />
                <span>Timer</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={timer.status === 'running' ? onPauseTimer : onResumeTimer}
                className="btn-tactile flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-xs font-bold text-white tabular"
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    timer.status === 'running'
                      ? 'bg-[var(--make-solid)] animate-pulse'
                      : 'bg-[var(--warn-solid)]'
                  }`}
                  aria-hidden="true"
                />
                <span>{formatClock(elapsedSeconds)}</span>
                {timer.status === 'running' ? (
                  <Pause className="h-3.5 w-3.5 text-[var(--warn-solid)]" aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5 text-[var(--make-text)] fill-current" aria-hidden="true" />
                )}
              </button>
            )
          )}

          {restSecondsLeft !== null ? (
            <button
              type="button"
              onClick={() => setRestSecondsLeft(null)}
              title="Tap to stop rest timer"
              className="btn-tactile flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 px-3.5 text-xs font-bold text-[var(--accent-primary)] tabular"
            >
              <Timer className="h-4 w-4 animate-pulse" aria-hidden="true" />
              <span>{formatClock(restSecondsLeft)}</span>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowRestPicker((v) => !v)}
              aria-expanded={showRestPicker}
              className="btn-tactile flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-white"
            >
              <Timer className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>Rest</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setFocusMode((v) => !v)}
            aria-pressed={!focusMode}
            title={focusMode ? 'Switch to List View' : 'Back to Focus Mode'}
            className={`btn-tactile flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold ${
              !focusMode
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-white'
            }`}
          >
            {focusMode ? (
              <>
                <List className="h-4 w-4" aria-hidden="true" />
                <span>List</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
                <span>Focus</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowMoreMenu((v) => !v)}
            aria-expanded={showMoreMenu}
            aria-label="Workout options"
            title="Workout options"
            className={`btn-tactile flex h-11 w-11 items-center justify-center rounded-xl border ${
              showMoreMenu
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-white'
            }`}
          >
            <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Collapsible Secondary Workout Options (keeps header clean under Miller's Law <= 4 items) */}
      {showMoreMenu && (
        <div className="sheet-enter flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <label
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 font-semibold text-white focus-within:border-[var(--accent-primary)]"
              title="Change workout date"
            >
              <CalendarDays className="h-4 w-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
              <input
                type="date"
                aria-label="Workout date"
                value={draft.date}
                onChange={(e) => e.target.value && onDateChange(e.target.value)}
                className="bg-transparent text-base sm:text-xs font-semibold text-white"
              />
            </label>

            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 font-semibold text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={draft.makesOnly}
                onChange={(e) => onMakesOnlyChange(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent-primary)] rounded"
              />
              <span>Skip misses</span>
            </label>
          </div>

          {!editingSessionId &&
            (timer.status !== 'idle' ||
              summary.grandTotal.makes > 0 ||
              summary.grandTotal.attempts > 0) &&
            (confirmDiscard ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onDiscardWorkout();
                    setConfirmDiscard(false);
                    setShowMoreMenu(false);
                  }}
                  className="btn-tactile min-h-[44px] rounded-xl bg-[var(--miss-solid-btn)] px-3.5 font-bold text-white"
                >
                  Confirm Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(false)}
                  className="btn-tactile min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 font-semibold text-[var(--text-secondary)]"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDiscard(true)}
                aria-label="Delete active workout"
                className="btn-tactile flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--miss-border)] bg-[var(--miss-bg)] px-3.5 font-semibold text-[var(--miss-text)] hover:bg-[var(--miss-solid)]/20"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Delete Workout</span>
              </button>
            ))}
        </div>
      )}

      {/* Rest Timer Preset Bar */}
      {showRestPicker && restSecondsLeft === null && (
        <div className="sheet-enter flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-xs">
          <span className="font-semibold text-[var(--text-secondary)]">Water break countdown:</span>
          <div className="flex items-center gap-2">
            {[30, 45, 60, 90].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => {
                  setRestSecondsLeft(sec);
                  setShowRestPicker(false);
                }}
                className="btn-tactile min-h-[44px] min-w-[44px] rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-3.5 font-bold text-white hover:border-[var(--accent-primary)] tabular"
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Partner Mode (Solo vs With Brother) + Weekly Plan Bar */}
      {(templateSupportsPartnerMode(activeTemplate) ||
        (activeTemplate.weeklyPlan && activeTemplate.weeklyPlan.length > 0)) && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 sm:p-2">
            {templateSupportsPartnerMode(activeTemplate) && (
              <div
                role="radiogroup"
                aria-label="Training partner mode"
                className="grid flex-1 min-w-[200px] grid-cols-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-1"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={(draft.partnerMode ?? 'solo') === 'solo'}
                  onClick={() => onPartnerModeChange('solo')}
                  className={`btn-tactile flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold ${
                    (draft.partnerMode ?? 'solo') === 'solo'
                      ? 'pill-active shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-white'
                  }`}
                >
                  <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Solo</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={draft.partnerMode === 'partner'}
                  onClick={() => onPartnerModeChange('partner')}
                  className={`btn-tactile flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold ${
                    draft.partnerMode === 'partner'
                      ? 'pill-active shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-white'
                  }`}
                >
                  <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{activeTemplate.partnerLabel ?? 'With Partner'}</span>
                </button>
              </div>
            )}

            {activeTemplate.weeklyPlan && activeTemplate.weeklyPlan.length > 0 && (
              <button
                type="button"
                onClick={() => setShowActiveWeeklyPlan((v) => !v)}
                aria-expanded={showActiveWeeklyPlan}
                className={`btn-tactile flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold ${
                  showActiveWeeklyPlan
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)] hover:text-white'
                }`}
              >
                <CalendarDays className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>Weekly Plan</span>
                {showActiveWeeklyPlan ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            )}
          </div>

          {showActiveWeeklyPlan && activeTemplate.weeklyPlan && (
            <div className="sheet-enter rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4">
              <WeeklyPlanList
                weeklyPlan={activeTemplate.weeklyPlan}
                weeklyRule={activeTemplate.weeklyRule}
                todayDayIndex={getTodayWeeklyPlanDay(activeTemplate, draft.date)?.dayIndex ?? null}
              />
            </div>
          )}
        </div>
      )}

      {/* COURTSIDE FOCUS MODE (One Drill at a Time — Giant Thumb-Zone Tap Pads) */}
      {focusMode && activeDrills[focusIndex] ? (
        (() => {
          const { drill, blockName } = activeDrills[focusIndex];
          const log: DrillLog = draft.drills[drill.id] ?? {
            drillId: drill.id,
            makes: 0,
            attempts: draft.makesOnly ? null : 0,
            targetMakes: drill.targetMakes,
          };
          const pct = draft.makesOnly ? null : calcPct(log.makes, log.attempts);
          const ratio = log.targetMakes > 0 ? Math.min(1, log.makes / log.targetMakes) : 0;
          const hitTarget = log.makes >= log.targetMakes;
          const lastEntry = lastLogByDrill.get(drill.id);
          const prevLog = previousSession?.drills[drill.id] ?? lastEntry?.log;
          const prevMakesOnly = previousSession?.drills[drill.id]
            ? previousSession.makesOnly
            : (lastEntry?.makesOnly ?? true);
          const prevPct =
            prevLog && !prevMakesOnly ? calcPct(prevLog.makes, prevLog.attempts) : null;
          const canUndo = (undoCounts[drill.id] ?? 0) > 0;
          const activePartnerMode: TrainingPartnerMode = draft.partnerMode ?? 'solo';
          const supportsPartner = templateSupportsPartnerMode(activeTemplate);
          const drillGuide = getDrillDescription(drill, activePartnerMode);
          const has3DDemo = isAljimTemplate && hasAljimAnimation(drill);
          const showDesktopSplit = isDesktop && has3DDemo;

          return (
            <section className="sheet-enter rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3.5 sm:p-6 space-y-2.5 sm:space-y-4">
              {/* Drill Stepper Bar (full unwrapped exercise name so mobile never cuts it off) */}
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  disabled={focusIndex === 0}
                  onClick={() => setFocusDrillId(activeDrills[focusIndex - 1].drill.id)}
                  aria-label="Previous drill"
                  className="btn-tactile mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] text-white disabled:opacity-30"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>

                <div className="min-w-0 flex-1 text-center px-1">
                  <div className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider leading-snug text-[var(--accent-primary)]">
                    {blockName} · {focusIndex + 1} / {activeDrills.length}
                  </div>
                  <h3 className="mt-0.5 font-display text-xl sm:text-3xl font-bold uppercase tracking-wide leading-tight text-white break-words">
                    {drill.name}
                  </h3>
                </div>

                <button
                  type="button"
                  disabled={focusIndex >= activeDrills.length - 1}
                  onClick={() => setFocusDrillId(activeDrills[focusIndex + 1].drill.id)}
                  aria-label="Next drill"
                  className="btn-tactile mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] text-white disabled:opacity-30"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              {/* Mobile / Non-Split Compact Bar: collapsible 1-line guide + crisp 3D Demo sheet CTA */}
              {!showDesktopSplit && (drillGuide || has3DDemo) && (
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)]/80 px-3 py-1.5">
                  <div className="flex items-center justify-between gap-2">
                    {drillGuide ? (
                      <button
                        type="button"
                        onClick={toggleDrillGuide}
                        aria-expanded={showDrillGuide}
                        className="flex min-h-[44px] flex-1 items-center justify-between gap-2 text-left"
                      >
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--accent-primary)]">
                          <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            How to do it
                            {supportsPartner
                              ? ` · ${
                                  activePartnerMode === 'partner'
                                    ? (activeTemplate.partnerLabel ?? 'With Partner')
                                    : 'Solo'
                                }`
                              : ''}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-muted)]">
                          <span>{showDrillGuide ? 'Hide' : 'Read'}</span>
                          {showDrillGuide ? (
                            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </span>
                      </button>
                    ) : (
                      <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        Drill Demo
                      </span>
                    )}

                    {has3DDemo && (
                      <button
                        type="button"
                        onClick={() => setDemoModalDrill(drill)}
                        className="btn-tactile bball-surface inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold tracking-wide shadow-sm"
                      >
                        <Video className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>3D Demo</span>
                      </button>
                    )}
                  </div>

                  {drillGuide && showDrillGuide && (
                    <p className="mt-1 pb-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {drillGuide}
                    </p>
                  )}
                </div>
              )}

              {/* Desktop Side-by-Side Split (3D Court Demo on left, Scoreboard & Tally on right) */}
              <div className={showDesktopSplit ? 'grid grid-cols-[1.12fr_0.88fr] items-start gap-5' : 'space-y-3.5 sm:space-y-4'}>
                {showDesktopSplit && (
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)]/80 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--accent-primary)]">
                        <Video className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          3D Court Demo
                          {supportsPartner
                            ? ` · ${
                                activePartnerMode === 'partner'
                                  ? (activeTemplate.partnerLabel ?? 'With Partner')
                                  : 'Solo'
                              }`
                            : ''}
                        </span>
                      </span>
                      {drillGuide && (
                        <button
                          type="button"
                          onClick={toggleDrillGuide}
                          aria-expanded={showDrillGuide}
                          className="text-xs font-semibold text-[var(--text-muted)] hover:text-white"
                        >
                          {showDrillGuide ? 'Hide notes' : 'Show notes'}
                        </button>
                      )}
                    </div>

                    {!demoModalDrill && (
                      <AljimInlineDemo
                        drill={drill}
                        partnerMode={activePartnerMode}
                        partnerLabel={activeTemplate.partnerLabel}
                        onExpand={() => setDemoModalDrill(drill)}
                      />
                    )}

                    {drillGuide && showDrillGuide && (
                      <p className="pt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {drillGuide}
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-2.5 sm:space-y-4">
              {/* Compact Courtside Scoreboard */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 py-2.5 sm:p-4 text-center tabular">
                <div className="flex items-baseline justify-center gap-2">
                  <span className="font-display text-5xl sm:text-7xl font-bold leading-none text-white">
                    {log.makes}
                  </span>
                  <span className="text-lg sm:text-xl font-semibold text-[var(--text-muted)]">
                    / {log.targetMakes}
                  </span>
                </div>
                <div className="mt-1 sm:mt-1.5 flex flex-wrap items-center justify-center gap-3 text-xs sm:text-sm">
                  {!draft.makesOnly && (
                    <span className="font-bold text-[var(--accent-primary)]">
                      {log.makes}/{log.attempts ?? 0} ({formatPct(pct, 0)})
                    </span>
                  )}
                  {prevLog && (
                    <span className="text-xs text-[var(--text-muted)]">
                      Last: {prevLog.makes}
                      {!prevMakesOnly && prevLog.attempts !== null ? `/${prevLog.attempts}` : ''}
                      {prevPct !== null ? ` (${Math.round(prevPct)}%)` : ''}
                    </span>
                  )}
                </div>

                <div
                  className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]"
                  role="progressbar"
                  aria-valuenow={Math.round(ratio * 100)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${drill.name} goal progress`}
                >
                  <div
                    className={`progress-fill h-full w-full rounded-full ${
                      hitTarget ? 'bg-[var(--make-solid)]' : 'bball-surface'
                    }`}
                    style={{ transform: `scaleX(${ratio})` }}
                  />
                </div>
              </div>

              {/* Goal Reached Celebration Banner */}
              {hitTarget && (
                <div className="sheet-enter flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--make-border)] bg-[var(--make-bg)] px-4 py-2.5">
                  <span className="inline-flex items-center gap-2 text-sm font-bold text-[var(--make-text)]">
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Target reached!</span>
                  </span>
                  {focusIndex < activeDrills.length - 1 && (
                    <button
                      type="button"
                      onClick={() => setFocusDrillId(activeDrills[focusIndex + 1].drill.id)}
                      className="btn-tactile bball-surface min-h-[44px] rounded-full px-4 text-xs font-bold"
                    >
                      Next Drill →
                    </button>
                  )}
                </div>
              )}

              {/* Focus Input Mode Toggle: Bench Tally (default 1-tap) vs Live Tap */}
              <div
                className="grid grid-cols-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-1"
                role="tablist"
                aria-label="Shot logging mode"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={focusInputMode === 'bench'}
                  onClick={() => setFocusInputMode('bench')}
                  className={`btn-tactile min-h-[44px] rounded-xl text-xs font-bold transition-colors ${
                    focusInputMode === 'bench'
                      ? 'pill-active shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-white'
                  }`}
                >
                  After Set (Misses)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={focusInputMode === 'live'}
                  onClick={() => setFocusInputMode('live')}
                  className={`btn-tactile min-h-[44px] rounded-xl text-xs font-bold transition-colors ${
                    focusInputMode === 'live'
                      ? 'pill-active shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-white'
                  }`}
                >
                  Every Shot (+Make / +Miss)
                </button>
              </div>

              {focusInputMode === 'bench' ? (
                /* Primary 1-Tap End-of-Spot Tally (Phone on Bench) */
                draft.makesOnly ? (
                  <button
                    type="button"
                    onClick={() => handleSpotTally(drill, 0)}
                    className="btn-tactile bball-surface flex w-full min-h-[68px] items-center justify-center gap-2 rounded-3xl px-5 font-display text-2xl font-bold uppercase tracking-wider shadow-lg"
                  >
                    <Check className="h-6 w-6" aria-hidden="true" />
                    <span>Hit Goal ({log.targetMakes}) → Next</span>
                  </button>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-baseline justify-between gap-2 px-0.5">
                      <span className="text-sm font-bold text-white">
                        Hit {log.targetMakes} makes — tap misses
                      </span>
                      <span className="text-xs text-[var(--text-muted)]">
                        Logs &amp; jumps to next
                      </span>
                    </div>

                    <div
                      data-tour="focus-tally"
                      className="grid grid-cols-4 sm:grid-cols-6 gap-2 tabular"
                    >
                      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((m) => {
                        const loggedMisses =
                          hitTarget && log.attempts !== null
                            ? Math.max(0, log.attempts - log.makes)
                            : null;
                        const isSelected = loggedMisses === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => handleSpotTally(drill, m)}
                            aria-label={`${m} misses (${log.targetMakes} of ${log.targetMakes + m})`}
                            aria-pressed={isSelected}
                            className={`btn-tactile flex min-h-[54px] flex-col items-center justify-center rounded-2xl border text-lg font-bold ${
                              isSelected
                                ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                                : m === 0
                                  ? 'border-[var(--make-border)] bg-[var(--make-bg)] text-[var(--make-text)]'
                                  : 'border-[var(--border-strong)] bg-[var(--bg-well)] text-white hover:border-[var(--accent-primary)]'
                            }`}
                          >
                            <span>{m}</span>
                            <span className="text-xs font-medium opacity-75">
                              {Math.round((log.targetMakes / (log.targetMakes + m)) * 100)}%
                            </span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => setCustomMissesOpen((v) => !v)}
                        aria-expanded={customMissesOpen}
                        className={`btn-tactile flex min-h-[54px] items-center justify-center rounded-2xl border text-sm font-bold ${
                          customMissesOpen
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                            : 'border-[var(--border-strong)] bg-[var(--bg-well)] text-[var(--text-secondary)] hover:text-white'
                        }`}
                      >
                        11+
                      </button>
                    </div>

                    {customMissesOpen && (
                      <div className="sheet-enter flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-3 tabular">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setCustomMisses((v) => Math.max(11, v - 1))}
                            aria-label="Decrease misses"
                            className="btn-tactile flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-lg font-bold text-white"
                          >
                            −
                          </button>
                          <span className="min-w-[84px] text-center text-sm font-bold text-white">
                            {customMisses} misses
                          </span>
                          <button
                            type="button"
                            onClick={() => setCustomMisses((v) => Math.min(200, v + 1))}
                            aria-label="Increase misses"
                            className="btn-tactile flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-lg font-bold text-white"
                          >
                            +
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSpotTally(drill, customMisses)}
                          className="btn-tactile bball-surface min-h-[44px] rounded-xl px-4 text-xs font-bold"
                        >
                          Log {log.targetMakes}/{log.targetMakes + customMisses} (
                          {Math.round((log.targetMakes / (log.targetMakes + customMisses)) * 100)}%)
                        </button>
                      </div>
                    )}
                  </div>
                )
              ) : (
                /* Optional Live Shot-by-Shot Tap Pads */
                <div className={`grid gap-3 ${draft.makesOnly ? 'grid-cols-1' : 'grid-cols-2'}`}>
                  <button
                    type="button"
                    onClick={() => handleQuickShot(drill.id, 'make')}
                    className="btn-tactile keep-white flex min-h-[92px] sm:min-h-[104px] flex-col items-center justify-center rounded-3xl bg-[var(--make-solid-btn)] px-4 text-white shadow-lg"
                  >
                    <span className="font-display text-3xl font-bold uppercase tracking-wider">
                      + Made
                    </span>
                    <span className="mt-0.5 text-xs font-semibold text-white/80 hidden sm:inline">
                      Press M
                    </span>
                  </button>

                  {!draft.makesOnly && (
                    <button
                      type="button"
                      onClick={() => handleQuickShot(drill.id, 'miss')}
                      className="btn-tactile keep-white flex min-h-[92px] sm:min-h-[104px] flex-col items-center justify-center rounded-3xl bg-[var(--miss-solid-btn)] px-4 text-white shadow-lg"
                    >
                      <span className="font-display text-3xl font-bold uppercase tracking-wider">
                        + Miss
                      </span>
                      <span className="mt-0.5 text-xs font-semibold text-white/80 hidden sm:inline">
                        Press X
                      </span>
                    </button>
                  )}
                </div>
              )}

              {/* Quick Undo + Optional Streak + Jump Selector */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={!canUndo}
                  onClick={() => handleUndoShot(drill.id)}
                  className="btn-tactile inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-4 text-xs font-bold text-white disabled:opacity-35"
                >
                  <Undo2 className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                  <span>Undo last tap</span>
                </button>

                <select
                  aria-label="Jump to drill"
                  value={drill.id}
                  onChange={(e) => setFocusDrillId(e.target.value)}
                  className="min-h-[44px] min-w-0 flex-1 sm:flex-none sm:max-w-[280px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 text-base sm:text-xs font-semibold text-white focus:border-[var(--accent-primary)]"
                >
                  {activeDrills.map(({ drill: item }, idx) => {
                    const itemLog = draft.drills[item.id];
                    const done = (itemLog?.makes ?? 0) >= (itemLog?.targetMakes ?? item.targetMakes);
                    return (
                      <option key={item.id} value={item.id}>
                        {idx + 1}. {done ? '✓ ' : ''}
                        {item.name}
                      </option>
                    );
                  })}
                </select>
              </div>
                </div>
              </div>
            </section>
          );
        })()
      ) : (
      /* Minimalist Drill Sections (List Mode) */
      <div className="space-y-3">
        {[
          ...activeTemplate.blocks,
          ...((draft.extraDrills?.length ?? 0) > 0
            ? [{ id: 'extra-drills', name: 'Bonus Drills (Today)', drills: draft.extraDrills ?? [] }]
            : []),
        ].map((block) => {
          const skippedSet = new Set(draft.skippedDrillIds ?? []);
          const visibleDrills = block.drills.filter((d) => !skippedSet.has(d.id));
          if (visibleDrills.length === 0) return null;

          const blockStat = summary.byBlock[block.id] ?? {
            makes: 0,
            attempts: 0,
            targetMakes: 0,
            pct: null,
          };
          const isCollapsed = !!collapsedBlocks[block.id];
          const blockDone = blockStat.targetMakes > 0 && blockStat.makes >= blockStat.targetMakes;

          return (
            <section
              key={block.id}
              className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
            >
              <button
                type="button"
                onClick={() => toggleBlock(block.id)}
                aria-expanded={!isCollapsed}
                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-white/[0.02] transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                      blockDone ? 'bg-[var(--make-solid)]' : 'bball-surface'
                    }`}
                    aria-hidden="true"
                  />
                  <h3 className="text-sm sm:text-base font-bold leading-snug text-white">
                    {block.name}
                  </h3>
                </div>

                <div className="flex items-center gap-2.5 shrink-0 tabular">
                  <span
                    className={`text-xs font-semibold ${
                      blockDone ? 'text-[var(--make-text)]' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {blockStat.makes}/{blockStat.targetMakes}
                    {!draft.makesOnly && blockStat.attempts > 0
                      ? ` · ${formatPct(blockStat.pct, 0)}`
                      : ''}
                  </span>
                  {isCollapsed ? (
                    <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                  ) : (
                    <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                  )}
                </div>
              </button>

              {!isCollapsed && (
                <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
                  {visibleDrills.map((drill) => {
                    const log: DrillLog = draft.drills[drill.id] ?? {
                      drillId: drill.id,
                      makes: 0,
                      attempts: draft.makesOnly ? null : 0,
                      targetMakes: drill.targetMakes,
                    };
                    const pct = draft.makesOnly ? null : calcPct(log.makes, log.attempts);
                    const lastEntry = lastLogByDrill.get(drill.id);
                    const prevLog = previousSession?.drills[drill.id] ?? lastEntry?.log;
                    const prevMakesOnly = previousSession?.drills[drill.id]
                      ? previousSession.makesOnly
                      : (lastEntry?.makesOnly ?? true);
                    const prevPct =
                      prevLog && !prevMakesOnly ? calcPct(prevLog.makes, prevLog.attempts) : null;
                    const delta = drillDelta(log, prevLog, draft.makesOnly, prevMakesOnly);
                    const hitTarget = log.makes >= log.targetMakes;
                    const drillGuide = getDrillDescription(drill, draft.partnerMode ?? 'solo');

                    return (
                      <div key={drill.id} className="px-4 py-3.5 sm:px-5">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          {/* Left: Full Drill Name, Coaching Guide, On-the-Fly Goal Edit & Skip */}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2 sm:justify-start">
                              <div className="flex items-start gap-2 min-w-0">
                                {hitTarget && (
                                  <Check
                                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--make-text)]"
                                    aria-label="Goal reached"
                                  />
                                )}
                                <span className="text-sm sm:text-[15px] font-semibold leading-snug text-white break-words">
                                  {drill.name}
                                </span>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                {isAljimTemplate && hasAljimAnimation(drill) && (
                                  <button
                                    type="button"
                                    onClick={() => setDemoModalDrill(drill)}
                                    title={`Watch 3D court demo for ${drill.name}`}
                                    aria-label={`Watch 3D court demo for ${drill.name}`}
                                    className="btn-tactile inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-well)] px-2.5 text-xs font-bold text-[var(--accent-primary)] hover:border-[var(--accent-primary)]"
                                  >
                                    <Video className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                    <span>3D Demo</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setFocusDrillId(drill.id);
                                    setFocusMode(true);
                                  }}
                                  title={`Open ${drill.name} in Focus Mode`}
                                  aria-label={`Open ${drill.name} in Focus Mode`}
                                  className="btn-tactile flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-white/5 hover:text-[var(--accent-primary)]"
                                >
                                  <Maximize2 className="h-4 w-4" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onToggleSkipDrill(drill.id)}
                                  title="Skip this drill today"
                                  aria-label={`Skip ${drill.name} today`}
                                  className="btn-tactile flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-white/5 hover:text-white"
                                >
                                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                                </button>
                              </div>
                            </div>

                            {drillGuide && (
                              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                                {drillGuide}
                              </p>
                            )}

                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)] tabular">
                              {editingGoalId === drill.id ? (
                                <span className="inline-flex items-center gap-1.5">
                                  <span>Goal:</span>
                                  <input
                                    type="number"
                                    inputMode="numeric"
                                    min={1}
                                    autoFocus
                                    aria-label={`Target makes for ${drill.name}`}
                                    value={log.targetMakes}
                                    onChange={(e) =>
                                      onUpdateDrillLog(drill.id, (cur) => ({
                                        ...cur,
                                        targetMakes: Math.max(1, parseInt(e.target.value, 10) || 1),
                                      }))
                                    }
                                    onBlur={() => setEditingGoalId(null)}
                                    onKeyDown={(e) => e.key === 'Enter' && setEditingGoalId(null)}
                                    className="w-16 rounded-lg border border-[var(--accent-primary)] bg-[var(--bg-well)] px-2 py-1 text-center text-base sm:text-xs font-bold text-white"
                                  />
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setEditingGoalId(drill.id)}
                                  title="Tap to change today's goal"
                                  className="btn-tactile min-h-[36px] rounded-lg border border-transparent px-1.5 -mx-1 hover:border-[var(--border-strong)] hover:text-white"
                                >
                                  Goal: {log.targetMakes}
                                </button>
                              )}

                              {drill.editableTarget && (
                                <div className="inline-flex items-center gap-1.5">
                                  {[5, 10, 30].map((preset) => (
                                    <button
                                      key={preset}
                                      type="button"
                                      onClick={() =>
                                        onUpdateDrillLog(drill.id, (cur) => ({
                                          ...cur,
                                          targetMakes: preset,
                                        }))
                                      }
                                      className={`btn-tactile min-h-[36px] min-w-[36px] rounded-lg border px-2.5 text-xs font-semibold ${
                                        log.targetMakes === preset
                                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                                          : 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-muted)] hover:text-white'
                                      }`}
                                    >
                                      {preset}
                                    </button>
                                  ))}
                                </div>
                              )}

                              {!draft.makesOnly && pct !== null && (
                                <span className="font-semibold text-white">
                                  · {Math.round(pct)}%
                                </span>
                              )}

                              {delta !== null && (
                                <span
                                  className={`whitespace-nowrap font-semibold ${
                                    delta >= 0
                                      ? 'text-[var(--make-text)]'
                                      : 'text-[var(--miss-text)]'
                                  }`}
                                >
                                  ({delta >= 0 ? '↑' : '↓'} {formatDelta(delta)})
                                </span>
                              )}

                              {prevLog && (
                                <span className="whitespace-nowrap text-xs text-[var(--text-muted)]">
                                  · Last:{' '}
                                  <span className="text-[var(--text-secondary)] font-semibold">
                                    {prevLog.makes}
                                    {!prevMakesOnly && prevLog.attempts !== null
                                      ? `/${prevLog.attempts}`
                                      : ''}
                                    {prevPct !== null ? ` (${Math.round(prevPct)}%)` : ''}
                                  </span>
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Right: Quick Courtside +Make/+Miss/Undo Taps + Direct Numeric Inputs */}
                          <MinimalNumericInputs
                            drillName={drill.name}
                            makes={log.makes}
                            attempts={log.attempts}
                            makesOnly={draft.makesOnly}
                            trackStreak={drill.trackStreak}
                            bestStreak={log.bestStreak}
                            canUndo={(undoCounts[drill.id] ?? 0) > 0}
                            onQuickMake={() => handleQuickShot(drill.id, 'make')}
                            onQuickMiss={() => handleQuickShot(drill.id, 'miss')}
                            onUndo={() => handleUndoShot(drill.id)}
                            onChangeMakes={(val) =>
                              onUpdateDrillLog(drill.id, (cur) => ({
                                ...cur,
                                makes: val,
                              }))
                            }
                            onChangeAttempts={(val) =>
                              onUpdateDrillLog(drill.id, (cur) => ({
                                ...cur,
                                attempts: val,
                              }))
                            }
                            onChangeStreak={(val) =>
                              onUpdateDrillLog(drill.id, (cur) => ({
                                ...cur,
                                bestStreak: val,
                              }))
                            }
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
      )}

      {/* Skipped Drills Restore Strip + On-the-Fly Add Extra Drill */}
      <div className="space-y-3">
        {(draft.skippedDrillIds?.length ?? 0) > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-xs">
            <span className="text-[var(--text-muted)]">
              {draft.skippedDrillIds?.length} skipped drill
              {(draft.skippedDrillIds?.length ?? 0) === 1 ? '' : 's'} hidden today
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(draft.skippedDrillIds ?? []).map((id) => {
                const found = [
                  ...activeTemplate.blocks.flatMap((b) => b.drills),
                  ...(draft.extraDrills ?? []),
                ].find((d) => d.id === id);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onToggleSkipDrill(id)}
                    className="btn-tactile inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-3 text-xs font-semibold text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span>{found?.name ?? 'Restore'}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {showAddExtra ? (
          <div className="sheet-enter rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <AddDrillForm
              heading="Add Bonus Drill for Today"
              placeholder="e.g., Deep Logo 3s"
              idPrefix="extra"
              onAdd={(drill) => {
                onAddExtraDrill(drill);
                setShowAddExtra(false);
              }}
              onCancel={() => setShowAddExtra(false)}
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowAddExtra(true)}
            className="btn-tactile flex w-full min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/60 text-xs font-bold text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-white"
          >
            <Plus className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>Add Extra Drill for Today</span>
          </button>
        )}
      </div>

      {/* End-of-Workout Feel & Notes */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-3.5">
        <div>
          <h3 className="text-sm font-bold text-white">How did this workout feel?</h3>
          <p className="text-xs text-[var(--text-muted)]">Optional — add before saving</p>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="How this workout felt">
          {MOOD_TAGS.map((tag) => {
            const active = draft.moodTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => onToggleMood(tag)}
                aria-pressed={active}
                className={`btn-tactile min-h-[44px] rounded-xl border px-3.5 text-xs font-semibold ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)] hover:text-white'
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>

        <label className="block space-y-1">
          <span className="block text-xs font-semibold text-[var(--text-muted)]">Workout Notes</span>
          <textarea
            rows={3}
            value={draft.notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="Quick notes about your shooting today..."
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-3.5 text-base sm:text-sm text-white placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)]"
          />
        </label>
      </section>

      {/* Toast */}
      {saveFeedback && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-[calc(var(--mobile-savebar-bottom)+4.5rem)] lg:bottom-24 left-1/2 z-50 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-2xl border px-4 py-2 text-xs font-bold shadow-2xl ${
            saveFeedback.type === 'ok'
              ? 'border-[var(--make-border)] bg-[var(--toast-ok-bg)] text-[var(--make-text)]'
              : 'border-[var(--miss-border)] bg-[var(--toast-err-bg)] text-[var(--miss-text)]'
          }`}
        >
          <span>{saveFeedback.msg}</span>
          {saveFeedback.type === 'ok' && lastTallyUndo && (
            <button
              type="button"
              onClick={handleUndoLastTally}
              className="btn-tactile min-h-[44px] shrink-0 rounded-full border border-white/25 bg-white/10 px-3.5 text-xs font-bold text-white hover:bg-white/20"
            >
              Undo
            </button>
          )}
        </div>
      )}

      {/* Minimalist Floating Save Bar (safe-area aware above the mobile pill dock) */}
      <div className="fixed bottom-[var(--mobile-savebar-bottom)] lg:bottom-4 left-0 right-0 z-30 px-4 sm:px-6 pointer-events-none">
        <div className="pointer-events-auto relative mx-auto flex max-w-4xl items-center justify-between gap-3 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 px-4 py-2.5 shadow-[0_12px_36px_rgba(0,0,0,0.6)] backdrop-blur-xl">
          <div
            className="absolute left-0 right-0 top-0 h-[2px] bg-white/5"
            role="progressbar"
            aria-valuenow={Math.round(progressPct)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Workout progress"
          >
            <div
              className="progress-fill bball-surface h-full w-full"
              style={{ transform: `scaleX(${progressPct / 100})` }}
            />
          </div>

          <div className="min-w-0 tabular">
            <span className="text-sm sm:text-base font-bold text-white">
              {summary.grandTotal.makes}
              <span className="text-[var(--text-muted)] font-normal">
                /{summary.grandTotal.targetMakes} made
              </span>
            </span>
            {!draft.makesOnly && summary.grandTotal.attempts > 0 && (
              <span className="ml-2.5 text-xs font-semibold text-[var(--accent-primary)]">
                {formatPct(summary.grandTotal.pct, 0)}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleSave}
            className="btn-tactile bball-surface flex min-h-[44px] shrink-0 items-center gap-2 rounded-full px-5 text-sm font-bold"
          >
            {!editingSessionId && timer.status !== 'idle' ? (
              <>
                <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>End &amp; Save</span>
              </>
            ) : (
              <>
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>{editingSessionId ? 'Update' : 'Save Workout'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Expanded / List-Mode 3D Demo Modal (Aljim Workout only) */}
      {isAljimTemplate && (
        <AljimDemoModal
          drill={demoModalDrill}
          guide={
            demoModalDrill
              ? getDrillDescription(demoModalDrill, draft.partnerMode ?? 'solo')
              : undefined
          }
          partnerMode={draft.partnerMode ?? 'solo'}
          partnerLabel={activeTemplate.partnerLabel}
          onPartnerModeChange={onPartnerModeChange}
          onClose={() => setDemoModalDrill(null)}
        />
      )}
    </div>
  );
}

function MinimalNumericInputs({
  drillName,
  makes,
  attempts,
  makesOnly,
  trackStreak,
  bestStreak,
  canUndo,
  onQuickMake,
  onQuickMiss,
  onUndo,
  onChangeMakes,
  onChangeAttempts,
  onChangeStreak,
}: {
  drillName: string;
  makes: number;
  attempts: number | null;
  makesOnly: boolean;
  trackStreak?: boolean;
  bestStreak?: number;
  canUndo: boolean;
  onQuickMake: () => void;
  onQuickMiss: () => void;
  onUndo: () => void;
  onChangeMakes: (val: number) => void;
  onChangeAttempts: (val: number) => void;
  onChangeStreak?: (val: number) => void;
}) {
  const errId = useId();
  const [rawAttempts, setRawAttempts] = useState<string | null>(null);
  const displayAttempts =
    rawAttempts !== null ? rawAttempts : attempts === null || attempts === 0 ? '' : String(attempts);
  const parsedDraft = rawAttempts !== null && rawAttempts !== '' ? parseInt(rawAttempts, 10) : null;
  const belowMakes = parsedDraft !== null && !Number.isNaN(parsedDraft) && parsedDraft < makes;

  return (
    <div className="shrink-0 space-y-2">
      {/* One-handed courtside quick-tap buttons + 1-tap undo + direct numeric edit */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onQuickMake}
          aria-label={`Add 1 make for ${drillName}`}
          className="btn-tactile flex min-h-[44px] min-w-[54px] items-center justify-center rounded-xl border border-[var(--make-border)] bg-[var(--make-bg)] px-2.5 text-xs font-bold text-[var(--make-text)]"
        >
          +Make
        </button>

        {!makesOnly && (
          <button
            type="button"
            onClick={onQuickMiss}
            aria-label={`Add 1 miss for ${drillName}`}
            className="btn-tactile flex min-h-[44px] min-w-[50px] items-center justify-center rounded-xl border border-[var(--miss-border)] bg-[var(--miss-bg)] px-2.5 text-xs font-bold text-[var(--miss-text)]"
          >
            +Miss
          </button>
        )}

        {canUndo && (
          <button
            type="button"
            onClick={onUndo}
            aria-label={`Undo last shot for ${drillName}`}
            title="Undo last tap"
            className="btn-tactile flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-well)] text-[var(--text-secondary)] hover:text-white"
          >
            <Undo2 className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        <label className="flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 min-h-[44px] focus-within:border-[var(--accent-primary)]">
          <span className="text-xs font-semibold text-[var(--text-muted)]">Made</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            aria-label={`${drillName} made`}
            value={makes === 0 ? '' : makes}
            placeholder="0"
            onChange={(e) => {
              const val = e.target.value === '' ? 0 : parseInt(e.target.value, 10);
              onChangeMakes(Number.isNaN(val) ? 0 : Math.max(0, val));
            }}
            className="w-12 bg-transparent text-right text-base font-bold text-white tabular"
          />
        </label>

        {!makesOnly && (
          <>
            <span className="text-sm font-semibold text-[var(--text-muted)]" aria-hidden="true">
              /
            </span>
            <label
              className={`flex items-center gap-1.5 rounded-xl border bg-[var(--bg-well)] px-3 min-h-[44px] ${
                belowMakes
                  ? 'border-[var(--miss-solid)]'
                  : 'border-[var(--border-subtle)] focus-within:border-[var(--accent-primary)]'
              }`}
            >
              <span className="text-xs font-semibold text-[var(--text-muted)]">Total</span>
              <input
                type="number"
                inputMode="numeric"
                min={makes}
                aria-label={`${drillName} total shots`}
                aria-invalid={belowMakes}
                aria-describedby={belowMakes ? errId : undefined}
                value={displayAttempts}
                placeholder={String(makes)}
                onFocus={() =>
                  setRawAttempts(attempts === null || attempts === 0 ? '' : String(attempts))
                }
                onChange={(e) => {
                  setRawAttempts(e.target.value);
                  const val = parseInt(e.target.value, 10);
                  if (!Number.isNaN(val) && val >= makes) {
                    onChangeAttempts(val);
                  }
                }}
                onBlur={() => {
                  const val = rawAttempts ? parseInt(rawAttempts, 10) : 0;
                  onChangeAttempts(Number.isNaN(val) ? makes : Math.max(makes, val));
                  setRawAttempts(null);
                }}
                className="w-12 bg-transparent text-right text-base font-bold text-white tabular"
              />
            </label>
          </>
        )}

        {trackStreak && onChangeStreak && (
          <label className="flex items-center gap-1.5 rounded-xl border border-[var(--accent-primary)]/35 bg-[var(--bg-well)] px-3 min-h-[44px] focus-within:border-[var(--accent-primary)]">
            <span className="text-xs font-semibold text-[var(--accent-primary)]">In a row</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={makes || undefined}
              aria-label={`${drillName} best streak in a row`}
              value={!bestStreak ? '' : bestStreak}
              placeholder="0"
              onChange={(e) => {
                const val = e.target.value === '' ? 0 : parseInt(e.target.value, 10);
                onChangeStreak(Number.isNaN(val) ? 0 : Math.max(0, val));
              }}
              className="w-10 bg-transparent text-right text-base font-bold text-white tabular"
            />
          </label>
        )}
      </div>
      {belowMakes && (
        <p id={errId} role="alert" className="text-xs font-semibold text-[var(--miss-text)]">
          Total must be at least {makes}.
        </p>
      )}
    </div>
  );
}

function WeeklyPlanList({
  weeklyPlan,
  weeklyRule,
  todayDayIndex,
}: {
  weeklyPlan: WeeklyPlanDay[];
  weeklyRule?: string;
  todayDayIndex: number | null;
}) {
  const badgeStyle = (intensity: WeeklyPlanDay['intensity']) => {
    if (intensity === 'full') {
      return 'border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]';
    }
    if (intensity === 'light') {
      return 'border-[var(--make-border)] bg-[var(--make-bg)] text-[var(--make-text)]';
    }
    if (intensity === 'recovery') {
      return 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)]';
    }
    return 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-muted)]';
  };

  return (
    <div className="space-y-2.5">
      <div className="space-y-1.5">
        {weeklyPlan.map((day) => {
          const isToday = todayDayIndex === day.dayIndex;
          return (
            <div
              key={day.dayIndex}
              className={`rounded-xl border px-3 py-2.5 text-xs ${
                isToday
                  ? 'border-[var(--accent-primary)]/60 bg-[var(--accent-primary)]/10'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]/70'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`inline-flex min-w-[38px] justify-center rounded-md px-1.5 py-0.5 text-[11px] font-extrabold uppercase ${
                      isToday
                        ? 'bball-surface'
                        : 'bg-[var(--bg-well)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {day.shortDay}
                  </span>
                  <span className="font-bold text-white">{day.label}</span>
                  {isToday && (
                    <span className="rounded-full bg-[var(--accent-primary)]/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[var(--accent-primary)]">
                      Today
                    </span>
                  )}
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold tabular ${badgeStyle(
                    day.intensity,
                  )}`}
                >
                  {day.duration}
                </span>
              </div>
              <p className="mt-1.5 leading-relaxed text-[var(--text-secondary)]">{day.focus}</p>
            </div>
          );
        })}
      </div>

      {weeklyRule && (
        <div className="rounded-xl border border-[var(--make-border)] bg-[var(--make-bg)] px-3 py-2.5 text-xs leading-relaxed text-[var(--make-text)]">
          <strong className="font-extrabold">Game Constraint: </strong>
          {weeklyRule}
        </div>
      )}
    </div>
  );
}
