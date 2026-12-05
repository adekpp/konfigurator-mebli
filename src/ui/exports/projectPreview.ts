import type { BuildResult } from '@/core/engine/types';
import type { Project } from '@/core/model/schema';
import { buildFrontView } from '@/drawings/frontView';
import type { Drawing } from '@/drawings/ir';
import { toSvgString } from '@/drawings/svg';
import { frontDrawingInput } from '@/ui/drawings/frontDrawingInput';

async function drawView(
  ctx: CanvasRenderingContext2D,
  drawing: Drawing,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const scale = ctx.getTransform().a;
  const svg = toSvgString(drawing, { width: Math.ceil(width * scale), height: Math.ceil(height * scale) });
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    ctx.drawImage(image, x, y, width, height);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Arkusz wszystkich brył; niezależny od aktywnej kamery, WebGL i rozmiaru okna. */
export async function projectPreviewPng(project: Project, design: BuildResult): Promise<Uint8Array<ArrayBuffer>> {
  if (!project.units.length) throw new RangeError('Projekt nie zawiera mebli.');
  const cardWidth = 1160;
  const cardHeight = 760;
  const margin = 40;
  const heading = 90;
  const cols = Math.ceil(Math.sqrt((project.units.length * cardHeight) / cardWidth));
  const width = cols * cardWidth + margin * 2;
  const height = heading + Math.ceil(project.units.length / cols) * cardHeight + margin;
  // Zachowaj czytelność małych projektów i zmieść 50 brył w przenośnym limicie obrazu 4096 × 4096.
  const scale = Math.min(1, 4096 / width, 4096 / height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Przeglądarka nie mogła przygotować podglądu projektu.');
  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#273831';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText(project.name, margin, 54, width - margin * 2);
  for (const [i, unit] of project.units.entries()) {
    const x = margin + (i % cols) * cardWidth;
    const y = heading + Math.floor(i / cols) * cardHeight;
    const inside = cardWidth - 40;
    const input = frontDrawingInput(design, unit);
    const rear = design.sliding.some(({ partPrefix, side }) => side === 'rear' && partPrefix.startsWith(`${unit.id}/`))
      ? frontDrawingInput(design, unit, 'rear')
      : undefined;
    const views = [{ input, doors: false, title: 'Wnętrze' }];
    if (input.doors?.length || input.facades?.length)
      views.push({
        input,
        doors: true,
        title: rear ? 'Drzwi od przodu' : input.facades?.length ? 'Fronty zamknięte' : 'Drzwi zamknięte',
      });
    if (rear) views.push({ input: rear, doors: true, title: 'Drzwi od tyłu' });
    ctx.fillStyle = '#c9d1c9';
    ctx.fillRect(x, y, inside, 2);
    ctx.fillStyle = '#273831';
    ctx.font = 'bold 28px Arial, sans-serif';
    ctx.fillText(unit.code, x, y + 42);
    ctx.font = '19px Arial, sans-serif';
    const dims = input.niche?.dims ?? unit.dims;
    const sizes = input.niche
      ? `Korpusy ${dims.w} × ${dims.h} × ${dims.d} mm · głębokość wnęki ${input.niche.opening.zFront} mm`
      : `Szer. ${dims.w} × wys. ${dims.h} × gł. ${dims.d} mm`;
    ctx.fillText(sizes, x, y + 73);
    const viewWidth = (inside - (views.length - 1) * 32) / views.length;
    for (const [index, view] of views.entries()) {
      const drawing = buildFrontView(view.input, view.doors);
      if (!drawing) throw new RangeError(`Brak geometrii do podglądu szafy ${unit.code}.`);
      const viewX = x + index * (viewWidth + 32);
      ctx.fillStyle = '#506259';
      ctx.font = 'bold 19px Arial, sans-serif';
      ctx.fillText(view.title, viewX, y + 113);
      await drawView(ctx, drawing, viewX, y + 130, viewWidth, cardHeight - 164);
    }
  }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Przeglądarka nie mogła zapisać obrazu PNG.');
  return new Uint8Array(await blob.arrayBuffer());
}
