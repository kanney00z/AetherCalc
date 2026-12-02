import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

// Register Service Worker after initial render so mobile cold-start stays instant
if (typeof window !== 'undefined') {
  const register = () => registerSW({immediate: true});
  if (document.readyState === 'complete') {
    setTimeout(register, 0);
  } else {
    window.addEventListener('load', () => setTimeout(register, 0), {once: true});
  }
}
