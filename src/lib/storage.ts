import { BUILTIN_TEMPLATES } from '../data/defaultTemplate.ts';
import type { SavedFormCheck } from './formAnalyzer.ts';
import type { DrillLog, WorkoutSession, WorkoutTemplate, WorkoutTimerState } from '../types.ts';
import { todayISO } from './stats.ts';

const KEYS = {
  sessions: 'courtlog_sessions_v1',
  templates: 'courtlog_templates_v1',
  draft: 'courtlog_draft_v1',
  timer: 'courtlog_timer_v1',
  formChecks: 'courtlog_form_checks_v1',
  weeklyGoal: 'courtlog_weekly_goal_v1',
} as const;

export const IDLE_TIMER: WorkoutTimerState = {
  status: 'idle',
  startedAt: null,
  resumedAt: null,
  accumulatedMs: 0,
};

function safeGetItem(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function loadTimer(): WorkoutTimerState {
  const saved = safeParse<WorkoutTimerState | null>(safeGetItem(KEYS.timer), null);
  if (saved && (saved.status === 'idle' || saved.status === 'running' || saved.status === 'paused')) {
    return saved;
  }
  return IDLE_TIMER;
}

export function saveTimer(timer: WorkoutTimerState): boolean {
  return safeSetItem(KEYS.timer, JSON.stringify(timer));
}

export function loadFormChecks(): SavedFormCheck[] {
  const saved = safeParse<SavedFormCheck[]>(safeGetItem(KEYS.formChecks), []);
  return Array.isArray(saved) ? saved : [];
}

export function saveFormChecks(checks: SavedFormCheck[]): boolean {
  return safeSetItem(KEYS.formChecks, JSON.stringify(checks));
}

export function loadWeeklyGoal(fallback = 1000): number {
  const saved = Number(safeGetItem(KEYS.weeklyGoal));
  return Number.isFinite(saved) && saved >= 10 ? Math.floor(saved) : fallback;
}

export function saveWeeklyGoal(goal: number): boolean {
  const clean = Math.max(10, Math.min(50000, Math.floor(goal) || 1000));
  return safeSetItem(KEYS.weeklyGoal, String(clean));
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  templates: WorkoutTemplate[];
  sessions: WorkoutSession[];
  formChecks?: SavedFormCheck[];
  weeklyGoal?: number;
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mergeBuiltinTemplates(saved: WorkoutTemplate[]): WorkoutTemplate[] {
  const existingIds = new Set(saved.map((t) => t.id));
  const missing = BUILTIN_TEMPLATES.filter((t) => !existingIds.has(t.id));
  return [...saved, ...missing];
}

export function loadTemplates(): WorkoutTemplate[] {
  const saved = safeParse<WorkoutTemplate[]>(safeGetItem(KEYS.templates), []);
  if (!Array.isArray(saved) || saved.length === 0) return BUILTIN_TEMPLATES;
  return mergeBuiltinTemplates(saved);
}

export function saveTemplates(templates: WorkoutTemplate[]): boolean {
  return safeSetItem(KEYS.templates, JSON.stringify(templates));
}

export function loadSessions(): WorkoutSession[] {
  const saved = safeParse<WorkoutSession[]>(safeGetItem(KEYS.sessions), []);
  return Array.isArray(saved) ? saved : [];
}

export function saveSessions(sessions: WorkoutSession[]): boolean {
  return safeSetItem(KEYS.sessions, JSON.stringify(sessions));
}

export function createEmptyDraft(template: WorkoutTemplate, date = todayISO()): WorkoutSession {
  const drills: Record<string, DrillLog> = {};
  for (const block of template.blocks) {
    for (const drill of block.drills) {
      drills[drill.id] = {
        drillId: drill.id,
        makes: 0,
        attempts: 0,
        targetMakes: drill.targetMakes,
      };
    }
  }
  const now = Date.now();
  return {
    id: `draft-${now}`,
    date,
    templateId: template.id,
    templateName: template.name,
    drills,
    moodTags: [],
    notes: '',
    makesOnly: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function loadDraft(fallbackTemplate: WorkoutTemplate): WorkoutSession {
  const saved = safeParse<WorkoutSession | null>(safeGetItem(KEYS.draft), null);
  if (saved && saved.drills && typeof saved.date === 'string') return saved;
  return createEmptyDraft(fallbackTemplate);
}

export function saveDraft(draft: WorkoutSession): boolean {
  return safeSetItem(KEYS.draft, JSON.stringify(draft));
}

export function exportBackupJSON(
  templates: WorkoutTemplate[],
  sessions: WorkoutSession[],
): string {
  const payload: BackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    templates,
    sessions,
    formChecks: loadFormChecks(),
    weeklyGoal: loadWeeklyGoal(),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseBackupJSON(raw: string): {
  templates: WorkoutTemplate[];
  sessions: WorkoutSession[];
  formChecks?: SavedFormCheck[];
  weeklyGoal?: number;
} {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error('Invalid JSON file.');
  }

  if (!data || typeof data !== 'object') {
    throw new Error('Backup file must be a JSON object.');
  }

  const record = data as Record<string, unknown>;
  if (!Array.isArray(record.sessions) || !Array.isArray(record.templates)) {
    throw new Error('Backup must include "templates" and "sessions" arrays.');
  }

  // Validate templates shape before accepting
  for (const t of record.templates) {
    if (!t || typeof t !== 'object') throw new Error('Malformed template entry.');
    const tpl = t as Partial<WorkoutTemplate>;
    if (typeof tpl.id !== 'string' || typeof tpl.name !== 'string' || !Array.isArray(tpl.blocks)) {
      throw new Error('Template is missing required fields (id, name, blocks).');
    }
    for (const block of tpl.blocks) {
      if (!block || typeof block !== 'object' || typeof block.id !== 'string' || !Array.isArray(block.drills)) {
        throw new Error(`Malformed section in template "${tpl.name}".`);
      }
      for (const drill of block.drills) {
        if (
          !drill ||
          typeof drill !== 'object' ||
          typeof drill.id !== 'string' ||
          typeof drill.name !== 'string' ||
          !Number.isFinite(drill.targetMakes) ||
          drill.targetMakes < 1
        ) {
          throw new Error(`Malformed drill in template "${tpl.name}".`);
        }
      }
    }
  }

  // Validate session & drill invariants (finite numbers, attempts >= makes when tracked)
  const sanitizedSessions: WorkoutSession[] = [];
  for (const s of record.sessions) {
    if (!s || typeof s !== 'object') throw new Error('Malformed session entry.');
    const sess = s as WorkoutSession;
    if (
      typeof sess.id !== 'string' ||
      typeof sess.date !== 'string' ||
      !sess.drills ||
      typeof sess.drills !== 'object' ||
      Array.isArray(sess.drills)
    ) {
      throw new Error('Session is missing required fields (id, date, drills).');
    }
    if (!Array.isArray(sess.moodTags) || typeof sess.notes !== 'string') {
      throw new Error(`Session "${sess.id}" has invalid moodTags or notes.`);
    }
    for (const log of Object.values(sess.drills)) {
      if (!log || typeof log !== 'object' || !Number.isFinite(log.makes) || log.makes < 0) {
        throw new Error('Drill makes must be a non-negative number.');
      }
      if (log.attempts !== null) {
        if (!Number.isFinite(log.attempts)) {
          throw new Error(`Invalid drill "${log.drillId}": attempts must be a number or null.`);
        }
        if (log.attempts < log.makes) {
          throw new Error(`Invalid drill "${log.drillId}": attempts cannot be less than makes.`);
        }
      }
    }
    sanitizedSessions.push(sess);
  }

  const formChecks = Array.isArray(record.formChecks)
    ? (record.formChecks.filter(
        (c): c is SavedFormCheck =>
          Boolean(c && typeof c === 'object' && typeof (c as SavedFormCheck).id === 'string'),
      ))
    : undefined;
  const weeklyGoal =
    typeof record.weeklyGoal === 'number' && Number.isFinite(record.weeklyGoal) && record.weeklyGoal >= 10
      ? Math.floor(record.weeklyGoal)
      : undefined;

  const templates = record.templates as WorkoutTemplate[];
  return {
    templates: mergeBuiltinTemplates(templates),
    sessions: sanitizedSessions,
    formChecks,
    weeklyGoal,
  };
}
