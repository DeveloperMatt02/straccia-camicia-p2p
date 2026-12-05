<p align="center">
  <img src="docs/social-preview.jpg" alt="Straccia Camicia, the Italian card game online" width="820">
</p>

<p align="center">
  <b>The Italian card game, online with friends.</b><br>
  Everyone plays from their own phone or computer, 2 to 6 players. Free, no sign-up.
</p>

<p align="center">
  <a href="https://straccia-camicia.matteotrossi002.workers.dev/"><b>Play now</b></a>
  &nbsp;&nbsp;|&nbsp;&nbsp;
  <a href="README.md">Versione italiana</a>
</p>

---

<table align="center">
  <tr>
    <td align="center"><img src="docs/screenshots/table-en.jpg" width="190" alt="The table in English with Piacentine cards"></td>
    <td align="center"><img src="docs/screenshots/stanza.jpg" width="190" alt="The room with the code to share"></td>
    <td align="center"><img src="docs/screenshots/tavolo.jpg" width="190" alt="The table during a game"></td>
    <td align="center"><img src="docs/screenshots/fine.jpg" width="190" alt="End of the game with tonight's standings"></td>
  </tr>
</table>

## What it is

Straccia Camicia ("tear the shirt") is the Italian cousin of Beggar-My-Neighbour, the card game many Italians learned as kids with the 40-card regional deck. This version is for playing apart: one person creates a room, sends the link to the group, and everyone turns their own cards on their own phone.

- **Online with friends**: a room with a 4-letter code or a shareable link, 2 to 6 players.
- **Runs anywhere**: phone, tablet and computer, straight from the browser. You can add it to your home screen like an app. On a phone it plays in portrait.
- **Actually free**: the site and the rooms run on Cloudflare's free plan, and it works on any network, 4G/5G included.
- **The full rules**, plus regional variants you pick per room.
- **Real cards**: Neapolitan and Piacentine decks from scans of actual printed decks, plus a modern style with big numbers that reads well on a phone. Everyone picks their own the first time they open the game and can change it any time, even mid-game.
- **Avatars**: your name's initial, a hand-drawn icon (moka pot, lucky horn, Vesuvius, the four suits…) or an emoji. Name, deck and avatar are remembered by the browser.
- **Italian and English**: everyone picks their own language, even in the same game.
- **Taunts, sound and vibration**, tonight's standings and instant rematches.
- **Play against the computer** to learn the rules on your own, even offline.

## The rules

It's played with the 40-card Italian deck (cups, coins, clubs and swords). The cards are dealt face down and nobody looks at their own pile.

1. Taking turns, each player turns the top card of their pile onto the middle of the table.
2. Aces, twos and threes make you pay: the next player must turn 1, 2 or 3 cards.
3. If an ace, two or three comes up while you're paying, you stop and the next player has to pay you.
4. If you finish paying without a good card, whoever played the last paying card takes the whole pile, puts it under their cards and starts again.
5. A player who has to play but has no cards left is out, "left in their shirt". Whoever wins every card wins the game.

### Room variants

| Variant | How it works |
| --- | --- |
| Sicilian slap | Two cards of the same value on top of each other: the first to slap takes the pile. Slap by tapping the pile in the middle or the table, or with the button. A wrong slap costs a card. |
| Pace | Free, 6 seconds, or Calabrian (2.5 seconds): when time runs out the card turns itself. |
| Decks | 1, 2 or 3 decks together (40, 80, 120 cards), like the Super Camicia played in Valtellina. |
| Forfeit | Veneto style: at the end, the losers see their shirt torn to pieces. |

Slaps are fair across different connections: the fastest reflex measured on each player's own device wins, not the fastest network.

There's also a known card arrangement that makes the game go on forever, found in 2017 after being an open problem. If it happens, the game notices and calls a draw.

## Playing online

1. Open the site, type your name and tap **Create a room**.
2. Use **Invite friends** to send the link to the group, or read out the code.
3. When everyone's in, pick the rules and tap **Deal the cards**.

Controls:

- **Turn a card**: tap your own pile at the bottom (Space on a computer).
- **Slap**: tap the pile in the middle or anywhere on the table, or the hand button (B on a computer). Your own row at the bottom never slaps: tapping your pile always turns a card.
- **Taunts**: the face button.

Good to know: if someone drops out, their cards keep playing on their own until they reconnect, and reopening the same link puts them back in their seat. If whoever created the room leaves from the menu, another connected player takes over and the room stays open; it closes only when the last player leaves. If the creator stays offline for more than a minute, the role passes on automatically.

Rooms live on the server, not on anyone's phone: if whoever created the room answers a message or loses signal, the game goes on, and anyone who drops reconnects on their own.

## Host your own copy

The site and the rooms are deployed together to Cloudflare's free plan: each room is a [Durable Object](https://developers.cloudflare.com/durable-objects/) the phones connect to over WebSocket. You need Node.js 20.19 or newer and a free Cloudflare account: `npm install`, `npx wrangler login` once, then `npm run deploy`. For local development, `npm run dev` runs the game and the rooms inside [Vite](https://vite.dev).

An admin dashboard on `/admin` shows games played around the world (rooms created, games started and finished, players, variants, duration, trend over time, countries), counted by a Durable Object on the same free plan. It stays off until you set a secret of at least 24 characters: `openssl rand -base64 32 | npx wrangler secret put ADMIN_TOKEN`, then open `/admin` and paste the same value.

The code is plain JavaScript: rules in [`js/engine.js`](js/engine.js), the room in [`js/room.js`](js/room.js), the connection to the room in [`js/net.js`](js/net.js), the server, the anonymous stats and the dashboard in [`server/`](server), the cards in [`js/cards.js`](js/cards.js) and [`public/carte/`](public/carte), avatars in [`js/avatars.js`](js/avatars.js), translations in [`js/i18n.js`](js/i18n.js). Run the tests with `npm test`; the browser test with three phones is `npm run test:e2e` (see the Italian README for the setup).

## Privacy

No accounts, cookies or trackers: your name, deck and avatar stay in your browser. For the stats, the server only keeps anonymous counts per day and per country (as estimated by Cloudflare): no IP addresses, names, room codes or player IDs.

## Credits

Rules from the Italian Wikipedia article [Straccia camicia](https://it.wikipedia.org/wiki/Straccia_camicia). The endless game is the one found with [drago-96/cavacamisa](https://github.com/drago-96/cavacamisa). Neapolitan cards: scans of a Dal Negro deck by Trocche100; Piacentine cards: scan by Florixc; both public domain, from Wikimedia Commons (details in [`public/carte/CREDITI.md`](public/carte/CREDITI.md)).

## License

[MIT](LICENSE).
