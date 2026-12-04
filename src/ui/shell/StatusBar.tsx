import { CircleCheck } from 'lucide-react';
import { pl } from '@/i18n/pl';

export function StatusBar() {
  return (
    <footer className="flex h-8 items-center gap-4 border-t bg-card px-4 text-muted-foreground text-xs">
      <span className="flex items-center gap-1.5">
        <CircleCheck className="size-3.5 text-success" aria-hidden="true" />
        {pl.shell.noWarnings}
      </span>
      <span className="ml-auto">
        {pl.shell.sheets}: {pl.shell.notAvailable}
      </span>
      <span>
        {pl.shell.price}: {pl.shell.notAvailable}
      </span>
    </footer>
  );
}
