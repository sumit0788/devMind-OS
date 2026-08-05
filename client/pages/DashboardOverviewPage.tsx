import React, { useState, useEffect } from 'react';
import { StatsCard } from '../components/ui/StatsCard';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Skeleton } from '../components/ui/Skeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { systemMetrics, activityLogs, serviceHealthList } from '../data/mockData';
import { useAuth } from '../context/AuthContext';
import { useOSTheme } from '../context/ThemeContext';
import {
  Activity,
  Terminal,
  ShieldCheck,
  Zap,
  Sparkles,
  Search,
  RefreshCw,
} from 'lucide-react';

export const DashboardOverviewPage: React.FC = () => {
  const { currentWorkspace } = useAuth();
  const { toggleCommandK } = useOSTheme();
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'activity' | 'services'>('activity');

  useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), 300);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="space-y-8 font-sans select-none pb-12">
      {/* Workspace Hero Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-white/10 pb-6">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold font-mono tracking-tight text-white">
              {currentWorkspace.name}
            </h1>
            <Badge variant="healthy" size="sm" pulse>
              ALL SYSTEMS OPERATIONAL
            </Badge>
          </div>
          <p className="text-xs text-slate-400 font-mono">
            CLUSTER: {currentWorkspace.region} • SCHEDULER: KUBERNETES v1.30 • AGENTS: 8 ACTIVE
          </p>
        </div>

        {/* Quick Action Triggers */}
        <div className="flex items-center gap-3 shrink-0">
          <Button
            variant="secondary"
            size="sm"
            onClick={toggleCommandK}
            leftIcon={<Search className="w-3.5 h-3.5 text-cyber-cyan" />}
          >
            Spotlight (⌘K)
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={() => alert('Phase 2: Launching Ephemeral DevBox...')}
            leftIcon={<Terminal className="w-3.5 h-3.5" />}
          >
            Provision DevBox
          </Button>
        </div>
      </div>

      {/* KPI Stats Metrics Grid */}
      <section aria-label="System Metrics Summary">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {isLoading
            ? Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-32 w-full" />
              ))
            : systemMetrics.map((metric) => (
                <StatsCard key={metric.id} metric={metric} />
              ))}
        </div>
      </section>

      {/* Main Grid: Activity Feed & Service Mesh Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Activity & Microservices */}
        <div className="lg:col-span-2 space-y-6">
          <Card interactive={false} className="p-5 space-y-5">
            {/* Section Header & Tab Switcher */}
            <div className="flex flex-wrap items-center justify-between border-b border-white/10 pb-4 gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('activity')}
                  className={`text-xs font-mono font-bold px-3.5 py-1.5 rounded-xl transition-all focus-visible:ring-2 focus-visible:ring-cyber-cyan outline-none ${
                    activeTab === 'activity'
                      ? 'bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/30 shadow-glow-cyan'
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  Developer Activity Stream
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('services')}
                  className={`text-xs font-mono font-bold px-3.5 py-1.5 rounded-xl transition-all focus-visible:ring-2 focus-visible:ring-cyber-cyan outline-none ${
                    activeTab === 'services'
                      ? 'bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/30 shadow-glow-cyan'
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  Microservice Mesh Status
                </button>
              </div>

              <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest">
                REALTIME TELEMETRY
              </span>
            </div>

            {/* Tab 1: Activity Logs */}
            {activeTab === 'activity' && (
              <div className="space-y-3">
                {isLoading ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))
                ) : activityLogs.length > 0 ? (
                  activityLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-xl bg-void-900/80 border border-white/5 hover:border-cyber-cyan/30 transition-all gap-2"
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={log.user.avatar}
                          alt={log.user.name}
                          className="w-9 h-9 rounded-lg object-cover border border-white/10 shrink-0"
                        />
                        <div>
                          <div className="text-xs font-semibold text-white">
                            {log.user.name}{' '}
                            <span className="text-[10px] text-slate-500 font-mono font-normal">
                              • {log.user.role}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 mt-0.5 leading-snug">{log.action}</p>
                        </div>
                      </div>

                      <div className="sm:text-right shrink-0">
                        <Badge
                          size="sm"
                          variant={
                            log.status === 'completed'
                              ? 'healthy'
                              : log.status === 'running'
                              ? 'active'
                              : 'warning'
                          }
                        >
                          {log.timestamp}
                        </Badge>
                      </div>
                    </div>
                  ))
                ) : (
                  <EmptyState
                    icon={Activity}
                    title="No recent developer activity"
                    description="No actions recorded in the telemetry log for this period."
                  />
                )}
              </div>
            )}

            {/* Tab 2: Service Health Mesh */}
            {activeTab === 'services' && (
              <div className="space-y-3">
                {serviceHealthList.map((srv) => (
                  <div
                    key={srv.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-xl bg-void-900/80 border border-white/5 hover:border-cyber-cyan/30 transition-all gap-2"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-void-850 text-cyber-cyan border border-white/10 shrink-0">
                        <Activity className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-white font-mono">
                          {srv.name}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          Category: {srv.category} • Latency: {srv.latency}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 font-mono text-xs shrink-0">
                      <span className="text-slate-400">{srv.requestsPerSec.toLocaleString()} req/s</span>
                      <Badge
                        size="sm"
                        variant={srv.status === 'healthy' ? 'healthy' : 'warning'}
                      >
                        {srv.uptime}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right Col: OS Control Panel & Quick Commands */}
        <div className="space-y-6">
          <Card interactive={false} className="p-5 space-y-4">
            <h2 className="text-xs font-bold font-mono text-white tracking-widest uppercase flex items-center gap-2">
              <Zap className="w-4 h-4 text-cyber-cyan" />
              <span>OS Command Triggers</span>
            </h2>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => alert('System Diagnostic: All 42 microservices responding within SLAs.')}
                className="w-full text-left p-3 rounded-xl bg-void-900 border border-white/5 hover:border-cyber-cyan/30 hover:bg-void-850 transition-all flex items-center justify-between text-xs focus-visible:ring-2 focus-visible:ring-cyber-cyan outline-none"
              >
                <div className="flex items-center gap-2 text-slate-200 font-medium">
                  <RefreshCw className="w-4 h-4 text-cyber-cyan shrink-0" />
                  <span>Run Service Diagnostic</span>
                </div>
                <span className="text-[10px] font-mono text-slate-500">Instant</span>
              </button>

              <button
                type="button"
                onClick={() => alert('Phase 2: Security Vulnerability Scanner launched.')}
                className="w-full text-left p-3 rounded-xl bg-void-900 border border-white/5 hover:border-cyber-cyan/30 hover:bg-void-850 transition-all flex items-center justify-between text-xs focus-visible:ring-2 focus-visible:ring-cyber-cyan outline-none"
              >
                <div className="flex items-center gap-2 text-slate-200 font-medium">
                  <ShieldCheck className="w-4 h-4 text-cyber-emerald shrink-0" />
                  <span>Audit Security Policies</span>
                </div>
                <span className="text-[10px] font-mono text-slate-500">Zero Trust</span>
              </button>

              <button
                type="button"
                onClick={toggleCommandK}
                className="w-full text-left p-3 rounded-xl bg-void-900 border border-white/5 hover:border-cyber-cyan/30 hover:bg-void-850 transition-all flex items-center justify-between text-xs focus-visible:ring-2 focus-visible:ring-cyber-cyan outline-none"
              >
                <div className="flex items-center gap-2 text-slate-200 font-medium">
                  <Sparkles className="w-4 h-4 text-cyber-indigo shrink-0" />
                  <span>Trigger Spotlight Palette</span>
                </div>
                <span className="text-[10px] font-mono text-slate-500">⌘K</span>
              </button>
            </div>
          </Card>

          {/* Quick System Environment Summary */}
          <Card interactive glowColor="indigo" className="p-5 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
              <span>CLOUD SUBSCRIPTION</span>
              <span className="text-cyber-cyan font-bold">ENTERPRISE OS</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed font-sans">
              Workspace <span className="text-white font-semibold font-mono">{currentWorkspace.name}</span> is protected with multi-region zero-trust encryption and automatic failover.
            </p>
            <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-500 font-mono">
              <span>REGION: US-EAST-1</span>
              <span className="text-cyber-emerald font-bold">42 SEATS SYNCED</span>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
