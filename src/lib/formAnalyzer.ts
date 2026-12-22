export type ShootingHand = 'right' | 'left';
export type CameraAngle = 'side' | 'front';
export type MetricStatus = 'good' | 'tweak' | 'fix';

export interface FormMetric {
  id: string;
  label: string;
  valueText: string;
  idealText: string;
  status: MetricStatus;
  tip: string;
  drill?: string;
}

export interface PhaseSnapshot {
  key: 'dip' | 'set' | 'release';
  label: string;
  timeSec: number;
  imageUrl: string;
}

export interface FormAnalysisResult {
  score: number;
  hand: ShootingHand;
  angle: CameraAngle;
  metrics: FormMetric[];
  strengths: string[];
  improvements: { tip: string; drill?: string }[];
  snapshots: PhaseSnapshot[];
  analyzedAt: number;
}

export interface SavedFormCheck {
  id: string;
  date: string;
  score: number;
  hand: ShootingHand;
  angle: CameraAngle;
  shotCount?: number;
  summary: { label: string; valueText: string; status: MetricStatus }[];
  topFix: string;
  createdAt: number;
}

export interface LiveShotSample {
  shotNumber: number;
  timestampMs: number;
  score: number;
  setElbowDeg: number;
  releaseExtDeg: number;
  dipKneeDeg: number;
  releaseAboveHead: boolean;
  hipDriftPct: number;
  elbowFlarePct: number;
  topIssue: string | null;
  snapshotUrl?: string;
}

export interface LiveSetAssessment {
  shotCount: number;
  avgScore: number;
  hand: ShootingHand;
  angle: CameraAngle;
  metrics: FormMetric[];
  strengths: string[];
  improvements: { tip: string; drill?: string }[];
  fatigueNote: string | null;
  shots: LiveShotSample[];
  bestShot: LiveShotSample | null;
  worstShot: LiveShotSample | null;
  analyzedAt: number;
}

export interface Landmark2D {
  x: number;
  y: number;
  visibility?: number;
}

/** Angle in degrees at vertex b formed by points a-b-c. */
export function angleDeg(a: Landmark2D, b: Landmark2D, c: Landmark2D): number {
  const bax = a.x - b.x;
  const bay = a.y - b.y;
  const bcx = c.x - b.x;
  const bcy = c.y - b.y;
  const dot = bax * bcx + bay * bcy;
  const mag = Math.hypot(bax, bay) * Math.hypot(bcx, bcy);
  if (mag === 0) return 0;
  const cos = Math.max(-1, Math.min(1, dot / mag));
  return (Math.acos(cos) * 180) / Math.PI;
}

export interface RawBiomechanics {
  setElbowDeg: number;
  releaseExtDeg: number;
  dipKneeDeg: number;
  releaseAboveHead: boolean; // true if wrist y < nose y (higher on screen)
  hipDriftPct: number; // horizontal hip drift relative to torso height (0-100)
  elbowFlarePct: number; // horizontal elbow offset from shoulder-wrist line (0-100)
  angle: CameraAngle;
}

export function scoreShootingMetrics(raw: RawBiomechanics): {
  score: number;
  metrics: FormMetric[];
  strengths: string[];
  improvements: { tip: string; drill?: string }[];
} {
  const metrics: FormMetric[] = [];

  // 1. Set-Point Elbow Angle (ideal 80-108°)
  const elbowStatus: MetricStatus =
    raw.setElbowDeg >= 78 && raw.setElbowDeg <= 110
      ? 'good'
      : raw.setElbowDeg >= 65 && raw.setElbowDeg <= 125
        ? 'tweak'
        : 'fix';
  metrics.push({
    id: 'elbow',
    label: 'Set-Point Elbow',
    valueText: `${Math.round(raw.setElbowDeg)}°`,
    idealText: '80° – 105°',
    status: elbowStatus,
    tip:
      elbowStatus === 'good'
        ? 'Clean ~90° L-angle at your set point.'
        : raw.setElbowDeg < 78
          ? 'Your shooting arm is tucked a bit too tight at the set point—open to a relaxed 90° L-shape.'
          : 'Your elbow is too open/flat at the set point, which turns the shot into a push.',
    drill: elbowStatus === 'good' ? undefined : '25 reps of One-Hand Form Shooting close to the rim',
  });

  // 2. Release Extension (ideal 152-180°)
  const extStatus: MetricStatus =
    raw.releaseExtDeg >= 152 ? 'good' : raw.releaseExtDeg >= 138 ? 'tweak' : 'fix';
  metrics.push({
    id: 'extension',
    label: 'Follow-Through',
    valueText: `${Math.round(raw.releaseExtDeg)}°`,
    idealText: '155° – 180°',
    status: extStatus,
    tip:
      extStatus === 'good'
        ? 'Full, high arm extension through release.'
        : 'You are short-arming the finish—lock out your elbow fully and hold your goose-neck until the ball hits the rim.',
    drill: extStatus === 'good' ? undefined : 'Hold follow-through for 2 full seconds on every warmup make',
  });

  // 3. Knee Bend / Dip Load (ideal 115-148°)
  const kneeStatus: MetricStatus =
    raw.dipKneeDeg >= 112 && raw.dipKneeDeg <= 148
      ? 'good'
      : raw.dipKneeDeg >= 100 && raw.dipKneeDeg <= 160
        ? 'tweak'
        : 'fix';
  metrics.push({
    id: 'knee',
    label: 'Leg Load (Dip)',
    valueText: `${Math.round(raw.dipKneeDeg)}°`,
    idealText: '115° – 145°',
    status: kneeStatus,
    tip:
      kneeStatus === 'good'
        ? 'Solid athletic knee bend for smooth upward power.'
        : raw.dipKneeDeg > 148
          ? 'Legs look a bit stiff—drop your hips slightly before rising so range comes from your legs, not your arms.'
          : 'Deep squat on the dip can slow your release—keep your load quick and compact.',
    drill: kneeStatus === 'good' ? undefined : '15 Catch-and-Load Free Throws focusing on soft knees',
  });

  // 4. Release Height (wrist clearly above eye/nose level)
  const heightStatus: MetricStatus = raw.releaseAboveHead ? 'good' : 'fix';
  metrics.push({
    id: 'height',
    label: 'Release Height',
    valueText: raw.releaseAboveHead ? 'High' : 'Low',
    idealText: 'Above forehead',
    status: heightStatus,
    tip:
      heightStatus === 'good'
        ? 'Nice high release point above your forehead—harder to contest.'
        : 'Release point is low (near chin/chest)—bring your elbow up to eyebrow height on release for better arc.',
    drill: heightStatus === 'good' ? undefined : 'Elbow-to-Eyebrow high-arc form shooting (20 makes)',
  });

  // 5. Camera-specific check: Elbow Flare (Front) OR Balance Sway (Side)
  if (raw.angle === 'front') {
    const flareStatus: MetricStatus =
      raw.elbowFlarePct <= 14 ? 'good' : raw.elbowFlarePct <= 24 ? 'tweak' : 'fix';
    metrics.push({
      id: 'flare',
      label: 'Elbow Alignment',
      valueText: flareStatus === 'good' ? 'Aligned' : `${Math.round(raw.elbowFlarePct)}% out`,
      idealText: 'Under the ball',
      status: flareStatus,
      tip:
        flareStatus === 'good'
          ? 'Shooting elbow stays stacked cleanly under the ball.'
          : 'Your shooting elbow is flaring out ("chicken wing")—tuck it straight under the ball toward the rim.',
      drill: flareStatus === 'good' ? undefined : 'Wall-Elbow Alignment Drill (10 reps before shooting)',
    });
  } else {
    const swayStatus: MetricStatus =
      raw.hipDriftPct <= 18 ? 'good' : raw.hipDriftPct <= 30 ? 'tweak' : 'fix';
    metrics.push({
      id: 'balance',
      label: 'Balance & Sway',
      valueText: swayStatus === 'good' ? 'Balanced' : `${Math.round(raw.hipDriftPct)}% drift`,
      idealText: 'Controlled sway',
      status: swayStatus,
      tip:
        swayStatus === 'good'
          ? 'Controlled, balanced vertical rise into your shot.'
          : 'Noticeable body drift on the jump—focus on landing balanced in the same shooting lane.',
      drill: swayStatus === 'good' ? undefined : 'Stick-the-Landing Mid-Range Pull-Ups (10 makes)',
    });
  }

  const pts = metrics.reduce(
    (sum, m) => sum + (m.status === 'good' ? 20 : m.status === 'tweak' ? 13 : 6),
    0,
  );
  const score = Math.max(0, Math.min(100, pts));

  const strengths = metrics.filter((m) => m.status === 'good').map((m) => m.tip);
  const improvements = metrics
    .filter((m) => m.status !== 'good')
    .map((m) => ({ tip: m.tip, drill: m.drill }));

  return { score, metrics, strengths, improvements };
}

export function assessLiveSet(
  shots: LiveShotSample[],
  hand: ShootingHand,
  angle: CameraAngle,
): LiveSetAssessment {
  if (shots.length === 0) {
    return {
      shotCount: 0,
      avgScore: 0,
      hand,
      angle,
      metrics: [],
      strengths: [],
      improvements: [
        {
          tip: 'No full shots were detected. Make sure your whole body (head to knees) is visible in the frame while shooting.',
        },
      ],
      fatigueNote: null,
      shots: [],
      bestShot: null,
      worstShot: null,
      analyzedAt: Date.now(),
    };
  }

  const avg = (fn: (s: LiveShotSample) => number) =>
    shots.reduce((sum, s) => sum + fn(s), 0) / shots.length;

  const highReleaseRate = shots.filter((s) => s.releaseAboveHead).length / shots.length;

  const scored = scoreShootingMetrics({
    setElbowDeg: avg((s) => s.setElbowDeg),
    releaseExtDeg: avg((s) => s.releaseExtDeg),
    dipKneeDeg: avg((s) => s.dipKneeDeg),
    releaseAboveHead: highReleaseRate >= 0.6,
    hipDriftPct: avg((s) => s.hipDriftPct),
    elbowFlarePct: avg((s) => s.elbowFlarePct),
    angle,
  });

  // Detect late-set fatigue / form breakdown when 4+ shots were tracked
  let fatigueNote: string | null = null;
  if (shots.length >= 4) {
    const mid = Math.floor(shots.length / 2);
    const early = shots.slice(0, mid);
    const late = shots.slice(mid);
    const earlyScore = early.reduce((a, b) => a + b.score, 0) / early.length;
    const lateScore = late.reduce((a, b) => a + b.score, 0) / late.length;
    const earlyExt = early.reduce((a, b) => a + b.releaseExtDeg, 0) / early.length;
    const lateExt = late.reduce((a, b) => a + b.releaseExtDeg, 0) / late.length;
    const earlyKnee = early.reduce((a, b) => a + b.dipKneeDeg, 0) / early.length;
    const lateKnee = late.reduce((a, b) => a + b.dipKneeDeg, 0) / late.length;

    if (lateScore <= earlyScore - 8) {
      if (earlyExt - lateExt >= 8) {
        fatigueNote = `Form dropped late in the set (shots ${mid + 1}–${shots.length}): your follow-through shortened by ${Math.round(
          earlyExt - lateExt,
        )}° as you tired.`;
      } else if (lateKnee - earlyKnee >= 8) {
        fatigueNote = `Fatigue check (shots ${mid + 1}–${shots.length}): your legs got stiffer late in the set—keep bending your knees on the final reps.`;
      } else {
        fatigueNote = `Your form score slipped from ${Math.round(earlyScore)} early to ${Math.round(
          lateScore,
        )} on the last ${late.length} shots—slow your breath between reps.`;
      }
    } else if (lateScore >= earlyScore + 6) {
      fatigueNote = `Strong finish! Your form got sharper as the set went on (${Math.round(
        earlyScore,
      )} → ${Math.round(lateScore)}).`;
    }
  }

  let bestShot = shots[0];
  let worstShot = shots[0];
  for (const s of shots) {
    if (s.score > bestShot.score) bestShot = s;
    if (s.score < worstShot.score) worstShot = s;
  }

  const avgScore = Math.round(avg((s) => s.score));

  return {
    shotCount: shots.length,
    avgScore,
    hand,
    angle,
    metrics: scored.metrics,
    strengths: scored.strengths,
    improvements: scored.improvements,
    fatigueNote,
    shots,
    bestShot,
    worstShot,
    analyzedAt: Date.now(),
  };
}

// MediaPipe Pose landmark indices
export const LM = {
  nose: 0,
  lShoulder: 11,
  rShoulder: 12,
  lElbow: 13,
  rElbow: 14,
  lWrist: 15,
  rWrist: 16,
  lHip: 23,
  rHip: 24,
  lKnee: 25,
  rKnee: 26,
  lAnkle: 27,
  rAnkle: 28,
} as const;

const MEDIAPIPE_WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm';
const POSE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

let cachedImageLandmarker: unknown = null;
let cachedVideoLandmarker: unknown = null;

async function createPoseLandmarker(runningMode: 'IMAGE' | 'VIDEO') {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error(
      'Form Check needs an internet connection the first time to load the pose model. Connect briefly and try again.',
    );
  }
  const vision = await import('@mediapipe/tasks-vision');
  const fileset = await vision.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);

  // Try GPU first for speed; automatically fall back to CPU on devices where WebGL2 fails
  for (const delegate of ['GPU', 'CPU'] as const) {
    try {
      return await vision.PoseLandmarker.createFromOptions(fileset, {
        baseOptions: {
          modelAssetPath: POSE_MODEL_URL,
          delegate,
        },
        runningMode,
        numPoses: 1,
      });
    } catch (err) {
      if (delegate === 'CPU') throw err;
    }
  }
  throw new Error('Could not initialize pose tracker on this device.');
}

async function getPoseLandmarker() {
  if (cachedImageLandmarker) {
    return cachedImageLandmarker as {
      detect: (image: HTMLCanvasElement) => { landmarks: Landmark2D[][] };
    };
  }
  const landmarker = await createPoseLandmarker('IMAGE');
  cachedImageLandmarker = landmarker;
  return landmarker;
}

export async function getLivePoseLandmarker() {
  if (cachedVideoLandmarker) {
    return cachedVideoLandmarker as {
      detectForVideo: (video: HTMLVideoElement, timestampMs: number) => { landmarks: Landmark2D[][] };
    };
  }
  const landmarker = await createPoseLandmarker('VIDEO');
  cachedVideoLandmarker = landmarker;
  return landmarker;
}

export function drawSkeletonOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  lm: Landmark2D[],
  hand: ShootingHand,
  labelDeg?: { joint: Landmark2D; deg: number },
) {
  const sIdx = hand === 'right' ? LM.rShoulder : LM.lShoulder;
  const eIdx = hand === 'right' ? LM.rElbow : LM.lElbow;
  const wIdx = hand === 'right' ? LM.rWrist : LM.lWrist;
  const hIdx = hand === 'right' ? LM.rHip : LM.lHip;
  const kIdx = hand === 'right' ? LM.rKnee : LM.lKnee;
  const aIdx = hand === 'right' ? LM.rAnkle : LM.lAnkle;

  const drawSeg = (i: number, j: number, color: string, width: number) => {
    const p1 = lm[i];
    const p2 = lm[j];
    if (!p1 || !p2) return;
    ctx.beginPath();
    ctx.moveTo(p1.x * w, p1.y * h);
    ctx.lineTo(p2.x * w, p2.y * h);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.stroke();
  };

  // Subtle full-body frame
  drawSeg(LM.lShoulder, LM.rShoulder, 'rgba(255,255,255,0.45)', 2.5);
  drawSeg(LM.lHip, LM.rHip, 'rgba(255,255,255,0.45)', 2.5);
  drawSeg(sIdx, hIdx, 'rgba(255,255,255,0.55)', 3);

  // Shooting side leg (mint green)
  drawSeg(hIdx, kIdx, '#22C55E', 3.5);
  drawSeg(kIdx, aIdx, '#22C55E', 3.5);

  // Shooting arm highlighted in bright basketball orange
  drawSeg(sIdx, eIdx, '#FF6B2B', 4.5);
  drawSeg(eIdx, wIdx, '#FF6B2B', 4.5);

  // Key joint dots
  for (const idx of [sIdx, eIdx, wIdx, hIdx, kIdx, aIdx]) {
    const p = lm[idx];
    if (!p) continue;
    ctx.beginPath();
    ctx.arc(p.x * w, p.y * h, idx === eIdx || idx === wIdx ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fillStyle = idx === sIdx || idx === eIdx || idx === wIdx ? '#FF6B2B' : '#22C55E';
    ctx.fill();
    ctx.strokeStyle = '#0E0F13';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Degree callout pill next to the highlighted joint
  if (labelDeg) {
    const px = Math.min(w - 58, Math.max(8, labelDeg.joint.x * w + 10));
    const py = Math.min(h - 28, Math.max(24, labelDeg.joint.y * h - 10));
    ctx.fillStyle = 'rgba(14, 15, 19, 0.88)';
    ctx.beginPath();
    ctx.roundRect(px, py - 18, 50, 24, 8);
    ctx.fill();
    ctx.strokeStyle = '#FF6B2B';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(labelDeg.deg)}°`, px + 25, py - 2);
  }
}

/** Seek an HTMLVideoElement safely without hanging when currentTime already equals target. */
function seekVideo(video: HTMLVideoElement, targetSec: number): Promise<void> {
  const clamped = Math.max(0, Math.min(targetSec, Math.max(0, (video.duration || 0) - 0.05)));
  if (Math.abs(video.currentTime - clamped) < 0.001) {
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      video.onseeked = null;
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(finish, 2500);
    video.onseeked = finish;
    video.currentTime = clamped;
  });
}

export async function analyzeShootingVideo(
  file: File,
  hand: ShootingHand,
  angle: CameraAngle,
  onProgress?: (pct: number, statusText: string) => void,
): Promise<FormAnalysisResult> {
  onProgress?.(5, 'Loading pose model...');
  const landmarker = await getPoseLandmarker();

  onProgress?.(18, 'Preparing video frames...');
  const videoUrl = URL.createObjectURL(file);
  try {
    const video = document.createElement('video');
    video.src = videoUrl;
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';

    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('Could not read video file. Try an MP4 or MOV clip.'));
    });

    const duration = Math.min(video.duration || 0, 15);
    if (duration < 0.3) {
      throw new Error('Video is too short. Record at least a 2–5 second clip of your shot.');
    }

    // Resize working canvas to max 480px wide for fast, crisp mobile analysis
    const scale = Math.min(1, 480 / Math.max(1, video.videoWidth));
    const cw = Math.max(160, Math.round(video.videoWidth * scale));
    const ch = Math.max(160, Math.round(video.videoHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas unavailable on this browser.');
    }

    const sIdx = hand === 'right' ? LM.rShoulder : LM.lShoulder;
    const eIdx = hand === 'right' ? LM.rElbow : LM.lElbow;
    const wIdx = hand === 'right' ? LM.rWrist : LM.lWrist;
    const hIdx = hand === 'right' ? LM.rHip : LM.lHip;
    const kIdx = hand === 'right' ? LM.rKnee : LM.lKnee;
    const aIdx = hand === 'right' ? LM.rAnkle : LM.lAnkle;

    const sampleCount = 24;
    const frames: {
      timeSec: number;
      lm: Landmark2D[];
      elbowDeg: number;
      kneeDeg: number;
      wristY: number;
      hipX: number;
      torsoH: number;
    }[] = [];

    for (let i = 0; i < sampleCount; i++) {
      const t = (duration * i) / (sampleCount - 1);
      await seekVideo(video, t);
      ctx.drawImage(video, 0, 0, cw, ch);
      const res = landmarker.detect(canvas);
      const lm = res.landmarks?.[0];
      if (lm && lm[wIdx] && lm[eIdx] && lm[sIdx] && lm[hIdx] && lm[kIdx] && lm[aIdx]) {
        const elbow = angleDeg(lm[sIdx], lm[eIdx], lm[wIdx]);
        const knee = angleDeg(lm[hIdx], lm[kIdx], lm[aIdx]);
        const torsoH = Math.max(0.08, Math.abs(lm[hIdx].y - lm[sIdx].y));
        frames.push({
          timeSec: t,
          lm,
          elbowDeg: elbow,
          kneeDeg: knee,
          wristY: lm[wIdx].y,
          hipX: lm[hIdx].x,
          torsoH,
        });
      }
      onProgress?.(20 + Math.round(((i + 1) / sampleCount) * 65), `Scanning frame ${i + 1} of ${sampleCount}...`);
    }

    if (frames.length < 3) {
      throw new Error(
        'Could not clearly see your full body. Step back so your head, arms, and knees are in frame.',
      );
    }

    // Identify 3 key phases:
    // 1. Release: minimum wristY (highest hand point on screen)
    let releaseIdx = 0;
    for (let i = 1; i < frames.length; i++) {
      if (frames[i].wristY < frames[releaseIdx].wristY) releaseIdx = i;
    }

    // 2. Dip / Load: deepest knee bend (minimum kneeDeg) at or before release
    let dipIdx = 0;
    for (let i = 1; i <= releaseIdx; i++) {
      if (frames[i].kneeDeg < frames[dipIdx].kneeDeg) dipIdx = i;
    }

    // 3. Set Point: frame between dip and release with smallest elbow angle (loaded L-shape)
    let setIdx = Math.max(dipIdx, Math.min(releaseIdx, Math.floor((dipIdx + releaseIdx) / 2)));
    let minElbow = Infinity;
    for (let i = dipIdx; i <= releaseIdx; i++) {
      if (frames[i].elbowDeg < minElbow) {
        minElbow = frames[i].elbowDeg;
        setIdx = i;
      }
    }

    const dipFrame = frames[dipIdx];
    const setFrame = frames[setIdx];
    const relFrame = frames[releaseIdx];

    const avgTorso = (dipFrame.torsoH + relFrame.torsoH) / 2;
    const hipDriftPct = (Math.abs(relFrame.hipX - dipFrame.hipX) / avgTorso) * 100;

    // Horizontal elbow offset from shoulder-to-wrist midpoint (front-view chicken wing check)
    const shoulderWristMidX = (setFrame.lm[sIdx].x + setFrame.lm[wIdx].x) / 2;
    const elbowFlarePct = (Math.abs(setFrame.lm[eIdx].x - shoulderWristMidX) / avgTorso) * 100;
    const releaseAboveHead = relFrame.lm[wIdx].y < relFrame.lm[LM.nose].y;

    // Capture annotated keyframe snapshots
    onProgress?.(90, 'Drawing skeleton overlays...');
    const captureSnapshot = async (
      key: PhaseSnapshot['key'],
      label: string,
      frame: (typeof frames)[number],
      degJoint?: { joint: Landmark2D; deg: number },
    ): Promise<PhaseSnapshot> => {
      await seekVideo(video, frame.timeSec);
      ctx.drawImage(video, 0, 0, cw, ch);
      drawSkeletonOverlay(ctx, cw, ch, frame.lm, hand, degJoint);
      return {
        key,
        label,
        timeSec: frame.timeSec,
        imageUrl: canvas.toDataURL('image/jpeg', 0.85),
      };
    };

    const snapshots: PhaseSnapshot[] = [
      await captureSnapshot('dip', 'Dip / Load', dipFrame, {
        joint: dipFrame.lm[kIdx],
        deg: dipFrame.kneeDeg,
      }),
      await captureSnapshot('set', 'Set Point', setFrame, {
        joint: setFrame.lm[eIdx],
        deg: setFrame.elbowDeg,
      }),
      await captureSnapshot('release', 'Release', relFrame, {
        joint: relFrame.lm[eIdx],
        deg: relFrame.elbowDeg,
      }),
    ];

    onProgress?.(100, 'Done!');

    const scored = scoreShootingMetrics({
      setElbowDeg: setFrame.elbowDeg,
      releaseExtDeg: relFrame.elbowDeg,
      dipKneeDeg: dipFrame.kneeDeg,
      releaseAboveHead,
      hipDriftPct,
      elbowFlarePct,
      angle,
    });

    return {
      ...scored,
      hand,
      angle,
      snapshots,
      analyzedAt: Date.now(),
    };
  } finally {
    URL.revokeObjectURL(videoUrl);
  }
}
