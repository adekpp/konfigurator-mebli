import { useMemo, useState } from 'react';
import type { Catalog } from '@/core/catalog/types';
import type { BuildResult } from '@/core/engine/types';
import type { Project } from '@/core/model/schema';
import { slidingDoorDocuments } from '@/core/outputs/slidingDoors';
import { doorLocation } from '@/core/outputs/slidingDoorTypes';
import { geminiMachiningNotices } from '@/export/boardOrder';
import { cutListCopy } from '@/i18n/cutList';
import { countOf, formatMm, formatNumber } from '@/i18n/pl';
import { Button } from '@/ui/components/ui/button';
import { download } from './download';

interface DoorExportProps {
  project: Project;
  design: BuildResult;
  catalog: Catalog;
}

type Format = 'csv' | 'pdf' | 'xlsx' | 'glass';

export default function SlidingDoorExport({ project, design, catalog }: DoorExportProps) {
  const [busy, setBusy] = useState<Format | null>(null);
  const [failed, setFailed] = useState(false);
  const data = useMemo(() => slidingDoorDocuments(project, design, catalog), [project, design, catalog]);
  const blocked = design.diagnostics.some(({ severity }) => severity === 'error') || !data.complete;
  const noDoors = data.fronts.length === 0 && data.complete;
  const hasGlass = data.fronts.some((f) => f.leaves.some((l) => l.fillings.some((p) => p.kind !== 'board')));
  const incompleteCuts = data.unplaced.length > 0;
  const unavailable = noDoors || blocked || busy !== null;

  async function exportFile(format: Format) {
    if (unavailable || (format === 'xlsx' && incompleteCuts)) return;
    setBusy(format);
    setFailed(false);
    try {
      const { slidingDoorOrderCsv, slidingDoorOrderPdf, slidingDoorCutWorkbook, glazingOrder } = await import(
        '@/export/slidingDoorFiles'
      );
      switch (format) {
        case 'glass':
          download(new Blob([glazingOrder(data).csv], { type: 'text/csv;charset=utf-8' }), 'lustra.csv');
          break;
        case 'csv':
          download(
            new Blob([slidingDoorOrderCsv(data)], { type: 'text/csv;charset=utf-8' }),
            'a_zamowienie_na_wymiar.csv',
          );
          break;
        case 'pdf': {
          const bytes = await slidingDoorOrderPdf(data, new Date());
          download(new Blob([bytes], { type: 'application/pdf' }), 'a_zamowienie_na_wymiar.pdf');
          break;
        }
        case 'xlsx':
          download(await slidingDoorCutWorkbook(data), 'b_profile_tory_wypelnienia.xlsx');
          break;
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section aria-label="Dokumenty drzwi przesuwnych" className="grid gap-3 text-sm" aria-busy={busy !== null}>
      <h3 className="font-medium">Dokumenty drzwi przesuwnych</h3>
      {data.fronts.length > 0 && (
        <>
          <p>Przed zamówieniem zmierz otwór w złożonej szafie i porównaj go z wymiarami poniżej.</p>
          <ul className="grid gap-1 text-muted-foreground text-xs">
            {data.fronts.map((front) => (
              <li key={front.frontId}>
                {doorLocation(front)} · światło {formatNumber(front.openingWidth)} × {formatMm(front.openingHeight)} ·{' '}
                {countOf(front.leaves.length, {
                  one: 'skrzydło',
                  few: 'skrzydła',
                  many: 'skrzydeł',
                  other: 'skrzydła',
                })}
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground">
            PDF lub CSV zamówienia przekaż wykonawcy gotowych skrzydeł. Listę cięć XLSX wykorzystaj do samodzielnego
            składania.
          </p>
        </>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" size="sm" variant="outline" disabled={unavailable} onClick={() => void exportFile('pdf')}>
          Zamówienie PDF
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={unavailable} onClick={() => void exportFile('csv')}>
          Zamówienie CSV
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="col-span-2"
          disabled={unavailable || incompleteCuts}
          onClick={() => void exportFile('xlsx')}
        >
          Lista cięć XLSX
        </Button>
        {hasGlass && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="col-span-2"
            disabled={unavailable}
            onClick={() => void exportFile('glass')}
          >
            Lista dla szklarza CSV
          </Button>
        )}
      </div>
      {noDoors ? (
        <p className="text-muted-foreground">Projekt nie zawiera drzwi przesuwnych.</p>
      ) : blocked ? (
        <p className="text-muted-foreground">Popraw błędy projektu, aby pobrać dokumenty drzwi.</p>
      ) : (
        incompleteCuts && (
          <p className="text-amber-800">
            Dla części odcinków brakuje pasującej sztangi. Sprawdź długości przed przygotowaniem listy cięć.
          </p>
        )
      )}
      {data.warnings.length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer rounded font-medium text-amber-800">
            Do sprawdzenia przed zamówieniem ({data.warnings.length})
          </summary>
          <ul className="mt-2 grid list-disc gap-1.5 ps-4">
            {data.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </details>
      )}
      {geminiMachiningNotices(data.fronts).map((notice) => (
        <p key={notice} className="rounded-md border border-warning/40 bg-warning/10 p-2">
          {notice}
        </p>
      ))}
      {busy && (
        <p role="status" className="text-muted-foreground">
          Przygotowywanie {busy === 'glass' ? 'listy dla szklarza' : busy.toUpperCase()}…
        </p>
      )}
      {failed && (
        <p role="alert" className="text-destructive">
          {cutListCopy.failed}
        </p>
      )}
    </section>
  );
}
