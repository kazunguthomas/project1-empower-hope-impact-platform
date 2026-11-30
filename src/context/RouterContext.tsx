import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { useTracking } from '../lib/tracking';

interface RouterContextValue {
  path: string;
  navigate: (path: string) => void;
  goBack: () => void;
  goForward: () => void;
  canGoBack: boolean;
  canGoForward: boolean;
}

const RouterContext = createContext<RouterContextValue | undefined>(undefined);

export function RouterProvider({ children }: { children: ReactNode }) {
  const [path, setPath] = useState(() => window.location.hash.slice(1) || '/');
  const [history, setHistory] = useState<string[]>(() => [window.location.hash.slice(1) || '/']);
  const [historyIndex, setHistoryIndex] = useState(0);

  const { trackNavigation } = useTracking();

  const navigate = useCallback((newPath: string) => {
    trackNavigation(newPath);
    window.location.hash = newPath;
    setPath(newPath);
    setHistory((prev) => {
      const trimmed = prev.slice(0, historyIndex + 1);
      if (trimmed[trimmed.length - 1] === newPath) return trimmed;
      return [...trimmed, newPath];
    });
    setHistoryIndex((prev) => prev + 1);
  }, [historyIndex]);

  const goBack = useCallback(() => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      setHistoryIndex(newIndex);
      const targetPath = history[newIndex];
      window.location.hash = targetPath;
      setPath(targetPath);
    }
  }, [historyIndex, history]);

  const goForward = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const newIndex = historyIndex + 1;
      setHistoryIndex(newIndex);
      const targetPath = history[newIndex];
      window.location.hash = targetPath;
      setPath(targetPath);
    }
  }, [historyIndex, history]);

  useEffect(() => {
    const handler = () => {
      const newHash = window.location.hash.slice(1) || '/';
      setPath(newHash);
    };
    window.addEventListener('hashchange', handler);
    return () => window.removeEventListener('hashchange', handler);
  }, []);

  return (
    <RouterContext.Provider value={{
      path, navigate, goBack, goForward,
      canGoBack: historyIndex > 0,
      canGoForward: historyIndex < history.length - 1,
    }}>
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter() {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouter must be used within RouterProvider');
  return ctx;
}
