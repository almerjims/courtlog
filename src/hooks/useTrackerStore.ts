import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_TEMPLATE } from '../data/defaultTemplate.ts';
import {
  IDLE_TIMER,
  createEmptyDraft,
  loadDraft,
  loadSessions,
  loadTemplates,
  loadTimer,
  parseBackupJSON,
  saveDraft,
  saveSessions,
  saveTemplates,
  saveTimer,
} from '../lib/storage.ts';
import { detectNewPRs, todayISO } from '../lib/stats.ts';
import type {
  DrillLog,
  MoodTag,
  TemplateDrill,
  WorkoutSession,
  WorkoutTemplate,
  WorkoutTimerState,
} from '../types.ts';

export function useTrackerStore() {
  const [templates, setTemplates] = useState<WorkoutTemplate[]>(() => loadTemplates());
  const [sessions, setSessions] = useState<WorkoutSession[]>(() => loadSessions());
  const [draft, setDraft] = useState<WorkoutSession>(() => {
    const t = loadTemplates();
    return loadDraft(t[0] ?? DEFAULT_TEMPLATE);
  });
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [timer, setTimer] = useState<WorkoutTimerState>(() => loadTimer());
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  // Auto-save active draft on every change for zero data loss on refresh
  useEffect(() => {
    saveDraft(draft);
  }, [draft]);

  useEffect(() => {
    saveTimer(timer);
  }, [timer]);

  useEffect(() => {
    if (timer.status !== 'running') return;
    setNowTick(Date.now());
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [timer.status]);

  const elapsedSeconds = Math.floor(
    (timer.accumulatedMs +
      (timer.status === 'running' && timer.resumedAt ? Math.max(0, nowTick - timer.resumedAt) : 0)) /
      1000,
  );

  const startTimer = useCallback(() => {
    const now = Date.now();
    setNowTick(now);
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
    setNowTick(now);
    setTimer((prev) => {
      if (prev.status !== 'paused') return prev;
      return {
        ...prev,
        status: 'running',
        resumedAt: now,
      };
    });
  }, []);

  const resetTimer = useCallback(() => {
    setTimer(IDLE_TIMER);
  }, []);

  useEffect(() => {
    saveSessions(sessions);
  }, [sessions]);

  useEffect(() => {
    saveTemplates(templates);
  }, [templates]);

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
          // Enforce invariant: attempts >= makes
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

  const recordMake = useCallback(
    (drillId: string) => {
      updateDrillLog(drillId, (cur) => ({
        ...cur,
        makes: cur.makes + 1,
        attempts: cur.attempts === null ? null : cur.attempts + 1,
      }));
    },
    [updateDrillLog],
  );

  const recordMiss = useCallback(
    (drillId: string) => {
      updateDrillLog(drillId, (cur) => ({
        ...cur,
        attempts: cur.attempts === null ? cur.makes + 1 : cur.attempts + 1,
      }));
    },
    [updateDrillLog],
  );

  const undoLastShot = useCallback(
    (drillId: string, type: 'make' | 'miss') => {
      updateDrillLog(drillId, (cur) => {
        if (type === 'make') {
          const makes = Math.max(0, cur.makes - 1);
          const attempts =
            cur.attempts === null ? null : Math.max(makes, cur.attempts - 1);
          return { ...cur, makes, attempts };
        }
        const attempts =
          cur.attempts === null ? null : Math.max(cur.makes, cur.attempts - 1);
        return { ...cur, attempts };
      });
    },
    [updateDrillLog],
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

  const switchDraftTemplate = useCallback(
    (templateId: string) => {
      const target = templates.find((t) => t.id === templateId);
      if (!target) return;
      setEditingSessionId(null);
      setDraft(createEmptyDraft(target, draft.date));
    },
    [templates, draft.date],
  );

  const resetDraft = useCallback(() => {
    setEditingSessionId(null);
    setTimer(IDLE_TIMER);
    setDraft(createEmptyDraft(activeTemplate, todayISO()));
  }, [activeTemplate]);

  const saveCurrentSession = useCallback((): { ok: boolean; error?: string; newPRs?: string[] } => {
    const totalMakes = Object.values(draft.drills).reduce((s, d) => s + d.makes, 0);
    const totalAttempts = Object.values(draft.drills).reduce(
      (s, d) => s + (d.attempts ?? 0),
      0,
    );
    if (totalMakes === 0 && totalAttempts === 0) {
      return { ok: false, error: 'Log at least one shot before saving.' };
    }

    // Final boundary validation before persisting
    for (const log of Object.values(draft.drills)) {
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
    return { ok: true, newPRs };
  }, [draft, editingSessionId, activeTemplate, timer, sessions, templates]);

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
    },
    [editingSessionId],
  );

  const deleteSession = useCallback(
    (sessionId: string) => {
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      if (editingSessionId === sessionId) {
        setEditingSessionId(null);
        setDraft(createEmptyDraft(activeTemplate, todayISO()));
      }
    },
    [editingSessionId, activeTemplate],
  );

  const upsertTemplate = useCallback((template: WorkoutTemplate) => {
    setTemplates((prev) => {
      const exists = prev.some((t) => t.id === template.id);
      return exists ? prev.map((t) => (t.id === template.id ? template : t)) : [...prev, template];
    });
    // Sync target updates into active draft if matching template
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
  }, []);

  const deleteTemplate = useCallback(
    (templateId: string) => {
      if (templateId === DEFAULT_TEMPLATE.id) return;
      setTemplates((prev) => prev.filter((t) => t.id !== templateId));
      if (draft.templateId === templateId) {
        setDraft(createEmptyDraft(DEFAULT_TEMPLATE, draft.date));
      }
    },
    [draft.templateId, draft.date],
  );

  const importBackup = useCallback((rawJson: string) => {
    const parsed = parseBackupJSON(rawJson);
    setTemplates(parsed.templates);
    setSessions(parsed.sessions);
    return {
      templateCount: parsed.templates.length,
      sessionCount: parsed.sessions.length,
    };
  }, []);

  return {
    templates,
    sessions,
    draft,
    activeTemplate,
    editingSessionId,
    timer,
    elapsedSeconds,
    startTimer,
    pauseTimer,
    resumeTimer,
    resetTimer,
    updateDrillLog,
    recordMake,
    recordMiss,
    undoLastShot,
    setDraftDate,
    setDraftMakesOnly,
    toggleMoodTag,
    setDraftNotes,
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
