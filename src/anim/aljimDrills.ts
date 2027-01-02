/**
 * Complete 3D choreography library for all 24 Aljim Workout drills.
 *
 * Player profiles:
 *  - Aljim (Primary): LEFT-HANDED shooter (left shooting arm under ball, right guide hand);
 *    finishing drills use the exact left/right hand specified per drill.
 *  - Brother (Partner mode): RIGHT-HANDED passer & defender (right-hand closeouts/contests).
 *
 * All coordinates are FIBA half-court meters relative to rim center (0, 0, 0):
 *  - Restricted area arc: r = 1.25 m
 *  - Paint / Key: x in [-2.45, +2.45], z in [-1.575, 4.225]
 *  - Free-throw line: z = 4.225 m; Elbows: (±2.45, 4.225)
 *  - 3PT arc: r = 6.75 m; Corner lines: x = ±6.60 m (sidelines ±7.50 m)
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

/* ---------------- Shared Choreography Builders ---------------- */

/**
 * Reusable Left-Handed Catch-and-Shoot 3PT builder (works for all 5 spots:
 * Left Corner, Left Wing, Top of Key, Right Wing, Right Corner).
 * Solo = self-toss with backspin from 2 steps inside arc -> step out behind 3PT line -> shoot.
 * Partner = Brother feeds crisp right-handed kickout pass + optional closeout contest.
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
  camFootwork: CamKey;
  camArc: CamKey;
  extraSpots?: [number, number][];
}): DrillReadSpec {
  const [sx, sz] = opts.spot;
  const [ix, iz] = opts.startInside;
  const [px, pz] = opts.partnerPassFrom;
  const shootYaw = faceYaw(sx, sz, 0, 0);
  const isPartner = opts.partnerMode === 'partner';
  const duration = 5.2;

  const bounceMid: [number, number] = [(ix + sx) * 0.55, (iz + sz) * 0.55];
  const playerKeys: PoseKey[] = isPartner
    ? [
        {
          t: 0.0,
          pose: athleticPose(
            { x: sx, z: sz, yaw: shootYaw, y: 0.84, w: 0.24, lf: 0.08, rf: -0.06, lean: 14 },
            { lh: { r: [0.30, -0.08, -0.10] }, rh: { r: [0.30, -0.08, 0.10] } },
          ),
          label: 'Feet set behind 3PT · knees loaded',
        },
        {
          t: 1.05,
          pose: leftyPocketPose(sx, sz, shootYaw, true),
          ease: 'out',
          label: 'Catch low in left shooting pocket',
        },
        {
          t: 1.55,
          pose: leftySetPointPose(sx, sz, shootYaw, 0.10),
          ease: 'inout',
          label: 'Hips & ball rise as one motion',
        },
        {
          t: 1.92,
          pose: leftyReleasePose(sx, sz, shootYaw, 0.25),
          ease: 'out',
          label: 'High-arc left-hand release',
        },
        {
          t: 2.55,
          pose: leftyHoldFollowPose(sx, sz, shootYaw),
          ease: 'inout',
          label: 'Land balanced · hold follow-through',
        },
        {
          t: 4.5,
          pose: leftyHoldFollowPose(sx, sz, shootYaw),
          label: 'Watch swish through rim',
        },
        {
          t: duration,
          pose: athleticPose(
            { x: sx, z: sz, yaw: shootYaw, y: 0.84, w: 0.24, lf: 0.08, rf: -0.06, lean: 14 },
            { lh: { r: [0.30, -0.08, -0.10] }, rh: { r: [0.30, -0.08, 0.10] } },
          ),
          label: 'Reset behind 3PT line',
        },
      ]
    : [
        {
          t: 0.0,
          pose: athleticPose(
            { x: ix, z: iz, yaw: faceYaw(ix, iz, sx, sz), y: 0.86, w: 0.22, lean: 14 },
            { lh: { r: [0.28, -0.10, -0.10] }, rh: { r: [0.28, -0.10, 0.10] } },
          ),
          label: 'Self-toss with backspin to 3PT spot',
        },
        {
          t: 0.42,
          pose: athleticPose(
            { x: (ix + sx) * 0.35, z: (iz + sz) * 0.35, yaw: faceYaw(ix, iz, sx, sz), y: 0.88, lf: 0.16, rf: -0.14 },
            { lh: { r: [0.36, 0.06, -0.08] }, rh: { r: [0.36, 0.06, 0.08] } },
          ),
          label: 'Step out behind 3PT line',
        },
        {
          t: 1.15,
          pose: leftyPocketPose(sx, sz, shootYaw, true),
          ease: 'out',
          label: 'Catch behind arc · hips already loaded',
        },
        {
          t: 1.62,
          pose: leftySetPointPose(sx, sz, shootYaw, 0.11),
          ease: 'inout',
          label: 'Smooth 1-motion rise (left elbow aligned)',
        },
        {
          t: 1.98,
          pose: leftyReleasePose(sx, sz, shootYaw, 0.26),
          ease: 'out',
          label: 'Clean left-hand release & high arc',
        },
        {
          t: 2.6,
          pose: leftyHoldFollowPose(sx, sz, shootYaw),
          ease: 'inout',
          label: 'Hold gooseneck until rim',
        },
        {
          t: 4.5,
          pose: leftyHoldFollowPose(sx, sz, shootYaw),
          label: 'Swish · check balance',
        },
        {
          t: duration,
          pose: athleticPose(
            { x: ix, z: iz, yaw: faceYaw(ix, iz, sx, sz), y: 0.86, w: 0.22, lean: 14 },
            { lh: { r: [0.28, -0.10, -0.10] }, rh: { r: [0.28, -0.10, 0.10] } },
          ),
          label: 'Reset for next rep',
        },
      ];

  const contestPos = opts.partnerContestTo ?? [
    px + (sx - px) * 0.62,
    pz + (sz - pz) * 0.62,
  ];
  const partnerKeys: PoseKey[] | undefined = isPartner
    ? [
        { t: 0.0, pose: brotherDefensePose(px, pz, sx, sz, 'passWindup') },
        { t: 0.35, pose: brotherDefensePose(px, pz, sx, sz, 'passRelease'), ease: 'out' },
        {
          t: 1.55,
          pose: brotherDefensePose(contestPos[0], contestPos[1], sx, sz, 'contest'),
          ease: 'inout',
        },
        {
          t: 2.35,
          pose: brotherDefensePose(contestPos[0], contestPos[1], sx, sz, 'contest'),
        },
        {
          t: 3.65,
          pose: brotherDefensePose(0.25, 0.75, 0, 0, 'passWindup'),
          ease: 'inout',
        },
        {
          t: duration,
          pose: brotherDefensePose(px, pz, sx, sz, 'passWindup'),
        },
      ]
    : undefined;

  const ballSegments: BallSegment[] = isPartner
    ? [
        { kind: 'hold', from: 0.0, to: 0.35, actor: 'partner', hand: 'both' },
        {
          kind: 'pass',
          from: 0.35,
          to: 1.05,
          fromActor: 'partner',
          fromHand: 'rh',
          toActor: 'player',
          toHand: 'both',
          arcLift: 0.28,
        },
        { kind: 'hold', from: 1.05, to: 1.62, actor: 'player', hand: 'both' },
        { kind: 'hold', from: 1.62, to: 1.92, actor: 'player', hand: 'lh' },
        {
          kind: 'shot',
          from: 1.92,
          to: 4.15,
          actor: 'player',
          fromHand: 'lh',
          rimFrac: 0.66,
          catchByPartner: true,
        },
        { kind: 'hold', from: 4.15, to: duration, actor: 'partner', hand: 'both' },
      ]
    : [
        { kind: 'hold', from: 0.0, to: 0.28, actor: 'player', hand: 'both' },
        {
          kind: 'pass',
          from: 0.28,
          to: 1.15,
          fromActor: 'player',
          fromHand: 'both',
          toActor: 'player',
          toHand: 'both',
          bounceFloor: bounceMid,
        },
        { kind: 'hold', from: 1.15, to: 1.68, actor: 'player', hand: 'both' },
        { kind: 'hold', from: 1.68, to: 1.98, actor: 'player', hand: 'lh' },
        {
          kind: 'shot',
          from: 1.98,
          to: 4.55,
          actor: 'player',
          fromHand: 'lh',
          rimFrac: 0.62,
          dropFloor: [sx * 0.12, Math.max(0.4, sz * 0.14)],
        },
        { kind: 'hold', from: 4.55, to: duration, actor: 'player', hand: 'both' },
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
    camKeys: [opts.camSetup, opts.camFootwork, opts.camArc],
    focusCenter: [sx * 0.5, sz * 0.55],
  };
}

/**
 * Reusable Downhill Wing Attack -> Two-Foot Stop -> Glass Finish builder.
 * Mirrors cleanly between Right (`side = 1`) and Left (`side = -1`) attacks,
 * supporting Pace Stop, Float Hesi, Stride Stop (1-2), Jump Stop + Pump Fake + Step-Through,
 * and Pro Hop / Bump & Finish!
 */
function buildFinishingRead(opts: {
  id: string;
  title: string;
  side: 1 | -1; // +1 = Right side attack/finish, -1 = Left side attack/finish
  style: 'pace' | 'hesi' | 'stride' | 'jumpstopFake' | 'prohop';
  partnerMode: TrainingPartnerMode;
  captionSolo: string;
  captionPartner: string;
}): DrillReadSpec {
  const s = opts.side;
  const finishHand: 'rh' | 'lh' = s === 1 ? 'rh' : 'lh';
  const isPartner = opts.partnerMode === 'partner';

  // Court geometry points tailored to each finishing drill
  const startX = opts.style === 'hesi' ? s * 3.1 : opts.style === 'prohop' ? s * 3.4 : s * 4.7;
  const startZ = opts.style === 'hesi' ? 6.6 : opts.style === 'prohop' ? 5.6 : 5.1;

  const midX = opts.style === 'hesi' ? s * 2.5 : opts.style === 'prohop' ? s * 1.9 : s * 3.4;
  const midZ = opts.style === 'hesi' ? 4.9 : opts.style === 'prohop' ? 3.5 : 3.5;

  const burstX = opts.style === 'prohop' ? s * 1.15 : s * 2.1;
  const burstZ = opts.style === 'prohop' ? 2.15 : 2.15;

  // Two-foot gather spot strictly OUTSIDE FIBA restricted-area arc (r = 1.25 m)
  const stopX = opts.style === 'prohop' ? s * 1.48 : s * 1.28;
  const stopZ = opts.style === 'prohop' ? 1.12 : 1.18;

  const finishX = opts.style === 'jumpstopFake' ? s * 0.78 : s * 0.92;
  const finishZ = opts.style === 'jumpstopFake' ? 0.56 : 0.68;

  const driveYaw = faceYaw(startX, startZ, stopX, stopZ);
  const rimYaw = faceYaw(stopX, stopZ, 0, 0);
  const bankPt: [number, number] = [s * 0.25, 3.34];

  const isFake = opts.style === 'jumpstopFake';
  const duration = isFake ? 6.2 : 5.4;

  const playerKeys: PoseKey[] = [];
  const ballSegments: BallSegment[] = [];

  if (opts.style === 'pace') {
    // 50% slow walk-up -> drop hips 100% burst (2 hard dribbles) -> 2-foot jump stop -> glass finish
    playerKeys.push(
      {
        t: 0.0,
        pose: dribblePose(startX, startZ, driveYaw, finishHand, 'receive', { low: false, stride: 0.4 }),
        label: '50% slow walk-up dribble',
      },
      {
        t: 0.55,
        pose: dribblePose(startX - s * 0.35, startZ - 0.5, driveYaw, finishHand, 'push', { low: false, stride: -0.4 }),
        label: 'Control pace · read hip',
      },
      {
        t: 1.05,
        pose: dribblePose(midX, midZ, driveYaw, finishHand, 'receive', { low: true, stride: 0.85, lean: 32 }),
        ease: 'in',
        label: 'Drop hips · explode 100%!',
      },
      {
        t: 1.42,
        pose: dribblePose((midX + burstX) * 0.5, (midZ + burstZ) * 0.5, driveYaw, finishHand, 'push', { low: true, stride: -0.9, lean: 34 }),
        ease: 'linear',
        label: 'Hard burst dribble 1',
      },
      {
        t: 1.95,
        pose: dribblePose(burstX, burstZ, driveYaw, finishHand, 'push', { low: true, stride: 0.9, lean: 32 }),
        ease: 'linear',
        label: 'Hard burst dribble 2',
      },
      {
        t: 2.55,
        pose: twoFootGatherPose(stopX, stopZ, rimYaw, { deep: true }),
        ease: 'out',
        label: 'Slam brakes · 2-foot jump stop!',
      },
      {
        t: 2.90,
        pose: twoFootGatherPose(stopX, stopZ, rimYaw, { deep: true, ballHigh: false }),
        label: 'Load hips & chin ball',
      },
      {
        t: 3.35,
        pose: twoFootFinishPose(finishX, finishZ, rimYaw, finishHand, 0.46),
        ease: 'out',
        label: `Explode off 2 feet · ${s === 1 ? 'right' : 'left'} glass`,
      },
      {
        t: 3.92,
        pose: twoFootGatherPose(finishX - s * 0.1, finishZ - 0.12, rimYaw, { deep: false }),
        ease: 'inout',
        label: 'Soft 2-foot landing',
      },
      {
        t: duration,
        pose: dribblePose(startX, startZ, driveYaw, finishHand, 'receive', { low: false, stride: 0.4 }),
        label: 'Reset to wing',
      },
    );

    const h = finishHand;
    const palm = h === 'lh' ? 'lhPalm' : 'rhPalm';
    ballSegments.push(
      { kind: 'hold', from: 0.0, to: 0.55, actor: 'player', hand: palm },
      { kind: 'dribble', from: 0.55, to: 1.05, actor: 'player', fromHand: h, toHand: h, floor: [midX + s * 0.25, midZ + 0.3] },
      { kind: 'dribble', from: 1.05, to: 1.65, actor: 'player', fromHand: h, toHand: h, floor: [(midX + burstX) * 0.5 + s * 0.15, (midZ + burstZ) * 0.5] },
      { kind: 'dribble', from: 1.65, to: 2.35, actor: 'player', fromHand: h, toHand: h, floor: [burstX - s * 0.1, burstZ - 0.3] },
      { kind: 'hold', from: 2.35, to: 3.12, actor: 'player', hand: 'both' },
      { kind: 'hold', from: 3.12, to: 3.35, actor: 'player', hand: h },
      { kind: 'shot', from: 3.35, to: 5.05, actor: 'player', fromHand: h, bankPoint: bankPt, rimFrac: 0.52, dropFloor: [0, 0.35] },
      { kind: 'hold', from: 5.05, to: duration, actor: 'player', hand: palm },
    );
  } else if (opts.style === 'hesi') {
    // Float hesitation / inside-out fake -> drop inside shoulder -> burst downhill -> 2-foot finish
    playerKeys.push(
      {
        t: 0.0,
        pose: dribblePose(startX, startZ, driveYaw, finishHand, 'push', { low: false, stride: 0.3 }),
        label: 'Approach top/wing',
      },
      {
        t: 0.65,
        pose: dribblePose(midX, midZ, faceYaw(midX, midZ, 0, 0), finishHand, 'float', {
          low: false,
          stride: -0.2,
          twist: s * 18, // Eyes up + inside-out fake toward middle!
          lean: 10,
        }),
        ease: 'out',
        label: 'Float hesi · eyes up (hang ball)',
      },
      {
        t: 1.25,
        pose: dribblePose(midX - s * 0.12, midZ - 0.15, faceYaw(midX, midZ, 0, 0), finishHand, 'float', {
          low: false,
          stride: -0.25,
          twist: s * 22,
          lean: 9,
        }),
        label: 'Freeze defender · sell inside-out',
      },
      {
        t: 1.72,
        pose: dribblePose(burstX, burstZ, driveYaw, finishHand, 'push', {
          low: true,
          stride: 0.95,
          lean: 34,
          bend: -s * 12, // Drop inside shoulder past hip!
        }),
        ease: 'in',
        label: 'Drop inside shoulder · burst wide!',
      },
      {
        t: 2.48,
        pose: twoFootGatherPose(stopX, stopZ, rimYaw, { deep: true }),
        ease: 'out',
        label: 'Balanced 2-foot gather',
      },
      {
        t: 2.85,
        pose: twoFootGatherPose(stopX, stopZ, rimYaw, { deep: true }),
        label: 'Load both legs (zero 1-foot takeoff)',
      },
      {
        t: 3.32,
        pose: twoFootFinishPose(finishX, finishZ, rimYaw, finishHand, 0.45),
        ease: 'out',
        label: `2-foot finish · ${s === 1 ? 'right' : 'left'} hand`,
      },
      {
        t: 3.92,
        pose: twoFootGatherPose(finishX - s * 0.08, finishZ - 0.1, rimYaw, { deep: false }),
        ease: 'inout',
        label: 'Absorb landing on 2 feet',
      },
      {
        t: duration,
        pose: dribblePose(startX, startZ, driveYaw, finishHand, 'push', { low: false, stride: 0.3 }),
        label: 'Reset',
      },
    );

    const h = finishHand;
    const palm = h === 'lh' ? 'lhPalm' : 'rhPalm';
    ballSegments.push(
      { kind: 'dribble', from: 0.0, to: 0.65, actor: 'player', fromHand: h, toHand: h, floor: [midX + s * 0.35, midZ + 0.4], impactFrac: 0.38 },
      { kind: 'hold', from: 0.65, to: 1.32, actor: 'player', hand: palm }, // Float hang without carrying!
      { kind: 'dribble', from: 1.32, to: 1.95, actor: 'player', fromHand: h, toHand: h, floor: [burstX + s * 0.25, burstZ + 0.25] },
      { kind: 'dribble', from: 1.95, to: 2.40, actor: 'player', fromHand: h, toHand: h, floor: [(burstX + stopX) * 0.5, (burstZ + stopZ) * 0.5] },
      { kind: 'hold', from: 2.40, to: 3.08, actor: 'player', hand: 'both' },
      { kind: 'hold', from: 3.08, to: 3.32, actor: 'player', hand: h },
      { kind: 'shot', from: 3.32, to: 5.05, actor: 'player', fromHand: h, bankPoint: bankPt, rimFrac: 0.52, dropFloor: [0, 0.35] },
      { kind: 'hold', from: 5.05, to: duration, actor: 'player', hand: palm },
    );
  } else if (opts.style === 'stride') {
    // Downhill drive -> explicit 1-2 Stride Stop (inside foot then outside foot) outside restricted area -> power finish
    const step1Pose = athleticPose(
      {
        x: stopX + s * 0.35,
        z: stopZ + 0.38,
        yaw: rimYaw,
        y: 0.80,
        w: 0.24,
        lf: s === 1 ? 0.22 : -0.26, // Right drive = Left-Right (1-2); Left drive = Right-Left (1-2)
        rf: s === 1 ? -0.26 : 0.22,
        ly: s === 1 ? B.ankle : B.ankle + 0.14,
        ry: s === 1 ? B.ankle + 0.14 : B.ankle,
        lean: 24,
      },
      {
        lh: { r: [0.25, -0.10, -0.12] },
        rh: { r: [0.25, -0.10, 0.12] },
      },
    );
    playerKeys.push(
      {
        t: 0.0,
        pose: dribblePose(startX, startZ, driveYaw, finishHand, 'receive', { low: true, stride: 0.6 }),
        label: 'Attack downhill from wing',
      },
      {
        t: 0.85,
        pose: dribblePose(midX, midZ, driveYaw, finishHand, 'push', { low: true, stride: -0.8, lean: 30 }),
        label: 'Push hard downhill',
      },
      {
        t: 1.65,
        pose: dribblePose(burstX, burstZ, driveYaw, finishHand, 'push', { low: true, stride: 0.85, lean: 30 }),
        label: 'Drive toward restricted area',
      },
      {
        t: 2.22,
        pose: step1Pose,
        ease: 'out',
        label: `Stride stop 1 (${s === 1 ? 'left' : 'right'} plant outside arc)`,
      },
      {
        t: 2.62,
        pose: twoFootGatherPose(stopX, stopZ, rimYaw, { deep: true }),
        ease: 'out',
        label: `Stride stop 2 (${s === 1 ? 'right' : 'left'} plant · hips low!)`,
      },
      {
        t: 3.00,
        pose: twoFootGatherPose(stopX, stopZ, rimYaw, { deep: true }),
        label: 'Absorb momentum in hips/glutes',
      },
      {
        t: 3.45,
        pose: twoFootFinishPose(finishX, finishZ, rimYaw, finishHand, 0.48),
        ease: 'out',
        label: 'Power 2-foot finish off glass',
      },
      {
        t: 4.02,
        pose: twoFootGatherPose(finishX, finishZ - 0.1, rimYaw, { deep: false }),
        ease: 'inout',
        label: 'Balanced 2-foot landing',
      },
      {
        t: duration,
        pose: dribblePose(startX, startZ, driveYaw, finishHand, 'receive', { low: true, stride: 0.6 }),
        label: 'Reset',
      },
    );

    const h = finishHand;
    const palm = h === 'lh' ? 'lhPalm' : 'rhPalm';
    ballSegments.push(
      { kind: 'dribble', from: 0.0, to: 0.85, actor: 'player', fromHand: h, toHand: h, floor: [midX + s * 0.25, midZ + 0.3] },
      { kind: 'dribble', from: 0.85, to: 1.65, actor: 'player', fromHand: h, toHand: h, floor: [burstX + s * 0.2, burstZ + 0.25] },
      { kind: 'dribble', from: 1.65, to: 2.18, actor: 'player', fromHand: h, toHand: h, floor: [stopX + s * 0.45, stopZ + 0.55] },
      { kind: 'hold', from: 2.18, to: 3.22, actor: 'player', hand: 'both' },
      { kind: 'hold', from: 3.22, to: 3.45, actor: 'player', hand: h },
      { kind: 'shot', from: 3.45, to: 5.1, actor: 'player', fromHand: h, bankPoint: bankPt, rimFrac: 0.52, dropFloor: [0, 0.35] },
      { kind: 'hold', from: 5.1, to: duration, actor: 'player', hand: palm },
    );
  } else if (opts.style === 'jumpstopFake') {
    // Drive -> wide simultaneous 2-foot jump stop -> 1-second ball-and-eyes pump fake -> pivot & step-through finish!
    const pivotFootPos = footAt(stopX, stopZ, rimYaw, 0.05, s === 1 ? -0.26 : 0.26);
    const stepThruPose = athleticPose(
      {
        x: finishX,
        z: finishZ + 0.18,
        yaw: faceYaw(finishX, finishZ + 0.18, 0, 0),
        y: 0.78,
        w: 0.24,
        lean: 20,
      },
      {
        lh: { r: [0.30, 0.04, -0.08] },
        rh: { r: [0.30, 0.04, 0.08] },
      },
    );
    // Anchor pivot foot cleanly during step-through!
    if (s === 1) stepThruPose.la = pivotFootPos;
    else stepThruPose.ra = pivotFootPos;

    playerKeys.push(
      {
        t: 0.0,
        pose: dribblePose(startX, startZ, driveYaw, finishHand, 'receive', { low: true, stride: 0.5 }),
        label: 'Drive into the lane',
      },
      {
        t: 0.95,
        pose: dribblePose(burstX, burstZ, driveYaw, finishHand, 'push', { low: true, stride: -0.75, lean: 28 }),
        label: 'Hard gather dribble',
      },
      {
        t: 1.72,
        pose: twoFootGatherPose(stopX, stopZ, rimYaw, { deep: true }),
        ease: 'out',
        label: 'Simultaneous 2-foot jump stop (ball chinned)',
      },
      {
        t: 2.28,
        pose: pumpFakePose(stopX, stopZ, rimYaw),
        ease: 'out',
        label: 'Hold 1-second ball & eyes pump fake!',
      },
      {
        t: 3.15,
        pose: pumpFakePose(stopX, stopZ, rimYaw),
        label: 'Count "one-thousand" · freeze defender',
      },
      {
        t: 3.72,
        pose: stepThruPose,
        ease: 'inout',
        label: 'Keep pivot anchored · step through!',
      },
      {
        t: 4.22,
        pose: twoFootFinishPose(finishX, finishZ, faceYaw(finishX, finishZ, 0, 0), finishHand, 0.42),
        ease: 'out',
        label: `Smooth ${s === 1 ? 'right' : 'left'}-side step-through finish`,
      },
      {
        t: 4.80,
        pose: twoFootGatherPose(finishX - s * 0.1, finishZ - 0.12, rimYaw, { deep: false }),
        ease: 'inout',
        label: 'Balanced landing',
      },
      {
        t: duration,
        pose: dribblePose(startX, startZ, driveYaw, finishHand, 'receive', { low: true, stride: 0.5 }),
        label: 'Reset',
      },
    );

    const h = finishHand;
    const palm = h === 'lh' ? 'lhPalm' : 'rhPalm';
    ballSegments.push(
      { kind: 'dribble', from: 0.0, to: 0.95, actor: 'player', fromHand: h, toHand: h, floor: [midX + s * 0.15, midZ + 0.1] },
      { kind: 'dribble', from: 0.95, to: 1.62, actor: 'player', fromHand: h, toHand: h, floor: [burstX - s * 0.1, burstZ - 0.25] },
      { kind: 'hold', from: 1.62, to: 3.98, actor: 'player', hand: 'both' },
      { kind: 'hold', from: 3.98, to: 4.22, actor: 'player', hand: h },
      { kind: 'shot', from: 4.22, to: 5.85, actor: 'player', fromHand: h, bankPoint: bankPt, rimFrac: 0.52, dropFloor: [0, 0.35] },
      { kind: 'hold', from: 5.85, to: duration, actor: 'player', hand: palm },
    );
  } else {
    // Pro Hop / Bump & Finish: drive middle -> gather airborne lateral hop away from cone/Brother -> land wide on 2 feet -> glass finish!
    const hopAirPose = {
      p: [s * 1.38, PH + 0.20, 1.68] as [number, number, number],
      yaw: rimYaw,
      lean: 14,
      bend: -s * 10,
      la: footAt(s * 1.38, 1.68, rimYaw, 0.06, -0.24, B.ankle + 0.18),
      ra: footAt(s * 1.38, 1.68, rimYaw, 0.06, 0.24, B.ankle + 0.18),
      lft: 22,
      rft: 22,
      lh: { r: [0.24, -0.05, -0.10] as [number, number, number] },
      rh: { r: [0.24, -0.05, 0.10] as [number, number, number] },
    };

    playerKeys.push(
      {
        t: 0.0,
        pose: dribblePose(startX, startZ, faceYaw(startX, startZ, s * 0.8, 2.2), finishHand, 'receive', { low: true, stride: 0.4 }),
        label: 'Drive middle toward obstacle',
      },
      {
        t: 0.92,
        pose: dribblePose(midX, midZ, faceYaw(midX, midZ, s * 0.7, 2.0), finishHand, 'push', { low: true, stride: -0.8, lean: 28 }),
        label: 'Attack lane seam',
      },
      {
        t: 1.62,
        pose: dribblePose(burstX, burstZ, faceYaw(burstX, burstZ, 0, 0), finishHand, 'push', { low: true, stride: 0.75, lean: 28 }),
        label: isPartner ? 'Initiate shoulder-to-chest bump' : 'Gather at cone',
      },
      {
        t: 2.12,
        pose: hopAirPose,
        ease: 'out',
        label: 'Lateral pro hop into open space!',
      },
      {
        t: 2.58,
        pose: twoFootGatherPose(stopX, stopZ, rimYaw, { deep: true }),
        ease: 'out',
        label: 'Land wide & low on 2 feet',
      },
      {
        t: 2.95,
        pose: twoFootGatherPose(stopX, stopZ, rimYaw, { deep: true }),
        label: 'Stay balanced (no fading away)',
      },
      {
        t: 3.42,
        pose: twoFootFinishPose(finishX, finishZ, rimYaw, finishHand, 0.46),
        ease: 'out',
        label: `Rise off 2 feet · ${s === 1 ? 'right' : 'left'} glass`,
      },
      {
        t: 4.00,
        pose: twoFootGatherPose(finishX, finishZ - 0.1, rimYaw, { deep: false }),
        ease: 'inout',
        label: 'Soft 2-foot landing',
      },
      {
        t: duration,
        pose: dribblePose(startX, startZ, faceYaw(startX, startZ, s * 0.8, 2.2), finishHand, 'receive', { low: true, stride: 0.4 }),
        label: 'Reset',
      },
    );

    const h = finishHand;
    const palm = h === 'lh' ? 'lhPalm' : 'rhPalm';
    ballSegments.push(
      { kind: 'dribble', from: 0.0, to: 0.92, actor: 'player', fromHand: h, toHand: h, floor: [midX + s * 0.15, midZ + 0.2] },
      { kind: 'dribble', from: 0.92, to: 1.72, actor: 'player', fromHand: h, toHand: h, floor: [burstX - s * 0.05, burstZ - 0.15] },
      { kind: 'hold', from: 1.72, to: 3.18, actor: 'player', hand: 'both' },
      { kind: 'hold', from: 3.18, to: 3.42, actor: 'player', hand: h },
      { kind: 'shot', from: 3.42, to: 5.05, actor: 'player', fromHand: h, bankPoint: bankPt, rimFrac: 0.52, dropFloor: [0, 0.35] },
      { kind: 'hold', from: 5.05, to: duration, actor: 'player', hand: palm },
    );
  }

  // Brother (Partner mode) defender choreography matched to each finishing drill!
  // Positions keep authentic basketball defender spacing (>= 0.90m clear on hip / help-side / side fly-by)
  // throughout the move AND loop reset so Brother never crosses through Aljim's body.
  let partnerKeys: PoseKey[] | undefined;
  if (isPartner) {
    if (opts.style === 'pace' || opts.style === 'hesi') {
      // Brother guards inside-hip on-ball at 60-70%, frozen by hesi or beaten cleanly on the outside
      const d0x = startX - s * 1.25;
      const d0z = startZ - 1.25;
      const d1x = midX - s * 1.15;
      const d1z = midZ - 1.05;
      const d2x = stopX - s * 1.15;
      const d2z = stopZ + 0.05;
      partnerKeys = [
        { t: 0.0, pose: brotherDefensePose(d0x, d0z, startX, startZ, 'ready') },
        {
          t: 1.25,
          pose: brotherDefensePose(
            opts.style === 'hesi' ? d1x - s * 0.25 : d1x,
            d1z,
            midX,
            midZ,
            'ready',
          ),
        },
        { t: 2.55, pose: brotherDefensePose(d2x, d2z, stopX, stopZ, 'contest'), ease: 'inout' },
        { t: 3.35, pose: brotherDefensePose(d2x - s * 0.18, Math.max(0.45, d2z - 0.35), finishX, finishZ, 'vertical') },
        { t: 4.35, pose: brotherDefensePose(d1x - s * 1.15, d1z - 0.85, startX, startZ, 'ready'), ease: 'inout' },
        { t: duration, pose: brotherDefensePose(d0x, d0z, startX, startZ, 'ready') },
      ];
    } else if (opts.style === 'stride') {
      // Brother waits cleanly on the opposite/middle side of the paint with vertical arms
      partnerKeys = [
        { t: 0.0, pose: brotherDefensePose(-s * 0.22, 0.95, startX, startZ, 'ready') },
        { t: 2.35, pose: brotherDefensePose(s * 0.08, 0.82, stopX, stopZ, 'vertical') },
        { t: 3.65, pose: brotherDefensePose(-s * 0.10, 0.68, finishX, finishZ, 'vertical') },
        { t: duration, pose: brotherDefensePose(-s * 0.22, 0.95, startX, startZ, 'ready') },
      ];
    } else if (opts.style === 'jumpstopFake') {
      // Brother rotates to rim-side, bites & jumps PAST Aljim's high/outside shoulder (never through chest),
      // leaving the inside lane wide open for Aljim's step-through!
      partnerKeys = [
        { t: 0.0, pose: brotherDefensePose(-s * 0.55, 1.35, startX, startZ, 'ready') },
        { t: 1.72, pose: brotherDefensePose(s * 0.32, 0.92, stopX, stopZ, 'contest'), ease: 'inout' },
        { t: 2.55, pose: brotherDefensePose(s * 0.55, 1.88, stopX, stopZ, 'jumpContest'), ease: 'out' },
        { t: 3.25, pose: brotherDefensePose(s * 0.45, 2.32, stopX, stopZ, 'ready'), ease: 'in' },
        { t: 4.30, pose: brotherDefensePose(s * 0.30, 2.15, finishX, finishZ, 'ready') },
        { t: duration, pose: brotherDefensePose(-s * 0.55, 1.35, startX, startZ, 'ready') },
      ];
    } else {
      // Pro hop / bump: Brother meets on inside hip while Aljim pro-hops laterally OUTWARD
      partnerKeys = [
        { t: 0.0, pose: brotherDefensePose(s * 0.55, 2.45, startX, startZ, 'ready') },
        { t: 1.65, pose: brotherDefensePose(s * 0.28, 1.72, burstX, burstZ, 'ready') },
        { t: 2.65, pose: brotherDefensePose(s * 0.22, 1.35, stopX, stopZ, 'contest') },
        { t: 3.45, pose: brotherDefensePose(s * 0.02, 0.92, finishX, finishZ, 'vertical') },
        { t: duration, pose: brotherDefensePose(s * 0.55, 2.45, startX, startZ, 'ready') },
      ];
    }
  }

  // Dynamic 3-angle camera choreography: Wide Court -> Low Baseline Footwork -> Rim & Glass -> Reset Glide
  const camKeys: CamKey[] = [
    {
      t: 0.0,
      pos: [s * 7.4, 4.9, 8.8],
      target: [s * 1.6, 1.2, 2.6],
      fov: 44,
      angleLabel: 'Wing Court Setup',
    },
    {
      t: isFake ? 1.55 : 1.75,
      pos: [s * 4.2, 1.35, 0.35],
      target: [stopX * 0.85, 0.85, stopZ + 0.15],
      fov: 40,
      angleLabel: isFake ? '2-Foot Stop + Fake' : 'Footwork & 2-Foot Plant',
    },
    {
      t: isFake ? 3.55 : 2.95,
      pos: [-s * 3.1, 3.1, 3.2],
      target: [s * 0.3, 2.45, 0.2],
      fov: 43,
      angleLabel: 'Rim & Glass Finish',
    },
    {
      t: duration - 0.85,
      pos: [s * 7.4, 4.9, 8.8],
      target: [s * 1.6, 1.2, 2.6],
      fov: 44,
      angleLabel: 'Wing Court Setup',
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
      cone: !isPartner && opts.style === 'prohop' ? [s * 0.65, 1.78] : undefined,
    },
    playerKeys,
    partnerKeys,
    ballSegments,
    camKeys,
    focusCenter: [s * 1.5, 2.4],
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
    const mz = 0.42;
    return [
      {
        id: 'mikan-2ft',
        title: '2-Foot Mikan (R ↔ L)',
        duration: dur,
        caption: isPartner
          ? 'With Brother: light hand contest at the block — jump strictly off TWO feet every rep, ball high above shoulders.'
          : 'Alternate right & left blocks jumping strictly off TWO feet — keep the ball high above your shoulders.',
        guides: {
          twoFootStops: [
            { x: rx, z: mz, yawDeg: faceYaw(rx, mz, 0, 0) },
            { x: lx, z: mz, yawDeg: faceYaw(lx, mz, 0, 0) },
          ],
          path: [
            [rx, mz],
            [0, 0.55],
            [lx, mz],
          ],
        },
        playerKeys: [
          { t: 0.0, pose: twoFootGatherPose(rx, mz, faceYaw(rx, mz, 0, 0), { deep: true, ballHigh: true }), label: 'Load on 2 feet (right block)' },
          { t: 0.50, pose: twoFootFinishPose(rx - 0.12, mz - 0.08, faceYaw(rx, mz, 0, 0), 'rh', 0.42), ease: 'out', label: '2-foot jump · right hand off glass' },
          { t: 1.15, pose: twoFootGatherPose(0.28, 0.48, 0, { deep: false, ballHigh: true }), ease: 'inout', label: 'Land softly on 2 feet · catch high' },
          { t: 1.85, pose: twoFootGatherPose(lx, mz, faceYaw(lx, mz, 0, 0), { deep: true, ballHigh: true }), ease: 'inout', label: 'Load on 2 feet (left block)' },
          { t: 2.35, pose: twoFootFinishPose(lx + 0.12, mz - 0.08, faceYaw(lx, mz, 0, 0), 'lh', 0.42), ease: 'out', label: '2-foot jump · left hand off glass' },
          { t: 3.15, pose: twoFootGatherPose(-0.28, 0.48, 0, { deep: false, ballHigh: true }), ease: 'inout', label: 'Soft 2-foot catch · keep ball high' },
          { t: dur, pose: twoFootGatherPose(rx, mz, faceYaw(rx, mz, 0, 0), { deep: true, ballHigh: true }), label: 'Continuous rhythm' },
        ],
        partnerKeys: isPartner
          ? [
              { t: 0.0, pose: brotherDefensePose(0.0, 1.45, rx, mz, 'contest') },
              { t: 1.15, pose: brotherDefensePose(0.0, 1.45, 0, 0.4, 'ready') },
              { t: 2.35, pose: brotherDefensePose(0.0, 1.45, lx, mz, 'contest') },
              { t: dur, pose: brotherDefensePose(0.0, 1.45, rx, mz, 'contest') },
            ]
          : undefined,
        ballSegments: [
          { kind: 'hold', from: 0.0, to: 0.50, actor: 'player', hand: 'rh' },
          { kind: 'shot', from: 0.50, to: 1.65, actor: 'player', fromHand: 'rh', bankPoint: [0.24, 3.34], rimFrac: 0.52, catchByPlayer: 'both' },
          { kind: 'hold', from: 1.65, to: 2.35, actor: 'player', hand: 'lh' },
          { kind: 'shot', from: 2.35, to: 3.60, actor: 'player', fromHand: 'lh', bankPoint: [-0.24, 3.34], rimFrac: 0.52, catchByPlayer: 'both' },
          { kind: 'hold', from: 3.60, to: dur, actor: 'player', hand: 'both' },
        ],
        camKeys: [
          { t: 0.0, pos: [3.2, 2.75, 4.8], target: [0, 2.0, 0.15], fov: 44, angleLabel: 'Front Key View' },
          { t: 1.5, pos: [-4.5, 1.9, 3.2], target: [0, 1.85, 0.2], fov: 44, angleLabel: '2-Foot Landing Angle' },
          { t: 3.0, pos: [3.1, 3.45, 3.9], target: [0, 2.55, 0.0], fov: 43, angleLabel: 'Rim & Glass Angle' },
        ],
        focusCenter: [0, 0.5],
      },
    ];
  },

  'aljim-mikan-rev-2ft': (partnerMode) => {
    const isPartner = partnerMode === 'partner';
    const dur = 4.8;
    const rx = 0.76;
    const lx = -0.76;
    const mz = -0.18; // Under the hoop using rim for protection!
    return [
      {
        id: 'mikan-rev-2ft',
        title: '2-Foot Reverse Mikan',
        duration: dur,
        caption: isPartner
          ? 'With Brother vertical under the rim: use the rim to shield the ball and explode strictly off TWO feet.'
          : 'Back to baseline under the hoop — shield with the rim and absorb every landing softly on TWO feet.',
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
          { t: 0.55, pose: twoFootFinishPose(rx - 0.12, mz + 0.04, 155, 'rh', 0.42, true), ease: 'out', label: 'Reverse finish off glass (2-foot jump)' },
          { t: 1.25, pose: twoFootGatherPose(0.25, 0.1, 180, { deep: false, ballHigh: true }), ease: 'inout', label: 'Absorb softly on 2 feet' },
          { t: 2.0, pose: twoFootGatherPose(lx, mz, -155, { deep: true, ballHigh: true }), ease: 'inout', label: 'Load 2 feet under rim (left)' },
          { t: 2.55, pose: twoFootFinishPose(lx + 0.12, mz + 0.04, -155, 'lh', 0.42, true), ease: 'out', label: 'Reverse left finish (shield with rim)' },
          { t: 3.35, pose: twoFootGatherPose(-0.25, 0.1, 180, { deep: false, ballHigh: true }), ease: 'inout', label: 'Soft 2-foot catch under rim' },
          { t: dur, pose: twoFootGatherPose(rx, mz, 155, { deep: true, ballHigh: true }), label: 'Continuous reverse rhythm' },
        ],
        partnerKeys: isPartner
          ? [
              { t: 0.0, pose: brotherDefensePose(0.0, 0.96, 0, -0.3, 'vertical') },
              { t: 2.4, pose: brotherDefensePose(0.0, 0.96, 0, -0.3, 'vertical') },
              { t: dur, pose: brotherDefensePose(0.0, 0.96, 0, -0.3, 'vertical') },
            ]
          : undefined,
        ballSegments: [
          { kind: 'hold', from: 0.0, to: 0.55, actor: 'player', hand: 'rh' },
          { kind: 'shot', from: 0.55, to: 1.75, actor: 'player', fromHand: 'rh', bankPoint: [0.26, 3.32], rimFrac: 0.52, catchByPlayer: 'both' },
          { kind: 'hold', from: 1.75, to: 2.55, actor: 'player', hand: 'lh' },
          { kind: 'shot', from: 2.55, to: 3.80, actor: 'player', fromHand: 'lh', bankPoint: [-0.26, 3.32], rimFrac: 0.52, catchByPlayer: 'both' },
          { kind: 'hold', from: 3.80, to: dur, actor: 'player', hand: 'both' },
        ],
        camKeys: [
          { t: 0.0, pos: [3.6, 2.2, 2.6], target: [0, 2.0, -0.1], fov: 44, angleLabel: 'Baseline Side View' },
          { t: 1.8, pos: [-3.5, 1.45, 2.1], target: [0, 1.5, -0.15], fov: 42, angleLabel: 'Under-Rim Footwork' },
          { t: 3.3, pos: [0.2, 3.4, 4.2], target: [0, 2.45, -0.15], fov: 43, angleLabel: 'Rim Protection Angle' },
        ],
        focusCenter: [0, 0.2],
      },
    ];
  },

  /* ========== BLOCK 2: Form & Range Ladder ========== */
  'aljim-form-shooting': (partnerMode) => {
    const isPartner = partnerMode === 'partner';
    const dur = 4.6;
    const sz = 1.45; // ~4.7 ft straight in front of rim
    return [
      {
        id: 'form-shooting',
        title: 'Lefty Form Shot (4 ft)',
        duration: dur,
        caption: isPartner
          ? 'With Brother feeding crisp passes to your left shooting pocket: high arc, elbow under ball, hold follow-through.'
          : '4 ft straight on: left elbow aligned under ball, hips & ball rising together, soft gooseneck follow-through.',
        guides: {
          startSpot: [0, sz],
          twoFootStops: [{ x: 0, z: sz, yawDeg: 0 }],
        },
        playerKeys: [
          { t: 0.0, pose: leftyPocketPose(0, sz, 0, true), label: '4 ft front of rim · load hips' },
          { t: 0.85, pose: leftySetPointPose(0, sz, 0, 0.02), ease: 'inout', label: 'Pause at set point · left elbow under ball' },
          { t: 1.35, pose: leftySetPointPose(0, sz, 0, 0.04), label: 'Check right guide hand (no thumb flick)' },
          { t: 1.72, pose: leftyReleasePose(0, sz, 0, 0.09), ease: 'out', label: 'High-arc left-hand release' },
          { t: 2.30, pose: leftyHoldFollowPose(0, sz, 0), ease: 'inout', label: 'Hold gooseneck until swish' },
          { t: 3.85, pose: leftyHoldFollowPose(0, sz, 0), label: 'Clean swish' },
          { t: dur, pose: leftyPocketPose(0, sz, 0, true), label: 'Reset into pocket' },
        ],
        partnerKeys: isPartner
          ? [
              { t: 0.0, pose: brotherDefensePose(1.35, 0.45, 0, sz, 'passRelease') },
              { t: 1.7, pose: brotherDefensePose(0.55, 0.35, 0, 0, 'ready') },
              { t: 3.35, pose: brotherDefensePose(0.45, 0.40, 0, sz, 'passWindup') },
              { t: 3.95, pose: brotherDefensePose(0.55, 0.45, 0, sz, 'passRelease') },
              { t: dur, pose: brotherDefensePose(1.35, 0.45, 0, sz, 'passRelease') },
            ]
          : undefined,
        ballSegments: [
          { kind: 'hold', from: 0.0, to: 1.40, actor: 'player', hand: 'both' },
          { kind: 'hold', from: 1.40, to: 1.72, actor: 'player', hand: 'lh' },
          {
            kind: 'shot',
            from: 1.72,
            to: 3.55,
            actor: 'player',
            fromHand: 'lh',
            arcPeakY: 4.15,
            rimFrac: 0.62,
            catchByPartner: isPartner,
            dropFloor: [0, 0.65],
          },
          ...(isPartner
            ? [
                {
                  kind: 'pass' as const,
                  from: 3.55,
                  to: 4.35,
                  fromActor: 'partner' as const,
                  fromHand: 'rh' as const,
                  toActor: 'player' as const,
                  toHand: 'both' as const,
                  arcLift: 0.22,
                },
                { kind: 'hold' as const, from: 4.35, to: dur, actor: 'player' as const, hand: 'both' as const },
              ]
            : [{ kind: 'hold' as const, from: 3.55, to: dur, actor: 'player' as const, hand: 'both' as const }]),
        ],
        camKeys: [
          { t: 0.0, pos: [-3.4, 2.0, 2.6], target: [0, 1.75, 0.85], fov: 42, angleLabel: 'Left Shooting Side View' },
          { t: 1.3, pos: [-2.8, 2.9, 3.6], target: [0, 2.6, 0.4], fov: 44, angleLabel: 'Elbow & High Arc View' },
          { t: 2.8, pos: [2.6, 2.6, 3.4], target: [0, 2.35, 0.4], fov: 43, angleLabel: 'Guide-Hand Check' },
        ],
        focusCenter: [0, 1.1],
      },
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
      const dur = 4.4;
      return {
        id,
        title,
        duration: dur,
        caption: isPartner
          ? `With Brother rebounding & feeding rapidly: 3 clean swishes at ${title} to climb back. Zero chest-pushing.`
          : `Ladder rung ${title}: groove effortless leg-to-shot power — stop climbing if you push from your chest.`,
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
          { t: 0.72, pose: leftySetPointPose(0, z, 0, airLift * 0.4), ease: 'inout', label: 'Hips & ball rise together' },
          { t: 1.15, pose: leftyReleasePose(0, z, 0, airLift), ease: 'out', label: 'Clean lefty release' },
          { t: 1.78, pose: leftyHoldFollowPose(0, z, 0), ease: 'inout', label: 'Land balanced · hold gooseneck' },
          { t: 3.6, pose: leftyHoldFollowPose(0, z, 0), label: 'Swish · step back after 3 makes' },
          { t: dur, pose: leftyPocketPose(0, z, 0, true), label: 'Next rep' },
        ],
        partnerKeys: isPartner
          ? [
              { t: 0.0, pose: brotherDefensePose(0.9, 0.5, 0, z, 'passRelease') },
              { t: 1.4, pose: brotherDefensePose(0.4, 0.45, 0, 0, 'ready') },
              { t: 3.25, pose: brotherDefensePose(0.4, 0.55, 0, z, 'passWindup') },
              { t: 3.85, pose: brotherDefensePose(0.45, 0.65, 0, z, 'passRelease') },
              { t: dur, pose: brotherDefensePose(0.9, 0.5, 0, z, 'passRelease') },
            ]
          : undefined,
        ballSegments: [
          { kind: 'hold', from: 0.0, to: 0.85, actor: 'player', hand: 'both' },
          { kind: 'hold', from: 0.85, to: 1.15, actor: 'player', hand: 'lh' },
          {
            kind: 'shot',
            from: 1.15,
            to: 3.35,
            actor: 'player',
            fromHand: 'lh',
            rimFrac: 0.64,
            catchByPartner: isPartner,
            dropFloor: [0, 0.6],
          },
          ...(isPartner
            ? [
                {
                  kind: 'pass' as const,
                  from: 3.35,
                  to: 4.15,
                  fromActor: 'partner' as const,
                  fromHand: 'rh' as const,
                  toActor: 'player' as const,
                  toHand: 'both' as const,
                  arcLift: 0.3,
                },
                { kind: 'hold' as const, from: 4.15, to: dur, actor: 'player' as const, hand: 'both' as const },
              ]
            : [{ kind: 'hold' as const, from: 3.35, to: dur, actor: 'player' as const, hand: 'both' as const }]),
        ],
        camKeys: [
          { t: 0.0, pos: [-5.6, 3.2, z + 3.2], target: [0, 1.5, z * 0.55], fov: 44, angleLabel: `${title} Setup` },
          { t: 1.2, pos: [-4.4, 3.8, z * 0.55 + 2.8], target: [0, 2.5, z * 0.35], fov: 45, angleLabel: 'Lefty Arc & Swish' },
        ],
        focusCenter: [0, z * 0.55],
      };
    };
    return [
      makeRung('ladder-6ft', '6 ft (Paint)', 1.9, 0.12),
      makeRung('ladder-ft', '14 ft (FT Line)', 4.35, 0.20),
      makeRung('ladder-3pt', '3PT (Top of Key)', 7.1, 0.26),
    ];
  },

  /* ========== BLOCK 3: Handles & Pace Attacks ========== */
  'aljim-pace-stop-r': (partnerMode) => [
    buildFinishingRead({
      id: 'pace-stop-r',
      title: 'Slow → Fast (Right)',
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
      title: 'Slow → Fast (Left)',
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
      title: 'Float Hesi → Right',
      side: 1,
      style: 'hesi',
      partnerMode,
      captionSolo: 'Float hesitation (eyes up, ball hangs at hip) or wide inside-out fake → drop inside shoulder → 2-foot right finish.',
      captionPartner: 'With Brother at 70% on-ball: freeze his stance with the float hesi, attack his top foot at an angle, finish off 2 feet.',
    }),
  ],

  'aljim-hesi-burst-l': (partnerMode) => [
    buildFinishingRead({
      id: 'hesi-burst-l',
      title: 'Float Hesi → Left',
      side: -1,
      style: 'hesi',
      partnerMode,
      captionSolo: 'Sell float hesi / inside-out fake toward middle → burst wide left past lane line → balanced 2-foot finish.',
      captionPartner: 'With Brother at 70%: shift his weight middle on the hesi, burst past his hip left, rise strictly off 2 feet.',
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
      id: 'prohop-bump-r',
      title: 'Pro Hop / Bump (Right)',
      side: 1,
      style: 'prohop',
      partnerMode,
      captionSolo: 'Drive middle-right at lane cone → gather into explosive lateral pro hop onto 2 feet away from obstacle → glass finish.',
      captionPartner: 'With Brother riding your hip: initiate shoulder-to-chest bump or pro-hop laterally into space & finish off 2 feet.',
    }),
  ],

  'aljim-prohop-bump-l': (partnerMode) => [
    buildFinishingRead({
      id: 'prohop-bump-l',
      title: 'Pro Hop / Bump (Left)',
      side: -1,
      style: 'prohop',
      partnerMode,
      captionSolo: 'Drive middle-left toward cone → lateral pro hop onto both feet staying low & balanced → finish off left glass.',
      captionPartner: 'With Brother applying controlled contact: absorb/initiate bump with inside shoulder, land wide on 2 feet, finish strong left.',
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
      { x: rx, z: rz, yaw: rYaw, y: 0.80, w: 0.24, lf: 0.42, rf: -0.06, lean: 24, twist: 14 },
      { lh: { r: [0.34, -0.14, -0.08] }, rh: { r: [0.32, -0.14, 0.08] } },
    );
    const readA: DrillReadSpec = {
      id: 'elbow-jab',
      title: 'Right Elbow · Jab Jumper',
      duration: 5.0,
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
        { t: 0.72, pose: jabPose, ease: 'out', label: 'Sharp jab step (freeze defender)' },
        { t: 1.32, pose: leftyPocketPose(rx, rz, rYaw, true), ease: 'inout', label: 'Snap back · load hips' },
        { t: 1.78, pose: leftySetPointPose(rx, rz, rYaw, 0.14), ease: 'inout', label: 'Elevate straight up' },
        { t: 2.15, pose: leftyReleasePose(rx, rz, rYaw, 0.26), ease: 'out', label: 'Lefty mid-range release' },
        { t: 2.75, pose: leftyHoldFollowPose(rx, rz, rYaw), ease: 'inout', label: 'Hold follow-through' },
        { t: 5.0, pose: leftyPocketPose(rx, rz, rYaw, false), label: 'Reset elbow' },
      ],
      partnerKeys: isPartner
        ? [
            { t: 0.0, pose: brotherDefensePose(1.2, 2.3, rx, rz, 'passRelease') },
            { t: 0.78, pose: brotherDefensePose(1.6, 2.8, rx, rz, 'ready') },
            { t: 2.15, pose: brotherDefensePose(1.75, 3.1, rx, rz, 'contest') },
            { t: 3.85, pose: brotherDefensePose(0.5, 0.8, 0, 0, 'passWindup') },
            { t: 5.0, pose: brotherDefensePose(1.2, 2.3, rx, rz, 'passRelease') },
          ]
        : undefined,
      ballSegments: [
        { kind: 'hold', from: 0.0, to: 1.85, actor: 'player', hand: 'both' },
        { kind: 'hold', from: 1.85, to: 2.15, actor: 'player', hand: 'lh' },
        { kind: 'shot', from: 2.15, to: 4.35, actor: 'player', fromHand: 'lh', rimFrac: 0.62, catchByPartner: isPartner, dropFloor: [0.3, 0.5] },
        { kind: 'hold', from: 4.35, to: 5.0, actor: isPartner ? 'partner' : 'player', hand: 'both' },
      ],
      camKeys: [
        { t: 0.0, pos: [6.4, 3.8, 7.6], target: [1.4, 1.35, 3.0], fov: 44, angleLabel: 'Right Elbow Setup' },
        { t: 1.2, pos: [0.2, 2.4, 6.8], target: [1.8, 1.5, 3.2], fov: 42, angleLabel: 'Jab & Lefty Rise' },
        { t: 2.4, pos: [-2.8, 3.5, 4.8], target: [0.4, 2.4, 0.8], fov: 44, angleLabel: 'Mid-Range Arc' },
      ],
      focusCenter: [1.5, 3.2],
    };

    // Read B: Left Elbow Shot-Fake -> 1-Dribble Pull-Up (balanced 1-2 stop)
    const lx = -2.45;
    const lz = 4.225;
    const pullX = -1.25;
    const pullZ = 3.15;
    const lYaw = faceYaw(lx, lz, 0, 0);
    const pullYaw = faceYaw(pullX, pullZ, 0, 0);
    const readB: DrillReadSpec = {
      id: 'elbow-pullup',
      title: 'Left Elbow · Fake + 1-Dribble Pull-Up',
      duration: 5.4,
      caption: isPartner
        ? 'With Brother closing out hard: shot fake, 1 hard dribble into space, transfer speed cleanly into a vertical 1-2 pull-up.'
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
        { t: 0.65, pose: pumpFakePose(lx, lz, lYaw), ease: 'out', label: 'Sell sharp shot fake (eyes up)' },
        { t: 1.35, pose: dribblePose(-1.85, 3.68, faceYaw(lx, lz, pullX, pullZ), 'rh', 'push', { low: true, stride: 0.8 }), ease: 'in', label: '1 hard dribble past closeout' },
        { t: 2.02, pose: leftyPocketPose(pullX, pullZ, pullYaw, true), ease: 'out', label: 'Balanced 1-2 stop · transfer to vertical' },
        { t: 2.48, pose: leftySetPointPose(pullX, pullZ, pullYaw, 0.16), ease: 'inout', label: 'Square hips & elevate' },
        { t: 2.82, pose: leftyReleasePose(pullX, pullZ, pullYaw, 0.28), ease: 'out', label: 'Clean lefty pull-up release' },
        { t: 3.42, pose: leftyHoldFollowPose(pullX, pullZ, pullYaw), ease: 'inout', label: 'Soft balanced landing' },
        { t: 5.4, pose: leftyPocketPose(lx, lz, lYaw, false), label: 'Reset elbow' },
      ],
      partnerKeys: isPartner
        ? [
            { t: 0.0, pose: brotherDefensePose(-1.2, 2.5, lx, lz, 'passRelease') },
            { t: 0.82, pose: brotherDefensePose(-2.55, 3.25, lx, lz, 'jumpContest'), ease: 'out' },
            { t: 1.75, pose: brotherDefensePose(-3.45, 3.85, pullX, pullZ, 'ready') },
            { t: 2.85, pose: brotherDefensePose(-2.55, 3.10, pullX, pullZ, 'contest') },
            { t: 4.15, pose: brotherDefensePose(-1.25, 2.05, lx, lz, 'ready'), ease: 'inout' },
            { t: 5.4, pose: brotherDefensePose(-1.2, 2.5, lx, lz, 'passRelease') },
          ]
        : undefined,
      ballSegments: [
        { kind: 'hold', from: 0.0, to: 1.12, actor: 'player', hand: 'both' },
        { kind: 'dribble', from: 1.12, to: 1.92, actor: 'player', fromHand: 'rh', toHand: 'rh', floor: [-1.72, 3.55] },
        { kind: 'hold', from: 1.92, to: 2.52, actor: 'player', hand: 'both' },
        { kind: 'hold', from: 2.52, to: 2.82, actor: 'player', hand: 'lh' },
        { kind: 'shot', from: 2.82, to: 4.85, actor: 'player', fromHand: 'lh', rimFrac: 0.62, dropFloor: [0, 0.45] },
        { kind: 'hold', from: 4.85, to: 5.4, actor: 'player', hand: 'both' },
      ],
      camKeys: [
        { t: 0.0, pos: [-6.4, 3.8, 7.6], target: [-1.6, 1.3, 3.3], fov: 44, angleLabel: 'Left Elbow Setup' },
        { t: 1.4, pos: [-4.4, 1.5, 1.8], target: [-1.2, 1.1, 3.1], fov: 41, angleLabel: '1-2 Pull-Up Footwork' },
        { t: 2.6, pos: [2.8, 3.4, 4.6], target: [-0.2, 2.45, 0.6], fov: 44, angleLabel: 'Pull-Up Arc & Swish' },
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
      captionSolo: 'Left corner: self-toss with backspin from 2 steps inside arc, step cleanly behind the corner line & shoot lefty.',
      captionPartner: 'With Brother firing kickout passes from the paint/wing: catch low with knees loaded behind corner line & shoot.',
      camSetup: { t: 0.0, pos: [-8.6, 4.2, 6.2], target: [-4.2, 1.4, 0.5], fov: 45, angleLabel: 'Corner 3PT Spacing' },
      camFootwork: { t: 1.0, pos: [-8.4, 1.55, 3.4], target: [-6.6, 1.0, 0.15], fov: 40, angleLabel: 'Behind Corner Line' },
      camArc: { t: 1.95, pos: [-5.2, 3.8, 6.4], target: [-1.6, 2.75, 0.1], fov: 46, angleLabel: 'Corner 3 Arc' },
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
      camSetup: { t: 0.0, pos: [-8.2, 4.6, 9.2], target: [-3.0, 1.4, 3.2], fov: 44, angleLabel: 'Left Wing 3PT Arc' },
      camFootwork: { t: 1.0, pos: [-8.0, 1.6, 6.2], target: [-4.8, 1.05, 4.8], fov: 40, angleLabel: '1-2 Step-In Behind Line' },
      camArc: { t: 1.95, pos: [-2.4, 4.1, 8.6], target: [-1.2, 2.7, 1.4], fov: 46, angleLabel: 'High Arc & Swish' },
    }),
  ],

  'aljim-3pt-top': (partnerMode) => [
    buildSpotThreeRead({
      id: '3pt-top',
      title: 'Top of Key Trail 3',
      spot: [0.0, 7.15],
      startInside: [0.0, 4.6],
      partnerPassFrom: [2.8, 4.5],
      partnerContestTo: [0.85, 5.8],
      partnerMode,
      captionSolo: 'Pop out from free-throw line to top of key 3PT arc, self-toss, set feet on balance, and knock down the trail 3.',
      captionPartner: 'Pop to top of key as Brother hits you on the move — square your hips & shoot the stretch-4 trail 3.',
      camSetup: { t: 0.0, pos: [-6.4, 4.8, 11.4], target: [0, 1.4, 4.5], fov: 45, angleLabel: 'Top of Key Arc' },
      camFootwork: { t: 1.0, pos: [-3.8, 1.6, 8.8], target: [0, 1.15, 7.0], fov: 40, angleLabel: 'Lefty Alignment' },
      camArc: { t: 1.95, pos: [-4.2, 4.4, 8.4], target: [0, 2.8, 2.2], fov: 46, angleLabel: 'Trail-4 Arc' },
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
      camSetup: { t: 0.0, pos: [8.2, 4.6, 9.2], target: [3.0, 1.4, 3.2], fov: 44, angleLabel: 'Right Wing 3PT Arc' },
      camFootwork: { t: 1.0, pos: [2.2, 1.6, 8.0], target: [4.9, 1.1, 4.9], fov: 40, angleLabel: 'Left Shooting Side Check' },
      camArc: { t: 1.95, pos: [2.4, 4.1, 8.6], target: [1.2, 2.7, 1.4], fov: 46, angleLabel: 'High Arc & Swish' },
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
      camSetup: { t: 0.0, pos: [8.6, 4.2, 6.2], target: [4.2, 1.4, 0.5], fov: 45, angleLabel: 'Right Corner Spacing' },
      camFootwork: { t: 1.0, pos: [4.2, 1.6, 3.6], target: [6.8, 1.1, 0.15], fov: 40, angleLabel: 'Left Elbow Alignment' },
      camArc: { t: 1.95, pos: [5.2, 3.8, 6.4], target: [1.6, 2.75, 0.1], fov: 46, angleLabel: 'Corner 3 Arc' },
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
        camSetup: { t: 0.0, pos: [-7.8, 5.2, 10.0], target: [-2.4, 1.2, 3.4], fov: 46, angleLabel: 'Paint → Wing Pop Path' },
        camFootwork: { t: 1.0, pos: [-7.8, 1.65, 6.6], target: [-4.9, 1.1, 4.9], fov: 41, angleLabel: 'Gather Behind 3PT Line' },
        camArc: { t: 2.0, pos: [-2.2, 4.2, 8.6], target: [-1.2, 2.7, 1.5], fov: 46, angleLabel: 'Pop-Out 3 Arc' },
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
        camSetup: { t: 0.0, pos: [8.8, 4.8, 7.6], target: [3.8, 1.2, 0.8], fov: 46, angleLabel: 'Dunker → Corner Drift' },
        camFootwork: { t: 1.0, pos: [4.5, 1.6, 3.8], target: [6.8, 1.1, 0.15], fov: 40, angleLabel: 'Corner Balance Check' },
        camArc: { t: 2.0, pos: [5.2, 3.8, 6.4], target: [1.6, 2.75, 0.1], fov: 46, angleLabel: 'Corner Swish' },
      }),
    ];
  },

  /* ========== BLOCK 6: Live-Read Hybrid Combos ========== */
  'aljim-live-wing-read': (partnerMode) => {
    const isPartner = partnerMode === 'partner';

    // Read A: Defender sags -> Catch & Shoot 3 (Left Wing)
    const readA = buildSpotThreeRead({
      id: 'wing-read-shoot',
      title: 'Read A · Sag → Shoot 3',
      spot: [-5.05, 5.05],
      startInside: [-3.9, 3.9],
      partnerPassFrom: [-0.6, 2.2],
      partnerContestTo: [-2.6, 3.2], // Sags off!
      partnerMode,
      captionSolo: 'Odd reps (95% speed): catch & shoot rhythm 3 from the wing.',
      captionPartner: 'Live closeout Read A: Brother sags off on the pass → punish space immediately with the lefty 3.',
      camSetup: { t: 0.0, pos: [-8.2, 4.6, 9.2], target: [-2.8, 1.4, 3.2], fov: 44, angleLabel: 'Read A · Defender Sags' },
      camFootwork: { t: 1.05, pos: [-7.8, 1.65, 6.5], target: [-4.9, 1.1, 4.9], fov: 41, angleLabel: 'Quick Rhythm Load' },
      camArc: { t: 1.95, pos: [-2.2, 4.2, 8.6], target: [-1.1, 2.7, 1.4], fov: 46, angleLabel: 'Catch & Shoot 3' },
    });

    // Read B: Hard Closeout -> Shot-Fake -> 1-Dribble Middle -> Float Hesi -> Pro-Hop 2-Foot Finish
    const durB = 5.8;
    const sx = 5.05;
    const sz = 5.05;
    const midX = 2.65;
    const midZ = 3.25;
    const stopX = 1.25;
    const stopZ = 1.20;
    const finX = 0.85;
    const finZ = 0.65;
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
        cone: !isPartner ? [0.55, 1.85] : undefined,
      },
      playerKeys: [
        { t: 0.0, pose: leftyPocketPose(sx, sz, wingYaw, false), label: 'Catch on right wing' },
        { t: 0.68, pose: pumpFakePose(sx, sz, wingYaw), ease: 'out', label: 'Shot-fake hard closeout!' },
        { t: 1.48, pose: dribblePose(midX, midZ, faceYaw(sx, sz, stopX, stopZ), 'lh', 'float', { low: false, stride: 0.7, twist: -14 }), ease: 'inout', label: '1 dribble middle → float hesi' },
        { t: 2.30, pose: dribblePose(1.75, 2.25, rimYaw, 'lh', 'push', { low: true, stride: -0.8, lean: 30 }), ease: 'in', label: 'Burst past closeout hip' },
        { t: 2.88, pose: twoFootGatherPose(stopX, stopZ, rimYaw, { deep: true }), ease: 'out', label: 'Pro-hop onto 2 feet outside arc!' },
        { t: 3.55, pose: twoFootFinishPose(finX, finZ, rimYaw, 'rh', 0.46), ease: 'out', label: '2-foot glass finish' },
        { t: 4.18, pose: twoFootGatherPose(finX, finZ - 0.1, rimYaw, { deep: false }), ease: 'inout', label: 'Soft 2-foot landing' },
        { t: durB, pose: leftyPocketPose(sx, sz, wingYaw, false), label: 'Reset wing' },
      ],
      partnerKeys: isPartner
        ? [
            { t: 0.0, pose: brotherDefensePose(1.6, 2.2, sx, sz, 'passRelease') },
            { t: 0.85, pose: brotherDefensePose(4.65, 3.95, sx, sz, 'jumpContest'), ease: 'out' },
            { t: 1.85, pose: brotherDefensePose(5.55, 4.25, midX, midZ, 'ready') },
            { t: 3.35, pose: brotherDefensePose(2.55, 2.25, stopX, stopZ, 'contest') },
            { t: 4.65, pose: brotherDefensePose(1.05, 2.15, sx, sz, 'ready'), ease: 'inout' },
            { t: durB, pose: brotherDefensePose(1.6, 2.2, sx, sz, 'passRelease') },
          ]
        : undefined,
      ballSegments: [
        { kind: 'hold', from: 0.0, to: 1.02, actor: 'player', hand: 'both' },
        { kind: 'dribble', from: 1.02, to: 1.65, actor: 'player', fromHand: 'lh', toHand: 'lh', floor: [3.6, 4.0] },
        { kind: 'dribble', from: 1.65, to: 2.52, actor: 'player', fromHand: 'lh', toHand: 'lh', floor: [1.9, 2.4] },
        { kind: 'hold', from: 2.52, to: 3.32, actor: 'player', hand: 'both' },
        { kind: 'hold', from: 3.32, to: 3.55, actor: 'player', hand: 'rh' },
        { kind: 'shot', from: 3.55, to: 5.35, actor: 'player', fromHand: 'rh', bankPoint: [0.24, 3.34], rimFrac: 0.52, dropFloor: [0, 0.35] },
        { kind: 'hold', from: 5.35, to: durB, actor: 'player', hand: 'both' },
      ],
      camKeys: [
        { t: 0.0, pos: [8.0, 4.6, 9.0], target: [2.4, 1.35, 3.0], fov: 44, angleLabel: 'Read B · Hard Closeout' },
        { t: 1.8, pos: [4.2, 1.45, 0.45], target: [1.2, 0.9, 1.3], fov: 41, angleLabel: 'Pro-Hop 2-Foot Gather' },
        { t: 3.15, pos: [-3.0, 3.2, 3.3], target: [0.3, 2.45, 0.2], fov: 44, angleLabel: '2-Foot Rim Finish' },
      ],
      focusCenter: [2.1, 2.8],
    };

    return [readA, readB];
  },

  'aljim-live-elbow-read': (partnerMode) => {
    const isPartner = partnerMode === 'partner';

    // Read A: High-Post / Trail-4 Jab & Pull-Up
    const readA: DrillReadSpec = {
      id: 'elbow-read-pullup',
      title: 'Read A · Jab & Pull-Up',
      duration: 4.8,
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
          t: 0.72,
          pose: athleticPose(
            { x: -2.45, z: 4.225, yaw: faceYaw(-2.45, 4.225, 0, 0), y: 0.80, lf: 0.42, rf: -0.06, lean: 22 },
            { lh: { r: [0.34, -0.14, -0.08] }, rh: { r: [0.32, -0.14, 0.08] } },
          ),
          ease: 'out',
          label: 'Jab step · read defender cushion',
        },
        { t: 1.32, pose: leftyPocketPose(-2.45, 4.225, faceYaw(-2.45, 4.225, 0, 0), true), label: 'Defender stays back → load' },
        { t: 1.80, pose: leftySetPointPose(-2.45, 4.225, faceYaw(-2.45, 4.225, 0, 0), 0.14), label: 'Elevate on balance' },
        { t: 2.15, pose: leftyReleasePose(-2.45, 4.225, faceYaw(-2.45, 4.225, 0, 0), 0.26), ease: 'out', label: 'Lefty jumper release' },
        { t: 2.75, pose: leftyHoldFollowPose(-2.45, 4.225, faceYaw(-2.45, 4.225, 0, 0)), label: 'Hold follow-through' },
        { t: 4.8, pose: leftyPocketPose(-2.45, 4.225, faceYaw(-2.45, 4.225, 0, 0), false), label: 'Reset high post' },
      ],
      partnerKeys: isPartner
        ? [
            { t: 0.0, pose: brotherDefensePose(-1.25, 2.55, -2.45, 4.225, 'ready') },
            { t: 0.8, pose: brotherDefensePose(-1.15, 2.35, -2.45, 4.225, 'ready') },
            { t: 2.15, pose: brotherDefensePose(-1.55, 2.95, -2.45, 4.225, 'contest') },
            { t: 4.8, pose: brotherDefensePose(-1.25, 2.55, -2.45, 4.225, 'ready') },
          ]
        : undefined,
      ballSegments: [
        { kind: 'hold', from: 0.0, to: 1.85, actor: 'player', hand: 'both' },
        { kind: 'hold', from: 1.85, to: 2.15, actor: 'player', hand: 'lh' },
        { kind: 'shot', from: 2.15, to: 4.35, actor: 'player', fromHand: 'lh', rimFrac: 0.62, dropFloor: [0, 0.5] },
        { kind: 'hold', from: 4.35, to: 4.8, actor: 'player', hand: 'both' },
      ],
      camKeys: [
        { t: 0.0, pos: [-6.4, 3.8, 7.6], target: [-1.4, 1.35, 3.0], fov: 44, angleLabel: 'High-Post Read A' },
        { t: 1.6, pos: [2.6, 3.4, 5.2], target: [-0.6, 2.35, 1.4], fov: 44, angleLabel: 'Jumper Arc' },
      ],
      focusCenter: [-1.5, 3.0],
    };

    // Read B: 2-Dribble Downhill Attack -> Stride Stop + Pump Fake + Step-Through 2-Foot Finish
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
    const dur = 5.4;
    const fz = 4.35; // Just behind FIBA free-throw line (z = 4.225 m)!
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
          { t: 0.45, pose: dribblePose(0, fz, 0, 'lh', 'push', { low: false, lean: 12 }), label: 'Calm dribble' },
          { t: 1.05, pose: dribblePose(0, fz, 0, 'lh', 'push', { low: false, lean: 12 }), label: 'Dribble 2 · deep breath out' },
          { t: 1.65, pose: leftyPocketPose(0, fz, 0, true), ease: 'inout', label: 'Bend knees · align left elbow' },
          { t: 2.20, pose: leftySetPointPose(0, fz, 0, 0.02), ease: 'inout', label: 'Smooth rise (no jumping over line)' },
          { t: 2.55, pose: leftyReleasePose(0, fz, 0, 0.06), ease: 'out', label: 'Clean lefty release · high arc' },
          { t: 3.10, pose: leftyHoldFollowPose(0, fz, 0), ease: 'inout', label: 'Hold gooseneck until net swish' },
          { t: 4.75, pose: leftyHoldFollowPose(0, fz, 0), label: 'Swish · lock in streak' },
          { t: dur, pose: dribblePose(0, fz, 0, 'lh', 'receive', { low: false, lean: 10 }), label: 'Repeat exact routine' },
        ],
        partnerKeys: isPartner
          ? [
              { t: 0.0, pose: brotherDefensePose(2.75, 1.35, 0, fz, 'ready') },
              { t: 3.2, pose: brotherDefensePose(0.55, 0.55, 0, 0, 'ready') },
              { t: 4.45, pose: brotherDefensePose(0.45, 0.65, 0, fz, 'passWindup') },
              { t: 4.95, pose: brotherDefensePose(0.55, 0.75, 0, fz, 'passRelease') },
              { t: dur, pose: brotherDefensePose(2.75, 1.35, 0, fz, 'ready') },
            ]
          : undefined,
        ballSegments: [
          { kind: 'hold', from: 0.0, to: 0.42, actor: 'player', hand: 'lhPalm' },
          { kind: 'dribble', from: 0.42, to: 0.98, actor: 'player', fromHand: 'lh', toHand: 'lh', floor: [-0.22, fz - 0.32] },
          { kind: 'dribble', from: 0.98, to: 1.54, actor: 'player', fromHand: 'lh', toHand: 'lh', floor: [-0.22, fz - 0.32] },
          { kind: 'hold', from: 1.54, to: 2.25, actor: 'player', hand: 'both' },
          { kind: 'hold', from: 2.25, to: 2.55, actor: 'player', hand: 'lh' },
          {
            kind: 'shot',
            from: 2.55,
            to: 4.60,
            actor: 'player',
            fromHand: 'lh',
            arcPeakY: 4.45,
            rimFrac: 0.64,
            catchByPartner: isPartner,
            dropFloor: [0, 0.55],
          },
          ...(isPartner
            ? [
                {
                  kind: 'pass' as const,
                  from: 4.60,
                  to: 5.25,
                  fromActor: 'partner' as const,
                  fromHand: 'rh' as const,
                  toActor: 'player' as const,
                  toHand: 'both' as const,
                  arcLift: 0.32,
                },
                { kind: 'hold' as const, from: 5.25, to: dur, actor: 'player' as const, hand: 'lhPalm' as const },
              ]
            : [{ kind: 'hold' as const, from: 4.60, to: dur, actor: 'player' as const, hand: 'lhPalm' as const }]),
        ],
        camKeys: [
          { t: 0.0, pos: [-4.2, 2.2, 6.2], target: [0, 1.35, 3.8], fov: 42, angleLabel: 'FT Line · Left Side' },
          { t: 1.8, pos: [-3.4, 3.1, 6.6], target: [0, 2.5, 1.8], fov: 44, angleLabel: 'Lefty Release & Arc' },
          { t: 3.3, pos: [2.8, 3.5, 4.4], target: [0, 2.8, 0.2], fov: 43, angleLabel: 'Rim Swish' },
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
