import React from 'react';
import { Loader2 } from 'lucide-react';
import { triggerHaptic } from '@/utils/haptics';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  loading?: boolean;
  haptic?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  className = '',
  variant = 'primary',
  size = 'md',
  loading = false,
  haptic = true,
  disabled,
  onClick,
  ...props
}) => {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none select-none';

  const variants: Record<string, string> = {
    primary:
      'bg-gradient-to-r from-rose-500 to-rose-400 text-white hover:from-rose-600 hover:to-rose-500 shadow-soft',
    secondary:
      'bg-rose-50/70 text-rose-700 border border-rose-100 dark:bg-[#1c221f] dark:text-slate-200 dark:border-[#2a312d] hover:bg-rose-100',
    soft: 'bg-rose-50 text-rose-600 border border-rose-100 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/20 hover:bg-rose-100',
    ghost: 'bg-transparent text-slate-600 dark:text-slate-300 hover:bg-[#f5f6f4] dark:hover:bg-[#1c221f]',
    danger: 'bg-red-500 text-white hover:bg-red-600',
  };

  const sizes: Record<string, string> = {
    sm: 'h-9 px-3.5 text-xs rounded-xl',
    md: 'h-10 px-4 text-sm rounded-xl',
    lg: 'h-12 px-5 text-sm rounded-2xl',
    icon: 'h-9 w-9 rounded-xl',
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (haptic) triggerHaptic('light');
    onClick?.(e);
  };

  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || loading}
      onClick={handleClick}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
};
