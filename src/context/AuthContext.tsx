import React, { createContext, useContext, useState, useEffect } from 'react';
import type { User, Workspace } from '../types';
import { currentUser as fallbackUser, workspaces as defaultWorkspaces } from '../data/mockData';
import { BACKEND_URL } from '../config/apiConfig';

interface AuthContextType {
  user: User;
  isAuthenticated: boolean;
  isLoading: boolean;
  workspaces: Workspace[];
  currentWorkspace: Workspace;
  switchWorkspace: (workspaceId: string) => void;
  login: (userData: User) => void;
  logout: () => void;
  checkAuthSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User>(() => {
    try {
      const saved = localStorage.getItem('devmind_user');
      if (saved) return JSON.parse(saved);
    } catch {}
    return fallbackUser;
  });
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('devmind_user');
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.provider !== 'guest';
      }
    } catch {}
    return false;
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [workspaces] = useState<Workspace[]>(defaultWorkspaces);
  const [currentWorkspace, setCurrentWorkspace] = useState<Workspace>(defaultWorkspaces[0]);

  const checkAuthSession = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(`${BACKEND_URL}/auth/me`, {
        method: 'GET',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });

      if (response.ok) {
        const json = await response.json();
        if (json.success && json.data) {
          const authUser: User = {
            id: json.data.id,
            name: json.data.name || 'DevMind Developer',
            email: json.data.email || 'developer@devmind.os',
            provider: json.data.provider || 'jwt',
            role: json.data.role || 'Staff Architect',
            workspace: 'DevMind Core Platform',
          };
          setUser(authUser);
          setIsAuthenticated(json.data.provider !== 'guest');
          localStorage.setItem('devmind_user', JSON.stringify(authUser));
        }
      }
    } catch {
      // Fallback guest session mode
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    checkAuthSession();
  }, []);

  const switchWorkspace = (workspaceId: string) => {
    const target = workspaces.find((w) => w.id === workspaceId);
    if (target) {
      setCurrentWorkspace(target);
    }
  };

  const login = (userData: User) => {
    setUser(userData);
    setIsAuthenticated(true);
    localStorage.setItem('devmind_user', JSON.stringify(userData));
  };

  const logout = async () => {
    try {
      await fetch(`${BACKEND_URL}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      });
    } catch {}
    localStorage.removeItem('devmind_user');
    setIsAuthenticated(false);
    setUser(fallbackUser);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        isLoading,
        workspaces,
        currentWorkspace,
        switchWorkspace,
        login,
        logout,
        checkAuthSession,
      }}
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
