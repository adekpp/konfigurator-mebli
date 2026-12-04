import { useMemo, useState } from 'react';
import { buildFrontView, type FrontDrawingInput } from '@/drawings/frontView';
import { toSvgString } from '@/drawings/svg';
import { pl } from '@/i18n/pl';
import { Button } from '@/ui/components/ui/button';
import './front-drawing.css';

interface FrontDrawingProps {
  readonly input: FrontDrawingInput;
  readonly initialShowDoors?: boolean;
}

export function FrontDrawing({ input, initialShowDoors = true }: FrontDrawingProps) {
  const [showDoors, setShowDoors] = useState(initialShowDoors);
  const markup = useMemo(() => {
    const drawing = buildFrontView(input, showDoors);
    return drawing ? toSvgString(drawing) : null;
  }, [input, showDoors]);

  if (!markup) {
    return <p className="m-auto max-w-sm p-6 text-center text-muted-foreground text-sm">{pl.drawing.unavailable}</p>;
  }

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col" aria-label={pl.drawing.scrollRegion}>
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-b px-3 py-2 sm:px-4">
        <p className="text-muted-foreground text-xs">{pl.drawing.dimensionsMm}</p>
        {Boolean(input.doors?.length) && (
          <Button
            type="button"
            size="sm"
            variant={showDoors ? 'secondary' : 'ghost'}
            aria-pressed={showDoors}
            onClick={() => setShowDoors((value) => !value)}
          >
            {pl.drawing.showDoors}
          </Button>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-4 sm:p-6">
        <div className="mx-auto flex min-h-full items-center justify-center">
          <div
            className="w-full max-w-[55rem] [&>svg]:mx-auto [&>svg]:block [&>svg]:max-h-[70dvh] [&>svg]:w-full"
            // biome-ignore lint/security/noDangerouslySetInnerHtml: To własny renderer SVG, a tekst jest kodowany jako XML.
            dangerouslySetInnerHTML={{ __html: markup }}
          />
        </div>
      </div>
    </section>
  );
}
