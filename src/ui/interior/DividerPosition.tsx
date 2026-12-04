import { type Ref, useId, useState } from 'react';
import { formatMm } from '@/i18n/pl';
import { Button } from '@/ui/components/ui/button';
import { fieldClass } from '@/ui/forms/NumberField';
import { parsePosition } from './position';

interface DividerPositionProps {
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly axis: 'x' | 'y';
  readonly inputRef: Ref<HTMLInputElement>;
  readonly onCommit: (value: number) => boolean;
}

export function DividerPosition({ value, min, max, axis, inputRef, onCommit }: DividerPositionProps) {
  const id = useId();
  const [edit, setEdit] = useState<{ value: number; text: string; invalid: boolean } | null>(null);
  const draft = edit?.value === value ? edit : null;
  const text = draft?.text ?? String(Number(value.toFixed(2))).replace('.', ',');
  const invalid = draft?.invalid ?? false;
  const label = axis === 'x' ? 'Oś od lewej (mm)' : 'Oś od dołu (mm)';
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const next = parsePosition(text);
        if (next === undefined || next < min || next > max || !onCommit(next)) {
          setEdit({ value, text, invalid: true });
        } else {
          setEdit(null);
        }
      }}
    >
      <label className="grid gap-1 font-medium text-xs">
        {label}
        <input
          ref={inputRef}
          className={`${fieldClass} max-w-36 tabular-nums`}
          value={text}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? id : undefined}
          onChange={(event) => setEdit({ value, text: event.currentTarget.value, invalid: false })}
        />
      </label>
      <Button type="submit" size="sm" variant="outline">
        Ustaw pozycję
      </Button>
      {invalid && (
        <p id={id} role="alert" className="basis-full text-destructive text-xs">
          Podaj położenie od {formatMm(min, 2)} do {formatMm(max, 2)}.
        </p>
      )}
    </form>
  );
}
