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
  Wrench,
} from 'lucide-react';
import { pl, type StepKey } from '@/i18n/pl';
import { cn } from '@/ui/lib/utils';
import type { StepStatus, StepStatuses } from './stepStatuses';

/** Kroki prowadzą, ale nie blokują pozostałych ustawień. */
const STEPS: ReadonlyArray<{ key: StepKey; icon: LucideIcon }> = [
  { key: 'niche', icon: Ruler },
  { key: 'dimensions', icon: Ruler },
  { key: 'interior', icon: LayoutGrid },
  { key: 'slidingDoors', icon: DoorClosed },
  { key: 'materials', icon: Palette },
  { key: 'hardware', icon: Wrench },
  { key: 'summary', icon: ClipboardList },
  { key: 'export', icon: FileDown },
];

const INDICATORS: Readonly<Record<StepStatus, { icon: LucideIcon; color: string }>> = {
  done: { icon: Check, color: 'text-success' },
  warning: { icon: AlertTriangle, color: 'text-warning' },
  error: { icon: AlertCircle, color: 'text-destructive' },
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
      className="min-h-0 min-w-0 overflow-x-auto border-b bg-sidebar px-3 py-2 lg:overflow-y-auto lg:border-r lg:border-b-0 lg:py-3"
    >
      <h2 className="sr-only px-2 pb-2 font-medium text-muted-foreground text-xs uppercase tracking-wide lg:not-sr-only">
        {pl.shell.stepsHeading}
      </h2>
      <ol className="flex gap-0.5 lg:flex-col">
        {STEPS.map(({ key, icon: Icon }, index) => {
          if (key === 'niche' && !builtIn) return null;
          const active = key === current;
          const status = statuses[key];
          const Indicator = status && INDICATORS[status].icon;
          return (
            <li key={key} className="shrink-0">
              <button
                type="button"
                onClick={() => onSelect(key)}
                aria-current={active ? 'step' : undefined}
                aria-description={status && pl.configuration.stepStatus[status]}
                className={cn(
                  'flex min-h-9 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors',
                  'hover:bg-sidebar-accent focus-visible:outline-2',
                  active && 'bg-sidebar-accent font-medium',
                )}
              >
                <span
                  className="flex size-5 shrink-0 items-center justify-center rounded-full border text-xs tabular-nums"
                  aria-hidden="true"
                >
                  {index}
                </span>
                <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span>{pl.steps[key]}</span>
                {Indicator && (
                  <Indicator className={cn('ml-auto size-4 shrink-0', INDICATORS[status].color)} aria-hidden="true" />
                )}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
