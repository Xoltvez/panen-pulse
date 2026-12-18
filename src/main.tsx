import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import {
  applyReducedMotionPreference,
  loadUserPreferences,
} from '@/services/userPreferences';

applyReducedMotionPreference(loadUserPreferences().reducedMotion);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
