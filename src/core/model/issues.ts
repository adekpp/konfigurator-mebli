export interface SchemaIssue {
  /** Ścieżka w danych, np. `units[0].bodies[0].tiers[0].interior.sizes`; pusta oznacza cały obiekt. */
  readonly path: string;
  readonly message: string;
}

/** Formatowanie istniejących błędów, również w UI i workerach bez walidatora projektu. */
export function formatIssues(issues: readonly SchemaIssue[]): string[] {
  return issues.map((i) => (i.path === '' ? i.message : `${i.path}: ${i.message}`));
}
