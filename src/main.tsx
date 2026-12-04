import '@fontsource-variable/inter';
import '@/ui/styles.css';
import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { pl } from '@/i18n/pl';

const App = lazy(() => import('@/ui/App').then(({ App }) => ({ default: App })));
const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Brak elementu #root w index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <Suspense
      fallback={
        <p className="p-4 text-muted-foreground text-sm" role="status">
          {pl.configuration.opening}
        </p>
      }
    >
      <App />
    </Suspense>
  </StrictMode>,
);
