import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from './AppIcons.tsx';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error captured by fallback UI; user data in localStorage remains untouched.
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto my-10 max-w-md rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 text-center space-y-4">
          <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
            App Update Ready
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            A view failed to load (usually right after a new CourtLog update or offline switch).
            All your saved workouts are safe — tap below to reload.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn-tactile bball-surface inline-flex min-h-[48px] items-center gap-2 rounded-full px-6 text-sm font-extrabold uppercase tracking-wide"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Reload CourtLog</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
