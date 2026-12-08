import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-surface text-on-surface flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-surface-container-lowest border border-outline-variant rounded-[8px] p-6 flex flex-col gap-4">
            <h1 className="font-headline text-[20px] font-semibold text-on-surface">
              Workspace encountered an error
            </h1>
            <p className="font-body text-[14px] text-on-surface-variant break-words">
              {this.state.message}
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="px-4 py-2 rounded-[6px] bg-primary text-on-primary font-label text-[13px] font-medium hover:bg-primary-container"
              >
                Recover workspace
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
