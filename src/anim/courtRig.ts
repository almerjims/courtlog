/**
 * 3D Two-Bone IK Rig for CourtLog (derived from Comeback OS's rig.ts, adapted to
 * FIBA half-court meters in Three.js Y-up coordinates).
 *
 * World coordinate convention (meters):
 *   Origin (0, 0, 0) = floor directly below the center of the rim.
 *   +Y = up (rim at y = 3.05 m).
 *   -Z = toward baseline / backboard (backboard face at z = -0.375 m, baseline at z = -1.575 m).
 *   +Z = toward half-court (FT line at z = +4.225 m, top of 3PT arc at z = +6.75 m).
 *   +X = offense's right side when facing the rim.
 *   yaw = 0 faces -Z (toward the hoop); positive yaw turns left (CCW from above).
 *
 * Every limb keeps exact anatomical bone length in every frame so planted feet
 * stay glued to court coordinates and arms/legs never stretch.
 */

export type V3 = [number, number, number];

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const len = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V3): V3 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const lerp3 = (a: V3, b: V3, t: number): V3 => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];
export const clamp = (v: number, lo: number, hi: number): number =>
  Math.min(hi, Math.max(lo, v));

const RAD = Math.PI / 180;

export function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + 540) % 360) - 180;
  if (diff < -180) diff += 360;
  return a + diff * t;
}

/** Yaw angle (degrees) for a player at (px, pz) to face target (tx, tz). */
export function faceYaw(px: number, pz: number, tx = 0, tz = 0): number {
  return Math.atan2(-(tx - px), -(tz - pz)) / RAD;
}

function rotate(v: V3, axis: V3, deg: number): V3 {
  const a = norm(axis);
  const c = Math.cos(deg * RAD);
  const s = Math.sin(deg * RAD);
  return add(add(mul(v, c), mul(cross(a, v), s)), mul(a, dot(a, v) * (1 - c)));
}

/** Anatomical proportions in meters (~1.88 m wing / stretch-4 build). */
export const B = {
  thigh: 0.45,
  shin: 0.44,
  upper: 0.30,
  fore: 0.27,
  torso: 0.52,
  neck: 0.08,
  head: 0.115,
  hipW: 0.105,
  shW: 0.19,
  ankle: 0.075,
} as const;

/** Standing athletic pelvis height with soft knees (meters). */
export const PH = 0.94;

/**
 * Limb target specification:
 *  - V3: absolute court world point (e.g. planted ankle `[x, B.ankle, z]`)
 *  - `{ s: V3 }`: offset from limb root in the player's level (yaw-only) frame `[forward, up, right]`
 *  - `{ r: V3 }`: offset from limb root in the body frame (pelvis for legs, torso for arms)
 *  - `{ k, a }`: explicit knee/elbow + end-effector world points
 */
export type Target = V3 | { s: V3 } | { r: V3 } | { k: V3; a: V3 };

export interface Pose {
  /** Pelvis world position [x, y, z] in meters. */
  p: V3;
  /** Facing angle in degrees (0 = facing hoop -Z, +90 = facing -X, -90 = facing +X). */
  yaw?: number;
  /** Pelvis forward tilt (deg). */
  plean?: number;
  /** Pelvis lateral tilt (deg). */
  pbend?: number;
  /** Torso forward lean (deg). */
  lean?: number;
  /** Torso lateral lean (deg, positive = lean right). */
  bend?: number;
  /** Torso axial twist relative to pelvis (deg, positive = twist left). */
  twist?: number;
  /** Head nod (deg, negative = look up at rim, positive = look down). */
  nod?: number;
  /** Head horizontal turn (deg). */
  turn?: number;
  lh: Target;
  rh: Target;
  la: Target;
  ra: Target;
  lhPole?: V3;
  rhPole?: V3;
  laPole?: V3;
  raPole?: V3;
  /** Foot plantar/dorsiflexion angle (deg). */
  lft?: number;
  rft?: number;
}

export interface Frame3 {
  /** Forward unit vector. */
  F: V3;
  /** Up unit vector. */
  U: V3;
  /** Right unit vector. */
  R: V3;
}

export type Joint =
  | 'pelvis'
  | 'chest'
  | 'neck'
  | 'head'
  | 'ls'
  | 'rs'
  | 'le'
  | 're'
  | 'lh'
  | 'rh'
  | 'lhip'
  | 'rhip'
  | 'lk'
  | 'rk'
  | 'la'
  | 'ra'
  | 'lheel'
  | 'rheel'
  | 'ltoe'
  | 'rtoe'
  | 'headFwd';

export type Solved = Record<Joint, V3> & {
  torso: Frame3;
  pelvisFrame: Frame3;
  level: Frame3;
};

function basis(yaw: number, lean: number, bend: number, start?: Frame3): Frame3 {
  let F: V3 = start ? start.F : [0, 0, -1];
  let U: V3 = start ? start.U : [0, 1, 0];
  let R: V3 = start ? start.R : [1, 0, 0];
  if (yaw) {
    F = rotate(F, U, yaw);
    R = rotate(R, U, yaw);
  }
  if (lean) {
    F = rotate(F, R, -lean);
    U = rotate(U, R, -lean);
  }
  if (bend) {
    U = rotate(U, F, -bend);
    R = rotate(R, F, -bend);
  }
  return { F, U, R };
}

export const local = (f: Frame3, v: V3): V3 =>
  add(add(mul(f.F, v[0]), mul(f.U, v[1])), mul(f.R, v[2]));

/** Analytical 2-bone inverse kinematics solver (exact bone lengths). */
export function ik(root: V3, target: V3, l1: number, l2: number, pole: V3): [V3, V3] {
  const d = sub(target, root);
  const dist = Math.min(Math.max(len(d), Math.abs(l1 - l2) + 0.005), l1 + l2 - 0.0005);
  const dir = norm(d);
  const a = (l1 * l1 + dist * dist - l2 * l2) / (2 * dist);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  let perp = sub(pole, mul(dir, dot(pole, dir)));
  if (len(perp) < 1e-4) perp = cross(dir, [0, 0, 1]);
  if (len(perp) < 1e-4) perp = cross(dir, [1, 0, 0]);
  const joint = add(add(root, mul(dir, a)), mul(norm(perp), h));
  return [joint, add(root, mul(dir, dist))];
}

const isK = (t: Target): t is { k: V3; a: V3 } => !Array.isArray(t) && 'k' in t;
const isS = (t: Target): t is { s: V3 } => !Array.isArray(t) && 's' in t;
const isR = (t: Target): t is { r: V3 } => !Array.isArray(t) && 'r' in t;

export function frames(pose: Pose) {
  const yaw = pose.yaw ?? 0;
  const level = basis(yaw, 0, 0);
  const pelvisFrame = basis(yaw, pose.plean ?? 0, pose.pbend ?? 0);
  const torso = basis(pose.twist ?? 0, pose.lean ?? 0, pose.bend ?? 0, pelvisFrame);
  return { level, pelvisFrame, torso };
}

function resolve(target: Target, root: V3, level: Frame3, body: Frame3): V3 {
  if (Array.isArray(target)) return target;
  if (isS(target)) return add(root, local(level, target.s));
  if (isR(target)) return add(root, local(body, target.r));
  return target.a;
}

const DEFAULT_POLES = {
  lhPole: [-1, -0.7, -0.35] as V3,
  rhPole: [-1, -0.7, 0.35] as V3,
  laPole: [1, 0, -0.14] as V3,
  raPole: [1, 0, 0.14] as V3,
};

export function solve(pose: Pose): Solved {
  const { level, pelvisFrame, torso } = frames(pose);
  const p = pose.p;
  const chest = add(p, mul(torso.U, B.torso));
  const neck = add(chest, mul(torso.U, B.neck));
  const nod = (pose.nod ?? 0) * RAD;
  const headDir = norm(add(mul(torso.U, Math.cos(nod)), mul(torso.F, Math.sin(nod))));
  const turn = pose.turn ?? 0;
  const headUp = turn ? rotate(headDir, torso.U, turn) : headDir;
  const head = add(neck, mul(headUp, B.head));
  const headFwdBase = norm(sub(mul(torso.F, Math.cos(nod)), mul(torso.U, Math.sin(nod))));
  const headFwd = turn ? rotate(headFwdBase, torso.U, turn) : headFwdBase;

  const ls = sub(chest, mul(torso.R, B.shW));
  const rs = add(chest, mul(torso.R, B.shW));
  const lhip = sub(p, mul(pelvisFrame.R, B.hipW));
  const rhip = add(p, mul(pelvisFrame.R, B.hipW));

  const limb = (
    target: Target,
    root: V3,
    l1: number,
    l2: number,
    pole: V3,
    body: Frame3,
  ): [V3, V3] => {
    if (isK(target)) return [target.k, target.a];
    return ik(root, resolve(target, root, level, body), l1, l2, local(body, pole));
  };

  const [le, lh] = limb(pose.lh, ls, B.upper, B.fore, pose.lhPole ?? DEFAULT_POLES.lhPole, torso);
  const [re, rh] = limb(pose.rh, rs, B.upper, B.fore, pose.rhPole ?? DEFAULT_POLES.rhPole, torso);
  const [lk, la] = limb(
    pose.la,
    lhip,
    B.thigh,
    B.shin,
    pose.laPole ?? DEFAULT_POLES.laPole,
    pelvisFrame,
  );
  const [rk, ra] = limb(
    pose.ra,
    rhip,
    B.thigh,
    B.shin,
    pose.raPole ?? DEFAULT_POLES.raPole,
    pelvisFrame,
  );

  const foot = (knee: V3, ankle: V3, flex: number, side: number): [V3, V3] => {
    const shin = norm(sub(ankle, knee));
    const flatDir = norm(rotate([level.F[0], 0, level.F[2]], [0, 1, 0], side * 9));
    let shinDir: V3 = [0, 0, 0];
    for (const candidate of [flatDir, pelvisFrame.F, pelvisFrame.U]) {
      shinDir = sub(candidate, mul(shin, dot(candidate, shin)));
      if (len(shinDir) > 0.3) break;
    }
    shinDir = norm(shinDir);
    const w = clamp((ankle[1] - 0.12) / 0.24, 0, 1);
    const dir0 = norm(lerp3(flatDir, shinDir, w));
    const sole0 = norm(lerp3([0, -1, 0], shin, w));
    const c = Math.cos(flex * RAD);
    const s = Math.sin(flex * RAD);
    const dir = norm(add(mul(dir0, c), mul(sole0, s)));
    const sole = norm(sub(mul(sole0, c), mul(dir0, s)));
    return [
      add(add(ankle, mul(sole, 0.055)), mul(dir, -0.05)),
      add(add(ankle, mul(sole, 0.045)), mul(dir, 0.15)),
    ];
  };

  const [lheel, ltoe] = foot(lk, la, pose.lft ?? 0, 1);
  const [rheel, rtoe] = foot(rk, ra, pose.rft ?? 0, -1);

  return {
    pelvis: p,
    chest,
    neck,
    head,
    ls,
    rs,
    le,
    re,
    lh,
    rh,
    lhip,
    rhip,
    lk,
    rk,
    la,
    ra,
    lheel,
    rheel,
    ltoe,
    rtoe,
    headFwd,
    torso,
    pelvisFrame,
    level,
  };
}

const num = (a: number | undefined, b: number | undefined, t: number) => lerp(a ?? 0, b ?? 0, t);

function mixTarget(
  a: Target,
  b: Target,
  t: number,
  aw: V3,
  bw: V3,
  ak?: V3,
  bk?: V3,
): Target {
  if (Array.isArray(a) && Array.isArray(b)) return lerp3(a, b, t);
  if (isS(a) && isS(b)) return { s: lerp3(a.s, b.s, t) };
  if (isR(a) && isR(b)) return { r: lerp3(a.r, b.r, t) };
  if (isK(a) && isK(b)) return { k: lerp3(a.k, b.k, t), a: lerp3(a.a, b.a, t) };
  if (ak && bk && (isK(a) || isK(b))) return { k: lerp3(ak, bk, t), a: lerp3(aw, bw, t) };
  return lerp3(aw, bw, t);
}

/** Smoothly interpolate between two poses, preserving planted feet and shortest-path yaw. */
export function mix(a: Pose, b: Pose, t: number, sa: Solved, sb: Solved): Pose {
  return {
    p: lerp3(a.p, b.p, t),
    yaw: lerpAngle(a.yaw ?? 0, b.yaw ?? 0, t),
    plean: num(a.plean, b.plean, t),
    pbend: num(a.pbend, b.pbend, t),
    lean: num(a.lean, b.lean, t),
    bend: num(a.bend, b.bend, t),
    twist: num(a.twist, b.twist, t),
    nod: num(a.nod, b.nod, t),
    turn: num(a.turn, b.turn, t),
    lh: mixTarget(a.lh, b.lh, t, sa.lh, sb.lh, sa.le, sb.le),
    rh: mixTarget(a.rh, b.rh, t, sa.rh, sb.rh, sa.re, sb.re),
    la: mixTarget(a.la, b.la, t, sa.la, sb.la, sa.lk, sb.lk),
    ra: mixTarget(a.ra, b.ra, t, sa.ra, sb.ra, sa.rk, sb.rk),
    lhPole: lerp3(a.lhPole ?? DEFAULT_POLES.lhPole, b.lhPole ?? DEFAULT_POLES.lhPole, t),
    rhPole: lerp3(a.rhPole ?? DEFAULT_POLES.rhPole, b.rhPole ?? DEFAULT_POLES.rhPole, t),
    laPole: lerp3(a.laPole ?? DEFAULT_POLES.laPole, b.laPole ?? DEFAULT_POLES.laPole, t),
    raPole: lerp3(a.raPole ?? DEFAULT_POLES.raPole, b.raPole ?? DEFAULT_POLES.raPole, t),
    lft: num(a.lft, b.lft, t),
    rft: num(a.rft, b.rft, t),
  };
}

/* ---------------- Basketball Pose Builders (Left-Handed Aljim + Right-Handed Brother) ---------------- */

/** Compute world foot position offset from pelvis (x, z) along the player's facing yaw. */
export function footAt(
  px: number,
  pz: number,
  yawDeg: number,
  fwd: number,
  right: number,
  y: number = B.ankle,
): V3 {
  const f = basis(yawDeg, 0, 0);
  return [
    px + f.F[0] * fwd + f.R[0] * right,
    y,
    pz + f.F[2] * fwd + f.R[2] * right,
  ];
}

export interface StanceOpts {
  x: number;
  z: number;
  yaw?: number;
  /** Pelvis height (default 0.90 m loaded athletic base). */
  y?: number;
  /** Foot stance width half-spread (default 0.22 m). */
  w?: number;
  /** Left foot forward stagger (m). */
  lf?: number;
  /** Right foot forward stagger (m). */
  rf?: number;
  /** Left/Right ankle height lift (m). */
  ly?: number;
  ry?: number;
  lean?: number;
  bend?: number;
  twist?: number;
  nod?: number;
  turn?: number;
}

/**
 * Balanced athletic base pose at court coordinates (x, z), automatically facing the rim
 * unless `yaw` is overridden.
 */
export function athleticPose(
  opts: StanceOpts,
  arms: Pick<Pose, 'lh' | 'rh' | 'lhPole' | 'rhPole'> = {
    lh: { r: [0.24, -0.26, -0.05] },
    rh: { r: [0.24, -0.26, 0.05] },
  },
): Pose {
  const yaw = opts.yaw ?? faceYaw(opts.x, opts.z, 0, 0);
  const w = opts.w ?? 0.22;
  const y = opts.y ?? 0.88;
  return {
    p: [opts.x, y, opts.z],
    yaw,
    lean: opts.lean ?? 12,
    bend: opts.bend ?? 0,
    twist: opts.twist ?? 0,
    nod: opts.nod ?? -6,
    turn: opts.turn ?? 0,
    la: footAt(opts.x, opts.z, yaw, opts.lf ?? 0.04, -w, opts.ly ?? B.ankle),
    ra: footAt(opts.x, opts.z, yaw, opts.rf ?? -0.04, w, opts.ry ?? B.ankle),
    ...arms,
  };
}

/**
 * Left-handed shooting pocket: ball centered cleanly on left shooting line
 * (torso-local [fwd=0.31, y=-0.06, right=-0.08]) with BOTH hands hugging the
 * exact 24 cm sphere so the ball never hops sideways when rising to release.
 * `oneHand = true` drops the right guide hand to the side for 1-hand form shooting.
 */
export function leftyPocketPose(
  x: number,
  z: number,
  yaw?: number,
  deep = false,
  oneHand = false,
): Pose {
  const y = yaw ?? faceYaw(x, z, 0, 0);
  return athleticPose(
    {
      x,
      z,
      yaw: y,
      y: deep ? 0.77 : 0.85,
      w: 0.21,
      lf: 0.12, // Left foot slightly ahead for natural lefty hip/shoulder alignment
      rf: -0.05,
      lean: deep ? 17 : 12,
      twist: 10, // Slight left-shoulder alignment toward rim
      nod: -13,
    },
    {
      // ls is at torso right = -0.19; +0.11 puts lh at torso right = -0.08 (directly under ball!)
      lh: { r: [0.30, -0.17, 0.11] },
      // rs is at torso right = +0.19; -0.16 puts rh at torso right = +0.03 (flat on right side of ball!)
      rh: oneHand
        ? { r: [-0.06, -0.38, 0.05] }
        : { r: [0.32, -0.07, -0.16] },
      lhPole: [0.25, -1.0, -0.08], // Shooting elbow tucked in underneath ball!
      rhPole: [-0.4, -0.6, 0.75],
    },
  );
}

/**
 * Left-handed set point: ball directly above left eyebrow on the exact same
 * vertical shooting line (`right = -0.08`), 90° elbow tucked straight to the rim,
 * right guide hand flat on the right side of the ball.
 */
export function leftySetPointPose(
  x: number,
  z: number,
  yaw?: number,
  airLift = 0.12,
  oneHand = false,
): Pose {
  const y = yaw ?? faceYaw(x, z, 0, 0);
  const legLift = Math.max(0, airLift - 0.02);
  return {
    p: [x, PH + airLift, z],
    yaw: y,
    lean: 4,
    twist: 10,
    nod: -16,
    la: footAt(x, z, y, 0.11, -0.18, B.ankle + legLift),
    ra: footAt(x, z, y, -0.04, 0.18, B.ankle + Math.max(0, legLift - 0.02)),
    lft: airLift > 0.04 ? 26 : 0,
    rft: airLift > 0.04 ? 26 : 0,
    lh: { r: [0.22, 0.17, 0.11] },
    rh: oneHand
      ? { r: [-0.06, -0.36, 0.05] }
      : { r: [0.24, 0.25, -0.16] },
    lhPole: [0.95, -0.65, -0.04], // Crisp 90° left elbow aligned straight at the basket!
    rhPole: [-0.15, -0.45, 0.85],
  };
}

/**
 * Left-handed jump-shot release: peak of jump, full left-arm extension high
 * along the shooting line, gooseneck wrist snap, right guide hand peeling off
 * cleanly with zero thumb push.
 */
export function leftyReleasePose(
  x: number,
  z: number,
  yaw?: number,
  airLift = 0.28,
  oneHand = false,
): Pose {
  const y = yaw ?? faceYaw(x, z, 0, 0);
  const legLift = Math.max(0, airLift - 0.02);
  return {
    p: [x, PH + airLift, z],
    yaw: y,
    lean: 2,
    twist: 8,
    nod: -18,
    la: footAt(x, z, y, 0.15, -0.16, B.ankle + legLift),
    ra: footAt(x, z, y, -0.01, 0.16, B.ankle + Math.max(0, legLift - 0.02)),
    lft: airLift > 0.04 ? 38 : 0,
    rft: airLift > 0.04 ? 38 : 0,
    lh: { r: [0.24, 0.49, 0.10] },
    rh: oneHand
      ? { r: [-0.06, -0.36, 0.05] }
      : { r: [0.21, 0.22, -0.09] },
    lhPole: [0.65, -0.25, -0.03],
    rhPole: [-0.25, -0.5, 0.85],
  };
}

/** Left-handed soft balanced landing holding gooseneck follow-through until swish. */
export function leftyHoldFollowPose(
  x: number,
  z: number,
  yaw?: number,
  oneHand = false,
): Pose {
  const y = yaw ?? faceYaw(x, z, 0, 0);
  return athleticPose(
    {
      x,
      z,
      yaw: y,
      y: 0.88,
      w: 0.20,
      lf: 0.12,
      rf: -0.04,
      lean: 6,
      twist: 8,
      nod: -16,
    },
    {
      lh: { r: [0.26, 0.46, 0.10] },
      rh: oneHand
        ? { r: [-0.06, -0.36, 0.05] }
        : { r: [0.18, 0.08, -0.02] },
      lhPole: [0.65, -0.25, -0.03],
      rhPole: [-0.35, -0.6, 0.8],
    },
  );
}

/** Dribbling pose (active hand pushing down or receiving, off-arm protecting ball). */
export function dribblePose(
  x: number,
  z: number,
  yaw: number,
  hand: 'lh' | 'rh',
  phase: 'push' | 'receive' | 'float',
  opts: {
    low?: boolean;
    stride?: number;
    lean?: number;
    bend?: number;
    twist?: number;
    /** Optional lateral hand shift in torso-right units (used for wide inside-out fake!). */
    handCross?: number;
  } = {},
): Pose {
  const low = opts.low ?? false;
  const stride = opts.stride ?? 0; // +1 left foot forward, -1 right foot forward
  const pelvisY = low ? 0.74 : phase === 'float' ? 0.86 : 0.81;
  const lean = opts.lean ?? (low ? 28 : phase === 'float' ? 12 : 20);
  const handY = phase === 'push' ? -0.38 : phase === 'float' ? -0.08 : -0.21;
  const handFwd = phase === 'float' ? 0.34 : 0.32;
  const sideSign = hand === 'lh' ? -1 : 1;
  const cross = opts.handCross ?? 0;
  // Relative to shoulder: +sideSign*0.14 keeps ball cleanly outside hip; cross swings inside for inside-out fake
  const dribbleHand: Target = { r: [handFwd, handY, sideSign * 0.14 + cross] };
  const guardHand: Target = { r: [0.24, -0.18, -sideSign * 0.08] };

  return athleticPose(
    {
      x,
      z,
      yaw,
      y: pelvisY,
      w: 0.23,
      lf: stride * 0.26,
      rf: -stride * 0.26,
      ly: stride < -0.45 ? B.ankle + 0.12 : B.ankle,
      ry: stride > 0.45 ? B.ankle + 0.12 : B.ankle,
      lean,
      bend: opts.bend ?? 0,
      twist: opts.twist ?? 0,
      nod: phase === 'float' ? -15 : -8,
    },
    hand === 'lh'
      ? {
          lh: dribbleHand,
          rh: guardHand,
          lhPole: [-0.65, 0.25, -0.65],
          rhPole: [-0.55, -0.5, 0.65],
        }
      : {
          lh: guardHand,
          rh: dribbleHand,
          lhPole: [-0.55, -0.5, -0.65],
          rhPole: [-0.65, 0.25, 0.65],
        },
  );
}

/** Balanced two-foot jump stop / chin-ball gather (wide base, knees loaded, both hands gripping exact ball center). */
export function twoFootGatherPose(
  x: number,
  z: number,
  yaw?: number,
  opts: { deep?: boolean; ballHigh?: boolean; bend?: number; twist?: number } = {},
): Pose {
  const y = yaw ?? faceYaw(x, z, 0, 0);
  const deep = opts.deep ?? true;
  const high = opts.ballHigh ?? false;
  return athleticPose(
    {
      x,
      z,
      yaw: y,
      y: deep ? 0.72 : 0.84,
      w: 0.27,
      lf: 0.06,
      rf: 0.06,
      lean: deep ? 22 : 12,
      bend: opts.bend ?? 0,
      twist: opts.twist ?? 0,
      nod: -14,
    },
    {
      // ls at -0.19 -> +0.08 = -0.11; rs at +0.19 -> -0.08 = +0.11 (exact 22cm ball diameter!)
      lh: { r: [0.28, high ? 0.14 : -0.07, 0.08] },
      rh: { r: [0.28, high ? 0.14 : -0.07, -0.08] },
      lhPole: [-0.35, -0.6, -0.75],
      rhPole: [-0.35, -0.6, 0.75],
    },
  );
}

/**
 * Two-foot airborne layup / power finish (exact left or right finishing hand extending high to glass,
 * realistic athletic knee drive, off-arm protecting).
 */
export function twoFootFinishPose(
  x: number,
  z: number,
  yaw: number,
  finishHand: 'lh' | 'rh',
  airLift = 0.46,
  reverse = false,
): Pose {
  const isLeft = finishHand === 'lh';
  return {
    p: [x, PH + airLift, z],
    yaw,
    lean: reverse ? -8 : 7,
    bend: isLeft ? 7 : -7,
    twist: isLeft ? 18 : -18,
    nod: -26,
    // Athletic airborne tuck: knees slightly bent, finishing-side knee driving subtly upward
    la: footAt(x, z, yaw, isLeft ? 0.14 : -0.06, -0.19, B.ankle + Math.max(0.10, airLift + (isLeft ? 0.06 : -0.05))),
    ra: footAt(x, z, yaw, !isLeft ? 0.14 : -0.06, 0.19, B.ankle + Math.max(0.10, airLift + (!isLeft ? 0.06 : -0.05))),
    lft: 40,
    rft: 40,
    lh: isLeft
      ? { r: [reverse ? 0.14 : 0.22, 0.53, 0.05] }
      : { r: [0.20, 0.04, 0.06] },
    rh: !isLeft
      ? { r: [reverse ? 0.14 : 0.22, 0.53, -0.05] }
      : { r: [0.20, 0.04, -0.06] },
    lhPole: isLeft ? [0.45, -0.15, -0.25] : [-0.4, -0.6, -0.65],
    rhPole: !isLeft ? [0.45, -0.15, 0.25] : [-0.4, -0.6, 0.65],
  };
}

/** Pump fake pose (ball + eyes lifted to brow, both hands gripping exact ball width, wide grounded base). */
export function pumpFakePose(x: number, z: number, yaw?: number): Pose {
  const y = yaw ?? faceYaw(x, z, 0, 0);
  return athleticPose(
    {
      x,
      z,
      yaw: y,
      y: 0.85,
      w: 0.26,
      lf: 0.06,
      rf: 0.04,
      lean: 9,
      nod: -22,
    },
    {
      lh: { r: [0.28, 0.21, 0.08] },
      rh: { r: [0.28, 0.21, -0.08] },
      lhPole: [0.35, -0.7, -0.45],
      rhPole: [0.35, -0.7, 0.45],
    },
  );
}

/** Brother (right-handed) athletic defender / passer poses. */
export function brotherDefensePose(
  x: number,
  z: number,
  targetX: number,
  targetZ: number,
  mode: 'ready' | 'contest' | 'vertical' | 'jumpContest' | 'passWindup' | 'passRelease' = 'ready',
): Pose {
  const yaw = faceYaw(x, z, targetX, targetZ);
  if (mode === 'vertical') {
    // Textbook verticality in paint: both arms straight overhead
    return athleticPose(
      { x, z, yaw, y: 0.92, w: 0.24, lean: 2, nod: -6 },
      {
        lh: { r: [0.06, 0.54, -0.10] },
        rh: { r: [0.06, 0.54, 0.10] },
        lhPole: [0.2, 0, -0.8],
        rhPole: [0.2, 0, 0.8],
      },
    );
  }
  if (mode === 'jumpContest') {
    // Bites on pump fake (airborne right-hand contest!)
    return {
      p: [x, PH + 0.36, z],
      yaw,
      lean: 4,
      nod: -14,
      la: footAt(x, z, yaw, 0.05, -0.18, B.ankle + 0.30),
      ra: footAt(x, z, yaw, -0.05, 0.18, B.ankle + 0.30),
      lft: 34,
      rft: 34,
      lh: { r: [0.16, 0.18, -0.22] },
      rh: { r: [0.24, 0.54, 0.06] }, // Right-handed contest high
      lhPole: [-0.3, -0.6, -0.7],
      rhPole: [0.4, -0.2, 0.3],
    };
  }
  if (mode === 'contest') {
    // Closeout: high right-hand contest, low balanced feet
    return athleticPose(
      { x, z, yaw, y: 0.85, w: 0.26, lf: 0.14, rf: -0.10, lean: 14, nod: -10 },
      {
        lh: { r: [0.20, -0.10, -0.32] },
        rh: { r: [0.26, 0.44, 0.06] }, // Right-handed high closeout hand
        lhPole: [-0.4, -0.5, -0.7],
        rhPole: [0.4, -0.2, 0.4],
      },
    );
  }
  if (mode === 'passWindup') {
    return athleticPose(
      { x, z, yaw, y: 0.86, w: 0.22, lf: 0.08, rf: -0.08, lean: 12, nod: -4 },
      {
        lh: { r: [0.24, -0.10, -0.10] },
        rh: { r: [0.24, -0.10, 0.10] },
        lhPole: [-0.5, -0.5, -0.7],
        rhPole: [-0.5, -0.5, 0.7],
      },
    );
  }
  if (mode === 'passRelease') {
    // Crisp right-handed push/chest pass release
    return athleticPose(
      { x, z, yaw, y: 0.85, w: 0.23, lf: 0.22, rf: -0.14, lean: 18, twist: -10, nod: -4 },
      {
        lh: { r: [0.44, -0.02, -0.16] },
        rh: { r: [0.52, 0.02, 0.08] },
        lhPole: [-0.3, -0.4, -0.8],
        rhPole: [-0.3, -0.4, 0.8],
      },
    );
  }
  // Ready athletic on-ball defense stance (right hand active up, left hand digging)
  return athleticPose(
    { x, z, yaw, y: 0.80, w: 0.30, lf: 0.12, rf: -0.12, lean: 22, nod: -4 },
    {
      lh: { r: [0.24, -0.18, -0.34] },
      rh: { r: [0.30, 0.12, 0.26] },
      lhPole: [-0.4, -0.5, -0.7],
      rhPole: [-0.4, -0.4, 0.7],
    },
  );
}
