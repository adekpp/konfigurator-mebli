import { useId, useState } from 'react';
import { formatNumber, pl } from '@/i18n/pl';
import { cn } from '@/ui/lib/utils';

export const fieldClass =
  'min-h-9 w-full min-w-0 rounded-md border border-input bg-card px-2.5 text-sm focus-visible:outline-2';

interface NumberFieldProps {
  label: string;
  value: number | null;
  min: number;
  max: number;
  step?: 1 | 'any';
  unitLabel?: string;
  onCommit: (value: number) => void;
  onClear?: () => void;
}

export function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  unitLabel = pl.configuration.mm,
  onCommit,
  onClear,
}: NumberFieldProps) {
  const id = useId();
  const [edit, setEdit] = useState<{ base: number | null; text: string; invalid: boolean } | null>(null);
  const draft = edit?.base === value ? edit : null;
  const text = draft?.text ?? (value === null ? '' : String(value));

  function commit(input: HTMLInputElement) {
    if (text === '' && onClear && !input.validity.badInput) {
      if (value !== null) onClear();
      setEdit(null);
      return;
    }
    const next = input.valueAsNumber;
    if (!input.validity.valid || !Number.isFinite(next)) {
      setEdit({ base: value, text, invalid: true });
      return;
    }
    if (next !== value) onCommit(next);
    setEdit(null);
  }

  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="font-medium text-sm">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="number"
          inputMode={step === 1 ? 'numeric' : 'decimal'}
          min={min}
          max={max}
          step={step}
          value={text}
          required={!onClear}
          aria-invalid={draft?.invalid || undefined}
          aria-describedby={draft?.invalid ? `${id}-error` : undefined}
          className={cn(fieldClass, 'tabular-nums', draft?.invalid && 'border-destructive')}
          onChange={(event) => setEdit({ base: value, text: event.currentTarget.value, invalid: false })}
          onBlur={(event) => commit(event.currentTarget)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              commit(event.currentTarget);
            }
            if (event.key === 'Escape') setEdit(null);
          }}
        />
        {unitLabel && <span className="shrink-0 text-muted-foreground text-xs">{unitLabel}</span>}
      </div>
      {draft?.invalid && (
        <p id={`${id}-error`} className="text-destructive text-xs" role="alert">
          {unitLabel
            ? pl.configuration.numberRange(min, max, step === 1)
            : `Wpisz udział od ${formatNumber(min, 3)} do ${formatNumber(max)}.`}
        </p>
      )}
    </div>
  );
}
