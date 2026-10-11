// Configurazione di Vite: compila il gioco in dist/, pronto per il web e
// (più avanti) per le app Android e iOS con Capacitor.
import { defineConfig } from 'vite';

export default defineConfig({
  // Percorsi relativi: il sito funziona in qualsiasi cartella
  // (GitHub Pages, Cloudflare, dentro l'app).
  base: './',
  // Carte, icona e manifest vengono copiati così come sono.
  publicDir: 'public',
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
