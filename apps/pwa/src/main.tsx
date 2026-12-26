import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Latin subset only; Sinhala/Tamil text falls back to system fonts (Nirmala UI, Noto Sans Sinhala/Tamil).
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-500.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-700.css';
import './index.css';
import App from './App';

// Ask the browser to keep our offline data (scans, tasks) even when storage is low.
navigator.storage?.persist?.().catch(() => undefined);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
