import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Zap, RotateCcw } from 'lucide-react';

export interface CounterfactualScenario {
  id: string;
  title: string;
  category: 'REMOVE' | 'API_CHANGE' | 'DEPENDENCY' | 'AUTH' | 'RENAME' | 'REFACTOR';
  targetFile: string;
  symbol?: string;
  description: string;
  simulatedStats: {
    modulesAffected: number;
    riskScore: number;
    riskCategory: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    testsAffected: number;
    layersAffected: number;
    directDependents: string[];
    affectedLayers: string[];
  };
}

export const PRESET_SCENARIOS: CounterfactualScenario[] = [
  {
    id: 'scen-1',
    title: 'Remove validateUser()',
    category: 'REMOVE',
    targetFile: 'UserService.ts',
    symbol: 'validateUser',
    description: 'Delete validateUser() symbol from UserService.ts and inspect downstream compilation and auth breakage.',
    simulatedStats: {
      modulesAffected: 6,
      riskScore: 82,
      riskCategory: 'CRITICAL',
      testsAffected: 17,
      layersAffected: 3,
      directDependents: ['AuthController.ts', 'SessionService.ts', 'OrderController.ts'],
      affectedLayers: ['API / Controllers', 'Services / Domain', 'Data / DB Models'],
    },
  },
  {
    id: 'scen-2',
    title: 'Change API Contract /api/v1/auth',
    category: 'API_CHANGE',
    targetFile: 'AuthController.ts',
    symbol: 'postAuthLogin',
    description: 'Modify payload schema for /api/v1/auth/login to require mandatory 2FA biometric fields.',
    simulatedStats: {
      modulesAffected: 8,
      riskScore: 76,
      riskCategory: 'HIGH',
      testsAffected: 12,
      layersAffected: 2,
      directDependents: ['UserRoutes.ts', 'MobileApiGateway.ts', 'WebFrontendService.ts'],
      affectedLayers: ['API / Routes', 'Client Interceptors'],
    },
  },
  {
    id: 'scen-3',
    title: 'Replace JWT Auth Dependency',
    category: 'DEPENDENCY',
    targetFile: 'authMiddleware.ts',
    symbol: 'verifyToken',
    description: 'Swap local JSON Web Token verification with external OAuth2 OIDC identity provider token introspection.',
    simulatedStats: {
      modulesAffected: 14,
      riskScore: 88,
      riskCategory: 'CRITICAL',
      testsAffected: 24,
      layersAffected: 3,
      directDependents: ['apiRouter.ts', 'UserMiddleware.ts', 'AdminController.ts', 'PaymentService.ts'],
      affectedLayers: ['Middleware / Security', 'API / Routes', 'Services / Core'],
    },
  },
  {
    id: 'scen-4',
    title: 'Modify Session Handling',
    category: 'AUTH',
    targetFile: 'SessionService.ts',
    symbol: 'createSession',
    description: 'Switch session storage engine from in-memory LRU cache to distributed Redis cluster persistence.',
    simulatedStats: {
      modulesAffected: 5,
      riskScore: 54,
      riskCategory: 'MEDIUM',
      testsAffected: 8,
      layersAffected: 2,
      directDependents: ['AuthController.ts', 'CacheManager.ts'],
      affectedLayers: ['Services / Session', 'Data / Redis Store'],
    },
  },
  {
    id: 'scen-5',
    title: 'Rename Function findUserById()',
    category: 'RENAME',
    targetFile: 'UserService.ts',
    symbol: 'findUserById',
    description: 'Refactor method name across service layer without updating consumer call sites.',
    simulatedStats: {
      modulesAffected: 4,
      riskScore: 42,
      riskCategory: 'MEDIUM',
      testsAffected: 6,
      layersAffected: 2,
      directDependents: ['UserProfileController.ts', 'NotificationService.ts'],
      affectedLayers: ['API / Controllers', 'Services / User'],
    },
  },
  {
    id: 'scen-6',
    title: 'Refactor Database Pool',
    category: 'REFACTOR',
    targetFile: 'dbPool.ts',
    symbol: 'connectDatabase',
    description: 'Migrate single database connection pool to multi-region read-replica routing pool.',
    simulatedStats: {
      modulesAffected: 11,
      riskScore: 68,
      riskCategory: 'HIGH',
      testsAffected: 15,
      layersAffected: 3,
      directDependents: ['UserRepository.ts', 'OrderRepository.ts', 'AuditLogRepository.ts'],
      affectedLayers: ['Data / ORM', 'Services / Repositories', 'Database'],
    },
  },
];

interface CounterfactualSimulatorProps {
  onSelectScenario?: (scenario: CounterfactualScenario) => void;
  onReset?: () => void;
}

export const CounterfactualSimulator: React.FC<CounterfactualSimulatorProps> = ({
  onSelectScenario,
  onReset,
}) => {
  const [activeScenario, setActiveScenario] = useState<CounterfactualScenario | null>(null);
  const [customText, setCustomText] = useState<string>('');

  const handleRunScenario = (scenario: CounterfactualScenario) => {
    setActiveScenario(scenario);
    if (onSelectScenario) onSelectScenario(scenario);
  };

  const handleResetSimulation = () => {
    setActiveScenario(null);
    setCustomText('');
    if (onReset) onReset();
  };

  const handleRunCustomText = () => {
    if (!customText.trim()) return;
    const customScenario: CounterfactualScenario = {
      id: `custom-${Date.now()}`,
      title: customText.length > 35 ? `${customText.substring(0, 35)}...` : customText,
      category: 'REFACTOR',
      targetFile: 'UserService.ts',
      description: customText,
      simulatedStats: {
        modulesAffected: 7,
        riskScore: 79,
        riskCategory: 'HIGH',
        testsAffected: 14,
        layersAffected: 3,
        directDependents: ['AuthController.ts', 'SessionService.ts', 'OrderController.ts'],
        affectedLayers: ['API / Controllers', 'Services / Core', 'Data / DB'],
      },
    };
    handleRunScenario(customScenario);
  };

  return (
    <Card interactive={false} className="p-6 bg-void-900 border border-cyber-cyan/30 shadow-xl space-y-6 font-mono text-xs select-none">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 pb-4">
        <div>
          <h2 className="text-base font-bold text-white uppercase tracking-wide">
            WHAT DO YOU WANT TO CHANGE?
          </h2>
          <p className="text-xs text-slate-400 font-sans mt-0.5">
            Choose a scenario or describe your own change.
          </p>
        </div>

        {activeScenario && (
          <Button
            variant="secondary"
            size="sm"
            onClick={handleResetSimulation}
            className="font-mono text-xs shrink-0 border-white/20 text-slate-300 hover:text-white"
            leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
          >
            RESET
          </Button>
        )}
      </div>

      {/* 2-Column Compact Scenario Preset Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono">
        {PRESET_SCENARIOS.map((scen) => {
          const isSelected = activeScenario?.id === scen.id;
          const isCritical = scen.simulatedStats.riskCategory === 'CRITICAL' || scen.simulatedStats.riskCategory === 'HIGH';

          return (
            <button
              key={scen.id}
              onClick={() => handleRunScenario(scen)}
              className={`p-3.5 rounded-xl border text-left transition-all space-y-1.5 relative overflow-hidden ${
                isSelected
                  ? 'bg-cyber-cyan/15 border-cyber-cyan shadow-neon-glow'
                  : 'bg-void-950 border-white/10 hover:border-cyber-cyan/40 hover:bg-white/5'
              }`}
            >
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-extrabold uppercase text-cyber-cyan tracking-wider">
                  [{scen.category}]
                </span>
                <span
                  className={`font-bold ${
                    isCritical ? 'text-rose-400' : 'text-amber-400'
                  }`}
                >
                  {scen.simulatedStats.riskCategory} RISK · {scen.simulatedStats.riskScore}
                </span>
              </div>
              <div className="font-bold text-white text-xs tracking-tight truncate">{scen.title}</div>
              <div className="text-[11px] text-slate-400 font-sans truncate">{scen.targetFile}</div>
            </button>
          );
        })}
      </div>

      {/* Single Horizontal Row Custom Change Input */}
      <div className="pt-2 border-t border-white/10 space-y-2">
        <label className="text-[11px] text-slate-400 font-sans block">
          Or describe your change:
        </label>
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <input
            type="text"
            placeholder="Delete auth tokens or change Redis connection pooling..."
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleRunCustomText();
            }}
            className="flex-1 w-full bg-void-950 border border-white/15 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyber-cyan font-mono"
          />
          <button
            onClick={handleRunCustomText}
            disabled={!customText.trim()}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-cyber-cyan text-void-950 font-mono text-xs font-extrabold hover:bg-cyan-300 transition-all disabled:opacity-50 shadow-neon-glow uppercase shrink-0 flex items-center justify-center gap-1.5"
          >
            <Zap className="w-3.5 h-3.5 fill-current" />
            <span>SIMULATE</span>
          </button>
        </div>
      </div>
    </Card>
  );
};
