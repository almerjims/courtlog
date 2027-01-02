/**
 * Timeline sampling, easing, multi-angle director camera choreography, and
 * reusable basketball move builders for Aljim Workout 3D demonstrations.
 */

import type { TrainingPartnerMode } from '../types.ts';
import {
  evaluateBall,
  RIM_Y,
  type BallSegment,
  type BallState,
} from './ballPhysics.ts';
import {
  clamp,
  lerp,
  lerp3,
  mix,
  solve,
  type Pose,
  type Solved,
  type Target,
  type V3,
} from './courtRig.ts';
import type { CameraPose, CameraPreset, DrillFloorGuides } from './courtScene.ts';

export type Ease = 'linear' | 'in' | 'out' | 'inout';

const easeFn: Record<Ease, (u: number) => number> = {
  linear: (u) => u,
  in: (u) => u * u,
  out: (u) => 1 - (1 - u) * (1 - u),
  inout: (u) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2),
};

export interface PoseKey {
  /** Absolute timestamp in seconds within the read. */
  t: number;
  pose: Pose;
  ease?: Ease;
  /** Short phase coaching label displayed live in the viewer HUD. */
  label?: string;
}

export interface CamKey {
  /** Timestamp in seconds within the read. */
  t: number;
  pos: V3;
  target: V3;
  fov?: number;
  /** Angle name shown subtly in the camera pill (e.g. "Court Setup", "Footwork", "Rim View"). */
  angleLabel?: string;
  /** If true, cuts instantaneously at `t` instead of gliding from the previous camera pose. */
  cut?: boolean;
}

export interface DrillReadSpec {
  id: string;
  /** Short pill label for multi-read drills (e.g. "Read A · Shoot 3"). */
  title: string;
  /** Total loop duration in seconds. */
  duration: number;
  /** Coaching takeaway caption below the stage. */
  caption: string;
  /** Court spot / path / 2-foot stop floor markers for this read. */
  guides: DrillFloorGuides;
  /** Aljim (left-handed) keyframe track. */
  playerKeys: PoseKey[];
  /** Brother (right-handed) keyframe track — only present in Partner mode. */
  partnerKeys?: PoseKey[];
  /** Basketball physics segments covering [0, duration]. */
  ballSegments: BallSegment[];
  /** Auto-director camera keyframes synced to drill phases. */
  camKeys: CamKey[];
  /** Optional custom anchor for manual camera presets (broadcast/footwork/rim/overhead). */
  focusCenter?: [number, number];
}

export interface CompiledTrack {
  keys: PoseKey[];
  solved: Solved[];
}

export interface CompiledRead {
  spec: DrillReadSpec;
  playerTrack: CompiledTrack;
  partnerTrack: CompiledTrack | null;
  phases: { t: number; label: string }[];
}

export interface DrillSample {
  player: Solved;
  partner: Solved | null;
  ball: BallState;
  camera: CameraPose;
  hardCut: boolean;
  phaseLabel: string;
  angleLabel: string;
  readIndex: number;
  readLocalTime: number;
}

export function compileTrack(keys: PoseKey[]): CompiledTrack {
  const sorted = [...keys].sort((a, b) => a.t - b.t);
  return {
    keys: sorted,
    solved: sorted.map((k) => solve(k.pose)),
  };
}

/** Minimum horizontal center-to-center separation (m) so Brother never phases through Aljim. */
const MIN_PLAYER_SEP = 0.72;
const SOFT_SEP_BUFFER = 0.88;

function shiftTargetXZ(target: Target, dx: number, dz: number): Target {
  if (Array.isArray(target)) return [target[0] + dx, target[1], target[2] + dz];
  if ('k' in target) {
    return {
      k: [target.k[0] + dx, target.k[1], target.k[2] + dz],
      a: [target.a[0] + dx, target.a[1], target.a[2] + dz],
    };
  }
  return target;
}

/**
 * Sample a pose track returning both the interpolated Pose and Solved joints,
 * so physical collision separation can cleanly shift & re-solve Brother if needed.
 */
export function sampleTrackWithPose(
  track: CompiledTrack,
  t: number,
): { pose: Pose; solved: Solved; label: string } {
  const { keys, solved } = track;
  if (keys.length === 0) {
    throw new Error('Cannot sample empty pose track');
  }
  if (keys.length === 1 || t <= keys[0].t) {
    return { pose: keys[0].pose, solved: solved[0], label: keys[0].label ?? '' };
  }
  const lastIdx = keys.length - 1;
  if (t >= keys[lastIdx].t) {
    let lbl = keys[lastIdx].label ?? '';
    for (let j = lastIdx; !lbl && j >= 0; j--) lbl = keys[j].label ?? '';
    return { pose: keys[lastIdx].pose, solved: solved[lastIdx], label: lbl };
  }

  for (let i = 0; i < lastIdx; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (t >= a.t && t <= b.t) {
      const span = Math.max(0.0001, b.t - a.t);
      const u = easeFn[b.ease ?? 'inout'](clamp((t - a.t) / span, 0, 1));
      const mixedPose = mix(a.pose, b.pose, u, solved[i], solved[i + 1]);
      let label = a.label ?? '';
      if (u > 0.72 && b.label) label = b.label;
      if (!label) {
        for (let j = i; !label && j >= 0; j--) label = keys[j].label ?? '';
      }
      return { pose: mixedPose, solved: solve(mixedPose), label };
    }
  }
  return { pose: keys[0].pose, solved: solved[0], label: keys[0].label ?? '' };
}

export function sampleTrack(track: CompiledTrack, t: number): { solved: Solved; label: string } {
  const { solved, label } = sampleTrackWithPose(track, t);
  return { solved, label };
}

/**
 * Smoothly separates Brother from Aljim whenever their interpolated paths come
 * closer than `SOFT_SEP_BUFFER`, guaranteeing >= `MIN_PLAYER_SEP` center spacing
 * with zero visual popping or body interpenetration.
 */
function separatePartner(player: Solved, partnerPose: Pose, partnerSolved: Solved): Solved {
  const dx = partnerSolved.pelvis[0] - player.pelvis[0];
  const dz = partnerSolved.pelvis[2] - player.pelvis[2];
  const dist = Math.hypot(dx, dz);
  if (dist >= SOFT_SEP_BUFFER) return partnerSolved;

  // Deterministic fallback push direction toward rim-side if centers ever coincide
  let nx: number;
  let nz: number;
  if (dist > 1e-4) {
    nx = dx / dist;
    nz = dz / dist;
  } else {
    const toRim = Math.hypot(-player.pelvis[0], -player.pelvis[2]) || 1;
    nx = -player.pelvis[0] / toRim;
    nz = -player.pelvis[2] / toRim;
  }

  // Smoothly map [0, SOFT_SEP_BUFFER] -> [MIN_PLAYER_SEP, SOFT_SEP_BUFFER]
  const u = clamp(dist / SOFT_SEP_BUFFER, 0, 1);
  const desiredDist = MIN_PLAYER_SEP + (SOFT_SEP_BUFFER - MIN_PLAYER_SEP) * (u * u);
  const push = Math.max(0, desiredDist - dist);
  if (push <= 1e-4) return partnerSolved;

  const shiftX = nx * push;
  const shiftZ = nz * push;
  const shifted: Pose = {
    ...partnerPose,
    p: [partnerPose.p[0] + shiftX, partnerPose.p[1], partnerPose.p[2] + shiftZ],
    la: shiftTargetXZ(partnerPose.la, shiftX, shiftZ),
    ra: shiftTargetXZ(partnerPose.ra, shiftX, shiftZ),
    lh: shiftTargetXZ(partnerPose.lh, shiftX, shiftZ),
    rh: shiftTargetXZ(partnerPose.rh, shiftX, shiftZ),
  };
  return solve(shifted);
}

export function sampleCamTrack(
  camKeys: CamKey[],
  t: number,
  prevT: number,
): { pose: CameraPose; angleLabel: string; hardCut: boolean } {
  if (camKeys.length === 0) {
    return {
      pose: { pos: [6.2, 4.6, 8.6], target: [0, 1.4, 2.2], fov: 44 },
      angleLabel: 'Broadcast',
      hardCut: false,
    };
  }
  if (camKeys.length === 1 || t <= camKeys[0].t) {
    const k = camKeys[0];
    return {
      pose: { pos: k.pos, target: k.target, fov: k.fov ?? 44 },
      angleLabel: k.angleLabel ?? 'Director',
      hardCut: prevT > t + 0.5, // loop wrap
    };
  }
  const last = camKeys[camKeys.length - 1];
  if (t >= last.t) {
    return {
      pose: { pos: last.pos, target: last.target, fov: last.fov ?? 44 },
      angleLabel: last.angleLabel ?? 'Director',
      hardCut: false,
    };
  }

  for (let i = 0; i < camKeys.length - 1; i++) {
    const a = camKeys[i];
    const b = camKeys[i + 1];
    if (t >= a.t && t <= b.t) {
      // If `b.cut` is true, hold `a`'s framing smoothly until reaching `b.t`
      if (b.cut) {
        const crossedCut = prevT < a.t && t >= a.t && Boolean(a.cut);
        return {
          pose: { pos: a.pos, target: a.target, fov: a.fov ?? 44 },
          angleLabel: a.angleLabel ?? 'Director',
          hardCut: crossedCut,
        };
      }
      const span = Math.max(0.0001, b.t - a.t);
      const u = easeFn.inout(clamp((t - a.t) / span, 0, 1));
      const crossedCut = prevT < a.t && t >= a.t && Boolean(a.cut);
      return {
        pose: {
          pos: lerp3(a.pos, b.pos, u),
          target: lerp3(a.target, b.target, u),
          fov: lerp(a.fov ?? 44, b.fov ?? 44, u),
        },
        angleLabel: u < 0.5 ? (a.angleLabel ?? 'Director') : (b.angleLabel ?? a.angleLabel ?? 'Director'),
        hardCut: crossedCut,
      };
    }
  }
  return {
    pose: { pos: last.pos, target: last.target, fov: last.fov ?? 44 },
    angleLabel: last.angleLabel ?? 'Director',
    hardCut: false,
  };
}

/** Preset camera angle derived from the active player position & drill court zone. */
export function cameraForPreset(
  preset: Exclude<CameraPreset, 'auto'>,
  player: Solved,
  focusCenter?: [number, number],
): { pose: CameraPose; angleLabel: string } {
  const cx = focusCenter ? focusCenter[0] : player.pelvis[0] * 0.55;
  const cz = focusCenter ? focusCenter[1] : Math.max(1.2, player.pelvis[2] * 0.55);

  if (preset === 'broadcast') {
    const sideSign = cx < -0.6 ? -1 : 1;
    return {
      pose: {
        pos: [sideSign * 7.8, 5.2, 9.6],
        target: [cx * 0.4, 1.35, Math.min(4.2, cz)],
        fov: 44,
      },
      angleLabel: 'Broadcast',
    };
  }
  if (preset === 'footwork') {
    // Low court-level tracking view focusing on feet, dribble bounce, and 2-foot stops
    const px = player.pelvis[0];
    const pz = player.pelvis[2];
    const side = px >= 0 ? 1 : -1;
    return {
      pose: {
        pos: [px + side * 3.1, 1.15, pz + 2.4],
        target: [px * 0.85, 0.72, pz * 0.88],
        fov: 40,
      },
      angleLabel: 'Footwork',
    };
  }
  if (preset === 'rim') {
    const side = player.pelvis[0] >= 0 ? -1 : 1;
    return {
      pose: {
        pos: [side * 3.6, 3.85, 3.8],
        target: [0, RIM_Y - 0.25, -0.1],
        fov: 44,
      },
      angleLabel: 'Rim & Glass',
    };
  }
  // Overhead tactical court view (shows full FIBA court lines & spacing!)
  return {
    pose: {
      pos: [0, 14.5, 4.6],
      target: [0, 0, 3.2],
      fov: 46,
    },
    angleLabel: 'Court Map',
  };
}

export function compileRead(spec: DrillReadSpec): CompiledRead {
  const playerTrack = compileTrack(spec.playerKeys);
  const partnerTrack = spec.partnerKeys ? compileTrack(spec.partnerKeys) : null;

  // Deduplicated ordered phase callouts for scrub pills
  const phases: { t: number; label: string }[] = [];
  for (const k of playerTrack.keys) {
    if (!k.label) continue;
    if (phases.length === 0 || phases[phases.length - 1].label !== k.label) {
      phases.push({ t: k.t, label: k.label });
    }
  }
  return { spec, playerTrack, partnerTrack, phases };
}

export function sampleCompiledRead(
  read: CompiledRead,
  localTime: number,
  prevLocalTime: number,
  preset: CameraPreset,
  readIndex: number,
): DrillSample {
  const dur = read.spec.duration;
  const t = ((localTime % dur) + dur) % dur;
  const prevT = ((prevLocalTime % dur) + dur) % dur;

  const pSample = sampleTrack(read.playerTrack, t);
  const partnerAtSafe = (ts: number): Solved | null => {
    if (!read.partnerTrack) return null;
    const clampedT = clamp(ts, 0, dur);
    const pl = sampleTrack(read.playerTrack, clampedT).solved;
    const pt = sampleTrackWithPose(read.partnerTrack, clampedT);
    return separatePartner(pl, pt.pose, pt.solved);
  };
  const partnerSolved = partnerAtSafe(t);
  const ball = evaluateBall(read.spec.ballSegments, t, {
    playerAt: (ts) => sampleTrack(read.playerTrack, clamp(ts, 0, dur)).solved,
    partnerAt: partnerAtSafe,
  });

  let camera: CameraPose;
  let angleLabel: string;
  let hardCut = false;
  if (preset === 'auto') {
    const cam = sampleCamTrack(read.spec.camKeys, t, prevT);
    camera = cam.pose;
    angleLabel = cam.angleLabel;
    hardCut = cam.hardCut;
  } else {
    const cam = cameraForPreset(preset, pSample.solved, read.spec.focusCenter);
    camera = cam.pose;
    angleLabel = cam.angleLabel;
  }

  return {
    player: pSample.solved,
    partner: partnerSolved,
    ball,
    camera,
    hardCut,
    phaseLabel: pSample.label,
    angleLabel,
    readIndex,
    readLocalTime: t,
  };
}

export type DrillSpecFactory = (partnerMode: TrainingPartnerMode) => DrillReadSpec[];
