import { pl, type ViewModeKey } from '@/i18n/pl';
import { cn } from '@/ui/lib/utils';

const MODES: readonly ViewModeKey[] = ['view3d', 'front', 'interior', 'doors', 'panel'];

interface ViewportProps {
  mode: ViewModeKey;
  onModeChange: (mode: ViewModeKey) => void;
}

/** Obszar roboczy z przełącznikiem trybów widoku; widok 3D i rysunki 2D dochodzą w M1. */
export function Viewport({ mode, onModeChange }: ViewportProps) {
  return (
    <main className="flex min-h-0 min-w-0 flex-col">
      <div className="flex items-center gap-1 overflow-x-auto border-b px-3 py-2">
        {MODES.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={m === mode}
            onClick={() => onModeChange(m)}
            className={cn(
              'shrink-0 rounded-md px-3 py-1 text-sm transition-colors hover:bg-accent',
              m === mode && 'bg-secondary font-medium',
            )}
          >
            {pl.viewModes[m]}
          </button>
        ))}
      </div>
      <div className="flex min-h-48 flex-1 flex-col items-center justify-center gap-3 p-5 text-center sm:p-8 lg:min-h-0">
        <svg viewBox="0 0 120 150" className="h-24 text-muted-foreground/60 sm:h-40" aria-hidden="true">
          <rect x="10" y="5" width="100" height="135" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
          <line x1="60" y1="5" x2="60" y2="140" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 3" />
          <line x1="10" y1="128" x2="110" y2="128" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        <p className="max-w-sm text-muted-foreground text-sm">{pl.shell.viewportPlaceholder}</p>
      </div>
    </main>
  );
}
