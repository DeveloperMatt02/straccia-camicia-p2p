// La pagina della dashboard admin, servita dal Worker su /admin. Non contiene dati:
// chiede il token admin, lo tiene solo in sessionStorage e legge /admin/api/stats.
// Tutto quello che arriva dal server entra nella pagina come testo (textContent), mai come HTML.
export const ADMIN_PAGE = `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="color-scheme" content="dark">
<title>Straccia Camicia · statistiche</title>
<style>
  :root {
    --bg: #3E1013; --panel: #5B1A1F; --line: rgba(255,246,236,.16); --text: #FFFDF7;
    --muted: rgba(255,246,236,.7); --bar: #E8B634; --bar-2: #B98712; --danger: #FF8A7A;
    font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--text); }
  main { max-width: 1040px; margin: 0 auto; padding: 24px 16px 48px; display: grid; gap: 16px; }
  h1 { margin: 0; font-size: 1.5rem; }
  h2 { margin: 0 0 12px; font-size: 1rem; color: var(--muted); font-weight: 600; }
  header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
  .panel { background: var(--panel); border-radius: 14px; padding: 16px; min-width: 0; }
  .grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); }
  .tiles { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); }
  .tile b { display: block; font-size: 2rem; font-variant-numeric: tabular-nums; }
  .tile span { color: var(--muted); font-size: .9rem; }
  .seg { display: inline-flex; border: 1px solid var(--line); border-radius: 999px; overflow: hidden; }
  .seg button { background: none; color: var(--text); border: 0; padding: 8px 14px; font: inherit; cursor: pointer; white-space: nowrap; }
  .seg button[aria-pressed="true"] { background: var(--bar); color: #1F1A17; font-weight: 700; }
  form { display: flex; flex-wrap: wrap; gap: 8px; }
  input { flex: 1; min-width: 200px; padding: 10px 12px; border-radius: 10px; border: 1px solid var(--line); background: rgba(0,0,0,.25); color: var(--text); font: inherit; }
  button.go { padding: 10px 16px; border-radius: 10px; border: 0; background: var(--bar); color: #1F1A17; font: inherit; font-weight: 700; cursor: pointer; }
  .err { color: var(--danger); min-height: 1.2em; margin: 8px 0 0; }
  svg { display: block; width: 100%; height: auto; }
  .axis { fill: var(--muted); font-size: 11px; }
  .gridline { stroke: var(--line); }
  .col { fill: var(--bar); }
  .col:hover, .col:focus { fill: #F5D27A; outline: none; }
  .hbar { display: grid; grid-template-columns: 7.5em 1fr 3.5em; align-items: center; gap: 8px; margin: 6px 0; font-size: .92rem; }
  .hbar .track { height: 12px; background: rgba(0,0,0,.25); border-radius: 0 4px 4px 0; overflow: hidden; }
  .hbar .fill { height: 100%; background: var(--bar); border-radius: 0 4px 4px 0; }
  .hbar .n { text-align: right; font-variant-numeric: tabular-nums; }
  table { width: 100%; border-collapse: collapse; font-size: .92rem; }
  th, td { padding: 8px 6px; border-bottom: 1px solid var(--line); text-align: right; font-variant-numeric: tabular-nums; }
  th:first-child, td:first-child { text-align: left; }
  th { color: var(--muted); font-weight: 600; }
  .note { color: var(--muted); font-size: .85rem; line-height: 1.5; }
  .tip { position: fixed; pointer-events: none; background: #160406; color: var(--text); padding: 8px 10px; border-radius: 10px; font-size: .85rem; line-height: 1.4; box-shadow: 0 6px 20px rgba(0,0,0,.4); }
  [hidden] { display: none !important; }
  @media (max-width: 520px) { .hbar { grid-template-columns: 6em 1fr 3em; } .tile b { font-size: 1.6rem; } }
</style>
</head>
<body>
<main>
  <header>
    <h1>Straccia Camicia · statistiche</h1>
    <div class="seg" id="range" role="group" aria-label="Periodo" hidden>
      <button type="button" data-days="7">7 gg</button>
      <button type="button" data-days="30" aria-pressed="true">30 gg</button>
      <button type="button" data-days="90">90 gg</button>
      <button type="button" data-days="365">1 anno</button>
    </div>
  </header>

  <section class="panel" id="login">
    <h2>Accesso admin</h2>
    <form id="login-form">
      <input id="token" type="password" autocomplete="current-password" placeholder="Token admin (ADMIN_TOKEN)" aria-label="Token admin">
      <button class="go" type="submit">Entra</button>
    </form>
    <p class="err" id="err" role="alert"></p>
  </section>

  <div id="dash" hidden>
    <div class="tiles">
      <div class="panel tile"><b id="t-created">0</b><span>stanze create</span></div>
      <div class="panel tile"><b id="t-started">0</b><span>partite iniziate</span></div>
      <div class="panel tile"><b id="t-finished">0</b><span id="t-finished-l">partite finite</span></div>
      <div class="panel tile"><b id="t-dur">–</b><span>durata media</span></div>
    </div>
    <section class="panel" style="margin-top:16px">
      <h2>Partite iniziate al giorno</h2>
      <div id="chart-days"></div>
    </section>
    <div class="grid" style="margin-top:16px">
      <section class="panel"><h2>Giocatori per partita</h2><div id="players"></div></section>
      <section class="panel"><h2>Durata delle partite finite</h2><div id="duration"></div></section>
      <section class="panel"><h2>Varianti (sulle partite iniziate)</h2><div id="variants"></div></section>
    </div>
    <section class="panel" style="margin-top:16px">
      <h2>Per Paese</h2>
      <table>
        <thead><tr><th scope="col">Paese</th><th scope="col">Stanze</th><th scope="col">Iniziate</th><th scope="col">Finite</th></tr></thead>
        <tbody id="countries"></tbody>
      </table>
    </section>
    <p class="note">Solo conteggi anonimi per giorno (UTC) e per Paese: niente IP, nomi, codici stanza o identificativi.
      Il Paese è quello di chi crea la stanza, stimato da Cloudflare. Le partite di prova contro il computer non sono contate.
      <button class="go" type="button" id="logout" style="margin-left:8px;padding:4px 10px">Esci</button></p>
  </div>
</main>
<div class="tip" id="tip" hidden></div>
<script>
(() => {
  const $ = (s) => document.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const SVG = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs) => { const e = document.createElementNS(SVG, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  const nf = new Intl.NumberFormat('it-IT');
  const regions = (() => { try { return new Intl.DisplayNames(['it'], { type: 'region' }); } catch { return null; } })();
  let token = ''; try { token = sessionStorage.getItem('sc-admin') || ''; } catch {}
  let days = 30;

  const flag = (cc) => /^[A-Z]{2}$/.test(cc) && cc !== 'XX' ? String.fromCodePoint(...[...cc].map(c => 0x1F1A5 + c.charCodeAt(0))) : '🏳️';
  const countryName = (cc) => cc === 'XX' ? 'Sconosciuto' : (regions?.of(cc) || cc);
  const minutes = (ms) => ms == null ? '–' : ms < 60000 ? Math.round(ms / 1000) + ' s' : (ms / 60000).toFixed(1).replace('.', ',') + ' min';
  const dateLabel = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('it-IT', { day: 'numeric', month: 'short', timeZone: 'UTC' });

  // Tooltip condiviso
  const tip = $('#tip');
  function showTip(e, lines) {
    tip.replaceChildren(...lines.map((l, i) => i === 0 ? el('b', null, l) : el('div', null, l)));
    tip.hidden = false;
    const r = (e.currentTarget || e.target).getBoundingClientRect();
    const x = Math.min(window.innerWidth - tip.offsetWidth - 8, Math.max(8, r.left + r.width / 2 - tip.offsetWidth / 2));
    tip.style.left = x + 'px'; tip.style.top = Math.max(8, r.top - tip.offsetHeight - 8) + 'px';
  }
  const hideTip = () => { tip.hidden = true; };

  function hbars(box, rows) {
    const max = Math.max(1, ...rows.map(r => r[1]));
    const total = rows.reduce((a, r) => a + r[1], 0);
    box.replaceChildren(...rows.map(([label, n]) => {
      const row = el('div', 'hbar');
      const track = el('div', 'track'); const fill = el('div', 'fill'); fill.style.width = (n / max * 100) + '%'; track.append(fill);
      row.append(el('span', null, label), track, el('span', 'n', nf.format(n)));
      row.title = label + ': ' + nf.format(n) + (total ? ' (' + Math.round(n / total * 100) + '%)' : '');
      return row;
    }));
  }

  // Colonne per giorno; i giorni senza partite valgono zero.
  function dayChart(box, data) {
    const byDate = new Map(data.days.map(d => [d.date, d]));
    const list = [];
    const end = new Date(); end.setUTCHours(0, 0, 0, 0);
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(end - i * 86400e3).toISOString().slice(0, 10);
      list.push(byDate.get(d) || { date: d, created: 0, started: 0, finished: 0 });
    }
    // Larghezza vera del riquadro: il testo degli assi resta a 11px anche sul telefono.
    const W = Math.max(280, Math.round(box.clientWidth || 960)), H = W < 500 ? 200 : 240, L = 30, B = 24, T = 8;
    const max = Math.max(1, ...list.map(d => d.started));
    const step = Math.max(1, Math.ceil(max / 4));
    const top = step * Math.ceil(max / step);
    const y = (v) => T + (H - T - B) * (1 - v / top);
    const slot = (W - L) / list.length, bw = Math.max(2, Math.min(28, slot - 2));
    const svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', 'aria-label': 'Partite iniziate al giorno' });
    for (let v = 0; v <= top; v += step) {
      svg.append(svgEl('line', { x1: L, x2: W, y1: y(v), y2: y(v), class: 'gridline' }));
      const t = svgEl('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'axis' }); t.textContent = nf.format(v); svg.append(t);
    }
    const every = Math.ceil(list.length / Math.max(2, Math.floor(W / 90))); // un'etichetta ogni ~90px, contando dall'ultimo giorno
    list.forEach((d, i) => {
      const x = L + i * slot + (slot - bw) / 2;
      // Area di tocco a tutta altezza, più grande della colonna
      const hit = svgEl('rect', { x: L + i * slot, y: T, width: slot, height: H - T - B, fill: 'transparent', tabindex: 0 });
      const h = Math.max(0, y(0) - y(d.started));
      const r = Math.min(4, bw / 2, h);
      const col = svgEl('path', { class: 'col', d: h ? 'M' + x + ',' + y(0) + 'V' + (y(d.started) + r) + 'q0,-' + r + ' ' + r + ',-' + r + 'H' + (x + bw - r) + 'q' + r + ',0 ' + r + ',' + r + 'V' + y(0) + 'Z' : '' });
      const lines = [dateLabel(d.date), nf.format(d.started) + ' iniziate', nf.format(d.created) + ' stanze create', nf.format(d.finished) + ' finite'];
      for (const n of [hit]) {
        n.addEventListener('pointerenter', e => { col.style.fill = '#F5D27A'; showTip(e, lines); });
        n.addEventListener('pointerleave', () => { col.style.fill = ''; hideTip(); });
        n.addEventListener('focus', e => { col.style.fill = '#F5D27A'; showTip(e, lines); });
        n.addEventListener('blur', () => { col.style.fill = ''; hideTip(); });
      }
      svg.append(col, hit);
      if ((list.length - 1 - i) % every === 0) {
        const t = svgEl('text', { x: L + i * slot + slot / 2, y: H - 6, 'text-anchor': 'middle', class: 'axis' }); t.textContent = dateLabel(d.date); svg.append(t);
      }
    });
    box.replaceChildren(svg);
  }

  let last = null;
  function render(data) {
    last = data;
    const t = data.totals;
    $('#t-created').textContent = nf.format(t.created);
    $('#t-started').textContent = nf.format(t.started);
    $('#t-finished').textContent = nf.format(t.finished);
    $('#t-finished-l').textContent = 'partite finite' + (t.started ? ' (' + Math.round(t.finished / t.started * 100) + '%)' : '') + (t.draws ? ', ' + nf.format(t.draws) + ' patte' : '');
    $('#t-dur').textContent = minutes(data.avgDurationMs);
    dayChart($('#chart-days'), data);
    hbars($('#players'), data.players.map(([n, c]) => [n + ' giocatori', c]));
    hbars($('#duration'), data.duration.map(([k, c]) => [k + ' min', c]));
    const v = data.variants;
    hbars($('#variants'), [
      ['Schiaffo', v.slap], ['Penitenza', v.penitence],
      ['Ritmo libero', v.timer[0][1]], ['Ritmo 6 s', v.timer[1][1]], ['Calabrese', v.timer[2][1]],
      ['1 mazzo', v.decks[0][1]], ['2 mazzi', v.decks[1][1]], ['3 mazzi', v.decks[2][1]],
    ]);
    const tb = $('#countries');
    if (!data.countries.length) {
      const tr = el('tr'); const td = el('td', null, 'Ancora nessuna partita in questo periodo.'); td.colSpan = 4; tr.append(td); tb.replaceChildren(tr);
    } else {
      tb.replaceChildren(...data.countries.map(c => {
        const tr = el('tr');
        tr.append(el('td', null, flag(c.code) + '  ' + countryName(c.code)), el('td', null, nf.format(c.created)), el('td', null, nf.format(c.started)), el('td', null, nf.format(c.finished)));
        return tr;
      }));
    }
  }

  async function load() {
    $('#err').textContent = '';
    let res;
    try { res = await fetch('/admin/api/stats?days=' + days, { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store' }); }
    catch { $('#err').textContent = 'Server non raggiungibile.'; return; }
    if (res.status === 401) { token = ''; try { sessionStorage.removeItem('sc-admin'); } catch {} showLogin('Token non valido.'); return; }
    if (!res.ok) { showLogin('Errore del server (' + res.status + ').'); return; }
    const data = await res.json();
    $('#login').hidden = true; $('#dash').hidden = false; $('#range').hidden = false;
    render(data);
  }

  function showLogin(msg) {
    $('#login').hidden = false; $('#dash').hidden = true; $('#range').hidden = true;
    $('#err').textContent = msg || '';
  }

  $('#login-form').addEventListener('submit', e => {
    e.preventDefault();
    token = $('#token').value.trim();
    if (!token) return;
    try { sessionStorage.setItem('sc-admin', token); } catch {}
    $('#token').value = '';
    load();
  });
  $('#logout').addEventListener('click', () => { token = ''; try { sessionStorage.removeItem('sc-admin'); } catch {} showLogin(''); });
  $('#range').addEventListener('click', e => {
    const b = e.target.closest('button[data-days]'); if (!b) return;
    days = Number(b.dataset.days);
    for (const x of $('#range').children) x.setAttribute('aria-pressed', String(x === b));
    load();
  });
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (last && !$('#dash').hidden) dayChart($('#chart-days'), last); }, 150); });
  if (token) load();
})();
</script>
</body>
</html>
`;
