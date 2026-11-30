import type { ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

export function PageLoader() {
  return (
    <div className="flex items-center justify-center py-20">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600" />
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card p-8 text-center">
      <AlertCircle className="w-10 h-10 text-error-400 mx-auto mb-3" />
      <p className="text-earth-600 mb-4">{message}</p>
      {onRetry && <button onClick={onRetry} className="btn-secondary"><RefreshCw className="w-4 h-4" /> Retry</button>}
    </div>
  );
}

export function EmptyState({ icon, title, message }: { icon: ReactNode; title: string; message: string }) {
  return (
    <div className="text-center py-10">
      <div className="flex justify-center mb-3 text-earth-300">{icon}</div>
      <p className="font-medium text-earth-600 mb-1">{title}</p>
      <p className="text-sm text-earth-400">{message}</p>
    </div>
  );
}
