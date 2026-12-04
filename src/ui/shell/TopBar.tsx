import { Download, Redo2, Share2, Undo2 } from 'lucide-react';
import { pl } from '@/i18n/pl';
import { Button } from '@/ui/components/ui/button';

const UNAVAILABLE = 'Dostępne od kamienia milowego M1';

export function TopBar() {
  return (
    <header className="flex h-12 items-center gap-3 border-b bg-card px-4">
      <span className="font-semibold tracking-tight">{pl.app.title}</span>
      <span className="text-muted-foreground" aria-hidden="true">
        /
      </span>
      <span className="text-muted-foreground text-sm">{pl.app.untitledProject}</span>

      <div className="ml-auto flex items-center gap-1">
        <Button variant="ghost" size="icon-sm" disabled aria-label={pl.actions.undo} title={UNAVAILABLE}>
          <Undo2 />
        </Button>
        <Button variant="ghost" size="icon-sm" disabled aria-label={pl.actions.redo} title={UNAVAILABLE}>
          <Redo2 />
        </Button>
        <Button variant="outline" size="sm" disabled title={UNAVAILABLE}>
          <Share2 />
          {pl.actions.share}
        </Button>
        <Button size="sm" disabled title={UNAVAILABLE}>
          <Download />
          {pl.actions.export}
        </Button>
      </div>
    </header>
  );
}
