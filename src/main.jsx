import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'sonner';
import { App } from './app/app.jsx';
import { AuthGate } from './modules/auth/index.js';
import { ErrorBoundary } from './app/layout/error-boundary.jsx';
import { createQueryClient } from './shared/lib/query.js';
import { setupPwa } from './shared/lib/pwa.js';
import { setupKeepAlive } from './shared/lib/keep-alive.js';
import './index.css';

setupPwa();
setupKeepAlive();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={createQueryClient()}>
        <BrowserRouter><AuthGate><App /></AuthGate></BrowserRouter>
        <Toaster position="top-center" toastOptions={{ classNames: { toast: 'font-sans' } }} />
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);
