import '@fontsource-variable/inter';
import '@/ui/styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/ui/App';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Brak elementu #root w index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
