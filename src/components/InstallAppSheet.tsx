import { useRef } from 'react';
import { useModalDialog } from '../hooks/useModalDialog.ts';
import { X } from './AppIcons.tsx';

interface InstallAppSheetProps {
  isIOS: boolean;
  onClose: () => void;
}

export function InstallAppSheet({ isIOS, onClose }: InstallAppSheetProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalDialog(dialogRef, true, onClose);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-sheet-title"
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="sheet-enter max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 pb-[max(1.75rem,env(safe-area-inset-bottom))] sm:p-6 shadow-2xl outline-none"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="./icon-192.png"
              alt=""
              width={44}
              height={44}
              aria-hidden="true"
              className="h-11 w-11 rounded-2xl object-cover ring-1 ring-[var(--border-strong)]"
            />
            <div>
              <h2 id="install-sheet-title" className="text-base sm:text-lg font-bold text-white">
                Install CourtLog
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Fullscreen app on your home screen · Works 100% offline
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close install instructions"
            className="btn-tactile flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-well)] text-[var(--text-secondary)] hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ol className="mt-5 space-y-3 text-sm text-[var(--text-secondary)]">
          {isIOS ? (
            <>
              <li className="flex items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-3.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary)]/15 text-xs font-extrabold text-[var(--accent-primary)]">
                  1
                </span>
                <div>
                  Tap the <strong className="text-white">Share</strong> button at the bottom of Safari
                  <span className="ml-1.5 inline-flex align-middle text-[var(--accent-primary)]" aria-hidden="true">
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 3v12" />
                      <path d="m7 8 5-5 5 5" />
                      <path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
                    </svg>
                  </span>
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-3.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary)]/15 text-xs font-extrabold text-[var(--accent-primary)]">
                  2
                </span>
                <div>
                  Scroll down and tap <strong className="text-white">Add to Home Screen</strong>, then tap <strong className="text-white">Add</strong>.
                </div>
              </li>
            </>
          ) : (
            <>
              <li className="flex items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-3.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary)]/15 text-xs font-extrabold text-[var(--accent-primary)]">
                  1
                </span>
                <div>
                  Open your browser menu (<strong className="text-white">⋮</strong> or address bar icon).
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-well)] p-3.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary)]/15 text-xs font-extrabold text-[var(--accent-primary)]">
                  2
                </span>
                <div>
                  Tap <strong className="text-white">Install app</strong> or <strong className="text-white">Add to Home screen</strong>.
                </div>
              </li>
            </>
          )}
        </ol>

        <button
          type="button"
          onClick={onClose}
          className="btn-tactile bball-surface mt-5 flex min-h-[48px] w-full items-center justify-center rounded-full text-sm font-extrabold"
        >
          Got it
        </button>
      </div>
    </div>
  );
}
