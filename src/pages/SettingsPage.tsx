import React from 'react';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import {
  Settings as SettingsIcon,
  User as UserIcon,
  Shield,
  Key,
  LogOut,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const SettingsPage: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="max-w-[1600px] w-full mx-auto space-y-6 font-sans select-none pb-12 px-4 md:px-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-white/10 pb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-cyber-cyan/10 text-cyber-cyan border border-cyber-cyan/30">
            <SettingsIcon className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold font-mono text-white tracking-tight">
              OS Settings & Integrations
            </h1>
            <p className="text-xs text-slate-400 font-mono">
              Manage User Credentials, OAuth Providers, API Keys & Environment Security
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: User Profile & Integrations */}
        <div className="lg:col-span-2 space-y-6">
          {/* User Account Settings */}
          <Card interactive={false} className="p-6 space-y-4">
            <h2 className="text-sm font-bold font-mono text-white uppercase tracking-wider flex items-center gap-2 border-b border-white/10 pb-3">
              <UserIcon className="w-4 h-4 text-cyber-cyan" />
              <span>Developer Account Profile</span>
            </h2>

            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-cyber-cyan/30 to-purple-500/30 border border-cyber-cyan/50 shadow-glow-cyan flex items-center justify-center text-xl font-bold text-cyber-cyan font-mono shrink-0">
                {user?.name ? user.name[0].toUpperCase() : 'A'}
              </div>
              <div className="space-y-1">
                <div className="text-base font-bold text-white">{user?.name || 'Software Architect'}</div>
                <div className="text-xs text-slate-400 font-mono">{user?.email || 'architect@devmind.os'}</div>
                <Badge variant="healthy" size="sm">
                  {user?.provider?.toUpperCase() || 'GOOGLE'} OAUTH VERIFIED
                </Badge>
              </div>
            </div>
          </Card>

          {/* Connected OAuth Providers */}
          <Card interactive={false} className="p-6 space-y-4">
            <h2 className="text-sm font-bold font-mono text-white uppercase tracking-wider flex items-center gap-2 border-b border-white/10 pb-3">
              <Shield className="w-4 h-4 text-cyber-emerald" />
              <span>Connected OAuth Providers</span>
            </h2>

            <div className="space-y-3">
              {/* Google OAuth Provider */}
              <div className="flex items-center justify-between p-4 rounded-xl bg-void-900 border border-white/10">
                <div className="flex items-center gap-3">
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                  <div>
                    <div className="text-xs font-bold text-white font-mono">Google OAuth 2.0</div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      {user?.googleId ? `Connected ID: ${user.googleId}` : 'Google Auth Active'}
                    </div>
                  </div>
                </div>
                <Badge variant="healthy" size="sm">
                  CONNECTED
                </Badge>
              </div>

              {/* GitHub OAuth Provider */}
              <div className="flex items-center justify-between p-4 rounded-xl bg-void-900 border border-white/10">
                <div className="flex items-center gap-3">
                  <svg className="w-5 h-5 fill-current text-white" viewBox="0 0 24 24">
                    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                  </svg>
                  <div>
                    <div className="text-xs font-bold text-white font-mono">GitHub OAuth</div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      {user?.githubId ? `Connected ID: ${user.githubId}` : 'Repo API Access Granted'}
                    </div>
                  </div>
                </div>
                <Badge variant="healthy" size="sm">
                  CONNECTED
                </Badge>
              </div>
            </div>
          </Card>
        </div>

        {/* Right Col: Environment Security & Logout */}
        <div className="space-y-6">
          <Card interactive={false} className="p-6 space-y-4">
            <h2 className="text-sm font-bold font-mono text-white uppercase tracking-wider flex items-center gap-2 border-b border-white/10 pb-3">
              <Key className="w-4 h-4 text-cyber-cyan" />
              <span>Environment Security</span>
            </h2>

            <div className="space-y-2 text-xs font-mono text-slate-300">
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-void-900 border border-white/5">
                <span>COOKIE SECURITY</span>
                <span className="text-cyber-emerald font-bold">HTTP-Only SameSite</span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-void-900 border border-white/5">
                <span>DATABASE ORM</span>
                <span className="text-cyber-cyan font-bold">Prisma PostgreSQL</span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-void-900 border border-white/5">
                <span>JWT EXPIRATION</span>
                <span className="text-slate-400">7 Days</span>
              </div>
            </div>
          </Card>

          {/* Session Lockout */}
          <Card interactive={false} className="p-6 space-y-4 border-cyber-rose/30">
            <h2 className="text-sm font-bold font-mono text-cyber-rose uppercase tracking-wider flex items-center gap-2">
              <LogOut className="w-4 h-4" />
              <span>Session Management</span>
            </h2>
            <p className="text-xs text-slate-400">
              Lock session and clear HTTP-only authentication cookies from your browser.
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleLogout}
              className="w-full justify-center border-cyber-rose/40 text-cyber-rose hover:bg-cyber-rose/10"
              leftIcon={<LogOut className="w-4 h-4" />}
            >
              Sign Out & Lock Workspace
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
};
