import { useMemo, useState } from 'react';
import type { Catalog } from '@/core/catalog/types';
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
import { download } from './download';

interface HardwareListProps {
  readonly bom: BillOfMaterials;
  readonly catalog: Catalog;
  readonly diagnostics: readonly Diagnostic[];
  readonly showItems: boolean;
}

function HardwareItems({ items }: { items: readonly HardwareListRow[] }) {
  return (
    <ul className="divide-y border-y">
      {items.map((item) => {
        const { category, itemId, name, qty, purchaseQty, unit, stockLength, verified } = item;
        return (
          <li key={JSON.stringify([category, itemId, stockLength])} className="py-2">
            <details>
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
          </li>
        );
      })}
    </ul>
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
      {showItems && items.length > 0 && <HardwareItems items={items} />}
    </section>
  );
}
