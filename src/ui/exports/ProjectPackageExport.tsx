import { Download, FileText } from 'lucide-react';
import { useState } from 'react';
import type { Catalog } from '@/core/catalog/types';
import type { BuildResult } from '@/core/engine/types';
import type { Project } from '@/core/model/schema';
import { activeDiagnostics } from '@/core/validation/acceptance';
import { assemblyLimitations } from '@/export/assemblyAvailability';
import { geminiMachiningNotices } from '@/export/boardOrder';
import type { AssemblyManualRequest } from '@/export/exportWorkerApi';
import { formatBuildDiagnostic } from '@/i18n/pl';
import type { MaterialLayout } from '@/nesting/materials';
import { Button } from '@/ui/components/ui/button';
import { download } from './download';
import { projectPreviewPng } from './projectPreview';

interface PackageProps {
  project: Project;
  design: BuildResult;
  catalog: Catalog;
  layouts: readonly MaterialLayout[] | null | undefined;
}

export default function ProjectPackageExport(props: PackageProps) {
  const { project, design, layouts } = props;
  const [busy, setBusy] = useState<'zip' | 'manual' | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [failure, setFailure] = useState<{ project: Project; message: string } | null>(null);
  const diagnostics = activeDiagnostics(project, design.diagnostics);
  const errors = [
    ...new Set(diagnostics.filter((d) => d.severity === 'error').map((d) => formatBuildDiagnostic(d.key, d.params))),
  ];
  const warnings = [
    ...new Set(diagnostics.filter((d) => d.severity === 'warning').map((d) => formatBuildDiagnostic(d.key, d.params))),
  ];
  const unplaced = layouts?.flatMap((material) => material.unplaced.map((part) => part.label)) ?? [];
  const empty = !design.panels.length;
  const blocked = errors.length > 0 || empty || unplaced.length > 0;
  const limitations = assemblyLimitations(project, design.assemblyPlan);
  const sliding = design.sliding.length > 0;
  const machiningNotices = geminiMachiningNotices(design.sliding);

  async function prepareManual(): Promise<AssemblyManualRequest> {
    const [{ assemblyManualData }, { renderAssemblyImages }] = await Promise.all([
      import('@/export/assemblyManualData'),
      import('@/render/three/assemblyImages'),
    ]);
    const data = assemblyManualData(project, design, props.catalog);
    const images = await renderAssemblyImages(design, props.catalog, (done, total) => setProgress({ done, total }));
    return { data, images };
  }

  async function save(kind: 'zip' | 'manual') {
    if (busy || (kind === 'zip' ? blocked : limitations.length > 0)) return;
    setBusy(kind);
    setProgress(null);
    setFailure(null);
    try {
      const creationDate = new Date();
      if (kind === 'manual') {
        const [{ createAssemblyManualPdf }, manual] = await Promise.all([
          import('@/export/assemblyManualClient'),
          prepareManual(),
        ]);
        const pdf = await createAssemblyManualPdf(manual, creationDate);
        download(new Blob([pdf], { type: 'application/pdf' }), 'instrukcja_montazu.pdf');
        return;
      }
      const [{ createProjectPackage }, preview] = await Promise.all([
        import('@/export/projectPackageClient'),
        projectPreviewPng(project, design),
      ]);
      const archive = await createProjectPackage(props, preview, creationDate, prepareManual);
      download(new Blob([archive], { type: 'application/zip' }), 'dokumentacja_projektu.zip');
    } catch (error) {
      const message =
        error instanceof Error && error.name === 'RangeError'
          ? error.message
          : kind === 'zip'
            ? 'Nie udało się przygotować paczki. Spróbuj ponownie.'
            : 'Nie udało się przygotować instrukcji montażu. Spróbuj ponownie.';
      setFailure({ project, message });
    } finally {
      setBusy(null);
      setProgress(null);
    }
  }

  return (
    <section aria-label="Paczka projektu" aria-busy={Boolean(busy)} className="grid gap-4 text-sm">
      <div className="grid gap-3 rounded-xl border bg-secondary p-4">
        <div className="grid gap-1">
          <h3 className="font-semibold text-base">Paczka projektu</h3>
          <p className="text-muted-foreground">Formatki, lista okuć i dokumentacja montażowa w jednym pliku.</p>
        </div>
        <Button type="button" className="min-h-10" disabled={Boolean(busy) || blocked} onClick={() => void save('zip')}>
          <Download aria-hidden="true" />
          Pobierz paczkę ZIP
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={Boolean(busy) || Boolean(limitations.length)}
          onClick={() => void save('manual')}
        >
          <FileText aria-hidden="true" />
          Pobierz instrukcję montażu PDF
        </Button>
        <details className="text-muted-foreground text-xs">
          <summary className="cursor-pointer rounded-sm py-1 font-medium text-foreground focus-visible:outline-2">
            Co zawiera paczka
          </summary>
          <ul className="mt-1 grid list-disc gap-1 ps-4">
            <li>Formatki korpusu i wnętrza oraz osobne arkusze na fronty.</li>
            {sliding && (
              <li>
                Zamówienie skrzydeł na wymiar. Jeśli wykonawca dostarcza wypełnienia, pomiń je przy zamawianiu płyt.
              </li>
            )}
            <li>Lista okuć, karty wierceń i instrukcja montażu.</li>
          </ul>
        </details>
      </div>
      {machiningNotices.length > 0 && (
        <details className="rounded-lg border border-warning/35 bg-warning/5 p-3">
          <summary className="cursor-pointer rounded-sm font-medium focus-visible:outline-2">
            Uzgodnij obróbkę drzwi przesuwnych
          </summary>
          <div className="mt-2 grid gap-2 text-muted-foreground text-xs">
            {machiningNotices.map((notice) => (
              <p key={notice}>{notice}</p>
            ))}
          </div>
        </details>
      )}
      {limitations.length > 0 && !empty && (
        <div>
          <p className="font-medium">Instrukcja montażu jest niedostępna.</p>
          <ul className="ms-4 list-disc">
            {limitations.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
          {!blocked && <p>Możesz pobrać paczkę ZIP z pozostałymi plikami produkcyjnymi.</p>}
        </div>
      )}
      {errors.length > 0 && (
        <details open className="text-destructive">
          <summary className="cursor-pointer">Popraw błędy projektu ({errors.length})</summary>
          <ul className="mt-2 grid list-disc gap-1 ps-4">
            {errors.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </details>
      )}
      {!errors.length && empty && <p className="text-muted-foreground">Dodaj mebel, aby pobrać paczkę projektu.</p>}
      {unplaced.length > 0 && (
        <p className="text-destructive">
          Formatki poza arkuszem: {unplaced.join(', ')}. Sprawdź wymiary płyt i okrawanie w profilu hurtowni.
        </p>
      )}
      {warnings.length > 0 && (
        <details className="text-warning">
          <summary className="cursor-pointer">Ostrzeżenia projektu ({warnings.length})</summary>
          <ul className="mt-2 grid list-disc gap-1 ps-4">
            {warnings.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </details>
      )}
      {busy && (
        <div role="status" className="grid gap-1">
          {progress && progress.done < progress.total ? (
            <>
              <span>
                Ilustracje montażowe · {progress.done} z {progress.total}
              </span>
              <progress
                aria-label="Ilustracje montażowe"
                value={progress.done}
                max={progress.total}
                className="w-full"
              />
            </>
          ) : (
            <span>
              {busy === 'zip' ? 'Przygotowywanie dokumentów i paczki ZIP…' : 'Przygotowywanie instrukcji montażu PDF…'}
            </span>
          )}
        </div>
      )}
      {failure?.project === project && (
        <p role="alert" className="text-destructive">
          {failure.message}
        </p>
      )}
    </section>
  );
}
