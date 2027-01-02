import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  FastForward,
  Minus,
  Pause,
  Play,
  Plus,
  RefreshCw,
  SkipForward,
  Square,
  Volume2,
  VolumeX,
  X,
  Zap,
} from './AppIcons.tsx';
import {
  playBurstCue,
  playCompleteCue,
  playCountdownPip,
  playRestCue,
  playStartCue,
  unlockHandleAudio,
} from '../lib/handleAudio.ts';
import {
  FULL_DYLAN_SEGMENTS,
  HANDLE_DRILL_LIBRARY,
  TIER4_LIVE_CUES,
  cloneBlocks,
  formatMmSs,
  resolveDrillParams,
} from '../lib/handleEngine.ts';
import type {
  HandleBlock,
  HandleDrill,
  HandleTierConfig,
  HandleWorkoutKey,
} from '../types/handle.ts';

interface HandleLiveRunnerProps {
  workoutKey: HandleWorkoutKey;
  initialBlocks: HandleBlock[];
  tier: HandleTierConfig;
  muted: boolean;
  fullDylanMode: boolean;
  onToggleFullDylanMode: (next: boolean) => void;
  onToggleMute: () => void;
  onSaveDrillToTemplate: (blockId: string, drillId: string, updated: HandleDrill) => void;
  onFinishSession: (result: {
    durationSeconds: number;
    completedBlocks: number;
    totalReps: number;
  }) => void;
  onDiscard: () => void;
}

type RunnerPhase = 'work' | 'rest';

export function HandleLiveRunner({
  workoutKey,
  initialBlocks,
  tier,
  muted,
  fullDylanMode,
  onToggleFullDylanMode,
  onToggleMute,
  onSaveDrillToTemplate,
  onFinishSession,
  onDiscard,
}: HandleLiveRunnerProps) {
  const [blocks, setBlocks] = useState<HandleBlock[]>(() =>
    cloneBlocks(initialBlocks).filter((b) => b.enabled && b.drills.length > 0),
  );
  const [blockIdx, setBlockIdx] = useState(0);
  const [drillIdx, setDrillIdx] = useState(0);

  // Active session total clock (counts every second the workout is running, including partial sessions)
  const [activeSeconds, setActiveSeconds] = useState(0);
  const [running, setRunning] = useState(true);
  const [completedBlocks, setCompletedBlocks] = useState(0);
  const [totalRepsLogged, setTotalRepsLogged] = useState(0);

  // Per-drill live state
  const [phase, setPhase] = useState<RunnerPhase>('work');
  const [round, setRound] = useState(1);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [repsCompleted, setRepsCompleted] = useState(0);
  const [cueExpanded, setCueExpanded] = useState(true);
  const [burstFlash, setBurstFlash] = useState(false);
  const [randomCueIdx, setRandomCueIdx] = useState(() =>
    Math.floor(Math.random() * TIER4_LIVE_CUES.length),
  );

  // Live Swap / Edit panel (never stops or resets the session clock!)
  const [showLiveSwap, setShowLiveSwap] = useState(false);
  const [customSwapName, setCustomSwapName] = useState('');
  const [customSwapCue, setCustomSwapCue] = useState('');
  const [pendingTemplateSave, setPendingTemplateSave] = useState<{
    blockId: string;
    drill: HandleDrill;
  } | null>(null);
  const [savedChipFeedback, setSavedChipFeedback] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);

  // Next random burst timestamp for Tier 4 Block 2 + live refs for wall-clock interval ticking
  const nextRandomBurstAtRef = useRef<number | null>(null);
  const secondsLeftRef = useRef(0);
  const activeSecondsRef = useRef(0);
  const totalRepsRef = useRef(0);
  const completedBlockIdsRef = useRef<Set<string>>(new Set());
  const lastTickAtRef = useRef<number>(Date.now());
  const burstTimerRef = useRef<number | null>(null);
  const [wakeLocked, setWakeLocked] = useState(false);

  const setSecondsSync = (val: number) => {
    secondsLeftRef.current = val;
    setSecondsLeft(val);
  };

  useEffect(() => {
    activeSecondsRef.current = activeSeconds;
  }, [activeSeconds]);

  useEffect(() => {
    totalRepsRef.current = totalRepsLogged;
  }, [totalRepsLogged]);

  useEffect(() => {
    return () => {
      if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
    };
  }, []);

  // Keep phone screen awake while Handle Sprint live runner is running
  useEffect(() => {
    if (!running) {
      setWakeLocked(false);
      return;
    }
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    if (!nav.wakeLock) return;

    let sentinel: { release: () => Promise<void> } | null = null;
    let cancelled = false;

    const acquire = async () => {
      try {
        sentinel = await nav.wakeLock!.request('screen');
        if (!cancelled) setWakeLocked(true);
      } catch {
        if (!cancelled) setWakeLocked(false);
      }
    };

    void acquire();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void acquire();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      setWakeLocked(false);
      void sentinel?.release().catch(() => {});
    };
  }, [running]);

  const currentBlock = blocks[blockIdx] ?? null;
  const currentDrill = currentBlock?.drills[drillIdx] ?? null;

  const params = useMemo(() => {
    if (!currentBlock || !currentDrill) return null;
    return resolveDrillParams(currentDrill, currentBlock.blockNumber, tier);
  }, [currentBlock, currentDrill, tier]);

  // Initialize drill timer whenever blockIdx or drillIdx changes
  useEffect(() => {
    if (!currentBlock || !currentDrill || !params) return;
    setPhase('work');
    setRound(1);
    setRepsCompleted(0);
    setBurstFlash(false);
    setShowLiveSwap(false);
    setPendingTemplateSave(null);

    if (currentDrill.type === 'interval') {
      setSecondsSync(params.workSeconds);
    } else if (currentDrill.type === 'countdown') {
      setSecondsSync(params.durationSeconds);
      if (params.burstMode === 'random30') {
        nextRandomBurstAtRef.current = Math.max(
          15,
          params.durationSeconds - (18 + Math.floor(Math.random() * 18)),
        );
      } else {
        nextRandomBurstAtRef.current = null;
      }
    } else if (currentDrill.type === 'live_attacks' && fullDylanMode) {
      setSecondsSync(900); // 15:00 Full Dylan Block (3 x 5:00 segments)
    } else {
      setSecondsSync(0);
    }
    playStartCue(muted);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blockIdx, drillIdx]);

  // If user toggles Standard (7m) <-> Full Dylan (15m) live while on Block 4 Live Attacks
  useEffect(() => {
    if (currentDrill?.type !== 'live_attacks') return;
    if (fullDylanMode) {
      if (secondsLeftRef.current <= 0) setSecondsSync(900);
    } else {
      setSecondsSync(0);
    }
  }, [fullDylanMode, currentDrill?.type]);

  // Advance to next drill or block
  const advanceDrill = (markBlockDoneIfLast = true) => {
    if (!currentBlock) return;
    if (drillIdx + 1 < currentBlock.drills.length) {
      setDrillIdx((i) => i + 1);
      return;
    }
    if (markBlockDoneIfLast) {
      completedBlockIdsRef.current.add(currentBlock.id);
      setCompletedBlocks(completedBlockIdsRef.current.size);
    }
    if (blockIdx + 1 < blocks.length) {
      playCompleteCue(muted);
      setBlockIdx((b) => b + 1);
      setDrillIdx(0);
    } else {
      playCompleteCue(muted);
      onFinishSession({
        durationSeconds: Math.max(activeSecondsRef.current, 1),
        completedBlocks: completedBlockIdsRef.current.size,
        totalReps: totalRepsRef.current,
      });
    }
  };

  const skipBlock = () => {
    if (blockIdx + 1 < blocks.length) {
      playRestCue(muted);
      setBlockIdx((b) => b + 1);
      setDrillIdx(0);
    } else {
      playCompleteCue(muted);
      onFinishSession({
        durationSeconds: Math.max(activeSecondsRef.current, 1),
        completedBlocks: completedBlockIdsRef.current.size,
        totalReps: totalRepsRef.current,
      });
    }
  };

  const skipRound = () => {
    if (!currentDrill || !params) return;
    if (currentDrill.type === 'interval') {
      if (round < params.rounds) {
        setRound((r) => r + 1);
        setPhase('work');
        setSecondsSync(params.workSeconds);
        playStartCue(muted);
      } else {
        advanceDrill(true);
      }
      return;
    }
    if (currentDrill.type === 'reps') {
      if (round < params.sets) {
        setRound((r) => r + 1);
        setPhase('work');
        setSecondsSync(0);
        playStartCue(muted);
      } else {
        advanceDrill(true);
      }
      return;
    }
    advanceDrill(true);
  };

  // Wall-clock ticker (uses Date.now() deltas so phone sleep or app switching never freezes timers)
  useEffect(() => {
    if (!running || !currentDrill || !params) return;
    lastTickAtRef.current = Date.now();

    const triggerBurstFlash = (ms: number) => {
      setBurstFlash(true);
      if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
      burstTimerRef.current = window.setTimeout(() => setBurstFlash(false), ms);
    };

    const tick = () => {
      const now = Date.now();
      const deltaSec = Math.floor((now - lastTickAtRef.current) / 1000);
      if (deltaSec < 1) return;
      lastTickAtRef.current += deltaSec * 1000;

      activeSecondsRef.current += deltaSec;
      setActiveSeconds(activeSecondsRef.current);

      const isFullDylanClock = currentDrill.type === 'live_attacks' && fullDylanMode;
      const isTimerActive =
        currentDrill.type === 'interval' ||
        currentDrill.type === 'countdown' ||
        isFullDylanClock ||
        (currentDrill.type === 'reps' && phase === 'rest');

      if (!isTimerActive) return;

      const prev = secondsLeftRef.current;
      const next = Math.max(0, prev - deltaSec);

      // 3-2-1 countdown pips (including before 5:00 & 10:00 Full Dylan transitions)
      if (
        deltaSec === 1 &&
        (next === 3 ||
          next === 2 ||
          next === 1 ||
          (isFullDylanClock &&
            (next === 603 ||
              next === 602 ||
              next === 601 ||
              next === 303 ||
              next === 302 ||
              next === 301)))
      ) {
        playCountdownPip(muted);
      }

      // Full Dylan (15m) audio transition cues at 5:00 (600s left) and 10:00 (300s left)
      if (isFullDylanClock && ((prev > 600 && next <= 600) || (prev > 300 && next <= 300))) {
        playBurstCue(muted);
        triggerBurstFlash(2600);
      }

      // Tier 3 / 4 Block 2 burst beeps
      if (currentDrill.type === 'countdown' && next > 3) {
        if (
          params.burstMode === 'fixed30' &&
          Math.floor((prev - 1) / 30) > Math.floor((next - 1) / 30)
        ) {
          playBurstCue(muted);
          triggerBurstFlash(2400);
        } else if (
          params.burstMode === 'random30' &&
          nextRandomBurstAtRef.current !== null &&
          prev > nextRandomBurstAtRef.current &&
          next <= nextRandomBurstAtRef.current
        ) {
          playBurstCue(muted);
          triggerBurstFlash(2400);
          nextRandomBurstAtRef.current = Math.max(
            10,
            next - (20 + Math.floor(Math.random() * 20)),
          );
        }
      }

      if (next > 0) {
        setSecondsSync(next);
        return;
      }

      // Timer hit 0 — transition state cleanly outside state updaters
      if (currentDrill.type === 'interval') {
        if (phase === 'work') {
          if (round >= params.rounds) {
            setSecondsSync(0);
            advanceDrill(true);
            return;
          }
          if (params.restSeconds > 0) {
            setPhase('rest');
            playRestCue(muted);
            setSecondsSync(params.restSeconds);
            return;
          }
          // 0s OFF (Tier 4): immediately start next round
          setRound((r) => r + 1);
          playStartCue(muted);
          setSecondsSync(params.workSeconds);
          return;
        } else {
          setPhase('work');
          setRound((r) => r + 1);
          playStartCue(muted);
          setSecondsSync(params.workSeconds);
          return;
        }
      }

      if (currentDrill.type === 'countdown' || isFullDylanClock) {
        setSecondsSync(0);
        advanceDrill(true);
        return;
      }

      if (currentDrill.type === 'reps' && phase === 'rest') {
        setPhase('work');
        setRound((r) => r + 1);
        playStartCue(muted);
        setSecondsSync(0);
      }
    };

    const id = window.setInterval(tick, 250);
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, currentDrill, params, phase, round, muted, blockIdx, drillIdx, fullDylanMode]);

  // Helper: update current drill in-session only, and offer "Save to Template" chip
  const applyLiveDrillPatch = (patch: Partial<HandleDrill>) => {
    if (!currentBlock || !currentDrill) return;
    const updated: HandleDrill = { ...currentDrill, ...patch };
    setBlocks((prev) =>
      prev.map((b, bi) =>
        bi !== blockIdx
          ? b
          : {
              ...b,
              drills: b.drills.map((d, di) => (di === drillIdx ? updated : d)),
            },
      ),
    );
    setPendingTemplateSave({ blockId: currentBlock.id, drill: updated });
    setSavedChipFeedback(false);
  };

  const handleSaveChipToTemplate = () => {
    if (!pendingTemplateSave) return;
    onSaveDrillToTemplate(pendingTemplateSave.blockId, pendingTemplateSave.drill.id, pendingTemplateSave.drill);
    setSavedChipFeedback(true);
    setTimeout(() => {
      setPendingTemplateSave(null);
      setSavedChipFeedback(false);
    }, 1600);
  };

  const adjustTime = (delta: number) => {
    setSecondsSync(Math.max(5, secondsLeftRef.current + delta));
  };

  const handleCompleteRepSet = () => {
    unlockHandleAudio();
    if (!params) return;
    setTotalRepsLogged((r) => r + params.repsPerSide * 2);
    if (round >= params.sets) {
      advanceDrill(true);
      return;
    }
    if (params.restSeconds > 0) {
      setPhase('rest');
      setSecondsSync(params.restSeconds);
      playRestCue(muted);
    } else {
      setRound((r) => r + 1);
      playStartCue(muted);
    }
  };

  const handleTapLiveAttackRep = () => {
    unlockHandleAudio();
    const nextReps = repsCompleted + 1;
    setRepsCompleted(nextReps);
    totalRepsRef.current += 1;
    setTotalRepsLogged(totalRepsRef.current);
    if (currentBlock && params && nextReps >= params.targetReps) {
      completedBlockIdsRef.current.add(currentBlock.id);
      setCompletedBlocks(completedBlockIdsRef.current.size);
    }
    if (params?.randomCues) {
      // Pick a different random cue on every tap
      setRandomCueIdx((prev) => {
        let next = Math.floor(Math.random() * TIER4_LIVE_CUES.length);
        if (next === prev) next = (prev + 1) % TIER4_LIVE_CUES.length;
        return next;
      });
      playStartCue(muted);
    } else {
      playCountdownPip(muted);
    }
  };

  if (!currentBlock || !currentDrill || !params) {
    return null;
  }

  const isTimerDrill =
    currentDrill.type === 'interval' ||
    currentDrill.type === 'countdown' ||
    (currentDrill.type === 'reps' && phase === 'rest');

  const activeTier4Cue = TIER4_LIVE_CUES[randomCueIdx] ?? TIER4_LIVE_CUES[0];
  const fullDylanElapsed = Math.max(0, 900 - secondsLeft);
  const fullDylanSegIdx = fullDylanElapsed < 300 ? 0 : fullDylanElapsed < 600 ? 1 : 2;
  const activeFullDylanSeg = FULL_DYLAN_SEGMENTS[fullDylanSegIdx] ?? FULL_DYLAN_SEGMENTS[0];

  return (
    <div className="space-y-4 pb-36 lg:pb-12">
      {/* Top Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
        <div className="flex items-center gap-2.5 tabular">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              running ? 'bg-[var(--make-solid)] animate-pulse' : 'bg-[var(--warn-solid)]'
            }`}
            aria-hidden="true"
          />
          <span className="text-xs font-bold uppercase tracking-wider text-white">
            Workout {workoutKey} · Tier {tier.level}
          </span>
          <span className="rounded-full bg-[var(--bg-well)] px-2.5 py-0.5 text-xs font-bold text-[var(--accent-primary)]">
            {formatMmSs(activeSeconds)} active{wakeLocked ? ' · Awake' : ''}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio cues' : 'Mute audio cues'}
            className="btn-tactile flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] text-white"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-[var(--miss-text)]" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            )}
          </button>

          {confirmExit ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onFinishSession({
                    durationSeconds: Math.max(activeSeconds, 1),
                    completedBlocks,
                    totalReps: totalRepsLogged,
                  })
                }
                className="btn-tactile bball-surface min-h-[40px] rounded-full px-3.5 text-xs font-extrabold"
              >
                Save {Math.max(1, Math.round(activeSeconds / 60))}m
              </button>
              <button
                type="button"
                onClick={onDiscard}
                className="btn-tactile min-h-[40px] rounded-full border border-[var(--miss-border)] bg-[var(--miss-bg)] px-3 text-xs font-bold text-[var(--miss-text)]"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={() => setConfirmExit(false)}
                aria-label="Cancel end"
                className="btn-tactile flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmExit(true)}
              className="btn-tactile flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-3.5 text-xs font-bold text-white"
            >
              <Square className="h-3.5 w-3.5 fill-current text-[var(--accent-primary)]" aria-hidden="true" />
              <span>End &amp; Log</span>
            </button>
          )}
        </div>
      </div>

      {/* Block Progress Pills */}
      <div className="grid grid-cols-4 gap-1.5">
        {blocks.map((b, i) => (
          <button
            key={b.id}
            type="button"
            onClick={() => {
              setBlockIdx(i);
              setDrillIdx(0);
            }}
            className={`btn-tactile rounded-xl border px-2 py-2 text-center text-[11px] font-bold transition-colors ${
              i === blockIdx
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-white'
                : i < blockIdx
                  ? 'border-[var(--make-border)] bg-[var(--make-bg)] text-[var(--make-text)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
            }`}
          >
            B{b.blockNumber}
          </button>
        ))}
      </div>

      {/* Main High-Contrast On-Court Card */}
      <section className="rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5">
        {/* Block + Active Drill Header + Live Swap */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-primary)]">
                Block {currentBlock.blockNumber} · {currentBlock.title}
              </span>
              <span className="text-[11px] font-semibold text-[var(--text-muted)] tabular">
                Drill {drillIdx + 1}/{currentBlock.drills.length}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setCueExpanded((v) => !v)}
              className="mt-1 flex items-center gap-2 text-left group"
              aria-expanded={cueExpanded}
            >
              <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wide text-white leading-tight">
                {params.displayName}
              </h2>
              {cueExpanded ? (
                <ChevronUp className="h-5 w-5 shrink-0 text-[var(--text-muted)] group-hover:text-white" />
              ) : (
                <ChevronDown className="h-5 w-5 shrink-0 text-[var(--text-muted)] group-hover:text-white" />
              )}
            </button>

            {cueExpanded && (
              <p className="mt-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 py-2 text-xs font-medium leading-relaxed text-[var(--text-secondary)]">
                <strong className="text-[var(--accent-primary)]">How to do it:</strong>{' '}
                {params.displayCue}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setShowLiveSwap((v) => !v);
              setCustomSwapName(currentDrill.name);
              setCustomSwapCue(currentDrill.cue);
            }}
            className={`btn-tactile flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-2xl border px-3 text-xs font-bold ${
              showLiveSwap
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)] hover:text-white'
            }`}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Swap</span>
          </button>
        </div>

        {/* Optional "Save to Template" Chip after any live edit */}
        {pendingTemplateSave && (
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 px-3.5 py-2.5 text-xs">
            <span className="font-medium text-white">
              Applied to this session only.
            </span>
            <button
              type="button"
              onClick={handleSaveChipToTemplate}
              className="btn-tactile bball-surface inline-flex min-h-[44px] items-center gap-1 rounded-full px-3.5 text-xs font-extrabold"
            >
              {savedChipFeedback ? (
                <>
                  <Check className="h-3 w-3" aria-hidden="true" />
                  Saved!
                </>
              ) : (
                'Save to Template'
              )}
            </button>
          </div>
        )}

        {/* Live Drill Swap / Quick Edit Drawer (Timer Keeps Running!) */}
        {showLiveSwap && (
          <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-well)] p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent-primary)]">
            Live Swap / Edit (Timer stays running)
          </span>
          <button
            type="button"
            onClick={() => setShowLiveSwap(false)}
            aria-label="Close swap"
            className="btn-tactile flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="text"
            aria-label="Custom drill name"
            value={customSwapName}
            onChange={(e) => setCustomSwapName(e.target.value)}
            placeholder="Type custom drill name..."
            className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-base sm:text-xs font-semibold text-white focus:border-[var(--accent-primary)]"
          />
          <input
            type="text"
            aria-label="How to do this drill"
            value={customSwapCue}
            onChange={(e) => setCustomSwapCue(e.target.value)}
            placeholder="How to do it (coaching cue)..."
            className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-base sm:text-xs text-white focus:border-[var(--accent-primary)]"
          />
        </div>

        <button
          type="button"
          disabled={!customSwapName.trim()}
          onClick={() => {
            if (!customSwapName.trim()) return;
            applyLiveDrillPatch({
              name: customSwapName.trim(),
              cue: customSwapCue.trim() || currentDrill.cue,
            });
            setShowLiveSwap(false);
          }}
          className="btn-tactile bball-surface w-full min-h-[44px] rounded-xl text-xs font-extrabold disabled:opacity-40"
        >
          Apply Custom Drill
        </button>

        <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] pt-1">
          Or pick from library
        </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto">
              {HANDLE_DRILL_LIBRARY.map((lib) => (
                <button
                  key={lib.name}
                  type="button"
                  onClick={() => {
                    applyLiveDrillPatch({ name: lib.name, cue: lib.cue });
                    setShowLiveSwap(false);
                  }}
                  className="btn-tactile rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-left hover:border-[var(--accent-primary)]"
                >
                  <div className="text-xs font-semibold leading-snug text-white break-words">
                    {lib.name}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Burst / Segment Transition Flash Banner */}
        {burstFlash && (
          <div className="flex items-center justify-center gap-2 rounded-2xl bball-surface py-3 text-sm font-extrabold uppercase tracking-wider animate-pulse">
            <Zap className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>
              {currentDrill.type === 'live_attacks' && fullDylanMode
                ? `SWITCH COMBO → ${activeFullDylanSeg.move}`
                : 'SPRINT BURST — MAX POUND SPEED!'}
            </span>
          </div>
        )}

        {/* CENTER DISPLAY: Timer Mode OR Reps Mode OR Live Attacks Mode */}
        {isTimerDrill ? (
          <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-6 text-center space-y-4">
            <div className="flex items-center justify-center gap-2">
              <span
                className={`rounded-full px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider ${
                  phase === 'work'
                    ? 'bg-[var(--make-bg)] text-[var(--make-text)] border border-[var(--make-border)]'
                    : 'bg-[var(--warn-bg)] text-[var(--warn-text)] border border-[var(--warn-border)]'
                }`}
              >
                {phase === 'work'
                  ? currentDrill.type === 'interval'
                    ? `GO · ROUND ${round} / ${params.rounds}`
                    : 'TIMER'
                  : currentDrill.type === 'reps'
                    ? `BREAK BEFORE SET ${round + 1}`
                    : `BREAK · NEXT ROUND ${round + 1}/${params.rounds}`}
              </span>
            </div>

            <div className="font-display text-7xl sm:text-8xl font-bold leading-none text-white tabular tracking-tight">
              {formatMmSs(secondsLeft)}
            </div>

            {/* Quick -15s / +15s Time Adjust */}
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => adjustTime(-15)}
                className="btn-tactile min-h-[48px] min-w-[84px] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-sm font-bold text-white tabular"
              >
                -15s
              </button>
              <button
                type="button"
                onClick={() => adjustTime(15)}
                className="btn-tactile min-h-[48px] min-w-[84px] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-sm font-bold text-white tabular"
              >
                +15s
              </button>
            </div>
          </div>
        ) : currentDrill.type === 'reps' ? (
          /* Block 3: Reps / Sets Mode */
          <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-6 text-center space-y-4">
            <div className="flex items-center justify-center gap-2">
              <span className="rounded-full border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/15 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-[var(--accent-primary)]">
                SET {round} OF {params.sets}
              </span>
            </div>

            <div className="tabular">
              <div className="font-display text-6xl sm:text-7xl font-bold leading-none text-white">
                {params.repsPerSide}{' '}
                <span className="text-2xl text-[var(--text-muted)]">REPS / SIDE</span>
              </div>
              <p className="mt-2 text-xs font-semibold text-[var(--text-muted)]">
                {params.restSeconds}s rest between sets
              </p>
            </div>

            {/* Live Set Count Adjust */}
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={params.sets <= round}
                onClick={() => applyLiveDrillPatch({ sets: Math.max(round, params.sets - 1) })}
                className="btn-tactile flex min-h-[44px] items-center gap-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-bold text-[var(--text-secondary)] disabled:opacity-35 hover:text-white"
              >
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>1 Set</span>
              </button>
              <button
                type="button"
                onClick={() => applyLiveDrillPatch({ sets: params.sets + 1 })}
                className="btn-tactile flex min-h-[44px] items-center gap-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-bold text-[var(--text-secondary)] hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>1 Set</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleCompleteRepSet}
              className="btn-tactile bball-surface w-full min-h-[60px] rounded-2xl text-base font-extrabold uppercase tracking-wide"
            >
              {round >= params.sets
                ? 'Finish Drill → Next'
                : `Set ${round} Done → Start ${params.restSeconds}s Rest`}
            </button>
          </div>
        ) : (
          /* Block 4: Dylan Harper Live Attacks (Standard 7m OR Full Dylan 15m) */
          <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-5 sm:p-6 text-center space-y-4">
            {/* Standard (7m) / Full Dylan (15m) Toggle */}
            <div className="flex justify-center">
              <div
                role="group"
                aria-label="Block 4 attack mode"
                className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
              >
                <button
                  type="button"
                  onClick={() => onToggleFullDylanMode(false)}
                  aria-pressed={!fullDylanMode}
                  className={`btn-tactile rounded-full px-3 py-1.5 text-xs font-bold ${
                    !fullDylanMode
                      ? 'pill-active'
                      : 'text-[var(--text-muted)] hover:text-white'
                  }`}
                >
                  1 Move (7m)
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFullDylanMode(true)}
                  aria-pressed={fullDylanMode}
                  className={`btn-tactile rounded-full px-3 py-1.5 text-xs font-bold ${
                    fullDylanMode
                      ? 'bball-surface'
                      : 'text-[var(--text-muted)] hover:text-white'
                  }`}
                >
                  Full Dylan · 3 Moves (15m)
                </button>
              </div>
            </div>

            {fullDylanMode ? (
              <>
                {/* 3 x 5:00 Segment Pills */}
                <div className="grid grid-cols-3 gap-1.5">
                  {FULL_DYLAN_SEGMENTS.map((seg, i) => (
                    <div
                      key={seg.windowLabel}
                      className={`rounded-xl border px-2 py-1.5 text-[10px] font-bold tabular ${
                        i === fullDylanSegIdx
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-white'
                          : i < fullDylanSegIdx
                            ? 'border-[var(--make-border)] bg-[var(--make-bg)] text-[var(--make-text)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                      }`}
                    >
                      {seg.windowLabel}
                    </div>
                  ))}
                </div>

                {/* Active 5:00 Combo Card */}
                <div className="rounded-2xl border border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/10 p-4 text-left space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-[var(--accent-primary)]">
                      BLOCK {fullDylanSegIdx + 1} OF 3 · {activeFullDylanSeg.windowLabel}
                    </span>
                    <span className="rounded-full bg-[var(--bg-surface)] px-2.5 py-0.5 text-[10px] font-bold text-white">
                      Spot: {activeFullDylanSeg.spot}
                    </span>
                  </div>
                  <div className="font-display text-xl sm:text-2xl font-bold uppercase text-white">
                    {activeFullDylanSeg.move}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {activeFullDylanSeg.cue}
                  </div>
                </div>

                {/* 15:00 Countdown + Quick Time Adjust */}
                <div className="font-display text-6xl sm:text-7xl font-bold leading-none text-white tabular tracking-tight">
                  {formatMmSs(secondsLeft)}
                </div>

                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => adjustTime(-15)}
                    className="btn-tactile min-h-[44px] min-w-[78px] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-xs font-bold text-white tabular"
                  >
                    -15s
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustTime(15)}
                    className="btn-tactile min-h-[44px] min-w-[78px] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-xs font-bold text-white tabular"
                  >
                    +15s
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleTapLiveAttackRep}
                  className="btn-tactile bball-surface w-full min-h-[64px] rounded-2xl font-display text-2xl font-bold uppercase tracking-wider tabular"
                >
                  +1 FINISH ({repsCompleted})
                </button>
              </>
            ) : (
              <>
                {params.randomCues ? (
                  <div className="rounded-2xl border border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/12 p-4 text-left space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] font-extrabold uppercase tracking-widest text-[var(--accent-primary)]">
                        NEXT LIVE CUE (TIER 4)
                      </span>
                      <span className="rounded-full bg-[var(--bg-surface)] px-2.5 py-0.5 text-[10px] font-bold text-white">
                        Spot: {activeTier4Cue.spot}
                      </span>
                    </div>
                    <div className="font-display text-2xl font-bold uppercase text-white">
                      {activeTier4Cue.move}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      {activeTier4Cue.cue}
                    </div>
                  </div>
                ) : (
                  params.startingSpot && (
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-1 text-xs font-bold text-[var(--text-secondary)]">
                      <span>Starting Spot:</span>
                      <span className="text-white">{params.startingSpot}</span>
                    </div>
                  )
                )}

                <div className="tabular">
                  <div className="font-display text-7xl font-bold leading-none text-white">
                    {repsCompleted}
                    <span className="text-2xl text-[var(--text-muted)]"> / {params.targetReps}</span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                    <div
                      className="progress-fill h-full w-full rounded-full bball-surface"
                      style={{
                        transform: `scaleX(${Math.min(1, repsCompleted / Math.max(1, params.targetReps))})`,
                      }}
                    />
                  </div>
                </div>

                {/* Huge Sweaty-Hands +1 Rep Button */}
                <button
                  type="button"
                  onClick={handleTapLiveAttackRep}
                  className="btn-tactile bball-surface w-full min-h-[72px] rounded-2xl font-display text-3xl font-bold uppercase tracking-wider"
                >
                  +1 REP{params.randomCues ? ' · NEXT CUE' : ''}
                </button>

                {/* Live Target Rep Adjust */}
                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      applyLiveDrillPatch({ targetReps: Math.max(4, params.targetReps - 2) })
                    }
                    className="btn-tactile flex min-h-[42px] items-center gap-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-bold text-[var(--text-secondary)] hover:text-white"
                  >
                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>2 Target</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyLiveDrillPatch({ targetReps: params.targetReps + 2 })}
                    className="btn-tactile flex min-h-[42px] items-center gap-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-bold text-[var(--text-secondary)] hover:text-white"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>2 Target</span>
                  </button>
                  {repsCompleted > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setRepsCompleted((r) => Math.max(0, r - 1));
                        totalRepsRef.current = Math.max(0, totalRepsRef.current - 1);
                        setTotalRepsLogged(totalRepsRef.current);
                      }}
                      className="btn-tactile min-h-[44px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-bold text-[var(--text-muted)] hover:text-white"
                    >
                      Undo
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* Primary Transport Row: Pause/Resume | Skip Round | Skip Block */}
        <div className="grid grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => {
              unlockHandleAudio();
              setRunning((r) => !r);
            }}
            className={`btn-tactile flex min-h-[54px] items-center justify-center gap-2 rounded-2xl border text-sm font-bold ${
              running
                ? 'border-[var(--warn-border)] bg-[var(--warn-bg)] text-[var(--warn-text)]'
                : 'border-[var(--make-border)] bg-[var(--make-bg)] text-[var(--make-text)]'
            }`}
          >
            {running ? (
              <>
                <Pause className="h-4 w-4" aria-hidden="true" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>Resume</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={skipRound}
            className="btn-tactile flex min-h-[54px] items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] text-xs sm:text-sm font-bold text-white"
          >
            <SkipForward className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>{currentDrill.type === 'interval' || currentDrill.type === 'reps' ? 'Next Round' : 'Next'}</span>
          </button>

          <button
            type="button"
            onClick={skipBlock}
            className="btn-tactile flex min-h-[54px] items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] text-xs sm:text-sm font-bold text-[var(--text-secondary)] hover:text-white"
          >
            <FastForward className="h-4 w-4" aria-hidden="true" />
            <span>Skip Part</span>
          </button>
        </div>
      </section>
    </div>
  );
}
