import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initSettings, applySettingsToDOM } from './settingsSync';
import { initPwaInitialWindowSize } from './pwaWindowResize';

initSettings();
initPwaInitialWindowSize('super-folder-log-viewer:pwa-initial-sized-v1');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
