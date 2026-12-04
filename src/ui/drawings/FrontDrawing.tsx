import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { buildFrontView, type FrontDrawingInput } from '@/drawings/frontView';
import type { Bounds2 } from '@/drawings/ir';
import { toSvgString } from '@/drawings/svg';
import { pl } from '@/i18n/pl';
import { Button } from '@/ui/components/ui/button';
import './front-drawing.css';

interface FrontDrawingProps {
  readonly input: FrontDrawingInput;
  readonly highlightedAreas?: readonly Bounds2[];
  readonly initialShowDoors?: boolean;
  readonly selectedKey?: string | null;
  readonly onPick?: (key: string) => void;
  readonly activeTier?: string | undefined;
  readonly onChooseTier?: (tierId: string) => void;
}

export function FrontDrawing({
  input,
  highlightedAreas,
  initialShowDoors = true,
  selectedKey,
  onPick,
  activeTier,
  onChooseTier,
}: FrontDrawingProps) {
  const [showDoors, setShowDoors] = useState(initialShowDoors);
  const drawingRef = useRef<HTMLDivElement>(null);
  const refocus = useRef<string | null>(null);
  const modules = input.modules;
  const active = modules && modules.length > 1 ? modules.find((m) => m.tierId === activeTier) : undefined;
  const markup = useMemo(() => {
    const selected =
      showDoors && selectedKey
        ? [...(input.facades ?? []), ...(input.doors?.flatMap((d) => d.fillings ?? []) ?? [])].find(
            (f) => f.key === selectedKey,
          )
        : undefined;
    const drawing = buildFrontView(
      input,
      showDoors,
      selected ? [...(highlightedAreas ?? []), selected.bounds] : highlightedAreas,
    );
    return drawing
      ? toSvgString(
          active
            ? {
                ...drawing,
                layers: [
                  ...drawing.layers,
                  {
                    name: 'ACTIVE_MODULE',
                    style: 'dimension',
                    entities: [{ kind: 'rectangle', bounds: active.bounds }],
                  },
                ],
              }
            : drawing,
          undefined,
          Boolean(showDoors && onPick && (input.facades?.length || input.doors?.some((d) => d.fillings?.length))),
        )
      : null;
  }, [input, showDoors, highlightedAreas, onPick, selectedKey, active]);
  useLayoutEffect(() => {
    if (refocus.current && refocus.current === selectedKey) {
      drawingRef.current?.querySelector<SVGElement>(`[data-part-key="${CSS.escape(selectedKey)}"]`)?.focus();
      refocus.current = null;
    }
  }, [selectedKey]);
  function pick(target: EventTarget | null, keyboard = false) {
    const key =
      target instanceof Element ? target.closest('[data-part-key]')?.getAttribute('data-part-key') : undefined;
    if (key) {
      if (keyboard && key !== selectedKey) refocus.current = key;
      onPick?.(key);
    }
    return Boolean(key);
  }

  if (!markup) {
    return <p className="m-auto max-w-sm p-6 text-center text-muted-foreground text-sm">{pl.drawing.unavailable}</p>;
  }

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col" aria-label={pl.drawing.scrollRegion}>
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-b px-3 py-2 sm:px-4">
        <p className="text-muted-foreground text-xs">{pl.drawing.dimensionsMm}</p>
        {Boolean(input.doors?.length || input.facades?.length) && (
          <Button
            type="button"
            size="sm"
            variant={showDoors ? 'secondary' : 'ghost'}
            aria-pressed={showDoors}
            onClick={() => setShowDoors((value) => !value)}
          >
            {input.facades?.length ? 'Pokaż fronty' : pl.drawing.showDoors}
          </Button>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-4 sm:p-6">
        <div className="mx-auto flex min-h-full items-center justify-center">
          {/* biome-ignore lint/a11y/noStaticElementInteractions: Delegacja przycisków SVG reprezentujących fizyczne wypełnienia. */}
          <div
            ref={drawingRef}
            onClick={(e) => {
              if (pick(e.target) || !modules || modules.length < 2 || !onChooseTier) return;
              // Wspólny front wnęki biegnie przed kilkoma korpusami. Jego kliknięcie zachowuje wybrany poziom.
              if (
                input.niche &&
                showDoors &&
                e.target instanceof Element &&
                e.target.closest('[data-layer="DOORS_FRONT"], [data-layer="DOORS_REAR"]')
              )
                return;
              const svg = drawingRef.current?.querySelector('svg');
              const matrix = svg?.getScreenCTM();
              if (!matrix) return;
              const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
              const hit = modules.find(
                ({ bounds: { min, max } }) =>
                  point.x >= min.x && point.x <= max.x && -point.y >= min.y && -point.y <= max.y,
              );
              if (hit?.tierId && hit.tierId !== activeTier) onChooseTier(hit.tierId);
            }}
            onKeyDown={(e) => {
              if ((e.key === ' ' || e.key === 'Enter') && pick(e.target, true)) e.preventDefault();
            }}
            className="w-full max-w-[55rem] [&>svg]:mx-auto [&>svg]:block [&>svg]:max-h-[70dvh] [&>svg]:w-full"
            // biome-ignore lint/security/noDangerouslySetInnerHtml: To własny renderer SVG, a tekst jest kodowany jako XML.
            dangerouslySetInnerHTML={{ __html: markup }}
          />
        </div>
      </div>
    </section>
  );
}
