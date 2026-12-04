import type { Diagnostic } from '@/core/engine/types';
import type { Project } from '@/core/model/schema';

/** Akceptacja dotyczy komunikatu, jego parametrów i wskazanych elementów, niezależnie od kolejności danych. */
export function diagnosticFingerprint({ ruleId, severity, key, params, targets }: Diagnostic): string {
  const entries = Object.keys(params)
    .sort()
    .map((name) => [name, params[name]]);
  const parts = [...new Set(targets.parts)].sort();
  const nodes = [...new Set(targets.nodes)].sort();
  return JSON.stringify([ruleId, severity, key, entries, parts, nodes]);
}

/** Usuwa wyłącznie akceptacje celujące w usunięte części lub węzły; zachowuje inne formaty odcisków zapisu. */
export function withoutRemovedTargets(fingerprints: string[], prefix: string, ids: ReadonlySet<string>): string[] {
  return fingerprints.filter((fingerprint) => {
    try {
      const fields: unknown = JSON.parse(fingerprint);
      if (!Array.isArray(fields) || !Array.isArray(fields[4]) || !Array.isArray(fields[5])) return true;
      return (
        !fields[4].some((part: unknown) => typeof part === 'string' && part.startsWith(prefix)) &&
        !fields[5].some((id: unknown) => typeof id === 'string' && ids.has(id))
      );
    } catch {
      return true;
    }
  });
}

export function canAcceptDiagnostic(diagnostic: Diagnostic): boolean {
  return diagnostic.severity !== 'error';
}

/** Błędy pozostają aktywne nawet wtedy, gdy importowany plik zawiera ich odcisk. */
export function activeDiagnostics(
  project: Pick<Project, 'acceptedDiagnostics'>,
  diagnostics: readonly Diagnostic[],
): readonly Diagnostic[] {
  if (!project.acceptedDiagnostics?.length) return diagnostics;
  const accepted = new Set(project.acceptedDiagnostics);
  return diagnostics.filter((issue) => !canAcceptDiagnostic(issue) || !accepted.has(diagnosticFingerprint(issue)));
}
