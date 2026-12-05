import { useMemo, useState } from 'react';
import type { Catalog } from '@/core/catalog/types';
import type { BuildResult } from '@/core/engine/types';
import type { Project } from '@/core/model/schema';
import { universalCsv } from '@/core/outputs/exporters/universalCsv';
import { boardOrderRows } from '@/export/boardOrder';
import { cutListWorkbookSheets } from '@/export/cutListXlsx';
import { createLabelsPdf } from '@/export/exportWorkerClient';
import { writeWorkbookInWorker } from '@/export/xlsxWorkerClient';
import { cutListCopy as copy } from '@/i18n/cutList';
import { Button } from '@/ui/components/ui/button';
import { fieldClass } from '@/ui/forms/NumberField';
import { download } from './download';

interface CutListExportProps {
  readonly design: BuildResult;
  readonly project: Project;
  readonly catalog: Catalog;
}

const SCOPE_LABELS = {
  all: 'Wszystkie formatki',
  carcass: 'Korpus i wnętrze',
  fronts: 'Płyty na fronty',
};

const FILE_SUFFIX = { all: '', carcass: '-korpus', fronts: '-fronty' };

export function CutListExport({ design, project, catalog }: CutListExportProps) {
  const [busy, setBusy] = useState<'xlsx' | 'labels' | null>(null);
  const [failed, setFailed] = useState(false);
  const [scope, setScope] = useState<keyof typeof SCOPE_LABELS>('all');
  const orders = useMemo(() => boardOrderRows(project, design, catalog), [project, design, catalog]);
  const canSplit = orders.fronts.length > 0;
  const scopeToExport = canSplit ? scope : 'all';
  const rows = orders[scopeToExport];
  const blocked = design.diagnostics.some(({ severity }) => severity === 'error');
  const unavailable = !rows.length || blocked;

  async function exportFile(format: 'csv' | 'xlsx' | 'labels') {
    if (unavailable || busy) return;
    setFailed(false);
    const date = new Date();
    const exportedAt = date.toISOString();
    const input = { rows, catalog, profile: project.cuttingService, projectName: project.name, exportedAt };
    try {
      if (format !== 'csv') setBusy(format);
      if (format === 'labels') {
        const pdf = await createLabelsPdf(rows, design.panels, catalog, date);
        download(new Blob([pdf], { type: 'application/pdf' }), `etykiety${FILE_SUFFIX[scopeToExport]}.pdf`);
        return;
      }
      const blob =
        format === 'csv'
          ? new Blob([universalCsv(input)], { type: 'text/csv;charset=utf-8' })
          : await writeWorkbookInWorker(cutListWorkbookSheets(input));
      download(blob, `lista-formatek${FILE_SUFFIX[scopeToExport]}-${exportedAt.slice(0, 10)}.${format}`);
    } catch {
      setFailed(true);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="grid gap-3" aria-label={copy.exportHeading} aria-busy={Boolean(busy)}>
      <h3 className="font-medium text-sm">{copy.exportHeading}</h3>
      {canSplit && (
        <label className="grid gap-1 text-sm">
          Zakres zamówienia płyt
          <select
            className={fieldClass}
            value={scopeToExport}
            onChange={(event) => {
              const { value } = event.currentTarget;
              if (value === 'all' || value === 'carcass' || value === 'fronts') setScope(value);
            }}
          >
            {Object.entries(SCOPE_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={unavailable || Boolean(busy)}
          onClick={() => void exportFile('csv')}
        >
          {copy.downloadCsv}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={unavailable || Boolean(busy)}
          onClick={() => void exportFile('xlsx')}
        >
          {copy.downloadXlsx}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="col-span-2"
          disabled={unavailable || Boolean(busy)}
          onClick={() => void exportFile('labels')}
        >
          {copy.downloadLabels}
        </Button>
      </div>
      {busy && (
        <p className="text-muted-foreground text-sm" role="status">
          {busy === 'labels' ? copy.creatingLabels : copy.creating}
        </p>
      )}
      {unavailable && <p className="text-muted-foreground text-sm">{blocked ? copy.blocked : copy.empty}</p>}
      {failed && (
        <p className="text-destructive text-sm" role="alert">
          {copy.failed}
        </p>
      )}
    </section>
  );
}
