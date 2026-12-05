import { useState } from 'react';
import type { Catalog } from '@/core/catalog/types';
import type { BuildResult } from '@/core/engine/types';
import { PANEL_NAMES } from '@/core/outputs/labels';
import { geminiMachiningNotices } from '@/export/boardOrder';
import { runExportWorker } from '@/export/exportWorkerClient';
import { Button } from '@/ui/components/ui/button';
import { fieldClass } from '@/ui/forms/NumberField';
import { download } from './download';

interface DrillingExportProps {
  design: BuildResult;
  catalog: Catalog;
  projectName: string;
}

export function DrillingExport({ design, catalog, projectName }: DrillingExportProps) {
  const [partKey, setPartKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const panel = design.panels.find(({ key }) => key === partKey);
  const panels = panel ? [panel] : design.panels;
  const hasDiyHoles = panels.some(({ machining }) => machining.some(({ by }) => by === 'diy'));
  const notices = geminiMachiningNotices(
    panel
      ? design.sliding.filter((front) =>
          front.leaves.some((leaf) => leaf.fillings.some(({ key }) => key === panel.key)),
        )
      : design.sliding,
  );
  const blocked = design.diagnostics.some(({ severity }) => severity === 'error');
  const unavailable = busy || blocked || panels.length === 0;

  async function save(kind: 'cards' | 'templates') {
    if (unavailable || (kind === 'templates' && !hasDiyHoles)) return;
    setBusy(true);
    setFailed(false);
    try {
      const { drillingDocuments } = await import('@/drawings/drilling');
      const data = drillingDocuments(design, catalog, projectName, panel?.key);
      const bytes = await runExportWorker((api) => api.createDrillingPdf(kind, data, new Date()));
      const file = kind === 'cards' ? 'karty_wiercen' : 'szablony_1do1';
      download(new Blob([bytes], { type: 'application/pdf' }), `${file}.pdf`);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Wiercenie" aria-busy={busy} className="grid gap-3 text-sm">
      <h3 className="font-medium">Wiercenie</h3>
      <label className="grid gap-1">
        Formatki do wydruku
        <select
          className={fieldClass}
          value={panel?.key ?? ''}
          title={panel && `${design.partLabels[panel.key] ?? panel.key} · ${PANEL_NAMES[panel.role]}`}
          disabled={busy || !design.panels.length}
          onChange={(event) => {
            setPartKey(event.target.value);
            setFailed(false);
          }}
        >
          <option value="">Wszystkie formatki</option>
          {design.panels.map((part) => (
            <option key={part.key} value={part.key}>
              {design.partLabels[part.key] ?? part.key} · {PANEL_NAMES[part.role]}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" size="sm" variant="outline" disabled={unavailable} onClick={() => void save('cards')}>
          Karty wierceń PDF
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={unavailable || !hasDiyHoles}
          onClick={() => void save('templates')}
        >
          Szablony 1:1 PDF
        </Button>
      </div>
      {busy && <p role="status">Przygotowywanie PDF…</p>}
      {failed && (
        <p role="alert" className="text-destructive">
          Nie udało się przygotować PDF. Spróbuj ponownie.
        </p>
      )}
      {blocked ? (
        <p className="text-muted-foreground">Popraw błędy projektu, aby pobrać dokumentację wierceń.</p>
      ) : !panels.length ? (
        <p className="text-muted-foreground">Projekt nie zawiera formatek.</p>
      ) : !hasDiyHoles ? (
        notices.length === 0 && (
          <p className="text-muted-foreground">Wybrane formatki nie wymagają samodzielnego wiercenia.</p>
        )
      ) : (
        <p className="text-muted-foreground">
          Szablony drukuj w skali 100%. Przed wierceniem zmierz kwadrat 50 × 50 mm.
        </p>
      )}
      {!blocked &&
        notices.map((notice) => (
          <p key={notice} className="text-muted-foreground">
            {notice}
          </p>
        ))}
    </section>
  );
}
