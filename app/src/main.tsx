import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../shared/theme.css';
import '../shared/widgets.css';
import { PhoneApp } from '@phone/PhoneApp';
import { PanelApp } from '@panel/PanelApp';

const isPanel =
  window.location.pathname.startsWith('/panel') ||
  new URLSearchParams(window.location.search).get('mode') === 'panel';

createRoot(document.getElementById('root')!).render(
  <StrictMode>{isPanel ? <PanelApp /> : <PhoneApp />}</StrictMode>,
);
