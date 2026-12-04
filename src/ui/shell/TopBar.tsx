import { Check, Clock3, CloudOff, Download, Redo2, Save, Share2, Undo2 } from 'lucide-react';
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
  onExport: () => void;
}

export function TopBar({ projectName, saveStatus, canUndo, canRedo, onUndo, onRedo, onExport }: TopBarProps) {
  const SaveIcon = SAVE_ICONS[saveStatus];
  return (
    <header className="flex min-h-12 items-center gap-2 border-b bg-card px-3 py-1 sm:gap-3 sm:px-4">
      <span className="shrink-0 font-semibold text-sm tracking-tight sm:text-base">{pl.app.title}</span>
      <span className="hidden text-muted-foreground sm:block" aria-hidden="true">
        /
      </span>
      <span className="hidden min-w-0 truncate text-muted-foreground text-sm sm:block" title={projectName}>
        {projectName}
      </span>
      <span
        role="status"
        title={pl.configuration.save[saveStatus]}
        className={cn(
          'inline-flex shrink-0 items-center gap-1.5 text-xs',
          saveStatus === 'unavailable' ? 'text-destructive' : 'text-muted-foreground',
        )}
      >
        <SaveIcon className="size-3.5" aria-hidden="true" />
        <span className="sr-only lg:not-sr-only">{pl.configuration.save[saveStatus]}</span>
      </span>

      <div className="ml-auto flex items-center gap-1">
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
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled
          aria-label={pl.actions.share}
          title={pl.configuration.stepUnavailable}
        >
          <Share2 />
          <span className="hidden md:inline">{pl.actions.share}</span>
        </Button>
        <Button
          type="button"
          size="sm"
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
