import { Component, type ReactNode, type ErrorInfo } from 'react';
import { AlertCircle } from 'lucide-react';

interface Props {
  children: ReactNode;
}
interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center py-20 text-center px-6">
          <div className="p-4 bg-error-50 rounded-full mb-4 text-error-500">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-semibold text-earth-800">Something went wrong</h3>
          <p className="text-sm text-earth-500 mt-1 max-w-sm">
            {this.state.error?.message || 'An unexpected error occurred while loading this page.'}
          </p>
          <button onClick={this.handleReset} className="btn-primary mt-4">
            Try Again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
