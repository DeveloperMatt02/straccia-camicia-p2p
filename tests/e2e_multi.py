# Prova end-to-end con 3 "dispositivi" (pagine) collegati alle stanze del server
# locale di Vite (lo stesso codice che gira su Cloudflare).
# Uso: npm run build && STRACCIA_TEST=1 npx vite preview --port 8765
#      poi: python3 tests/e2e_multi.py [cartella-screenshot]
import sys, re
from playwright.sync_api import sync_playwright

OUT = sys.argv[1] if len(sys.argv) > 1 else 'tests/output'
import os; os.makedirs(OUT, exist_ok=True)
URL = 'http://localhost:8765/'
import json, urllib.request, urllib.error
BASE = 'http://localhost:8765'

def room_info(code):
    return json.load(urllib.request.urlopen(f'{BASE}/__test/room/{code}'))

def push_pile(code, cards):
    req = urllib.request.Request(f'{BASE}/__test/room/{code}/pile', data=json.dumps(cards).encode(), method='POST')
    urllib.request.urlopen(req).read()
errors = []

def page(ctx, label, w=390, h=844):
    pg = ctx.new_page()
    pg.set_viewport_size({'width': w, 'height': h})
    pg.on('pageerror', lambda e: errors.append(f'{label}: {e}'))
    pg.on('console', lambda m: errors.append(f'{label}: {m.text}') if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    return pg

def check(cond, msg):
    print(('ok   ' if cond else 'FAIL ') + msg)
    if not cond: raise SystemExit(1)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(device_scale_factor=1, locale='it-IT')
    host = page(ctx, 'host', 1280, 800)
    host.goto(URL)
    # Prima apertura: benvenuto con nome, mazzo e avatar
    check(host.locator('#screen-welcome:not([hidden])').count() == 1, 'alla prima apertura compare il benvenuto')
    host.fill('#in-welcome-name', 'Marco')
    host.click('#welcome-styles [data-style="moderno"]')
    host.click('#welcome-avatars [data-avatar="svg:moka"]')
    host.click('#btn-welcome-go')
    host.wait_for_selector('#screen-home:not([hidden])', timeout=3000)
    prefs = host.evaluate("JSON.parse(localStorage.getItem('sc-prefs'))")
    check(prefs['setup'] and prefs['style'] == 'moderno' and prefs['avatar'] == 'svg:moka' and host.input_value('#in-name') == 'Marco',
          f'scelte salvate nel browser: {prefs}')
    host.reload(); host.wait_for_selector('#screen-home:not([hidden])', timeout=3000)
    check(host.locator('#screen-welcome:not([hidden])').count() == 0, 'ricaricando, il benvenuto non ricompare')
    host.click('#btn-create')
    host.wait_for_selector('#screen-lobby:not([hidden])', timeout=5000)
    code = ''.join(host.locator('#room-code .tile').all_inner_texts())
    check(len(code) == 4, f'stanza creata con codice {code}')

    # Un amico entra con il link, un altro scrivendo il codice
    g1 = page(ctx, 'luca'); g1.goto(f'{URL}?stanza={code}')
    check(g1.locator('#in-code').input_value() == code, 'il link precompila il codice')
    g1.fill('#in-name', 'Luca'); g1.click('#btn-join-go')
    g1.wait_for_selector('#screen-lobby:not([hidden])', timeout=5000)
    g2 = page(ctx, 'sara'); g2.goto(URL)
    check('Asso, due e tre' in g2.inner_text('#screen-home .lede'), 'browser in italiano: interfaccia in italiano')
    g2.click('#screen-home .lang-switch [data-lang="en"]')
    check('Aces, twos and threes' in g2.inner_text('#screen-home .lede') and g2.inner_text('#btn-create') == 'Create a room', 'Sara passa all\'inglese dalla pagina iniziale')
    g2.fill('#in-name', 'Sara'); g2.click('#btn-join')
    g2.fill('#in-code', code.lower()); g2.click('#btn-join-go')
    g2.wait_for_selector('#screen-lobby:not([hidden])', timeout=5000)
    host.wait_for_timeout(300)
    names = host.locator('#lobby-players .name').all_inner_texts()
    check(len(names) == 3, f'l\'host vede 3 giocatori: {[n.split()[0] for n in names]}')
    check(g1.locator('#lobby-players li >> nth=0').locator('.avatar.art').count() == 1, 'gli altri vedono l\'avatar disegnato di Marco')
    check('Room rules' in g2.inner_text('#screen-lobby') and 'Regole della stanza' in host.inner_text('#screen-lobby'),
          'stessa stanza, lingue diverse: Sara in inglese, Marco in italiano')

    # Codice sbagliato
    bad = page(ctx, 'bad'); bad.goto(URL); bad.click('#screen-home .lang-switch [data-lang="it"]'); bad.fill('#in-name', 'Ugo'); bad.click('#btn-join')
    bad.fill('#in-code', 'ZZZZ'); bad.click('#btn-join-go'); bad.wait_for_timeout(800)
    check('non trovata' in bad.inner_text('#home-error'), 'codice inesistente: messaggio chiaro')
    bad.close()

    # Solo l'host cambia le regole; gli altri le vedono
    check(g1.locator('#rules-form button[data-set="decks"]').first.is_disabled(), 'gli ospiti non possono cambiare le regole')
    host.click('#rules-form button[data-set="decks"][data-val="2"]'); host.wait_for_timeout(200)
    check(g2.locator('#rules-form button[data-set="decks"][data-val="2"]').get_attribute('aria-pressed') == 'true', 'le regole scelte dall\'host arrivano agli altri')
    check(g1.locator('#btn-start').is_hidden(), 'solo l\'host vede "Distribuisci"')

    host.click('#btn-start')
    for pg in (host, g1, g2): pg.wait_for_selector('#screen-game:not([hidden])', timeout=5000)
    check(True, 'la partita parte su tutti i dispositivi')
    host.wait_for_timeout(1900)

    def state(pg):
        return pg.evaluate('''() => ({ turn: document.querySelector('#status').innerText,
            me: document.querySelector('#me-info').innerText,
            seats: [...document.querySelectorAll('.seat')].map(s => s.innerText.replace(/\\n/g,' ')) })''')

    total = 0
    for pg in (host, g1, g2):
        m = re.search(r'(\d+) (?:carte|carta|cards|card)', state(pg)['me'])
        total += int(m.group(1)) if m else 0
    check(total == 80, f'80 carte distribuite (2 mazzi): {total}')

    # Giochiamo: ognuno tocca il proprio mazzo quando è il suo turno
    pages = {'host': host, 'luca': g1, 'sara': g2}
    plays = 0
    for step in range(260):
        for name, pg in pages.items():
            if pg.locator('#my-deck.ready').count():
                pg.click('#my-deck'); plays += 1
        host.wait_for_timeout(60)
        if plays >= 25 and not getattr(check, 'emoji', False):
            check.emoji = True
            host.screenshot(path=f'{OUT}/multi-host.png'); g1.screenshot(path=f'{OUT}/multi-luca.png')
            # Sfottò da Luca, visto dall'host
            g1.click('#btn-emoji'); g1.click('.phrase-grid button >> nth=0')
            host.wait_for_selector('.bubble', timeout=2000)
            check('Paga!' in host.inner_text('#bubbles'), 'lo sfottò di Luca appare sul telefono dell\'host')
            g2.wait_for_selector('.bubble', timeout=2000)
            check('Pay up!' in g2.inner_text('#bubbles'), 'e a Sara arriva tradotto in inglese: "Pay up!"')
            g2.screenshot(path=f'{OUT}/multi-sara-en.png')
    check(plays > 60, f'si gioca a turno da 3 dispositivi ({plays} carte toccate)')

    # Tutti vedono lo stesso mazzetto
    host.wait_for_timeout(300)  # l'ultima carta toccata può essere ancora in viaggio
    # (confronto i numeri: Marco legge in italiano, Sara in inglese)
    a = re.findall(r'\d+', host.inner_text('#pile-count')); c = re.findall(r'\d+', g2.inner_text('#pile-count'))
    check(a == c, f'mazzetto uguale su host e ospiti ({a!r} / {c!r})')

    # Luca cambia avatar durante la partita: l'host lo vede subito al tavolo
    g1.click('.game-top [data-open="menu"]'); g1.click('#sheet [data-open="avatar"]')
    g1.click('#sheet [data-avatar="emoji:🦊"]'); g1.click('#sheet [data-act="close"]')
    host.wait_for_timeout(300)
    check('🦊' in host.inner_text('#arc'), 'l\'avatar cambiato da Luca in partita arriva all\'host')

    # Chi ha creato la stanza perde la linea: la partita continua per gli altri, poi rientra da solo
    host.evaluate("window.__scSession._drop()")
    host.wait_for_timeout(2500)
    check(host.locator('#banner').is_hidden(), 'la linea torna: niente avviso rimasto a schermo')
    info = room_info(code)
    check(info['members'] == 3 and all(info['connected']), f'ricollegarsi non duplica nulla nella stanza ({info})')
    plays_before = room_info(code)['plays']
    for step in range(40):
        for name, pg in pages.items():
            if pg.locator('#my-deck.ready').count(): pg.click('#my-deck')
        host.wait_for_timeout(60)
    check(room_info(code)['plays'] > plays_before, 'e la partita continua')

    # Luca perde la linea: vede l'avviso, si ricollega da solo e tiene il suo avatar
    g1.evaluate("window.__scSession._drop()")
    check('riprovo' in g1.inner_text('#banner'), 'Luca vede che la connessione è caduta: ' + g1.inner_text('#banner'))
    g1.wait_for_selector('#banner', state='hidden', timeout=15000)
    check(True, 'Luca si ricollega da solo')
    check(room_info(code)['connected'][1], 'e il tavolo lo vede di nuovo collegato')
    host.wait_for_function("document.querySelector('#arc').innerText.includes('🦊')", timeout=2000)
    check(True, 'dopo il ricollegamento Luca tiene l\'avatar scelto in partita')

    # Sara chiude la scheda: gioca da sola; poi rientra con il link e riprende il posto
    g2_url = g2.url
    sara_cid = g2.evaluate("sessionStorage.getItem('sc-cid')")
    g2.close(); host.wait_for_timeout(600)
    seats = ' | '.join(state(host)['seats'])
    check('gioca da solo' in seats or 'in camicia' in seats, f'Sara disconnessa gioca in automatico: {seats}')
    g2 = ctx.new_page(); g2.set_viewport_size({'width': 390, 'height': 844})
    # Sui telefoni veri ognuno ha la sua memoria; qui le pagine la condividono, quindi la reimposto per Sara.
    g2.add_init_script(f"sessionStorage.setItem('sc-cid','{sara_cid}'); sessionStorage.setItem('sc-joined','{code}'); localStorage.setItem('sc-prefs', JSON.stringify({{name:'Sara', lang:'en', setup:true}}))")
    g2.goto(g2_url)
    g2.wait_for_selector('#screen-game:not([hidden])', timeout=6000)
    host.wait_for_timeout(500)
    check('gioca da solo' not in ' | '.join(state(host)['seats']), 'Sara ricarica la pagina e riprende il suo posto')
    pages['sara'] = g2

    # Schiaffo: forzo una doppia in cima e faccio battere Luca dal suo telefono
    push_pile(code, [{'id': 'x1', 's': 'C', 'r': 7}, {'id': 'x2', 's': 'S', 'r': 7}])
    host.wait_for_timeout(300)
    before = int(re.search(r'(\d+)', state(g1)['me']).group(1))
    g1.click('#btn-slap')
    host.wait_for_timeout(700)
    check('Schiaffo' in host.inner_text('#status'), 'lo schiaffo di Luca arriva all\'host: ' + host.inner_text('#status'))
    after = int(re.search(r'(\d+)', state(g1)['me']).group(1))
    check(after > before + 1, f'Luca prende il mazzetto ({before} -> {after} carte)')
    g1.screenshot(path=f'{OUT}/multi-luca-2.png')
    # Schiaffo a vuoto da Sara: paga una carta
    host.wait_for_timeout(1300)
    push_pile(code, [{'id': 'y1', 's': 'C', 'r': 5}, {'id': 'y2', 's': 'S', 'r': 6}])
    host.wait_for_timeout(300)
    me2 = state(g2)['me']
    check(not re.search(r'carte|carta', me2), f'Sara rientrata vede ancora l\'inglese: {me2!r}')
    if re.search(r'\d', me2):
        before = int(re.search(r'(\d+)', state(g2)['me']).group(1))
        g2.click('#btn-slap'); host.wait_for_timeout(700)
        after = int(re.search(r'(\d+)', state(g2)['me']).group(1))
        check(after == before - 1, f'schiaffo a vuoto: Sara paga una carta ({before} -> {after})')

    # Schiaffo sul tavolo: oltre al pulsante si batte toccando il mazzetto centrale o il panno.
    def cards(pg):
        return int(re.search(r'(\d+)', state(pg)['me']).group(1))
    def double(tag):
        host.wait_for_timeout(1300)  # fine della presa precedente
        push_pile(code, [{'id': tag + '1', 's': 'C', 'r': 4}, {'id': tag + '2', 's': 'D', 'r': 4}])
        host.wait_for_timeout(300)
    # Conto gli schiaffi che partono davvero dal telefono di Luca.
    g1.evaluate("""() => { const s = window.__scSession; window.__slaps = 0; const send = s.send;
        s.send = (m) => { if (m.t === 'slap') window.__slaps++; return send(m); }; }""")

    # Il proprio mazzetto continua a girare la carta: non batte
    double('d')
    before = cards(g1)
    g1.click('#my-deck'); host.wait_for_timeout(700)
    check(g1.evaluate('window.__slaps') == 0 and cards(g1) <= before,
          f'toccare il proprio mazzetto non batte ({before} -> {cards(g1)} carte)')

    # Tocco sul mazzetto centrale; subito dopo anche pulsante e tasto B: parte un solo schiaffo
    double('p')
    before = cards(g1)
    # Tocco vero sul mazzetto, poi nello stesso istante pulsante e tasto B (dito che rimbalza)
    g1.click('#pile')
    g1.evaluate("""() => {
        document.querySelector('#btn-slap').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true }));
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', bubbles: true }));
    }""")
    host.wait_for_timeout(700)
    check(g1.evaluate('window.__slaps') == 1, f'mazzetto + pulsante + B insieme: un solo schiaffo ({g1.evaluate("window.__slaps")})')
    check(cards(g1) > before + 1, f'battendo sul mazzetto centrale Luca prende le carte ({before} -> {cards(g1)})')
    check('Schiaffo' in host.inner_text('#status'), 'e l\'host lo vede: ' + host.inner_text('#status'))

    # Tocco sul panno, lontano dal mazzetto (bordo sinistro del tavolo, a metà altezza)
    double('f')
    before = cards(g1)
    box = g1.locator('#table').bounding_box()
    g1.mouse.click(box['x'] + 12, box['y'] + box['height'] * 0.5)
    host.wait_for_timeout(700)
    check(cards(g1) > before + 1, f'battendo sul panno del tavolo Luca prende le carte ({before} -> {cards(g1)})')
    g1.screenshot(path=f'{OUT}/multi-luca-tavolo.png')

    # L'host esce dalla partita: il ruolo passa a Luca e il tavolo resta aperto per gli altri
    host.click('.game-top [data-open="menu"]'); host.click('#sheet [data-act="leave"]')
    check('Luca' in host.inner_text('#sheet'), 'uscendo, l\'host vede a chi passa la stanza: ' + ' '.join(host.inner_text('#sheet').split())[:90])
    host.click('#btn-really-leave')
    host.wait_for_selector('#screen-home:not([hidden])', timeout=4000)
    host.wait_for_timeout(500)
    check(g1.locator('#screen-game:not([hidden])').count() == 1 and g2.locator('#screen-game:not([hidden])').count() == 1,
          'Luca e Sara restano al tavolo')
    # Luca ora è l'host: uscendo passa la stanza a Sara
    g1.click('.game-top [data-open="menu"]'); g1.click('#sheet [data-act="leave"]')
    check('Sara' in g1.inner_text('#sheet'), 'Luca è il nuovo host: uscendo passa la stanza a Sara')
    g1.click('#btn-really-leave'); g1.wait_for_selector('#screen-home:not([hidden])', timeout=4000)
    g1.wait_for_timeout(500)
    # Sara è rimasta sola: uscendo chiude la stanza
    g2.click('.game-top [data-open="menu"]'); g2.click('#sheet [data-act="leave"]')
    check('Close the room' in g2.inner_text('#sheet'), 'l\'ultima rimasta chiude la stanza (in inglese)')
    g2.click('#btn-really-leave'); g2.wait_for_selector('#screen-home:not([hidden])', timeout=4000)
    host.wait_for_timeout(300)
    try:
        room_info(code); gone = False
    except urllib.error.HTTPError as e:
        gone = e.code == 404
    check(gone, 'la stanza non esiste più sul server')
    b.close()

real = [e for e in errors if 'ERR_FAILED' not in e]
print('errori in console:', real or 'nessuno')
