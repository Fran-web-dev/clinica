import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { UserSession } from '../../shared/types';
import { getUserAvatar, setUserAvatar } from '../../shared/utils/avatar';
import {
  isTauriEnv,
  logoutUser,
  verifyBackendSession,
} from '../../infrastructure/tauri-commands';

const SESSION_KEY = 'apliocon_session';
const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000;

interface AuthContextValue {
  session: UserSession | null;
  isAuthenticated: boolean;
  login: (session: UserSession) => void;
  logout: () => void;
  updateAvatar: (dataUrl: string | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  children: ReactNode;
}

function readStoredSession(): UserSession | null {
  try {
    // Limpiar cualquier sesión heredada en localStorage para mayor seguridad
    localStorage.removeItem(SESSION_KEY);
    const stored = sessionStorage.getItem(SESSION_KEY);
    if (!stored) return null;
    const parsed = JSON.parse(stored) as UserSession;
    if (!parsed || !parsed.token || !parsed.username) return null;
    return {
      ...parsed,
      avatarUrl: getUserAvatar(parsed.username) ?? parsed.avatarUrl ?? null,
    };
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [session, setSession] = useState<UserSession | null>(readStoredSession);

  const logout = useCallback(() => {
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(SESSION_KEY);
    setSession(null);
    void logoutUser();
  }, []);

  const login = useCallback((newSession: UserSession) => {
    const withAvatar: UserSession = {
      ...newSession,
      avatarUrl: getUserAvatar(newSession.username) ?? newSession.avatarUrl ?? null,
    };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(withAvatar));
    setSession(withAvatar);
  }, []);

  const updateAvatar = useCallback((dataUrl: string | null) => {
    setSession((prev) => {
      if (!prev) return null;
      setUserAvatar(prev.username, dataUrl);
      const updated: UserSession = { ...prev, avatarUrl: dataUrl };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  // Verificar integridad de la sesión contra el backend Rust al iniciar o restaurar
  useEffect(() => {
    if (!isTauriEnv()) return;
    const current = readStoredSession();
    if (!current) return;

    let cancelled = false;
    verifyBackendSession(current.token).then((verified) => {
      if (cancelled) return;
      if (!verified) {
        sessionStorage.removeItem(SESSION_KEY);
        setSession(null);
      } else {
        const synced: UserSession = {
          ...verified,
          avatarUrl: getUserAvatar(verified.username) ?? null,
        };
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(synced));
        setSession(synced);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onAvatarChanged = () => {
      setSession((prev) => {
        if (!prev) return null;
        const latest = getUserAvatar(prev.username);
        if (latest === prev.avatarUrl) return prev;
        const updated = { ...prev, avatarUrl: latest };
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(updated));
        return updated;
      });
    };
    window.addEventListener('apliocon-avatar-updated', onAvatarChanged);
    return () => window.removeEventListener('apliocon-avatar-updated', onAvatarChanged);
  }, []);

  useEffect(() => {
    if (!session) return;

    let timer: ReturnType<typeof setTimeout>;

    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(logout, INACTIVITY_TIMEOUT_MS);
    };

    const events: (keyof WindowEventMap)[] = ['mousemove', 'keydown', 'click', 'scroll'];
    events.forEach((e) => window.addEventListener(e, resetTimer));
    resetTimer();

    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, resetTimer));
    };
  }, [session, logout]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isAuthenticated: session !== null,
      login,
      logout,
      updateAvatar,
    }),
    [session, login, logout, updateAvatar]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  }
  return ctx;
}
