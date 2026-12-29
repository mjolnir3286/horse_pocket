import React from 'react';
import ReactDOM from 'react-dom/client';
import '@hp/shared/styles/theme.css';
import '@hp/shared/styles/chrome.css';
import App from './App';
import './styles/app.css';
import './styles/bitsoft.css';
import './styles/themes.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
