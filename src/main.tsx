import './utils/userStorageScope';
import './utils/dataPreservationEngine';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import App from './App.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { EditorialCursor } from './components/EditorialCursor';
import { EDITORIAL_SPRING_TACTILE } from './utils/motionEngine';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <MotionConfig reducedMotion="user" transition={EDITORIAL_SPRING_TACTILE}>
      <EditorialCursor />
      <App />
    </MotionConfig>
  </AppErrorBoundary>
);

