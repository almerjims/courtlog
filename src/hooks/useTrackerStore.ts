import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_TEMPLATE } from '../data/defaultTemplate.ts';
import {
  createEmptyDraft,
  loadDraft,
  loadSessions,
  loadTemplates,
  parseBackupJSON,
  saveDraft,
  saveSessions,
  saveTemplates,
} from '../lib/storage.ts';
import { todayISO } from '../lib/stats.ts';
import type { DrillLog, MoodTag, WorkoutSession, WorkoutTemplate } from '../types.ts';

export function useTrackerStore() {
  const [templates, setTemplates] = useState<WorkoutTemplate[]>(() => loadTemplates());
  const [sessions, setSessions] = useState<WorkoutSession[]>(() => loadSessions());
  const [draft, setDraft] = useState<WorkoutSession>(() => {
    const t = loadTemplates();
    return loadDraft(t[0] ?? DEFAULT_TEMPLATE);
  });
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);

  // Auto-save active draft on every change for zero data loss on refresh
  useEffect(() => {
    saveDraft(draft);
  }, [draft]);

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
        return {
          ...prev,
          updatedAt: Date.now(),
          drills: {
            ...prev.drills,
            [drillId]: { drillId, makes, attempts, targetMakes },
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
    setDraft(createEmptyDraft(activeTemplate, todayISO()));
  }, [activeTemplate]);

  const saveCurrentSession = useCallback((): { ok: boolean; error?: string } => {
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
    const sessionToSave: WorkoutSession = {
      ...draft,
      id: editingSessionId ?? `sess-${now}`,
      templateName: activeTemplate.name,
      createdAt: editingSessionId ? draft.createdAt : now,
      updatedAt: now,
    };

    setSessions((prev) => {
      const filtered = prev.filter((s) => s.id !== sessionToSave.id);
      return [sessionToSave, ...filtered].sort((a, b) =>
        a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date),
      );
    });

    setEditingSessionId(null);
    setDraft(createEmptyDraft(activeTemplate, todayISO()));
    return { ok: true };
  }, [draft, editingSessionId, activeTemplate]);

  const startEditingSession = useCallback((session: WorkoutSession) => {
    setEditingSessionId(session.id);
    setDraft({ ...session });
  }, []);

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
    updateDrillLog,
    recordMake,
    recordMiss,
    undoLastShot,
    setDraftDate,
    setDraftMakesOnly,
    toggleMoodTag,
    setDraftNotes,
    switchDraftTemplate,
    resetDraft,
    saveCurrentSession,
    startEditingSession,
    deleteSession,
    upsertTemplate,
    deleteTemplate,
    importBackup,
  };
}
