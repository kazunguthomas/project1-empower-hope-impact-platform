import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { supabase } from './supabase';
import { useAuth } from '../context/AuthContext';

interface ClickEvent {
  path: string;
  label: string;
  timestamp: string;
  element_type: string;
}

interface TrackingContextValue {
  trackClick: (label: string, elementType?: string) => void;
  trackNavigation: (path: string) => void;
}

const TrackingContext = createContext<TrackingContextValue>({
  trackClick: () => {},
  trackNavigation: () => {},
});

export function TrackingProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const queueRef = useRef<ClickEvent[]>([]);
  const flushTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastNavRef = useRef<string>('');

  const flush = async () => {
    if (queueRef.current.length === 0) return;
    const batch = queueRef.current.splice(0, queueRef.current.length);
    try {
      await supabase.from('audit_logs').insert(
        batch.map((e) => ({
          user_id: profile?.id || null,
          action: 'click',
          entity_type: e.element_type || 'ui_element',
          entity_id: null,
          details: { path: e.path, label: e.label, timestamp: e.timestamp },
        }))
      );
    } catch {
      // best-effort tracking
    }
  };

  useEffect(() => {
    flushTimerRef.current = setInterval(flush, 5000);
    const flushOnHide = () => flush();
    window.addEventListener('beforeunload', flushOnHide);
    return () => {
      if (flushTimerRef.current) clearInterval(flushTimerRef.current);
      window.removeEventListener('beforeunload', flushOnHide);
      flush();
    };
  }, [profile?.id]);

  const trackClick = (label: string, elementType = 'button') => {
    queueRef.current.push({
      path: window.location.hash || '/',
      label,
      timestamp: new Date().toISOString(),
      element_type: elementType,
    });
  };

  const trackNavigation = (path: string) => {
    if (path === lastNavRef.current) return;
    lastNavRef.current = path;
    queueRef.current.push({
      path,
      label: `Navigate to ${path}`,
      timestamp: new Date().toISOString(),
      element_type: 'navigation',
    });
  };

  return (
    <TrackingContext.Provider value={{ trackClick, trackNavigation }}>
      {children}
    </TrackingContext.Provider>
  );
}

export function useTracking() {
  return useContext(TrackingContext);
}
