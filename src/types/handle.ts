export type HandleWorkoutKey = 'A' | 'B';

export type HandleDrillType = 'interval' | 'countdown' | 'reps' | 'live_attacks';

export interface HandleDrill {
  id: string;
  name: string;
  cue: string;
  type: HandleDrillType;
  /** Undefined means Auto (scales dynamically with current Tier). */
  rounds?: number;
  workSeconds?: number;
  restSeconds?: number;
  durationSeconds?: number;
  repsPerSide?: number;
  sets?: number;
  targetReps?: number;
}

export interface HandleBlock {
  id: string;
  blockNumber: 1 | 2 | 3 | 4;
  title: string;
  targetMinutes: number;
  enabled: boolean;
  drills: HandleDrill[];
}

export interface HandleRoutineTemplate {
  A: HandleBlock[];
  B: HandleBlock[];
}

export interface HandleRoutinePreset {
  id: string;
  name: string;
  description?: string;
  template: HandleRoutineTemplate;
}

export interface HandleTierConfig {
  level: 1 | 2 | 3 | 4;
  name: string;
  minMinutes: number;
  maxMinutes: number | null; // null = endless
  block1Work: number;
  block1Rest: number;
  block1Rounds: number;
  block2Duration: number;
  block2BurstMode: 'none' | 'fixed30' | 'random30';
  block3RepsPerSide: number;
  block3Rest: number;
  block3Sets: number;
  block4MoveTitle: string;
  block4StartingSpot: string;
  block4MoveCue: string;
  block4TargetReps: number;
  block4RandomCues: boolean;
}

export interface HandleSessionLog {
  id: string;
  date: string; // YYYY-MM-DD
  workoutKey: HandleWorkoutKey;
  durationSeconds: number;
  tierLevel: 1 | 2 | 3 | 4;
  completedBlocks: number;
  totalReps?: number;
  manual?: boolean;
  createdAt: number;
}
