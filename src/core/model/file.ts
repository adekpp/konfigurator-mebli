/**
 * Koperta pliku projektu (`projekt.json`, autozapis, link udostępniania):
 * `{ format, schemaVersion, catalogVersion, appVersion, project }`.
 *
 * Moduł czysty: wersję aplikacji podaje wywołujący, a odczyt pliku z dysku należy do warstwy `persistence`.
 */
import { z } from 'zod';
import { MIGRATIONS, type MigrateError, type MigrationRegistry, migrate } from './migrations';
import { type Project, SCHEMA_VERSION } from './schema';
import { parseProject, parseWith, type SchemaIssue } from './validate';

export const PROJECT_FILE_FORMAT = 'konfigurator-mebli/projekt';

export interface ProjectFile {
  readonly format: typeof PROJECT_FILE_FORMAT;
  readonly schemaVersion: number;
  /** Informacyjnie (np. do podglądu pliku bez parsowania projektu); obowiązuje `project.catalogVersion`. */
  readonly catalogVersion: string;
  readonly appVersion: string;
  readonly project: Project;
}

const EnvelopeSchema = z.strictObject({
  format: z.literal(PROJECT_FILE_FORMAT),
  schemaVersion: z.int().min(0),
  catalogVersion: z.string().min(1),
  appVersion: z.string().min(1),
  project: z.record(z.string(), z.unknown()),
});

export function encodeProjectFile(project: Project, appVersion: string): ProjectFile {
  return {
    format: PROJECT_FILE_FORMAT,
    schemaVersion: project.schemaVersion,
    catalogVersion: project.catalogVersion,
    appVersion,
    project,
  };
}

export type DecodeError =
  | { readonly kind: 'notJson' }
  | { readonly kind: 'notProjectFile'; readonly issues: SchemaIssue[] }
  | MigrateError
  | { readonly kind: 'invalidProject'; readonly issues: SchemaIssue[] };

export type DecodeResult =
  | { readonly ok: true; readonly project: Project; readonly migratedFrom: number | null }
  | { readonly ok: false; readonly error: DecodeError };

export interface DecodeOptions {
  /** Wersja docelowa i rejestr kroków (domyślnie bieżące; inne wartości tylko w testach). */
  readonly targetVersion?: number;
  readonly migrations?: MigrationRegistry;
}

/** Odczytuje kopertę (już sparsowany JSON), migruje projekt do bieżącej wersji i waliduje go. */
export function decodeProjectFile(input: unknown, options: DecodeOptions = {}): DecodeResult {
  const envelope = parseWith(EnvelopeSchema, input);
  if (!envelope.ok) return { ok: false, error: { kind: 'notProjectFile', issues: envelope.issues } };

  const { schemaVersion, project: raw } = envelope.value;
  const target = options.targetVersion ?? SCHEMA_VERSION;
  const migrated = migrate(raw, schemaVersion, target, options.migrations ?? MIGRATIONS);
  if (!migrated.ok) return { ok: false, error: migrated.error };

  const project = parseProject(migrated.raw);
  if (!project.ok) return { ok: false, error: { kind: 'invalidProject', issues: project.issues } };
  return { ok: true, project: project.value, migratedFrom: schemaVersion === target ? null : schemaVersion };
}

/** Jak `decodeProjectFile`, ale z tekstu pliku. */
export function decodeProjectJson(text: string, options: DecodeOptions = {}): DecodeResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: { kind: 'notJson' } };
  }
  return decodeProjectFile(data, options);
}
