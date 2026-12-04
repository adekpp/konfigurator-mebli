import { ClipboardList, DoorClosed, FileDown, LayoutGrid, type LucideIcon, Palette, Ruler, Wrench } from 'lucide-react';
import { pl, type StepKey } from '@/i18n/pl';
import { cn } from '@/ui/lib/utils';

/** Kolejność kroków (plan, „Układ ekranu”); kroki prowadzą, ale nie blokują. */
const STEPS: ReadonlyArray<{ key: StepKey; icon: LucideIcon }> = [
  { key: 'dimensions', icon: Ruler },
  { key: 'interior', icon: LayoutGrid },
  { key: 'slidingDoors', icon: DoorClosed },
  { key: 'materials', icon: Palette },
  { key: 'hardware', icon: Wrench },
  { key: 'summary', icon: ClipboardList },
  { key: 'export', icon: FileDown },
];

interface StepNavProps {
  current: StepKey;
  onSelect: (step: StepKey) => void;
}

export function StepNav({ current, onSelect }: StepNavProps) {
  return (
    <nav aria-label={pl.shell.stepsHeading} className="min-h-0 overflow-y-auto border-r bg-sidebar p-3">
      <h2 className="px-2 pb-2 font-medium text-muted-foreground text-xs uppercase tracking-wide">
        {pl.shell.stepsHeading}
      </h2>
      <ol className="flex flex-col gap-0.5">
        {STEPS.map(({ key, icon: Icon }, index) => {
          const active = key === current;
          return (
            <li key={key}>
              <button
                type="button"
                onClick={() => onSelect(key)}
                aria-current={active ? 'step' : undefined}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm transition-colors',
                  'hover:bg-sidebar-accent focus-visible:outline-2',
                  active && 'bg-sidebar-accent font-medium',
                )}
              >
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full border text-[0.7rem] tabular-nums">
                  {index + 1}
                </span>
                <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span>{pl.steps[key]}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
