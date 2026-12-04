import { type FormEvent, useId, useState } from 'react';
import type { Catalog } from '@/core/catalog/types';
import type { EditCommand } from '@/core/edit/commands';
import { type CuttingServiceProfile, CuttingServiceProfileSchema, type Precision } from '@/core/model/cuttingService';
import { cutListCopy as copy } from '@/i18n/cutList';
import { formatNumber, pl } from '@/i18n/pl';
import { Button } from '@/ui/components/ui/button';
import { cn } from '@/ui/lib/utils';
import { fieldClass } from './NumberField';

interface CuttingServiceFormProps {
  readonly profile: CuttingServiceProfile;
  readonly catalog: Catalog;
  readonly onApply: (command: Extract<EditCommand, { type: 'setCuttingService' }>) => void;
}

function numbers(profile: CuttingServiceProfile) {
  return {
    sheetL: profile.sheet.l,
    sheetW: profile.sheet.w,
    kerf: profile.kerf,
    trim: profile.trim,
    minLong: profile.minPart.long,
    minShort: profile.minPart.short,
    tolerance: profile.tolerance,
  };
}

type Field = keyof ReturnType<typeof numbers>;
type Fields = Record<Field, string>;

const FIELDS = ['sheetL', 'sheetW', 'kerf', 'trim', 'minLong', 'minShort', 'tolerance'] as const;
const LIMITS = {
  sheetL: [Number.MIN_VALUE, Infinity],
  sheetW: [Number.MIN_VALUE, Infinity],
  kerf: [0, 10],
  trim: [0, 50],
  minLong: [Number.MIN_VALUE, Infinity],
  minShort: [Number.MIN_VALUE, Infinity],
  tolerance: [0, 5],
} as const satisfies Record<Field, readonly [number, number]>;

function fieldsFor(profile: CuttingServiceProfile): Fields {
  const values = numbers(profile);
  return Object.fromEntries(FIELDS.map((key) => [key, String(values[key]).replace('.', ',')])) as Fields;
}

function parseField(value: string): number {
  const normalized = value.trim().replace(',', '.');
  return /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(normalized) ? Number(normalized) : Number.NaN;
}

export function CuttingServiceForm(props: CuttingServiceFormProps) {
  // Cofnięcie lub zmiana projektu przywraca pola z profilu przechowywanego w modelu.
  return <CuttingServiceDraft key={JSON.stringify(props.profile)} {...props} />;
}

function CuttingServiceDraft({ profile, catalog, onApply }: CuttingServiceFormProps) {
  const id = useId();
  const [base, setBase] = useState(profile);
  const [fields, setFields] = useState(() => fieldsFor(profile));
  const [precision, setPrecision] = useState<Precision>(profile.precision);
  const [grooveService, setGrooveService] = useState(profile.services.groove);
  const [cups, setCups] = useState(profile.services.cups);
  const [cupB, setCupB] = useState(String(profile.services.cupB ?? ''));
  const [invalid, setInvalid] = useState<readonly Field[]>([]);
  const [error, setError] = useState('');

  function loadPreset(id: string) {
    const preset = catalog.cuttingService(id)?.profile;
    if (!preset) return;
    setBase(preset);
    setFields(fieldsFor(preset));
    setPrecision(preset.precision);
    setGrooveService(preset.services.groove);
    setCups(preset.services.cups);
    setCupB(String(preset.services.cupB ?? ''));
    setInvalid([]);
    setError('');
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(FIELDS.map((key) => [key, parseField(fields[key])])) as Record<Field, number>;
    const invalidFields = FIELDS.filter((key) => {
      const [min, max] = LIMITS[key];
      const value = values[key];
      return !Number.isFinite(value) || value < min || value > max;
    });
    setInvalid(invalidFields);
    if (invalidFields.length) {
      setError(copy.invalidInput);
      const first = event.currentTarget.elements.namedItem(invalidFields[0] ?? '');
      if (first instanceof HTMLInputElement) first.focus();
      return;
    }
    if (values.sheetL <= 2 * values.trim || values.sheetW <= 2 * values.trim) {
      setError(copy.invalidTrim);
      return;
    }
    if (values.minLong < values.minShort) {
      setError(copy.invalidMinPart);
      return;
    }
    const parsed = CuttingServiceProfileSchema.safeParse({
      ...base,
      sheet: { l: values.sheetL, w: values.sheetW },
      kerf: values.kerf,
      trim: values.trim,
      minPart: { long: values.minLong, short: values.minShort },
      tolerance: values.tolerance,
      services: { groove: grooveService, cups, ...(cupB.trim() && { cupB: parseField(cupB) }) },
      precision,
    });
    if (!parsed.success) {
      setError(copy.invalidInput);
      return;
    }
    setError('');
    if (JSON.stringify(parsed.data) !== JSON.stringify(profile))
      onApply({ type: 'setCuttingService', profile: parsed.data });
  }

  function field(key: Field) {
    const isInvalid = invalid.includes(key);
    return (
      <div className="grid min-w-0 gap-1">
        <label className="font-medium text-sm" htmlFor={`${id}-${key}`}>
          {copy[key]}
        </label>
        <div className="flex items-center gap-2">
          <input
            id={`${id}-${key}`}
            name={key}
            type="text"
            inputMode="decimal"
            value={fields[key]}
            required
            aria-invalid={isInvalid || undefined}
            aria-describedby={isInvalid ? `${id}-error` : undefined}
            className={cn(fieldClass, 'tabular-nums', isInvalid && 'border-destructive')}
            onChange={(event) => {
              setFields({ ...fields, [key]: event.currentTarget.value });
              if (isInvalid) setInvalid(invalid.filter((value) => value !== key));
            }}
          />
          <span className="text-muted-foreground text-xs">{pl.configuration.mm}</span>
        </div>
      </div>
    );
  }

  const unchanged =
    base === profile &&
    precision === profile.precision &&
    grooveService === profile.services.groove &&
    cups === profile.services.cups &&
    cupB === String(profile.services.cupB ?? '') &&
    JSON.stringify(fields) === JSON.stringify(fieldsFor(profile));

  return (
    <form className="grid gap-4" aria-label={copy.profileHeading} onSubmit={onSubmit} noValidate>
      <label className="grid gap-1 font-medium text-sm">
        {copy.loadPreset}
        <select className={fieldClass} value="" onChange={(event) => loadPreset(event.currentTarget.value)}>
          <option value="">{copy.choosePreset}</option>
          {catalog.data.cuttingServices.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.name}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="grid min-w-0 gap-3">
        <legend className="mb-2 font-semibold text-sm">{copy.sheet}</legend>
        {field('sheetL')}
        {field('sheetW')}
      </fieldset>
      <fieldset className="grid min-w-0 gap-3 border-t pt-2">
        <legend className="pr-1 font-semibold text-sm">{copy.limits}</legend>
        {field('kerf')}
        {field('trim')}
        <label className="grid gap-1 font-medium text-sm">
          {copy.precision}
          <select
            className={fieldClass}
            value={precision}
            onChange={(event) => {
              const next = Number(event.currentTarget.value);
              if (next === 1 || next === 0.5 || next === 0.1) setPrecision(next);
            }}
          >
            {([1, 0.5, 0.1] as const).map((value) => (
              <option key={value} value={value}>
                {formatNumber(value)} {pl.configuration.mm}
              </option>
            ))}
          </select>
        </label>
        {field('tolerance')}
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={grooveService}
            onChange={(event) => setGrooveService(event.currentTarget.checked)}
          />
          Hurtownia wykonuje wpusty pod plecy
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={cups} onChange={(e) => setCups(e.currentTarget.checked)} />
          Hurtownia wierci puszki zawiasów Ø35
        </label>
        {cups && (
          <label className="grid gap-1 text-sm">
            Stała odległość B od krawędzi do puszki (mm)
            <input
              className={fieldClass}
              inputMode="decimal"
              value={cupB}
              onChange={(e) => setCupB(e.currentTarget.value)}
              placeholder="Według systemu zawiasów"
            />
            <span className="text-muted-foreground text-xs">
              Pozostaw puste, jeśli hurtownia wykonuje odsunięcia podane osobno dla każdego skrzydła.
            </span>
          </label>
        )}
      </fieldset>
      <fieldset className="grid min-w-0 gap-3 border-t pt-2">
        <legend className="pr-1 font-semibold text-sm">{copy.minimum}</legend>
        {field('minLong')}
        {field('minShort')}
      </fieldset>
      {error && (
        <p id={`${id}-error`} className="text-destructive text-sm" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" size="sm" disabled={unchanged}>
        {copy.apply}
      </Button>
    </form>
  );
}
