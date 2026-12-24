import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ErrorBoundary } from 'react-error-boundary';
import { ErrorFallback } from '@/components/ErrorFallback';
import { AppearanceProvider } from '@/context/AppearanceProvider';
import App from './app';
import faviconUrl from '@/assets/favicon.svg';
import 'leaflet/dist/leaflet.css';
import './index.css';

const favicon = document.createElement('link');
favicon.rel = 'icon';
favicon.type = 'image/svg+xml';
favicon.href = faviconUrl;
document.head.appendChild(favicon);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppearanceProvider>
      <BrowserRouter basename={import.meta.env.MIAODA_CLIENT_BASE_PATH || '/'}>
        <ErrorBoundary FallbackComponent={ErrorFallback}>
          <App />
        </ErrorBoundary>
      </BrowserRouter>
    </AppearanceProvider>
  </StrictMode>,
);
