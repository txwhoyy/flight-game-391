# Archipelago Courier

[![make.fun competition](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/txwhoyy/flight-game-391/rank.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/txwhoyy/flight-game-391/reward.svg)](https://make.fun/c/best-flight-game-20261220-1200)

A chase-view courier flight game over a hand-built archipelago: **14 island
airstrips, 42 target rings and 8 liveries**. Thread the gold rings for score
and fuel, deliver the mail sack island to island, watch throttle, fuel and
hull, and put the plane down gently — aligned, gear down, sink rate kind —
on the next strip to refuel and repair. Every island is named, carries a
marked runway with edge lights and a harbour village, and the gold beacon
always points at your next ring — the mail target strip is lit amber on the
minimap, so a sortie is always a decision: ring, strip, or home.

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
python3 -m http.server --directory game 8080
```

No network, no build step, no libraries: plain HTML, CSS and ES modules.

## Controls

- **W/S** throttle, **A/D** or **←/→** bank, **↑/↓** pitch
- **F** flaps, **G** gear, **C** chase/cockpit camera, **L** next livery
- **R** restart the route, **M** mute the engine
- Mouse: drag to steer, wheel for throttle

The HUD carries a compass strip with heading, speed and altitude tapes, a
lit instrument panel (attitude, throttle, fuel, hull, vertical speed) and a
minimap of all 14 strips with the mail target and next ring marked.

## Layout

- `game/world-data.js` — the 14 islands, 42 rings, 8 liveries, missions
- `game/flight-model.js` — throttle/bank/pitch physics, fuel, damage, landings
- `game/render.js` — projected 3D terrain, aircraft, instruments and HUD
- `game/main.js` — input, loop, camera and livery switching, engine sound
- `main.ts` — hands `game/` and `screenshots/` in with a dossier

Built for the make.fun best flight game bounty. Join make.fun with referral
code `g586rfkm`: https://make.fun/?ref=g586rfkm

MIT licensed.
