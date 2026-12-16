# Blackjack Lab

Practice Hi-Lo counting at a blackjack table or run a timed counting drill. Everything runs in the browser by default. The optional NestJS API uses the same game engine.

## Run locally

Use Node.js 20.16 or newer and npm. Run the following from the project root.

```sh
npm run setup
npm run dev
```

Open the local URL printed by Vite, usually [localhost:5173](http://localhost:5173). For a frontend-only install, run `npm install` and `npm run dev` from `apps/frontend`. Production static files are in `apps/frontend/dist` after the frontend build.

## Practice

The table deals a $10 opening hand from a four-deck shoe, using $1,000 in practice chips. Change the next bet between rounds. Auto-deal is off by default. Settings are saved in this browser when local storage is available. Refreshing starts a fresh session, including a fresh shoe, bankroll and history.

- Choose the eye button to hide the running and true counts. Enter your running count to check it. The guide explains the Hi-Lo values.
- Count every exposed card, including other players’ hands. A face-down card leaves the shoe when dealt and affects the running count only when revealed. True count uses the exact remaining cards divided by 52 and displays one decimal place.
- Choose **Count drill** to practice with 5–40 cards from a separate shuffled deck. Set the pace, pause or resume, then check your answer and review each card’s contribution. Switching modes pauses the other exercise.
- **History** shows the last 50 rounds. Session wins, losses and pushes are counted per hand, including splits. Net is calculated from settled wagers and their returns. The wallet excludes chips currently on the table.
- Change the number of decks (1–8) or extra players (0–6) in Settings. Changes take effect on the next deal. The shuffle button also queues a fresh shoe for the next deal. A new shoe resets the running count and keeps the bankroll.

| Key | Action |
| --- | --- |
| H | Hit |
| S | Stand |
| D | Double |
| P | Split |
| Enter | Deal the next hand |
| Escape | Close a dialog |

### Table rules

The dealer stands on soft 17 and checks for blackjack before player actions. Naturals pay 3 to 2. Double on any first two cards, including after splitting. Split matching ranks into up to four hands per player, subject to available chips and cards. Split aces get one extra card each. A split 21 pays even money. There is no surrender or insurance.

The dealer reveals the hole card once for counting practice, even if everyone busts or has blackjack. The shoe normally changes at 75% penetration. It can change earlier between rounds to reserve enough cards for a full table. Hints and simulated players use basic strategy, without count deviations. Three-deck games use the multi-deck chart. Strategy references are the Wizard of Odds charts for [one deck](https://wizardofodds.com/games/blackjack/strategy/1-deck/), [two decks](https://wizardofodds.com/games/blackjack/strategy/2-decks/) and [four to eight decks](https://wizardofodds.com/games/blackjack/strategy/4-decks/).

## Verify changes

```sh
npm test
npm run build
npx playwright install chromium --only-shell
npm run test:ui
```

The first command tests the game, animation frames, session statistics and API. The UI suite builds the local version with the API URL cleared, serves it at 127.0.0.1:4194 and tests it in headless Chromium. Layout screenshots are written to `test-results/`. The GitLab pipeline runs both suites before building the site. The existing main-branch Cloudflare Pages deployment uses the `blackjack` project.

## Optional API

Run `npm run api` from the root in a separate terminal. Put `VITE_API_URL=http://localhost:3000` in `apps/frontend/.env.local` before starting or building Vite. Set the API's `PORT` and comma-separated `CORS_ORIGINS` for other hosts. By default the API accepts local HTTP development origins.

Each response includes `sessionId`, `state`, `events` and `shuffled`. Existing API clients must retain the session ID across requests. It grants access to this practice session, so keep it out of URLs.

| POST route | JSON body |
| --- | --- |
| `/game/rounds` | Whole-dollar `bet`, optional `decks`, `bots`, `reshuffle` and `sessionId`. Omit the ID for a fresh table. |
| `/game/rounds/:roundId/actions` | `sessionId`, `action` (hit, stand, double or split) and optional `handId`. |
| `/game/state` | `sessionId`. Returns the current table without replaying an action. |

Invalid input returns 400, expired or unknown sessions return 404, and illegal moves return 409. The API keeps up to 1,000 sessions in memory, evicts least recently used sessions at capacity and expires sessions after two idle hours. Restarting the API clears its sessions. Keep a single instance for this in-memory setup.
