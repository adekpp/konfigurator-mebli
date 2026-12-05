import {
  AlertCircle,
  AlertTriangle,
  Check,
  ClipboardList,
  DoorClosed,
  FileDown,
  LayoutGrid,
  type LucideIcon,
  Palette,
  Ruler,
  ScanLine,
  Wrench,
} from 'lucide-react';
import { pl, type StepKey } from '@/i18n/pl';
import { cn } from '@/ui/lib/utils';
import type { StepStatus, StepStatuses } from './stepStatuses';

/** Kroki prowadzą, ale nie blokują pozostałych ustawień. */
const GROUPS: ReadonlyArray<{
  label: string;
  columns: string;
  steps: readonly { key: StepKey; icon: LucideIcon }[];
}> = [
  {
    label: 'Projekt',
    columns: 'grid-cols-4',
    steps: [
      { key: 'niche', icon: ScanLine },
      { key: 'dimensions', icon: Ruler },
      { key: 'interior', icon: LayoutGrid },
      { key: 'slidingDoors', icon: DoorClosed },
      { key: 'materials', icon: Palette },
    ],
  },
  {
    label: 'Zamówienie',
    columns: 'grid-cols-3',
    steps: [
      { key: 'hardware', icon: Wrench },
      { key: 'summary', icon: ClipboardList },
      { key: 'export', icon: FileDown },
    ],
  },
];

const INDICATORS: Readonly<Record<StepStatus, { icon: LucideIcon; color: string }>> = {
  done: { icon: Check, color: 'text-emerald-300' },
  warning: { icon: AlertTriangle, color: 'text-amber-300' },
  error: { icon: AlertCircle, color: 'text-rose-300' },
};

interface StepNavProps {
  builtIn?: boolean;
  current: StepKey;
  statuses: StepStatuses;
  onSelect: (step: StepKey) => void;
}

export function StepNav({ current, statuses, onSelect, builtIn }: StepNavProps) {
  return (
    <nav
      aria-label={pl.shell.stepsHeading}
      className="min-h-0 min-w-0 space-y-2 border-sidebar-border border-b bg-sidebar px-3 py-2.5 text-sidebar-foreground lg:space-y-7 lg:overflow-y-auto lg:border-r lg:border-b-0 lg:py-5"
    >
      {GROUPS.map(({ label, columns, steps }) => (
        <div key={label}>
          <h2 className="mb-1.5 px-2 font-medium text-sidebar-foreground/70 text-xs lg:mb-2 lg:px-2.5">{label}</h2>
          <ul className={cn('grid gap-1 lg:flex lg:flex-col', columns)}>
            {steps.map(({ key, icon: Icon }) => {
              if (key === 'niche' && !builtIn) return null;
              const active = key === current;
              const status = statuses[key];
              const Indicator = status && INDICATORS[status].icon;
              return (
                <li key={key} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onSelect(key)}
                    aria-current={active ? 'step' : undefined}
                    aria-description={status && pl.configuration.stepStatus[status]}
                    className={cn(
                      'flex min-h-10 w-full items-center justify-center gap-1.5 rounded-md px-1.5 py-1.5 text-center text-xs leading-tight transition-colors lg:justify-start lg:gap-1 lg:px-2 lg:text-left lg:text-sm',
                      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-foreground',
                      active
                        ? 'bg-sidebar-accent font-semibold text-sidebar-accent-foreground'
                        : 'text-sidebar-foreground/90 hover:bg-sidebar-accent/65 hover:text-sidebar-accent-foreground',
                    )}
                  >
                    <Icon className="hidden size-4 shrink-0 opacity-80 lg:block" aria-hidden="true" />
                    <span>{pl.steps[key]}</span>
                    {Indicator && (
                      <Indicator
                        className={cn('ml-auto hidden size-3.5 shrink-0 lg:block', INDICATORS[status].color)}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
