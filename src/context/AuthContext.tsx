import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { User, Workspace } from '../types';
import { workspaces as defaultWorkspaces } from '../data/mockData';
import { BACKEND_URL } from '../config/apiConfig';

interface AuthContextType {
  /** The signed-in account, or null when nobody is signed in. */
  user: User | null;
  /** True until the server has said who is signed in. */
  isLoading: boolean;
  workspaces: Workspace[];
  currentWorkspace: Workspace;
  switchWorkspace: (workspaceId: string) => void;
  /** Both throw an Error with a message meant for the person when they fail. */
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const UNREACHABLE = 'Cannot reach the DevMind OS server. Check that the backend is running and try again.';

const authRequest = async (path: string, body?: unknown): Promise<User> => {
  let response: Response;
  try {
    response = await fetch(`${BACKEND_URL}/auth/${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body ?? {}),
    });
  } catch {
    throw new Error(UNREACHABLE);
  }
  const json = await response.json().catch(() => null);
  if (!response.ok || !json?.success) {
    const fields: { message: string }[] = json?.errors ?? [];
    throw new Error(
      fields.map((field) => field.message).join('. ') || json?.message || `The server answered with error ${response.status}.`
    );
  }
  return json.data;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [workspaces] = useState<Workspace[]>(defaultWorkspaces);
  const [currentWorkspace, setCurrentWorkspace] = useState<Workspace>(defaultWorkspaces[0]);

  useEffect(() => {
    // Earlier versions kept a made-up user here.
    localStorage.removeItem('devmind_user');

    let cancelled = false;
    fetch(`${BACKEND_URL}/auth/me`, { credentials: 'include' })
      .then((response) => (response.ok ? response.json() : null))
      .then((json) => {
        // Keep an account that signed in while this was still on its way.
        if (!cancelled && json?.data) setUser((current) => current ?? json.data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const switchWorkspace = (workspaceId: string) => {
    const target = workspaces.find((w) => w.id === workspaceId);
    if (target) {
      setCurrentWorkspace(target);
    }
  };

  const signIn = useCallback(async (email: string, password: string) => {
    setUser(await authRequest('login', { email, password }));
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    setUser(await authRequest('register', { name, email, password }));
  }, []);

  const logout = useCallback(async () => {
    try {
      await authRequest('logout');
    } catch (error) {
      console.error('Sign out could not be confirmed by the server:', error);
    }
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, isLoading, workspaces, currentWorkspace, switchWorkspace, signIn, signUp, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
