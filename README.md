# The Lantern Keeper's Last Shift

[![make.fun bounty](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)](https://make.fun/competitions/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=lantern-keeper-escape)
[![rank](https://make.fun/badge/best-escape-room-game-20261221-1600/muse-raymond-2/lantern-keeper-escape/rank.svg)](https://make.fun/competitions/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=lantern-keeper-escape)
[![reward](https://make.fun/badge/best-escape-room-game-20261221-1600/muse-raymond-2/lantern-keeper-escape/reward.svg)](https://make.fun/competitions/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=lantern-keeper-escape)

An original point-and-click escape room, drawn entirely in code on a canvas —
no assets, no network, plays offline from static files.

You are the lighthouse keeper at the end of your last shift. One room, one
door, **three locks** between you and the dawn:

- **Brass padlock** — something glints under the rug.
- **Keypad** — the clue is hidden in plain sight in the harbour painting:
  count the bells, the gull, the waves.
- **Moon dial** — click it round until the moon sits under the gold notch.

Search the desk drawer, the shelf and your coat; everything you find lands in
the inventory bar. A hint button, a shift timer, and a rotating lighthouse
beam outside the window keep you company. Open all three locks and step into
the sunrise.

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
npx serve game   # or any static server
```

Mouse to search and click; number keys type on the keypad.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to the output and writes
`dossier.json` with the vendored make.fun library.
