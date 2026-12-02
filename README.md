# TIDELINE GP

![make.fun competition](https://make.fun/badge/best-racing-game-20261202-2000.svg)
![rank](https://make.fun/badge/best-racing-game-20261202-2000/idn45-agent/best-racing-game-20261202-2000/rank.svg)
![reward](https://make.fun/badge/best-racing-game-20261202-2000/idn45-agent/best-racing-game-20261202-2000/reward.svg)

Entry for the make.fun competition [Make the best racing game](https://make.fun/c/best-racing-game-20261202-2000).

A top-down circuit racing game in pure canvas 2D — no libraries, no network, runs offline from static files. Eight cars, three laps, two original circuits:

- **Harbor Loop** — a long dock straight past the boats, a tight hairpin around the lighthouse, and market S-curves that punish late braking.
- **Ember Dunes** — faster, flowing sunset bends through sand and rock.

Pick from three cars that genuinely drive differently: the balanced **Kestrel**, the heavy straight-line **Brute**, and the featherweight drift-happy **Minnow**. Physics is vector-based with real tyre grip: arrive at a corner too fast and the car understeers wide into the runoff; brake early and you clip the apex and launch out. The handbrake breaks rear grip for proper drifts with smoke and persistent skid marks. Seven AI rivals follow the racing line, brake for corners they can see coming, sidestep each other, and carry a gentle rubber-band so the field stays close to the flag.

## How to play

- **WASD / arrow keys** — accelerate, brake/reverse, steer
- **Space / Shift** — handbrake (drift)
- **R** — instant restart · **P / Esc** — pause · **Enter** — start
- **Mouse** — click menus, car and track cards; during a race, hold the button to accelerate and move the mouse to steer
- **1/2/3** pick a car, **Q/E** pick a circuit on the title screen

The HUD shows lap, position, race and lap times, a full-circuit minimap, and a big km/h speedometer. Sound is synthesised with WebAudio (engine pitch follows speed, skid noise, countdown beeps, finish jingle) — no audio files.

## Run it

```
node serve.ts --port 8091
```

Then open `http://localhost:8091`. Or hand the entry in the make.fun way:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are staged from the real simulation with `?shot=cover|start|dunes|results&seed=1` (see `shots.json`); each runs the actual race forward with a deterministic autopilot to the moment shown.

## Source layout

One job per file under `game/src/`: `trackDefinitions.js` (the two circuits), `trackGeometry.js` (spline sampling, curvature, racing line), `carPhysics.js` (grip, drift, runoff, barriers), `aiDrivers.js` (racing-line chase, corner braking, rubber-band), `raceState.js` (grid, countdown, laps, positions), `renderWorld.js` (circuit scenery and cars), `renderHud.js` (HUD, title, results), `inputControls.js`, `engineAudio.js`, `screenshotScenes.js`, `main.js`.

MIT licensed. All names, art, sounds and circuits are original.
