import { transfer } from 'comlink';
import type { Catalog } from '@/core/catalog/types';
import type { BuildResult } from '@/core/engine/types';
import type { Project } from '@/core/model/schema';
import { slidingDoorDocuments } from '@/core/outputs/slidingDoors';
import { drillingDocuments } from '@/drawings/drilling';
import type { MaterialLayout } from '@/nesting/materials';
import { assemblyImageBuffers } from './assemblyManualClient';
import { cutListWorkbookSheets } from './cutListXlsx';
import type { AssemblyManualRequest } from './exportWorkerApi';
import { runExportWorker } from './exportWorkerClient';
import { hardwareListWorkbookSheet } from './hardwareListXlsx';
import { computeNesting } from './nestingWorkerClient';
import { type PackageAsset, preparePackagePlan } from './packagePlan';
import { panelLabels } from './pdf/labelsData';
import { doorOrderForm, slidingDoorCutSheets } from './slidingDoorFiles';
import type { WorkbookSheet } from './xlsxCells';
import { writeWorkbookInWorker } from './xlsxWorkerClient';

interface PackageSnapshot {
  project: Project;
  design: BuildResult;
  catalog: Catalog;
  layouts?: readonly MaterialLayout[] | null | undefined;
}

/** Wszystkie dokumenty opisują migawkę widoczną w chwili pobierania paczki. */
export async function createProjectPackage(
  { project, design, catalog, layouts: cachedLayouts }: PackageSnapshot,
  previewPng: Uint8Array<ArrayBuffer>,
  creationDate: Date,
  prepareManual: () => Promise<AssemblyManualRequest>,
): Promise<Uint8Array<ArrayBuffer>> {
  const layouts = cachedLayouts ?? (await computeNesting(design.cutList, catalog, project.cuttingService));
  const doors = slidingDoorDocuments(project, design, catalog);
  const exportedAt = creationDate.toISOString();
  const { boards, ...plan } = preparePackagePlan({ project, design, catalog, doors, layouts, exportedAt });
  const manual = plan.binaries.includes('assemblyManualPdf') ? await prepareManual() : undefined;
  const assets: Partial<Record<PackageAsset, Uint8Array<ArrayBuffer>>> = { previewPng };
  const workbooks = new Map<PackageAsset, WorkbookSheet[]>();
  const cutList = {
    catalog,
    profile: project.cuttingService,
    projectName: project.name,
    exportedAt,
  };
  workbooks.set('cutListXlsx', [
    ...cutListWorkbookSheets({ ...cutList, rows: boards.carcass }, boards.fronts.length ? 'Korpus - ' : ''),
    ...cutListWorkbookSheets({ ...cutList, rows: boards.fronts }, 'Fronty - '),
  ]);
  if (plan.binaries.includes('doorCutsXlsx')) workbooks.set('doorCutsXlsx', slidingDoorCutSheets(doors));
  if (plan.binaries.includes('hardwareXlsx'))
    workbooks.set('hardwareXlsx', [hardwareListWorkbookSheet(design.bom, catalog)]);
  for (const [asset, sheets] of workbooks) {
    const blob = await writeWorkbookInWorker(sheets);
    assets[asset] = new Uint8Array(await blob.arrayBuffer());
  }
  const request = {
    plan,
    assets,
    creationDate,
    labels: panelLabels(design.cutList, design.panels, catalog),
    nesting: { projectName: project.name, profileName: project.cuttingService.name, layouts },
    doorOrder: doorOrderForm(doors),
    drilling: drillingDocuments(design, catalog, project.name),
    ...(manual && { manual }),
  };
  return runExportWorker((api) =>
    api.createProjectPackage(
      transfer(request, [
        ...Object.values(assets).map((bytes) => bytes.buffer),
        ...(manual ? assemblyImageBuffers(manual) : []),
      ]),
    ),
  );
}
