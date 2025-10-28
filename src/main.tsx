import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initializeCustomModals } from './lib/replace-native-modals';

// Initialize custom modal replacements for native browser modals
// This will show warnings in console when native alert/confirm/prompt are used
initializeCustomModals();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <App />
);