import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudOff,
  Copy,
  ExternalLink,
  Plus,
  RefreshCw,
  Trash2,
  Unlink,
  User,
  Users,
  X,
} from './AppIcons.tsx';
import { DEFAULT_PROFILE_ID } from '../lib/storage.ts';
import type { SyncHandle, SyncStatus } from '../lib/sync.ts';
import type { UserProfile } from '../types.ts';

const STATUS_LABEL: Record<SyncStatus, string> = {
  idle: 'Local only',
  synced: 'Synced',
  syncing: 'Syncing…',
  offline: 'Offline',
  error: 'Sync error',
};

function formatSyncTime(iso?: string): string {
  if (!iso) return 'Never';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Never';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

interface SyncDialogProps {
  profiles: UserProfile[];
  activeProfile: UserProfile;
  sync: SyncHandle;
  onSwitchProfile: (id: string) => void;
  onCreateProfile: (name: string) => void;
  onRenameProfile: (id: string, name: string) => void;
  onDeleteProfile: (id: string) => void;
  onClose: () => void;
}

export function SyncDialog({
  profiles,
  activeProfile,
  sync,
  onSwitchProfile,
  onCreateProfile,
  onRenameProfile,
  onDeleteProfile,
  onClose,
}: SyncDialogProps) {
  const [token, setToken] = useState(sync.config.token);
  const [gistId, setGistId] = useState(sync.config.gistId);
  const [copied, setCopied] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  const [newPlayerName, setNewPlayerName] = useState('');
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [renamingName, setRenamingName] = useState(activeProfile.name);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  // Sync form fields when switching between user profiles
  useEffect(() => {
    setToken(sync.config.token);
    setGistId(sync.config.gistId);
    setConfirmDisconnect(false);
    setRenamingName(activeProfile.name);
    setConfirmDeleteUserId(null);
  }, [activeProfile.id, activeProfile.name, sync.config.token, sync.config.gistId]);

  // Modal Escape, initial focus, focus trap, and focus restore
  useEffect(() => {
    triggerRef.current = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    dialog?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialog) {
        const focusables = dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.requestAnimationFrame(() => triggerRef.current?.focus());
    };
  }, [onClose]);

  const busy = sync.status === 'syncing';
  const linked = sync.config.enabled;

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await sync.connect(token, gistId);
    if (ok && !gistId.trim()) setGistId('');
  };

  const handleCopyGistId = async () => {
    const id = sync.config.gistId;
    if (!id) return;
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback: user can select text directly
    }
  };

  const handleAddPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPlayerName.trim();
    if (!trimmed) {
      setPlayerError('Enter a player name first.');
      return;
    }
    onCreateProfile(trimmed);
    setNewPlayerName('');
    setPlayerError(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-dialog-title"
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="sheet-enter max-h-[88dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 pb-[max(1.75rem,env(safe-area-inset-bottom))] sm:p-6 shadow-2xl outline-none space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h2 id="sync-dialog-title" className="text-xl font-bold uppercase tracking-wide text-white">
              Players &amp; Sync Devices
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Switch players or keep your workouts synced between your phone and computer
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Players and Sync dialog"
            className="btn-tactile flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)] hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* 1. Multi-User Profiles */}
        <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <h3 className="text-sm font-bold text-white">Player Profiles ({profiles.length})</h3>
            </div>
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              Isolated storage per player
            </span>
          </div>

          <p className="text-xs text-[var(--text-muted)]">
            Each player keeps their own workouts, routines, form checks, and sync link. Existing data on this device stays safely in{' '}
            <strong className="text-white">{profiles.find((p) => p.id === DEFAULT_PROFILE_ID)?.name ?? 'Player 1'}</strong>.
          </p>

          <div className="flex flex-wrap gap-2">
            {profiles.map((p) => {
              const isActive = p.id === activeProfile.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSwitchProfile(p.id)}
                  aria-pressed={isActive}
                  className={`btn-tactile flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-xs font-bold ${
                    isActive
                      ? 'border-white bg-white text-[var(--bg-canvas)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-white'
                  }`}
                >
                  <User className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{p.name}</span>
                </button>
              );
            })}
          </div>

          {/* Rename Active Player / Delete non-default */}
          <div className="flex flex-wrap items-end gap-2 pt-1">
            <label className="min-w-[160px] flex-1 space-y-1">
              <span className="block text-xs font-semibold text-[var(--text-muted)]">
                Active Player Name
              </span>
              <input
                type="text"
                value={renamingName}
                onChange={(e) => setRenamingName(e.target.value)}
                onBlur={() => {
                  const trimmed = renamingName.trim();
                  if (trimmed && trimmed !== activeProfile.name) {
                    onRenameProfile(activeProfile.id, trimmed);
                  } else {
                    setRenamingName(activeProfile.name);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const trimmed = renamingName.trim();
                    if (trimmed && trimmed !== activeProfile.name) {
                      onRenameProfile(activeProfile.id, trimmed);
                    }
                  }
                }}
                className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-base sm:text-sm font-semibold text-white focus:border-[var(--accent-primary)]"
              />
            </label>

            {activeProfile.id !== DEFAULT_PROFILE_ID && (
              confirmDeleteUserId === activeProfile.id ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteProfile(activeProfile.id);
                      setConfirmDeleteUserId(null);
                    }}
                    className="btn-tactile min-h-[44px] rounded-full bg-[var(--miss-solid-btn)] px-4 text-xs font-bold text-white"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteUserId(null)}
                    className="btn-tactile min-h-[44px] rounded-full border border-[var(--border-subtle)] px-3 text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteUserId(activeProfile.id)}
                  className="btn-tactile flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--miss-border)] bg-[var(--miss-bg)] px-3.5 text-xs font-bold text-[var(--miss-text)]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Delete Player</span>
                </button>
              )
            )}
          </div>

          {/* Add New Player */}
          <form onSubmit={handleAddPlayer} className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={newPlayerName}
                onChange={(e) => {
                  setNewPlayerName(e.target.value);
                  if (playerError) setPlayerError(null);
                }}
                placeholder="Add another player (e.g., Player 2)..."
                aria-label="New player name"
                className="min-h-[44px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-base sm:text-sm text-white placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)]"
              />
              <button
                type="submit"
                className="btn-tactile flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 text-xs font-bold text-white"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add</span>
              </button>
            </div>
            {playerError && (
              <p role="alert" className="text-xs font-semibold text-[var(--miss-text)]">
                {playerError}
              </p>
            )}
          </form>
        </section>

        {/* 2. Private GitHub Gist Sync for Active Player */}
        <section className="space-y-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {sync.status === 'offline' ? (
                <CloudOff className="h-4 w-4 text-[var(--warn-text)]" aria-hidden="true" />
              ) : (
                <Cloud className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              )}
              <h3 className="text-sm font-bold text-white">
                Private Gist Sync — {activeProfile.name}
              </h3>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                sync.status === 'synced'
                  ? 'bg-[var(--make-bg)] text-[var(--make-text)]'
                  : sync.status === 'error'
                    ? 'bg-[var(--miss-bg)] text-[var(--miss-text)]'
                    : sync.status === 'offline' || sync.status === 'idle'
                      ? 'bg-[var(--warn-bg)] text-[var(--warn-text)]'
                      : 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
              }`}
            >
              {STATUS_LABEL[sync.status]}
            </span>
          </div>

          <p className="text-xs text-[var(--text-muted)]">
            Syncs <strong className="text-white">{activeProfile.name}&apos;s</strong> workouts, routines, weekly goal, and form checks between PC and phone using a{' '}
            <strong className="text-white">private</strong> GitHub Gist. Your token stays on this device only.
          </p>

          {/* Collapsible 3-step inline setup guide */}
          <div>
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              aria-expanded={showGuide}
              className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 text-xs font-bold text-[var(--accent-primary)] hover:underline"
            >
              <span>How to link PC &amp; Phone (3 steps)</span>
              {showGuide ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
            {showGuide && (
              <ol className="sheet-enter mt-2 space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs text-[var(--text-secondary)] list-decimal list-inside">
                <li>
                  Tap <strong className="text-white">Generate GitHub Token</strong> below (pre-checked for{' '}
                  <code className="font-mono text-white">gist</code> only) and copy the token.
                </li>
                <li>
                  On <strong className="text-white">Device 1</strong> (start on your phone if you already have workouts there): paste the token, leave Gist ID blank, and tap <strong className="text-white">Create private Gist</strong>. Copy the Gist ID it creates.
                </li>
                <li>
                  On <strong className="text-white">Device 2</strong> (your PC): paste the same token + Gist ID and tap <strong className="text-white">Link &amp; merge</strong>. Existing workouts on both devices are merged safely.
                </li>
              </ol>
            )}
          </div>

          {sync.error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[var(--miss-border)] bg-[var(--miss-bg)] p-3 text-xs font-semibold text-[var(--miss-text)]"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{sync.error}</span>
            </div>
          )}

          {linked ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--text-muted)]">Last synced</span>
                <strong className="font-mono text-white">{formatSyncTime(sync.config.lastSyncedAt)}</strong>
              </div>

              <div className="flex items-end gap-2">
                <label className="min-w-0 flex-1 space-y-1">
                  <span className="block text-xs font-semibold text-[var(--text-muted)]">
                    Private Gist ID (paste this on your second device)
                  </span>
                  <input
                    type="text"
                    readOnly
                    value={sync.config.gistId}
                    onFocus={(e) => e.currentTarget.select()}
                    className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-base sm:text-xs text-white"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleCopyGistId}
                  className="btn-tactile flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-bold text-white"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-[var(--make-text)]" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void sync.syncNow()}
                  className="btn-tactile bball-surface flex min-h-[44px] items-center gap-2 rounded-full px-5 text-xs font-bold disabled:opacity-60"
                >
                  <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>{busy ? 'Syncing…' : 'Sync now'}</span>
                </button>

                {confirmDisconnect ? (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setConfirmDisconnect(false);
                        sync.disconnect();
                        setToken('');
                        setGistId('');
                      }}
                      className="btn-tactile flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--miss-solid-btn)] px-4 text-xs font-bold text-white"
                    >
                      <Unlink className="h-4 w-4" aria-hidden="true" />
                      <span>Confirm disconnect</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDisconnect(false)}
                      className="btn-tactile min-h-[44px] rounded-full border border-[var(--border-subtle)] px-4 text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmDisconnect(true)}
                    className="btn-tactile flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-secondary)] hover:text-white"
                  >
                    <Unlink className="h-4 w-4" aria-hidden="true" />
                    <span>Disconnect</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleConnect} className="space-y-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <label
                    htmlFor="gist-token-input"
                    className="text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    GitHub Personal Access Token (gist scope only)
                  </label>
                  <a
                    href="https://github.com/settings/tokens/new?scopes=gist&description=CourtLog%20Sync"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent-primary)] hover:underline"
                  >
                    <span>Generate GitHub Token</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
                <input
                  id="gist-token-input"
                  type="password"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="ghp_… or github_pat_…"
                  autoComplete="off"
                  spellCheck={false}
                  required
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-base sm:text-sm text-white placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)]"
                />
                <span className="block text-xs text-[var(--text-muted)]">
                  Stored locally for {activeProfile.name} only. Never uploaded to the Gist.
                </span>
              </div>

              <label className="block space-y-1">
                <span className="block text-xs font-semibold text-[var(--text-secondary)]">
                  Existing Gist ID (optional)
                </span>
                <input
                  type="text"
                  value={gistId}
                  onChange={(e) => setGistId(e.target.value)}
                  placeholder="Leave blank on Device 1 to create a new private Gist"
                  autoComplete="off"
                  spellCheck={false}
                  className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 font-mono text-base sm:text-xs text-white placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)]"
                />
                <span className="block text-xs text-[var(--text-muted)]">
                  Device 1: leave blank to upload your existing data and get a Gist ID. Device 2: paste that ID to link &amp; merge safely.
                </span>
              </label>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={busy || !token.trim()}
                  className="btn-tactile bball-surface flex min-h-[44px] items-center gap-2 rounded-full px-5 text-xs font-bold disabled:opacity-50"
                >
                  <Cloud className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {busy ? 'Connecting…' : gistId.trim() ? 'Link & merge' : 'Create private Gist'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-tactile min-h-[44px] rounded-full border border-[var(--border-subtle)] px-4 text-xs font-semibold text-[var(--text-secondary)] hover:text-white"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
