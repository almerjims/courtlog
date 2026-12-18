import { BUILTIN_TEMPLATES } from '../data/defaultTemplate.ts';
import type { DrillLog, WorkoutSession, WorkoutTemplate, WorkoutTimerState } from '../types.ts';
import { todayISO } from './stats.ts';

const KEYS = {
  sessions: 'courtlog_sessions_v1',
  templates: 'courtlog_templates_v1',
  draft: 'courtlog_draft_v1',
  timer: 'courtlog_timer_v1',
} as const;

export const IDLE_TIMER: WorkoutTimerState = {
  status: 'idle',
  startedAt: null,
  resumedAt: null,
  accumulatedMs: 0,
};

export function loadTimer(): WorkoutTimerState {
  const saved = safeParse<WorkoutTimerState | null>(localStorage.getItem(KEYS.timer), null);
  if (saved && (saved.status === 'idle' || saved.status === 'running' || saved.status === 'paused')) {
    return saved;
  }
  return IDLE_TIMER;
}

export function saveTimer(timer: WorkoutTimerState): void {
  localStorage.setItem(KEYS.timer, JSON.stringify(timer));
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  templates: WorkoutTemplate[];
  sessions: WorkoutSession[];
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
  const saved = safeParse<WorkoutTemplate[]>(localStorage.getItem(KEYS.templates), []);
  if (!Array.isArray(saved) || saved.length === 0) return BUILTIN_TEMPLATES;
  return mergeBuiltinTemplates(saved);
}

export function saveTemplates(templates: WorkoutTemplate[]): void {
  localStorage.setItem(KEYS.templates, JSON.stringify(templates));
}

export function loadSessions(): WorkoutSession[] {
  const saved = safeParse<WorkoutSession[]>(localStorage.getItem(KEYS.sessions), []);
  return Array.isArray(saved) ? saved : [];
}

export function saveSessions(sessions: WorkoutSession[]): void {
  localStorage.setItem(KEYS.sessions, JSON.stringify(sessions));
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
  const saved = safeParse<WorkoutSession | null>(localStorage.getItem(KEYS.draft), null);
  if (saved && saved.drills && typeof saved.date === 'string') return saved;
  return createEmptyDraft(fallbackTemplate);
}

export function saveDraft(draft: WorkoutSession): void {
  localStorage.setItem(KEYS.draft, JSON.stringify(draft));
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
  };
  return JSON.stringify(payload, null, 2);
}

export function parseBackupJSON(raw: string): {
  templates: WorkoutTemplate[];
  sessions: WorkoutSession[];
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

  // Validate basic session & drill invariants (attempts >= makes when tracked)
  for (const s of record.sessions) {
    if (!s || typeof s !== 'object') throw new Error('Malformed session entry.');
    const sess = s as WorkoutSession;
    if (typeof sess.id !== 'string' || typeof sess.date !== 'string' || !sess.drills) {
      throw new Error('Session is missing required fields (id, date, drills).');
    }
    for (const log of Object.values(sess.drills)) {
      if (log.makes < 0) throw new Error('Drill makes cannot be negative.');
      if (log.attempts !== null && log.attempts < log.makes) {
        throw new Error(`Invalid drill "${log.drillId}": attempts cannot be less than makes.`);
      }
    }
  }

  const templates = record.templates as WorkoutTemplate[];
  return {
    templates: mergeBuiltinTemplates(templates),
    sessions: record.sessions as WorkoutSession[],
  };
}
