import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftElement?: ReactNode;
  rightElement?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, leftElement, rightElement, className, id, ...props }, ref) => {
    const inputId = id ?? props.name;
    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="mb-1.5 block text-xs sm:text-sm font-medium text-[#18231D]"
          >
            {label}
          </label>
        )}
        <div className="relative">
          {leftElement && (
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-[#718078]">
              {leftElement}
            </div>
          )}
          <input
            ref={ref}
            id={inputId}
            className={cn(
              'h-11 w-full rounded-xl border bg-white px-3.5 text-sm text-[#18231D] placeholder:text-[#9AA49D] transition-colors duration-150 focus:outline-none focus:ring-2',
              leftElement && 'pl-10',
              rightElement && 'pr-11',
              error
                ? 'border-[#D65B58] focus:border-[#D65B58] focus:ring-[#D65B58]/20'
                : 'border-[#E3E7DF] focus:border-[#174C38] focus:ring-[#174C38]/20',
              className
            )}
            {...props}
          />
          {rightElement && (
            <div className="absolute inset-y-0 right-0 flex items-center pr-2.5">
              {rightElement}
            </div>
          )}
        </div>
        {error && <p className="mt-1.5 text-xs text-[#D65B58]">{error}</p>}
        {!error && helperText && (
          <p className="mt-1.5 text-xs text-[#718078]">{helperText}</p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
