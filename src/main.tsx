import { createRoot } from 'react-dom/client';
import App from '../client/App.tsx';
import { ErrorBoundary } from '../client/components/ErrorBoundary.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
