// Configurazione di rete.
//
// Le stanze vivono sul server che serve anche il sito (Cloudflare online, Vite
// in sviluppo), quindi di solito non c'è niente da impostare. SERVER_URL serve
// solo quando il gioco gira altrove, per esempio dentro l'app Android/iOS:
// in quel caso va messo l'indirizzo del sito, es. 'wss://straccia-camicia.NOME.workers.dev'.
// Si può anche impostare in fase di build con la variabile VITE_SERVER_URL.
export const SERVER_URL = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SERVER_URL) || '';
