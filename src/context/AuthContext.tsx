import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleAuthProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { UserProfile } from '../lib/notes-api';

interface RegisterPayload {
  fullName: string;
  email: string;
  studentId: string;
  password: string;
  confirmPassword: string;
}

interface AuthContextValue {
  user: UserProfile | null;
  token: string | null;
  authReady: boolean;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  registerWithEmail: (payload: RegisterPayload) => Promise<void>;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Keep JWT strictly in React memory + HttpOnly server cookie (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      try {
        const resp = await fetch('/api/auth/me', { credentials: 'include' });
        if (resp.ok) {
          const data = (await resp.json()) as { user?: UserProfile };
          if (active && data.user) {
            setUser(data.user);
          }
        }
      } catch {
        // Ignore unauthenticated boot
      } finally {
        if (active) setAuthReady(true);
      }
    };
    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    const resp = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email: email.trim(), password }),
    });
    const data = (await resp.json()) as { token?: string; user?: UserProfile; error?: string };
    if (!resp.ok || !data.token || !data.user) {
      throw new Error(data.error || 'Invalid email or password.');
    }
    setToken(data.token);
    setUser(data.user);
  }, []);

  const loginWithGoogle = useCallback(async () => {
    const credential = await signInWithPopup(auth, googleAuthProvider);
    const firebaseUser = credential.user;
    const idToken = await firebaseUser.getIdToken();

    const resp = await fetch('/api/auth/firebase', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ idToken }),
    });
    const data = (await resp.json()) as { token?: string; user?: UserProfile; error?: string };
    if (!resp.ok || !data.token || !data.user) {
      throw new Error(data.error || 'Google sign-in failed.');
    }

    if (firebaseUser.email && firebaseUser.emailVerified) {
      const userDocRef = doc(db, 'users', firebaseUser.uid);
      try {
        const snap = await getDoc(userDocRef);
        if (!snap.exists()) {
          await setDoc(userDocRef, {
            uid: firebaseUser.uid,
            fullName: data.user.fullName.slice(0, 100),
            email: firebaseUser.email,
            studentId: data.user.studentId.slice(0, 40),
            role:
              firebaseUser.email === BOOTSTRAPPED_ADMIN_EMAIL ? 'admin' : 'student',
            createdAt: serverTimestamp(),
          });
        }
      } catch (fsErr) {
        handleFirestoreError(fsErr, OperationType.WRITE, `users/${firebaseUser.uid}`);
      }
    }

    setToken(data.token);
    setUser(data.user);
  }, []);

  const registerWithEmail = useCallback(async (payload: RegisterPayload) => {
    const resp = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    const data = (await resp.json()) as { token?: string; user?: UserProfile; error?: string };
    if (!resp.ok || !data.token || !data.user) {
      throw new Error(data.error || 'Registration failed.');
    }
    setToken(data.token);
    setUser(data.user);
  }, []);

  const refreshProfile = useCallback(async () => {
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const resp = await fetch('/api/auth/me', {
      headers,
      credentials: 'include',
    });
    if (!resp.ok) {
      setToken(null);
      setUser(null);
      return;
    }
    const data = (await resp.json()) as { user?: UserProfile };
    if (data.user) {
      setUser(data.user);
    }
  }, [token]);

  const logout = useCallback(async () => {
    const currentToken = token;
    setToken(null);
    setUser(null);
    try {
      await signOut(auth);
    } catch {
      // Ignore Firebase sign-out errors if session was email/password only
    }
    try {
      const headers: Record<string, string> = {};
      if (currentToken) headers.Authorization = `Bearer ${currentToken}`;
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers,
        credentials: 'include',
      });
    } catch {
      // Ignore network error on logout
    }
  }, [token]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        authReady,
        loginWithEmail,
        loginWithGoogle,
        registerWithEmail,
        refreshProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
