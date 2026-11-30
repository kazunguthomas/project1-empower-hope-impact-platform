import React from 'react';
import ReactDOM from 'react-dom/client';
import { AuthProvider } from './context/AuthContext';
import { RouterProvider } from './context/RouterContext';
import { TrackingProvider } from './lib/tracking';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthProvider>
      <TrackingProvider>
        <RouterProvider>
          <App />
        </RouterProvider>
      </TrackingProvider>
    </AuthProvider>
  </React.StrictMode>
);
