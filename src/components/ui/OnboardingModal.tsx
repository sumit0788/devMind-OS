import React, { useState } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { useOSTheme } from '../../context/ThemeContext';
import { Cpu, Terminal, Command, CheckCircle2 } from 'lucide-react';

export const OnboardingModal: React.FC = () => {
  const { isOnboardingOpen, setIsOnboardingOpen } = useOSTheme();
  const [step, setStep] = useState(0);

  const steps = [
    {
      icon: Cpu,
      title: 'Welcome to DevMind OS',
      subtitle: 'The Operating System Built Specifically for Software Engineers',
      description:
        'DevMind OS consolidates your development workflow—unifying engineering telemetry, ephemeral workspaces, and intelligence into a single cyber-minimal desktop shell.',
    },
    {
      icon: Command,
      title: 'Keyboard-First OS Navigation',
      subtitle: 'Lightning Fast Access via Spotlight Commands',
      description:
        'Press Ctrl+K (or Cmd+K) anywhere inside the app to trigger the Spotlight Command Palette. Access pages, switch workspaces, and run system diagnostics instantly.',
    },
    {
      icon: Terminal,
      title: 'Ephemeral DevBoxes & Microservice Mesh',
      subtitle: 'High Performance Infrastructure Control',
      description:
        'Monitor service health, distributed traces, and scale cloud dev environments on demand with high-precision resource allocation controls.',
    },
  ];

  const currentStepData = steps[step];
  const IconComponent = currentStepData.icon;

  const handleNext = () => {
    if (step < steps.length - 1) {
      setStep((prev) => prev + 1);
    } else {
      setIsOnboardingOpen(false);
      setStep(0);
    }
  };

  return (
    <Modal isOpen={isOnboardingOpen} onClose={() => setIsOnboardingOpen(false)} maxWidth="lg">
      <div className="space-y-6 text-center py-2">
        {/* Step Indicator Badges */}
        <div className="flex items-center justify-center gap-2">
          {steps.map((_, idx) => (
            <div
              key={idx}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                idx === step ? 'w-8 bg-cyber-cyan shadow-glow-cyan' : 'w-2 bg-void-700'
              }`}
            />
          ))}
        </div>

        {/* Icon Emblem */}
        <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-cyber-cyan/20 to-cyber-indigo/20 border border-cyber-cyan/30 flex items-center justify-center shadow-glow-cyan">
          <IconComponent className="w-8 h-8 text-cyber-cyan animate-pulse" />
        </div>

        {/* Content */}
        <div className="space-y-2">
          <h3 className="text-xl font-bold text-white tracking-tight">
            {currentStepData.title}
          </h3>
          <p className="text-xs font-mono text-cyber-cyan uppercase tracking-wider">
            {currentStepData.subtitle}
          </p>
          <p className="text-sm text-slate-300 leading-relaxed max-w-md mx-auto pt-2">
            {currentStepData.description}
          </p>
        </div>

        {/* Action Button */}
        <div className="pt-4 flex items-center justify-between border-t border-white/10">
          <span className="text-xs font-mono text-slate-500">
            Step {step + 1} of {steps.length}
          </span>
          <Button variant="primary" onClick={handleNext} rightIcon={<CheckCircle2 className="w-4 h-4" />}>
            {step === steps.length - 1 ? 'Launch Workspace' : 'Continue'}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
