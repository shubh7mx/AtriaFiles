import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from './App';
import './index.css';

// Fetch and log build stamp
fetch('/build.json')
  .then((res) => (res.ok ? res.json() : null))
  .then((data) => {
    if (data && data.commit) {
      document.documentElement.setAttribute('data-build', data.commit);
      console.log(`[AtriaFiles] 🚀 Active Build: ${data.commit} (${new Date(data.buildTime).toLocaleString()})`);
    }
  })
  .catch(() => {
    // Ignore offline / fallback
  });

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 5_000,
    },
  },
});

// Smoothly dismiss the pre-React static splash screen
function removeSplash() {
  const splash = document.getElementById('atria-splash');
  if (splash) {
    splash.classList.add('fade-out');
    setTimeout(() => {
      splash.remove();
    }, 200);
  }
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found');
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);

removeSplash();
