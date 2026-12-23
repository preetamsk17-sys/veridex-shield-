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
    return { hasError: true, message: error.message || 'Unexpected application error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#faf9f6] flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-2xl border border-[#141413]/12 bg-white shadow-sm p-6 space-y-4">
            <h2 className="text-lg font-semibold text-[#141413]">Veridex Recovery Notice</h2>
            <p className="text-sm text-[#141413]/75">{this.state.message}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="rounded-xl bg-[#141413] px-4 py-2 text-sm font-medium text-[#faf9f6] hover:bg-[#1D5FBF] transition-colors"
            >
              Return to Workbench
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
