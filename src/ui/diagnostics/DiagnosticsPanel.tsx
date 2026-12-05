import { AlertCircle, AlertTriangle, Info } from 'lucide-react';
import { useId, useRef } from 'react';
import type { EditCommand } from '@/core/edit/commands';
import type { Diagnostic } from '@/core/engine/types';
import type { Project } from '@/core/model/schema';
import { activeDiagnostics, canAcceptDiagnostic, diagnosticFingerprint } from '@/core/validation/acceptance';
import { diagnosticCopy as copy } from '@/i18n/diagnostics';
import { formatBuildDiagnostic } from '@/i18n/pl';
import { Button } from '@/ui/components/ui/button';
import { cn } from '@/ui/lib/utils';

interface DiagnosticsPanelProps {
  readonly project: Project;
  readonly diagnostics: readonly Diagnostic[];
  readonly showLabel: (diagnostic: Diagnostic) => string | undefined;
  readonly onHighlight: (diagnostic: Diagnostic | null) => void;
  readonly onShow: (diagnostic: Diagnostic) => void;
  readonly dispatchMany: (commands: readonly EditCommand[]) => void;
}

const STATUS = {
  error: { order: 0, icon: AlertCircle, className: 'text-destructive' },
  warning: { order: 1, icon: AlertTriangle, className: 'text-warning' },
  info: { order: 2, icon: Info, className: 'text-muted-foreground' },
} as const;

interface DiagnosticRowProps {
  readonly issue: Diagnostic;
  readonly showLabel?: string | undefined;
  readonly ignored?: boolean;
  readonly onHighlight: DiagnosticsPanelProps['onHighlight'];
  readonly onShow: DiagnosticsPanelProps['onShow'];
  readonly onApply: DiagnosticsPanelProps['dispatchMany'];
}

function DiagnosticRow({ issue, showLabel, ignored = false, onHighlight, onShow, onApply }: DiagnosticRowProps) {
  const descriptionId = useId();
  const { icon: Icon, className } = STATUS[issue.severity];
  const fixes = issue.fixes?.filter(({ commands }) => commands.length > 0) ?? [];

  function setAccepted(accepted: boolean): void {
    onApply([{ type: 'setDiagnosticAccepted', fingerprint: diagnosticFingerprint(issue), accepted }]);
  }

  return (
    <li
      className="grid gap-2 py-2.5"
      onMouseEnter={() => {
        if (showLabel) onHighlight(issue);
      }}
      onMouseLeave={() => onHighlight(null)}
      onFocus={() => {
        if (showLabel) onHighlight(issue);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) onHighlight(null);
      }}
    >
      <p className="flex items-start gap-2 text-sm" id={descriptionId}>
        <Icon className={cn('mt-0.5 size-4 shrink-0', className)} aria-hidden="true" />
        <span className="sr-only">{copy.severity[issue.severity]}.</span>
        <span className="min-w-0 break-words">{formatBuildDiagnostic(issue.key, issue.params)}</span>
      </p>
      <div className="flex flex-wrap gap-1 pl-6 empty:hidden">
        {ignored ? (
          <Button
            size="xs"
            type="button"
            variant="outline"
            aria-describedby={descriptionId}
            onClick={() => setAccepted(false)}
          >
            {copy.restore}
          </Button>
        ) : (
          <>
            {showLabel && (
              <Button
                size="xs"
                type="button"
                variant="outline"
                aria-describedby={descriptionId}
                onClick={() => onShow(issue)}
              >
                {showLabel}
              </Button>
            )}
            {fixes.map(({ key, commands }) => {
              const label = formatBuildDiagnostic(key, issue.params);
              return (
                <Button
                  key={key}
                  size="xs"
                  type="button"
                  title={label}
                  aria-describedby={descriptionId}
                  onClick={() => onApply(commands)}
                >
                  {fixes.length === 1 ? copy.fix : label}
                </Button>
              );
            })}
            {canAcceptDiagnostic(issue) && (
              <Button
                size="xs"
                type="button"
                variant="ghost"
                aria-describedby={descriptionId}
                onClick={() => setAccepted(true)}
              >
                {copy.ignore}
              </Button>
            )}
          </>
        )}
      </div>
    </li>
  );
}

export function DiagnosticsPanel({
  project,
  diagnostics,
  showLabel,
  onHighlight,
  onShow,
  dispatchMany,
}: DiagnosticsPanelProps) {
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const active = [...activeDiagnostics(project, diagnostics)].sort(
    (a, b) => STATUS[a.severity].order - STATUS[b.severity].order,
  );
  const visible = new Set(active);
  const ignored = diagnostics.filter((issue) => !visible.has(issue));

  function apply(commands: readonly EditCommand[]): void {
    // Element z przyciskiem może zniknąć po odświeżeniu diagnostyk. Zachowujemy fokus w panelu.
    heading.current?.focus({ preventScroll: true });
    onHighlight(null);
    dispatchMany(commands);
  }

  return (
    <section className="grid gap-2" aria-labelledby={id}>
      <h3 ref={heading} id={id} tabIndex={-1} className="font-semibold text-sm">
        {copy.heading}
      </h3>
      {active.length > 0 ? (
        <ul className="divide-y border-y">
          {active.map((issue) => (
            <DiagnosticRow
              key={diagnosticFingerprint(issue)}
              issue={issue}
              showLabel={showLabel(issue)}
              onHighlight={onHighlight}
              onShow={onShow}
              onApply={apply}
            />
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground text-sm">{copy.empty}</p>
      )}
      {ignored.length > 0 && (
        <details>
          <summary className="cursor-pointer rounded-sm py-1 font-medium text-muted-foreground text-sm focus-visible:outline-2">
            {copy.ignored} ({ignored.length})
          </summary>
          <ul className="divide-y">
            {ignored.map((issue) => (
              <DiagnosticRow
                key={diagnosticFingerprint(issue)}
                issue={issue}
                ignored
                onHighlight={onHighlight}
                onShow={onShow}
                onApply={apply}
              />
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
