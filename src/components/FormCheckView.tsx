import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  Pause,
  Play,
  RefreshCw,
  Save,
  Square,
  Trash2,
  Upload,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  LM,
  analyzeShootingVideo,
  angleDeg,
  assessLiveSet,
  drawSkeletonOverlay,
  getLivePoseLandmarker,
  scoreShootingMetrics,
  type CameraAngle,
  type FormAnalysisResult,
  type FormMetric,
  type LiveSetAssessment,
  type LiveShotSample,
  type PhaseSnapshot,
  type SavedFormCheck,
  type ShootingHand,
} from '../lib/formAnalyzer.ts';
import { useElapsedSeconds } from '../hooks/useTrackerStore.ts';
import { formatClock, todayISO } from '../lib/stats.ts';
import { loadFormChecks, saveFormChecks } from '../lib/storage.ts';
import type { WorkoutTimerState } from '../types.ts';

interface FormCheckViewProps {
  returnToWorkout?: () => void;
  timer?: WorkoutTimerState;
  onPauseTimer?: () => void;
  onResumeTimer?: () => void;
}

type CheckMode = 'live' | 'upload';

export function FormCheckView({
  returnToWorkout,
  timer,
  onPauseTimer,
  onResumeTimer,
}: FormCheckViewProps) {
  const elapsedSeconds = useElapsedSeconds(timer);
  const [mode, setMode] = useState<CheckMode>('live');
  const [hand, setHand] = useState<ShootingHand>('right');
  const [angle, setAngle] = useState<CameraAngle>('side');
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [voiceCoach, setVoiceCoach] = useState<boolean>(true);
  const voiceCoachRef = useRef<boolean>(true);
  useEffect(() => {
    voiceCoachRef.current = voiceCoach;
  }, [voiceCoach]);

  const speakCue = useCallback((text: string) => {
    if (!voiceCoachRef.current || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 1.08;
      utter.pitch = 1.0;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech synthesis errors on restricted browsers
    }
  }, []);

  // Upload clip state
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressText, setProgressText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [clipResult, setClipResult] = useState<FormAnalysisResult | null>(null);
  const [activePhase, setActivePhase] = useState<PhaseSnapshot['key']>('set');

  // Live Set Coach state
  const [liveStatus, setLiveStatus] = useState<'idle' | 'loading' | 'watching'>('idle');
  const [liveShotCount, setLiveShotCount] = useState(0);
  const [liveElbowDeg, setLiveElbowDeg] = useState<number | null>(null);
  const [lastShotFlash, setLastShotFlash] = useState<string | null>(null);
  const [setReport, setSetReport] = useState<LiveSetAssessment | null>(null);
  const [compareTab, setCompareTab] = useState<'worst' | 'best'>('worst');

  // Saved history
  const [savedChecks, setSavedChecks] = useState<SavedFormCheck[]>(() => loadFormChecks());
  const [savedToast, setSavedToast] = useState(false);
  const [confirmDeleteCheckId, setConfirmDeleteCheckId] = useState<string | null>(null);

  const recordInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const liveShotsRef = useRef<LiveShotSample[]>([]);
  const flashTimerRef = useRef<number | null>(null);
  const savedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    saveFormChecks(savedChecks);
  }, [savedChecks]);

  useEffect(() => {
    if (liveStatus === 'watching') {
      document.body.dataset.liveCamera = 'true';
    } else {
      delete document.body.dataset.liveCamera;
    }
    return () => {
      delete document.body.dataset.liveCamera;
    };
  }, [liveStatus]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
      if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current);
    };
  }, []);

  const stopCameraTracks = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    return () => stopCameraTracks();
  }, [stopCameraTracks]);

  const startLiveSet = async (nextFacing = facing) => {
    setError(null);
    setSetReport(null);
    setLiveShotCount(0);
    setLiveElbowDeg(null);
    liveShotsRef.current = [];
    setLiveStatus('loading');

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera access is not supported on this browser. Use Upload Clip instead.');
      }
      stopCameraTracks();

      const getCameraStream = async () => {
        try {
          return await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: nextFacing },
              width: { ideal: 640 },
              height: { ideal: 480 },
            },
            audio: false,
          });
        } catch {
          return await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }
      };

      const [landmarker, stream] = await Promise.all([
        getLivePoseLandmarker(),
        getCameraStream(),
      ]);

      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        stopCameraTracks();
        setLiveStatus('idle');
        return;
      }

      video.muted = true;
      video.srcObject = stream;
      await video.play();
      setLiveStatus('watching');

      // Rolling biomechanics tracker across frames
      const sIdx = hand === 'right' ? LM.rShoulder : LM.lShoulder;
      const eIdx = hand === 'right' ? LM.rElbow : LM.lElbow;
      const wIdx = hand === 'right' ? LM.rWrist : LM.lWrist;
      const hIdx = hand === 'right' ? LM.rHip : LM.lHip;
      const kIdx = hand === 'right' ? LM.rKnee : LM.lKnee;
      const aIdx = hand === 'right' ? LM.rAnkle : LM.lAnkle;

      let lastDetectMs = 0;
      let lastShotMs = 0;
      let inShotRise = false;
      let highFrames = 0;
      let peakWristY = 1;
      let peakShoulderY = 0.5;
      let peakExtDeg = 0;
      let peakAboveHead = false;
      let peakHipX = 0.5;
      let peakTorsoH = 0.25;
      let minKneeRecent = 175;
      let minElbowRecent = 175;
      let dipHipX = 0.5;
      let flareAtSet = 0;
      let hasPeakFrame = false;

      const snapCanvas = document.createElement('canvas');

      const loop = () => {
        if (!streamRef.current || !videoRef.current || !canvasRef.current) return;
        const vid = videoRef.current;
        const overlay = canvasRef.current;
        const now = performance.now();

        if (vid.readyState >= 2 && now - lastDetectMs >= 50) {
          lastDetectMs = now;
          const w = vid.videoWidth || 640;
          const h = vid.videoHeight || 480;
          if (overlay.width !== w || overlay.height !== h) {
            overlay.width = w;
            overlay.height = h;
          }

          const ctx = overlay.getContext('2d');
          if (ctx) {
            ctx.clearRect(0, 0, w, h);
            const res = landmarker.detectForVideo(vid, now);
            const lm = res.landmarks?.[0];

            // Only require shoulder, elbow, and wrist so slightly cropped legs never drop a shot
            if (lm && lm[wIdx] && lm[eIdx] && lm[sIdx]) {
              const elbow = angleDeg(lm[sIdx], lm[eIdx], lm[wIdx]);
              const hasLegs = Boolean(lm[hIdx] && lm[kIdx] && lm[aIdx]);
              const knee = hasLegs ? angleDeg(lm[hIdx], lm[kIdx], lm[aIdx]) : 132;
              const hipX = lm[hIdx]?.x ?? lm[sIdx].x;
              const torsoH = lm[hIdx]
                ? Math.max(0.08, Math.abs(lm[hIdx].y - lm[sIdx].y))
                : 0.24;
              const wristY = lm[wIdx].y;
              const shoulderY = lm[sIdx].y;

              setLiveElbowDeg(Math.round(elbow));
              drawSkeletonOverlay(ctx, w, h, lm, hand, { joint: lm[eIdx], deg: elbow });

              const isWristAboveShoulder = wristY < shoulderY;

              if (!inShotRise) {
                if (hasLegs && knee < minKneeRecent) {
                  minKneeRecent = knee;
                  dipHipX = hipX;
                }
                if (elbow < minElbowRecent && wristY < shoulderY + torsoH * 0.8) {
                  minElbowRecent = elbow;
                  const midX = (lm[sIdx].x + lm[wIdx].x) / 2;
                  flareAtSet = (Math.abs(lm[eIdx].x - midX) / torsoH) * 100;
                }

                minKneeRecent = Math.min(175, minKneeRecent + 0.35);
                minElbowRecent = Math.min(175, minElbowRecent + 0.45);

                if (isWristAboveShoulder && now - lastShotMs > 900) {
                  highFrames += 1;
                  if (highFrames >= 2) {
                    inShotRise = true;
                    peakWristY = wristY;
                    peakShoulderY = shoulderY;
                    peakExtDeg = elbow;
                    peakAboveHead = lm[LM.nose] ? wristY < lm[LM.nose].y : true;
                    peakHipX = hipX;
                    peakTorsoH = torsoH;
                    hasPeakFrame = false;
                  }
                } else {
                  highFrames = 0;
                }
              } else {
                // Track peak release frame during upward extension (defer JPEG encode until rep finishes)
                if (wristY <= peakWristY || elbow > peakExtDeg) {
                  if (wristY < peakWristY) {
                    peakWristY = wristY;
                    peakShoulderY = shoulderY;
                    peakAboveHead = lm[LM.nose] ? wristY < lm[LM.nose].y : true;
                  }
                  if (elbow > peakExtDeg) peakExtDeg = elbow;
                  peakHipX = hipX;
                  peakTorsoH = torsoH;

                  const sw = Math.min(360, w);
                  const sh = Math.round((h / w) * sw);
                  if (snapCanvas.width !== sw || snapCanvas.height !== sh) {
                    snapCanvas.width = sw;
                    snapCanvas.height = sh;
                  }
                  const sctx = snapCanvas.getContext('2d');
                  if (sctx) {
                    sctx.drawImage(vid, 0, 0, sw, sh);
                    drawSkeletonOverlay(sctx, sw, sh, lm, hand, {
                      joint: lm[eIdx],
                      deg: elbow,
                    });
                    hasPeakFrame = true;
                  }
                }

                // Complete rep once wrist drops below shoulder OR drops clearly from peak
                const droppedFromPeak = wristY > peakWristY + peakTorsoH * 0.35;
                if (!isWristAboveShoulder || droppedFromPeak) {
                  inShotRise = false;
                  highFrames = 0;
                  const peakRise = peakShoulderY - peakWristY;
                  // 95° floor handles 2D front-view foreshortening while ignoring waist dribbling
                  if (peakRise >= peakTorsoH * 0.14 && peakExtDeg >= 95) {
                    lastShotMs = now;
                    const hipDriftPct = (Math.abs(peakHipX - dipHipX) / peakTorsoH) * 100;
                    const setElbow =
                      minElbowRecent < 165 ? minElbowRecent : Math.max(78, peakExtDeg - 60);
                    const dipKnee = minKneeRecent < 170 ? minKneeRecent : 135;

                    const shotScored = scoreShootingMetrics({
                      setElbowDeg: setElbow,
                      releaseExtDeg: peakExtDeg,
                      dipKneeDeg: dipKnee,
                      releaseAboveHead: peakAboveHead,
                      hipDriftPct,
                      elbowFlarePct: flareAtSet,
                      angle,
                    });

                    const shotNum = liveShotsRef.current.length + 1;
                    // Encode JPEG once per completed shot instead of 20 FPS inside RAF
                    const snapshotUrl = hasPeakFrame
                      ? snapCanvas.toDataURL('image/jpeg', 0.72)
                      : undefined;
                    const sample: LiveShotSample = {
                      shotNumber: shotNum,
                      timestampMs: Date.now(),
                      score: shotScored.score,
                      setElbowDeg: setElbow,
                      releaseExtDeg: peakExtDeg,
                      dipKneeDeg: dipKnee,
                      releaseAboveHead: peakAboveHead,
                      hipDriftPct,
                      elbowFlarePct: flareAtSet,
                      topIssue: shotScored.improvements[0]?.tip ?? null,
                      snapshotUrl,
                    };

                    // Retain snapshots only on the current best and worst shots to bound memory
                    const nextShots = [...liveShotsRef.current, sample];
                    let bestIdx = 0;
                    let worstIdx = 0;
                    for (let i = 1; i < nextShots.length; i++) {
                      if (nextShots[i].score > nextShots[bestIdx].score) bestIdx = i;
                      if (nextShots[i].score < nextShots[worstIdx].score) worstIdx = i;
                    }
                    liveShotsRef.current = nextShots.map((item, idx) =>
                      idx === bestIdx || idx === worstIdx
                        ? item
                        : { ...item, snapshotUrl: undefined },
                    );
                    setLiveShotCount(shotNum);
                    setLastShotFlash(`Shot #${shotNum} · ${shotScored.score}/100`);
                    if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
                    flashTimerRef.current = window.setTimeout(() => setLastShotFlash(null), 1600);

                    // Hands-free short audio cue after each rep
                    const firstFix = shotScored.metrics.find((m) => m.status !== 'good');
                    if (!firstFix || shotScored.score >= 86) {
                      speakCue(`Clean rep, shot ${shotNum}`);
                    } else if (firstFix.id === 'extension') {
                      speakCue(`Shot ${shotNum}, hold follow through`);
                    } else if (firstFix.id === 'height') {
                      speakCue(`Shot ${shotNum}, higher release`);
                    } else if (firstFix.id === 'flare') {
                      speakCue(`Shot ${shotNum}, tuck your elbow`);
                    } else if (firstFix.id === 'knee') {
                      speakCue(`Shot ${shotNum}, bend your knees`);
                    } else if (firstFix.id === 'elbow') {
                      speakCue(`Shot ${shotNum}, ninety degree elbow`);
                    } else {
                      speakCue(`Shot ${shotNum}, stay balanced`);
                    }
                  }

                  minKneeRecent = 175;
                  minElbowRecent = 175;
                  flareAtSet = 0;
                }
              }
            }
          }
        }

        rafRef.current = requestAnimationFrame(loop);
      };

      rafRef.current = requestAnimationFrame(loop);
    } catch (err) {
      stopCameraTracks();
      setLiveStatus('idle');
      setError(
        err instanceof Error
          ? err.message
          : 'Could not open camera. Please allow camera permission or use Upload Clip.',
      );
    }
  };

  const finishLiveSet = () => {
    stopCameraTracks();
    setLiveStatus('idle');
    setLiveElbowDeg(null);
    const report = assessLiveSet(liveShotsRef.current, hand, angle);
    setSetReport(report);
    setCompareTab('worst');
  };

  const handleVideoFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    setClipResult(null);
    setProgress(5);
    setProgressText('Loading pose model...');
    try {
      const analysis = await analyzeShootingVideo(file, hand, angle, (pct, msg) => {
        setProgress(pct);
        setProgressText(msg);
      });
      setClipResult(analysis);
      setActivePhase('set');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not analyze that video.');
    } finally {
      setBusy(false);
      if (recordInputRef.current) recordInputRef.current.value = '';
      if (uploadInputRef.current) uploadInputRef.current.value = '';
    }
  };

  const handleSaveReport = (payload: {
    score: number;
    hand: ShootingHand;
    angle: CameraAngle;
    shotCount?: number;
    metrics: { label: string; valueText: string; status: 'good' | 'tweak' | 'fix' }[];
    topFix: string;
  }) => {
    const entry: SavedFormCheck = {
      id: `fc-${Date.now()}`,
      date: todayISO(),
      score: payload.score,
      hand: payload.hand,
      angle: payload.angle,
      shotCount: payload.shotCount,
      summary: payload.metrics.map((m) => ({
        label: m.label,
        valueText: m.valueText,
        status: m.status,
      })),
      topFix: payload.topFix,
      createdAt: Date.now(),
    };
    setSavedChecks((prev) => [entry, ...prev].slice(0, 30));
    setSavedToast(true);
    if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current);
    savedTimerRef.current = window.setTimeout(() => setSavedToast(false), 2400);
  };

  const currentSnapshot =
    clipResult?.snapshots.find((s) => s.key === activePhase) ?? clipResult?.snapshots[0];

  const activeCompareShot =
    compareTab === 'worst' ? setReport?.worstShot : setReport?.bestShot;

  return (
    <div className="space-y-4">
      {/* Mid-Workout Return Banner */}
      {returnToWorkout && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3">
          <button
            type="button"
            onClick={() => {
              stopCameraTracks();
              setLiveStatus('idle');
              returnToWorkout();
            }}
            className="btn-tactile inline-flex items-center gap-2 text-sm font-bold text-white hover:text-[var(--accent-primary)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Workout</span>
          </button>

          {timer && timer.status !== 'idle' && onPauseTimer && onResumeTimer && (
            <button
              type="button"
              onClick={timer.status === 'running' ? onPauseTimer : onResumeTimer}
              className="btn-tactile inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3.5 text-xs font-bold text-white tabular"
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
          )}
        </div>
      )}

      {/* Setup Card */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold uppercase tracking-wide text-white">
              Shooting Form Check
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {mode === 'live'
                ? 'Prop your phone up, shoot your set live, and get a full breakdown when you finish.'
                : 'Upload or record a single 3–10s clip to inspect Dip, Set Point, and Release.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {mode === 'live' && (
              <button
                type="button"
                onClick={() => setVoiceCoach((v) => !v)}
                aria-pressed={voiceCoach}
                title="Toggle hands-free voice cues"
                className={`btn-tactile flex items-center gap-1.5 rounded-full border px-3.5 min-h-[44px] text-xs font-bold ${
                  voiceCoach
                    ? 'border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-muted)]'
                }`}
              >
                {voiceCoach ? (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{voiceCoach ? 'Voice On' : 'Voice Off'}</span>
              </button>
            )}

            {/* Mode Toggle: Live Set Coach | Upload Clip */}
            <div
              role="group"
              aria-label="Form check mode"
              className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] p-1"
            >
              <button
                type="button"
                onClick={() => {
                  setMode('live');
                  setError(null);
                }}
                aria-pressed={mode === 'live'}
                className={`btn-tactile flex items-center gap-1.5 rounded-full px-3.5 min-h-[40px] text-xs font-bold ${
                  mode === 'live'
                    ? 'bg-white text-[var(--bg-canvas)]'
                    : 'text-[var(--text-muted)] hover:text-white'
                }`}
              >
                <Video className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Live Set</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopCameraTracks();
                  setLiveStatus('idle');
                  setMode('upload');
                  setError(null);
                }}
                aria-pressed={mode === 'upload'}
                className={`btn-tactile flex items-center gap-1.5 rounded-full px-3.5 min-h-[40px] text-xs font-bold ${
                  mode === 'upload'
                    ? 'bg-white text-[var(--bg-canvas)]'
                    : 'text-[var(--text-muted)] hover:text-white'
                }`}
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clip</span>
              </button>
            </div>
          </div>
        </div>

        {/* Hand & Angle Controls (locked while camera is actively watching) */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Shooting Hand
            </span>
            <div className="grid grid-cols-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] p-1">
              {(['right', 'left'] as const).map((h) => (
                <button
                  key={h}
                  type="button"
                  disabled={liveStatus !== 'idle'}
                  onClick={() => setHand(h)}
                  aria-pressed={hand === h}
                  className={`btn-tactile min-h-[40px] rounded-full text-xs font-bold capitalize disabled:opacity-60 ${
                    hand === h
                      ? 'bg-white text-[var(--bg-canvas)]'
                      : 'text-[var(--text-muted)] hover:text-white'
                  }`}
                >
                  {h} Hand
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Camera Angle
            </span>
            <div className="grid grid-cols-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] p-1">
              {(
                [
                  ['side', 'Side View'],
                  ['front', 'Front View'],
                ] as const
              ).map(([a, label]) => (
                <button
                  key={a}
                  type="button"
                  disabled={liveStatus !== 'idle'}
                  onClick={() => setAngle(a)}
                  aria-pressed={angle === a}
                  className={`btn-tactile min-h-[40px] rounded-full text-xs font-bold disabled:opacity-60 ${
                    angle === a
                      ? 'bg-white text-[var(--bg-canvas)]'
                      : 'text-[var(--text-muted)] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* LIVE SET COACH UI */}
        {mode === 'live' ? (
          <div className="space-y-3">
            {/* Live Camera Preview Box */}
            <div
              className={`relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-black ${
                liveStatus === 'idle' ? 'hidden' : 'block'
              }`}
            >
              <video
                ref={videoRef}
                playsInline
                muted
                className={`w-full max-h-[420px] object-cover ${
                  facing === 'user' ? 'scale-x-[-1]' : ''
                }`}
              />
              <canvas
                ref={canvasRef}
                className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${
                  facing === 'user' ? 'scale-x-[-1]' : ''
                }`}
              />

              {/* Live HUD Overlay */}
              {liveStatus === 'watching' && (
                <>
                  <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-black/75 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-md tabular">
                    <span className="h-2 w-2 rounded-full bg-[var(--make-solid)] animate-pulse" />
                    <span>Watching · {liveShotCount} {liveShotCount === 1 ? 'shot' : 'shots'}</span>
                  </div>

                  {liveElbowDeg !== null && (
                    <div className="absolute right-3 top-3 rounded-full bg-black/75 px-3 py-1.5 text-xs font-bold text-[var(--accent-primary)] backdrop-blur-md tabular">
                      Elbow {liveElbowDeg}°
                    </div>
                  )}

                  {lastShotFlash && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-[var(--make-border)] bg-[var(--toast-ok-bg)]/95 px-4 py-1.5 text-xs font-bold text-[var(--make-text)] shadow-xl"
                    >
                      {lastShotFlash}
                    </div>
                  )}
                </>
              )}
            </div>

            {liveStatus === 'idle' ? (
              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => startLiveSet()}
                  className="btn-tactile bball-surface flex-[3] min-h-[52px] flex items-center justify-center gap-2 rounded-full px-5 text-sm sm:text-base font-bold"
                >
                  <Video className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Watch Live Set</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))}
                  className="btn-tactile flex-1 min-h-[52px] min-w-[104px] flex items-center justify-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:text-white whitespace-nowrap"
                >
                  <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{facing === 'user' ? 'Front Cam' : 'Back Cam'}</span>
                </button>
              </div>
            ) : liveStatus === 'loading' ? (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-4 text-center text-xs font-semibold text-[var(--text-secondary)]">
                Starting camera &amp; loading pose tracker...
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={finishLiveSet}
                  className="btn-tactile bball-surface flex-[3] min-h-[52px] flex items-center justify-center gap-2 rounded-full px-5 text-sm sm:text-base font-bold"
                >
                  <Square className="h-3.5 w-3.5 fill-current shrink-0" aria-hidden="true" />
                  <span>Finish Set &amp; Assess ({liveShotCount})</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const next = facing === 'user' ? 'environment' : 'user';
                    setFacing(next);
                    startLiveSet(next);
                  }}
                  aria-label="Flip camera"
                  title="Flip camera"
                  className="btn-tactile flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] text-white"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        ) : (
          /* UPLOAD / RECORD SINGLE CLIP UI */
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => recordInputRef.current?.click()}
                className="btn-tactile bball-surface flex-[3] min-h-[52px] flex items-center justify-center gap-2 rounded-full px-5 text-sm sm:text-base font-bold disabled:opacity-50"
              >
                <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{busy ? 'Analyzing...' : 'Record Shot'}</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => uploadInputRef.current?.click()}
                className="btn-tactile flex-1 min-h-[52px] min-w-[104px] flex items-center justify-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-white disabled:opacity-50 whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Upload</span>
              </button>

              <input
                ref={recordInputRef}
                type="file"
                accept="video/*"
                capture="environment"
                className="hidden"
                onChange={(e) => handleVideoFile(e.target.files?.[0])}
              />
              <input
                ref={uploadInputRef}
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(e) => handleVideoFile(e.target.files?.[0])}
              />
            </div>

            {busy && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] tabular">
                  <span>{progressText}</span>
                  <span className="font-bold">{progress}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-well)]">
                  <div
                    className="progress-fill bball-surface h-full w-full rounded-full"
                    style={{ transform: `scaleX(${progress / 100})` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-[var(--miss-border)] bg-[var(--miss-bg)] p-3.5 text-xs font-medium text-[var(--miss-text)]"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {/* POST-SET LIVE ASSESSMENT REPORT */}
      {mode === 'live' && setReport && (
        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Set Form Score · {setReport.shotCount} {setReport.shotCount === 1 ? 'shot' : 'shots'}
              </span>
              <div className="flex items-baseline gap-2 tabular">
                <span className="font-display text-5xl font-bold leading-none text-white">
                  {setReport.avgScore}
                </span>
                <span className="text-sm font-semibold text-[var(--text-muted)]">/ 100</span>
              </div>
            </div>

            {setReport.shotCount > 0 && (
              <button
                type="button"
                onClick={() =>
                  handleSaveReport({
                    score: setReport.avgScore,
                    hand: setReport.hand,
                    angle: setReport.angle,
                    shotCount: setReport.shotCount,
                    metrics: setReport.metrics,
                    topFix:
                      setReport.fatigueNote ??
                      setReport.improvements[0]?.tip ??
                      'Clean mechanics across the whole set!',
                  })
                }
                className="btn-tactile flex min-h-[42px] items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-4 text-xs font-bold text-white hover:border-[var(--accent-primary)]"
              >
                {savedToast ? (
                  <>
                    <Check className="h-4 w-4 text-[var(--make-text)]" aria-hidden="true" />
                    <span>Saved!</span>
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span>Save Set Check</span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Fatigue / Consistency Callout */}
          {setReport.fatigueNote && (
            <div className="rounded-2xl border border-[var(--accent-primary)]/35 bg-[var(--accent-primary)]/10 p-3.5 text-sm font-medium text-white">
              {setReport.fatigueNote}
            </div>
          )}

          {/* Per-Shot Score Strip */}
          {setReport.shots.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Shot-by-Shot Breakdown
              </div>
              <div className="flex flex-wrap gap-1.5 tabular">
                {setReport.shots.map((s) => (
                  <span
                    key={s.shotNumber}
                    className={`rounded-xl border px-2.5 py-1 text-xs font-bold ${
                      s.score >= 85
                        ? 'border-[var(--make-border)] bg-[var(--make-bg)] text-[var(--make-text)]'
                        : s.score >= 65
                          ? 'border-[var(--border-strong)] bg-[var(--bg-well)] text-white'
                          : 'border-[var(--miss-border)] bg-[var(--miss-bg)] text-[var(--miss-text)]'
                    }`}
                  >
                    #{s.shotNumber}: {s.score}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Where Form Broke Down vs Best Shot Snapshot */}
          {activeCompareShot?.snapshotUrl && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] p-1">
                <button
                  type="button"
                  onClick={() => setCompareTab('worst')}
                  aria-pressed={compareTab === 'worst'}
                  className={`btn-tactile min-h-[40px] rounded-full text-xs font-bold ${
                    compareTab === 'worst'
                      ? 'bg-white text-[var(--bg-canvas)]'
                      : 'text-[var(--text-muted)] hover:text-white'
                  }`}
                >
                  Where Form Slipped (#{setReport.worstShot?.shotNumber})
                </button>
                <button
                  type="button"
                  onClick={() => setCompareTab('best')}
                  aria-pressed={compareTab === 'best'}
                  className={`btn-tactile min-h-[40px] rounded-full text-xs font-bold ${
                    compareTab === 'best'
                      ? 'bg-white text-[var(--bg-canvas)]'
                      : 'text-[var(--text-muted)] hover:text-white'
                  }`}
                >
                  Best Shot (#{setReport.bestShot?.shotNumber})
                </button>
              </div>

              <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-black">
                <img
                  src={activeCompareShot.snapshotUrl}
                  alt={`Shot #${activeCompareShot.shotNumber} pose snapshot`}
                  className="mx-auto max-h-[360px] w-auto object-contain"
                />
              </div>
              {activeCompareShot.topIssue && compareTab === 'worst' && (
                <p className="text-xs text-[var(--miss-text)] font-medium">
                  Shot #{activeCompareShot.shotNumber} issue: {activeCompareShot.topIssue}
                </p>
              )}
            </div>
          )}

          <FormMetricsGrid metrics={setReport.metrics} labelPrefix="Avg " />
          <FormImprovementsList title="What to Fix Next Set" improvements={setReport.improvements} />
        </section>
      )}

      {/* SINGLE CLIP ANALYSIS RESULT */}
      {mode === 'upload' && clipResult && (
        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Form Score
              </span>
              <div className="flex items-baseline gap-2 tabular">
                <span className="font-display text-5xl font-bold leading-none text-white">
                  {clipResult.score}
                </span>
                <span className="text-sm font-semibold text-[var(--text-muted)]">/ 100</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                handleSaveReport({
                  score: clipResult.score,
                  hand: clipResult.hand,
                  angle: clipResult.angle,
                  metrics: clipResult.metrics,
                  topFix:
                    clipResult.improvements[0]?.tip ?? 'Form looks clean across all checks!',
                })
              }
              className="btn-tactile flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-well)] px-4 text-xs font-bold text-white hover:border-[var(--accent-primary)]"
            >
              {savedToast ? (
                <>
                  <Check className="h-4 w-4 text-[var(--make-text)]" aria-hidden="true" />
                  <span>Saved!</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
                  <span>Save Check</span>
                </>
              )}
            </button>
          </div>

          {currentSnapshot && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-3 gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] p-1">
                {clipResult.snapshots.map((snap) => (
                  <button
                    key={snap.key}
                    type="button"
                    onClick={() => setActivePhase(snap.key)}
                    aria-pressed={activePhase === snap.key}
                    className={`btn-tactile min-h-[40px] rounded-full text-xs font-bold ${
                      activePhase === snap.key
                        ? 'bg-white text-[var(--bg-canvas)]'
                        : 'text-[var(--text-muted)] hover:text-white'
                    }`}
                  >
                    {snap.label}
                  </button>
                ))}
              </div>

              <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-black">
                <img
                  src={currentSnapshot.imageUrl}
                  alt={`${currentSnapshot.label} skeleton pose overlay`}
                  className="mx-auto max-h-[380px] w-auto object-contain"
                />
              </div>
            </div>
          )}

          <FormMetricsGrid metrics={clipResult.metrics} />
          <FormImprovementsList title="What to Improve" improvements={clipResult.improvements} />

          {clipResult.strengths.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[var(--make-text)]">What Looks Good</h3>
              <ul className="space-y-1.5 text-xs sm:text-sm text-[var(--text-secondary)]">
                {clipResult.strengths.map((s, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <Check
                      className="h-4 w-4 shrink-0 text-[var(--make-text)] mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Past Saved Form Checks */}
      {savedChecks.length > 0 && (
        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
          <h3 className="text-sm font-bold text-white">Past Form Checks</h3>
          <div className="space-y-2">
            {savedChecks.map((check) => (
              <div
                key={check.id}
                className="flex items-start justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-3.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] tabular">
                    <span className="font-bold text-white">{check.date}</span>
                    <span>
                      · {check.shotCount ? `${check.shotCount} shots · ` : ''}
                      {check.hand} hand · {check.angle} view
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">{check.topFix}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-display text-2xl font-bold text-[var(--accent-primary)] tabular">
                    {check.score}
                  </span>
                  {confirmDeleteCheckId === check.id ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSavedChecks((prev) => prev.filter((item) => item.id !== check.id));
                        setConfirmDeleteCheckId(null);
                      }}
                      className="btn-tactile min-h-[44px] rounded-xl bg-[var(--miss-solid-btn)] px-3 text-xs font-bold text-white"
                    >
                      Delete?
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteCheckId(check.id)}
                      aria-label={`Delete form check from ${check.date}`}
                      className="btn-tactile flex h-11 w-11 items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--miss-text)]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function FormMetricsGrid({
  metrics,
  labelPrefix = '',
}: {
  metrics: FormMetric[];
  labelPrefix?: string;
}) {
  if (metrics.length === 0) return null;
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      {metrics.map((m) => (
        <div
          key={m.id}
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-3"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs font-semibold text-[var(--text-muted)] truncate">
              {labelPrefix}
              {m.label}
            </span>
            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${
                m.status === 'good'
                  ? 'bg-[var(--make-bg)] text-[var(--make-text)]'
                  : m.status === 'tweak'
                    ? 'bg-[var(--warn-bg)] text-[var(--warn-text)]'
                    : 'bg-[var(--miss-bg)] text-[var(--miss-text)]'
              }`}
            >
              {m.status === 'good' ? (
                <Check className="h-3 w-3" aria-hidden="true" />
              ) : m.status === 'tweak' ? (
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-3 w-3" aria-hidden="true" />
              )}
              <span>{m.status === 'good' ? 'Good' : m.status === 'tweak' ? 'Tweak' : 'Fix'}</span>
            </span>
          </div>
          <div className="mt-1 font-display text-2xl font-bold text-white tabular">
            {m.valueText}
          </div>
          <div className="text-xs text-[var(--text-muted)]">Ideal: {m.idealText}</div>
        </div>
      ))}
    </div>
  );
}

function FormImprovementsList({
  title,
  improvements,
}: {
  title: string;
  improvements: { tip: string; drill?: string }[];
}) {
  if (improvements.length === 0) return null;
  return (
    <div className="space-y-2.5">
      <h3 className="text-sm font-bold text-white">{title}</h3>
      <div className="space-y-2">
        {improvements.map((item, idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-3.5 text-sm"
          >
            <p className="text-white font-medium">{item.tip}</p>
            {item.drill && (
              <p className="mt-1 text-xs font-semibold text-[var(--accent-primary)]">
                Drill: {item.drill}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
