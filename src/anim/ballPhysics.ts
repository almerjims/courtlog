/**
 * Continuous physical basketball trajectory engine.
 *
 * Computes exact 3D ball position, realistic backspin/roll rotation, floor squash
 * deformation on dribble bounces, backboard bank caroms, and net-swish impulse
 * at any timestamp `t` (supports 60fps playback, 0.5x slow-mo, and scrubbing).
 */

import { clamp, lerp, lerp3, type Solved, type V3 } from './courtRig.ts';

export const BALL_RADIUS = 0.12; // Official size 7 basketball radius (m)
export const RIM_Y = 3.05; // Regulation rim height (10 ft = 3.05 m)
export const RIM_RADIUS = 0.225;
export const BACKBOARD_Z = -0.375; // Front glass plane relative to rim center (0, 0, 0)
const GRAVITY = 9.81;

export type BallActor = 'player' | 'partner';
export type HandAnchor = 'lh' | 'rh' | 'both' | 'lhPalm' | 'rhPalm';

export interface BallState {
  p: V3;
  /** False for bodyweight-only prep steps (e.g., 2-foot snap-down landings). */
  visible: boolean;
  /** Cumulative rotation (radians) around local [backspinX, yawY, rollZ]. */
  rot: V3;
  /** Non-uniform squash-and-stretch scale (1,1,1 in air; squashed at floor impact). */
  scale: V3;
  /** 0..1 intensity of a floor bounce ripple at [bouncePos.x, bouncePos.z]. */
  bouncePulse: number;
  bouncePos: [number, number] | null;
  /** 0..1 intensity of net swish impulse (peaks as ball drops through rim). */
  swishPulse: number;
  /** Direction vector [dx, dz] the ball was traveling through the rim (for net kick). */
  swishDir: [number, number];
  /** 0..1 flash on backboard shooter's square when a bank shot kisses glass. */
  bankPulse: number;
  bankPos: [number, number] | null;
}

export interface BallHoldSegment {
  kind: 'hold';
  from: number;
  to: number;
  actor: BallActor;
  hand: HandAnchor;
  /** Optional local offset [right, up, fwd] in meters from hand anchor. */
  offset?: V3;
}

export interface BallDribbleSegment {
  kind: 'dribble';
  from: number;
  to: number;
  actor: BallActor;
  fromHand: 'lh' | 'rh';
  toHand: 'lh' | 'rh';
  /** Exact court [x, z] spot where the basketball strikes the hardwood. */
  floor: [number, number];
  /** Fraction of segment at floor impact (default 0.44: crisp downward pound, floaty rise). */
  impactFrac?: number;
}

export interface BallShotSegment {
  kind: 'shot';
  from: number;
  to: number;
  actor: BallActor;
  fromHand: 'lh' | 'rh' | 'both';
  /** Peak arc height in meters above the floor (default auto-computed from distance). */
  arcPeakY?: number;
  /** Optional backboard kiss point `[x, y]` on `z = BACKBOARD_Z + BALL_RADIUS` before dropping through rim. */
  bankPoint?: [number, number];
  /** Fraction of `[from, to]` when ball reaches rim center (default 0.62; remainder is net drop + floor bounce). */
  rimFrac?: number;
  /** Optional floor landing spot `[x, z]` after dropping through the net. */
  dropFloor?: [number, number];
  /** If true, ball drops directly into partner's rebounding hands after net drop. */
  catchByPartner?: boolean;
  /** If true, ball drops back toward player's hands (e.g., continuous Mikan under the rim). */
  catchByPlayer?: 'lh' | 'rh' | 'both';
}

export interface BallPassSegment {
  kind: 'pass';
  from: number;
  to: number;
  fromActor: BallActor;
  fromHand: HandAnchor;
  toActor: BallActor;
  toHand: HandAnchor;
  /** Optional bounce spot [x, z] (used for self-toss with backspin or bounce pass!). */
  bounceFloor?: [number, number];
  /** Extra arc height above straight line (m). */
  arcLift?: number;
}

export interface BallHiddenSegment {
  kind: 'hidden';
  from: number;
  to: number;
}

export type BallSegment =
  | BallHoldSegment
  | BallDribbleSegment
  | BallShotSegment
  | BallPassSegment
  | BallHiddenSegment;

export interface BallEvalContext {
  playerAt: (t: number) => Solved;
  partnerAt: (t: number) => Solved | null;
}

/** Resolve exact world position of a ball held in a hand or palm. */
export function anchorBallPos(s: Solved, hand: HandAnchor, offset?: V3): V3 {
  let base: V3;
  if (hand === 'both') {
    base = [
      (s.lh[0] + s.rh[0]) * 0.5 + s.torso.F[0] * 0.05,
      (s.lh[1] + s.rh[1]) * 0.5 + 0.04,
      (s.lh[2] + s.rh[2]) * 0.5 + s.torso.F[2] * 0.05,
    ];
  } else if (hand === 'lhPalm') {
    base = [s.lh[0], Math.max(BALL_RADIUS, s.lh[1] - BALL_RADIUS - 0.01), s.lh[2]];
  } else if (hand === 'rhPalm') {
    base = [s.rh[0], Math.max(BALL_RADIUS, s.rh[1] - BALL_RADIUS - 0.01), s.rh[2]];
  } else {
    // Shooting / finishing hand cradles the ball slightly above palm
    const h = s[hand];
    base = [h[0] + s.torso.F[0] * 0.03, h[1] + BALL_RADIUS * 0.72, h[2] + s.torso.F[2] * 0.03];
  }
  if (!offset) return base;
  return [base[0] + offset[0], base[1] + offset[1], base[2] + offset[2]];
}

/**
 * Solve exact vertical trajectory under gravity from y0 to y1 over duration T
 * with a guaranteed minimum apex height `apexY`.
 */
function parabolicY(y0: number, y1: number, u: number, apexY: number): number {
  const peak = Math.max(apexY, Math.max(y0, y1) + 0.18);
  const h0 = peak - y0;
  const h1 = peak - y1;
  const s0 = Math.sqrt(Math.max(0.0001, h0));
  const s1 = Math.sqrt(Math.max(0.0001, h1));
  const uPeak = s0 / (s0 + s1);
  if (u <= uPeak) {
    const k = (uPeak - u) / Math.max(0.0001, uPeak);
    return peak - h0 * k * k;
  }
  const k = (u - uPeak) / Math.max(0.0001, 1 - uPeak);
  return peak - h1 * k * k;
}

const defaultState = (p: V3, visible = true): BallState => ({
  p,
  visible,
  rot: [0, 0, 0],
  scale: [1, 1, 1],
  bouncePulse: 0,
  bouncePos: null,
  swishPulse: 0,
  swishDir: [0, -1],
  bankPulse: 0,
  bankPos: null,
});

function getSolved(ctx: BallEvalContext, actor: BallActor, t: number): Solved {
  if (actor === 'partner') {
    return ctx.partnerAt(t) ?? ctx.playerAt(t);
  }
  return ctx.playerAt(t);
}

/** Evaluate continuous basketball physics at timestamp `t` along a sorted segment list. */
export function evaluateBall(
  segments: BallSegment[],
  t: number,
  ctx: BallEvalContext,
): BallState {
  if (segments.length === 0) {
    return defaultState(anchorBallPos(ctx.playerAt(t), 'both'));
  }

  let seg = segments[segments.length - 1];
  for (let i = 0; i < segments.length; i++) {
    if (t >= segments[i].from && t <= segments[i].to) {
      seg = segments[i];
      break;
    }
    if (t < segments[i].from) {
      seg = segments[Math.max(0, i - 1)];
      break;
    }
  }

  const dur = Math.max(0.001, seg.to - seg.from);
  const u = clamp((t - seg.from) / dur, 0, 1);

  if (seg.kind === 'hidden') {
    return defaultState([0, BALL_RADIUS, 0], false);
  }

  if (seg.kind === 'hold') {
    const s = getSolved(ctx, seg.actor, t);
    const p = anchorBallPos(s, seg.hand, seg.offset);
    return {
      ...defaultState(p),
      rot: [t * 0.4, 0, 0],
    };
  }

  if (seg.kind === 'dribble') {
    const impact = seg.impactFrac ?? 0.44;
    const sStart = getSolved(ctx, seg.actor, seg.from);
    const sNow = getSolved(ctx, seg.actor, t);
    const fromP = anchorBallPos(sStart, seg.fromHand === 'lh' ? 'lhPalm' : 'rhPalm');
    const floorP: V3 = [seg.floor[0], BALL_RADIUS, seg.floor[1]];

    let p: V3;
    if (u < impact) {
      // Gravity + wrist pound accelerates sharply downward
      const k = u / impact;
      const yCurve = k * k;
      p = [
        lerp(fromP[0], floorP[0], k),
        lerp(fromP[1], floorP[1], yCurve),
        lerp(fromP[2], floorP[2], k),
      ];
    } else {
      // Rebound decelerates smoothly into receiving hand (natural hang at top!)
      const k = (u - impact) / (1 - impact);
      const yCurve = 1 - (1 - k) * (1 - k);
      const toP = anchorBallPos(sNow, seg.toHand === 'lh' ? 'lhPalm' : 'rhPalm');
      p = [
        lerp(floorP[0], toP[0], k),
        lerp(floorP[1], toP[1], yCurve),
        lerp(floorP[2], toP[2], k),
      ];
    }

    // Brief elastic squash right at floor contact
    const distFromImpact = Math.abs(u - impact);
    let scale: V3 = [1, 1, 1];
    let bouncePulse = 0;
    let bouncePos: [number, number] | null = null;
    if (distFromImpact < 0.085) {
      const sq = 1 - distFromImpact / 0.085;
      scale = [1 + 0.08 * sq, 1 - 0.14 * sq, 1 + 0.08 * sq];
    }
    if (u >= impact && u - impact < 0.34) {
      bouncePulse = 1 - (u - impact) / 0.34;
      bouncePos = [floorP[0], floorP[2]];
    }

    return {
      p,
      visible: true,
      rot: [u * Math.PI * 2.2, 0, u * 0.6],
      scale,
      bouncePulse,
      bouncePos,
      swishPulse: 0,
      swishDir: [0, -1],
      bankPulse: 0,
      bankPos: null,
    };
  }

  if (seg.kind === 'pass') {
    const sFrom = getSolved(ctx, seg.fromActor, seg.from);
    const sTo = getSolved(ctx, seg.toActor, seg.to);
    const p0 = anchorBallPos(sFrom, seg.fromHand);
    const p1 = anchorBallPos(sTo, seg.toHand);

    if (seg.bounceFloor) {
      // Self-toss with backspin OR bounce pass!
      const impact = 0.56;
      const floorP: V3 = [seg.bounceFloor[0], BALL_RADIUS, seg.bounceFloor[1]];
      let p: V3;
      let scale: V3 = [1, 1, 1];
      let bouncePulse = 0;
      let bouncePos: [number, number] | null = null;
      if (u < impact) {
        const k = u / impact;
        const apex = Math.max(p0[1] + 0.35, 1.55);
        p = [lerp(p0[0], floorP[0], k), parabolicY(p0[1], floorP[1], k, apex), lerp(p0[2], floorP[2], k)];
      } else {
        const k = (u - impact) / (1 - impact);
        const apex = Math.max(p1[1] + 0.22, 1.28);
        p = [lerp(floorP[0], p1[0], k), parabolicY(floorP[1], p1[1], k, apex), lerp(floorP[2], p1[2], k)];
      }
      const dImpact = Math.abs(u - impact);
      if (dImpact < 0.06) {
        const sq = 1 - dImpact / 0.06;
        scale = [1 + 0.07 * sq, 1 - 0.12 * sq, 1 + 0.07 * sq];
      }
      if (u >= impact && u - impact < 0.28) {
        bouncePulse = 1 - (u - impact) / 0.28;
        bouncePos = [floorP[0], floorP[2]];
      }
      return {
        p,
        visible: true,
        rot: [-u * Math.PI * 5, 0, 0], // Crisp backspin!
        scale,
        bouncePulse,
        bouncePos,
        swishPulse: 0,
        swishDir: [0, -1],
        bankPulse: 0,
        bankPos: null,
      };
    }

    // Direct air pass (crisp chest/kickout pass)
    const lift = seg.arcLift ?? 0.32;
    const p: V3 = [
      lerp(p0[0], p1[0], u),
      lerp(p0[1], p1[1], u) + 4 * lift * u * (1 - u),
      lerp(p0[2], p1[2], u),
    ];
    return {
      ...defaultState(p),
      rot: [-u * Math.PI * 4.5, 0, 0],
    };
  }

  // seg.kind === 'shot' — realistic parabolic arc, optional backboard kiss, net swish & damped floor bounce!
  const sRelease = getSolved(ctx, seg.actor, seg.from);
  const p0 = anchorBallPos(sRelease, seg.fromHand);
  const rimP: V3 = [0, RIM_Y, 0];
  const dist = Math.hypot(p0[0], p0[2]);
  const rimFrac = seg.rimFrac ?? (dist < 2.2 ? 0.56 : 0.64);
  const defaultPeak =
    seg.bankPoint != null
      ? Math.max(seg.bankPoint[1] + 0.22, RIM_Y + 0.52)
      : clamp(RIM_Y + 0.65 + dist * 0.23, RIM_Y + 0.72, 5.15);
  const peakY = seg.arcPeakY ?? defaultPeak;

  const travelDirLen = Math.hypot(-p0[0], -p0[2]) || 1;
  const swishDir: [number, number] = [-p0[0] / travelDirLen, -p0[2] / travelDirLen];

  let p: V3;
  let scale: V3 = [1, 1, 1];
  let bouncePulse = 0;
  let bouncePos: [number, number] | null = null;
  let swishPulse = 0;
  let bankPulse = 0;
  let bankPos: [number, number] | null = null;

  if (u <= rimFrac) {
    const flightU = u / rimFrac;
    if (seg.bankPoint) {
      const bankFrac = 0.76;
      const bankP: V3 = [seg.bankPoint[0], seg.bankPoint[1], BACKBOARD_Z + BALL_RADIUS];
      if (flightU <= bankFrac) {
        const k = flightU / bankFrac;
        p = [
          lerp(p0[0], bankP[0], k),
          parabolicY(p0[1], bankP[1], k, peakY),
          lerp(p0[2], bankP[2], k),
        ];
      } else {
        // Soft kiss off glass straight down into cylinder
        const k = (flightU - bankFrac) / (1 - bankFrac);
        const yArc = lerp(bankP[1], rimP[1], k * k);
        p = [lerp(bankP[0], rimP[0], k), yArc, lerp(bankP[2], rimP[2], k)];
        bankPulse = clamp(1 - k * 1.6, 0, 1);
        bankPos = seg.bankPoint;
      }
      if (Math.abs(flightU - bankFrac) < 0.05) {
        const sq = 1 - Math.abs(flightU - bankFrac) / 0.05;
        scale = [1 + 0.06 * sq, 1 + 0.04 * sq, 1 - 0.11 * sq];
      }
    } else {
      // Pure swish parabolic trajectory
      p = [
        lerp(p0[0], rimP[0], flightU),
        parabolicY(p0[1], rimP[1], flightU, peakY),
        lerp(p0[2], rimP[2], flightU),
      ];
    }
  } else {
    // Post-rim: drag smoothly through the net, then drop to floor & bounce (or into rebounder/player hands)
    const postU = (u - rimFrac) / Math.max(0.001, 1 - rimFrac);
    const netExitP: V3 = [swishDir[0] * 0.06, RIM_Y - 0.50, swishDir[1] * 0.06];

    if (postU < 0.24) {
      // Dropping through net mesh — triggers visual net ripple!
      const k = postU / 0.24;
      p = lerp3(rimP, netExitP, k);
      swishPulse = Math.sin(k * Math.PI);
    } else {
      swishPulse = clamp(1 - (postU - 0.24) / 0.36, 0, 1) * 0.65;
      const dropU = (postU - 0.24) / 0.76;

      if (seg.catchByPlayer) {
        const sEnd = ctx.playerAt(seg.to);
        const target = anchorBallPos(sEnd, seg.catchByPlayer);
        p = [
          lerp(netExitP[0], target[0], dropU),
          lerp(netExitP[1], target[1], dropU * dropU),
          lerp(netExitP[2], target[2], dropU),
        ];
      } else if (seg.catchByPartner && ctx.partnerAt(seg.to)) {
        const sEnd = ctx.partnerAt(seg.to)!;
        const target = anchorBallPos(sEnd, 'both');
        p = [
          lerp(netExitP[0], target[0], dropU),
          lerp(netExitP[1], target[1], dropU * dropU),
          lerp(netExitP[2], target[2], dropU),
        ];
      } else {
        // Free gravity drop to floor + realistic damped rebound!
        const floorSpot = seg.dropFloor ?? [swishDir[0] * 0.35, Math.max(-0.5, swishDir[1] * 0.35)];
        const hitU = 0.62;
        if (dropU < hitU) {
          const k = dropU / hitU;
          p = [
            lerp(netExitP[0], floorSpot[0], k),
            Math.max(BALL_RADIUS, netExitP[1] - (netExitP[1] - BALL_RADIUS) * k * k),
            lerp(netExitP[2], floorSpot[1], k),
          ];
        } else {
          const k = (dropU - hitU) / (1 - hitU);
          // Restitution e ≈ 0.72 -> bounce apex ~1.3m, falling slightly back down
          const bounceH = Math.min(1.15, (netExitP[1] - BALL_RADIUS) * 0.52);
          const y = BALL_RADIUS + Math.max(0, 4 * bounceH * k * (1 - k * 0.82));
          p = [
            floorSpot[0] + swishDir[0] * 0.25 * k,
            y,
            floorSpot[1] + swishDir[1] * 0.25 * k,
          ];
          if (dropU - hitU < 0.26) {
            bouncePulse = 1 - (dropU - hitU) / 0.26;
            bouncePos = [floorSpot[0], floorSpot[1]];
          }
        }
        const dHit = Math.abs(dropU - hitU);
        if (dHit < 0.055) {
          const sq = 1 - dHit / 0.055;
          scale = [1 + 0.08 * sq, 1 - 0.14 * sq, 1 + 0.08 * sq];
        }
      }
    }
  }

  // Visible basketball backspin proportional to elapsed flight time & distance
  const spinRate = GRAVITY * (seg.bankPoint ? 0.65 : 1.15);
  return {
    p,
    visible: true,
    rot: [-u * dur * spinRate, Math.atan2(swishDir[0], swishDir[1]), 0],
    scale,
    bouncePulse,
    bouncePos,
    swishPulse,
    swishDir,
    bankPulse,
    bankPos,
  };
}
