export type DrillCategory = 'warmup' | 'midrange' | 'three' | 'freethrow';
export type ShotDirection = 'left' | 'right' | 'neutral';

export const MOOD_TAGS = [
  'Hot',
  'Locked In',
  'Cold Start',
  'Tired Legs',
  'Sore',
  'Rushed',
] as const;

export type MoodTag = (typeof MOOD_TAGS)[number];

export interface TemplateDrill {
  id: string;
  name: string;
  description?: string;
  targetMakes: number;
  category: DrillCategory;
  direction: ShotDirection;
  editableTarget?: boolean;
  trackStreak?: boolean;
}

export interface TemplateBlock {
  id: string;
  name: string;
  drills: TemplateDrill[];
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  isDefault?: boolean;
  blocks: TemplateBlock[];
}

export interface DrillLog {
  drillId: string;
  makes: number;
  attempts: number | null;
  targetMakes: number;
  bestStreak?: number;
}

export interface WorkoutSession {
  id: string;
  date: string; // YYYY-MM-DD local date
  templateId: string;
  templateName: string;
  drills: Record<string, DrillLog>;
  skippedDrillIds?: string[];
  extraDrills?: TemplateDrill[];
  moodTags: MoodTag[];
  notes: string;
  makesOnly: boolean;
  startedAt?: number | null;
  endedAt?: number | null;
  durationSeconds?: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface WorkoutTimerState {
  status: 'idle' | 'running' | 'paused';
  startedAt: number | null;
  resumedAt: number | null;
  accumulatedMs: number;
}

export type NavTab = 'logger' | 'workouts' | 'history' | 'analytics' | 'templates';

export interface UserProfile {
  id: string;
  name: string;
  createdAt: number;
}

export interface StatLine {
  makes: number;
  attempts: number;
  targetMakes: number;
  pct: number | null; // 0-100 or null when no tracked attempts
}
