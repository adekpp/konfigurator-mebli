import { Check, Clock3, CloudOff, Download, Redo2, Save, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { pl } from '@/i18n/pl';
import type { SaveStatus } from '@/state/store';
import { Button } from '@/ui/components/ui/button';
import { cn } from '@/ui/lib/utils';

const SAVE_ICONS = {
  idle: Save,
  pending: Clock3,
  saved: Check,
  unavailable: CloudOff,
};

interface TopBarProps {
  projectName: string;
  saveStatus: SaveStatus;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  projectActions: ReactNode;
  onExport: () => void;
}

export function TopBar({
  projectName,
  saveStatus,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  projectActions,
  onExport,
}: TopBarProps) {
  const SaveIcon = SAVE_ICONS[saveStatus];
  return (
    <header className="flex min-h-16 items-center gap-2.5 border-b bg-card px-3 py-2 sm:gap-4 sm:px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="hidden size-9 shrink-0 place-items-center rounded-lg border bg-background sm:grid">
          <img alt="" src={`${import.meta.env.BASE_URL}favicon.svg`} className="size-6" />
        </span>
        <div className="min-w-0">
          <h1 className="font-semibold text-sm leading-tight tracking-tight sm:text-base">{pl.app.title}</h1>
          <p className="mt-0.5 truncate text-muted-foreground text-xs" title={projectName}>
            {projectName}
          </p>
        </div>
      </div>
      <span
        role="status"
        title={pl.configuration.save[saveStatus]}
        className={cn(
          'inline-flex shrink-0 items-center gap-1.5 text-xs md:ml-1',
          saveStatus === 'unavailable' ? 'text-destructive' : 'text-muted-foreground',
        )}
      >
        <SaveIcon className="size-3.5" aria-hidden="true" />
        <span className="sr-only lg:not-sr-only">{pl.configuration.save[saveStatus]}</span>
      </span>

      <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          disabled={!canUndo}
          aria-label={pl.actions.undo}
          title={pl.actions.undo}
          onClick={onUndo}
        >
          <Undo2 />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          disabled={!canRedo}
          aria-label={pl.actions.redo}
          title={pl.actions.redo}
          onClick={onRedo}
        >
          <Redo2 />
        </Button>
        {projectActions}
        <Button
          type="button"
          size="sm"
          className="min-w-8 sm:px-3"
          aria-label={pl.actions.export}
          aria-controls="project-inspector"
          onClick={onExport}
        >
          <Download />
          <span className="hidden md:inline">{pl.actions.export}</span>
        </Button>
      </div>
    </header>
  );
}
