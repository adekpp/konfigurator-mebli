import { type Zippable, zipSync } from 'fflate';
import { PACKAGE_ASSETS, type PackageAsset, type PackagePlan } from './packageManifest';

/** Worker dostaje gotowe dokumenty z jednego projektu. PDF, PNG i XLSX mają już własną kompresję. */
export function composePackageZip(
  plan: PackagePlan,
  assets: Partial<Record<PackageAsset, Uint8Array>>,
): Uint8Array<ArrayBuffer> {
  const files: Zippable = {};
  const encoder = new TextEncoder();
  for (const [path, content] of Object.entries(plan.textFiles)) files[path] = encoder.encode(content);
  for (const id of plan.binaries) {
    const bytes = assets[id];
    if (!bytes?.byteLength) throw new Error(`Brak pliku w paczce: ${PACKAGE_ASSETS[id]}.`);
    files[PACKAGE_ASSETS[id]] = [bytes, { level: 0 }];
  }
  return zipSync(files, { level: 6 });
}
