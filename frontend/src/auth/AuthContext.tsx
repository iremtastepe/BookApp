// Uygulamanin oturum durumu. Tum ekranlar useAuth() ile buradan okur.
//
//   user       -> giris yapmis kullanici (yoksa null)
//   isLoading  -> acilista saklanan oturum okunurken true
//   signIn / signUp / signOut
//   updateSession -> hesap bilgisi degisince (kullanici adi, e-posta) backend'in verdigi yeni oturumu kaydeder
//
// Token'i api/client.ts'e verir ve token ile yapilan bir istek 401 alirsa (sure dolmus)
// otomatik cikis yapar; korumali rota (app/_layout.tsx) kullaniciyi giris ekranina doner.

import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';

import { api, setAuthToken, setUnauthorizedHandler } from '../api/client';
import type { AuthResponse, LoginRequest, RegisterRequest } from '../api/types';
import { clearSession, loadSession, saveSession } from './storage';

export type AuthUser = Pick<AuthResponse, 'userId' | 'username' | 'email'>;

type AuthContextValue = {
  user: AuthUser | null;
  isLoading: boolean;
  signIn: (request: LoginRequest) => Promise<void>;
  signUp: (request: RegisterRequest) => Promise<void>;
  signOut: () => Promise<void>;
  updateSession: (session: AuthResponse) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const startSession = useCallback(async (session: AuthResponse) => {
    setAuthToken(session.token);
    await saveSession(session);
    setUser({ userId: session.userId, username: session.username, email: session.email });
  }, []);

  const signOut = useCallback(async () => {
    setAuthToken(null);
    setUser(null);
    await clearSession();
  }, []);

  // Acilista saklanan oturumu geri yukle.
  useEffect(() => {
    let cancelled = false;
    loadSession().then((session) => {
      if (cancelled) return;
      if (session) {
        setAuthToken(session.token);
        setUser({ userId: session.userId, username: session.username, email: session.email });
      }
      setIsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Sure dolmus/gecersiz token: oturumu kapat.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      void signOut();
    });
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

  const signIn = useCallback(
    async (request: LoginRequest) => {
      const session = await api.post<AuthResponse>('/api/Auth/login', request);
      await startSession(session);
    },
    [startSession],
  );

  const signUp = useCallback(
    async (request: RegisterRequest) => {
      const session = await api.post<AuthResponse>('/api/Auth/register', request);
      await startSession(session);
    },
    [startSession],
  );

  return (
    <AuthContext.Provider value={{ user, isLoading, signIn, signUp, signOut, updateSession: startSession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth, AuthProvider içinde kullanılmalı.');
  return context;
}
