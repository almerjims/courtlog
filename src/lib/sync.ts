import { useCallback, useEffect, useRef, useState } from 'react';
import type { SavedFormCheck } from './formAnalyzer.ts';
import {
  DEFAULT_PROFILE_ID,
  parseBackupJSON,
  safeGetItem,
  safeRemoveItem,
  safeSetItem,
  storageKeyFor,
} from './storage.ts';
import type { WorkoutSession, WorkoutTemplate } from '../types.ts';
import type { HandleRoutineTemplate, HandleSessionLog } from '../types/handle.ts';

export const GIST_FILE = 'courtlog-state.json';
const GIST_API = 'https://api.github.com/gists';
const PUSH_DEBOUNCE_MS = 1500;

export interface SyncConfig {
  token: string;
  gistId: string;
  lastSyncedAt?: string;
  enabled: boolean;
}

export type SyncStatus = 'idle' | 'synced' | 'syncing' | 'offline' | 'error';

export interface SyncedProfileState {
  version: 1;
  updatedAt?: string;
  profileName?: string;
  templates: WorkoutTemplate[];
  sessions: WorkoutSession[];
  formChecks: SavedFormCheck[];
  weeklyGoal: number;
  handleSessions?: HandleSessionLog[];
  handleTemplate?: HandleRoutineTemplate;
}

export class SyncError extends Error {
  status?: number;
  offline?: boolean;
  constructor(message: string, opts?: { status?: number; offline?: boolean }) {
    super(message);
    this.name = 'SyncError';
    this.status = opts?.status;
    this.offline = opts?.offline;
  }
}

export function loadSyncConfig(profileId = DEFAULT_PROFILE_ID): SyncConfig {
  try {
    const raw = safeGetItem(storageKeyFor('sync', profileId));
    if (!raw) return { token: '', gistId: '', enabled: false };
    const parsed = JSON.parse(raw);
    return {
      token: typeof parsed.token === 'string' ? parsed.token : '',
      gistId: typeof parsed.gistId === 'string' ? parsed.gistId : '',
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : undefined,
      enabled: Boolean(parsed.enabled && parsed.token && parsed.gistId),
    };
  } catch {
    return { token: '', gistId: '', enabled: false };
  }
}

export function saveSyncConfig(config: SyncConfig, profileId = DEFAULT_PROFILE_ID): void {
  const key = storageKeyFor('sync', profileId);
  if (!config.token && !config.gistId && !config.enabled) safeRemoveItem(key);
  else safeSetItem(key, JSON.stringify(config));
}

export function serializeSyncState(state: SyncedProfileState): string {
  // Never allow sync credentials to leak into the serialized Gist payload.
  const { token: _t, gistId: _g, ...safe } = state as SyncedProfileState & {
    token?: unknown;
    gistId?: unknown;
  };
  const payload: SyncedProfileState = {
    version: 1,
    updatedAt: safe.updatedAt ?? new Date().toISOString(),
    profileName: safe.profileName,
    templates: safe.templates,
    sessions: safe.sessions,
    formChecks: safe.formChecks,
    weeklyGoal: safe.weeklyGoal,
    ...(safe.handleSessions ? { handleSessions: safe.handleSessions } : {}),
    ...(safe.handleTemplate ? { handleTemplate: safe.handleTemplate } : {}),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseRemoteSyncState(raw: string): SyncedProfileState | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '{}') return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new SyncError('Remote Gist contains invalid JSON.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new SyncError('Remote Gist has an unexpected format.');
  }
  const rec = parsed as Record<string, unknown>;
  if (rec.version !== undefined && rec.version !== 1) {
    throw new SyncError('Remote data was written by an incompatible CourtLog version.');
  }
  let validated: ReturnType<typeof parseBackupJSON>;
  try {
    validated = parseBackupJSON(trimmed);
  } catch (err) {
    throw new SyncError(err instanceof Error ? err.message : 'Invalid remote backup payload.');
  }
  return {
    version: 1,
    updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : undefined,
    profileName: typeof rec.profileName === 'string' ? rec.profileName : undefined,
    templates: validated.templates,
    sessions: validated.sessions,
    formChecks: validated.formChecks ?? [],
    weeklyGoal: validated.weeklyGoal ?? 1000,
    handleSessions: validated.handleSessions,
    handleTemplate: validated.handleTemplate,
  };
}

const stamp = (s?: { updatedAt?: string }) => {
  const ms = s?.updatedAt ? Date.parse(s.updatedAt) : NaN;
  return Number.isFinite(ms) ? ms : 0;
};

export function resolveSyncConflict(
  local: SyncedProfileState,
  remote: SyncedProfileState,
): 'local' | 'remote' | 'equal' {
  const l = stamp(local);
  const r = stamp(remote);
  if (r > l) return 'remote';
  if (l > r) return 'local';
  return 'equal';
}

/**
 * First-link safety merge: if a phone already has local workouts and links to an
 * existing Gist, combine sessions/templates/formChecks by ID (keeping the newest
 * updatedAt per item) so existing phone data is never wiped on link.
 */
export function mergeInitialProfileStates(
  local: SyncedProfileState,
  remote: SyncedProfileState,
): SyncedProfileState {
  const sessionMap = new Map<string, WorkoutSession>();
  for (const s of remote.sessions) sessionMap.set(s.id, s);
  for (const s of local.sessions) {
    const existing = sessionMap.get(s.id);
    if (!existing || (s.updatedAt ?? 0) > (existing.updatedAt ?? 0)) {
      sessionMap.set(s.id, s);
    }
  }
  const sessions = Array.from(sessionMap.values()).sort((a, b) =>
    a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date),
  );

  const tplMap = new Map<string, WorkoutTemplate>();
  for (const t of remote.templates) tplMap.set(t.id, t);
  for (const t of local.templates) {
    if (!tplMap.has(t.id)) tplMap.set(t.id, t);
  }

  const checkMap = new Map<string, SavedFormCheck>();
  for (const c of remote.formChecks) checkMap.set(c.id, c);
  for (const c of local.formChecks) {
    if (!checkMap.has(c.id)) checkMap.set(c.id, c);
  }
  const formChecks = Array.from(checkMap.values())
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 30);

  const handleMap = new Map<string, HandleSessionLog>();
  for (const h of remote.handleSessions ?? []) handleMap.set(h.id, h);
  for (const h of local.handleSessions ?? []) {
    if (!handleMap.has(h.id)) handleMap.set(h.id, h);
  }
  const handleSessions = Array.from(handleMap.values()).sort((a, b) =>
    a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date),
  );

  const winner = resolveSyncConflict(local, remote);
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    profileName: (winner === 'local' ? local.profileName : remote.profileName) ?? local.profileName,
    templates: Array.from(tplMap.values()),
    sessions,
    formChecks,
    weeklyGoal: winner === 'local' ? local.weeklyGoal : remote.weeklyGoal,
    handleSessions,
    handleTemplate:
      (winner === 'local' ? local.handleTemplate : remote.handleTemplate) ??
      local.handleTemplate ??
      remote.handleTemplate,
  };
}

export function mapSyncError(err: unknown): { status: 'offline' | 'error'; message: string } {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      status: 'offline',
      message: 'Offline. Changes are saved locally and will sync when back online.',
    };
  }
  if (err instanceof SyncError) {
    if (err.offline) return { status: 'offline', message: err.message };
    if (err.status === 401) {
      return {
        status: 'error',
        message: 'Invalid or expired GitHub token (401). Check your PAT with gist scope.',
      };
    }
    if (err.status === 404) {
      return {
        status: 'error',
        message: 'Gist not found (404). Verify the Gist ID and token access.',
      };
    }
    if (err.status === 403 || err.status === 429) {
      return {
        status: 'error',
        message: 'GitHub API rate limit or permission error. Try again shortly.',
      };
    }
    return { status: 'error', message: err.message };
  }
  if (err instanceof TypeError) {
    return { status: 'offline', message: 'Network unreachable. Working offline.' };
  }
  return { status: 'error', message: err instanceof Error ? err.message : 'Sync failed.' };
}

function authHeaders(token: string) {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token.trim()}`,
    'Content-Type': 'application/json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

async function checkResponse(res: Response) {
  if (res.ok) return res.json();
  let detail = '';
  try {
    const body = await res.json();
    detail = body?.message ? `: ${body.message}` : '';
  } catch {
    // ignore
  }
  throw new SyncError(`GitHub request failed (${res.status})${detail}`, { status: res.status });
}

export async function createPrivateGist(
  token: string,
  state: SyncedProfileState,
  fetchImpl: typeof fetch = fetch,
): Promise<{ gistId: string; state: SyncedProfileState }> {
  const stamped: SyncedProfileState = {
    ...state,
    updatedAt: state.updatedAt ?? new Date().toISOString(),
  };
  const label = state.profileName ? ` (${state.profileName})` : '';
  const res = await fetchImpl(GIST_API, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({
      description: `CourtLog shooting data${label} (private)`,
      public: false,
      files: { [GIST_FILE]: { content: serializeSyncState(stamped) } },
    }),
  });
  const data = await checkResponse(res);
  if (!data?.id) throw new SyncError('GitHub did not return a Gist ID.');
  return { gistId: String(data.id), state: stamped };
}

export async function fetchGistState(
  token: string,
  gistId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<SyncedProfileState | null> {
  const res = await fetchImpl(`${GIST_API}/${encodeURIComponent(gistId.trim())}`, {
    method: 'GET',
    headers: authHeaders(token),
    cache: 'no-store',
  });
  const data = await checkResponse(res);
  const file = data?.files?.[GIST_FILE];
  if (!file) return null;
  if (file.truncated && file.raw_url) {
    const rawRes = await fetchImpl(file.raw_url, {
      headers: { Authorization: `Bearer ${token.trim()}` },
      cache: 'no-store',
    });
    if (!rawRes.ok) {
      throw new SyncError(`Could not read Gist content (${rawRes.status})`, {
        status: rawRes.status,
      });
    }
    return parseRemoteSyncState(await rawRes.text());
  }
  return parseRemoteSyncState(String(file.content ?? ''));
}

export async function updateGistState(
  token: string,
  gistId: string,
  state: SyncedProfileState,
  fetchImpl: typeof fetch = fetch,
): Promise<SyncedProfileState> {
  const stamped: SyncedProfileState = {
    ...state,
    updatedAt: state.updatedAt ?? new Date().toISOString(),
  };
  const res = await fetchImpl(`${GIST_API}/${encodeURIComponent(gistId.trim())}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({
      files: { [GIST_FILE]: { content: serializeSyncState(stamped) } },
    }),
  });
  await checkResponse(res);
  return stamped;
}

export function useGistSync(
  profileId: string,
  state: SyncedProfileState,
  localTick: number,
  replaceFromRemote: (next: SyncedProfileState) => void,
) {
  const [config, setConfig] = useState<SyncConfig>(() => loadSyncConfig(profileId));
  const [status, setStatus] = useState<SyncStatus>(() =>
    typeof navigator !== 'undefined' && navigator.onLine === false
      ? 'offline'
      : config.enabled
        ? 'synced'
        : 'idle',
  );
  const [error, setError] = useState('');

  const latest = useRef({ profileId, state, config, replaceFromRemote });
  latest.current = { profileId, state, config, replaceFromRemote };
  const busy = useRef(false);
  const pushTimer = useRef<number | undefined>(undefined);

  // Reload per-user sync configuration when active profile changes
  useEffect(() => {
    window.clearTimeout(pushTimer.current);
    const nextCfg = loadSyncConfig(profileId);
    setConfig(nextCfg);
    setError('');
    setStatus(
      typeof navigator !== 'undefined' && navigator.onLine === false
        ? 'offline'
        : nextCfg.enabled
          ? 'synced'
          : 'idle',
    );
  }, [profileId]);

  const markSynced = useCallback((nextConfig?: SyncConfig, targetProfileId?: string) => {
    const pid = targetProfileId ?? latest.current.profileId;
    const now = new Date().toISOString();
    const updated = { ...(nextConfig ?? latest.current.config), lastSyncedAt: now };
    saveSyncConfig(updated, pid);
    if (pid === latest.current.profileId) {
      setConfig(updated);
      setStatus('synced');
      setError('');
    }
  }, []);

  const fail = useCallback((err: unknown) => {
    const mapped = mapSyncError(err);
    setStatus(mapped.status);
    setError(mapped.message);
  }, []);

  const pullAndMerge = useCallback(async () => {
    const {
      profileId: pid,
      config: cfg,
      state: local,
      replaceFromRemote: apply,
    } = latest.current;
    if (!cfg.enabled || !cfg.token || !cfg.gistId || busy.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setStatus('offline');
      return;
    }
    busy.current = true;
    setStatus('syncing');
    try {
      const remote = await fetchGistState(cfg.token, cfg.gistId);
      if (pid !== latest.current.profileId) return;
      if (!remote) {
        await updateGistState(cfg.token, cfg.gistId, local);
      } else {
        const winner = resolveSyncConflict(local, remote);
        if (winner === 'remote') apply(remote);
        else if (winner === 'local') await updateGistState(cfg.token, cfg.gistId, local);
      }
      markSynced(cfg, pid);
    } catch (err) {
      fail(err);
    } finally {
      busy.current = false;
    }
  }, [fail, markSynced]);

  const pushLocal = useCallback(async () => {
    const { profileId: pid, config: cfg, state: local } = latest.current;
    if (!cfg.enabled || !cfg.token || !cfg.gistId || busy.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setStatus('offline');
      return;
    }
    busy.current = true;
    setStatus('syncing');
    try {
      await updateGistState(cfg.token, cfg.gistId, local);
      markSynced(cfg, pid);
    } catch (err) {
      fail(err);
    } finally {
      busy.current = false;
    }
  }, [fail, markSynced]);

  // Debounced auto-push after local edits
  useEffect(() => {
    if (localTick === 0 || !config.enabled) return;
    window.clearTimeout(pushTimer.current);
    pushTimer.current = window.setTimeout(() => {
      void pushLocal();
    }, PUSH_DEBOUNCE_MS);
    return () => window.clearTimeout(pushTimer.current);
  }, [localTick, config.enabled, pushLocal]);

  // Auto-pull on launch, profile switch, focus, visibilitychange, and online events
  useEffect(() => {
    if (!config.enabled) return;
    void pullAndMerge();
    const onFocus = () => {
      void pullAndMerge();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') void pullAndMerge();
    };
    const onOnline = () => {
      void pullAndMerge();
    };
    const onOffline = () => setStatus('offline');
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [profileId, config.enabled, config.gistId, pullAndMerge]);

  const connect = useCallback(
    async (rawToken: string, rawGistId: string) => {
      const token = rawToken.trim();
      const gistId = rawGistId.trim();
      const pid = latest.current.profileId;
      if (!token) {
        setError('Paste a GitHub Personal Access Token with the gist scope.');
        setStatus('error');
        return false;
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        fail(
          new SyncError(
            'You are offline. Connect to the internet to link GitHub Gist sync.',
            { offline: true },
          ),
        );
        return false;
      }
      busy.current = true;
      setStatus('syncing');
      setError('');
      try {
        if (!gistId) {
          // Device 1 flow: create private Gist and upload existing device data intact
          const created = await createPrivateGist(token, latest.current.state);
          const nextCfg: SyncConfig = {
            token,
            gistId: created.gistId,
            enabled: true,
            lastSyncedAt: new Date().toISOString(),
          };
          saveSyncConfig(nextCfg, pid);
          setConfig(nextCfg);
          setStatus('synced');
          return true;
        }
        // Device 2 flow: link existing private Gist and preserve any existing local sessions via safe merge
        const remote = await fetchGistState(token, gistId);
        const local = latest.current.state;
        if (remote) {
          const hasLocalWork = local.sessions.length > 0 || local.formChecks.length > 0;
          if (hasLocalWork) {
            const merged = mergeInitialProfileStates(local, remote);
            latest.current.replaceFromRemote(merged);
            await updateGistState(token, gistId, merged);
          } else {
            latest.current.replaceFromRemote(remote);
          }
        } else {
          await updateGistState(token, gistId, local);
        }
        const nextCfg: SyncConfig = {
          token,
          gistId,
          enabled: true,
          lastSyncedAt: new Date().toISOString(),
        };
        saveSyncConfig(nextCfg, pid);
        setConfig(nextCfg);
        setStatus('synced');
        return true;
      } catch (err) {
        fail(err);
        return false;
      } finally {
        busy.current = false;
      }
    },
    [fail],
  );

  const disconnect = useCallback(() => {
    window.clearTimeout(pushTimer.current);
    const pid = latest.current.profileId;
    const cleared: SyncConfig = { token: '', gistId: '', enabled: false };
    saveSyncConfig(cleared, pid);
    setConfig(cleared);
    setStatus('idle');
    setError('');
  }, []);

  return { config, status, error, connect, disconnect, syncNow: pullAndMerge };
}

export type SyncHandle = ReturnType<typeof useGistSync>;
