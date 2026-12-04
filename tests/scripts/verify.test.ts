/**
 * Testy weryfikacji lokalnej (scripts/verify.ts, issue #62, ADR 0007) — czysta logika, bez git, gh i pnpm.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  formatReport,
  formatSeconds,
  isGreen,
  parseArgs,
  type ReportMeta,
  type StepResult,
  squashMessage,
  stepEnv,
  VERIFY_STEPS,
} from '../../scripts/verify';

describe('parseArgs', () => {
  it('domyślnie weryfikuje HEAD bez scalania', () => {
    expect(parseArgs([])).toEqual({ ref: 'HEAD', pr: null, merge: false, keep: false });
  });

  it('przyjmuje ref, --keep i pomija separator --', () => {
    expect(parseArgs(['--', 'issue/62-weryfikacja', '--keep'])).toEqual({
      ref: 'issue/62-weryfikacja',
      pr: null,
      merge: false,
      keep: true,
    });
  });

  it('przyjmuje --pr z numerem i --merge w dowolnej kolejności', () => {
    expect(parseArgs(['--merge', '--pr', '63'])).toEqual({ ref: 'HEAD', pr: 63, merge: true, keep: false });
  });

  it.each([
    [['--pr'], 'Po --pr'],
    [['--pr', 'abc'], 'Po --pr'],
    [['--pr', '0'], 'Po --pr'],
    [['--pr', '--merge'], 'Po --pr'],
    [['--merge'], '--merge działa tylko z --pr'],
    [['--pr', '5', 'main'], 'nie oba'],
    [['main', 'HEAD~1'], 'najwyżej jeden'],
    [['--force'], 'Nieznana opcja „--force”'],
  ])('odrzuca %j', (argv, message) => {
    const parsed = parseArgs(argv);
    expect('error' in parsed ? parsed.error : '').toContain(message);
  });
});

describe('formatSeconds', () => {
  it.each([
    [0.04, '0,0 s'],
    [12.345, '12,3 s'],
    [61, '1 min 1 s'],
    [125.6, '2 min 6 s'],
  ])('%s s → %s', (seconds, text) => {
    expect(formatSeconds(seconds)).toBe(text);
  });
});

const ok = (name: string, seconds = 1): StepResult => ({ name, command: `pnpm ${name}`, status: 'ok', seconds });

describe('isGreen', () => {
  it('wymaga co najmniej jednego kroku i samych wyników OK', () => {
    expect(isGreen([])).toBe(false);
    expect(isGreen([ok('lint'), ok('test')])).toBe(true);
    expect(isGreen([ok('lint'), { ...ok('test'), status: 'fail' }])).toBe(false);
    expect(isGreen([ok('lint'), { ...ok('test'), status: 'skipped' }])).toBe(false);
  });
});

describe('formatReport', () => {
  const meta: ReportMeta = {
    sha: 'a'.repeat(40),
    target: 'HEAD PR #63',
    base: { ref: 'origin/main', sha: 'b'.repeat(40) },
    date: '2026-12-04T16:00:00.000Z',
    environment: 'Windows_NT 10.0.26300 (x64), Node v26.1.0, pnpm 10.34.9',
    seconds: 185,
  };

  it('zielony raport: commit, gałąź bazowa, tabela kroków i czas łączny', () => {
    const report = formatReport(meta, [ok('lint', 2.5), ok('e2e', 70)]);
    expect(report).toContain('## Weryfikacja lokalna: zielona');
    expect(report).toContain(`- Commit: \`${'a'.repeat(40)}\` (HEAD PR #63)`);
    expect(report).toContain(`- Gałąź bazowa: \`origin/main\` @ \`${'b'.repeat(40)}\``);
    expect(report).toContain('| lint | `pnpm lint` | OK | 2,5 s |');
    expect(report).toContain('| e2e | `pnpm e2e` | OK | 1 min 10 s |');
    expect(report).toContain('Czas łączny: 3 min 5 s');
    expect(report.endsWith('\n')).toBe(true);
  });

  it('czerwony raport: błąd i kroki pominięte, bez gałęzi bazowej poza trybem --pr', () => {
    const report = formatReport({ ...meta, target: 'HEAD', base: null }, [
      { ...ok('lint'), status: 'fail' },
      { ...ok('test'), status: 'skipped', seconds: 0 },
    ]);
    expect(report).toContain('## Weryfikacja lokalna: CZERWONA');
    expect(report).toContain('| lint | `pnpm lint` | BŁĄD | 1,0 s |');
    expect(report).toContain('| test | `pnpm test` | nie uruchomiono | – |');
    expect(report).not.toContain('Gałąź bazowa');
  });
});

describe('stepEnv', () => {
  it('Windows: usuwa zmienne `pnpm run` i katalogi repozytorium z PATH (bez rozróżniania wielkości liter)', () => {
    const env = stepEnv(
      {
        Path: [
          'C:\\Users\\dev\\Desktop\\konfigurator-mebli\\node_modules\\.bin',
          'c:/users/dev/desktop/KONFIGURATOR-MEBLI/node_modules/.bin/',
          'C:\\Users\\dev\\Desktop\\konfigurator-mebli-kopia\\bin',
          'C:\\Program Files\\nodejs',
          '',
        ].join(';'),
        npm_lifecycle_event: 'verify',
        npm_config_user_agent: 'pnpm/10.34.9',
        NPM_CONFIG_REGISTRY: 'https://registry.npmjs.org/',
        PNPM_SCRIPT_SRC_DIR: 'C:\\Users\\dev\\Desktop\\konfigurator-mebli',
        INIT_CWD: 'C:\\Users\\dev\\Desktop\\konfigurator-mebli',
        NODE_PATH: 'C:\\Users\\dev\\Desktop\\konfigurator-mebli\\node_modules',
        PNPM_HOME: 'C:\\Users\\dev\\AppData\\Local\\pnpm',
        CI: 'false',
        TEMP: 'C:\\Temp',
        EMPTY: undefined,
      },
      'C:\\Users\\dev\\Desktop\\konfigurator-mebli\\',
      true,
    );
    expect(env).toEqual({
      Path: 'C:\\Users\\dev\\Desktop\\konfigurator-mebli-kopia\\bin;C:\\Program Files\\nodejs',
      PNPM_HOME: 'C:\\Users\\dev\\AppData\\Local\\pnpm',
      TEMP: 'C:\\Temp',
      CI: '1',
    });
  });

  it('usuwa zmienne z sekretami, ale nie nazwy tylko do nich podobne', () => {
    const env = stepEnv(
      {
        GH_TOKEN: 'x',
        GITHUB_TOKEN: 'x',
        ANTHROPIC_API_KEY: 'x',
        AWS_SECRET_ACCESS_KEY: 'x',
        AWS_ACCESS_KEY_ID: 'x',
        SSH_AUTH_SOCK: '/tmp/agent',
        DB_PASSWORD: 'x',
        npm_config__authToken: 'x',
        KEYBOARD_LAYOUT: 'pl',
        MONKEY: 'banan',
        TOKENIZER: 'tak',
      },
      'C:\\repo',
      true,
    );
    expect(env).toEqual({ KEYBOARD_LAYOUT: 'pl', MONKEY: 'banan', TOKENIZER: 'tak', CI: '1' });
  });

  it('POSIX: separator „:” i ścieżki z rozróżnianiem wielkości liter', () => {
    const env = stepEnv(
      { PATH: '/home/dev/repo/node_modules/.bin:/home/dev/Repo/bin:/usr/bin', HOME: '/home/dev' },
      '/home/dev/repo',
      false,
    );
    expect(env).toEqual({ PATH: '/home/dev/Repo/bin:/usr/bin', HOME: '/home/dev', CI: '1' });
  });
});

describe('squashMessage', () => {
  it('tytuł PR z numerem, odnośniki zamykające i trailery bez powtórzeń', () => {
    const message = squashMessage(
      { number: 63, title: 'Weryfikacja lokalna zamiast GitHub Actions', body: 'Closes #62\nfixes #5, Closes #62.' },
      [
        'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>',
        '',
        'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>',
        'Signed-off-by: Ktoś <ktos@example.com>',
      ],
    );
    expect(message).toEqual({
      subject: 'Weryfikacja lokalna zamiast GitHub Actions (#63)',
      body: 'Closes #62\nCloses #5\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>',
    });
  });

  it('bez odnośników i trailerów treść jest pusta', () => {
    expect(squashMessage({ number: 7, title: 'Poprawka', body: 'Opis bez numerów #abc' }, [''])).toEqual({
      subject: 'Poprawka (#7)',
      body: '',
    });
  });
});

describe('VERIFY_STEPS', () => {
  it('każdy krok uruchamia istniejący skrypt package.json (poza install i exec)', () => {
    const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as {
      scripts: Record<string, string>;
    };
    const scripts = VERIFY_STEPS.map((step) => step.args[0] ?? '').filter((s) => s !== 'install' && s !== 'exec');
    expect(scripts).toEqual(['licenses:check', 'lint', 'typecheck', 'test', 'build', 'size:check', 'e2e']);
    for (const script of scripts) expect(pkg.scripts[script], script).toBeDefined();
    expect(pkg.scripts.verify).toBe('node scripts/verify.ts');
  });
});
