// Configurazione di rete.
//
// Le stanze vivono sul server che serve anche il sito (Cloudflare online, Vite
// in sviluppo), quindi di solito non c'è niente da impostare. SERVER_URL serve
// solo quando il gioco gira altrove, per esempio dentro l'app Android/iOS:
// in quel caso va messo l'indirizzo del sito, es. 'wss://straccia-camicia.NOME.workers.dev'.
// Si può anche impostare in fase di build con la variabile VITE_SERVER_URL.
const env = (typeof import.meta !== 'undefined' && import.meta.env) || {};

// Indirizzo pubblico del sito: l'app mobile lo usa per i link d'invito, perché
// lì location.origin non è un indirizzo condivisibile. Variabile di build: VITE_WEB_URL.
export const WEB_BASE_URL = env.VITE_WEB_URL || 'https://straccia-camicia.matteotrossi002.workers.dev';

// Nell'app nativa la pagina gira in locale (https://localhost): le stanze sono
// sul sito pubblico. Nel browser vale VITE_SERVER_URL, se c'è, altrimenti lo stesso sito.
export function pickServerUrl({ native, serverUrl = '', webUrl = '' }) {
  return serverUrl || (native ? webUrl : '');
}
export const SERVER_URL = pickServerUrl({
  native: !!globalThis.Capacitor?.isNativePlatform?.(),
  serverUrl: env.VITE_SERVER_URL,
  webUrl: WEB_BASE_URL,
});
