import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { AppProvider, boot } from './state/AppContext';
import { installPointerFx } from './ui/effects';
import './styles/index.css';

installPointerFx();

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <AppProvider initial={boot()}>
        <App />
      </AppProvider>
    </StrictMode>,
  );
}
