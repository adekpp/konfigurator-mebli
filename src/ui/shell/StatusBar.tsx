import { AlertCircle, AlertTriangle, ChevronRight, CircleCheck } from 'lucide-react';
import type { Diagnostic } from '@/core/engine/types';
import { countOf, formatNumber, pl } from '@/i18n/pl';
import type { MaterialLayout } from '@/nesting/materials';

interface StatusBarProps {
  readonly layouts: readonly MaterialLayout[] | null | undefined;
  readonly diagnostics: readonly Diagnostic[];
  readonly onDiagnostics: () => void;
}

export function StatusBar({ diagnostics, layouts, onDiagnostics }: StatusBarProps) {
  const errors = diagnostics.filter((diagnostic) => diagnostic.severity === 'error').length;
  const warnings = diagnostics.filter((diagnostic) => diagnostic.severity === 'warning').length;
  let sheetCount = 0;
  let totalArea = 0;
  let usedArea = 0;
  let unplaced = 0;
  for (const layout of layouts ?? []) {
    sheetCount += layout.sheets.length;
    const area = layout.sheetWidth * layout.sheetHeight * layout.sheets.length;
    totalArea += area;
    usedArea += area * layout.utilization;
    unplaced += layout.unplaced.length;
  }
  return (
    <footer className="flex min-h-10 flex-wrap items-center gap-x-4 gap-y-0.5 border-t bg-card px-3 py-1 text-muted-foreground text-xs sm:px-5">
      <button
        type="button"
        onClick={onDiagnostics}
        aria-controls="project-inspector"
        className="flex min-h-7 flex-wrap items-center gap-x-2.5 gap-y-1 rounded-md px-1.5 font-medium text-foreground hover:bg-accent focus-visible:outline-2"
      >
        {errors > 0 && (
          <span className="flex items-center gap-1.5">
            <AlertCircle className="size-3.5 text-destructive" aria-hidden="true" />
            {countOf(errors, pl.units.errors)}
          </span>
        )}
        {warnings > 0 && (
          <span className="flex items-center gap-1.5">
            <AlertTriangle className="size-3.5 text-warning" aria-hidden="true" />
            {countOf(warnings, pl.units.warnings)}
          </span>
        )}
        {errors === 0 && warnings === 0 && (
          <span className="flex items-center gap-1.5">
            <CircleCheck className="size-3.5 text-success" aria-hidden="true" />
            {pl.shell.noWarnings}
          </span>
        )}
        <ChevronRight className="size-3 text-muted-foreground" aria-hidden="true" />
      </button>
      <span className="px-1.5 tabular-nums sm:ml-auto">
        {pl.shell.sheets} (szac.) · {layouts ? sheetCount : pl.shell.notAvailable}
        {totalArea > 0 && ` · wykorzystanie ${formatNumber((100 * usedArea) / totalArea)}%`}
        {unplaced > 0 && ` · poza arkuszami: ${unplaced}`}
      </span>
    </footer>
  );
}
