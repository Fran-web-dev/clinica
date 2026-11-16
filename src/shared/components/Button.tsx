import { type ButtonHTMLAttributes, type ReactNode } from 'react';
import { clsx } from 'clsx';
import { Loader2 } from 'lucide-react';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  children: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#1a73e8] text-white hover:bg-[#1557b0] active:bg-[#174ea6] focus:ring-[#1a73e8]/30 disabled:bg-[#e8eaed] disabled:text-[#9aa0a6] border border-transparent shadow-2xs',
  secondary:
    'bg-white text-[#1a73e8] border border-[#dadce0] hover:bg-[#f8faff] hover:border-[#d2e3fc] focus:ring-[#1a73e8]/20 disabled:opacity-50',
  danger:
    'bg-[#d93025] text-white hover:bg-[#b3261e] focus:ring-[#d93025]/30 disabled:bg-[#fce8e6] disabled:text-[#9aa0a6] border border-transparent',
  ghost:
    'bg-transparent text-[#5f6368] hover:bg-[#f1f3f4] hover:text-[#202124] focus:ring-[#dadce0] disabled:opacity-50',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'px-3.5 py-1.5 text-xs gap-1.5',
  md: 'px-4 py-2 text-xs gap-1.5',
  lg: 'px-6 py-2.5 text-sm gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  disabled,
  children,
  className,
  ...rest
}: ButtonProps) {
  return (
    <button
      disabled={disabled || isLoading}
      className={clsx(
        'inline-flex items-center justify-center font-medium rounded-full transition-all',
        'focus:outline-none focus:ring-2',
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...rest}
    >
      {isLoading ? (
        <Loader2 size={14} className="animate-spin" />
      ) : (
        leftIcon && <span className="shrink-0">{leftIcon}</span>
      )}
      {children}
      {rightIcon && !isLoading && <span className="shrink-0">{rightIcon}</span>}
    </button>
  );
}
