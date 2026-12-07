import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('MyChat ErrorBoundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen bg-[#F5F6F8] text-slate-900 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E2E5EC] rounded-xl p-6 space-y-4 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
            <h1 className="text-lg font-semibold text-slate-900">Something went wrong</h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Your saved chats remain safe in cloud storage. Reload the workspace to reconnect.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#172E4D] transition-colors"
            >
              Reload workspace
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
