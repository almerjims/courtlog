import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_TEMPLATE } from '../data/defaultTemplate.ts';
import {
  DEFAULT_PROFILE_ID,
  IDLE_TIMER,
  clearProfileStorage,
  createEmptyDraft,
  loadActiveHandleTemplateId,
  loadActiveProfileId,
  loadDraft,
  loadProfileHandleSessions,
  loadProfileHandleTemplates,
  loadProfileUpdatedAt,
  loadProfiles,
  loadSessions,
  loadTemplates,
  loadTimer,
  loadWeeklyGoal,
  parseBackupJSON,
  saveActiveHandleTemplateId,
  saveActiveProfileId,
  saveDraft,
  saveProfileHandleSessions,
  saveProfileHandleTemplate,
  saveProfileHandleTemplates,
  saveProfileUpdatedAt,
  saveProfiles,
  saveSessions,
  saveTemplates,
  saveTimer,
  saveWeeklyGoal,
} from '../lib/storage.ts';
import { cloneBlocks, createDefaultHandleTemplate } from '../lib/handleEngine.ts';
import type { SyncedProfileState } from '../lib/sync.ts';
import { detectNewPRs, findPreviousSession, todayISO } from '../lib/stats.ts';
import type {
  DrillLog,
  MoodTag,
  TemplateDrill,
  TrainingPartnerMode,
  UserProfile,
  WorkoutSession,
  WorkoutTemplate,
  WorkoutTimerState,
} from '../types.ts';
import type {
  HandleRoutinePreset,
  HandleRoutineTemplate,
  HandleSessionLog,
} from '../types/handle.ts';

/** Leaf hook so only clock-displaying views re-render once per second while timer runs. */
export function useElapsedSeconds(timer: WorkoutTimerState | undefined): number {
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!timer || timer.status !== 'running') return;
    setNowTick(Date.now());
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [timer?.status]);

  if (!timer) return 0;
  return Math.floor(
    (timer.accumulatedMs +
      (timer.status === 'running' && timer.resumedAt ? Math.max(0, nowTick - timer.resumedAt) : 0)) /
      1000,
  );
}

export function useTrackerStore() {
  const [profiles, setProfiles] = useState<UserProfile[]>(() => loadProfiles());
  const [activeProfileId, setActiveProfileId] = useState<string>(() =>
    loadActiveProfileId(loadProfiles()),
  );

  const [templates, setTemplates] = useState<WorkoutTemplate[]>(() =>
    loadTemplates(activeProfileId),
  );
  const [sessions, setSessions] = useState<WorkoutSession[]>(() => loadSessions(activeProfileId));
  const [draft, setDraft] = useState<WorkoutSession>(() => {
    const t = loadTemplates(activeProfileId);
    return loadDraft(t[0] ?? DEFAULT_TEMPLATE, activeProfileId);
  });
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [timer, setTimer] = useState<WorkoutTimerState>(() => loadTimer(activeProfileId));
  const [weeklyGoal, setWeeklyGoalState] = useState<number>(() =>
    loadWeeklyGoal(activeProfileId, 1000),
  );
  const [handleSessions, setHandleSessionsState] = useState<HandleSessionLog[]>(() =>
    loadProfileHandleSessions(activeProfileId),
  );
  const [handleTemplates, setHandleTemplatesState] = useState<HandleRoutinePreset[]>(() =>
    loadProfileHandleTemplates(activeProfileId),
  );
  const [activeHandleTemplateId, setActiveHandleTemplateIdState] = useState<string>(() => {
    const presets = loadProfileHandleTemplates(activeProfileId);
    return loadActiveHandleTemplateId(presets, activeProfileId);
  });
  const activeHandlePreset = useMemo(
    () => handleTemplates.find((p) => p.id === activeHandleTemplateId) ?? handleTemplates[0],
    [handleTemplates, activeHandleTemplateId],
  );
  const handleTemplate: HandleRoutineTemplate = useMemo(
    () => activeHandlePreset?.template ?? createDefaultHandleTemplate(),
    [activeHandlePreset],
  );
  const [updatedAt, setUpdatedAt] = useState<string | undefined>(() =>
    loadProfileUpdatedAt(activeProfileId),
  );
  const [localTick, setLocalTick] = useState(0);

  // Track which profile the current in-memory state belongs to so effects never overwrite another user's slot
  const loadedProfileRef = useRef(activeProfileId);

  const activeProfile =
    profiles.find((p) => p.id === activeProfileId) ?? profiles[0] ?? {
      id: DEFAULT_PROFILE_ID,
      name: 'Player 1',
      createdAt: 0,
    };

  const bumpSyncTimestamp = useCallback((pid: string) => {
    const now = new Date().toISOString();
    setUpdatedAt(now);
    saveProfileUpdatedAt(now, pid);
    setLocalTick((t) => t + 1);
  }, []);

  useEffect(() => {
    saveProfiles(profiles);
  }, [profiles]);

  useEffect(() => {
    saveActiveProfileId(activeProfileId);
  }, [activeProfileId]);

  useEffect(() => {
    if (loadedProfileRef.current !== activeProfileId) return;
    saveDraft(draft, activeProfileId);
  }, [draft, activeProfileId]);

  useEffect(() => {
    if (loadedProfileRef.current !== activeProfileId) return;
    saveTimer(timer, activeProfileId);
  }, [timer, activeProfileId]);

  useEffect(() => {
    if (loadedProfileRef.current !== activeProfileId) return;
    saveSessions(sessions, activeProfileId);
  }, [sessions, activeProfileId]);

  useEffect(() => {
    if (loadedProfileRef.current !== activeProfileId) return;
    saveTemplates(templates, activeProfileId);
  }, [templates, activeProfileId]);

  useEffect(() => {
    if (loadedProfileRef.current !== activeProfileId) return;
    saveWeeklyGoal(weeklyGoal, activeProfileId);
  }, [weeklyGoal, activeProfileId]);

  useEffect(() => {
    if (loadedProfileRef.current !== activeProfileId) return;
    saveProfileHandleSessions(handleSessions, activeProfileId);
  }, [handleSessions, activeProfileId]);

  useEffect(() => {
    if (loadedProfileRef.current !== activeProfileId) return;
    saveProfileHandleTemplates(handleTemplates, activeProfileId);
  }, [handleTemplates, activeProfileId]);

  useEffect(() => {
    if (loadedProfileRef.current !== activeProfileId) return;
    saveActiveHandleTemplateId(activeHandleTemplateId, activeProfileId);
  }, [activeHandleTemplateId, activeProfileId]);

  useEffect(() => {
    if (loadedProfileRef.current !== activeProfileId) return;
    saveProfileHandleTemplate(handleTemplate, activeProfileId);
  }, [handleTemplate, activeProfileId]);

  const hydrateProfile = useCallback((nextId: string) => {
    loadedProfileRef.current = nextId;
    const nextTemplates = loadTemplates(nextId);
    const nextHandlePresets = loadProfileHandleTemplates(nextId);
    setActiveProfileId(nextId);
    setTemplates(nextTemplates);
    setSessions(loadSessions(nextId));
    setDraft(loadDraft(nextTemplates[0] ?? DEFAULT_TEMPLATE, nextId));
    setTimer(loadTimer(nextId));
    setWeeklyGoalState(loadWeeklyGoal(nextId, 1000));
    setHandleSessionsState(loadProfileHandleSessions(nextId));
    setHandleTemplatesState(nextHandlePresets);
    setActiveHandleTemplateIdState(loadActiveHandleTemplateId(nextHandlePresets, nextId));
    setUpdatedAt(loadProfileUpdatedAt(nextId));
    setEditingSessionId(null);
    setLocalTick(0);
  }, []);

  const switchProfile = useCallback(
    (nextId: string) => {
      if (nextId === activeProfileId) return;
      if (!profiles.some((p) => p.id === nextId)) return;
      hydrateProfile(nextId);
    },
    [activeProfileId, profiles, hydrateProfile],
  );

  const createProfile = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const created: UserProfile = {
        id: `user-${Date.now()}`,
        name: trimmed,
        createdAt: Date.now(),
      };
      setProfiles((prev) => [...prev, created]);
      hydrateProfile(created.id);
    },
    [hydrateProfile],
  );

  const renameProfile = useCallback(
    (id: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      setProfiles((prev) => prev.map((p) => (p.id === id ? { ...p, name: trimmed } : p)));
      if (id === activeProfileId) bumpSyncTimestamp(activeProfileId);
    },
    [activeProfileId, bumpSyncTimestamp],
  );

  const deleteProfile = useCallback(
    (id: string) => {
      if (id === DEFAULT_PROFILE_ID) return;
      clearProfileStorage(id);
      setProfiles((prev) => prev.filter((p) => p.id !== id));
      if (activeProfileId === id) {
        hydrateProfile(DEFAULT_PROFILE_ID);
      }
    },
    [activeProfileId, hydrateProfile],
  );

  const startTimer = useCallback(() => {
    const now = Date.now();
    setTimer({
      status: 'running',
      startedAt: now,
      resumedAt: now,
      accumulatedMs: 0,
    });
  }, []);

  const pauseTimer = useCallback(() => {
    const now = Date.now();
    setTimer((prev) => {
      if (prev.status !== 'running') return prev;
      const added = prev.resumedAt ? Math.max(0, now - prev.resumedAt) : 0;
      return {
        ...prev,
        status: 'paused',
        resumedAt: null,
        accumulatedMs: prev.accumulatedMs + added,
      };
    });
  }, []);

  const resumeTimer = useCallback(() => {
    const now = Date.now();
    setTimer((prev) => {
      if (prev.status !== 'paused') return prev;
      return {
        ...prev,
        status: 'running',
        resumedAt: now,
      };
    });
  }, []);

  const activeTemplate =
    templates.find((t) => t.id === draft.templateId) ?? templates[0] ?? DEFAULT_TEMPLATE;

  const updateDrillLog = useCallback(
    (drillId: string, updater: (prev: DrillLog) => DrillLog) => {
      setDraft((prev) => {
        const current = prev.drills[drillId] ?? {
          drillId,
          makes: 0,
          attempts: prev.makesOnly ? null : 0,
          targetMakes: 10,
        };
        const next = updater(current);
        const makes = Math.max(0, Math.floor(next.makes || 0));
        let attempts = next.attempts;
        if (!prev.makesOnly) {
          const numericAttempts = Math.max(0, Math.floor(attempts ?? 0));
          attempts = Math.max(makes, numericAttempts);
        } else {
          attempts = null;
        }
        const targetMakes = Math.max(1, Math.floor(next.targetMakes || 1));
        const bestStreak =
          next.bestStreak !== undefined
            ? Math.max(0, Math.min(makes, Math.floor(next.bestStreak || 0)))
            : undefined;
        return {
          ...prev,
          updatedAt: Date.now(),
          drills: {
            ...prev.drills,
            [drillId]: {
              drillId,
              makes,
              attempts,
              targetMakes,
              ...(bestStreak !== undefined ? { bestStreak } : {}),
            },
          },
        };
      });
    },
    [],
  );

  const setDraftDate = useCallback((date: string) => {
    setDraft((prev) => ({ ...prev, date, updatedAt: Date.now() }));
  }, []);

  const setDraftMakesOnly = useCallback((makesOnly: boolean) => {
    setDraft((prev) => {
      const drills: Record<string, DrillLog> = {};
      for (const [id, log] of Object.entries(prev.drills)) {
        drills[id] = {
          ...log,
          attempts: makesOnly ? null : Math.max(log.makes, log.attempts ?? log.makes),
        };
      }
      return { ...prev, makesOnly, drills, updatedAt: Date.now() };
    });
  }, []);

  const toggleMoodTag = useCallback((tag: MoodTag) => {
    setDraft((prev) => {
      const exists = prev.moodTags.includes(tag);
      return {
        ...prev,
        moodTags: exists
          ? prev.moodTags.filter((t) => t !== tag)
          : [...prev.moodTags, tag],
        updatedAt: Date.now(),
      };
    });
  }, []);

  const toggleSkipDrill = useCallback((drillId: string) => {
    setDraft((prev) => {
      const current = prev.skippedDrillIds ?? [];
      const exists = current.includes(drillId);
      return {
        ...prev,
        skippedDrillIds: exists ? current.filter((id) => id !== drillId) : [...current, drillId],
        updatedAt: Date.now(),
      };
    });
  }, []);

  const addExtraDrillToDraft = useCallback((drill: TemplateDrill) => {
    setDraft((prev) => ({
      ...prev,
      extraDrills: [...(prev.extraDrills ?? []), drill],
      drills: {
        ...prev.drills,
        [drill.id]: {
          drillId: drill.id,
          makes: 0,
          attempts: prev.makesOnly ? null : 0,
          targetMakes: drill.targetMakes,
        },
      },
      updatedAt: Date.now(),
    }));
  }, []);

  const setDraftNotes = useCallback((notes: string) => {
    setDraft((prev) => ({ ...prev, notes, updatedAt: Date.now() }));
  }, []);

  const setDraftPartnerMode = useCallback((partnerMode: TrainingPartnerMode) => {
    setDraft((prev) => ({ ...prev, partnerMode, updatedAt: Date.now() }));
  }, []);

  const switchDraftTemplate = useCallback(
    (
      templateId: string,
      options?: { partnerMode?: TrainingPartnerMode; skippedDrillIds?: string[] },
    ) => {
      const target = templates.find((t) => t.id === templateId);
      if (!target) return;
      setEditingSessionId(null);
      setTimer(IDLE_TIMER);
      setDraft(createEmptyDraft(target, draft.date, options));
    },
    [templates, draft.date],
  );

  const resetDraft = useCallback(() => {
    setEditingSessionId(null);
    setTimer(IDLE_TIMER);
    setDraft(createEmptyDraft(activeTemplate, todayISO()));
  }, [activeTemplate]);

  const saveCurrentSession = useCallback((): {
    ok: boolean;
    error?: string;
    newPRs?: string[];
    savedSession?: WorkoutSession;
    previousSession?: WorkoutSession | null;
    wasEdit?: boolean;
  } => {
    const skipped = new Set(draft.skippedDrillIds ?? []);
    const activeLogs = Object.entries(draft.drills)
      .filter(([id]) => !skipped.has(id))
      .map(([, log]) => log);
    const totalMakes = activeLogs.reduce((s, d) => s + d.makes, 0);
    const totalAttempts = activeLogs.reduce((s, d) => s + (d.attempts ?? 0), 0);
    if (totalMakes === 0 && totalAttempts === 0) {
      return { ok: false, error: 'Log at least one shot before saving.' };
    }

    for (const log of activeLogs) {
      if (!draft.makesOnly && log.attempts !== null && log.attempts < log.makes) {
        return {
          ok: false,
          error: 'Attempts cannot be fewer than makes.',
        };
      }
    }

    const now = Date.now();
    let startedAt = draft.startedAt ?? null;
    let endedAt = draft.endedAt ?? null;
    let durationSeconds = draft.durationSeconds ?? null;

    if (!editingSessionId && timer.status !== 'idle') {
      const finalMs =
        timer.accumulatedMs +
        (timer.status === 'running' && timer.resumedAt ? Math.max(0, now - timer.resumedAt) : 0);
      startedAt = timer.startedAt;
      endedAt = now;
      durationSeconds = Math.max(1, Math.round(finalMs / 1000));
    }

    const wasEdit = editingSessionId !== null;
    const sessionToSave: WorkoutSession = {
      ...draft,
      id: editingSessionId ?? `sess-${now}`,
      templateName: activeTemplate.name,
      startedAt,
      endedAt,
      durationSeconds,
      createdAt: editingSessionId ? draft.createdAt : now,
      updatedAt: now,
    };

    const existingWithoutCurrent = sessions.filter((s) => s.id !== sessionToSave.id);
    const previousSession = findPreviousSession(
      existingWithoutCurrent,
      sessionToSave.date,
      sessionToSave.id,
    );
    const newPRs = detectNewPRs(sessionToSave, existingWithoutCurrent, templates);

    setSessions((prev) => {
      const filtered = prev.filter((s) => s.id !== sessionToSave.id);
      return [sessionToSave, ...filtered].sort((a, b) =>
        a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date),
      );
    });

    setEditingSessionId(null);
    setTimer(IDLE_TIMER);
    setDraft(createEmptyDraft(activeTemplate, todayISO()));
    bumpSyncTimestamp(activeProfileId);
    return { ok: true, newPRs, savedSession: sessionToSave, previousSession, wasEdit };
  }, [
    draft,
    editingSessionId,
    activeTemplate,
    timer,
    sessions,
    templates,
    activeProfileId,
    bumpSyncTimestamp,
  ]);

  const startEditingSession = useCallback((session: WorkoutSession) => {
    setEditingSessionId(session.id);
    setDraft({ ...session });
  }, []);

  const updateSessionDate = useCallback(
    (sessionId: string, nextDate: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) return;
      const now = Date.now();
      setSessions((prev) =>
        prev
          .map((s) => (s.id === sessionId ? { ...s, date: nextDate, updatedAt: now } : s))
          .sort((a, b) =>
            a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date),
          ),
      );
      if (editingSessionId === sessionId) {
        setDraft((prev) => ({ ...prev, date: nextDate, updatedAt: now }));
      }
      bumpSyncTimestamp(activeProfileId);
    },
    [editingSessionId, activeProfileId, bumpSyncTimestamp],
  );

  const deleteSession = useCallback(
    (sessionId: string) => {
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      if (editingSessionId === sessionId) {
        setEditingSessionId(null);
        setDraft(createEmptyDraft(activeTemplate, todayISO()));
      }
      bumpSyncTimestamp(activeProfileId);
    },
    [editingSessionId, activeTemplate, activeProfileId, bumpSyncTimestamp],
  );

  const upsertTemplate = useCallback(
    (template: WorkoutTemplate) => {
      setTemplates((prev) => {
        const exists = prev.some((t) => t.id === template.id);
        return exists ? prev.map((t) => (t.id === template.id ? template : t)) : [...prev, template];
      });
      setDraft((prev) => {
        if (prev.templateId !== template.id) return prev;
        const nextDrills = { ...prev.drills };
        for (const block of template.blocks) {
          for (const drill of block.drills) {
            if (!nextDrills[drill.id]) {
              nextDrills[drill.id] = {
                drillId: drill.id,
                makes: 0,
                attempts: prev.makesOnly ? null : 0,
                targetMakes: drill.targetMakes,
              };
            } else {
              nextDrills[drill.id] = {
                ...nextDrills[drill.id],
                targetMakes: drill.targetMakes,
              };
            }
          }
        }
        return { ...prev, templateName: template.name, drills: nextDrills };
      });
      bumpSyncTimestamp(activeProfileId);
    },
    [activeProfileId, bumpSyncTimestamp],
  );

  const deleteTemplate = useCallback(
    (templateId: string) => {
      if (templateId === DEFAULT_TEMPLATE.id) return;
      setTemplates((prev) => prev.filter((t) => t.id !== templateId));
      if (draft.templateId === templateId) {
        setDraft(createEmptyDraft(DEFAULT_TEMPLATE, draft.date));
      }
      bumpSyncTimestamp(activeProfileId);
    },
    [draft.templateId, draft.date, activeProfileId, bumpSyncTimestamp],
  );

  const updateWeeklyGoal = useCallback(
    (val: number) => {
      const clean = Math.max(10, Math.min(50000, Math.floor(val) || 1000));
      setWeeklyGoalState(clean);
      bumpSyncTimestamp(activeProfileId);
    },
    [activeProfileId, bumpSyncTimestamp],
  );

  const addHandleSession = useCallback(
    (entry: HandleSessionLog) => {
      setHandleSessionsState((prev) =>
        [entry, ...prev].sort((a, b) =>
          a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date),
        ),
      );
      bumpSyncTimestamp(activeProfileId);
    },
    [activeProfileId, bumpSyncTimestamp],
  );

  const updateHandleSessionDate = useCallback(
    (id: string, nextDate: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) return;
      setHandleSessionsState((prev) =>
        prev
          .map((s) => (s.id === id ? { ...s, date: nextDate } : s))
          .sort((a, b) =>
            a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date),
          ),
      );
      bumpSyncTimestamp(activeProfileId);
    },
    [activeProfileId, bumpSyncTimestamp],
  );

  const deleteHandleSession = useCallback(
    (id: string) => {
      setHandleSessionsState((prev) => prev.filter((item) => item.id !== id));
      bumpSyncTimestamp(activeProfileId);
    },
    [activeProfileId, bumpSyncTimestamp],
  );

  const updateHandleTemplate = useCallback(
    (next: HandleRoutineTemplate) => {
      setHandleTemplatesState((prev) =>
        prev.map((p) => (p.id === activeHandlePreset?.id ? { ...p, template: next } : p)),
      );
      bumpSyncTimestamp(activeProfileId);
    },
    [activeHandlePreset?.id, activeProfileId, bumpSyncTimestamp],
  );

  const selectHandleTemplate = useCallback((id: string) => {
    setActiveHandleTemplateIdState(id);
  }, []);

  const createHandleTemplate = useCallback(
    (name: string, baseTemplate?: HandleRoutineTemplate) => {
      const trimmed = name.trim();
      if (!trimmed) return null;
      const source = baseTemplate ?? createDefaultHandleTemplate();
      const created: HandleRoutinePreset = {
        id: `handle-routine-${Date.now()}`,
        name: trimmed,
        description: 'Custom ball-handling routine',
        template: {
          A: cloneBlocks(source.A),
          B: cloneBlocks(source.B),
        },
      };
      setHandleTemplatesState((prev) => [...prev, created]);
      setActiveHandleTemplateIdState(created.id);
      bumpSyncTimestamp(activeProfileId);
      return created;
    },
    [activeProfileId, bumpSyncTimestamp],
  );

  const renameHandleTemplate = useCallback(
    (id: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      setHandleTemplatesState((prev) =>
        prev.map((p) => (p.id === id ? { ...p, name: trimmed } : p)),
      );
      bumpSyncTimestamp(activeProfileId);
    },
    [activeProfileId, bumpSyncTimestamp],
  );

  const deleteHandleTemplate = useCallback(
    (id: string) => {
      if (handleTemplates.length <= 1) return;
      const next = handleTemplates.filter((p) => p.id !== id);
      if (next.length === handleTemplates.length) return;
      setHandleTemplatesState(next);
      if (activeHandleTemplateId === id && next[0]) {
        setActiveHandleTemplateIdState(next[0].id);
      }
      bumpSyncTimestamp(activeProfileId);
    },
    [handleTemplates, activeHandleTemplateId, activeProfileId, bumpSyncTimestamp],
  );

  const importBackup = useCallback(
    (rawJson: string) => {
      const parsed = parseBackupJSON(rawJson);
      setTemplates(parsed.templates);
      setSessions(parsed.sessions);
      if (parsed.weeklyGoal) setWeeklyGoalState(parsed.weeklyGoal);
      if (parsed.handleSessions) setHandleSessionsState(parsed.handleSessions);
      if (parsed.handleTemplates && parsed.handleTemplates.length > 0) {
        setHandleTemplatesState(parsed.handleTemplates);
        const targetId =
          parsed.activeHandleTemplateId &&
          parsed.handleTemplates.some((p) => p.id === parsed.activeHandleTemplateId)
            ? parsed.activeHandleTemplateId
            : parsed.handleTemplates[0].id;
        setActiveHandleTemplateIdState(targetId);
      } else if (parsed.handleTemplate) {
        setHandleTemplatesState((prev) =>
          prev.map((p) =>
            p.id === activeHandlePreset?.id ? { ...p, template: parsed.handleTemplate! } : p,
          ),
        );
      }
      bumpSyncTimestamp(activeProfileId);
      return {
        templateCount: parsed.templates.length,
        sessionCount: parsed.sessions.length,
      };
    },
    [activeHandlePreset?.id, activeProfileId, bumpSyncTimestamp],
  );

  const replaceFromRemote = useCallback(
    (remote: SyncedProfileState) => {
      setTemplates(remote.templates);
      setSessions(remote.sessions);
      setWeeklyGoalState(remote.weeklyGoal);
      if (remote.handleSessions) setHandleSessionsState(remote.handleSessions);
      if (remote.handleTemplates && remote.handleTemplates.length > 0) {
        setHandleTemplatesState(remote.handleTemplates);
        const targetId =
          remote.activeHandleTemplateId &&
          remote.handleTemplates.some((p) => p.id === remote.activeHandleTemplateId)
            ? remote.activeHandleTemplateId
            : remote.handleTemplates[0].id;
        setActiveHandleTemplateIdState(targetId);
      } else if (remote.handleTemplate) {
        setHandleTemplatesState((prev) =>
          prev.map((p) =>
            p.id === activeHandlePreset?.id ? { ...p, template: remote.handleTemplate! } : p,
          ),
        );
      }
      const stamp = remote.updatedAt ?? new Date().toISOString();
      setUpdatedAt(stamp);
      saveProfileUpdatedAt(stamp, activeProfileId);
      if (remote.profileName && activeProfile.name === 'Player 1') {
        setProfiles((prev) =>
          prev.map((p) => (p.id === activeProfileId ? { ...p, name: remote.profileName! } : p)),
        );
      }
    },
    [activeHandlePreset?.id, activeProfileId, activeProfile.name],
  );

  const syncState = useMemo<SyncedProfileState>(
    () => ({
      version: 1,
      updatedAt,
      profileName: activeProfile.name,
      templates,
      sessions,
      weeklyGoal,
      handleSessions,
      handleTemplate,
      handleTemplates,
      activeHandleTemplateId: activeHandlePreset?.id,
    }),
    [
      updatedAt,
      activeProfile.name,
      templates,
      sessions,
      weeklyGoal,
      handleSessions,
      handleTemplate,
      handleTemplates,
      activeHandlePreset?.id,
    ],
  );

  return {
    profiles,
    activeProfile,
    activeProfileId,
    switchProfile,
    createProfile,
    renameProfile,
    deleteProfile,
    templates,
    sessions,
    draft,
    activeTemplate,
    editingSessionId,
    timer,
    weeklyGoal,
    updateWeeklyGoal,
    handleSessions,
    handleTemplate,
    handleTemplates,
    activeHandlePreset,
    addHandleSession,
    updateHandleSessionDate,
    deleteHandleSession,
    updateHandleTemplate,
    selectHandleTemplate,
    createHandleTemplate,
    renameHandleTemplate,
    deleteHandleTemplate,
    syncState,
    localTick,
    replaceFromRemote,
    startTimer,
    pauseTimer,
    resumeTimer,
    updateDrillLog,
    setDraftDate,
    setDraftMakesOnly,
    toggleMoodTag,
    setDraftNotes,
    setDraftPartnerMode,
    toggleSkipDrill,
    addExtraDrillToDraft,
    switchDraftTemplate,
    resetDraft,
    saveCurrentSession,
    startEditingSession,
    updateSessionDate,
    deleteSession,
    upsertTemplate,
    deleteTemplate,
    importBackup,
  };
}
