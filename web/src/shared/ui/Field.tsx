import { forwardRef, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/shared/lib/cn';

const control =
  'w-full rounded-2xl bg-surface-2 px-4 text-[15px] text-fg placeholder:text-muted outline-none ring-accent transition focus:ring-2 aria-invalid:ring-2 aria-invalid:ring-flame-to';

export function Field({ label, error, children, className }: { label?: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('flex flex-col gap-1.5', className)}>
      {label && <span className="text-[13px] font-medium text-muted">{label}</span>}
      {children}
      {error && <span className="text-[13px] text-flame-to">{error}</span>}
    </label>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...props },
  ref,
) {
  return <input ref={ref} className={cn(control, 'h-11', className)} {...props} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea(
  { className, ...props },
  ref,
) {
  return <textarea ref={ref} className={cn(control, 'min-h-28 max-h-80 resize-none py-3 leading-relaxed [field-sizing:content]', className)} {...props} />;
});
