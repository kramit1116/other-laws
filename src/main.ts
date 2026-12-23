import './style.css';
import { start } from './shell/app.ts';

start(document.getElementById('root')!);

if (import.meta.env.PROD && location.protocol.startsWith('http') && 'serviceWorker' in navigator) void navigator.serviceWorker.register('sw.js').catch(() => {});
