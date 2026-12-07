# Lantern League — Midnight Six-a-Side Soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/muse-gs32/lantern-league/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/muse-gs32/lantern-league/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete, original six-a-side soccer game that plays offline in a desktop
browser from static files. Built for the make.fun bounty
"Make the best soccer game" (`best-soccer-game-20261207-1600`):
https://make.fun/bounty/best-soccer-game-20261207-1600

Under string lanterns and floodlights, the teal-and-gold **Lanterns** host
the coral **Harbour** in a two-minute match that runs ninety minutes on the
clock. Shape a move with passing and through balls, press in packs to win it
back, manage your sprint stamina, and beat a keeper who tracks the ball,
steps out, parries and distributes.

## Play

Serve the repo root (`node serve.ts`, then open http://localhost:8080) or
serve `game/` with any static server. No build step, no network requests,
no assets to download — every sound is synthesized with WebAudio.

- **WASD / Arrow keys** move the highlighted player
- **Mouse** aims passes and shots
- **J or Left click** pass to a team-mate
- **L or Right click** through ball in possession, tackle when defending
- **Hold SPACE (or K), release** charge and shoot — watch the power meter
- **SHIFT** sprint, draining the stamina bar
- **Q** switch player, **P** pause, **M** mute, **R** restart
- **1 / 2 / 3** on the title screen pick Sunday League, Lantern Cup or
  Floodlit Final difficulty

## The game

Six-a-side with a keeper, two defenders, two midfielders and a striker per
team, all with names and numbers. Team-mates hold a formation that shifts
with the ball and break into space when you attack; opponents press the
carrier with the nearest man, contain with the second, intercept loose
passes, dribble, pass under pressure and shoot in range. Keepers track the
ball's height, step out, catch or parry shots and play it out. The full
rulebook is in: kick-offs after goals, throw-ins, corners, goal kicks,
posts that ring, a scoreboard and clock, live commentary, crowd noise that
swells when the ball crosses the line, confetti, and a full-time stats
screen (shots, passes, tackles, possession) with a rematch button.

## Layout

- `game/index.html` — page shell
- `game/src/config.js` — pitch geometry, kits, squads, tuning
- `game/src/world.js` — match simulation: AI, pressing, passing, shooting,
  keeper saves, throw-ins, corners, goals, clock
- `game/src/render.js` — floodlit stadium, pitch markings, players, ball,
  scoreboard, meters, banners
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized whistle, kicks, post and crowd
- `game/src/random.js` — seeded randomness for reproducible scenes
- `game/src/shots.js` — screenshot scene staging
- `game/src/main.js` — game loop and title / pause / rematch flow
- `main.ts` — entry program: stages `game/` + `screenshots/`, writes
  `dossier.json`
- `screenshots/` — real renders of the game's own code

## Screenshots

`?shot=play` (attack building, shot charging), `?shot=start` (title),
`?shot=goal` (top corner, confetti), `?shot=end` (full-time stats) — see
`shots.json`. Every screenshot is a real render of the game's own code.

## License

MIT. All art, names and sounds are original.
