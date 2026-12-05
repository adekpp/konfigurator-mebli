import { Box, ExternalLink, X } from 'lucide-react';
import { lazy, Suspense, useId, useMemo, useRef, useState } from 'react';
import { hardwareModelFamily } from '@/catalog/hardwareModelFamily';
import type { Catalog, HardwareItem } from '@/core/catalog/types';
import type { Diagnostic } from '@/core/engine/types';
import {
  HARDWARE_LIST_COLUMNS,
  type HardwareListRow,
  hardwareListCell,
  hardwareListCsv,
  hardwareListItems,
} from '@/core/outputs/exporters/hardwareList';
import type { BillOfMaterials } from '@/core/outputs/types';
import { hardwareListWorkbookSheet } from '@/export/hardwareListXlsx';
import { writeWorkbookInWorker } from '@/export/xlsxWorkerClient';
import { cutListCopy } from '@/i18n/cutList';
import { formatNumber } from '@/i18n/pl';
import { Button } from '@/ui/components/ui/button';
import { CanvasBoundary } from '@/ui/viewport3d/CanvasBoundary';
import { download } from './download';

const HardwareModelViewport = lazy(() => import('@/ui/viewport3d/HardwareModelViewport'));
const unavailableModel = (
  <p className="grid min-h-44 place-items-center px-6 text-center text-muted-foreground text-sm" role="status">
    Podgląd 3D jest niedostępny na tym urządzeniu.
  </p>
);

interface HardwareListProps {
  readonly bom: BillOfMaterials;
  readonly catalog: Catalog;
  readonly diagnostics: readonly Diagnostic[];
  readonly showItems: boolean;
}

function HardwareItems({ items, catalog }: { items: readonly HardwareListRow[]; catalog: Catalog }) {
  const [model, setModel] = useState<HardwareItem | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const documentation = model?.sources.find(({ url }) => url.startsWith('https://'));

  return (
    <>
      <ul className="divide-y border-y">
        {items.map((item) => {
          const { category, itemId, name, qty, purchaseQty, unit, stockLength, verified } = item;
          const hardware = catalog.item(itemId);
          return (
            <li key={JSON.stringify([category, itemId, stockLength])} className="flex items-start gap-1.5 py-2">
              <details className="min-w-0 flex-1">
                <summary className="cursor-pointer rounded text-sm focus-visible:outline-2">
                  <span className="font-medium">{name}</span>
                  <span className="block ps-4 text-muted-foreground text-xs">
                    {stockLength !== null && `${formatNumber(stockLength)} mm · `}
                    {purchaseQty === null ? 'Potrzeba' : 'Do zakupu'} {formatNumber(purchaseQty ?? qty, 3)} {unit}
                    {!verified && <span className="font-medium text-amber-800"> · do weryfikacji</span>}
                  </span>
                </summary>
                <dl className="mt-2 grid gap-1.5 ps-4 text-xs">
                  {HARDWARE_LIST_COLUMNS.map(({ key, label }) => {
                    if (key === 'name') return null;
                    const value = hardwareListCell(item, key);
                    if (value === null) return null;
                    return (
                      <div key={key}>
                        <dt className="text-muted-foreground">{label}</dt>
                        <dd className="break-words [overflow-wrap:anywhere]">
                          {typeof value === 'number' ? formatNumber(value, 3) : value}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </details>
              {hardware && hardwareModelFamily(hardware) && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-haspopup="dialog"
                  aria-label={`Obejrzyj w 3D • ${name}`}
                  onClick={(event) => {
                    trigger.current = event.currentTarget;
                    setModel(hardware);
                    dialog.current?.showModal();
                  }}
                >
                  <Box aria-hidden="true" />
                  3D
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="fixed inset-0 m-auto h-fit max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto overscroll-contain rounded-lg border bg-background p-4 text-foreground backdrop:bg-foreground/35 sm:p-6"
        onClose={() => {
          if (dialog.current?.open) return;
          setModel(null);
          trigger.current?.focus({ preventScroll: true });
        }}
      >
        <div className="grid gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="grid gap-1">
              <h3 id={titleId} className="font-semibold text-lg leading-tight">
                {model?.name}
              </h3>
              <p className="text-muted-foreground text-sm">
                {model?.manufacturerCode ? `${model.maker} · ${model.manufacturerCode}` : model?.maker}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Zamknij model 3D"
              onClick={() => dialog.current?.close()}
            >
              <X aria-hidden="true" />
            </Button>
          </div>
          {model && (
            <CanvasBoundary fallback={unavailableModel}>
              <Suspense
                fallback={
                  <p className="grid h-44 place-items-center text-muted-foreground text-sm" role="status">
                    Ładowanie modelu 3D…
                  </p>
                }
              >
                <HardwareModelViewport item={model} fallback={unavailableModel} />
              </Suspense>
            </CanvasBoundary>
          )}
          {model && hardwareModelFamily(model) === 'carriage' && (
            <p className="text-muted-foreground text-xs">Model pokazuje jeden wózek. Komplet zawiera dwa.</p>
          )}
          {documentation && (
            <a
              href={documentation.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex w-fit items-center gap-1.5 rounded text-sm underline underline-offset-2 focus-visible:outline-2"
            >
              Dokumentacja okucia
              <ExternalLink className="size-3" aria-hidden="true" />
            </a>
          )}
        </div>
      </dialog>
    </>
  );
}

export function HardwareList({ bom, catalog, diagnostics, showItems }: HardwareListProps) {
  const items = useMemo(() => hardwareListItems(bom, catalog), [bom, catalog]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const blocked = diagnostics.some(({ severity }) => severity === 'error');
  const unavailable = blocked || items.length === 0;

  async function exportFile(format: 'csv' | 'xlsx') {
    if (busy || unavailable) return;
    setFailed(false);
    try {
      if (format === 'xlsx') setBusy(true);
      const file =
        format === 'csv'
          ? new Blob([hardwareListCsv(bom, catalog)], { type: 'text/csv;charset=utf-8' })
          : await writeWorkbookInWorker([hardwareListWorkbookSheet(bom, catalog)]);
      download(file, `lista_okuc.${format}`);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Lista okuć" className="grid gap-3" aria-busy={busy}>
      <h3 className="font-medium text-sm">Lista okuć</h3>
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={unavailable || busy}
          onClick={() => void exportFile('csv')}
        >
          Okucia CSV
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={unavailable || busy}
          onClick={() => void exportFile('xlsx')}
        >
          Okucia XLSX
        </Button>
      </div>
      {busy && (
        <p role="status" className="text-muted-foreground text-sm">
          {cutListCopy.creating}
        </p>
      )}
      {failed && (
        <p role="alert" className="text-destructive text-sm">
          {cutListCopy.failed}
        </p>
      )}
      {unavailable && (
        <p className="text-muted-foreground text-sm">
          {blocked ? 'Popraw błędy projektu, aby pobrać listę okuć.' : 'Projekt nie wymaga okuć ani obrzeży.'}
        </p>
      )}
      {showItems && items.length > 0 && <HardwareItems items={items} catalog={catalog} />}
    </section>
  );
}
