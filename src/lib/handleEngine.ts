import type {
  HandleBlock,
  HandleDrill,
  HandleRoutineTemplate,
  HandleSessionLog,
  HandleTierConfig,
  HandleWorkoutKey,
} from '../types/handle.ts';

export const HANDLE_SESSIONS_KEY = 'courtlog_handle_sessions_v1';
export const HANDLE_TEMPLATE_KEY = 'courtlog_handle_template_v1';
export const HANDLE_MUTED_KEY = 'courtlog_handle_muted_v1';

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
    block4MoveTitle: 'Walk-Up Hezi → Burst to Rim',
    block4MoveCue: 'Eyes at rim on the hang, drop hips, explode downhill past defender',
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
    block4MoveTitle: 'Split-Stance Tween → Burst + Tight Behind-the-Back Counter',
    block4MoveCue: 'Snap tween hard into low split, explode or wrap tight behind back',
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
    block4MoveTitle: 'Full 4-Move Package + Downhill Snatch-Back Pull-Up',
    block4MoveCue: 'Attack downhill at full speed, slam brakes on outside foot, snatch clean',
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
    block4MoveCue: 'React immediately to each flashed move at full game speed',
    block4TargetReps: 30,
    block4RandomCues: true,
  },
];

export const TIER4_LIVE_CUES: { move: string; cue: string }[] = [
  {
    move: 'Walk-Up Hezi → Burst to Rim',
    cue: 'Freeze defender with eyes up, drop hips and explode downhill',
  },
  {
    move: 'Split-Stance Tween → Burst',
    cue: 'Snap between legs into wide split stance and rip through on dribble 1',
  },
  {
    move: 'Tight Behind-the-Back Counter',
    cue: 'Wrap ball tight behind hips without raising shoulders',
  },
  {
    move: 'Downhill Snatch-Back Pull-Up',
    cue: 'Hard outside-foot brake, snap ball back behind hip, rise on balance',
  },
  {
    move: 'Inverted Drag → Cross Burst',
    cue: 'Sell the drag hesitation, then snap low cross below knees',
  },
  {
    move: 'Pocket Pull → Counter Drive',
    cue: 'Pull ball cleanly to hip pocket, read imaginary reach, burst opposite',
  },
];

export function createDefaultHandleTemplate(): HandleRoutineTemplate {
  return {
    A: [
      {
        id: 'a-block-1',
        blockNumber: 1,
        title: 'Weak-Hand Wake-Up',
        targetMinutes: 4,
        enabled: true,
        drills: [
          {
            id: 'a-b1-d1',
            name: 'Reverse Yo-Yo',
            cue: "Keep hand on top/side—don't cup underneath",
            type: 'interval',
          },
          {
            id: 'a-b1-d2',
            name: 'V-Between',
            cue: 'Stay low; keep ball below knee height',
            type: 'interval',
          },
        ],
      },
      {
        id: 'a-block-2',
        blockNumber: 2,
        title: 'Heavy Pound',
        targetMinutes: 5,
        enabled: true,
        drills: [
          {
            id: 'a-b2-d1',
            name: 'Low V-Dribble',
            cue: 'Turn wrist over hard; ball should sound loud',
            type: 'countdown',
          },
          {
            id: 'a-b2-d2',
            name: 'V-Dribble to Double Cross',
            cue: 'Keep crossovers tight below knees',
            type: 'countdown',
          },
        ],
      },
      {
        id: 'a-block-3',
        blockNumber: 3,
        title: 'First-Step Explosion',
        targetMinutes: 7,
        enabled: true,
        drills: [
          {
            id: 'a-b3-d1',
            name: 'Tall-to-Small Push-Out',
            cue: 'Drop chest to front knee; push ball 4–5 ft ahead, not down',
            type: 'reps',
          },
          {
            id: 'a-b3-d2',
            name: 'Negative-Step Burst',
            cue: 'Tiny step back with drive foot to drop shin angle, then launch',
            type: 'reps',
          },
        ],
      },
      {
        id: 'a-block-4',
        blockNumber: 4,
        title: 'Brakes & Ant-Man Live Attacks',
        targetMinutes: 9,
        enabled: true,
        drills: [
          {
            id: 'a-b4-d1',
            name: 'PG Primer: Between Bounce Out',
            cue: 'Stay balanced on balls of feet',
            type: 'countdown',
            durationSeconds: 120,
          },
          {
            id: 'a-b4-d2',
            name: 'Ant-Man Live Attacks',
            cue: 'Auto-scales with your Tier — explode out of every move at game speed',
            type: 'live_attacks',
          },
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
          {
            id: 'b-b1-d1',
            name: 'Forward Yo-Yo',
            cue: 'Extend arm fully to stretch reach',
            type: 'interval',
          },
          {
            id: 'b-b1-d2',
            name: 'Low Tap Circle',
            cue: 'Rapid fingertip taps 2–3 inches off floor',
            type: 'interval',
          },
        ],
      },
      {
        id: 'b-block-2',
        blockNumber: 2,
        title: 'Heavy Pound',
        targetMinutes: 5,
        enabled: true,
        drills: [
          {
            id: 'b-b2-d1',
            name: 'Side-to-Side Hop Switches',
            cue: 'Move feet and ball at the exact same time',
            type: 'countdown',
          },
          {
            id: 'b-b2-d2',
            name: 'Low V-Dribble',
            cue: 'Deep athletic stance, pound hard',
            type: 'countdown',
          },
        ],
      },
      {
        id: 'b-block-3',
        blockNumber: 3,
        title: 'First-Step Explosion',
        targetMinutes: 7,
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
            name: 'Tall-to-Small Push-Out',
            cue: 'Drop shin angle and cover max ground on Dribble 1',
            type: 'reps',
          },
        ],
      },
      {
        id: 'b-block-4',
        blockNumber: 4,
        title: 'Brakes & Ant-Man Live Attacks',
        targetMinutes: 9,
        enabled: true,
        drills: [
          {
            id: 'b-b4-d1',
            name: 'PG Primer: Pocket Pull Retreat & Inverted Drag',
            cue: 'Drop hips and pull ball cleanly to hip pocket; sell the inverted drag step',
            type: 'countdown',
            durationSeconds: 120,
          },
          {
            id: 'b-b4-d2',
            name: 'Ant-Man Live Attacks',
            cue: 'Auto-scales with your Tier — explode out of every move at game speed',
            type: 'live_attacks',
          },
        ],
      },
    ],
  };
}

export const HANDLE_DRILL_LIBRARY: Pick<HandleDrill, 'name' | 'cue' | 'type'>[] = [
  { name: 'Reverse Yo-Yo', cue: "Keep hand on top/side—don't cup underneath", type: 'interval' },
  { name: 'V-Between', cue: 'Stay low; keep ball below knee height', type: 'interval' },
  { name: 'Forward Yo-Yo', cue: 'Extend arm fully to stretch reach', type: 'interval' },
  { name: 'Low Tap Circle', cue: 'Rapid fingertip taps 2–3 inches off floor', type: 'interval' },
  { name: 'Weak-Hand Pound to Cross', cue: 'Snap ball hard with off hand, eyes up', type: 'interval' },
  { name: 'Low V-Dribble', cue: 'Turn wrist over hard; ball should sound loud', type: 'countdown' },
  { name: 'V-Dribble to Double Cross', cue: 'Keep crossovers tight below knees', type: 'countdown' },
  { name: 'Side-to-Side Hop Switches', cue: 'Move feet and ball at the exact same time', type: 'countdown' },
  { name: 'Heavy Pound Tween-Behind', cue: 'Stay in a loaded squat; punch every dribble', type: 'countdown' },
  { name: 'Tall-to-Small Push-Out', cue: 'Drop chest to front knee; push ball 4–5 ft ahead, not down', type: 'reps' },
  { name: 'Negative-Step Burst', cue: 'Tiny step back with drive foot to drop shin angle, then launch', type: 'reps' },
  { name: 'Split-Stance Drop & Go', cue: 'Drop violently into low split stance, pound once, rip back leg through', type: 'reps' },
  { name: 'Cross-Jab 1-Dribble Burst', cue: 'Sell jab with shoulders, push ball past defender hip', type: 'reps' },
  { name: 'PG Primer: Between Bounce Out', cue: 'Stay balanced on balls of feet', type: 'countdown' },
  { name: 'PG Primer: Pocket Pull Retreat & Inverted Drag', cue: 'Drop hips and pull ball cleanly to hip pocket; sell the inverted drag step', type: 'countdown' },
  { name: 'Ant-Man Live Attacks', cue: 'Explode out of every move at full game speed', type: 'live_attacks' },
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
  burstMode: 'none' | 'fixed30' | 'random30';
  randomCues: boolean;
}

export function resolveDrillParams(
  drill: HandleDrill,
  blockNumber: 1 | 2 | 3 | 4,
  tier: HandleTierConfig,
): ResolvedDrillParams {
  const isDefaultLiveAttacks =
    drill.type === 'live_attacks' && drill.name === 'Ant-Man Live Attacks';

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
    burstMode: blockNumber === 2 && drill.type === 'countdown' ? tier.block2BurstMode : 'none',
    randomCues: drill.type === 'live_attacks' && tier.block4RandomCues,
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
    const restText = p.restSeconds > 0 ? `${p.restSeconds}s OFF` : '0s OFF';
    return `${p.workSeconds}s ON / ${restText} · ${p.rounds} rds`;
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
    return `${p.repsPerSide}/side · ${p.sets} sets · ${p.restSeconds}s rest`;
  }
  return `Target: ${p.targetReps}${p.randomCues ? '+ random cues' : ' reps'}`;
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
      return { A: parsed.A, B: parsed.B };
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
