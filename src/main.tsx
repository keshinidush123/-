import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register offline service worker for instant offline launches and auto-updates
registerSW({
  immediate: true,
  onRegisterError() {
    // Keep app running cleanly even in environments that block service workers
  },
});

createRoot(document.getElementById('root')!).render(<App />);
