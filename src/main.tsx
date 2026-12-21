import './utils/userStorageScope';
import './utils/dataPreservationEngine';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { EditorialCursor } from './components/EditorialCursor';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <EditorialCursor />
    <App />
  </AppErrorBoundary>
);

