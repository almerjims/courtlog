/**
 * Complete, realistic 3D choreography library for all 24 Aljim Workout drills.
 *
 * Design principles:
 *  - Aljim (Primary): LEFT-HANDED jump shooter (left elbow tucked at 90° under ball,
 *    right guide hand flat on side); layups & finishes use the exact left/right hand per drill.
 *  - Brother (Partner mode): RIGHT-HANDED passer & defender with natural hip/outside-shoulder
 *    spacing (never crossing through Aljim's body).
 *  - Calm, unconfusing camera choreography: NEVER crosses the 180° axis of action (left/right
 *    on screen stays consistent), smoothly tracks from court setup -> footwork -> rim finish.
 *  - Clean rep loops: players hold their balanced finish/landing pose while the ball swishes
 *    & bounces (zero robotic backward sliding across the court!).
 *  - Complete instruction parity: includes warmup & multi-option parts mentioned in the guides
 *    (2-Foot Snap-Downs, 3-step Form Shooting, Stationary Heavy Pounds & Float Dribbles,
 *    Wide Inside-Out Fakes, Shoulder-Veer Bump Finishes).
 */

import { ALJIM_WORKOUT_TEMPLATE } from '../data/defaultTemplate.ts';
import type { TemplateDrill, TrainingPartnerMode } from '../types.ts';
import type { BallSegment } from './ballPhysics.ts';
import {
  athleticPose,
  B,
  brotherDefensePose,
  dribblePose,
  faceYaw,
  footAt,
  leftyHoldFollowPose,
  leftyPocketPose,
  leftyReleasePose,
  leftySetPointPose,
  PH,
  pumpFakePose,
  twoFootFinishPose,
  twoFootGatherPose,
} from './courtRig.ts';
import type { CamKey, DrillReadSpec, DrillSpecFactory, PoseKey } from './drillEngine.ts';

/* ---------------- Shared Realistic Choreography Builders ---------------- */

/**
 * Part 1 Warmup for Drill 1: 2-Foot Snap-Down Landings (bodyweight, no ball).
 * Tall on toes overhead -> explosive snap back into silent wide 2-foot athletic base.
 */
function buildSnapDownRead(partnerMode: TrainingPartnerMode): DrillReadSpec {
  const isPartner = partnerMode === 'partner';
  const dur = 3.2;
  const x = 0;
  const z = 2.6;
  const tallPose = athleticPose(
    { x, z, yaw: 0, y: 1.02, w: 0.17, lf: 0, rf: 0, ly: B.ankle + 0.05, ry: B.ankle + 0.05, lean: -2, nod: -6 },
    {
      lh: { r: [0.06, 0.52, -0.02] },
      rh: { r: [0.06, 0.52, 0.02] },
      lhPole: [0.1, 0, -0.8],
      rhPole: [0.1, 0, 0.8],
    },
  );
  const snapPose = athleticPose(
    { x, z, yaw: 0, y: 0.69, w: 0.28, lf: 0.02, rf: 0.02, lean: 24, nod: -10 },
    {
      lh: { r: [-0.20, -0.26, -0.08] },
      rh: { r: [-0.20, -0.26, 0.08] },
      lhPole: [-0.8, 0.2, -0.4],
      rhPole: [-0.8, 0.2, 0.4],
    },
  );

  return {
    id: 'mikan-snapdowns',
    title: 'Part 1 · 2-Foot Snap-Downs',
    duration: dur,
    caption:
      'Prep (2×8 reps): Reach tall on your toes, then snap your hips back & down onto a wide, silent 2-foot landing base to protect your knees.',
    guides: {
      startSpot: [x, z],
      twoFootStops: [{ x, z, yawDeg: 0 }],
    },
    playerKeys: [
      { t: 0.0, pose: tallPose, label: 'Reach tall on tiptoes' },
      { t: 0.65, pose: tallPose, label: 'Tall & balanced' },
      { t: 0.98, pose: snapPose, ease: 'in', label: 'Snap down onto 2 feet silently!' },
      { t: 1.95, pose: snapPose, label: 'Freeze 1s · hips back, knees stable' },
      { t: 2.55, pose: tallPose, ease: 'inout', label: 'Stand tall for next rep' },
      { t: dur, pose: tallPose, label: 'Reach tall on tiptoes' },
    ],
    partnerKeys: isPartner
      ? [
          { t: 0.0, pose: brotherDefensePose(1.35, 1.5, x, z, 'ready') },
          { t: dur, pose: brotherDefensePose(1.35, 1.5, x, z, 'ready') },
        ]
      : undefined,
    ballSegments: [{ kind: 'hidden', from: 0, to: dur }],
    camKeys: [
      { t: 0.0, pos: [-3.2, 1.75, 4.4], target: [0, 1.05, z], fov: 42, angleLabel: 'Side Mechanics View' },
      { t: 1.6, pos: [-2.8, 1.55, 4.8], target: [0, 0.95, z], fov: 42, angleLabel: 'Knee & Hip Alignment' },
    ],
    focusCenter: [0, z],
  };
}

/**
 * Part 1 Warmup for Drill 5 (Handles & Pace Attacks):
 * 3 min Stationary Heavy Pounds & Float Dribbles (right hand & left hand!).
 */
function buildStationaryHandlesRead(partnerMode: TrainingPartnerMode): DrillReadSpec {
  const isPartner = partnerMode === 'partner';
  const dur = 5.4;
  const x = 3.8;
  const z = 5.4;
  const yaw = faceYaw(x, z, 0, 0);

  // Compute exact outside-hip bounce spots aligned with facing yaw
  const rBounce = footAt(x, z, yaw, 0.36, 0.44);
  const lBounce = footAt(x, z, yaw, 0.36, -0.44);
  const cBounce = footAt(x, z, yaw, 0.38, 0.0);

  return {
    id: 'stationary-pounds-floats',
    title: 'Part 1 · Stationary Pounds & Floats (3m)',
    duration: dur,
    caption:
      'Warmup prep (3 min): Low wide base — pound hard below knee height, then let the ball hang on an eyes-up float dribble without carrying.',
    guides: {
      startSpot: [x, z],
      twoFootStops: [{ x, z, yawDeg: yaw }],
    },
    playerKeys: [
      { t: 0.0, pose: dribblePose(x, z, yaw, 'rh', 'receive', { low: true }), label: 'Low athletic base (right hand)' },
      { t: 0.28, pose: dribblePose(x, z, yaw, 'rh', 'push', { low: true }), ease: 'in', label: 'Heavy pound dribble 1' },
      { t: 0.66, pose: dribblePose(x, z, yaw, 'rh', 'receive', { low: true }), ease: 'out', label: 'Absorb low' },
      { t: 0.94, pose: dribblePose(x, z, yaw, 'rh', 'push', { low: true }), ease: 'in', label: 'Heavy pound dribble 2' },
      { t: 1.48, pose: dribblePose(x, z, yaw, 'rh', 'float', { low: false, twist: 14 }), ease: 'out', label: 'Float dribble · eyes up (hang at hip)' },
      { t: 2.15, pose: dribblePose(x, z, yaw, 'rh', 'float', { low: false, twist: 16 }), label: 'Let ball float without carrying' },
      { t: 2.52, pose: dribblePose(x, z, yaw, 'rh', 'push', { low: true, handCross: -0.22 }), ease: 'in', label: 'Snap low crossover to left' },
      { t: 2.98, pose: dribblePose(x, z, yaw, 'lh', 'receive', { low: true }), ease: 'out', label: 'Left hand low base' },
      { t: 3.26, pose: dribblePose(x, z, yaw, 'lh', 'push', { low: true }), ease: 'in', label: 'Heavy pound dribble (left)' },
      { t: 3.68, pose: dribblePose(x, z, yaw, 'lh', 'receive', { low: true }), ease: 'out', label: 'Snap wrist down' },
      { t: 3.96, pose: dribblePose(x, z, yaw, 'lh', 'push', { low: true }), ease: 'in', label: 'Pound into float' },
      { t: 4.52, pose: dribblePose(x, z, yaw, 'lh', 'float', { low: false, twist: -14 }), ease: 'out', label: 'Left float dribble · eyes rim' },
      { t: dur, pose: dribblePose(x, z, yaw, 'lh', 'float', { low: false, twist: -14 }), label: 'Hold rhythm & balance' },
    ],
    partnerKeys: isPartner
      ? [
          { t: 0.0, pose: brotherDefensePose(x - 1.35, z - 1.45, x, z, 'ready') },
          { t: 2.6, pose: brotherDefensePose(x - 1.35, z - 1.45, x, z, 'ready') },
          { t: dur, pose: brotherDefensePose(x - 1.35, z - 1.45, x, z, 'ready') },
        ]
      : undefined,
    ballSegments: [
      { kind: 'hold', from: 0.0, to: 0.25, actor: 'player', hand: 'rhPalm' },
      { kind: 'dribble', from: 0.25, to: 0.66, actor: 'player', fromHand: 'rh', toHand: 'rh', floor: [rBounce[0], rBounce[2]], impactFrac: 0.42 },
      { kind: 'hold', from: 0.66, to: 0.90, actor: 'player', hand: 'rhPalm' },
      { kind: 'dribble', from: 0.90, to: 1.50, actor: 'player', fromHand: 'rh', toHand: 'rh', floor: [rBounce[0], rBounce[2]], impactFrac: 0.34 },
      { kind: 'hold', from: 1.50, to: 2.48, actor: 'player', hand: 'rhPalm' }, // Float hang!
      { kind: 'dribble', from: 2.48, to: 2.98, actor: 'player', fromHand: 'rh', toHand: 'lh', floor: [cBounce[0], cBounce[2]], impactFrac: 0.46 },
      { kind: 'hold', from: 2.98, to: 3.22, actor: 'player', hand: 'lhPalm' },
      { kind: 'dribble', from: 3.22, to: 3.68, actor: 'player', fromHand: 'lh', toHand: 'lh', floor: [lBounce[0], lBounce[2]], impactFrac: 0.42 },
      { kind: 'hold', from: 3.68, to: 3.92, actor: 'player', hand: 'lhPalm' },
      { kind: 'dribble', from: 3.92, to: 4.54, actor: 'player', fromHand: 'lh', toHand: 'lh', floor: [lBounce[0], lBounce[2]], impactFrac: 0.34 },
      { kind: 'hold', from: 4.54, to: dur, actor: 'player', hand: 'lhPalm' },
    ],
    camKeys: [
      { t: 0.0, pos: [x + 2.8, 1.85, z + 3.0], target: [x, 0.95, z], fov: 42, angleLabel: 'Front-Right Handle View' },
      { t: 2.7, pos: [x + 1.8, 1.65, z + 3.5], target: [x, 0.95, z], fov: 42, angleLabel: 'Float Height & Eyes Up' },
    ],
    focusCenter: [x, z],
  };
}

/**
 * Reusable Left-Handed Catch-and-Shoot 3PT builder (all 5 FIBA 3PT spots).
 * Holds balanced lefty gooseneck follow-through cleanly at loop end (no weird backward sliding!).
 */
function buildSpotThreeRead(opts: {
  id: string;
  title: string;
  spot: [number, number];
  startInside: [number, number];
  partnerPassFrom: [number, number];
  partnerContestTo?: [number, number];
  partnerMode: TrainingPartnerMode;
  captionSolo: string;
  captionPartner: string;
  camSetup: CamKey;
  camRelease: CamKey;
  extraSpots?: [number, number][];
}): DrillReadSpec {
  const [sx, sz] = opts.spot;
  const [ix, iz] = opts.startInside;
  const [px, pz] = opts.partnerPassFrom;
  const shootYaw = faceYaw(sx, sz, 0, 0);
  const isPartner = opts.partnerMode === 'partner';
  const duration = 4.6;

  const bounceMid: [number, number] = [(ix + sx) * 0.56, (iz + sz) * 0.56];
  const playerKeys: PoseKey[] = isPartner
    ? [
        {
          t: 0.0,
          pose: athleticPose(
            { x: sx, z: sz, yaw: shootYaw, y: 0.84, w: 0.23, lf: 0.10, rf: -0.05, lean: 14 },
            { lh: { r: [0.30, -0.08, 0.08] }, rh: { r: [0.30, -0.08, -0.08] } },
          ),
          label: 'Feet behind 3PT · knees loaded',
        },
        {
          t: 1.0,
          pose: leftyPocketPose(sx, sz, shootYaw, true),
          ease: 'out',
          label: 'Catch in left shooting pocket',
        },
        {
          t: 1.48,
          pose: leftySetPointPose(sx, sz, shootYaw, 0.10),
          ease: 'inout',
          label: 'Left elbow under ball · rise as one',
        },
        {
          t: 1.84,
          pose: leftyReleasePose(sx, sz, shootYaw, 0.27),
          ease: 'out',
          label: 'High-arc left-hand release',
        },
        {
          t: 2.42,
          pose: leftyHoldFollowPose(sx, sz, shootYaw),
          ease: 'inout',
          label: 'Land balanced · hold gooseneck',
        },
        {
          t: duration,
          pose: leftyHoldFollowPose(sx, sz, shootYaw),
          label: 'Watch swish through net',
        },
      ]
    : [
        {
          t: 0.0,
          pose: athleticPose(
            { x: ix, z: iz, yaw: faceYaw(ix, iz, sx, sz), y: 0.86, w: 0.22, lean: 13 },
            { lh: { r: [0.28, -0.10, 0.08] }, rh: { r: [0.28, -0.10, -0.08] } },
          ),
          label: 'Self-toss with backspin to 3PT spot',
        },
        {
          t: 0.48,
          pose: athleticPose(
            { x: (ix + sx) * 0.42, z: (iz + sz) * 0.42, yaw: faceYaw(ix, iz, sx, sz), y: 0.87, lf: 0.22, rf: -0.16, ly: B.ankle, ry: B.ankle + 0.10 },
            { lh: { r: [0.34, 0.06, 0.08] }, rh: { r: [0.34, 0.06, -0.08] } },
          ),
          label: 'Step cleanly behind 3PT arc',
        },
        {
          t: 1.12,
          pose: leftyPocketPose(sx, sz, shootYaw, true),
          ease: 'out',
          label: 'Catch behind line · hips loaded',
        },
        {
          t: 1.58,
          pose: leftySetPointPose(sx, sz, shootYaw, 0.11),
          ease: 'inout',
          label: 'Left elbow under ball · 1-motion rise',
        },
        {
          t: 1.94,
          pose: leftyReleasePose(sx, sz, shootYaw, 0.27),
          ease: 'out',
          label: 'Clean left-hand release & high arc',
        },
        {
          t: 2.52,
          pose: leftyHoldFollowPose(sx, sz, shootYaw),
          ease: 'inout',
          label: 'Soft landing · hold follow-through',
        },
        {
          t: duration,
          pose: leftyHoldFollowPose(sx, sz, shootYaw),
          label: 'Swish · check balance',
        },
      ];

  const contestPos = opts.partnerContestTo ?? [
    px + (sx - px) * 0.62,
    pz + (sz - pz) * 0.62,
  ];
  const partnerKeys: PoseKey[] | undefined = isPartner
    ? [
        { t: 0.0, pose: brotherDefensePose(px, pz, sx, sz, 'passWindup') },
        { t: 0.34, pose: brotherDefensePose(px, pz, sx, sz, 'passRelease'), ease: 'out' },
        { t: 1.55, pose: brotherDefensePose(contestPos[0], contestPos[1], sx, sz, 'contest'), ease: 'inout' },
        { t: 2.45, pose: brotherDefensePose(contestPos[0], contestPos[1], sx, sz, 'contest') },
        { t: 3.65, pose: brotherDefensePose(0.45, 0.85, 0, 0, 'passWindup'), ease: 'inout' },
        { t: duration, pose: brotherDefensePose(0.45, 0.85, sx, sz, 'passWindup') },
      ]
    : undefined;

  const ballSegments: BallSegment[] = isPartner
    ? [
        { kind: 'hold', from: 0.0, to: 0.34, actor: 'partner', hand: 'both' },
        {
          kind: 'pass',
          from: 0.34,
          to: 1.0,
          fromActor: 'partner',
          fromHand: 'rh',
          toActor: 'player',
          toHand: 'both',
          arcLift: 0.28,
        },
        { kind: 'hold', from: 1.0, to: 1.54, actor: 'player', hand: 'both' },
        { kind: 'hold', from: 1.54, to: 1.84, actor: 'player', hand: 'lh' },
        {
          kind: 'shot',
          from: 1.84,
          to: 4.10,
          actor: 'player',
          fromHand: 'lh',
          rimFrac: 0.66,
          catchByPartner: true,
        },
        { kind: 'hold', from: 4.10, to: duration, actor: 'partner', hand: 'both' },
      ]
    : [
        { kind: 'hold', from: 0.0, to: 0.28, actor: 'player', hand: 'both' },
        {
          kind: 'pass',
          from: 0.28,
          to: 1.12,
          fromActor: 'player',
          fromHand: 'both',
          toActor: 'player',
          toHand: 'both',
          bounceFloor: bounceMid,
        },
        { kind: 'hold', from: 1.12, to: 1.64, actor: 'player', hand: 'both' },
        { kind: 'hold', from: 1.64, to: 1.94, actor: 'player', hand: 'lh' },
        {
          kind: 'shot',
          from: 1.94,
          to: duration,
          actor: 'player',
          fromHand: 'lh',
          rimFrac: 0.62,
          dropFloor: [sx * 0.12, Math.max(0.45, sz * 0.14)],
        },
      ];

  return {
    id: opts.id,
    title: opts.title,
    duration,
    caption: isPartner ? opts.captionPartner : opts.captionSolo,
    guides: {
      startSpot: [sx, sz],
      extraSpots: opts.extraSpots,
      path: isPartner ? undefined : [opts.startInside, opts.spot],
      twoFootStops: [{ x: sx, z: sz, yawDeg: shootYaw }],
    },
    playerKeys,
    partnerKeys,
    ballSegments,
    camKeys: [opts.camSetup, opts.camRelease],
    focusCenter: [sx * 0.5, sz * 0.55],
  };
}

/**
 * Reusable Realistic Downhill Attack -> Two-Foot Stop -> Left/Right Glass Layup builder.
 * - Uses crisp alternating running/dribbling footfalls (zero skating!).
 * - Keeps the director camera strictly on the SAME side of the action (never crosses 180° line!).
 * - Holds the soft 2-foot landing at loop end while the ball drops & bounces cleanly.
 */
function buildFinishingRead(opts: {
  id: string;
  title: string;
  side: 1 | -1; // +1 = Right side drive & right-hand finish; -1 = Left side drive & left-hand finish
  style: 'pace' | 'hesi' | 'insideOut' | 'stride' | 'jumpstopFake' | 'prohop' | 'bump';
  partnerMode: TrainingPartnerMode;
  captionSolo: string;
  captionPartner: string;
}): DrillReadSpec {
  const s = opts.side;
  const finishHand: 'rh' | 'lh' = s === 1 ? 'rh' : 'lh';
  const handName = s === 1 ? 'right' : 'left';
  const isPartner = opts.partnerMode === 'partner';

  const startX =
    opts.style === 'hesi' || opts.style === 'insideOut'
      ? s * 3.1
      : opts.style === 'prohop' || opts.style === 'bump'
        ? s * 3.4
        : s * 4.7;
  const startZ =
    opts.style === 'hesi' || opts.style === 'insideOut'
      ? 6.4
      : opts.style === 'prohop' || opts.style === 'bump'
        ? 5.5
        : 5.0;

  const midX =
    opts.style === 'hesi' || opts.style === 'insideOut'
      ? s * 2.5
      : opts.style === 'prohop' || opts.style === 'bump'
        ? s * 1.9
        : s * 3.35;
  const midZ =
    opts.style === 'hesi' || opts.style === 'insideOut'
      ? 4.75
      : opts.style === 'prohop' || opts.style === 'bump'
        ? 3.45
        : 3.45;

  const burstX = opts.style === 'prohop' || opts.style === 'bump' ? s * 1.1 : s * 2.1;
  const burstZ = 2.15;

  // Two-foot gather spot strictly OUTSIDE FIBA restricted-area arc (r = 1.25 m)
  const stopX = opts.style === 'prohop' ? s * 1.52 : opts.style === 'bump' ? s * 1.15 : s * 1.32;
  const stopZ = opts.style === 'prohop' ? 1.10 : opts.style === 'bump' ? 1.25 : 1.18;

  const finishX = opts.style === 'jumpstopFake' ? s * 0.78 : s * 0.90;
  const finishZ = opts.style === 'jumpstopFake' ? 0.54 : 0.64;

  const driveYaw = faceYaw(startX, startZ, stopX, stopZ);
  const rimYaw = faceYaw(stopX, stopZ, 0, 0);
  const bankPt: [number, number] = [s * 0.25, 3.35];

  const isFake = opts.style === 'jumpstopFake';
  const duration = isFake ? 5.6 : 4.8;

  const playerKeys: PoseKey[] = [];
  const ballSegments: BallSegment[] = [];

  const h = finishHand;
  const palm: 'lhPalm' | 'rhPalm' = h === 'lh' ? 'lhPalm' : 'rhPalm';
  const sideOffset = (px: number, pz: number, yaw: number): [number, number] => {
    const pt = footAt(px, pz, yaw, 0.34, s * 0.34);
    return [pt[0], pt[2]];
  };

  if (opts.style === 'pace') {
    // 50% slow jog -> drop hips & 2 hard 100% burst dribbles -> simultaneous 2-foot jump stop -> high glass finish
    playerKeys.push(
      { t: 0.0, pose: dribblePose(startX, startZ, driveYaw, h, 'receive', { low: false, stride: 0.55 }), label: '50% slow walk-up jog' },
      { t: 0.45, pose: dribblePose(startX - s * 0.4, startZ - 0.45, driveYaw, h, 'push', { low: false, stride: -0.55 }), label: 'Controlled pace · eyes up' },
      { t: 0.92, pose: dribblePose(midX, midZ, driveYaw, h, 'receive', { low: true, stride: 0.8, lean: 30 }), ease: 'in', label: 'Drop hips · burst 100%!' },
      { t: 1.28, pose: dribblePose((midX + burstX) * 0.55, (midZ + burstZ) * 0.55, driveYaw, h, 'push', { low: true, stride: -0.9, lean: 32 }), ease: 'linear', label: 'Hard burst dribble 1' },
      { t: 1.62, pose: dribblePose((midX + burstX) * 0.25 + burstX * 0.75, (midZ + burstZ) * 0.25 + burstZ * 0.75, driveYaw, h, 'receive', { low: true, stride: 0.85, lean: 31 }), ease: 'linear', label: 'Drive downhill' },
      { t: 1.92, pose: dribblePose(burstX, burstZ, driveYaw, h, 'push', { low: true, stride: -0.9, lean: 32 }), ease: 'linear', label: 'Hard burst dribble 2' },
      { t: 2.42, pose: twoFootGatherPose(stopX, stopZ, rimYaw, { deep: true }), ease: 'out', label: 'Slam brakes · 2-foot jump stop!' },
      { t: 2.78, pose: twoFootGatherPose(stopX, stopZ, rimYaw, { deep: true }), label: 'Load hips & chin ball' },
      { t: 3.22, pose: twoFootFinishPose(finishX, finishZ, rimYaw, h, 0.46), ease: 'out', label: `Explode off 2 feet · ${handName} glass` },
      { t: 3.78, pose: twoFootGatherPose(finishX - s * 0.08, finishZ - 0.10, rimYaw, { deep: true }), ease: 'in', label: 'Soft 2-foot landing' },
      { t: duration, pose: twoFootGatherPose(finishX - s * 0.08, finishZ - 0.10, rimYaw, { deep: false }), label: 'Balanced finish' },
    );

    ballSegments.push(
      { kind: 'hold', from: 0.0, to: 0.42, actor: 'player', hand: palm },
      { kind: 'dribble', from: 0.42, to: 0.92, actor: 'player', fromHand: h, toHand: h, floor: sideOffset(midX + s * 0.2, midZ + 0.25, driveYaw) },
      { kind: 'dribble', from: 0.92, to: 1.62, actor: 'player', fromHand: h, toHand: h, floor: sideOffset((midX + burstX) * 0.5, (midZ + burstZ) * 0.5, driveYaw) },
      { kind: 'dribble', from: 1.62, to: 2.26, actor: 'player', fromHand: h, toHand: h, floor: sideOffset(burstX - s * 0.15, burstZ - 0.25, driveYaw) },
      { kind: 'hold', from: 2.26, to: 2.98, actor: 'player', hand: 'both' },
      { kind: 'hold', from: 2.98, to: 3.22, actor: 'player', hand: h },
      { kind: 'shot', from: 3.22, to: duration, actor: 'player', fromHand: h, bankPoint: bankPt, rimFrac: 0.52, dropFloor: [0, 0.4] },
    );
  } else if (opts.style === 'hesi' || opts.style === 'insideOut') {
    const isIO = opts.style === 'insideOut';
    playerKeys.push(
      { t: 0.0, pose: dribblePose(startX, startZ, driveYaw, h, 'push', { low: false, stride: 0.45 }), label: 'Approach from top/wing' },
      {
        t: 0.62,
        pose: dribblePose(midX, midZ, faceYaw(midX, midZ, 0, 0), h, isIO ? 'receive' : 'float', {
          low: isIO,
          stride: -0.25,
          twist: s * (isIO ? 28 : 16),
          lean: isIO ? 22 : 10,
          handCross: isIO ? -s * 0.34 : 0, // Wide inside-out fake across the middle!
        }),
        ease: 'out',
        label: isIO ? 'Wide inside-out fake middle!' : 'Float hesi · eyes up (hang ball)',
      },
      {
        t: 1.18,
        pose: dribblePose(midX - s * 0.12, midZ - 0.12, faceYaw(midX, midZ, 0, 0), h, isIO ? 'push' : 'float', {
          low: isIO,
          stride: 0.35,
          twist: s * (isIO ? -12 : 18),
          lean: isIO ? 28 : 9,
          handCross: isIO ? s * 0.16 : 0, // Snaps wide back outside!
        }),
        label: isIO ? 'Snap ball wide outside!' : 'Freeze defender · no carry',
      },
      {
        t: 1.66,
        pose: dribblePose(burstX, burstZ, driveYaw, h, 'push', {
          low: true,
          stride: -0.9,
          lean: 32,
          bend: -s * 10, // Drop inside shoulder past defender's hip!
        }),
        ease: 'in',
        label: 'Drop inside shoulder · burst past hip!',
      },
      {
        t: 2.02,
        pose: dribblePose((burstX + stopX) * 0.5, (burstZ + stopZ) * 0.5, rimYaw, h, 'receive', { low: true, stride: 0.85, lean: 28 }),
        ease: 'linear',
        label: 'Attack paint lane',
      },
      { t: 2.42, pose: twoFootGatherPose(stopX, stopZ, rimYaw, { deep: true }), ease: 'out', label: 'Balanced 2-foot gather' },
      { t: 2.78, pose: twoFootGatherPose(stopX, stopZ, rimYaw, { deep: true }), label: 'Load both legs (zero 1-foot takeoff)' },
      { t: 3.22, pose: twoFootFinishPose(finishX, finishZ, rimYaw, h, 0.46), ease: 'out', label: `2-foot finish · ${handName} glass` },
      { t: 3.78, pose: twoFootGatherPose(finishX - s * 0.08, finishZ - 0.10, rimYaw, { deep: true }), ease: 'in', label: 'Soft 2-foot landing' },
      { t: duration, pose: twoFootGatherPose(finishX - s * 0.08, finishZ - 0.10, rimYaw, { deep: false }), label: 'Balanced finish' },
    );

    const ioCrossFloor = footAt(midX, midZ, faceYaw(midX, midZ, 0, 0), 0.36, -s * 0.10);
    ballSegments.push(
      { kind: 'dribble', from: 0.0, to: 0.62, actor: 'player', fromHand: h, toHand: h, floor: sideOffset(midX + s * 0.2, midZ + 0.35, driveYaw), impactFrac: 0.38 },
      ...(isIO
        ? [
            { kind: 'dribble' as const, from: 0.62, to: 1.24, actor: 'player' as const, fromHand: h, toHand: h, floor: [ioCrossFloor[0], ioCrossFloor[2]] as [number, number], impactFrac: 0.45 },
          ]
        : [{ kind: 'hold' as const, from: 0.62, to: 1.24, actor: 'player' as const, hand: palm }]),
      { kind: 'dribble', from: 1.24, to: 1.88, actor: 'player', fromHand: h, toHand: h, floor: sideOffset(burstX + s * 0.15, burstZ + 0.2, driveYaw) },
      { kind: 'dribble', from: 1.88, to: 2.30, actor: 'player', fromHand: h, toHand: h, floor: sideOffset((burstX + stopX) * 0.5, (burstZ + stopZ) * 0.5, rimYaw) },
      { kind: 'hold', from: 2.30, to: 2.98, actor: 'player', hand: 'both' },
      { kind: 'hold', from: 2.98, to: 3.22, actor: 'player', hand: h },
      { kind: 'shot', from: 3.22, to: duration, actor: 'player', fromHand: h, bankPoint: bankPt, rimFrac: 0.52, dropFloor: [0, 0.4] },
    );
  } else if (opts.style === 'stride') {
    const step1Pose = athleticPose(
      {
        x: stopX + s * 0.35,
        z: stopZ + 0.38,
        yaw: rimYaw,
        y: 0.79,
        w: 0.24,
        lf: s === 1 ? 0.24 : -0.26,
        rf: s === 1 ? -0.26 : 0.24,
        ly: s === 1 ? B.ankle : B.ankle + 0.15,
        ry: s === 1 ? B.ankle + 0.15 : B.ankle,
        lean: 24,
      },
      { lh: { r: [0.27, -0.08, 0.08] }, rh: { r: [0.27, -0.08, -0.08] } },
    );
    playerKeys.push(
      { t: 0.0, pose: dribblePose(startX, startZ, driveYaw, h, 'receive', { low: true, stride: 0.65 }), label: 'Attack downhill from wing' },
      { t: 0.55, pose: dribblePose((startX + midX) * 0.5, (startZ + midZ) * 0.5, driveYaw, h, 'push', { low: true, stride: -0.8, lean: 30 }), label: 'Push hard downhill' },
      { t: 1.05, pose: dribblePose(midX, midZ, driveYaw, h, 'receive', { low: true, stride: 0.85, lean: 30 }), label: 'Build speed toward lane' },
      { t: 1.55, pose: dribblePose(burstX, burstZ, driveYaw, h, 'push', { low: true, stride: -0.85, lean: 30 }), label: 'Approach restricted area arc' },
      { t: 2.08, pose: step1Pose, ease: 'out', label: `Stride stop 1 (${s === 1 ? 'left' : 'right'} foot plant)` },
      { t: 2.48, pose: twoFootGatherPose(stopX, stopZ, rimYaw, { deep: true }), ease: 'out', label: `Stride stop 2 (${s === 1 ? 'right' : 'left'} plant · hips low!)` },
      { t: 2.86, pose: twoFootGatherPose(stopX, stopZ, rimYaw, { deep: true }), label: 'Absorb speed in hips & glutes' },
      { t: 3.30, pose: twoFootFinishPose(finishX, finishZ, rimYaw, h, 0.48), ease: 'out', label: `Power 2-foot ${handName} glass finish` },
      { t: 3.88, pose: twoFootGatherPose(finishX - s * 0.06, finishZ - 0.1, rimYaw, { deep: true }), ease: 'in', label: 'Soft 2-foot landing' },
      { t: duration, pose: twoFootGatherPose(finishX - s * 0.06, finishZ - 0.1, rimYaw, { deep: false }), label: 'Balanced finish' },
    );

    ballSegments.push(
      { kind: 'dribble', from: 0.0, to: 0.82, actor: 'player', fromHand: h, toHand: h, floor: sideOffset(midX + s * 0.3, midZ + 0.35, driveYaw) },
      { kind: 'dribble', from: 0.82, to: 1.55, actor: 'player', fromHand: h, toHand: h, floor: sideOffset(burstX + s * 0.25, burstZ + 0.3, driveYaw) },
      { kind: 'dribble', from: 1.55, to: 2.06, actor: 'player', fromHand: h, toHand: h, floor: sideOffset(stopX + s * 0.45, stopZ + 0.5, driveYaw) },
      { kind: 'hold', from: 2.06, to: 3.06, actor: 'player', hand: 'both' },
      { kind: 'hold', from: 3.06, to: 3.30, actor: 'player', hand: h },
      { kind: 'shot', from: 3.30, to: duration, actor: 'player', fromHand: h, bankPoint: bankPt, rimFrac: 0.52, dropFloor: [0, 0.4] },
    );
  } else if (opts.style === 'jumpstopFake') {
    const pivotFootPos = footAt(stopX, stopZ, rimYaw, 0.05, s === 1 ? -0.26 : 0.26);
    const stepThruPose = athleticPose(
      {
        x: finishX,
        z: finishZ + 0.16,
        yaw: faceYaw(finishX, finishZ + 0.16, 0, 0),
        y: 0.77,
        w: 0.24,
        lean: 20,
      },
      { lh: { r: [0.28, 0.04, 0.08] }, rh: { r: [0.28, 0.04, -0.08] } },
    );
    if (s === 1) stepThruPose.la = pivotFootPos;
    else stepThruPose.ra = pivotFootPos;

    playerKeys.push(
      { t: 0.0, pose: dribblePose(startX, startZ, driveYaw, h, 'receive', { low: true, stride: 0.55 }), label: 'Drive into the lane' },
      { t: 0.62, pose: dribblePose(midX, midZ, driveYaw, h, 'push', { low: true, stride: -0.8, lean: 28 }), label: 'Attack middle' },
      { t: 1.18, pose: dribblePose(burstX, burstZ, driveYaw, h, 'push', { low: true, stride: 0.8, lean: 28 }), label: 'Gather dribble into stop' },
      { t: 1.72, pose: twoFootGatherPose(stopX, stopZ, rimYaw, { deep: true }), ease: 'out', label: 'Simultaneous 2-foot jump stop' },
      { t: 2.22, pose: pumpFakePose(stopX, stopZ, rimYaw), ease: 'out', label: 'Hold 1-second ball & eyes pump fake!' },
      { t: 3.08, pose: pumpFakePose(stopX, stopZ, rimYaw), label: 'Count "one-thousand" · freeze defender' },
      { t: 3.62, pose: stepThruPose, ease: 'inout', label: 'Keep pivot anchored · step through!' },
      { t: 4.10, pose: twoFootFinishPose(finishX, finishZ, faceYaw(finishX, finishZ, 0, 0), h, 0.44), ease: 'out', label: `Smooth ${handName}-side glass finish` },
      { t: 4.68, pose: twoFootGatherPose(finishX - s * 0.08, finishZ - 0.10, rimYaw, { deep: true }), ease: 'in', label: 'Soft balanced landing' },
      { t: duration, pose: twoFootGatherPose(finishX - s * 0.08, finishZ - 0.10, rimYaw, { deep: false }), label: 'Balanced finish' },
    );

    ballSegments.push(
      { kind: 'dribble', from: 0.0, to: 0.82, actor: 'player', fromHand: h, toHand: h, floor: sideOffset(midX + s * 0.15, midZ + 0.15, driveYaw) },
      { kind: 'dribble', from: 0.82, to: 1.62, actor: 'player', fromHand: h, toHand: h, floor: sideOffset(burstX - s * 0.05, burstZ - 0.2, driveYaw) },
      { kind: 'hold', from: 1.62, to: 3.86, actor: 'player', hand: 'both' },
      { kind: 'hold', from: 3.86, to: 4.10, actor: 'player', hand: h },
      { kind: 'shot', from: 4.10, to: duration, actor: 'player', fromHand: h, bankPoint: bankPt, rimFrac: 0.52, dropFloor: [0, 0.4] },
    );
  } else {
    // Pro Hop (`prohop`) OR Shoulder-Veer Bump (`bump`) -> 2-Foot Finish
    const isBump = opts.style === 'bump';
    const midActionPose = isBump
      ? twoFootGatherPose(burstX - s * 0.18, burstZ - 0.35, rimYaw, {
          deep: true,
          bend: -s * 14, // Lean inside shoulder into bump!
          twist: s * 16,
        })
      : {
          p: [s * 1.40, PH + 0.21, 1.66] as [number, number, number],
          yaw: rimYaw,
          lean: 14,
          bend: -s * 10,
          la: footAt(s * 1.40, 1.66, rimYaw, 0.06, -0.24, B.ankle + 0.18),
          ra: footAt(s * 1.40, 1.66, rimYaw, 0.06, 0.24, B.ankle + 0.18),
          lft: 22,
          rft: 22,
          lh: { r: [0.27, -0.06, 0.08] as [number, number, number] },
          rh: { r: [0.27, -0.06, -0.08] as [number, number, number] },
        };

    playerKeys.push(
      { t: 0.0, pose: dribblePose(startX, startZ, faceYaw(startX, startZ, s * 0.8, 2.2), h, 'receive', { low: true, stride: 0.5 }), label: 'Drive middle toward lane' },
      { t: 0.62, pose: dribblePose((startX + midX) * 0.5, (startZ + midZ) * 0.5, faceYaw(midX, midZ, s * 0.7, 2.0), h, 'push', { low: true, stride: -0.8, lean: 28 }), label: 'Attack lane seam' },
      { t: 1.15, pose: dribblePose(midX, midZ, faceYaw(midX, midZ, s * 0.7, 2.0), h, 'receive', { low: true, stride: 0.8, lean: 28 }), label: isBump ? 'Angle into defender hip' : 'Read lane obstacle' },
      { t: 1.62, pose: dribblePose(burstX, burstZ, rimYaw, h, 'push', { low: true, stride: -0.75, lean: 28 }), label: isBump ? 'Gather tight to chest' : 'Gather at obstacle' },
      { t: 2.08, pose: midActionPose, ease: 'out', label: isBump ? 'Initiate inside-shoulder veer bump!' : 'Lateral pro hop into space!' },
      { t: 2.52, pose: twoFootGatherPose(stopX, stopZ, rimYaw, { deep: true }), ease: 'out', label: 'Land wide & balanced on 2 feet' },
      { t: 2.88, pose: twoFootGatherPose(stopX, stopZ, rimYaw, { deep: true }), label: 'Square shoulders (no fading away)' },
      { t: 3.32, pose: twoFootFinishPose(finishX, finishZ, rimYaw, h, 0.46), ease: 'out', label: `Explode off 2 feet · ${handName} glass` },
      { t: 3.88, pose: twoFootGatherPose(finishX - s * 0.06, finishZ - 0.10, rimYaw, { deep: true }), ease: 'in', label: 'Soft 2-foot landing' },
      { t: duration, pose: twoFootGatherPose(finishX - s * 0.06, finishZ - 0.10, rimYaw, { deep: false }), label: 'Balanced finish' },
    );

    ballSegments.push(
      { kind: 'dribble', from: 0.0, to: 0.88, actor: 'player', fromHand: h, toHand: h, floor: sideOffset(midX + s * 0.15, midZ + 0.2, driveYaw) },
      { kind: 'dribble', from: 0.88, to: 1.68, actor: 'player', fromHand: h, toHand: h, floor: sideOffset(burstX - s * 0.05, burstZ - 0.15, rimYaw) },
      { kind: 'hold', from: 1.68, to: 3.08, actor: 'player', hand: 'both' },
      { kind: 'hold', from: 3.08, to: 3.32, actor: 'player', hand: h },
      { kind: 'shot', from: 3.32, to: duration, actor: 'player', fromHand: h, bankPoint: bankPt, rimFrac: 0.52, dropFloor: [0, 0.4] },
    );
  }

  // Brother (Partner mode): clean defensive hip/help-side/fly-by spacing — NEVER crosses Aljim & holds finish!
  let partnerKeys: PoseKey[] | undefined;
  if (isPartner) {
    if (opts.style === 'pace' || opts.style === 'hesi' || opts.style === 'insideOut') {
      const d0x = startX - s * 1.25;
      const d0z = startZ - 1.20;
      const d1x = midX - s * 1.15;
      const d1z = midZ - 1.00;
      const d2x = stopX - s * 1.15;
      const d2z = stopZ + 0.05;
      partnerKeys = [
        { t: 0.0, pose: brotherDefensePose(d0x, d0z, startX, startZ, 'ready') },
        {
          t: 1.20,
          pose: brotherDefensePose(
            opts.style === 'hesi' || opts.style === 'insideOut' ? d1x - s * 0.30 : d1x,
            d1z,
            midX,
            midZ,
            'ready',
          ),
        },
        { t: 2.45, pose: brotherDefensePose(d2x, d2z, stopX, stopZ, 'contest'), ease: 'inout' },
        { t: 3.25, pose: brotherDefensePose(d2x - s * 0.15, Math.max(0.45, d2z - 0.30), finishX, finishZ, 'vertical') },
        { t: duration, pose: brotherDefensePose(d2x - s * 0.15, Math.max(0.45, d2z - 0.30), finishX, finishZ, 'ready') },
      ];
    } else if (opts.style === 'stride') {
      partnerKeys = [
        { t: 0.0, pose: brotherDefensePose(-s * 0.25, 0.95, startX, startZ, 'ready') },
        { t: 2.35, pose: brotherDefensePose(s * 0.06, 0.80, stopX, stopZ, 'vertical') },
        { t: 3.55, pose: brotherDefensePose(-s * 0.12, 0.68, finishX, finishZ, 'vertical') },
        { t: duration, pose: brotherDefensePose(-s * 0.12, 0.68, finishX, finishZ, 'ready') },
      ];
    } else if (opts.style === 'jumpstopFake') {
      partnerKeys = [
        { t: 0.0, pose: brotherDefensePose(-s * 0.55, 1.35, startX, startZ, 'ready') },
        { t: 1.72, pose: brotherDefensePose(s * 0.30, 0.95, stopX, stopZ, 'contest'), ease: 'inout' },
        { t: 2.52, pose: brotherDefensePose(s * 0.52, 1.92, stopX, stopZ, 'jumpContest'), ease: 'out' },
        { t: 3.25, pose: brotherDefensePose(s * 0.40, 2.35, stopX, stopZ, 'ready'), ease: 'in' },
        { t: duration, pose: brotherDefensePose(s * 0.28, 2.20, finishX, finishZ, 'ready') },
      ];
    } else {
      // Pro hop / bump: Brother meets on inside hip while Aljim creates separation outward
      partnerKeys = [
        { t: 0.0, pose: brotherDefensePose(s * 0.52, 2.45, startX, startZ, 'ready') },
        { t: 1.62, pose: brotherDefensePose(s * 0.25, 1.75, burstX, burstZ, 'ready') },
        { t: 2.55, pose: brotherDefensePose(s * 0.18, 1.38, stopX, stopZ, 'contest') },
        { t: 3.35, pose: brotherDefensePose(-s * 0.02, 0.95, finishX, finishZ, 'vertical') },
        { t: duration, pose: brotherDefensePose(-s * 0.02, 0.95, finishX, finishZ, 'ready') },
      ];
    }
  }

  // CALM, NON-FLIPPING DIRECTOR CAMERA: stays cleanly on the SAME side (`s`) of the court!
  // Gently glides from Wing Broadcast -> Closer Footwork & Rim View so orientation NEVER flips!
  const camKeys: CamKey[] = [
    {
      t: 0.0,
      pos: [s * 6.8, 4.3, 8.2],
      target: [s * 1.9, 1.25, 2.8],
      fov: 44,
      angleLabel: 'Wing Court Setup',
    },
    {
      t: isFake ? 1.65 : 1.85,
      pos: [s * 5.2, 2.15, 4.1],
      target: [stopX * 0.75, 1.15, stopZ + 0.15],
      fov: 42,
      angleLabel: isFake ? '2-Foot Stop & Fake' : '2-Foot Plant & Footwork',
    },
    {
      t: isFake ? 3.55 : 2.95,
      pos: [s * 4.4, 2.95, 3.6],
      target: [s * 0.25, 2.15, 0.3],
      fov: 44,
      angleLabel: 'Glass Finish & Landing',
    },
  ];

  return {
    id: opts.id,
    title: opts.title,
    duration,
    caption: isPartner ? opts.captionPartner : opts.captionSolo,
    guides: {
      startSpot: [startX, startZ],
      path: [
        [startX, startZ],
        [midX, midZ],
        [burstX, burstZ],
        [stopX, stopZ],
      ],
      twoFootStops: [{ x: stopX, z: stopZ, yawDeg: rimYaw }],
      cone: !isPartner && (opts.style === 'prohop' || opts.style === 'bump') ? [s * 0.55, 1.78] : undefined,
    },
    playerKeys,
    partnerKeys,
    ballSegments,
    camKeys,
    focusCenter: [s * 1.6, 2.4],
  };
}

/* ---------------- All 24 Aljim Workout Drills ---------------- */

const ALJIM_DRILL_FACTORIES: Record<string, DrillSpecFactory> = {
  /* ========== BLOCK 1: Warm-Up & 2-Foot Base ========== */
  'aljim-mikan-2ft': (partnerMode) => {
    const isPartner = partnerMode === 'partner';
    const dur = 4.6;
    const rx = 0.72;
    const lx = -0.72;
    const mz = 0.44;
    const mikanRead: DrillReadSpec = {
      id: 'mikan-2ft',
      title: 'Part 2 · 2-Foot Mikan (R ↔ L)',
      duration: dur,
      caption: isPartner
        ? 'With Brother contesting at the block: jump strictly off TWO feet every rep, finishing right hand on right block & left hand on left block.'
        : 'Alternate right & left blocks jumping strictly off TWO feet — keep the ball high above your shoulders.',
      guides: {
        twoFootStops: [
          { x: rx, z: mz, yawDeg: faceYaw(rx, mz, 0, 0) },
          { x: lx, z: mz, yawDeg: faceYaw(lx, mz, 0, 0) },
        ],
        path: [
          [rx, mz],
          [0, 0.58],
          [lx, mz],
        ],
      },
      playerKeys: [
        { t: 0.0, pose: twoFootGatherPose(rx, mz, faceYaw(rx, mz, 0, 0), { deep: true, ballHigh: true }), label: 'Load 2 feet (right block)' },
        { t: 0.48, pose: twoFootFinishPose(rx - 0.10, mz - 0.06, faceYaw(rx, mz, 0, 0), 'rh', 0.42), ease: 'out', label: '2-foot jump · right hand off glass' },
        { t: 1.12, pose: twoFootGatherPose(0.28, 0.52, 0, { deep: false, ballHigh: true }), ease: 'inout', label: 'Soft 2-foot catch · keep ball high' },
        { t: 1.85, pose: twoFootGatherPose(lx, mz, faceYaw(lx, mz, 0, 0), { deep: true, ballHigh: true }), ease: 'inout', label: 'Load 2 feet (left block)' },
        { t: 2.35, pose: twoFootFinishPose(lx + 0.10, mz - 0.06, faceYaw(lx, mz, 0, 0), 'lh', 0.42), ease: 'out', label: '2-foot jump · left hand off glass' },
        { t: 3.12, pose: twoFootGatherPose(-0.28, 0.52, 0, { deep: false, ballHigh: true }), ease: 'inout', label: 'Soft 2-foot landing · catch high' },
        { t: dur, pose: twoFootGatherPose(rx, mz, faceYaw(rx, mz, 0, 0), { deep: true, ballHigh: true }), label: 'Continuous 2-foot rhythm' },
      ],
      partnerKeys: isPartner
        ? [
            { t: 0.0, pose: brotherDefensePose(0.0, 1.55, rx, mz, 'contest') },
            { t: 1.15, pose: brotherDefensePose(0.0, 1.55, 0, 0.4, 'ready') },
            { t: 2.35, pose: brotherDefensePose(0.0, 1.55, lx, mz, 'contest') },
            { t: dur, pose: brotherDefensePose(0.0, 1.55, rx, mz, 'contest') },
          ]
        : undefined,
      ballSegments: [
        { kind: 'hold', from: 0.0, to: 0.48, actor: 'player', hand: 'rh' },
        { kind: 'shot', from: 0.48, to: 1.62, actor: 'player', fromHand: 'rh', bankPoint: [0.24, 3.34], rimFrac: 0.52, catchByPlayer: 'both' },
        { kind: 'hold', from: 1.62, to: 2.35, actor: 'player', hand: 'lh' },
        { kind: 'shot', from: 2.35, to: 3.58, actor: 'player', fromHand: 'lh', bankPoint: [-0.24, 3.34], rimFrac: 0.52, catchByPlayer: 'both' },
        { kind: 'hold', from: 3.58, to: dur, actor: 'player', hand: 'both' },
      ],
      camKeys: [
        { t: 0.0, pos: [2.9, 2.75, 4.9], target: [0, 1.95, 0.15], fov: 44, angleLabel: 'Front Key View' },
        { t: 2.2, pos: [2.4, 2.35, 4.6], target: [0, 1.85, 0.2], fov: 44, angleLabel: '2-Foot Rhythm & Glass' },
      ],
      focusCenter: [0, 0.5],
    };

    return [buildSnapDownRead(partnerMode), mikanRead];
  },

  'aljim-mikan-rev-2ft': (partnerMode) => {
    const isPartner = partnerMode === 'partner';
    const dur = 4.8;
    const rx = 0.76;
    const lx = -0.76;
    const mz = -0.18;
    return [
      {
        id: 'mikan-rev-2ft',
        title: '2-Foot Reverse Mikan',
        duration: dur,
        caption: isPartner
          ? 'With Brother vertical under the rim: use the rim to shield the ball and explode strictly off TWO feet.'
          : 'Under the hoop facing out — shield with the rim and absorb every landing softly on TWO feet.',
        guides: {
          twoFootStops: [
            { x: rx, z: mz, yawDeg: 165 },
            { x: lx, z: mz, yawDeg: -165 },
          ],
          path: [
            [rx, mz],
            [0, 0.15],
            [lx, mz],
          ],
        },
        playerKeys: [
          { t: 0.0, pose: twoFootGatherPose(rx, mz, 155, { deep: true, ballHigh: true }), label: 'Load 2 feet under rim (right)' },
          { t: 0.55, pose: twoFootFinishPose(rx - 0.10, mz + 0.04, 155, 'rh', 0.42, true), ease: 'out', label: 'Reverse right finish off glass' },
          { t: 1.22, pose: twoFootGatherPose(0.25, 0.10, 180, { deep: false, ballHigh: true }), ease: 'inout', label: 'Soft 2-foot catch under rim' },
          { t: 1.98, pose: twoFootGatherPose(lx, mz, -155, { deep: true, ballHigh: true }), ease: 'inout', label: 'Load 2 feet under rim (left)' },
          { t: 2.52, pose: twoFootFinishPose(lx + 0.10, mz + 0.04, -155, 'lh', 0.42, true), ease: 'out', label: 'Reverse left finish (shield with rim)' },
          { t: 3.30, pose: twoFootGatherPose(-0.25, 0.10, 180, { deep: false, ballHigh: true }), ease: 'inout', label: 'Absorb landing on 2 feet' },
          { t: dur, pose: twoFootGatherPose(rx, mz, 155, { deep: true, ballHigh: true }), label: 'Continuous reverse rhythm' },
        ],
        partnerKeys: isPartner
          ? [
              { t: 0.0, pose: brotherDefensePose(0.0, 1.05, 0, -0.2, 'vertical') },
              { t: dur, pose: brotherDefensePose(0.0, 1.05, 0, -0.2, 'vertical') },
            ]
          : undefined,
        ballSegments: [
          { kind: 'hold', from: 0.0, to: 0.55, actor: 'player', hand: 'rh' },
          { kind: 'shot', from: 0.55, to: 1.72, actor: 'player', fromHand: 'rh', bankPoint: [0.26, 3.32], rimFrac: 0.52, catchByPlayer: 'both' },
          { kind: 'hold', from: 1.72, to: 2.52, actor: 'player', hand: 'lh' },
          { kind: 'shot', from: 2.52, to: 3.78, actor: 'player', fromHand: 'lh', bankPoint: [-0.26, 3.32], rimFrac: 0.52, catchByPlayer: 'both' },
          { kind: 'hold', from: 3.78, to: dur, actor: 'player', hand: 'both' },
        ],
        camKeys: [
          { t: 0.0, pos: [3.4, 2.35, 3.8], target: [0, 1.95, -0.1], fov: 44, angleLabel: 'Under-Rim Angle' },
          { t: 2.4, pos: [2.8, 2.8, 4.4], target: [0, 2.15, -0.1], fov: 44, angleLabel: 'Rim Protection & Glass' },
        ],
        focusCenter: [0, 0.2],
      },
    ];
  },

  /* ========== BLOCK 2: Form & Range Ladder ========== */
  'aljim-form-shooting': (partnerMode) => {
    const isPartner = partnerMode === 'partner';
    const sz = 1.45; // 4.7 ft straight in front of rim

    const makeFormStep = (opts: {
      id: string;
      title: string;
      oneHand: boolean;
      pauseHold: boolean;
      caption: string;
    }): DrillReadSpec => {
      const dur = opts.pauseHold ? 4.8 : 4.2;
      const setT = opts.pauseHold ? 0.78 : 0.72;
      const relT = opts.pauseHold ? 1.85 : 1.15;
      return {
        id: opts.id,
        title: opts.title,
        duration: dur,
        caption: opts.caption,
        guides: {
          startSpot: [0, sz],
          twoFootStops: [{ x: 0, z: sz, yawDeg: 0 }],
        },
        playerKeys: [
          { t: 0.0, pose: leftyPocketPose(0, sz, 0, true, opts.oneHand), label: '4 ft front of rim · load hips' },
          { t: setT, pose: leftySetPointPose(0, sz, 0, 0.02, opts.oneHand), ease: 'inout', label: opts.pauseHold ? 'Pause at set point · 90° left elbow' : 'Hips & ball rise as one' },
          ...(opts.pauseHold
            ? [{ t: 1.52, pose: leftySetPointPose(0, sz, 0, 0.03, opts.oneHand), label: 'Check elbow straight to rim' }]
            : []),
          { t: relT, pose: leftyReleasePose(0, sz, 0, 0.08, opts.oneHand), ease: 'out', label: 'High-arc left-hand release' },
          { t: relT + 0.55, pose: leftyHoldFollowPose(0, sz, 0, opts.oneHand), ease: 'inout', label: 'Hold gooseneck until swish' },
          { t: dur, pose: leftyHoldFollowPose(0, sz, 0, opts.oneHand), label: 'Clean swish' },
        ],
        partnerKeys: isPartner
          ? [
              { t: 0.0, pose: brotherDefensePose(1.35, 0.50, 0, sz, 'passRelease') },
              { t: relT, pose: brotherDefensePose(0.55, 0.45, 0, 0, 'ready') },
              { t: dur - 0.65, pose: brotherDefensePose(0.55, 0.48, 0, sz, 'passWindup') },
              { t: dur, pose: brotherDefensePose(0.65, 0.52, 0, sz, 'passRelease') },
            ]
          : undefined,
        ballSegments: [
          { kind: 'hold', from: 0.0, to: relT, actor: 'player', hand: opts.oneHand ? 'lh' : 'both' },
          {
            kind: 'shot',
            from: relT,
            to: dur - (isPartner ? 0.55 : 0),
            actor: 'player',
            fromHand: 'lh',
            arcPeakY: 4.18,
            rimFrac: 0.60,
            catchByPartner: isPartner,
            dropFloor: [0, 0.6],
          },
          ...(isPartner
            ? [{ kind: 'hold' as const, from: dur - 0.55, to: dur, actor: 'partner' as const, hand: 'both' as const }]
            : []),
        ],
        camKeys: [
          { t: 0.0, pos: [-3.3, 2.05, 2.75], target: [0, 1.75, 0.85], fov: 42, angleLabel: 'Left Shooting Side' },
          { t: relT, pos: [-3.1, 2.75, 3.45], target: [0, 2.35, 0.45], fov: 44, angleLabel: 'High Arc & Gooseneck' },
        ],
        focusCenter: [0, 1.1],
      };
    };

    return [
      makeFormStep({
        id: 'form-1hand',
        title: '1. One-Hand (10 makes)',
        oneHand: true,
        pauseHold: false,
        caption: '10 one-hand makes: right arm relaxed at side — feel pure left-hand balance, elbow under ball, high soft arc.',
      }),
      makeFormStep({
        id: 'form-guide',
        title: '2. Guide Hand (10 makes)',
        oneHand: false,
        pauseHold: false,
        caption: '10 guide-hand makes: right hand rests flat on the side of the ball and peels off cleanly (zero thumb flick).',
      }),
      makeFormStep({
        id: 'form-pause',
        title: '3. Pause Set Point (5 makes)',
        oneHand: false,
        pauseHold: true,
        caption: '5 pause-at-set-point makes: pause above your left brow to verify 90° elbow alignment, then extend high.',
      }),
    ];
  },

  'aljim-range-ladder': (partnerMode) => {
    const isPartner = partnerMode === 'partner';
    const ladderSpots: [number, number][] = [
      [0, 1.9],
      [0, 3.0],
      [0, 4.35],
      [0, 5.6],
      [0, 7.1],
    ];
    const makeRung = (id: string, title: string, z: number, airLift: number): DrillReadSpec => {
      const dur = 4.2;
      return {
        id,
        title,
        duration: dur,
        caption: isPartner
          ? `With Brother rebounding & feeding rapidly: 3 clean swishes at ${title} to step back 2 ft. Never push from chest.`
          : `Ladder rung ${title}: groove clean leg power into your left-handed release — stop climbing if you push from your chest.`,
        guides: {
          startSpot: [0, z],
          extraSpots: ladderSpots.filter((pt) => Math.abs(pt[1] - z) > 0.2),
          path: [
            [0, 1.9],
            [0, 7.1],
          ],
          twoFootStops: [{ x: 0, z, yawDeg: 0 }],
        },
        playerKeys: [
          { t: 0.0, pose: leftyPocketPose(0, z, 0, true), label: `${title} · load knees` },
          { t: 0.68, pose: leftySetPointPose(0, z, 0, airLift * 0.4), ease: 'inout', label: 'Hips & ball rise together' },
          { t: 1.08, pose: leftyReleasePose(0, z, 0, airLift), ease: 'out', label: 'Clean lefty release' },
          { t: 1.68, pose: leftyHoldFollowPose(0, z, 0), ease: 'inout', label: 'Land balanced · hold gooseneck' },
          { t: dur, pose: leftyHoldFollowPose(0, z, 0), label: 'Swish · 3 in a row to step back' },
        ],
        partnerKeys: isPartner
          ? [
              { t: 0.0, pose: brotherDefensePose(0.95, 0.55, 0, z, 'passRelease') },
              { t: 1.2, pose: brotherDefensePose(0.45, 0.50, 0, 0, 'ready') },
              { t: 3.35, pose: brotherDefensePose(0.45, 0.55, 0, z, 'passWindup') },
              { t: dur, pose: brotherDefensePose(0.50, 0.60, 0, z, 'passRelease') },
            ]
          : undefined,
        ballSegments: [
          { kind: 'hold', from: 0.0, to: 0.78, actor: 'player', hand: 'both' },
          { kind: 'hold', from: 0.78, to: 1.08, actor: 'player', hand: 'lh' },
          {
            kind: 'shot',
            from: 1.08,
            to: dur - (isPartner ? 0.5 : 0),
            actor: 'player',
            fromHand: 'lh',
            rimFrac: 0.64,
            catchByPartner: isPartner,
            dropFloor: [0, 0.6],
          },
          ...(isPartner
            ? [{ kind: 'hold' as const, from: dur - 0.5, to: dur, actor: 'partner' as const, hand: 'both' as const }]
            : []),
        ],
        camKeys: [
          { t: 0.0, pos: [-5.4, 3.0, z + 3.0], target: [0, 1.5, z * 0.55], fov: 44, angleLabel: `${title} · Left Side` },
          { t: 1.15, pos: [-4.6, 3.55, z * 0.55 + 2.6], target: [0, 2.35, z * 0.35], fov: 45, angleLabel: 'Lefty Arc & Swish' },
        ],
        focusCenter: [0, z * 0.55],
      };
    };
    return [
      makeRung('ladder-6ft', '6 ft (Paint)', 1.9, 0.10),
      makeRung('ladder-ft', '14 ft (FT Line)', 4.35, 0.20),
      makeRung('ladder-3pt', '3PT (Top of Key)', 7.1, 0.27),
    ];
  },

  /* ========== BLOCK 3: Handles & Pace Attacks ========== */
  'aljim-pace-stop-r': (partnerMode) => [
    buildStationaryHandlesRead(partnerMode),
    buildFinishingRead({
      id: 'pace-stop-r',
      title: 'Part 2 · Slow-to-Fast → Right Finish',
      side: 1,
      style: 'pace',
      partnerMode,
      captionSolo: 'Right wing 50% jog → drop hips & 100% 2-dribble burst → slam brakes onto 2 feet & finish strong right.',
      captionPartner: 'With Brother backpedaling at 60%: walk him up slow, drop inside shoulder past his hip, brake onto 2 feet.',
    }),
  ],

  'aljim-pace-stop-l': (partnerMode) => [
    buildFinishingRead({
      id: 'pace-stop-l',
      title: 'Slow-to-Fast → Left Finish',
      side: -1,
      style: 'pace',
      partnerMode,
      captionSolo: 'Left wing 50% pace → drop low & burst left for 2 hard dribbles → 2-foot jump stop & strong left finish.',
      captionPartner: 'With Brother shadowing left hip at 60%: shift gears cleanly, protect ball with off shoulder, gather on 2 feet.',
    }),
  ],

  'aljim-hesi-burst-r': (partnerMode) => [
    buildFinishingRead({
      id: 'hesi-burst-r',
      title: 'Option A · Float Hesi → Right',
      side: 1,
      style: 'hesi',
      partnerMode,
      captionSolo: 'Float hesitation (eyes up, ball hangs at hip without carrying) → drop inside shoulder → 2-foot right finish.',
      captionPartner: 'With Brother at 70% on-ball: freeze his stance with the float hesi, attack his top foot at an angle, finish off 2 feet.',
    }),
    buildFinishingRead({
      id: 'insideout-burst-r',
      title: 'Option B · Wide Inside-Out → Right',
      side: 1,
      style: 'insideOut',
      partnerMode,
      captionSolo: 'Sell a wide inside-out fake toward the middle, snap the ball back right, drop your shoulder & finish off 2 feet.',
      captionPartner: 'With Brother at 70%: shift his weight middle with the wide inside-out, burst wide right into a 2-foot finish.',
    }),
  ],

  'aljim-hesi-burst-l': (partnerMode) => [
    buildFinishingRead({
      id: 'hesi-burst-l',
      title: 'Option A · Float Hesi → Left',
      side: -1,
      style: 'hesi',
      partnerMode,
      captionSolo: 'Sell the float hesitation (eyes up, ball hangs) → burst wide left past lane line → balanced 2-foot left finish.',
      captionPartner: 'With Brother at 70%: freeze his stance on the float hesi, burst past his hip left, rise strictly off 2 feet.',
    }),
    buildFinishingRead({
      id: 'insideout-burst-l',
      title: 'Option B · Wide Inside-Out → Left',
      side: -1,
      style: 'insideOut',
      partnerMode,
      captionSolo: 'Wide inside-out fake toward the middle → snap ball left → burst wide past lane line into a 2-foot left finish.',
      captionPartner: 'With Brother at 70%: shift his weight middle on the inside-out, burst wide left & finish strictly off 2 feet.',
    }),
  ],

  /* ========== BLOCK 4: Two-Foot Finishing Lab ========== */
  'aljim-stride-stop-r': (partnerMode) => [
    buildFinishingRead({
      id: 'stride-stop-r',
      title: '1-2 Stride Stop (Right)',
      side: 1,
      style: 'stride',
      partnerMode,
      captionSolo: 'Drive downhill right → decelerate with Left-Right (1-2) plant just outside restricted area → power glass finish.',
      captionPartner: 'With Brother vertical in the paint: brake cleanly onto 1-2 feet outside the arc, absorb light contact, rise off 2 feet.',
    }),
  ],

  'aljim-stride-stop-l': (partnerMode) => [
    buildFinishingRead({
      id: 'stride-stop-l',
      title: '1-2 Stride Stop (Left)',
      side: -1,
      style: 'stride',
      partnerMode,
      captionSolo: 'Drive downhill left → clean Right-Left (1-2) plant outside restricted area → square shoulders & finish left.',
      captionPartner: 'With Brother playing vertical help defense: decelerate onto 2 feet instead of jumping off 1 foot, finish high off glass.',
    }),
  ],

  'aljim-jumpstop-fake-r': (partnerMode) => [
    buildFinishingRead({
      id: 'jumpstop-fake-r',
      title: 'Jump Stop + Fake (Right)',
      side: 1,
      style: 'jumpstopFake',
      partnerMode,
      captionSolo: 'Simultaneous 2-foot jump stop (wide base, ball chinned) → hold realistic 1s pump fake → pivot & step through right.',
      captionPartner: 'With Brother rotating over: land on 2 feet, send him flying with a patient 1s shot fake, step through calmly around him.',
    }),
  ],

  'aljim-jumpstop-fake-l': (partnerMode) => [
    buildFinishingRead({
      id: 'jumpstop-fake-l',
      title: 'Jump Stop + Fake (Left)',
      side: -1,
      style: 'jumpstopFake',
      partnerMode,
      captionSolo: 'Land on both feet together → hold 1-second ball-and-eyes shot fake → keep pivot anchored & step through left.',
      captionPartner: 'With Brother rotating from help side: land wide on 2 feet, freeze or fly him by on the fake, finish left on the step-through.',
    }),
  ],

  'aljim-prohop-bump-r': (partnerMode) => [
    buildFinishingRead({
      id: 'prohop-r',
      title: 'Option A · Lateral Pro Hop (Right)',
      side: 1,
      style: 'prohop',
      partnerMode,
      captionSolo: 'Drive middle-right at lane cone → gather into explosive lateral pro hop onto 2 feet away from obstacle → glass finish.',
      captionPartner: 'With Brother in the lane: gather & pro-hop laterally away from his chest into space, land on 2 feet & finish right.',
    }),
    buildFinishingRead({
      id: 'bump-r',
      title: 'Option B · Shoulder-Veer Bump (Right)',
      side: 1,
      style: 'bump',
      partnerMode,
      captionSolo: 'Alternate with shoulder-veer bump finishes: lean inside shoulder into space, land wide on 2 feet & finish strong right.',
      captionPartner: 'With Brother riding your hip: initiate shoulder-to-chest bump first to create space, land balanced on 2 feet & finish.',
    }),
  ],

  'aljim-prohop-bump-l': (partnerMode) => [
    buildFinishingRead({
      id: 'prohop-l',
      title: 'Option A · Lateral Pro Hop (Left)',
      side: -1,
      style: 'prohop',
      partnerMode,
      captionSolo: 'Drive middle-left toward cone → lateral pro hop onto both feet staying low & balanced → finish off left glass.',
      captionPartner: 'With Brother in the lane: gather & pro-hop laterally into space away from contact, land on 2 feet & finish left.',
    }),
    buildFinishingRead({
      id: 'bump-l',
      title: 'Option B · Shoulder-Veer Bump (Left)',
      side: -1,
      style: 'bump',
      partnerMode,
      captionSolo: 'Alternate with veer shoulder-bump finishes: initiate inside shoulder, land low on 2 feet & finish high off left glass.',
      captionPartner: 'With Brother applying controlled contact: bump first with inside shoulder, land wide on 2 feet without fading away.',
    }),
  ],

  /* ========== BLOCK 5: Mid-Range & 3PT Shooting ========== */
  'aljim-elbow-faceup': (partnerMode) => {
    const isPartner = partnerMode === 'partner';

    // Read A: Right Elbow Jab-Step Face-Up Lefty Jumper
    const rx = 2.45;
    const rz = 4.225;
    const rYaw = faceYaw(rx, rz, 0, 0);
    const jabPose = athleticPose(
      { x: rx, z: rz, yaw: rYaw, y: 0.79, w: 0.24, lf: 0.42, rf: -0.06, lean: 24, twist: 14 },
      { lh: { r: [0.33, -0.14, 0.08] }, rh: { r: [0.33, -0.14, -0.08] } },
    );
    const readA: DrillReadSpec = {
      id: 'elbow-jab',
      title: 'Right Elbow · Jab Jumper',
      duration: 4.6,
      caption: isPartner
        ? 'With Brother closing out short: sharp jab step creates space — square cleanly into a balanced lefty mid-range jumper.'
        : 'Right elbow: sell a crisp jab step (eyes rim), pull back on balance, and rise into a smooth left-handed jumper.',
      guides: {
        startSpot: [rx, rz],
        extraSpots: [[-2.45, 4.225]],
        twoFootStops: [{ x: rx, z: rz, yawDeg: rYaw }],
      },
      playerKeys: [
        { t: 0.0, pose: leftyPocketPose(rx, rz, rYaw, false), label: 'Triple-threat on right elbow' },
        { t: 0.68, pose: jabPose, ease: 'out', label: 'Sharp jab step (freeze defender)' },
        { t: 1.28, pose: leftyPocketPose(rx, rz, rYaw, true), ease: 'inout', label: 'Snap back · load hips' },
        { t: 1.72, pose: leftySetPointPose(rx, rz, rYaw, 0.14), ease: 'inout', label: 'Left elbow under ball · elevate' },
        { t: 2.08, pose: leftyReleasePose(rx, rz, rYaw, 0.27), ease: 'out', label: 'Lefty mid-range release' },
        { t: 2.66, pose: leftyHoldFollowPose(rx, rz, rYaw), ease: 'inout', label: 'Hold gooseneck follow-through' },
        { t: 4.6, pose: leftyHoldFollowPose(rx, rz, rYaw), label: 'Clean swish' },
      ],
      partnerKeys: isPartner
        ? [
            { t: 0.0, pose: brotherDefensePose(1.2, 2.3, rx, rz, 'passRelease') },
            { t: 0.78, pose: brotherDefensePose(1.5, 2.75, rx, rz, 'ready') },
            { t: 2.1, pose: brotherDefensePose(1.7, 3.05, rx, rz, 'contest') },
            { t: 3.85, pose: brotherDefensePose(0.5, 0.8, 0, 0, 'passWindup') },
            { t: 4.6, pose: brotherDefensePose(0.5, 0.8, rx, rz, 'passWindup') },
          ]
        : undefined,
      ballSegments: [
        { kind: 'hold', from: 0.0, to: 1.78, actor: 'player', hand: 'both' },
        { kind: 'hold', from: 1.78, to: 2.08, actor: 'player', hand: 'lh' },
        { kind: 'shot', from: 2.08, to: 4.25, actor: 'player', fromHand: 'lh', rimFrac: 0.62, catchByPartner: isPartner, dropFloor: [0.3, 0.5] },
        { kind: 'hold', from: 4.25, to: 4.6, actor: isPartner ? 'partner' : 'player', hand: 'both' },
      ],
      camKeys: [
        { t: 0.0, pos: [-1.4, 3.1, 7.6], target: [1.5, 1.4, 3.2], fov: 44, angleLabel: 'Right Elbow · Left Side' },
        { t: 1.8, pos: [-1.8, 3.3, 6.2], target: [0.8, 2.2, 1.4], fov: 45, angleLabel: 'Lefty Arc & Swish' },
      ],
      focusCenter: [1.5, 3.2],
    };

    // Read B: Left Elbow Shot-Fake -> 1-Dribble Pull-Up (balanced 1-2 stop)
    const lx = -2.45;
    const lz = 4.225;
    const pullX = -1.25;
    const pullZ = 3.10;
    const lYaw = faceYaw(lx, lz, 0, 0);
    const pullYaw = faceYaw(pullX, pullZ, 0, 0);
    const readB: DrillReadSpec = {
      id: 'elbow-pullup',
      title: 'Left Elbow · Fake + 1-Dribble Pull-Up',
      duration: 4.8,
      caption: isPartner
        ? 'With Brother closing out hard: shot fake, 1 hard dribble into space, transfer speed cleanly into a vertical lefty pull-up.'
        : 'Left elbow: sharp shot fake → 1 hard dribble middle → balanced 1-2 stop & vertical left-handed pull-up.',
      guides: {
        startSpot: [lx, lz],
        path: [
          [lx, lz],
          [pullX, pullZ],
        ],
        twoFootStops: [{ x: pullX, z: pullZ, yawDeg: pullYaw }],
      },
      playerKeys: [
        { t: 0.0, pose: leftyPocketPose(lx, lz, lYaw, false), label: 'Catch on left elbow' },
        { t: 0.62, pose: pumpFakePose(lx, lz, lYaw), ease: 'out', label: 'Sell sharp shot fake (eyes up)' },
        { t: 1.30, pose: dribblePose(-1.85, 3.66, faceYaw(lx, lz, pullX, pullZ), 'rh', 'push', { low: true, stride: 0.85 }), ease: 'in', label: '1 hard dribble past closeout' },
        { t: 1.95, pose: leftyPocketPose(pullX, pullZ, pullYaw, true), ease: 'out', label: 'Balanced 1-2 stop · hips loaded' },
        { t: 2.38, pose: leftySetPointPose(pullX, pullZ, pullYaw, 0.16), ease: 'inout', label: 'Transfer speed into vertical rise' },
        { t: 2.74, pose: leftyReleasePose(pullX, pullZ, pullYaw, 0.29), ease: 'out', label: 'Clean lefty pull-up release' },
        { t: 3.32, pose: leftyHoldFollowPose(pullX, pullZ, pullYaw), ease: 'inout', label: 'Soft balanced landing' },
        { t: 4.8, pose: leftyHoldFollowPose(pullX, pullZ, pullYaw), label: 'Hold follow-through' },
      ],
      partnerKeys: isPartner
        ? [
            { t: 0.0, pose: brotherDefensePose(-1.2, 2.5, lx, lz, 'passRelease') },
            { t: 0.78, pose: brotherDefensePose(-2.65, 3.15, lx, lz, 'jumpContest'), ease: 'out' },
            { t: 1.70, pose: brotherDefensePose(-3.45, 3.80, pullX, pullZ, 'ready') },
            { t: 2.78, pose: brotherDefensePose(-2.45, 3.05, pullX, pullZ, 'contest') },
            { t: 4.8, pose: brotherDefensePose(-2.45, 3.05, pullX, pullZ, 'ready') },
          ]
        : undefined,
      ballSegments: [
        { kind: 'hold', from: 0.0, to: 1.08, actor: 'player', hand: 'both' },
        { kind: 'dribble', from: 1.08, to: 1.88, actor: 'player', fromHand: 'rh', toHand: 'rh', floor: [-1.72, 3.55] },
        { kind: 'hold', from: 1.88, to: 2.44, actor: 'player', hand: 'both' },
        { kind: 'hold', from: 2.44, to: 2.74, actor: 'player', hand: 'lh' },
        { kind: 'shot', from: 2.74, to: 4.8, actor: 'player', fromHand: 'lh', rimFrac: 0.62, dropFloor: [0, 0.45] },
      ],
      camKeys: [
        { t: 0.0, pos: [-6.0, 3.5, 7.2], target: [-1.5, 1.35, 3.2], fov: 44, angleLabel: 'Left Elbow Setup' },
        { t: 1.8, pos: [-5.2, 2.8, 5.2], target: [-0.8, 1.95, 1.8], fov: 44, angleLabel: '1-2 Pull-Up & Arc' },
      ],
      focusCenter: [-1.4, 3.1],
    };

    return [readA, readB];
  },

  'aljim-3pt-lc': (partnerMode) => [
    buildSpotThreeRead({
      id: '3pt-lc',
      title: 'Left Corner 3PT',
      spot: [-6.95, 0.15],
      startInside: [-5.15, 0.55],
      partnerPassFrom: [-1.4, 1.8],
      partnerContestTo: [-5.1, 0.55],
      partnerMode,
      captionSolo: 'Left corner: self-toss with backspin from 2 steps inside arc, step cleanly behind corner line & shoot lefty.',
      captionPartner: 'With Brother firing kickout passes from the paint/wing: catch low with knees loaded behind corner line & shoot.',
      camSetup: { t: 0.0, pos: [-8.2, 3.6, 5.8], target: [-4.5, 1.4, 0.3], fov: 45, angleLabel: 'Corner 3PT Spacing' },
      camRelease: { t: 1.8, pos: [-6.4, 3.7, 6.2], target: [-2.0, 2.55, 0.1], fov: 46, angleLabel: 'Corner 3 Arc' },
    }),
  ],

  'aljim-3pt-lw': (partnerMode) => [
    buildSpotThreeRead({
      id: '3pt-lw',
      title: 'Left Wing 3PT',
      spot: [-5.05, 5.05],
      startInside: [-3.75, 3.75],
      partnerPassFrom: [-0.8, 1.6],
      partnerContestTo: [-3.7, 3.8],
      partnerMode,
      captionSolo: 'Left wing (45°): self-toss behind arc — groove 1-2 step-in or small two-foot hop for effortless lefty range.',
      captionPartner: 'With Brother feeding live passes + late right-hand contest: keep eyes locked on the rim & hold follow-through.',
      camSetup: { t: 0.0, pos: [-8.0, 4.1, 8.8], target: [-3.2, 1.4, 3.4], fov: 44, angleLabel: 'Left Wing 3PT Arc' },
      camRelease: { t: 1.8, pos: [-6.6, 4.0, 7.8], target: [-1.6, 2.55, 1.8], fov: 46, angleLabel: 'High Arc & Swish' },
    }),
  ],

  'aljim-3pt-top': (partnerMode) => [
    buildSpotThreeRead({
      id: '3pt-top',
      title: 'Top of Key Trail 3',
      spot: [0.0, 7.15],
      startInside: [0.0, 4.6],
      partnerPassFrom: [2.8, 4.5],
      partnerContestTo: [0.95, 5.75],
      partnerMode,
      captionSolo: 'Pop out from free-throw line to top of key 3PT arc, self-toss, set feet on balance, and knock down the trail 3.',
      captionPartner: 'Pop to top of key as Brother hits you on the move — square your hips & shoot the stretch-4 trail 3.',
      camSetup: { t: 0.0, pos: [-6.2, 4.1, 10.6], target: [0, 1.4, 4.8], fov: 45, angleLabel: 'Top of Key · Left Side' },
      camRelease: { t: 1.8, pos: [-5.2, 4.2, 8.4], target: [0, 2.65, 2.2], fov: 46, angleLabel: 'Trail-4 Arc' },
    }),
  ],

  'aljim-3pt-rw': (partnerMode) => [
    buildSpotThreeRead({
      id: '3pt-rw',
      title: 'Right Wing 3PT',
      spot: [5.05, 5.05],
      startInside: [3.75, 3.75],
      partnerPassFrom: [0.8, 1.6],
      partnerContestTo: [3.7, 3.8],
      partnerMode,
      captionSolo: 'Right wing (45°): load hips before the ball arrives, hold left follow-through until rim.',
      captionPartner: 'With Brother running controlled closeout contest: stay tall on your lefty release & land cleanly on balance.',
      camSetup: { t: 0.0, pos: [2.2, 3.6, 9.6], target: [3.5, 1.4, 3.6], fov: 45, angleLabel: 'Right Wing · Left Arm View' },
      camRelease: { t: 1.8, pos: [2.6, 4.0, 8.2], target: [1.6, 2.6, 1.6], fov: 46, angleLabel: 'High Arc & Swish' },
    }),
  ],

  'aljim-3pt-rc': (partnerMode) => [
    buildSpotThreeRead({
      id: '3pt-rc',
      title: 'Right Corner 3PT',
      spot: [6.95, 0.15],
      startInside: [5.15, 0.55],
      partnerPassFrom: [1.4, 1.8],
      partnerContestTo: [5.1, 0.55],
      partnerMode,
      captionSolo: 'Right corner: stay wide of sideline behind corner 3 line, align left shooting elbow with rim, high arc.',
      captionPartner: 'With Brother driving into lane and kicking out to right corner: relocate along baseline, catch ready & shoot.',
      camSetup: { t: 0.0, pos: [4.8, 3.2, 5.8], target: [5.2, 1.35, 0.3], fov: 45, angleLabel: 'Right Corner · Left Arm View' },
      camRelease: { t: 1.8, pos: [4.6, 3.7, 6.2], target: [2.0, 2.55, 0.1], fov: 46, angleLabel: 'Corner 3 Arc' },
    }),
  ],

  'aljim-3pt-pop-drift': (partnerMode) => {
    const fiveSpots: [number, number][] = [
      [-6.95, 0.15],
      [-5.05, 5.05],
      [0, 7.15],
      [5.05, 5.05],
      [6.95, 0.15],
    ];
    return [
      buildSpotThreeRead({
        id: 'pop-wing',
        title: 'Pop: Paint → Left Wing 3',
        spot: [-5.05, 5.05],
        startInside: [-1.4, 2.2],
        partnerPassFrom: [1.1, 2.4],
        partnerContestTo: [-3.5, 3.6],
        partnerMode,
        extraSpots: fiveSpots,
        captionSolo: 'Sprint out from the paint/dunker spot to the left wing 3PT arc, gather momentum cleanly behind line, shoot.',
        captionPartner: 'With Brother driving middle: pop out to the open left wing 3PT window, catch game-speed kickout & shoot.',
        camSetup: { t: 0.0, pos: [-7.8, 4.8, 9.6], target: [-2.4, 1.25, 3.4], fov: 46, angleLabel: 'Paint → Wing Pop Path' },
        camRelease: { t: 1.9, pos: [-6.4, 4.1, 8.0], target: [-1.4, 2.55, 1.6], fov: 46, angleLabel: 'Pop-Out 3 Arc' },
      }),
      buildSpotThreeRead({
        id: 'drift-corner',
        title: 'Drift: Dunker → Right Corner 3',
        spot: [6.95, 0.15],
        startInside: [2.2, 0.65],
        partnerPassFrom: [-0.8, 2.1],
        partnerContestTo: [4.8, 0.5],
        partnerMode,
        extraSpots: fiveSpots,
        captionSolo: 'Start in dunker spot, sprint wide to the right corner behind the 3PT line, load knees before catch & shoot.',
        captionPartner: 'With Brother attacking paint: drift cleanly to the right corner window, catch crisp kickout pass & shoot lefty.',
        camSetup: { t: 0.0, pos: [5.4, 4.2, 7.2], target: [4.2, 1.25, 0.8], fov: 46, angleLabel: 'Dunker → Corner Drift' },
        camRelease: { t: 1.9, pos: [4.8, 3.8, 6.2], target: [1.8, 2.55, 0.1], fov: 46, angleLabel: 'Corner Swish' },
      }),
    ];
  },

  /* ========== BLOCK 6: Live-Read Hybrid Combos ========== */
  'aljim-live-wing-read': (partnerMode) => {
    const isPartner = partnerMode === 'partner';

    const readA = buildSpotThreeRead({
      id: 'wing-read-shoot',
      title: 'Read A · Sag → Shoot 3',
      spot: [-5.05, 5.05],
      startInside: [-3.9, 3.9],
      partnerPassFrom: [-0.6, 2.2],
      partnerContestTo: [-2.6, 3.2],
      partnerMode,
      captionSolo: 'Odd reps (95% speed): catch & shoot rhythm 3 from the wing.',
      captionPartner: 'Live closeout Read A: Brother sags off on the pass → punish space immediately with the lefty 3.',
      camSetup: { t: 0.0, pos: [-8.0, 4.3, 8.8], target: [-2.8, 1.4, 3.2], fov: 44, angleLabel: 'Read A · Defender Sags' },
      camRelease: { t: 1.85, pos: [-6.4, 4.0, 7.8], target: [-1.4, 2.55, 1.6], fov: 46, angleLabel: 'Catch & Shoot 3' },
    });

    const durB = 5.2;
    const sx = 5.05;
    const sz = 5.05;
    const midX = 2.65;
    const midZ = 3.25;
    const stopX = 1.28;
    const stopZ = 1.18;
    const finX = 0.86;
    const finZ = 0.64;
    const wingYaw = faceYaw(sx, sz, 0, 0);
    const rimYaw = faceYaw(stopX, stopZ, 0, 0);

    const readB: DrillReadSpec = {
      id: 'wing-read-attack',
      title: 'Read B · Hard Closeout → Pro-Hop 2-Foot',
      duration: durB,
      caption: isPartner
        ? 'Live closeout Read B: Brother sprints hard → shot-fake, 1 dribble middle, float hesi, lateral pro-hop 2-foot finish!'
        : 'Even reps: shot-fake closeout → 1 dribble middle → float hesi → lateral pro-hop into a balanced 2-foot finish.',
      guides: {
        startSpot: [sx, sz],
        path: [
          [sx, sz],
          [midX, midZ],
          [stopX, stopZ],
        ],
        twoFootStops: [{ x: stopX, z: stopZ, yawDeg: rimYaw }],
        cone: !isPartner ? [0.52, 1.85] : undefined,
      },
      playerKeys: [
        { t: 0.0, pose: leftyPocketPose(sx, sz, wingYaw, false), label: 'Catch on right wing' },
        { t: 0.65, pose: pumpFakePose(sx, sz, wingYaw), ease: 'out', label: 'Shot-fake hard closeout!' },
        { t: 1.45, pose: dribblePose(midX, midZ, faceYaw(sx, sz, stopX, stopZ), 'lh', 'float', { low: false, stride: 0.75, twist: -14 }), ease: 'inout', label: '1 dribble middle → float hesi' },
        { t: 2.22, pose: dribblePose(1.78, 2.25, rimYaw, 'lh', 'push', { low: true, stride: -0.85, lean: 30 }), ease: 'in', label: 'Burst past closeout hip' },
        { t: 2.80, pose: twoFootGatherPose(stopX, stopZ, rimYaw, { deep: true }), ease: 'out', label: 'Pro-hop onto 2 feet outside arc!' },
        { t: 3.45, pose: twoFootFinishPose(finX, finZ, rimYaw, 'rh', 0.46), ease: 'out', label: '2-foot glass finish' },
        { t: 4.05, pose: twoFootGatherPose(finX, finZ - 0.1, rimYaw, { deep: true }), ease: 'in', label: 'Soft 2-foot landing' },
        { t: durB, pose: twoFootGatherPose(finX, finZ - 0.1, rimYaw, { deep: false }), label: 'Balanced finish' },
      ],
      partnerKeys: isPartner
        ? [
            { t: 0.0, pose: brotherDefensePose(1.6, 2.2, sx, sz, 'passRelease') },
            { t: 0.85, pose: brotherDefensePose(4.65, 3.85, sx, sz, 'jumpContest'), ease: 'out' },
            { t: 1.85, pose: brotherDefensePose(5.55, 4.15, midX, midZ, 'ready') },
            { t: 3.35, pose: brotherDefensePose(2.55, 2.20, stopX, stopZ, 'contest') },
            { t: durB, pose: brotherDefensePose(2.55, 2.20, finX, finZ, 'ready') },
          ]
        : undefined,
      ballSegments: [
        { kind: 'hold', from: 0.0, to: 1.00, actor: 'player', hand: 'both' },
        { kind: 'dribble', from: 1.00, to: 1.62, actor: 'player', fromHand: 'lh', toHand: 'lh', floor: [3.6, 4.0] },
        { kind: 'dribble', from: 1.62, to: 2.45, actor: 'player', fromHand: 'lh', toHand: 'lh', floor: [1.9, 2.4] },
        { kind: 'hold', from: 2.45, to: 3.22, actor: 'player', hand: 'both' },
        { kind: 'hold', from: 3.22, to: 3.45, actor: 'player', hand: 'rh' },
        { kind: 'shot', from: 3.45, to: durB, actor: 'player', fromHand: 'rh', bankPoint: [0.24, 3.34], rimFrac: 0.52, dropFloor: [0, 0.4] },
      ],
      camKeys: [
        { t: 0.0, pos: [7.6, 4.5, 8.8], target: [2.4, 1.35, 3.0], fov: 44, angleLabel: 'Read B · Hard Closeout' },
        { t: 1.9, pos: [5.4, 2.4, 4.2], target: [1.1, 1.25, 1.4], fov: 43, angleLabel: 'Pro-Hop 2-Foot Gather' },
        { t: 3.1, pos: [4.5, 2.95, 3.6], target: [0.3, 2.15, 0.3], fov: 44, angleLabel: '2-Foot Rim Finish' },
      ],
      focusCenter: [2.1, 2.8],
    };

    return [readA, readB];
  },

  'aljim-live-elbow-read': (partnerMode) => {
    const isPartner = partnerMode === 'partner';

    const readA: DrillReadSpec = {
      id: 'elbow-read-pullup',
      title: 'Read A · Jab & Pull-Up',
      duration: 4.5,
      caption: isPartner
        ? 'Live 1-on-1 Read A (3-dribble limit): Brother gives cushion at the high post → sharp jab & lefty jumper.'
        : 'Odd reps: catch at high post/elbow → crisp jab step → rise cleanly into a left-handed jumper.',
      guides: {
        startSpot: [-2.45, 4.225],
        twoFootStops: [{ x: -2.45, z: 4.225, yawDeg: faceYaw(-2.45, 4.225, 0, 0) }],
      },
      playerKeys: [
        { t: 0.0, pose: leftyPocketPose(-2.45, 4.225, faceYaw(-2.45, 4.225, 0, 0), false), label: 'Catch at left elbow / high post' },
        {
          t: 0.68,
          pose: athleticPose(
            { x: -2.45, z: 4.225, yaw: faceYaw(-2.45, 4.225, 0, 0), y: 0.79, lf: 0.42, rf: -0.06, lean: 22 },
            { lh: { r: [0.33, -0.14, 0.08] }, rh: { r: [0.33, -0.14, -0.08] } },
          ),
          ease: 'out',
          label: 'Jab step · read defender cushion',
        },
        { t: 1.26, pose: leftyPocketPose(-2.45, 4.225, faceYaw(-2.45, 4.225, 0, 0), true), label: 'Defender stays back → load' },
        { t: 1.72, pose: leftySetPointPose(-2.45, 4.225, faceYaw(-2.45, 4.225, 0, 0), 0.14), label: 'Left elbow under ball · rise' },
        { t: 2.08, pose: leftyReleasePose(-2.45, 4.225, faceYaw(-2.45, 4.225, 0, 0), 0.27), ease: 'out', label: 'Lefty jumper release' },
        { t: 2.66, pose: leftyHoldFollowPose(-2.45, 4.225, faceYaw(-2.45, 4.225, 0, 0)), label: 'Hold follow-through' },
        { t: 4.5, pose: leftyHoldFollowPose(-2.45, 4.225, faceYaw(-2.45, 4.225, 0, 0)), label: 'Clean swish' },
      ],
      partnerKeys: isPartner
        ? [
            { t: 0.0, pose: brotherDefensePose(-1.25, 2.55, -2.45, 4.225, 'ready') },
            { t: 0.75, pose: brotherDefensePose(-1.15, 2.35, -2.45, 4.225, 'ready') },
            { t: 2.1, pose: brotherDefensePose(-1.55, 2.95, -2.45, 4.225, 'contest') },
            { t: 4.5, pose: brotherDefensePose(-1.55, 2.95, -2.45, 4.225, 'ready') },
          ]
        : undefined,
      ballSegments: [
        { kind: 'hold', from: 0.0, to: 1.78, actor: 'player', hand: 'both' },
        { kind: 'hold', from: 1.78, to: 2.08, actor: 'player', hand: 'lh' },
        { kind: 'shot', from: 2.08, to: 4.5, actor: 'player', fromHand: 'lh', rimFrac: 0.62, dropFloor: [0, 0.5] },
      ],
      camKeys: [
        { t: 0.0, pos: [-6.0, 3.6, 7.2], target: [-1.4, 1.35, 3.0], fov: 44, angleLabel: 'High-Post · Left Side' },
        { t: 1.7, pos: [-5.2, 3.5, 5.6], target: [-0.8, 2.25, 1.5], fov: 45, angleLabel: 'Lefty Jumper Arc' },
      ],
      focusCenter: [-1.5, 3.0],
    };

    const readB = buildFinishingRead({
      id: 'elbow-read-attack',
      title: 'Read B · Downhill + Fake + Step-Through',
      side: -1,
      style: 'jumpstopFake',
      partnerMode,
      captionSolo: 'Even reps: 2-dribble downhill attack from high post → 2-foot stop + patient pump fake + step-through finish!',
      captionPartner: 'Live 1-on-1 Read B: attack Brother’s top foot downhill → land strictly on 2 feet, fake him up & step through left!',
    });

    return [readA, readB];
  },

  /* ========== BLOCK 7: Fatigued Free Throws ========== */
  'aljim-free-throws': (partnerMode) => {
    const isPartner = partnerMode === 'partner';
    const dur = 5.0;
    const fz = 4.35;
    return [
      {
        id: 'free-throws',
        title: 'Free-Throw Routine',
        duration: dur,
        caption: isPartner
          ? 'With Brother rebounding under game pressure: identical pre-shot routine every rep — breathe out, bend knees, hold gooseneck.'
          : 'Tired legs free-throw routine: 2 calm dribbles, deep exhale, knees bent, smooth left-handed arc & held follow-through.',
        guides: {
          startSpot: [0, fz],
          twoFootStops: [{ x: 0, z: fz, yawDeg: 0 }],
        },
        playerKeys: [
          { t: 0.0, pose: dribblePose(0, fz, 0, 'lh', 'receive', { low: false, lean: 10 }), label: 'Behind FT line · pre-shot dribble 1' },
          { t: 0.42, pose: dribblePose(0, fz, 0, 'lh', 'push', { low: false, lean: 12 }), label: 'Calm rhythm dribble' },
          { t: 0.98, pose: dribblePose(0, fz, 0, 'lh', 'push', { low: false, lean: 12 }), label: 'Dribble 2 · deep exhale' },
          { t: 1.58, pose: leftyPocketPose(0, fz, 0, true), ease: 'inout', label: 'Bend knees · left elbow aligned' },
          { t: 2.12, pose: leftySetPointPose(0, fz, 0, 0.02), ease: 'inout', label: 'Smooth rise (stay behind line)' },
          { t: 2.48, pose: leftyReleasePose(0, fz, 0, 0.05), ease: 'out', label: 'Clean lefty release · high arc' },
          { t: 3.02, pose: leftyHoldFollowPose(0, fz, 0), ease: 'inout', label: 'Hold gooseneck until net swish' },
          { t: dur, pose: leftyHoldFollowPose(0, fz, 0), label: 'Swish · lock in streak' },
        ],
        partnerKeys: isPartner
          ? [
              { t: 0.0, pose: brotherDefensePose(2.75, 1.35, 0, fz, 'ready') },
              { t: 3.1, pose: brotherDefensePose(0.55, 0.55, 0, 0, 'ready') },
              { t: 4.35, pose: brotherDefensePose(0.45, 0.65, 0, fz, 'passWindup') },
              { t: dur, pose: brotherDefensePose(0.55, 0.72, 0, fz, 'passRelease') },
            ]
          : undefined,
        ballSegments: [
          { kind: 'hold', from: 0.0, to: 0.40, actor: 'player', hand: 'lhPalm' },
          { kind: 'dribble', from: 0.40, to: 0.92, actor: 'player', fromHand: 'lh', toHand: 'lh', floor: [-0.26, fz - 0.30] },
          { kind: 'dribble', from: 0.92, to: 1.48, actor: 'player', fromHand: 'lh', toHand: 'lh', floor: [-0.26, fz - 0.30] },
          { kind: 'hold', from: 1.48, to: 2.18, actor: 'player', hand: 'both' },
          { kind: 'hold', from: 2.18, to: 2.48, actor: 'player', hand: 'lh' },
          {
            kind: 'shot',
            from: 2.48,
            to: dur - (isPartner ? 0.5 : 0),
            actor: 'player',
            fromHand: 'lh',
            arcPeakY: 4.45,
            rimFrac: 0.64,
            catchByPartner: isPartner,
            dropFloor: [0, 0.55],
          },
          ...(isPartner
            ? [{ kind: 'hold' as const, from: dur - 0.5, to: dur, actor: 'partner' as const, hand: 'both' as const }]
            : []),
        ],
        camKeys: [
          { t: 0.0, pos: [-4.1, 2.25, 6.2], target: [0, 1.35, 3.8], fov: 42, angleLabel: 'FT Line · Left Shooting Side' },
          { t: 1.9, pos: [-3.8, 3.1, 6.4], target: [0, 2.4, 1.8], fov: 44, angleLabel: 'Lefty Release & Swish' },
        ],
        focusCenter: [0, 2.4],
      },
    ];
  },
};

/* ---------------- Lookup Helpers (Strictly Scoped to Aljim Workout) ---------------- */

const ALJIM_NAME_TO_ID: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const block of ALJIM_WORKOUT_TEMPLATE.blocks) {
    for (const drill of block.drills) {
      map[drill.name.trim().toLowerCase()] = drill.id;
    }
  }
  return map;
})();

export function resolveAljimDrillId(
  drill: Pick<TemplateDrill, 'id' | 'name'>,
): string | null {
  if (ALJIM_DRILL_FACTORIES[drill.id]) return drill.id;
  const byName = ALJIM_NAME_TO_ID[drill.name.trim().toLowerCase()];
  if (byName && ALJIM_DRILL_FACTORIES[byName]) return byName;
  return null;
}

export function hasAljimAnimation(drill: Pick<TemplateDrill, 'id' | 'name'>): boolean {
  return resolveAljimDrillId(drill) !== null;
}

export function getAljimDrillReads(
  drill: Pick<TemplateDrill, 'id' | 'name'>,
  partnerMode: TrainingPartnerMode,
): DrillReadSpec[] | null {
  const id = resolveAljimDrillId(drill);
  if (!id) return null;
  return ALJIM_DRILL_FACTORIES[id](partnerMode);
}

export const ALL_ALJIM_ANIMATED_DRILL_IDS = Object.keys(ALJIM_DRILL_FACTORIES);
