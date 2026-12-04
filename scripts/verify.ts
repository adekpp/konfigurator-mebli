/**
 * Weryfikacja przed scaleniem (ADR 0007) — zastępuje CI na GitHubie.
 *
 * Sprawdza czystą kopię commita: tymczasowy `git worktree` (tylko pliki zatwierdzone, bez lokalnych `node_modules`
 * i wyników poprzednich buildów), instalacja z lockfile i wszystkie kontrole projektu, łącznie z E2E. Kroki działają
 * w środowisku bez śladów tego repozytorium i bez zmiennych z sekretami (`stepEnv`), z `CI=1` i z własnym wolnym
 * portem dla E2E.
 *
 * To nie jest piaskownica: kod commita (instalacja, testy, build) działa z uprawnieniami użytkownika, jak zwykłe
 * `pnpm test`. Dlatego `--pr` przyjmuje tylko PR-y z gałęzi tego repozytorium, nie z forków.
 *
 * Użycie:
 *   pnpm verify                     HEAD bieżącej gałęzi (sprawdzenie w trakcie pracy)
 *   pnpm verify <ref>               dowolny commit, gałąź albo tag
 *   pnpm verify --pr <nr>           HEAD PR-a z GitHuba; PR musi zawierać aktualną gałąź bazową; raport trafia do PR
 *                                   jako komentarz
 *   pnpm verify --pr <nr> --merge   jak wyżej, a przy zielonym wyniku squash merge (bramka scalania z CLAUDE.md)
 *   pnpm verify --keep              zostawia katalog weryfikacji do diagnozy (usunięcie: git worktree remove)
 *
 * Kod wyjścia: 0 — zielono (przy --merge także scalono); 1 — któryś krok nie przeszedł albo PR jest nieaktualny;
 * 2 — błędne wywołanie albo błąd skryptu.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { arch, release, tmpdir, type } from 'node:os';
import { join, posix, win32 } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface VerifyOptions {
  readonly ref: string;
  readonly pr: number | null;
  readonly merge: boolean;
  readonly keep: boolean;
}

export type StepStatus = 'ok' | 'fail' | 'skipped';

export interface StepResult {
  readonly name: string;
  readonly command: string;
  readonly status: StepStatus;
  readonly seconds: number;
}

export interface ReportMeta {
  readonly sha: string;
  /** Opis weryfikowanego commita, np. `HEAD` albo `HEAD PR #63`. */
  readonly target: string;
  /** Gałąź bazowa PR-a i jej commit w chwili sprawdzenia; `null` poza trybem `--pr`. */
  readonly base: { readonly ref: string; readonly sha: string } | null;
  readonly date: string;
  readonly environment: string;
  readonly seconds: number;
}

export interface PullRequestInfo {
  readonly number: number;
  readonly title: string;
  readonly body: string;
}

/** Kroki w czystej kopii — komendy z „Komend” w `CLAUDE.md` (test pilnuje, że skrypty istnieją w package.json). */
export const VERIFY_STEPS: readonly { readonly name: string; readonly args: readonly string[] }[] = [
  { name: 'Instalacja z lockfile', args: ['install', '--frozen-lockfile'] },
  { name: 'Licencje zależności produkcyjnych', args: ['licenses:check'] },
  { name: 'Lint i format (Biome)', args: ['lint'] },
  { name: 'Typy (tsc -b)', args: ['typecheck'] },
  { name: 'Testy (Vitest)', args: ['test'] },
  { name: 'Build (Vite)', args: ['build'] },
  { name: 'Budżet rozmiaru paczki', args: ['size:check'] },
  // Nic nie pobiera, gdy przeglądarka w wersji z lockfile jest już w pamięci podręcznej użytkownika.
  { name: 'Przeglądarka Playwright (chromium)', args: ['exec', 'playwright', 'install', 'chromium'] },
  { name: 'Testy E2E (Playwright)', args: ['e2e'] },
];

/** Wynik parsowania argumentów: opcje albo komunikat błędu dla użytkownika. */
export function parseArgs(argv: readonly string[]): VerifyOptions | { readonly error: string } {
  let ref: string | undefined;
  let pr: number | null = null;
  let merge = false;
  let keep = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] ?? '';
    if (arg === '--') continue;
    if (arg === '--keep') {
      keep = true;
    } else if (arg === '--merge') {
      merge = true;
    } else if (arg === '--pr') {
      const value = argv[i + 1];
      if (value === undefined || !/^[1-9]\d*$/.test(value)) return { error: 'Po --pr podaj numer PR-a, np. --pr 62.' };
      pr = Number(value);
      i += 1;
    } else if (arg.startsWith('-')) {
      return { error: `Nieznana opcja „${arg}”.` };
    } else if (ref === undefined) {
      ref = arg;
    } else {
      return { error: 'Podaj najwyżej jeden commit (ref).' };
    }
  }
  if (pr !== null && ref !== undefined) return { error: 'Podaj ref albo --pr, nie oba naraz.' };
  if (merge && pr === null) return { error: '--merge działa tylko z --pr <nr>.' };
  return { ref: ref ?? 'HEAD', pr, merge, keep };
}

export function formatSeconds(seconds: number): string {
  if (seconds < 60) return `${seconds.toFixed(1).replace('.', ',')} s`;
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)} min ${whole % 60} s`;
}

/** Wynik ogólny: zielony tylko wtedy, gdy wykonano kroki i każdy przeszedł. */
export function isGreen(results: readonly StepResult[]): boolean {
  return results.length > 0 && results.every((r) => r.status === 'ok');
}

const STATUS_LABEL: Readonly<Record<StepStatus, string>> = { ok: 'OK', fail: 'BŁĄD', skipped: 'nie uruchomiono' };

/** Raport Markdown do komentarza w PR — bez lokalnych ścieżek i danych użytkownika. */
export function formatReport(meta: ReportMeta, results: readonly StepResult[]): string {
  const lines = [
    `## Weryfikacja lokalna: ${isGreen(results) ? 'zielona' : 'CZERWONA'}`,
    '',
    `- Commit: \`${meta.sha}\` (${meta.target})`,
    ...(meta.base === null ? [] : [`- Gałąź bazowa: \`${meta.base.ref}\` @ \`${meta.base.sha}\``]),
    `- Data: ${meta.date}`,
    `- Środowisko: ${meta.environment}`,
    '- Metoda: `pnpm verify` (ADR 0007) — czysta kopia commita (`git worktree`), instalacja z lockfile, `CI=1`',
    '',
    '| Krok | Komenda | Wynik | Czas |',
    '|---|---|---|---|',
    ...results.map((r) => {
      const time = r.status === 'skipped' ? '–' : formatSeconds(r.seconds);
      return `| ${r.name} | \`${r.command}\` | ${STATUS_LABEL[r.status]} | ${time} |`;
    }),
    '',
    `Czas łączny: ${formatSeconds(meta.seconds)}`,
  ];
  return `${lines.join('\n')}\n`;
}

/** Nazwy zmiennych z sekretami (tokeny, klucze, hasła, GitHub, agent SSH) — kroki weryfikacji ich nie potrzebują. */
const SECRET_NAME = /(?:^|_)(?:TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIALS?|AUTH|KEY)(?:_|$)|^(?:GH|GITHUB)_/i;

/**
 * Środowisko kroków. `pnpm run` przekazuje skryptowi zmienne wskazujące na to repozytorium (`npm_*`,
 * `PNPM_SCRIPT_SRC_DIR`, `INIT_CWD`, `NODE_PATH`) i dopisuje jego `node_modules/.bin` do PATH — kopia ma korzystać
 * wyłącznie z własnych zależności, więc je usuwamy, podobnie jak zmienne z sekretami (`SECRET_NAME`).
 * `CI=1`: tryb nieinteraktywny i zakaz `.only` (Vitest, Playwright).
 */
export function stepEnv(
  env: Readonly<Record<string, string | undefined>>,
  repoRoot: string,
  windows: boolean,
): Record<string, string> {
  const path = windows ? win32 : posix;
  const normalize = (p: string): string => {
    const normalized = path.normalize(p).replace(/[\\/]+$/, '');
    return windows ? normalized.toLowerCase() : normalized;
  };
  const root = normalize(repoRoot);
  const insideRepo = (entry: string): boolean => {
    const normalized = normalize(entry);
    return normalized === root || normalized.startsWith(`${root}${path.sep}`);
  };
  const dropped = new Set(['PNPM_SCRIPT_SRC_DIR', 'INIT_CWD', 'NODE_PATH', 'CI']);
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(env)) {
    const upper = key.toUpperCase();
    if (value === undefined || upper.startsWith('NPM_') || dropped.has(upper) || SECRET_NAME.test(key)) continue;
    result[key] =
      upper === 'PATH'
        ? value
            .split(path.delimiter)
            .filter((entry) => entry !== '' && !insideRepo(entry))
            .join(path.delimiter)
        : value;
  }
  result.CI = '1';
  return result;
}

/**
 * Wiadomość squash merge w stylu historii repozytorium: „<tytuł PR> (#nr)”, w treści odnośniki zamykające z opisu PR
 * („Closes #…”) i trailery `Co-Authored-By` z commitów PR-a, bez powtórzeń.
 */
export function squashMessage(
  pr: PullRequestInfo,
  commitTrailers: readonly string[],
): { readonly subject: string; readonly body: string } {
  const closes = [...pr.body.matchAll(/\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#(\d+)\b/gi)].map(
    (match) => `Closes #${match[1]}`,
  );
  const trailers = commitTrailers.map((line) => line.trim()).filter((line) => /^co-authored-by:\s*\S/i.test(line));
  const body = [[...new Set(closes)].join('\n'), [...new Set(trailers)].join('\n')]
    .filter((part) => part !== '')
    .join('\n\n');
  return { subject: `${pr.title} (#${pr.number})`, body };
}

// ---------------------------------------------------------------------------------------------------------------
// Wykonanie (git, gh, pnpm) — poza testami jednostkowymi.

const IS_WINDOWS = process.platform === 'win32';
const REPO_ROOT = fileURLToPath(new URL('../', import.meta.url));

/** git albo gh w tym repozytorium; zwraca stdout, a kod różny od 0 zamienia na wyjątek z treścią stderr. */
function run(command: string, args: readonly string[], input?: string): string {
  const result = spawnSync(command, args, {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    ...(input === undefined ? {} : { input }),
  });
  if (result.error) throw new Error(`${command} ${args.join(' ')}: ${result.error.message}`);
  if (result.status !== 0) {
    const stderr = result.stderr.trim();
    throw new Error(`${command} ${args.join(' ')} zakończył się kodem ${result.status}${stderr ? `: ${stderr}` : ''}`);
  }
  return result.stdout.trim();
}

/**
 * Krok `pnpm` w kopii. Na Windows `pnpm` to skrypt `.cmd`, który wymaga powłoki — przekazujemy wtedy jedno polecenie
 * tekstowe (argumenty kroków są stałe i bez spacji; tablica argumentów razem z `shell: true` jest w Node przestarzała).
 */
function runPnpm(args: readonly string[], cwd: string, env: Record<string, string>): boolean {
  const options = { cwd, env, stdio: 'inherit' } as const;
  const result = IS_WINDOWS
    ? spawnSync(`pnpm ${args.join(' ')}`, { ...options, shell: true })
    : spawnSync('pnpm', args, options);
  return result.status === 0;
}

function describeEnvironment(): string {
  const pnpm = IS_WINDOWS
    ? spawnSync('pnpm --version', { encoding: 'utf8', shell: true })
    : spawnSync('pnpm', ['--version'], { encoding: 'utf8' });
  const version = pnpm.status === 0 ? pnpm.stdout.trim() : '?';
  return `${type()} ${release()} (${arch()}), Node ${process.version}, pnpm ${version}`;
}

interface PullRequestTarget extends PullRequestInfo {
  readonly baseRef: string;
  readonly headRef: string;
}

interface Target {
  readonly sha: string;
  readonly description: string;
  readonly pr: PullRequestTarget | null;
}

function resolveTarget(options: VerifyOptions): Target {
  if (options.pr === null) {
    const resolved = spawnSync('git', ['rev-parse', '--verify', '--quiet', `${options.ref}^{commit}`], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
    });
    if (resolved.status !== 0) throw new Error(`Nie znaleziono commita „${options.ref}”.`);
    const sha = resolved.stdout.trim();
    return { sha, description: sha.startsWith(options.ref) ? 'commit' : options.ref, pr: null };
  }
  const fields = 'number,title,body,state,isCrossRepository,headRefOid,headRefName,baseRefName';
  const info = JSON.parse(run('gh', ['pr', 'view', String(options.pr), '--json', fields])) as PullRequestInfo & {
    readonly state: string;
    readonly isCrossRepository: boolean;
    readonly headRefOid: string;
    readonly headRefName: string;
    readonly baseRefName: string;
  };
  if (info.state !== 'OPEN') throw new Error(`PR #${info.number} nie jest otwarty (stan: ${info.state}).`);
  if (info.isCrossRepository) {
    throw new Error(
      `PR #${info.number} pochodzi z innego repozytorium (fork) — jego kodu nie uruchamiamy na tej maszynie.`,
    );
  }
  // HEAD PR-a może nie istnieć lokalnie (np. wypchnięty z innej kopii) — pobieramy go razem z gałęzią bazową.
  run('git', ['fetch', '--quiet', 'origin', info.baseRefName, `pull/${info.number}/head`]);
  run('git', ['cat-file', '-e', `${info.headRefOid}^{commit}`]);
  return {
    sha: info.headRefOid,
    description: `HEAD PR #${info.number}`,
    pr: {
      number: info.number,
      title: info.title,
      body: info.body,
      baseRef: info.baseRefName,
      headRef: info.headRefName,
    },
  };
}

/** PR zawiera aktualną gałąź bazową — wtedy squash merge daje dokładnie to drzewo plików, które sprawdziliśmy. */
function containsBase(baseRef: string, sha: string): boolean {
  return spawnSync('git', ['merge-base', '--is-ancestor', `origin/${baseRef}`, sha], { cwd: REPO_ROOT }).status === 0;
}

function removeWorktree(dir: string): void {
  const removed = spawnSync('git', ['worktree', 'remove', '--force', dir], { cwd: REPO_ROOT, encoding: 'utf8' });
  if (removed.status !== 0) {
    // Windows: pliki w node_modules bywają chwilowo zablokowane — usuwamy z ponawianiem i porządkujemy listę worktree.
    rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
    spawnSync('git', ['worktree', 'prune'], { cwd: REPO_ROOT });
  }
}

/** Wolny port dla `vite preview` w E2E — równoległe weryfikacje (np. dwóch agentów) nie walczą o stały port. */
function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address !== null ? address.port : 0;
      server.close(() => (port > 0 ? resolve(port) : reject(new Error('Brak wolnego portu dla E2E.'))));
    });
  });
}

async function main(): Promise<number> {
  const options = parseArgs(process.argv.slice(2));
  if ('error' in options) {
    console.error(options.error);
    return 2;
  }
  const started = performance.now();
  const target = resolveTarget(options);
  const { pr } = target;
  const results: StepResult[] = [];

  if (pr === null && run('git', ['status', '--porcelain']) !== '') {
    console.warn('Uwaga: kopia robocza ma niezatwierdzone zmiany — weryfikacja ich nie obejmuje (tylko commit).');
  }
  const base =
    pr === null ? null : { ref: `origin/${pr.baseRef}`, sha: run('git', ['rev-parse', `origin/${pr.baseRef}`]) };
  if (pr !== null) {
    const upToDate = containsBase(pr.baseRef, target.sha);
    results.push({
      name: `PR zawiera aktualny origin/${pr.baseRef}`,
      command: `git merge-base --is-ancestor origin/${pr.baseRef} <HEAD PR>`,
      status: upToDate ? 'ok' : 'fail',
      seconds: 0,
    });
    if (!upToDate) {
      console.error(`PR #${pr.number} nie zawiera aktualnego origin/${pr.baseRef} — scal go do gałęzi PR-a i powtórz.`);
    }
  }

  const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'konfigurator-verify-')));
  const dir = join(root, 'repo');
  const env = { ...stepEnv(process.env, REPO_ROOT, IS_WINDOWS), E2E_PORT: String(await findFreePort()) };
  console.log(`Weryfikacja ${target.sha} (${target.description}) w ${dir}`);
  try {
    // Nieaktualny PR: wszystkie kroki zostaną pominięte, więc kopia nie jest potrzebna.
    if (results.every((r) => r.status === 'ok'))
      run('git', ['worktree', 'add', '--detach', '--quiet', dir, target.sha]);
    for (const step of VERIFY_STEPS) {
      const command = `pnpm ${step.args.join(' ')}`;
      if (results.some((r) => r.status !== 'ok')) {
        results.push({ name: step.name, command, status: 'skipped', seconds: 0 });
        continue;
      }
      console.log(`\n=== ${step.name}: ${command}`);
      const stepStarted = performance.now();
      const ok = runPnpm(step.args, dir, env);
      results.push({
        name: step.name,
        command,
        status: ok ? 'ok' : 'fail',
        seconds: (performance.now() - stepStarted) / 1000,
      });
    }
  } finally {
    if (options.keep) {
      console.log(`\nKatalog weryfikacji zostaje (--keep): ${dir}\nUsunięcie: git worktree remove --force "${dir}"`);
    } else {
      removeWorktree(dir);
      rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
    }
  }

  const green = isGreen(results);
  const report = formatReport(
    {
      sha: target.sha,
      target: target.description,
      base,
      date: new Date().toISOString(),
      environment: describeEnvironment(),
      seconds: (performance.now() - started) / 1000,
    },
    results,
  );
  console.log(`\n${report}`);
  if (pr === null) return green ? 0 : 1;

  // Treść komentarza przez stdin — bez pliku tymczasowego.
  run('gh', ['pr', 'comment', String(pr.number), '--body-file', '-'], report);
  console.log(`Raport dodany jako komentarz w PR #${pr.number}.`);
  if (!options.merge) return green ? 0 : 1;
  if (!green) {
    console.error(`PR #${pr.number} nie został scalony: weryfikacja jest czerwona.`);
    return 1;
  }

  // Gałąź bazowa mogła się zmienić w trakcie weryfikacji — scalamy tylko wtedy, gdy PR nadal ją zawiera.
  run('git', ['fetch', '--quiet', 'origin', pr.baseRef]);
  if (!containsBase(pr.baseRef, target.sha)) {
    console.error(`PR #${pr.number} nie został scalony: origin/${pr.baseRef} zmienił się w trakcie weryfikacji.`);
    return 1;
  }
  const trailers = run('git', [
    'log',
    '--format=%(trailers:key=Co-Authored-By)',
    `origin/${pr.baseRef}..${target.sha}`,
  ]);
  const message = squashMessage(pr, trailers.split(/\r?\n/));
  // --match-head-commit: GitHub odrzuci scalenie, jeśli HEAD PR-a zmienił się po weryfikacji.
  run('gh', [
    'pr',
    'merge',
    String(pr.number),
    '--squash',
    '--match-head-commit',
    target.sha,
    '--subject',
    message.subject,
    '--body',
    message.body,
  ]);
  console.log(`PR #${pr.number} scalony (squash): ${message.subject}`);
  const deleted = spawnSync('git', ['push', '--quiet', 'origin', '--delete', pr.headRef], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  });
  if (deleted.status !== 0) console.warn(`Nie usunięto gałęzi ${pr.headRef} na GitHubie: ${deleted.stderr.trim()}`);
  console.log(`Lokalnie: git switch ${pr.baseRef} && git pull --ff-only && git branch -D ${pr.headRef}`);
  return 0;
}

if (import.meta.main) {
  try {
    process.exitCode = await main();
  } catch (error) {
    console.error(`Błąd weryfikacji: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 2;
  }
}
