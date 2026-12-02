// context/AuthContext.tsx
'use client';

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  clearTokens,
  getAccessToken,
  refreshAccessToken,
  requestLogout,
  saveTokens,
  SESSION_EXPIRED_EVENT,
  type AuthUser,
} from '@/lib/auth-client';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'
).replace(/\/+$/, '');

const USER_DATA_KEY = 'user_data';

export type SessionUser = AuthUser & {
  mustChangePassword?: boolean;
};

interface AuthContextType {
  user: SessionUser | null;
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  logoutAllSessions: () => Promise<void>;
  refreshSession: () => Promise<string | null>;
  markPasswordChanged: () => void;
  hasPermission: (permissionCode: string) => boolean;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const emptySubscribe = () => () => {};
const useIsClient = () => {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
};

function readStoredUser(): SessionUser | null {
  if (typeof window === 'undefined') return null;
  const storedUser = window.localStorage.getItem(USER_DATA_KEY);
  if (!storedUser) return null;
  try {
    return JSON.parse(storedUser) as SessionUser;
  } catch {
    return null;
  }
}

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const isClient = useIsClient();

  const [token, setToken] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return getAccessToken() || null;
    }
    return null;
  });

  const [user, setUser] = useState<SessionUser | null>(() => readStoredUser());
  const isLoading = !isClient;
  const router = useRouter();
  const pathname = usePathname();

  // Synchronisation automatique entre onglets du navigateur
  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (
        event.key === 'access_token' ||
        event.key === 'token' ||
        event.key === USER_DATA_KEY
      ) {
        const nextToken = getAccessToken() || null;
        const nextUser = readStoredUser();
        setToken(nextToken);
        setUser(nextUser);

        if ((!nextToken || !nextUser) && pathname !== '/login') {
          router.replace('/login');
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [router, pathname]);

  // Réaction immédiate lorsque la session expire ou que le refresh échoue
  useEffect(() => {
    const handleSessionExpired = () => {
      setToken(null);
      setUser(null);
      if (pathname !== '/login') {
        router.replace('/login');
      }
    };

    window.addEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
    return () =>
      window.removeEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
  }, [router, pathname]);

  // Garde-fou : forcer /change-password tant que mustChangePassword est vrai
  useEffect(() => {
    if (!isClient) return;
    if (
      user?.mustChangePassword &&
      pathname !== '/change-password' &&
      pathname !== '/login'
    ) {
      router.replace('/change-password');
    }
  }, [isClient, user, pathname, router]);

  const login = async (email: string, password: string) => {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const msg = Array.isArray(errorData.message)
        ? errorData.message.join(', ')
        : errorData.message;
      throw new Error(msg || 'Échec de la connexion');
    }

    const data: {
      access_token: string;
      refresh_token?: string;
      user: SessionUser;
    } = await response.json();

    setToken(data.access_token);
    setUser(data.user);
    saveTokens(data.access_token, data.refresh_token);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(USER_DATA_KEY, JSON.stringify(data.user));
    }

    if (data.user?.mustChangePassword) {
      router.push('/change-password');
    } else {
      router.push('/dashboard');
    }
  };

  const markPasswordChanged = () => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated: SessionUser = { ...prev, mustChangePassword: false };
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(USER_DATA_KEY, JSON.stringify(updated));
      }
      return updated;
    });
  };

  const refreshSession = async (): Promise<string | null> => {
    const nextToken = await refreshAccessToken();
    if (!nextToken) {
      clearTokens();
      setToken(null);
      setUser(null);
      return null;
    }
    setToken(nextToken);
    return nextToken;
  };

  const logout = async () => {
    await requestLogout(false);
    setToken(null);
    setUser(null);
    router.replace('/login');
  };

  const logoutAllSessions = async () => {
    await requestLogout(true);
    setToken(null);
    setUser(null);
    router.replace('/login');
  };

  const hasPermission = (permissionCode: string): boolean => {
    if (!user || !user.permissions) return false;
    return user.permissions.includes(permissionCode);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        login,
        logout,
        logoutAllSessions,
        refreshSession,
        markPasswordChanged,
        hasPermission,
        isLoading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth doit être utilisé à l'intérieur d'un AuthProvider");
  }
  return context;
};