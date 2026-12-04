import { pl } from '@/i18n/pl';

export function InspectorPanel() {
  return (
    <aside aria-label={pl.shell.inspectorHeading} className="min-h-0 overflow-y-auto border-l bg-card p-4">
      <h2 className="pb-2 font-medium text-muted-foreground text-xs uppercase tracking-wide">
        {pl.shell.inspectorHeading}
      </h2>
      <p className="text-muted-foreground text-sm">{pl.shell.inspectorEmpty}</p>
    </aside>
  );
}
