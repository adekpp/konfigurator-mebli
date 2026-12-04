import { defineConfig, devices } from '@playwright/test';

/**
 * E2E w Playwright (issue #12; plan, „Weryfikacja”). Testujemy zbudowaną aplikację serwowaną przez `vite preview`,
 * na razie tylko w chromium.
 *
 * Wzorce zrzutów ekranu (`toHaveScreenshot`) powstaną wyłącznie w obrazie Docker
 * `mcr.microsoft.com/playwright:v1.65.2-noble` (WebGL jest deterministyczny tylko tam; ADR 0007) — teraz zrzut
 * trafia jedynie do raportu Playwright jako podgląd, bez porównania.
 *
 * Pierwsze uruchomienie lokalnie: `pnpm exec playwright install chromium`, potem `pnpm e2e`.
 */

/**
 * Osobny port (domyślny `vite preview` to 4173), żeby nie trafić na podgląd uruchomiony ręcznie; `pnpm verify`
 * podaje wolny port w `E2E_PORT`.
 */
const PORT = Number(process.env.E2E_PORT) || 4174;
const BASE_URL = `http://127.0.0.1:${PORT}`;
/** `CI=1` ustawia `pnpm verify` (ADR 0007): zakaz `.only` i jedna powtórka niestabilnego testu. */
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: './e2e/specs',
  outputDir: './test-results',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    locale: 'pl-PL',
    timezoneId: 'Europe/Warsaw',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      // 1440×900 jak w przyszłych testach wizualnych (docs/research/05-projekt-aplikacji.md, „Visual checks”).
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
        // Testy lokalnej aplikacji renderują WebGL także na maszynach bez dostępnego GPU.
        launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
      },
    },
  ],
  webServer: {
    // Zawsze świeży build: test nie może trafić na nieaktualną paczkę ani na serwer z innej kopii repozytorium,
    // dlatego serwer nie jest współdzielony (reuseExistingServer: false), a port jest stały (--strictPort).
    command: `pnpm build && pnpm preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
