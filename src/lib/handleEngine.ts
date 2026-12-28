import type {
  HandleBlock,
  HandleDrill,
  HandleRoutinePreset,
  HandleRoutineTemplate,
  HandleSessionLog,
  HandleTierConfig,
  HandleWorkoutKey,
} from '../types/handle.ts';

export const HANDLE_SESSIONS_KEY = 'courtlog_handle_sessions_v1';
export const HANDLE_TEMPLATE_KEY = 'courtlog_handle_template_v1';
export const HANDLE_MUTED_KEY = 'courtlog_handle_muted_v1';
export const DEFAULT_HANDLE_ROUTINE_ID = 'pro-game-speed-handle';

export const HANDLE_TIERS: HandleTierConfig[] = [
  {
    level: 1,
    name: 'Foundation',
    minMinutes: 0,
    maxMinutes: 124,
    block1Work: 45,
    block1Rest: 15,
    block1Rounds: 4,
    block2Duration: 150, // 2:30
    block2BurstMode: 'none',
    block3RepsPerSide: 6,
    block3Rest: 20,
    block3Sets: 2,
    block4MoveTitle: 'Hesitation → Burst to Rim',
    block4StartingSpot: 'Wings (3-pt line)',
    block4MoveCue:
      'Float the hesitation at 60% speed, eyes up on the rim, then drop your hips and explode downhill into a balanced two-foot finish.',
    block4TargetReps: 20,
    block4RandomCues: false,
  },
  {
    level: 2,
    name: 'Speed & Counters',
    minMinutes: 125,
    maxMinutes: 249,
    block1Work: 50,
    block1Rest: 10,
    block1Rounds: 4,
    block2Duration: 150,
    block2BurstMode: 'none',
    block3RepsPerSide: 7,
    block3Rest: 18,
    block3Sets: 2,
    block4MoveTitle: 'Inside-Out → Tight Cross → Jump Stop',
    block4StartingSpot: 'Top of the key',
    block4MoveCue:
      'Shift the defender with a wide inside-out, snap a low crossover below knee height, and land on a balanced two-foot jump stop.',
    block4TargetReps: 24,
    block4RandomCues: false,
  },
  {
    level: 3,
    name: 'Read & React',
    minMinutes: 250,
    maxMinutes: 374,
    block1Work: 55,
    block1Rest: 5,
    block1Rounds: 4,
    block2Duration: 150,
    block2BurstMode: 'fixed30',
    block3RepsPerSide: 8,
    block3Rest: 15,
    block3Sets: 2,
    block4MoveTitle: 'Retreat → Change-of-Pace Attack',
    block4StartingSpot: 'Wings & Top',
    block4MoveCue:
      'Sell the initial drive, bounce retreat to create space, read the defender, then re-attack downhill or rise into a pull-up.',
    block4TargetReps: 28,
    block4RandomCues: false,
  },
  {
    level: 4,
    name: 'Game Speed Mastery',
    minMinutes: 375,
    maxMinutes: null,
    block1Work: 60,
    block1Rest: 0,
    block1Rounds: 4,
    block2Duration: 150,
    block2BurstMode: 'random30',
    block3RepsPerSide: 8,
    block3Rest: 12,
    block3Sets: 2,
    block4MoveTitle: 'Randomized Live Cue Mode',
    block4StartingSpot: 'Wings & Top',
    block4MoveCue:
      'Tap +1 after each rep to randomly flash your next game-speed combo and starting spot.',
    block4TargetReps: 30,
    block4RandomCues: true,
  },
];

export const TIER4_LIVE_CUES: { move: string; spot: string; cue: string }[] = [
  {
    move: 'Hesitation → Burst to Rim',
    spot: 'Wings (3-pt line)',
    cue: 'Float the hesitation at 60% speed, eyes up on the rim, then drop your hips and explode downhill into a balanced two-foot finish.',
  },
  {
    move: 'Inside-Out → Tight Cross',
    spot: 'Top of the key',
    cue: 'Shift the defender with a wide inside-out, snap a low crossover below knee height, and finish off two feet.',
  },
  {
    move: 'Retreat → Re-Attack',
    spot: 'Wings & Top',
    cue: 'Sell the drive, bounce retreat to create space, then change pace violently back downhill or into a pull-up.',
  },
];

export const FULL_DYLAN_SEGMENTS: {
  windowLabel: string;
  move: string;
  spot: string;
  cue: string;
}[] = [
  {
    windowLabel: '0:00 – 5:00',
    move: 'Hang Hesi → Veer (Shoulder Bump) Finish',
    spot: 'Wings (3-pt line)',
    cue: 'Float the hesi at 60% speed, burst past the marker, intentionally veer your inside shoulder into the lane, plant on two, and finish high off the glass.',
  },
  {
    windowLabel: '5:00 – 10:00',
    move: 'Inside-Out → Tight Cross → Shot-Fake & Step-Through',
    spot: 'Top of the key',
    cue: 'Shift the defender with the inside-out, snap a low crossover downhill, land on a balanced two-foot jump stop, sell the shot fake, and step through.',
  },
  {
    windowLabel: '10:00 – 15:00',
    move: 'Brake Check → Live Read (Mix Both)',
    spot: 'Wings & Top',
    cue: 'Use either setup move, sprint to the paint, slam on the brakes into a two-foot stop, glance at the opposite corner (kickout vision), then finish with either a Veer or Step-Through.',
  },
];

/**
 * Proven 20-Minute Game-Speed Ball-Handling Routine (default for public users).
 * Structured around Phil Handy & Drew Hanlen's 4-phase framework:
 * Low-base activation -> Core 4 game combos -> Change-of-pace footwork -> Eyes-up live reads.
 */
export function createDefaultHandleTemplate(): HandleRoutineTemplate {
  return {
    A: [
      {
        id: 'a-block-1',
        blockNumber: 1,
        title: 'Activation & Low Base',
        targetMinutes: 4,
        enabled: true,
        drills: [
          {
            id: 'a-b1-d1',
            name: 'Pound Dribble + Jab Step',
            cue: 'Heavy pound while jabbing opposite foot; chest up, core tight',
            type: 'interval',
          },
          {
            id: 'a-b1-d2',
            name: 'Pound + Control Drag',
            cue: 'Drag side-to-side below knee height; hand stays over top of ball',
            type: 'interval',
          },
        ],
      },
      {
        id: 'a-block-2',
        blockNumber: 2,
        title: 'Core 4 Game Combos',
        targetMinutes: 5,
        enabled: true,
        drills: [
          {
            id: 'a-b2-d1',
            name: 'Core 4 Burnout',
            cue: 'Cycle Inside-Out → Cross → Between → Behind cleanly; speed up progressively',
            type: 'countdown',
          },
          {
            id: 'a-b2-d2',
            name: 'Pound + Combo Variations',
            cue: 'Add a heavy pound before every move; stay in a wide, low athletic base',
            type: 'countdown',
          },
        ],
      },
      {
        id: 'a-block-3',
        blockNumber: 3,
        title: 'Change of Pace & Footwork',
        targetMinutes: 6,
        enabled: true,
        drills: [
          {
            id: 'a-b3-d1',
            name: 'Same-Foot Stop & Cross-Step',
            cue: 'Ball and foot hit together; protect with body frame, explode out',
            type: 'reps',
          },
          {
            id: 'a-b3-d2',
            name: 'Shifty Push-Out',
            cue: 'Two hard pounds, push ball 4–5 ft ahead on a low slide, gather into sudden stop',
            type: 'reps',
          },
        ],
      },
      {
        id: 'a-block-4',
        blockNumber: 4,
        title: 'Game-Speed Live Reads',
        targetMinutes: 5,
        enabled: true,
        drills: [
          {
            id: 'a-b4-d1',
            name: 'Eyes-Up Pressure Freestyle',
            cue: 'Mix hesitations, crossovers & retreats while scanning the court — never stare at the ball',
            type: 'countdown',
            durationSeconds: 120,
          },
          {
            id: 'a-b4-d2',
            name: 'Live Game-Speed Finishes',
            cue: 'Auto-scales with your Tier — attack downhill with a crisp 1–2 combo into a balanced finish',
            type: 'live_attacks',
          },
        ],
      },
    ],
    B: [
      {
        id: 'b-block-1',
        blockNumber: 1,
        title: 'Activation & Low Base',
        targetMinutes: 4,
        enabled: true,
        drills: [
          {
            id: 'b-b1-d1',
            name: 'Lunge & Retract',
            cue: 'Quick forward dribble into single-leg lunge, retreat ball cleanly to hip pocket',
            type: 'interval',
          },
          {
            id: 'b-b1-d2',
            name: '30s V-Dribble Challenge',
            cue: 'Rapid front V-dribbles below knee height; max fingertip speed',
            type: 'interval',
          },
        ],
      },
      {
        id: 'b-block-2',
        blockNumber: 2,
        title: 'Core 4 Game Combos',
        targetMinutes: 5,
        enabled: true,
        drills: [
          {
            id: 'b-b2-d1',
            name: 'Rhythm Chops & Multi-Counters',
            cue: 'Double Between-the-Legs & Between-to-Behind; slow setup, violent burst',
            type: 'countdown',
          },
          {
            id: 'b-b2-d2',
            name: 'Low-to-High Pound Switches',
            cue: 'Alternate rapid below-knee pounds into high speed pounds without losing posture',
            type: 'countdown',
          },
        ],
      },
      {
        id: 'b-block-3',
        blockNumber: 3,
        title: 'Change of Pace & Footwork',
        targetMinutes: 6,
        enabled: true,
        drills: [
          {
            id: 'b-b3-d1',
            name: 'Split-Stance Drop & Go',
            cue: 'Drop violently into low split stance, pound once, rip back leg through',
            type: 'reps',
          },
          {
            id: 'b-b3-d2',
            name: 'Retreat & Re-Attack',
            cue: 'Sell drive, bounce retreat to space, then change pace sharply back downhill',
            type: 'reps',
          },
        ],
      },
      {
        id: 'b-block-4',
        blockNumber: 4,
        title: 'Game-Speed Live Reads',
        targetMinutes: 5,
        enabled: true,
        drills: [
          {
            id: 'b-b4-d1',
            name: '1-Minute Exhaustion Finisher',
            cue: 'Rapid low pounds transitioning straight into high-speed pounds — eyes up through fatigue',
            type: 'countdown',
            durationSeconds: 120,
          },
          {
            id: 'b-b4-d2',
            name: 'Live Game-Speed Finishes',
            cue: 'Auto-scales with your Tier — attack downhill with a crisp 1–2 combo into a balanced finish',
            type: 'live_attacks',
          },
        ],
      },
    ],
  };
}

export function createDefaultHandlePresets(): HandleRoutinePreset[] {
  return [
    {
      id: DEFAULT_HANDLE_ROUTINE_ID,
      name: 'Pro Game-Speed Handle',
      description: '20-min proven ball-handling routine (Low Base, Core 4, Change of Pace & Live Reads)',
      template: createDefaultHandleTemplate(),
    },
  ];
}

/** Preserved only for migrating existing users who already logged sessions on the prior routine. */
export function createLegacyPersonalHandleTemplate(): HandleRoutineTemplate {
  return {
    A: [
      {
        id: 'a-block-1',
        blockNumber: 1,
        title: 'Weak-Hand Wake-Up',
        targetMinutes: 4,
        enabled: true,
        drills: [
          { id: 'a-b1-d1', name: 'Reverse Yo-Yo', cue: "Keep hand on top/side—don't cup underneath", type: 'interval' },
          { id: 'a-b1-d2', name: 'V-Between', cue: 'Stay low; keep ball below knee height', type: 'interval' },
        ],
      },
      {
        id: 'a-block-2',
        blockNumber: 2,
        title: 'Heavy Pound',
        targetMinutes: 5,
        enabled: true,
        drills: [
          { id: 'a-b2-d1', name: 'Low V-Dribble', cue: 'Turn wrist over hard; ball should sound loud', type: 'countdown' },
          { id: 'a-b2-d2', name: 'V-Dribble to Double Cross', cue: 'Keep crossovers tight below knees', type: 'countdown' },
        ],
      },
      {
        id: 'a-block-3',
        blockNumber: 3,
        title: 'First-Step Explosion',
        targetMinutes: 7,
        enabled: true,
        drills: [
          { id: 'a-b3-d1', name: 'Tall-to-Small Push-Out', cue: 'Drop chest to front knee; push ball 4–5 ft ahead, not down', type: 'reps' },
          { id: 'a-b3-d2', name: 'Negative-Step Burst', cue: 'Tiny step back with drive foot to drop shin angle, then launch', type: 'reps' },
        ],
      },
      {
        id: 'a-block-4',
        blockNumber: 4,
        title: 'Brakes & Dylan Harper Live Attacks',
        targetMinutes: 9,
        enabled: true,
        drills: [
          { id: 'a-b4-d1', name: 'PG Primer: Between Bounce Out', cue: 'Stay balanced on balls of feet', type: 'countdown', durationSeconds: 120 },
          { id: 'a-b4-d2', name: 'Dylan Harper Live Attacks', cue: 'Auto-scales with your Tier — drive downhill and finish off two feet', type: 'live_attacks' },
        ],
      },
    ],
    B: [
      {
        id: 'b-block-1',
        blockNumber: 1,
        title: 'Weak-Hand Wake-Up',
        targetMinutes: 4,
        enabled: true,
        drills: [
          { id: 'b-b1-d1', name: 'Forward Yo-Yo', cue: 'Extend arm fully to stretch reach', type: 'interval' },
          { id: 'b-b1-d2', name: 'Low Tap Circle', cue: 'Rapid fingertip taps 2–3 inches off floor', type: 'interval' },
        ],
      },
      {
        id: 'b-block-2',
        blockNumber: 2,
        title: 'Heavy Pound',
        targetMinutes: 5,
        enabled: true,
        drills: [
          { id: 'b-b2-d1', name: 'Side-to-Side Hop Switches', cue: 'Move feet and ball at the exact same time', type: 'countdown' },
          { id: 'b-b2-d2', name: 'Low V-Dribble', cue: 'Deep athletic stance, pound hard', type: 'countdown' },
        ],
      },
      {
        id: 'b-block-3',
        blockNumber: 3,
        title: 'First-Step Explosion',
        targetMinutes: 7,
        enabled: true,
        drills: [
          { id: 'b-b3-d1', name: 'Split-Stance Drop & Go', cue: 'Drop violently into low split stance, pound once, rip back leg through', type: 'reps' },
          { id: 'b-b3-d2', name: 'Tall-to-Small Push-Out', cue: 'Drop shin angle and cover max ground on Dribble 1', type: 'reps' },
        ],
      },
      {
        id: 'b-block-4',
        blockNumber: 4,
        title: 'Brakes & Dylan Harper Live Attacks',
        targetMinutes: 9,
        enabled: true,
        drills: [
          { id: 'b-b4-d1', name: 'PG Primer: Pocket Pull Retreat & Inverted Drag', cue: 'Drop hips and pull ball cleanly to hip pocket; sell the inverted drag step', type: 'countdown', durationSeconds: 120 },
          { id: 'b-b4-d2', name: 'Dylan Harper Live Attacks', cue: 'Auto-scales with your Tier — drive downhill and finish off two feet', type: 'live_attacks' },
        ],
      },
    ],
  };
}

export const HANDLE_DRILL_LIBRARY: Pick<HandleDrill, 'name' | 'cue' | 'type'>[] = [
  { name: 'Pound Dribble + Jab Step', cue: 'Heavy pound while jabbing opposite foot; chest up, core tight', type: 'interval' },
  { name: 'Pound + Control Drag', cue: 'Drag side-to-side below knee height; hand stays over top of ball', type: 'interval' },
  { name: 'Lunge & Retract', cue: 'Quick forward dribble into single-leg lunge, retreat ball cleanly to hip pocket', type: 'interval' },
  { name: '30s V-Dribble Challenge', cue: 'Rapid front V-dribbles below knee height; max fingertip speed', type: 'interval' },
  { name: 'Weak-Hand Pound to Cross', cue: 'Snap ball hard with off hand, eyes up', type: 'interval' },
  { name: 'Core 4 Burnout', cue: 'Cycle Inside-Out → Cross → Between → Behind cleanly; speed up progressively', type: 'countdown' },
  { name: 'Pound + Combo Variations', cue: 'Add a heavy pound before every move; stay in a wide, low athletic base', type: 'countdown' },
  { name: 'Rhythm Chops & Multi-Counters', cue: 'Double Between-the-Legs & Between-to-Behind; slow setup, violent burst', type: 'countdown' },
  { name: 'Low-to-High Pound Switches', cue: 'Alternate rapid below-knee pounds into high speed pounds without losing posture', type: 'countdown' },
  { name: 'Same-Foot Stop & Cross-Step', cue: 'Ball and foot hit together; protect with body frame, explode out', type: 'reps' },
  { name: 'Shifty Push-Out', cue: 'Two hard pounds, push ball 4–5 ft ahead on a low slide, gather into sudden stop', type: 'reps' },
  { name: 'Split-Stance Drop & Go', cue: 'Drop violently into low split stance, pound once, rip back leg through', type: 'reps' },
  { name: 'Retreat & Re-Attack', cue: 'Sell drive, bounce retreat to space, then change pace sharply back downhill', type: 'reps' },
  { name: 'Cross-Jab 1-Dribble Burst', cue: 'Sell jab with shoulders, push ball past defender hip', type: 'reps' },
  { name: 'Eyes-Up Pressure Freestyle', cue: 'Mix hesitations, crossovers & retreats while scanning the court — never stare at the ball', type: 'countdown' },
  { name: '1-Minute Exhaustion Finisher', cue: 'Rapid low pounds transitioning straight into high-speed pounds — eyes up through fatigue', type: 'countdown' },
  { name: 'Live Game-Speed Finishes', cue: 'Auto-scales with your Tier — attack downhill with a crisp 1–2 combo into a balanced finish', type: 'live_attacks' },
  { name: 'Hesitation → Burst to Rim', cue: 'Float the hesitation at 60% speed, eyes up, then explode downhill into a two-foot finish', type: 'live_attacks' },
  { name: 'Inside-Out → Tight Cross → Jump Stop', cue: 'Shift the defender wide, snap a low crossover, and land on a balanced two-foot stop', type: 'live_attacks' },
  { name: 'Retreat → Change-of-Pace Attack', cue: 'Sell drive, bounce retreat to space, then re-attack downhill or into a pull-up', type: 'live_attacks' },
];

export function getTotalActiveMinutes(sessions: HandleSessionLog[]): number {
  const totalSec = sessions.reduce((sum, s) => sum + Math.max(0, s.durationSeconds), 0);
  return Math.floor(totalSec / 60);
}

export function getTierForMinutes(totalMinutes: number): HandleTierConfig {
  const mins = Math.max(0, totalMinutes);
  for (let i = HANDLE_TIERS.length - 1; i >= 0; i--) {
    if (mins >= HANDLE_TIERS[i].minMinutes) return HANDLE_TIERS[i];
  }
  return HANDLE_TIERS[0];
}

export function getTierProgress(totalMinutes: number): {
  tier: HandleTierConfig;
  nextTier: HandleTierConfig | null;
  minutesRemaining: number;
  progressPct: number;
} {
  const tier = getTierForMinutes(totalMinutes);
  const nextTier = HANDLE_TIERS.find((t) => t.level === tier.level + 1) ?? null;
  if (!nextTier) {
    return { tier, nextTier: null, minutesRemaining: 0, progressPct: 100 };
  }
  const span = nextTier.minMinutes - tier.minMinutes;
  const elapsed = Math.max(0, totalMinutes - tier.minMinutes);
  return {
    tier,
    nextTier,
    minutesRemaining: Math.max(0, nextTier.minMinutes - totalMinutes),
    progressPct: Math.min(100, Math.round((elapsed / span) * 100)),
  };
}

export function getSuggestedWorkoutKey(sessions: HandleSessionLog[]): HandleWorkoutKey {
  if (sessions.length === 0) return 'A';
  const latest = [...sessions].sort((a, b) => b.createdAt - a.createdAt)[0];
  return latest.workoutKey === 'A' ? 'B' : 'A';
}

export interface ResolvedDrillParams {
  workSeconds: number;
  restSeconds: number;
  rounds: number;
  durationSeconds: number;
  repsPerSide: number;
  sets: number;
  targetReps: number;
  displayName: string;
  displayCue: string;
  startingSpot?: string;
  burstMode: 'none' | 'fixed30' | 'random30';
  randomCues: boolean;
}

export function resolveDrillParams(
  drill: HandleDrill,
  blockNumber: 1 | 2 | 3 | 4,
  tier: HandleTierConfig,
): ResolvedDrillParams {
  const isDefaultLiveAttacks =
    drill.type === 'live_attacks' &&
    (drill.name === 'Live Game-Speed Finishes' ||
      drill.name === 'Dylan Harper Live Attacks' ||
      drill.name === 'Ant-Man Live Attacks');

  return {
    workSeconds: drill.workSeconds ?? tier.block1Work,
    restSeconds:
      drill.restSeconds ?? (drill.type === 'reps' ? tier.block3Rest : tier.block1Rest),
    rounds: drill.rounds ?? tier.block1Rounds,
    durationSeconds: drill.durationSeconds ?? tier.block2Duration,
    repsPerSide: drill.repsPerSide ?? tier.block3RepsPerSide,
    sets: drill.sets ?? tier.block3Sets,
    targetReps: drill.targetReps ?? tier.block4TargetReps,
    displayName: isDefaultLiveAttacks ? tier.block4MoveTitle : drill.name,
    displayCue: isDefaultLiveAttacks ? tier.block4MoveCue : drill.cue,
    startingSpot: isDefaultLiveAttacks ? tier.block4StartingSpot : undefined,
    burstMode: blockNumber === 2 && drill.type === 'countdown' ? tier.block2BurstMode : 'none',
    randomCues: drill.type === 'live_attacks' && tier.block4RandomCues,
  };
}

/** Upgrade untouched legacy "Ant-Man" Block 4 labels to Dylan Harper without losing user edits. */
export function migrateLegacyHandleTemplate(
  tpl: HandleRoutineTemplate,
): HandleRoutineTemplate {
  const migrateBlocks = (blocks: HandleBlock[]) =>
    blocks.map((b) => ({
      ...b,
      title:
        b.title === 'Brakes & Ant-Man Live Attacks'
          ? 'Brakes & Dylan Harper Live Attacks'
          : b.title,
      drills: b.drills.map((d) =>
        d.name === 'Ant-Man Live Attacks'
          ? {
              ...d,
              name: 'Dylan Harper Live Attacks',
              cue: 'Auto-scales with your Tier — drive downhill and finish off two feet',
            }
          : d,
      ),
    }));
  return {
    A: migrateBlocks(tpl.A),
    B: migrateBlocks(tpl.B),
  };
}

export function formatMmSs(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function formatDrillMeta(
  drill: HandleDrill,
  blockNumber: 1 | 2 | 3 | 4,
  tier: HandleTierConfig,
): string {
  const p = resolveDrillParams(drill, blockNumber, tier);
  if (drill.type === 'interval') {
    const restText = p.restSeconds > 0 ? `${p.restSeconds}s break` : 'no break';
    return `${p.workSeconds}s go · ${restText} · ${p.rounds} rounds`;
  }
  if (drill.type === 'countdown') {
    const burst =
      p.burstMode === 'fixed30'
        ? ' · 30s bursts'
        : p.burstMode === 'random30'
          ? ' · random bursts'
          : '';
    return `${formatMmSs(p.durationSeconds)}${burst}`;
  }
  if (drill.type === 'reps') {
    return `${p.repsPerSide}/side · ${p.sets} sets · ${p.restSeconds}s break`;
  }
  return `Goal: ${p.targetReps}${p.randomCues ? '+ random moves' : ' finishes'}`;
}

export function cloneBlocks(blocks: HandleBlock[]): HandleBlock[] {
  return blocks.map((b) => ({
    ...b,
    drills: b.drills.map((d) => ({ ...d })),
  }));
}

export function loadHandleSessions(): HandleSessionLog[] {
  try {
    const raw = window.localStorage.getItem(HANDLE_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HandleSessionLog[]) : [];
  } catch {
    return [];
  }
}

export function saveHandleSessions(sessions: HandleSessionLog[]): void {
  try {
    window.localStorage.setItem(HANDLE_SESSIONS_KEY, JSON.stringify(sessions));
  } catch {
    // ignore storage quota errors
  }
}

export function loadHandleTemplate(): HandleRoutineTemplate {
  try {
    const raw = window.localStorage.getItem(HANDLE_TEMPLATE_KEY);
    if (!raw) return createDefaultHandleTemplate();
    const parsed = JSON.parse(raw) as Partial<HandleRoutineTemplate>;
    if (Array.isArray(parsed.A) && Array.isArray(parsed.B) && parsed.A.length > 0 && parsed.B.length > 0) {
      return migrateLegacyHandleTemplate({ A: parsed.A, B: parsed.B });
    }
    return createDefaultHandleTemplate();
  } catch {
    return createDefaultHandleTemplate();
  }
}

export function saveHandleTemplate(template: HandleRoutineTemplate): void {
  try {
    window.localStorage.setItem(HANDLE_TEMPLATE_KEY, JSON.stringify(template));
  } catch {
    // ignore storage quota errors
  }
}

export function loadHandleMuted(): boolean {
  try {
    return window.localStorage.getItem(HANDLE_MUTED_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveHandleMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(HANDLE_MUTED_KEY, muted ? '1' : '0');
  } catch {
    // ignore
  }
}
