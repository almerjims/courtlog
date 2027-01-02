import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
} from './AppIcons.tsx';
import { getAljimDrillReads } from '../anim/aljimDrills.ts';
import { CourtStage, type CameraPreset } from '../anim/courtScene.ts';
import { compileRead, sampleCompiledRead, type CompiledRead } from '../anim/drillEngine.ts';
import type { TemplateDrill, TrainingPartnerMode } from '../types.ts';

export interface AljimDrillDemo3DProps {
  drill: Pick<TemplateDrill, 'id' | 'name'>;
  partnerMode: TrainingPartnerMode;
  partnerLabel?: string;
  /** Larger stage height & expanded spacing inside the modal viewer. */
  expanded?: boolean;
  /** Optional callback to open the expanded/fullscreen modal from inline Focus Mode. */
  onRequestExpand?: () => void;
}

const CAMERA_PRESETS: { id: CameraPreset; label: string }[] = [
  { id: 'auto', label: 'Auto Cam' },
  { id: 'broadcast', label: 'Broadcast' },
  { id: 'footwork', label: 'Footwork' },
  { id: 'rim', label: 'Rim' },
  { id: 'overhead', label: 'Court Map' },
];

function detectLightTheme(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.dataset.theme === 'light';
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function AljimDrillDemo3D({
  drill,
  partnerMode,
  partnerLabel = 'With Brother',
  expanded = false,
  onRequestExpand,
}: AljimDrillDemo3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<CourtStage | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const [webglError, setWebglError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const [speed, setSpeed] = useState<0.5 | 1>(1);
  const [camPreset, setCamPreset] = useState<CameraPreset>('auto');
  const [orbitActive, setOrbitActive] = useState(false);
  /** -1 = Auto Cycle through all reads; >= 0 isolates that specific read index. */
  const [selectedRead, setSelectedRead] = useState<number>(-1);

  // Live HUD state throttled cleanly so 60fps canvas renders never thrash React DOM
  const [hud, setHud] = useState({
    phaseLabel: '',
    angleLabel: 'Auto Cam',
    activeReadIndex: 0,
    progress: 0,
    localTime: 0,
    duration: 5,
  });

  // Compile drill reads whenever drill or Solo/Partner mode changes
  const compiledReads: CompiledRead[] = useMemo(() => {
    const specs = getAljimDrillReads(drill, partnerMode);
    if (!specs || specs.length === 0) return [];
    return specs.map(compileRead);
  }, [drill.id, drill.name, partnerMode]);

  // Reset read selection & playback clock when switching drills or partner mode
  const clockRef = useRef({
    readIndex: 0,
    localTime: 0,
    prevLocalTime: 0,
    wallTime: 0,
  });

  useEffect(() => {
    setSelectedRead(-1);
    setCamPreset('auto');
    setOrbitActive(false);
    clockRef.current = { readIndex: 0, localTime: 0, prevLocalTime: 0, wallTime: 0 };
    stageRef.current?.resetCamera(true);
  }, [drill.id]);

  // Preserve the user's selected part/tab when toggling Solo <-> With Brother
  useEffect(() => {
    clockRef.current.localTime = 0;
    clockRef.current.prevLocalTime = 0;
    stageRef.current?.resetCamera(true);
  }, [partnerMode]);

  // Refs synced for the requestAnimationFrame render loop
  const stateRef = useRef({
    playing,
    speed,
    camPreset,
    selectedRead,
    compiledReads,
  });
  stateRef.current = { playing, speed, camPreset, selectedRead, compiledReads };

  // Mount & manage the Three.js WebGL stage + ResizeObserver + Theme observer
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    let stage: CourtStage;
    try {
      stage = new CourtStage(canvas, detectLightTheme());
      stageRef.current = stage;
      setWebglError(null);
    } catch {
      setWebglError('3D WebGL view is unavailable on this browser. Follow the coaching cues above.');
      return;
    }

    const doResize = () => {
      const rect = wrap.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        stage.resize(rect.width, rect.height);
      }
    };
    doResize();
    const ro = new ResizeObserver(doResize);
    ro.observe(wrap);

    const themeObs = new MutationObserver(() => {
      stage.setTheme(detectLightTheme());
      const reads = stateRef.current.compiledReads;
      const curRead = reads[clockRef.current.readIndex] ?? reads[0];
      if (curRead) stage.setFloorGuides(curRead.spec.guides);
    });
    themeObs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D graphics context paused. Tap Reset or reload to resume.');
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    let lastGuidesKey = '';
    let lastHudPush = 0;
    let lastFrameMs = performance.now();
    let rafId = 0;

    const renderLoop = (now: number) => {
      rafId = window.requestAnimationFrame(renderLoop);
      const dt = Math.min(0.06, Math.max(0.001, (now - lastFrameMs) / 1000));
      lastFrameMs = now;

      const { playing: isPlaying, speed: spd, camPreset: preset, selectedRead: lockRead, compiledReads: reads } =
        stateRef.current;
      if (reads.length === 0) return;

      const clk = clockRef.current;
      if (lockRead >= 0 && lockRead < reads.length && clk.readIndex !== lockRead) {
        clk.readIndex = lockRead;
        clk.localTime = 0;
        clk.prevLocalTime = 0;
        stage.resetCamera(true);
      }
      if (clk.readIndex >= reads.length) {
        clk.readIndex = 0;
        clk.localTime = 0;
      }

      const activeRead = reads[clk.readIndex];
      const dur = activeRead.spec.duration;
      clk.prevLocalTime = clk.localTime;
      clk.wallTime += dt;

      if (isPlaying) {
        clk.localTime += dt * spd;
        if (clk.localTime >= dur) {
          clk.localTime -= dur;
          if (lockRead < 0 && reads.length > 1) {
            clk.readIndex = (clk.readIndex + 1) % reads.length;
            stage.resetCamera(true);
          }
        }
      }

      const currentRead = reads[clk.readIndex];
      const guidesKey = `${currentRead.spec.id}:${partnerMode}`;
      if (guidesKey !== lastGuidesKey) {
        stage.setFloorGuides(currentRead.spec.guides);
        lastGuidesKey = guidesKey;
      }

      const sample = sampleCompiledRead(
        currentRead,
        clk.localTime,
        clk.prevLocalTime,
        preset,
        clk.readIndex,
      );

      stage.renderFrame(
        sample.player,
        sample.partner,
        sample.ball,
        sample.camera,
        sample.hardCut,
        dt,
        clk.wallTime,
      );

      // Push HUD labels & progress bar at ~15 Hz to keep UI responsive with negligible React work
      if (now - lastHudPush >= 65) {
        lastHudPush = now;
        setHud({
          phaseLabel: sample.phaseLabel,
          angleLabel: sample.angleLabel,
          activeReadIndex: clk.readIndex,
          progress: currentRead.spec.duration > 0 ? sample.readLocalTime / currentRead.spec.duration : 0,
          localTime: sample.readLocalTime,
          duration: currentRead.spec.duration,
        });
      }
    };

    rafId = window.requestAnimationFrame(renderLoop);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      themeObs.disconnect();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      stage.dispose();
      stageRef.current = null;
    };
  }, [partnerMode]);

  // Pointer drag-to-orbit & wheel zoom handlers
  const dragRef = useRef<{ active: boolean; x: number; y: number; pointerId: number | null }>({
    active: false,
    x: 0,
    y: 0,
    pointerId: null,
  });

  const onPointerDown = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = { active: true, x: e.clientX, y: e.clientY, pointerId: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
  }, []);

  const onPointerMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active || dragRef.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    dragRef.current.x = e.clientX;
    dragRef.current.y = e.clientY;
    if (Math.abs(dx) + Math.abs(dy) > 0.5) {
      stageRef.current?.orbitBy(dx, dy);
      setOrbitActive(true);
    }
  }, []);

  const onPointerUp = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current.pointerId === e.pointerId) {
      dragRef.current.active = false;
      dragRef.current.pointerId = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  }, []);

  const onWheel = useCallback((e: React.WheelEvent<HTMLCanvasElement>) => {
    if (!expanded) return; // Don't hijack normal page scrolling inline; allow zoom in modal!
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.07 : 0.93;
    stageRef.current?.zoomBy(factor);
    setOrbitActive(true);
  }, [expanded]);

  const handleSelectPreset = useCallback((preset: CameraPreset) => {
    setCamPreset(preset);
    setOrbitActive(false);
    stageRef.current?.resetCamera(false);
  }, []);

  const handleScrub = useCallback((fraction: number) => {
    const reads = stateRef.current.compiledReads;
    const cur = reads[clockRef.current.readIndex] ?? reads[0];
    if (!cur) return;
    const targetT = Math.max(0, Math.min(cur.spec.duration - 0.001, fraction * cur.spec.duration));
    clockRef.current.localTime = targetT;
    clockRef.current.prevLocalTime = targetT;
    setHud((prev) => ({
      ...prev,
      progress: fraction,
      localTime: targetT,
    }));
  }, []);

  const jumpToPhase = useCallback((t: number) => {
    clockRef.current.localTime = t;
    clockRef.current.prevLocalTime = t;
  }, []);

  const handleRestart = useCallback(() => {
    clockRef.current.localTime = 0;
    clockRef.current.prevLocalTime = 0;
    setPlaying(true);
    if (orbitActive) {
      setOrbitActive(false);
      stageRef.current?.resetCamera(true);
    }
  }, [orbitActive]);

  if (compiledReads.length === 0) return null;

  const activeRead = compiledReads[hud.activeReadIndex] ?? compiledReads[0];

  return (
    <div className="space-y-2.5">
      {/* Multi-Read / Multi-Spot Switcher (Range Ladder, Elbow Face-Up, Pop & Drift, Live Reads) */}
      {compiledReads.length > 1 && (
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Drill reads and spots"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedRead === -1}
            onClick={() => setSelectedRead(-1)}
            className={`btn-tactile min-h-[36px] rounded-full border px-3 text-xs font-bold ${
              selectedRead === -1
                ? 'pill-active'
                : 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)] hover:text-white'
            }`}
          >
            Auto Cycle
          </button>
          {compiledReads.map((read, idx) => {
            const isLocked = selectedRead === idx;
            const isCurrentlyPlaying = selectedRead === -1 && hud.activeReadIndex === idx;
            return (
              <button
                key={read.spec.id}
                type="button"
                role="tab"
                aria-selected={isLocked}
                onClick={() => setSelectedRead(idx)}
                className={`btn-tactile min-h-[36px] rounded-full border px-3 text-xs font-semibold ${
                  isLocked
                    ? 'pill-active'
                    : isCurrentlyPlaying
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)] hover:text-white'
                }`}
              >
                {read.spec.title}
              </button>
            );
          })}
        </div>
      )}

      {/* 3D WebGL Half-Court Viewport */}
      <div
        ref={wrapRef}
        className={`relative w-full overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[#0f1117] select-none ${
          expanded ? 'aspect-[16/10] max-h-[58vh] min-h-[280px]' : 'aspect-[16/10] min-h-[210px]'
        }`}
      >
        {webglError ? (
          <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-xs text-[var(--text-secondary)]">
            <p className="max-w-sm font-semibold">{webglError}</p>
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onWheel={onWheel}
            aria-label={`3D basketball animation for ${drill.name} (${partnerMode === 'partner' ? partnerLabel : 'Solo'})`}
            className="block h-full w-full cursor-grab active:cursor-grabbing touch-none"
          />
        )}

        {/* Top-Left: Live Phase Callout Badge */}
        {!webglError && hud.phaseLabel && (
          <div className="pointer-events-none absolute left-2.5 top-2.5 max-w-[66%]">
            <span className="keep-white inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0e1016]/85 px-3 py-1 text-[11px] sm:text-xs font-bold leading-snug text-white shadow-md backdrop-blur-md">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#f97316]" aria-hidden="true" />
              <span className="truncate">{hud.phaseLabel}</span>
            </span>
          </div>
        )}

        {/* Top-Right: Active Camera Angle + Expand Button */}
        {!webglError && (
          <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
            {orbitActive ? (
              <button
                type="button"
                onClick={() => handleSelectPreset(camPreset)}
                className="btn-tactile keep-white inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#f97316]/60 bg-[#0e1016]/88 px-2.5 text-[11px] font-bold text-[#fb923c] backdrop-blur-md hover:bg-[#1a1d26]"
                title="Return to choreographed camera"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Reset Cam</span>
              </button>
            ) : (
              <span className="keep-white pointer-events-none hidden sm:inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#0e1016]/80 px-2.5 py-1 text-[11px] font-semibold text-white/90 backdrop-blur-md">
                <Camera className="h-3 w-3 text-[#f97316]" aria-hidden="true" />
                <span>{hud.angleLabel}</span>
              </span>
            )}

            {onRequestExpand && (
              <button
                type="button"
                onClick={onRequestExpand}
                aria-label={`Expand 3D demo for ${drill.name}`}
                title="Expand 3D demo"
                className="btn-tactile keep-white flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-[#0e1016]/85 text-white shadow-md backdrop-blur-md hover:border-[#f97316]"
              >
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {/* Bottom-Left: Compact Player Legend & Floor Cue Key */}
        {!webglError && (
          <div className="pointer-events-none absolute bottom-2 left-2.5 flex flex-wrap items-center gap-2 rounded-full border border-white/10 bg-[#0e1016]/75 px-2.5 py-1 text-[10px] font-semibold text-white/85 backdrop-blur-md keep-white">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#f25c19]" aria-hidden="true" />
              <span>Aljim (Lefty)</span>
            </span>
            {partnerMode === 'partner' && (
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#60a5fa]" aria-hidden="true" />
                <span>{partnerLabel.replace(/^With\s+/i, '')} (Righty)</span>
              </span>
            )}
            <span className="hidden sm:inline-flex items-center gap-1 text-white/70">
              <span className="h-2 w-2 rounded-sm bg-[#4ade80]" aria-hidden="true" />
              <span>2-Foot Plant</span>
            </span>
          </div>
        )}

        {/* Bottom-Right: Drag Hint */}
        {!webglError && (
          <span className="pointer-events-none absolute bottom-2 right-2.5 hidden sm:inline rounded-full bg-[#0e1016]/70 px-2 py-0.5 text-[10px] font-medium text-white/70 backdrop-blur-sm keep-white">
            Drag to orbit{expanded ? ' · Scroll to zoom' : ''}
          </span>
        )}
      </div>

      {/* Playback, Speed & Timeline Scrub Controls */}
      {!webglError && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? 'Pause 3D demo' : 'Play 3D demo'}
              className="btn-tactile flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-white hover:border-[var(--accent-primary)]"
            >
              {playing ? (
                <Pause className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              ) : (
                <Play className="h-4 w-4 fill-current text-[var(--accent-primary)]" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={handleRestart}
              aria-label="Restart drill animation"
              title="Restart rep"
              className="btn-tactile flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-white"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>

            {/* Interactive Timeline Scrubber */}
            <div className="relative flex flex-1 items-center py-2">
              <input
                type="range"
                min={0}
                max={1000}
                value={Math.round(hud.progress * 1000)}
                onChange={(e) => handleScrub(Number(e.target.value) / 1000)}
                aria-label="Scrub drill animation timeline"
                className="h-2 w-full cursor-pointer accent-[var(--accent-primary)]"
              />
            </div>

            <button
              type="button"
              onClick={() => setSpeed((s) => (s === 1 ? 0.5 : 1))}
              aria-pressed={speed === 0.5}
              title="Toggle 0.5x slow motion"
              className={`btn-tactile min-h-[44px] min-w-[54px] shrink-0 rounded-xl border px-2.5 text-xs font-bold tabular ${
                speed === 0.5
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-white'
              }`}
            >
              {speed === 0.5 ? '0.5×' : '1×'}
            </button>
          </div>

          {/* Camera Angle Presets */}
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Camera angle presets">
            {CAMERA_PRESETS.map((preset) => {
              const active = !orbitActive && camPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  aria-pressed={active}
                  className={`btn-tactile min-h-[36px] rounded-full border px-3 text-[11px] font-bold ${
                    active
                      ? 'pill-active'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* Phase Jump Chips (always visible so every key step of the move is crystal clear & tappable!) */}
          {activeRead.phases.length > 1 && (
            <div
              className="flex flex-wrap gap-1.5 pt-0.5"
              role="group"
              aria-label="Step-by-step drill phases"
            >
              {activeRead.phases.map((phase, i) => {
                const nextT = activeRead.phases[i + 1]?.t ?? activeRead.spec.duration;
                const isCurrent = hud.localTime >= phase.t - 0.05 && hud.localTime < nextT;
                return (
                  <button
                    key={`${phase.t}-${phase.label}`}
                    type="button"
                    onClick={() => jumpToPhase(phase.t)}
                    className={`btn-tactile min-h-[30px] rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${
                      isCurrent
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-muted)] hover:text-white'
                    }`}
                  >
                    {i + 1}. {phase.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Read Coaching Cue */}
          <p className="text-xs leading-relaxed text-[var(--text-muted)]">
            {activeRead.spec.caption}
          </p>
        </div>
      )}
    </div>
  );
}

export default AljimDrillDemo3D;
