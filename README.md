# makefun-point-and-click-20261207

[![make.fun · best-point-and-click-game-20261206-2000](https://make.fun/badge/best-point-and-click-game-20261206-2000.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![rank](https://make.fun/badge/best-point-and-click-game-20261206-2000/edygunawan1994-afk/makefun-point-and-click-20261207/rank.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![reward](https://make.fun/badge/best-point-and-click-game-20261206-2000/edygunawan1994-afk/makefun-point-and-click-20261207/reward.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)

## The Last Ferry Bell — a point and click adventure

Fog is coming in like a debt collector, the ferry Lark's storm lantern is
at the bottom of the harbour, and the last boat is listening for the bell.
Play Nia, the ferryman's apprentice, across three painted rooms — the dock
at dusk, the boathouse, and the Lark's deck. Talk to Captain Bram, fish the
lantern out of the black water with a brass boat hook, fill it with oil,
light it with dry matches, tie the ferry fast with a fresh rope, hang the
lantern high on the mast, then ring the bell so the last boat finds home.

Classic verbs (Look / Talk / Take / Use), a labelled cursor and sentence
line that name what answers back, an inventory strip of drawn objects you
combine with each other and with hotspots, walking animation, gulls, a
sweeping lighthouse beam, and chimes and a harbour bell synthesised in
WebAudio — all art and sound generated in code, fully offline, no assets
to load.

### Controls

- **Mouse click** walk + interact · **right-click** look instantly
- **Keys 1–4** verbs · **Tab + Enter** cycle and use hotspots
- **Arrow keys / A,D** walk · **H** help · **M** mute · **R** restart

## Run it

```sh
node serve.ts          # then open http://localhost:8080
```

Hand-in (Node 22, standard library only):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library in `vendor/`.
Screenshots also travel as base64 text in `screenshots-data/`, which
`main.ts` restores to the exact JPEG bytes.
