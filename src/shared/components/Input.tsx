import { forwardRef, type InputHTMLAttributes } from 'react';
import { clsx } from 'clsx';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, id, className, ...rest },
  ref
) {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="text-xs font-medium text-[#444746]"
        >
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={inputId}
        className={clsx(
          'w-full px-3.5 py-2 text-sm border rounded-lg bg-white text-[#202124] transition-colors',
          'placeholder:text-[#80868b] focus:outline-none focus:ring-2 focus:ring-[#1a73e8]/20 focus:border-[#1a73e8]',
          'disabled:bg-[#f1f3f4] disabled:text-[#80868b]',
          error
            ? 'border-[#d93025] focus:ring-[#d93025]/20 focus:border-[#d93025]'
            : 'border-[#dadce0] hover:border-[#80868b]',
          className
        )}
        {...rest}
      />
      {error && <p className="text-xs text-[#d93025]">{error}</p>}
      {hint && !error && <p className="text-xs text-[#5f6368]">{hint}</p>}
    </div>
  );
});
