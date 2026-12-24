import { Component, type ErrorInfo, type ReactNode } from "react";
import { resetSettings } from "./savedData";

type Props = { children: ReactNode; reload?: () => void };

/** In place of a blank screen when the app fails: says that the reader's work is safe, and offers two ways on. */
class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error("The app stopped:", error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const reload = this.props.reload ?? (() => window.location.reload());
    return (
      <main className="app-shell mx-auto flex w-full max-w-md flex-col justify-center gap-3 bg-surface px-6 text-slate-900" role="alert">
        <h1 className="text-xl font-bold">Something went wrong</h1>
        <p className="text-base text-slate-600">
          Your bookmarks, playlists and memorization marks are still saved on this device.
        </p>
        <button type="button" onClick={reload} className="mt-2 min-h-11 rounded-lg bg-primary px-4 font-semibold text-on-primary">
          Open the app again
        </button>
        <button
          type="button"
          onClick={() => {
            resetSettings();
            reload();
          }}
          className="min-h-11 rounded-lg border border-slate-300 bg-surface px-4 font-semibold text-slate-700"
        >
          Still not opening? Reset the settings
        </button>
        <p className="text-sm text-slate-500">
          A reset puts the display, reciter and repeat settings back to how they came. It keeps your saved work.
        </p>
      </main>
    );
  }
}

export default ErrorBoundary;
