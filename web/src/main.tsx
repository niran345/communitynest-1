import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { SessionProvider } from './lib/session';
import { ConfirmHost, ToastProvider } from './components/ui';
import { initNative } from './lib/native';
import './styles.css';

document.documentElement.dataset.theme = localStorage.getItem('cn.theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
initNative();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <SessionProvider>
        <App />
        <ConfirmHost />
      </SessionProvider>
    </ToastProvider>
  </StrictMode>,
);
