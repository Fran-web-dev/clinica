import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export type AlertBannerVariant = 'info' | 'success' | 'warning' | 'error';

interface AlertBannerProps {
  variant?: AlertBannerVariant;
  title?: string;
  children: React.ReactNode;
  onClose?: () => void;
  className?: string;
}

const STYLES: Record<
  AlertBannerVariant,
  {
    wrapper: string;
    iconBg: string;
    iconColor: string;
    textColor: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  info: {
    wrapper: 'bg-[#e8f0fe]/70 border-[#d2e3fc]',
    iconBg: 'bg-[#d2e3fc]',
    iconColor: 'text-[#1a73e8]',
    textColor: 'text-[#174ea6]',
    Icon: Info,
  },
  success: {
    wrapper: 'bg-[#e6f4ea]/80 border-[#ceead6]',
    iconBg: 'bg-[#ceead6]',
    iconColor: 'text-[#1e8e3e]',
    textColor: 'text-[#137333]',
    Icon: CheckCircle2,
  },
  warning: {
    wrapper: 'bg-[#fef7e0]/80 border-[#fde293]',
    iconBg: 'bg-[#fde293]/60',
    iconColor: 'text-[#ea8600]',
    textColor: 'text-[#b06000]',
    Icon: AlertTriangle,
  },
  error: {
    wrapper: 'bg-[#fce8e6]/80 border-[#fad2cf]',
    iconBg: 'bg-[#fad2cf]',
    iconColor: 'text-[#d93025]',
    textColor: 'text-[#c5221f]',
    Icon: AlertCircle,
  },
};

export const AlertBanner: React.FC<AlertBannerProps> = ({
  variant = 'info',
  title,
  children,
  onClose,
  className = '',
}) => {
  const cfg = STYLES[variant];
  const IconComp = cfg.Icon;

  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${cfg.wrapper} ${cfg.textColor} ${className}`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${cfg.iconBg} ${cfg.iconColor}`}
        >
          <IconComp className="w-4 h-4" />
        </div>
        <div className="min-w-0 leading-relaxed">
          {title && <strong className="font-semibold mr-1.5">{title}</strong>}
          <span>{children}</span>
        </div>
      </div>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="rounded-full p-1 hover:bg-black/5 transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
