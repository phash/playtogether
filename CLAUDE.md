# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Build & Run Commands

```bash
# Docker (recommended) - starts all services (postgres, redis, server, client)
docker compose up -d
docker compose up -d --build  # rebuild after changes
docker compose logs -f        # view logs

# Local development (Node.js 18+)
npm install
npm run build:shared          # must build shared package first
npm run dev                   # runs server + client concurrently
npm run dev:server            # server only (localhost:3001)
npm run dev:client            # client only (localhost:5173)

# Testing (vitest, config in vitest.config.ts)
npm test                      # run all tests
npm run test:watch            # watch mode
npm run test:coverage         # with v8 coverage

# Database (run from packages/server/)
npx prisma migrate dev        # create/apply dev migration
npx prisma migrate deploy     # apply migrations in production
npx prisma db push            # push schema without migration
npx prisma studio             # GUI for browsing data
npx prisma generate           # regenerate client after schema changes

# Android APK
cd android && ./gradlew assembleDebug
# Output: android/app/build/outputs/apk/debug/app-debug.apk
```

Makefile shortcuts for Docker: `make up`, `make down`, `make logs`, `make dev`, `make clean`, `make health`.

## Architecture

### Monorepo Structure (npm workspaces)
- `packages/shared/` - TypeScript types and utilities (must build first: `npm run build:shared`)
- `packages/server/` - Express + Socket.io backend with Prisma ORM (ESM, `"type": "module"`)
- `packages/client/` - React + Vite + Zustand frontend
- `android/` - Native Kotlin Android app with Jetpack Compose

### Key Server Directories
```
packages/server/src/
├── games/           # Game engines, GameManager, PlaylistManager
├── rooms/           # RoomManager (room lifecycle, 4-char codes), SessionManager (session flow)
├── socket/          # handlers.ts (all Socket.io message routing)
├── services/        # Business logic (auth, stats, leaderboard)
├── routes/          # REST API routes
├── middleware/       # Auth, error handling
└── db/              # Prisma client singleton
```

### Game Engine Pattern
All game engines extend `BaseGameEngine` in `packages/server/src/games/`:

```typescript
class MyGameEngine extends BaseGameEngine {
  start(): void { }
  handleAction(action: GameAction): void { }
  getState(): AnyGameState { }
  getGameType(): GameType { }
  protected startRound(): void { }
  protected onPlayerRemoved(playerId: string): void { }  // keep the round going
}
```

`BaseGameEngine` provides: timer management (`startTimer`, `startCountdownTimer`), score tracking (`addScore`), speed bonus calculation (`calculateSpeedScore` for 1.0-2.0x multipliers), round advancement (`nextRound`), event emission (`emit`, `emitGameState`).

To add a new game:
1. Create engine class extending `BaseGameEngine`
2. Register in `GameManager.ts` `GAME_ENGINES` map
3. Export from `games/index.ts`
4. Add types to `packages/shared/src/types/game.ts`

### Real-time Communication
- Server uses Socket.io (`packages/server/src/socket/handlers.ts` routes all messages)
- Messages follow typed protocol in `packages/shared/src/types/messages.ts`
- All messages go through a single `'message'` event with `{ type, payload }` structure
- Client messages: `create_room`, `join_room`, `game_action`, `moody_update`, etc.
- Server messages: `room_created`, `game_state`, `player_joined`, `timer_tick`, etc.
- 30-second disconnect grace period before removing players (reconnect via `reconnect` message)
- `reconnect` requires the secret `reconnectToken` from `room_created`/`room_joined`; name and code are never enough
- `game_state` is sent per player: `getStateFor(playerId)` hides answers and words until the reveal

### Client State Management
- Zustand store in `packages/client/src/store/gameStore.ts` manages all state
- Socket connection, room state, game state, and actions all in one store
- Game-specific React components in `packages/client/src/games/`, rendered by `GamePage` by `gameState.type`

### Client Design System
- Comic look: ink outlines, flat colours, one SVG character per game (`src/art/GameArt.tsx`)
- Tokens in `src/styles/tokens.css` (each game sets `--ground` via `data-game`), shared classes in `global.css`, game parts in `games.css`
- Shared components in `src/ui/` (`Panel`, `Balloon`, `Ranking`, `GuessForm`, ...); prefer them over inline styles
- A new game needs a character in `ART`, a ground colour, and a case in `PlayerStrip`

### Room & Session System
- `RoomManager` handles room lifecycle (create, join, leave, reconnect)
- Rooms identified by 4-character codes, host controls game start
- `SessionManager` runs a session: countdown, game, results, vote on the next game, until the host ends it or fewer than 2 players remain
- Socket events: `game_starting`, `game_results`, `vote_start`, `vote_result`, `session_ended`, `timer_tick`

### Scoring System
- `calculateSpeedScore(base, timeLeftMs, maxTimeMs)` in `BaseGameEngine` for speed bonuses (1.0-2.0x)
- Quiz Champ: streak bonuses (+25 at 3 correct, +50 at 5+); hard questions are star questions with 200 instead of 100 base points, one per 5 rounds
- `SessionManager` keeps the quiz questions already asked, so none repeats within a session until its pool is used up
- Ties: `winners` lists every top scorer, equal scores share a rank
- Game-specific stats stored as JSON in `UserStats.gameSpecificStats`

### Database (Prisma + PostgreSQL)
Schema in `packages/server/prisma/schema.prisma`:
- `User` / `Session` - accounts (can be guests) and auth sessions
- `Moody` - avatar customization, XP, cosmetics, streaks
- `UserStats` - game statistics (with `gameSpecificStats` JSON field)
- `GameScore` - per-round scoring with base points and speed bonus
- `MonthlyScore` / `CrownHolder` - monthly leaderboard system
- `GameSession` / `GameParticipant` - game history
- `Achievement` / `UserAchievement` - achievement system

### Version Management
`version.json` at repo root is the single source of truth for app version. Used by Vite build (injected as `__APP_VERSION__`) and Android build (`versionName` in `build.gradle.kts`).

## Environment Configuration

Key variables in `.env` (see `.env.example`):
- `SERVER_PORT` - external server port (default: 3001)
- `CLIENT_PORT` - external client port (default: 80)
- `VITE_SERVER_URL` - WebSocket URL for client (must match server's external URL)
- `CLIENT_URL` - CORS origin (must match client's external URL)

**Important for mobile access:** Both `VITE_SERVER_URL` and `CLIENT_URL` must use the server's LAN IP (not localhost) for devices to connect over the network.

## Production

Runs at https://playtogether.musikersuche.org, in `/opt/playtogether` on the VPS behind its central Caddy (`/opt/caddyserver`).

- Deploy there with `git pull && make prod-build && make prod-up`, check with `make prod-health`
- The `prod-*` targets include `docker-compose.caddy.yml`; without it the client leaves the `caddy-proxy` network and the site answers with 502
- Secrets are in `.env.production` on the server only

## Name and Mascot

- The app is called Zockadoo for users. `playtogether` stays the internal name (repo, packages, containers, domain).
- The mascot is a cockatoo: `src/art/Mascot.tsx`, `public/favicon.svg`, `public/icons/`, and the PNGs in `twa/app/src/main/res`. Change them together.

## Play Store App (`twa/`)

- Trusted Web Activity that shows the live site full screen; app ID `de.mr_development.zockadoo`, version from `version.json`
- Build with `cd twa && ./gradlew bundleRelease` (needs `ANDROID_HOME`); output is `app/build/outputs/bundle/release/app-release.aab`
- Signing uses `ZOCKADOO_KEYSTORE` and `ZOCKADOO_KEYSTORE_PASSWORD`; never commit the keystore
- Full screen needs `packages/client/public/.well-known/assetlinks.json` with the signing fingerprints, otherwise Chrome shows an address bar

- Store texts are in `twa/store/de-DE/`

## Privacy

- The policy is `packages/client/public/datenschutz.html`, served at `/datenschutz`. It must match the code: whoever stores or logs new player data updates it.
- The account API (`/api/auth`, `/api/friends`, ...) only exists with `ACCOUNTS_ENABLED=true`; the client has no sign-in and does not link to `/friends`
- Never log player names or IP addresses. Without an account nothing about a player is written to the database.

## Native Android App (`android/`)

- Server URL configured in `android/app/build.gradle.kts` as `BuildConfig.SERVER_URL`
- Debug build uses local network IP, release build uses production URL
- Version displayed on HomeScreen via `BuildConfig.VERSION_NAME`
- APK download available at `/download` endpoint on server

## Implemented Games

| Game Type | Engine Class | Description |
|-----------|--------------|-------------|
| `anagramme` | AnagrammeEngine | Unscramble letters to form a word |
| `quiz_champ` | QuizChampEngine | 4-option quiz with streak bonuses |
| `entweder_oder` | EntwederOderEngine | Majority vote either/or |
| `gluecksrad` | GluecksradEngine | Wheel of Fortune with turn-based play |
| `tic_tac_toe` | TicTacToeEngine | Tic-tac-toe with tournament brackets |
| `rock_paper_scissors` | RockPaperScissorsEngine | Rock-paper-scissors tournament |
| `hangman` | HangmanEngine | Cooperative hangman word guessing |
| `reaction_test` | ReactionTestEngine | Reaction speed test with random signal |
| `word_guess` | WordGuessEngine | Explain words for others to guess |
| `emoji_draw` | EmojiDrawEngine | Draw with emojis on a 4x4 grid |

### Game Content
Content data in `packages/shared/src/data/gameContent.ts`:
- 245 quiz questions (8 categories, 3 difficulty levels)
- 91 either/or questions (7 categories)
- 150 German words (easy/medium/hard) for Anagramme, Hangman, Gluecksrad
- 100 Gluecksrad phrases (7 categories)
- ~70 word guess words with taboo words
- ~50 emoji draw words with categories
- 84 emojis in 6 categories for emoji palette
- Utility functions: `shuffleArray`, `scrambleWord`, `getRandomWords`, `getRandomQuestions`, `getRandomWordGuessWords`, `getRandomEmojiDrawWords`
