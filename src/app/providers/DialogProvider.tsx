import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, Trash2, X } from 'lucide-react';

export type DialogVariant = 'danger' | 'info' | 'success' | 'warning';

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: DialogVariant;
}

export interface AlertOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  variant?: DialogVariant;
}

interface ActiveDialog {
  type: 'confirm' | 'alert';
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  variant: DialogVariant;
  resolve: (result: boolean) => void;
}

interface DialogContextValue {
  confirm: (options: ConfirmOptions | string) => Promise<boolean>;
  showAlert: (options: AlertOptions | string) => Promise<void>;
}

const DialogContext = createContext<DialogContextValue | null>(null);

export const DialogProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [dialog, setDialog] = useState<ActiveDialog | null>(null);

  const confirm = useCallback((options: ConfirmOptions | string): Promise<boolean> => {
    const opts: ConfirmOptions =
      typeof options === 'string' ? { message: options } : options;
    return new Promise<boolean>((resolve) => {
      setDialog({
        type: 'confirm',
        title: opts.title || 'Confirmar acción',
        message: opts.message,
        confirmLabel: opts.confirmLabel || 'Eliminar',
        cancelLabel: opts.cancelLabel || 'Cancelar',
        variant: opts.variant || 'danger',
        resolve,
      });
    });
  }, []);

  const showAlert = useCallback((options: AlertOptions | string): Promise<void> => {
    const opts: AlertOptions =
      typeof options === 'string' ? { message: options } : options;
    return new Promise<void>((resolve) => {
      setDialog({
        type: 'alert',
        title: opts.title || 'Aviso del sistema',
        message: opts.message,
        confirmLabel: opts.confirmLabel || 'Entendido',
        cancelLabel: '',
        variant: opts.variant || 'info',
        resolve: () => resolve(),
      });
    });
  }, []);

  const handleClose = (accepted: boolean) => {
    if (!dialog) return;
    const current = dialog;
    setDialog(null);
    current.resolve(accepted);
  };

  const renderIcon = (variant: DialogVariant) => {
    switch (variant) {
      case 'danger':
        return (
          <div className="w-11 h-11 rounded-full bg-[#fce8e6] text-[#d93025] flex items-center justify-center shrink-0">
            <Trash2 className="w-5 h-5" />
          </div>
        );
      case 'warning':
        return (
          <div className="w-11 h-11 rounded-full bg-[#fef7e0] text-[#ea8600] flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
        );
      case 'success':
        return (
          <div className="w-11 h-11 rounded-full bg-[#e6f4ea] text-[#1e8e3e] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        );
      default:
        return (
          <div className="w-11 h-11 rounded-full bg-[#e8f0fe] text-[#1a73e8] flex items-center justify-center shrink-0">
            <Info className="w-5 h-5" />
          </div>
        );
    }
  };

  return (
    <DialogContext.Provider value={{ confirm, showAlert }}>
      {children}

      {dialog && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px] no-print print:hidden"
          onClick={() => handleClose(false)}
        >
          <div
            className="w-full max-w-md rounded-[28px] bg-white p-6 shadow-2xl border border-[#dadce0] animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5">
                {renderIcon(dialog.variant)}
                <div>
                  <h3 className="text-base font-medium text-[#202124] leading-snug">
                    {dialog.title}
                  </h3>
                  <span className="text-[11px] font-medium text-[#5f6368]">
                    SACIPELAC · ApliOcon
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleClose(false)}
                className="rounded-full p-1.5 text-[#5f6368] hover:bg-[#f1f3f4] transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-4 text-sm text-[#444746] leading-relaxed pl-[58px]">
              {dialog.message}
            </p>

            <div className="mt-6 flex items-center justify-end gap-2">
              {dialog.type === 'confirm' && (
                <button
                  type="button"
                  onClick={() => handleClose(false)}
                  className="rounded-full px-5 py-2 text-xs font-medium text-[#1a73e8] hover:bg-[#e8f0fe]/60 transition-colors cursor-pointer"
                >
                  {dialog.cancelLabel}
                </button>
              )}
              <button
                type="button"
                autoFocus
                onClick={() => handleClose(true)}
                className={`rounded-full px-5 py-2 text-xs font-medium text-white shadow-2xs transition-colors cursor-pointer ${
                  dialog.variant === 'danger'
                    ? 'bg-[#d93025] hover:bg-[#b3261e]'
                    : 'bg-[#1a73e8] hover:bg-[#1557b0]'
                }`}
              >
                {dialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </DialogContext.Provider>
  );
};

export function useDialog(): DialogContextValue {
  const ctx = useContext(DialogContext);
  if (!ctx) {
    throw new Error('useDialog debe utilizarse dentro de un DialogProvider');
  }
  return ctx;
}
