import { useState } from 'react';
import type { Catalog } from '@/core/catalog/types';
import type { BuildResult } from '@/core/engine/types';
import type { Project } from '@/core/model/schema';
import { activeDiagnostics } from '@/core/validation/acceptance';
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
  const [busy, setBusy] = useState(false);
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

  async function save() {
    if (busy || blocked) return;
    setBusy(true);
    setFailure(null);
    try {
      const creationDate = new Date();
      const [{ createProjectPackage }, preview] = await Promise.all([
        import('@/export/projectPackageClient'),
        projectPreviewPng(project, design),
      ]);
      const archive = await createProjectPackage(props, preview, creationDate);
      download(new Blob([archive], { type: 'application/zip' }), 'dokumentacja_projektu.zip');
    } catch (error) {
      const message =
        error instanceof Error && error.name === 'RangeError'
          ? error.message
          : 'Nie udało się przygotować paczki. Spróbuj ponownie.';
      setFailure({ project, message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Paczka projektu" aria-busy={busy} className="grid gap-3 border-b pb-5 text-sm">
      <h3 className="font-semibold">Paczka projektu</h3>
      <p className="text-muted-foreground">
        Pliki dla wykonawców, lista zakupów, dokumentacja wierceń i kopia projektu z podglądem.
      </p>
      <Button type="button" disabled={busy || blocked} onClick={() => void save()}>
        Pobierz paczkę ZIP
      </Button>
      {errors.length > 0 && (
        <details className="text-destructive">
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
      {busy && <p role="status">Przygotowywanie dokumentów i paczki ZIP…</p>}
      {failure?.project === project && (
        <p role="alert" className="text-destructive">
          {failure.message}
        </p>
      )}
    </section>
  );
}
