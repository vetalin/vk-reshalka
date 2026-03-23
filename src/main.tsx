import bridge from '@vkontakte/vk-bridge';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
bridge.send('VKWebAppInit');
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
