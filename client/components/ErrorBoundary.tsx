import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { error: null };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[Skybound Chaos] Uncaught UI error:', error, info.componentStack);
  }

  public render(): ReactNode {
    if (this.state.error) {
      return (
        <div
          role="alert"
          className="flex h-full w-full flex-col items-center justify-center bg-[#161c28] p-6 text-center text-[#f4ede0]"
        >
          <h1 className="font-display text-2xl font-extrabold text-[#f7be57]">Skybound Chaos ran into an error</h1>
          <p className="mt-2 max-w-md text-sm text-[#d4dce8]">
            {this.state.error.message || 'An unexpected rendering error occurred.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn-primary-brass mt-5 min-h-[44px] rounded-xl px-6 text-sm font-extrabold"
          >
            Reload Game
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
