// Configurazione di Vite: compila il gioco in dist/, pronto per il web
// (Cloudflare) e più avanti per le app Android e iOS con Capacitor.
import { defineConfig } from 'vite';
import { localRooms } from './server/vite-plugin.js';

export default defineConfig({
  // Percorsi relativi: il sito funziona in qualsiasi cartella e dentro l'app.
  base: './',
  // Carte, icona e manifest vengono copiati così come sono.
  publicDir: 'public',
  // In sviluppo le stanze girano dentro Vite stesso, senza Cloudflare.
  plugins: [localRooms({ testHooks: process.env.STRACCIA_TEST === '1' })],
  build: {
    outDir: 'dist',
    target: 'es2020',
  },
  server: {
    host: true, // raggiungibile anche dal telefono sulla stessa rete Wi-Fi
    port: 5173,
  },
  preview: {
    host: true,
    port: 4173,
  },
});
