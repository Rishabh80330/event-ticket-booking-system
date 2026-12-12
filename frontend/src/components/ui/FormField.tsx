import type { InputHTMLAttributes } from 'react';

interface FormFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'className'> {
  id: string;
  label: string;
  hint?: string;
  errorId?: string;
  invalid?: boolean;
}

const INPUT_CLASS_NAME =
  'mt-1.5 block w-full rounded-xl border border-[#D5CFE3] bg-white px-3.5 py-2.5 text-sm text-[#171717] placeholder:text-[#666477]/65 transition-colors focus:border-[#6D35D4] focus:outline-2 focus:outline-offset-0 focus:outline-[#6D35D4]/25 aria-[invalid=true]:border-rose-500';

export function FormField({
  id,
  label,
  hint,
  errorId,
  invalid = false,
  ...inputProps
}: FormFieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-[#171717]">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={INPUT_CLASS_NAME}
        {...inputProps}
      />
      {hint && (
        <p id={hintId} className="mt-1.5 text-xs text-[#666477]">
          {hint}
        </p>
      )}
    </div>
  );
}
