import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Check,
  Pause,
  Play,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  analyzeShootingVideo,
  type CameraAngle,
  type FormAnalysisResult,
  type PhaseSnapshot,
  type SavedFormCheck,
  type ShootingHand,
} from '../lib/formAnalyzer.ts';
import { formatClock, todayISO } from '../lib/stats.ts';
import type { WorkoutTimerState } from '../types.ts';

const FORM_CHECKS_KEY = 'courtlog_form_checks_v1';

function loadSavedChecks(): SavedFormCheck[] {
  try {
    const raw = localStorage.getItem(FORM_CHECKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

interface FormCheckViewProps {
  /** Shown when opened mid-workout so the user can return without losing progress */
  returnToWorkout?: () => void;
  timer?: WorkoutTimerState;
  elapsedSeconds?: number;
  onPauseTimer?: () => void;
  onResumeTimer?: () => void;
}

export function FormCheckView({
  returnToWorkout,
  timer,
  elapsedSeconds = 0,
  onPauseTimer,
  onResumeTimer,
}: FormCheckViewProps) {
  const [hand, setHand] = useState<ShootingHand>('right');
  const [angle, setAngle] = useState<CameraAngle>('side');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressText, setProgressText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<FormAnalysisResult | null>(null);
  const [activePhase, setActivePhase] = useState<PhaseSnapshot['key']>('set');
  const [savedChecks, setSavedChecks] = useState<SavedFormCheck[]>(() => loadSavedChecks());
  const [savedToast, setSavedToast] = useState(false);

  const recordInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    localStorage.setItem(FORM_CHECKS_KEY, JSON.stringify(savedChecks));
  }, [savedChecks]);

  const handleVideoFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    setResult(null);
    setProgress(5);
    setProgressText('Loading pose model...');
    try {
      const analysis = await analyzeShootingVideo(file, hand, angle, (pct, msg) => {
        setProgress(pct);
        setProgressText(msg);
      });
      setResult(analysis);
      setActivePhase('set');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not analyze that video.');
    } finally {
      setBusy(false);
      if (recordInputRef.current) recordInputRef.current.value = '';
      if (uploadInputRef.current) uploadInputRef.current.value = '';
    }
  };

  const handleSaveCheck = () => {
    if (!result) return;
    const entry: SavedFormCheck = {
      id: `fc-${Date.now()}`,
      date: todayISO(),
      score: result.score,
      hand: result.hand,
      angle: result.angle,
      summary: result.metrics.map((m) => ({
        label: m.label,
        valueText: m.valueText,
        status: m.status,
      })),
      topFix: result.improvements[0]?.tip ?? 'Form looks clean across all checks!',
      createdAt: Date.now(),
    };
    setSavedChecks((prev) => [entry, ...prev].slice(0, 30));
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2400);
  };

  const currentSnapshot =
    result?.snapshots.find((s) => s.key === activePhase) ?? result?.snapshots[0];

  return (
    <div className="space-y-4">
      {/* Mid-Workout Return Banner (when opened during an ongoing workout) */}
      {returnToWorkout && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3">
          <button
            type="button"
            onClick={returnToWorkout}
            className="btn-tactile inline-flex items-center gap-2 text-sm font-bold text-white hover:text-[var(--accent-primary)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Workout</span>
          </button>

          {timer && timer.status !== 'idle' && onPauseTimer && onResumeTimer && (
            <button
              type="button"
              onClick={timer.status === 'running' ? onPauseTimer : onResumeTimer}
              className="btn-tactile inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] px-3 py-1.5 text-xs font-bold text-white tabular"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  timer.status === 'running'
                    ? 'bg-[var(--make-solid)] animate-pulse'
                    : 'bg-[#F59E0B]'
                }`}
                aria-hidden="true"
              />
              <span>{formatClock(elapsedSeconds)}</span>
              {timer.status === 'running' ? (
                <Pause className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
              ) : (
                <Play className="h-3.5 w-3.5 text-[var(--make-text)] fill-current" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      )}

      {/* Setup & Capture Card */}
      <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div>
          <h2 className="text-xl font-bold uppercase tracking-wide text-white">
            Shooting Form Check
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Film or upload a 3–10 second clip of one shot. Runs privately on your phone—nothing is uploaded.
          </p>
        </div>

        {/* Shooting Hand & Camera Angle Toggles */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Shooting Hand
            </span>
            <div
              role="group"
              aria-label="Shooting hand"
              className="grid grid-cols-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] p-1"
            >
              {(['right', 'left'] as const).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setHand(h)}
                  aria-pressed={hand === h}
                  className={`btn-tactile min-h-[36px] rounded-full text-xs font-bold capitalize ${
                    hand === h
                      ? 'bg-white text-[#0E0F13]'
                      : 'text-[var(--text-muted)] hover:text-white'
                  }`}
                >
                  {h} Hand
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Camera Angle
            </span>
            <div
              role="group"
              aria-label="Camera angle"
              className="grid grid-cols-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] p-1"
            >
              {(
                [
                  ['side', 'Side View'],
                  ['front', 'Front View'],
                ] as const
              ).map(([a, label]) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setAngle(a)}
                  aria-pressed={angle === a}
                  className={`btn-tactile min-h-[36px] rounded-full text-xs font-bold ${
                    angle === a
                      ? 'bg-white text-[#0E0F13]'
                      : 'text-[var(--text-muted)] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 75/25 Split Record + Upload Action Row */}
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

        {/* Progress Bar */}
        {busy && (
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] tabular">
              <span>{progressText}</span>
              <span className="font-bold">{progress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-well)]">
              <div
                className="progress-fill bball-surface h-full rounded-full"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--miss-border)] bg-[var(--miss-bg)] p-3.5 text-xs font-medium text-[var(--miss-text)]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {/* Analysis Result */}
      {result && (
        <section className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5">
          {/* Score Header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Form Score
              </span>
              <div className="flex items-baseline gap-2 tabular">
                <span className="font-display text-5xl font-bold leading-none text-white">
                  {result.score}
                </span>
                <span className="text-sm font-semibold text-[var(--text-muted)]">/ 100</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveCheck}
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
                  <span>Save Check</span>
                </>
              )}
            </button>
          </div>

          {/* Interactive Skeleton Keyframe Viewer */}
          {currentSnapshot && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-3 gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] p-1">
                {result.snapshots.map((snap) => (
                  <button
                    key={snap.key}
                    type="button"
                    onClick={() => setActivePhase(snap.key)}
                    aria-pressed={activePhase === snap.key}
                    className={`btn-tactile min-h-[36px] rounded-full text-xs font-bold ${
                      activePhase === snap.key
                        ? 'bg-white text-[#0E0F13]'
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

          {/* Measured Mechanics Grid */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {result.metrics.map((m) => (
              <div
                key={m.id}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-3"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold text-[var(--text-muted)] truncate">
                    {m.label}
                  </span>
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      m.status === 'good'
                        ? 'bg-[var(--make-solid)]'
                        : m.status === 'tweak'
                          ? 'bg-[#F59E0B]'
                          : 'bg-[var(--miss-solid)]'
                    }`}
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-1 font-display text-2xl font-bold text-white tabular">
                  {m.valueText}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">Ideal: {m.idealText}</div>
              </div>
            ))}
          </div>

          {/* Mechanics to Improve & Drills */}
          {result.improvements.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-sm font-bold text-white">What to Improve</h3>
              <div className="space-y-2">
                {result.improvements.map((item, idx) => (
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
          )}

          {/* What Looks Good */}
          {result.strengths.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[var(--make-text)]">What Looks Good</h3>
              <ul className="space-y-1.5 text-xs sm:text-sm text-[var(--text-secondary)]">
                {result.strengths.map((s, idx) => (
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
                    <span>· {check.hand} hand · {check.angle} view</span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">{check.topFix}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-display text-2xl font-bold text-[var(--accent-primary)] tabular">
                    {check.score}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSavedChecks((prev) => prev.filter((item) => item.id !== check.id))
                    }
                    aria-label="Delete form check"
                    className="btn-tactile flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--miss-text)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
