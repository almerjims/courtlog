import { BUILTIN_TEMPLATES } from '../data/defaultTemplate.ts';
import {
  DEFAULT_HANDLE_ROUTINE_ID,
  createDefaultHandlePresets,
  createDefaultHandleTemplate,
  createLegacyPersonalHandleTemplate,
  migrateLegacyHandleTemplate,
} from './handleEngine.ts';
import type {
  HandleRoutinePreset,
  HandleRoutineTemplate,
  HandleSessionLog,
} from '../types/handle.ts';
import type {
  DrillLog,
  TrainingPartnerMode,
  UserProfile,
  WorkoutSession,
  WorkoutTemplate,
  WorkoutTimerState,
} from '../types.ts';
import { todayISO } from './stats.ts';

export const DEFAULT_PROFILE_ID = 'default';

const PROFILES_KEY = 'courtlog_profiles_v1';
const ACTIVE_PROFILE_KEY = 'courtlog_active_profile_v1';

const LEGACY_KEYS = {
  sessions: 'courtlog_sessions_v1',
  templates: 'courtlog_templates_v1',
  draft: 'courtlog_draft_v1',
  timer: 'courtlog_timer_v1',
  formChecks: 'courtlog_form_checks_v1',
  weeklyGoal: 'courtlog_weekly_goal_v1',
  handleSessions: 'courtlog_handle_sessions_v1',
  handleTemplate: 'courtlog_handle_template_v1',
  handleTemplates: 'courtlog_handle_templates_v1',
  activeHandleTemplateId: 'courtlog_active_handle_template_v1',
  sync: 'courtlog_sync_v1',
  updatedAt: 'courtlog_updated_at_v1',
} as const;

export type ProfileStorageSlot = keyof typeof LEGACY_KEYS;

/**
 * Default profile ('default') keeps the exact legacy localStorage keys so any
 * existing phone/browser data is preserved untouched with zero migration risk.
 * Additional users get fully isolated per-profile keys.
 */
export function storageKeyFor(slot: ProfileStorageSlot, profileId = DEFAULT_PROFILE_ID): string {
  if (!profileId || profileId === DEFAULT_PROFILE_ID) return LEGACY_KEYS[slot];
  return `courtlog_u_${profileId}_${slot}_v1`;
}

export const IDLE_TIMER: WorkoutTimerState = {
  status: 'idle',
  startedAt: null,
  resumedAt: null,
  accumulatedMs: 0,
};

export function safeGetItem(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

export function safeSetItem(key: string, value: string): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function safeRemoveItem(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const DEFAULT_PROFILE: UserProfile = {
  id: DEFAULT_PROFILE_ID,
  name: 'Player 1',
  createdAt: 0,
};

export function loadProfiles(): UserProfile[] {
  const saved = safeParse<UserProfile[]>(safeGetItem(PROFILES_KEY), []);
  if (!Array.isArray(saved) || saved.length === 0) return [DEFAULT_PROFILE];
  const valid = saved.filter(
    (p): p is UserProfile =>
      Boolean(p && typeof p.id === 'string' && p.id.trim() && typeof p.name === 'string'),
  );
  if (!valid.some((p) => p.id === DEFAULT_PROFILE_ID)) {
    return [DEFAULT_PROFILE, ...valid];
  }
  return valid;
}

export function saveProfiles(profiles: UserProfile[]): boolean {
  return safeSetItem(PROFILES_KEY, JSON.stringify(profiles));
}

export function loadActiveProfileId(profiles: UserProfile[]): string {
  const saved = safeGetItem(ACTIVE_PROFILE_KEY);
  if (saved && profiles.some((p) => p.id === saved)) return saved;
  return profiles[0]?.id ?? DEFAULT_PROFILE_ID;
}

export function saveActiveProfileId(profileId: string): boolean {
  return safeSetItem(ACTIVE_PROFILE_KEY, profileId);
}

export function clearProfileStorage(profileId: string): void {
  if (!profileId || profileId === DEFAULT_PROFILE_ID) return;
  for (const slot of Object.keys(LEGACY_KEYS) as ProfileStorageSlot[]) {
    safeRemoveItem(storageKeyFor(slot, profileId));
  }
}

export function loadProfileUpdatedAt(profileId = DEFAULT_PROFILE_ID): string | undefined {
  const raw = safeGetItem(storageKeyFor('updatedAt', profileId));
  return raw && raw.trim() ? raw : undefined;
}

export function saveProfileUpdatedAt(iso: string, profileId = DEFAULT_PROFILE_ID): boolean {
  return safeSetItem(storageKeyFor('updatedAt', profileId), iso);
}

export function loadTimer(profileId = DEFAULT_PROFILE_ID): WorkoutTimerState {
  const saved = safeParse<WorkoutTimerState | null>(
    safeGetItem(storageKeyFor('timer', profileId)),
    null,
  );
  if (saved && (saved.status === 'idle' || saved.status === 'running' || saved.status === 'paused')) {
    return saved;
  }
  return IDLE_TIMER;
}

export function saveTimer(timer: WorkoutTimerState, profileId = DEFAULT_PROFILE_ID): boolean {
  return safeSetItem(storageKeyFor('timer', profileId), JSON.stringify(timer));
}

export function loadWeeklyGoal(profileId = DEFAULT_PROFILE_ID, fallback = 1000): number {
  const saved = Number(safeGetItem(storageKeyFor('weeklyGoal', profileId)));
  return Number.isFinite(saved) && saved >= 10 ? Math.floor(saved) : fallback;
}

export function saveWeeklyGoal(goal: number, profileId = DEFAULT_PROFILE_ID): boolean {
  const clean = Math.max(10, Math.min(50000, Math.floor(goal) || 1000));
  return safeSetItem(storageKeyFor('weeklyGoal', profileId), String(clean));
}

export function loadProfileHandleSessions(profileId = DEFAULT_PROFILE_ID): HandleSessionLog[] {
  const saved = safeParse<HandleSessionLog[]>(
    safeGetItem(storageKeyFor('handleSessions', profileId)),
    [],
  );
  return Array.isArray(saved) ? saved : [];
}

export function saveProfileHandleSessions(
  sessions: HandleSessionLog[],
  profileId = DEFAULT_PROFILE_ID,
): boolean {
  return safeSetItem(storageKeyFor('handleSessions', profileId), JSON.stringify(sessions));
}

export function loadProfileHandleTemplates(
  profileId = DEFAULT_PROFILE_ID,
): HandleRoutinePreset[] {
  const saved = safeParse<HandleRoutinePreset[] | null>(
    safeGetItem(storageKeyFor('handleTemplates', profileId)),
    null,
  );
  if (Array.isArray(saved) && saved.length > 0) {
    const valid = saved.filter(
      (p) =>
        p &&
        typeof p.id === 'string' &&
        typeof p.name === 'string' &&
        p.template &&
        Array.isArray(p.template.A) &&
        Array.isArray(p.template.B) &&
        p.template.A.length > 0 &&
        p.template.B.length > 0,
    );
    if (valid.length > 0) {
      return valid.map((p) => ({
        ...p,
        template: migrateLegacyHandleTemplate(p.template),
      }));
    }
  }

  // Zero-loss migration for existing users: preserve their personal routine alongside the proven default
  const legacyRaw = safeGetItem(storageKeyFor('handleTemplate', profileId));
  const legacySaved = safeParse<Partial<HandleRoutineTemplate> | null>(legacyRaw, null);
  const legacySessions = loadProfileHandleSessions(profileId);
  const hasExistingPersonal =
    (legacySaved && Array.isArray(legacySaved.A) && Array.isArray(legacySaved.B) && legacySaved.A.length > 0) ||
    legacySessions.length > 0;

  const defaults = createDefaultHandlePresets();
  if (hasExistingPersonal) {
    const personalTemplate =
      legacySaved && Array.isArray(legacySaved.A) && Array.isArray(legacySaved.B) && legacySaved.A.length > 0 && legacySaved.B.length > 0
        ? migrateLegacyHandleTemplate({ A: legacySaved.A, B: legacySaved.B })
        : createLegacyPersonalHandleTemplate();
    return [
      {
        id: 'my-personal-handle',
        name: 'My Handle Drills',
        description: 'Your personal ball-handling routine',
        template: personalTemplate,
      },
      ...defaults,
    ];
  }

  return defaults;
}

export function saveProfileHandleTemplates(
  presets: HandleRoutinePreset[],
  profileId = DEFAULT_PROFILE_ID,
): boolean {
  return safeSetItem(storageKeyFor('handleTemplates', profileId), JSON.stringify(presets));
}

export function loadActiveHandleTemplateId(
  presets: HandleRoutinePreset[],
  profileId = DEFAULT_PROFILE_ID,
): string {
  const saved = safeGetItem(storageKeyFor('activeHandleTemplateId', profileId));
  if (saved && presets.some((p) => p.id === saved)) return saved;
  return presets[0]?.id ?? DEFAULT_HANDLE_ROUTINE_ID;
}

export function saveActiveHandleTemplateId(
  id: string,
  profileId = DEFAULT_PROFILE_ID,
): boolean {
  return safeSetItem(storageKeyFor('activeHandleTemplateId', profileId), id);
}

export function loadProfileHandleTemplate(
  profileId = DEFAULT_PROFILE_ID,
): HandleRoutineTemplate {
  const presets = loadProfileHandleTemplates(profileId);
  const activeId = loadActiveHandleTemplateId(presets, profileId);
  return presets.find((p) => p.id === activeId)?.template ?? createDefaultHandleTemplate();
}

export function saveProfileHandleTemplate(
  template: HandleRoutineTemplate,
  profileId = DEFAULT_PROFILE_ID,
): boolean {
  return safeSetItem(storageKeyFor('handleTemplate', profileId), JSON.stringify(template));
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  templates: WorkoutTemplate[];
  sessions: WorkoutSession[];
  weeklyGoal?: number;
  handleSessions?: HandleSessionLog[];
  handleTemplate?: HandleRoutineTemplate;
  handleTemplates?: HandleRoutinePreset[];
  activeHandleTemplateId?: string;
}

function mergeBuiltinTemplates(saved: WorkoutTemplate[]): WorkoutTemplate[] {
  const builtinById = new Map(BUILTIN_TEMPLATES.map((t) => [t.id, t]));
  const hydrated = saved.map((t) => {
    const builtin = builtinById.get(t.id);
    if (!builtin) return t;
    return {
      ...t,
      ...(t.subtitle === undefined && builtin.subtitle ? { subtitle: builtin.subtitle } : {}),
      ...(t.partnerLabel === undefined && builtin.partnerLabel
        ? { partnerLabel: builtin.partnerLabel }
        : {}),
      ...(t.weeklyPlan === undefined && builtin.weeklyPlan
        ? { weeklyPlan: builtin.weeklyPlan }
        : {}),
      ...(t.weeklyRule === undefined && builtin.weeklyRule
        ? { weeklyRule: builtin.weeklyRule }
        : {}),
    };
  });
  const existingIds = new Set(hydrated.map((t) => t.id));
  const missing = BUILTIN_TEMPLATES.filter((t) => !existingIds.has(t.id));
  return [...hydrated, ...missing];
}

export function loadTemplates(profileId = DEFAULT_PROFILE_ID): WorkoutTemplate[] {
  const saved = safeParse<WorkoutTemplate[]>(
    safeGetItem(storageKeyFor('templates', profileId)),
    [],
  );
  if (!Array.isArray(saved) || saved.length === 0) return BUILTIN_TEMPLATES;
  return mergeBuiltinTemplates(saved);
}

export function saveTemplates(
  templates: WorkoutTemplate[],
  profileId = DEFAULT_PROFILE_ID,
): boolean {
  return safeSetItem(storageKeyFor('templates', profileId), JSON.stringify(templates));
}

export function loadSessions(profileId = DEFAULT_PROFILE_ID): WorkoutSession[] {
  const saved = safeParse<WorkoutSession[]>(
    safeGetItem(storageKeyFor('sessions', profileId)),
    [],
  );
  return Array.isArray(saved) ? saved : [];
}

export function saveSessions(
  sessions: WorkoutSession[],
  profileId = DEFAULT_PROFILE_ID,
): boolean {
  return safeSetItem(storageKeyFor('sessions', profileId), JSON.stringify(sessions));
}

export function createEmptyDraft(
  template: WorkoutTemplate,
  date = todayISO(),
  options?: { partnerMode?: TrainingPartnerMode; skippedDrillIds?: string[] },
): WorkoutSession {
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
    ...(options?.partnerMode ? { partnerMode: options.partnerMode } : {}),
    ...(options?.skippedDrillIds && options.skippedDrillIds.length > 0
      ? { skippedDrillIds: [...options.skippedDrillIds] }
      : {}),
    drills,
    moodTags: [],
    notes: '',
    makesOnly: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function loadDraft(
  fallbackTemplate: WorkoutTemplate,
  profileId = DEFAULT_PROFILE_ID,
): WorkoutSession {
  const saved = safeParse<WorkoutSession | null>(
    safeGetItem(storageKeyFor('draft', profileId)),
    null,
  );
  if (saved && saved.drills && typeof saved.date === 'string') return saved;
  return createEmptyDraft(fallbackTemplate);
}

export function saveDraft(draft: WorkoutSession, profileId = DEFAULT_PROFILE_ID): boolean {
  return safeSetItem(storageKeyFor('draft', profileId), JSON.stringify(draft));
}

export function exportBackupJSON(
  templates: WorkoutTemplate[],
  sessions: WorkoutSession[],
  profileId = DEFAULT_PROFILE_ID,
): string {
  const handleTemplates = loadProfileHandleTemplates(profileId);
  const activeHandleTemplateId = loadActiveHandleTemplateId(handleTemplates, profileId);
  const payload: BackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    templates,
    sessions,
    weeklyGoal: loadWeeklyGoal(profileId),
    handleSessions: loadProfileHandleSessions(profileId),
    handleTemplate: loadProfileHandleTemplate(profileId),
    handleTemplates,
    activeHandleTemplateId,
  };
  return JSON.stringify(payload, null, 2);
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidHandleBlockArray(raw: unknown): boolean {
  if (!Array.isArray(raw) || raw.length === 0) return false;
  return raw.every((b) => {
    if (!b || typeof b !== 'object') return false;
    const block = b as Record<string, unknown>;
    if (
      typeof block.id !== 'string' ||
      typeof block.title !== 'string' ||
      typeof block.blockNumber !== 'number' ||
      !Array.isArray(block.drills)
    ) {
      return false;
    }
    return block.drills.every((d) => {
      if (!d || typeof d !== 'object') return false;
      const drill = d as Record<string, unknown>;
      return (
        typeof drill.id === 'string' &&
        typeof drill.name === 'string' &&
        typeof drill.type === 'string'
      );
    });
  });
}

function isValidHandleRoutineTemplate(raw: unknown): raw is HandleRoutineTemplate {
  if (!raw || typeof raw !== 'object') return false;
  const tpl = raw as Partial<HandleRoutineTemplate>;
  return isValidHandleBlockArray(tpl.A) && isValidHandleBlockArray(tpl.B);
}

export function parseBackupJSON(raw: string): {
  templates: WorkoutTemplate[];
  sessions: WorkoutSession[];
  weeklyGoal?: number;
  handleSessions?: HandleSessionLog[];
  handleTemplate?: HandleRoutineTemplate;
  handleTemplates?: HandleRoutinePreset[];
  activeHandleTemplateId?: string;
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

  // Validate session & drill invariants (dates, optional arrays, finite numbers, attempts >= makes)
  const sanitizedSessions: WorkoutSession[] = [];
  for (const s of record.sessions) {
    if (!s || typeof s !== 'object') throw new Error('Malformed session entry.');
    const sess = s as WorkoutSession;
    if (
      typeof sess.id !== 'string' ||
      typeof sess.date !== 'string' ||
      !ISO_DATE_RE.test(sess.date) ||
      !sess.drills ||
      typeof sess.drills !== 'object' ||
      Array.isArray(sess.drills)
    ) {
      throw new Error('Session is missing required fields (id, YYYY-MM-DD date, drills).');
    }
    if (!Array.isArray(sess.moodTags) || typeof sess.notes !== 'string') {
      throw new Error(`Session "${sess.id}" has invalid moodTags or notes.`);
    }
    if (
      sess.partnerMode !== undefined &&
      sess.partnerMode !== 'solo' &&
      sess.partnerMode !== 'partner'
    ) {
      throw new Error(`Session "${sess.id}" has invalid partnerMode.`);
    }
    if (
      sess.skippedDrillIds !== undefined &&
      (!Array.isArray(sess.skippedDrillIds) ||
        !sess.skippedDrillIds.every((id) => typeof id === 'string'))
    ) {
      throw new Error(`Session "${sess.id}" has invalid skippedDrillIds.`);
    }
    if (sess.extraDrills !== undefined) {
      if (
        !Array.isArray(sess.extraDrills) ||
        !sess.extraDrills.every(
          (d) =>
            d &&
            typeof d === 'object' &&
            typeof d.id === 'string' &&
            typeof d.name === 'string' &&
            Number.isFinite(d.targetMakes) &&
            d.targetMakes >= 1,
        )
      ) {
        throw new Error(`Session "${sess.id}" has malformed extraDrills.`);
      }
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

  const weeklyGoal =
    typeof record.weeklyGoal === 'number' && Number.isFinite(record.weeklyGoal) && record.weeklyGoal >= 10
      ? Math.floor(record.weeklyGoal)
      : undefined;

  const handleSessions = Array.isArray(record.handleSessions)
    ? record.handleSessions.filter((h): h is HandleSessionLog => {
        if (!h || typeof h !== 'object') return false;
        const item = h as Partial<HandleSessionLog>;
        return (
          typeof item.id === 'string' &&
          typeof item.date === 'string' &&
          ISO_DATE_RE.test(item.date) &&
          (item.workoutKey === 'A' || item.workoutKey === 'B') &&
          typeof item.durationSeconds === 'number' &&
          Number.isFinite(item.durationSeconds) &&
          item.durationSeconds > 0 &&
          typeof item.tierLevel === 'number' &&
          Number.isFinite(item.tierLevel) &&
          item.tierLevel >= 1 &&
          typeof item.completedBlocks === 'number' &&
          Number.isFinite(item.completedBlocks) &&
          item.completedBlocks >= 0
        );
      })
    : undefined;

  const handleTemplate = isValidHandleRoutineTemplate(record.handleTemplate)
    ? {
        A: record.handleTemplate.A,
        B: record.handleTemplate.B,
      }
    : undefined;

  const handleTemplates = Array.isArray(record.handleTemplates)
    ? record.handleTemplates
        .filter((p): p is HandleRoutinePreset => {
          if (!p || typeof p !== 'object') return false;
          const preset = p as Partial<HandleRoutinePreset>;
          return (
            typeof preset.id === 'string' &&
            preset.id.trim().length > 0 &&
            typeof preset.name === 'string' &&
            preset.name.trim().length > 0 &&
            isValidHandleRoutineTemplate(preset.template)
          );
        })
        .map((p) => ({
          ...p,
          template: migrateLegacyHandleTemplate(p.template),
        }))
    : undefined;

  const activeHandleTemplateId =
    typeof record.activeHandleTemplateId === 'string' &&
    record.activeHandleTemplateId.trim().length > 0
      ? record.activeHandleTemplateId
      : undefined;

  const templates = record.templates as WorkoutTemplate[];
  return {
    templates: mergeBuiltinTemplates(templates),
    sessions: sanitizedSessions,
    weeklyGoal,
    handleSessions,
    handleTemplate,
    handleTemplates: handleTemplates && handleTemplates.length > 0 ? handleTemplates : undefined,
    activeHandleTemplateId,
  };
}
