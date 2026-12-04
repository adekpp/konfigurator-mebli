import { useState } from 'react';
import type { Catalog } from '@/core/catalog/types';
import type { Diagnostic } from '@/core/engine/types';
import type { Project } from '@/core/model/schema';
import { universalCsv } from '@/core/outputs/exporters/universalCsv';
import type { CutListRow } from '@/core/outputs/types';
import { makeCutListWorkbook } from '@/export/cutListXlsx';
import { cutListCopy as copy } from '@/i18n/cutList';
import { Button } from '@/ui/components/ui/button';

interface CutListExportProps {
  readonly rows: readonly CutListRow[];
  readonly project: Project;
  readonly catalog: Catalog;
  readonly diagnostics: readonly Diagnostic[];
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export function CutListExport({ rows, project, catalog, diagnostics }: CutListExportProps) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const blocked = diagnostics.some(({ severity }) => severity === 'error');
  const unavailable = !rows.length || blocked;

  async function exportFile(format: 'csv' | 'xlsx') {
    if (unavailable || busy) return;
    setFailed(false);
    const exportedAt = new Date().toISOString();
    const input = { rows, catalog, profile: project.cuttingService, projectName: project.name, exportedAt };
    try {
      if (format === 'xlsx') setBusy(true);
      const blob =
        format === 'csv'
          ? new Blob([universalCsv(input)], { type: 'text/csv;charset=utf-8' })
          : await makeCutListWorkbook(input);
      download(blob, `lista-formatek-${exportedAt.slice(0, 10)}.${format}`);
    } catch {
      setFailed(true);
    } finally {
      if (format === 'xlsx') setBusy(false);
    }
  }

  return (
    <section className="grid gap-3" aria-label={copy.exportHeading} aria-busy={busy}>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" size="sm" disabled={unavailable || busy} onClick={() => void exportFile('csv')}>
          {copy.downloadCsv}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={unavailable || busy}
          onClick={() => void exportFile('xlsx')}
        >
          {copy.downloadXlsx}
        </Button>
      </div>
      {busy && (
        <p className="text-muted-foreground text-sm" role="status">
          {copy.creating}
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
