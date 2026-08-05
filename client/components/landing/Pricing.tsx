import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Check, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const Pricing: React.FC = () => {
  const [isAnnual, setIsAnnual] = useState(true);
  const navigate = useNavigate();

  const plans = [
    {
      name: 'Developer',
      priceMonthly: '$29',
      priceAnnual: '$19',
      description: 'Ideal for independent developers and open-source architects.',
      features: [
        'Single User Workspace',
        'Up to 4 Ephemeral DevBoxes',
        'Basic Service Mesh Telemetry',
        'Standard Spotlight Command Palette',
      ],
      cta: 'Start Free Trial',
      highlighted: false,
    },
    {
      name: 'Team Pro',
      priceMonthly: '$99',
      priceAnnual: '$79',
      description: 'Engineered for high-velocity engineering squads and scale-ups.',
      features: [
        'Up to 25 Team Members',
        '32 Ephemeral Cloud DevBoxes',
        'Autonomous Swarm Orchestration',
        'Distributed Tracing & Incident Queue',
        'Semantic Code Graph Blast Radius',
      ],
      cta: 'Boot Team Workspace',
      highlighted: true,
    },
    {
      name: 'Enterprise OS',
      priceMonthly: 'Custom',
      priceAnnual: 'Custom',
      description: 'For mission-critical enterprise platforms requiring custom SLAs and dedicated infrastructure.',
      features: [
        'Unlimited Seats & Workspaces',
        'Dedicated GPU Accelerators (NVIDIA H100)',
        'Custom SAML SSO & RBAC Policy Engine',
        '24/7 Dedicated SRE Support',
        '99.999% SLA Uptime Guarantee',
      ],
      cta: 'Contact Enterprise Sales',
      highlighted: false,
    },
  ];

  return (
    <section id="pricing" className="py-16 max-w-7xl mx-auto px-4 space-y-12">
      <div className="text-center space-y-4">
        <span className="text-xs font-mono text-cyber-cyan uppercase tracking-widest">
          Transparent Enterprise Pricing
        </span>
        <h2 className="text-3xl font-bold tracking-tight text-white font-mono">
          Pick Your Engineering Plan
        </h2>
        <p className="text-sm text-slate-400 max-w-lg mx-auto">
          Scale your engineering infrastructure with predictable monthly or annual billing.
        </p>

        {/* Annual / Monthly Billing Switch */}
        <div className="flex items-center justify-center gap-3 pt-2">
          <span className={`text-xs font-medium ${!isAnnual ? 'text-white' : 'text-slate-500'}`}>
            Monthly Billing
          </span>
          <button
            onClick={() => setIsAnnual(!isAnnual)}
            className="w-12 h-6 rounded-full bg-void-900 border border-white/10 p-1 flex items-center transition-colors relative"
          >
            <div
              className={`w-4 h-4 rounded-full bg-cyber-cyan shadow-glow-cyan transition-transform ${
                isAnnual ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </button>
          <span className={`text-xs font-medium ${isAnnual ? 'text-white' : 'text-slate-500'}`}>
            Annual Billing <span className="text-cyber-emerald font-mono text-[10px] bg-cyber-emerald/10 px-1.5 py-0.5 rounded border border-cyber-emerald/20">SAVE 20%</span>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {plans.map((plan, idx) => (
          <Card
            key={idx}
            glowColor={plan.highlighted ? 'cyan' : 'indigo'}
            className={`p-6 flex flex-col justify-between space-y-6 ${
              plan.highlighted ? 'border-cyber-cyan/50 bg-void-850/90 shadow-glow-cyan' : ''
            }`}
          >
            <div className="space-y-4">
              {plan.highlighted && (
                <span className="inline-block text-[10px] font-mono font-bold uppercase text-void-950 bg-cyber-cyan px-2.5 py-1 rounded-full shadow-glow-cyan">
                  MOST POPULAR
                </span>
              )}
              <h3 className="text-xl font-bold text-white font-mono">{plan.name}</h3>
              <div className="flex items-baseline gap-1">
                <span className="text-4xl font-extrabold text-white font-mono">
                  {isAnnual ? plan.priceAnnual : plan.priceMonthly}
                </span>
                {plan.priceMonthly !== 'Custom' && (
                  <span className="text-xs text-slate-400 font-mono">/ user / mo</span>
                )}
              </div>
              <p className="text-xs text-slate-400 leading-relaxed font-sans">{plan.description}</p>

              <div className="space-y-2 pt-4 border-t border-white/10">
                {plan.features.map((feat, fIdx) => (
                  <div key={fIdx} className="flex items-center gap-2 text-xs text-slate-300">
                    <Check className="w-4 h-4 text-cyber-cyan shrink-0" />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </div>

            <Button
              variant={plan.highlighted ? 'primary' : 'secondary'}
              size="md"
              className="w-full"
              onClick={() => navigate('/signup')}
              rightIcon={<Sparkles className="w-4 h-4" />}
            >
              {plan.cta}
            </Button>
          </Card>
        ))}
      </div>
    </section>
  );
};
