import React from 'react';
import { clsx } from 'clsx';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      className,
      disabled,
      type = 'button',
      ...props
    },
    ref
  ) => {
    const baseStyles =
      'relative inline-flex items-center justify-center font-medium transition-all duration-200 rounded-xl select-none disabled:opacity-50 disabled:cursor-not-allowed outline-none focus-visible:ring-2 focus-visible:ring-cyber-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-void-950 active:scale-[0.98]';

    const variants = {
      primary:
        'bg-gradient-to-r from-cyber-cyan via-cyber-cyan-glow to-cyber-indigo text-void-950 font-semibold shadow-glow-cyan hover:shadow-glow-indigo hover:brightness-110',
      secondary:
        'bg-void-850/80 text-slate-200 border border-white/10 hover:border-cyber-cyan/40 hover:bg-void-800 hover:text-white',
      outline:
        'bg-transparent text-cyber-cyan border border-cyber-cyan/40 hover:bg-cyber-cyan/10 hover:border-cyber-cyan',
      ghost:
        'bg-transparent text-slate-400 hover:text-white hover:bg-white/5',
      danger:
        'bg-cyber-rose/20 text-cyber-rose border border-cyber-rose/30 hover:bg-cyber-rose/30 hover:shadow-glow-rose',
    };

    const sizes = {
      sm: 'text-xs min-h-[36px] px-3 py-1.5 gap-1.5',
      md: 'text-sm min-h-[42px] px-4 py-2 gap-2',
      lg: 'text-base min-h-[48px] px-6 py-3 gap-2.5 font-semibold',
    };

    return (
      <button
        ref={ref}
        type={type}
        className={clsx(baseStyles, variants[variant], sizes[size], className)}
        disabled={disabled || isLoading}
        aria-disabled={disabled || isLoading}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 animate-spin text-current shrink-0" aria-hidden="true" />
        ) : (
          leftIcon && <span className="shrink-0">{leftIcon}</span>
        )}
        <span>{children}</span>
        {!isLoading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
      </button>
    );
  }
);

Button.displayName = 'Button';
