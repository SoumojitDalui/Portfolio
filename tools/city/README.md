# The street outside the window

These scripts render the pictures and films in `assets/city/`. Nothing here runs on the website.

## The scene

- `city.py` holds materials, lit interiors and the tools for placing models. `street.py` lays out the block, skyline, steam and cameras; `cars.py` adds everything that drives, plus the signals. Only the `window` view matters: things are placed where the monitor, lamp and window post do not hide them.
- `grade.py` adds distance haze, glow and film tone. `gradeall.py` does that for a run of frames.

## The DJ and the crowd

- `mocap.py` puts recorded human motion on a body, including how the hips travel.
- `dj.py <motions> <out> sim` dresses the DJ in a simulated hoodie. `dj.py <motions> <out> draw 1-172 1440` draws the shadow.
- `visuals.py` makes the moving picture on the club wall and sets the shadow into it. The loop is 344 frames at 30 frames a second.
- `crowd.py` makes 16 dancers, in four parts.

## The boards

- `ads.py` renders the object on each board. `compose.py` sets the type. `signs.py` draws the cart menu and the talk slide.

## Traffic

- `traffic.py 12` works out who drives where: a T-junction with signals, stop lines, turns from the correct lane and safe gaps. It writes `raw.json`; copy that to `traffic.json` for the renderer. One light cycle is 688 frames, and the last frame runs into the first.
- `traffic_check.py` fails the plan if cars touch, run a red, brake too hard or stop flowing. Run it after any change to the timings.
- Everything else loops inside those 688 frames: the club wall, the boards and the steam repeat every 344, so every one of them needs all 344 frames. `adsrest.py` draws the board objects for frames 151 to 344.
- Flying cars return to the start of their lane underground. Anything that jumps in plain sight leaves a one-frame streak, because motion blur follows the jump.

## Steam

- `steam.py <out> 132 230 .45 6 8 0 .35 12` simulates steam from the street stack. The loop needs 436 frames (about 30 minutes): it dissolves its end into its beginning. The billows come from the grid itself: adding noise to a coarse grid gives a woolly edge.
- The steam renders as its own layer (`rawst-*.exr`) and `grade.py` puts it over the city. Cleaned in one picture with the city, thin steam in front of lit windows turns to blobs.
- `STEAMDIR` picks the simulation folder (default `steam-f`).

## Time of day

`TIME=dusk` or `TIME=day` lights the same scene for another hour (`LITK` and `LAMPK` in `city.py`, the sky at the end of `street.py`, the haze in `grade.py`). Every car, dancer and board stays in the same place in the same frame, so the site can fade from one to the other. Never draw from the shared random numbers (`rr`) inside a time-of-day branch: it would rearrange the city.

- `tod.py <dusk|day|night> <card> <width> <samples> <frame> <tag>` renders one still. Use 1920 wide, because the steam layer has that size.
- `tod2.py <avenue samples:noise> <workers per card> <loop with the steam>` renders the dusk loop, then the day loop (about two hours each).
- `plate.py <loop>` makes the empty street, and `regrade.py <loop> <time of day>` finishes the loop again with every flying car cut out from what is behind it. A fast car is blurred, so its pixels are part car, part sky, and each part needs the haze of its own distance. Every frame gets a mask of the cars beside it.
- `encode.sh <folder from regrade.py> <name> <assets/city>` makes the large film, the small film and the still from frame 1. The mask goes into a strip below the picture, so it can never be out of step. `cityscape.js` reads it to keep clouds and fog behind the cars. Then set `film: true` for that time of day in `assets/js/desk/cityscape.js`.
- `depth.py` makes `distance.webp`. It takes the far end of all moments, not the middle: with a middle value, cars left ghosts in the cloudy sky.

The rooftop clock and the arena's sign are drawn live by the page. If the camera or those two boards move, measure `CLOCK` and `SIGN` in `cityscape.js` again.

## Running it

Everything heavy runs on the Windows PC. Set `CITY_PC` to its `user@address` first.

- `pcb.sh <script.py> …` runs any Blender script there.
- `looks.sh <card> <views> <frames> <width> <samples> <tag>` renders several stills from one scene load.
- `clip.sh <view> <width> <samples> <first> <last> <name>` renders a clip across both graphics cards.
- `loop.py <name> <first> <last> <samples:noise> <avenue samples:noise> <workers per card> <loop with the steam>` renders, calms and packs a loop, for example `loop.py w7 1 688 256:.005 1024:.002 3 loop-w4`. The avenue is rendered a second time at higher quality and blended in.
- `go.sh <python file and arguments>` starts a job on the PC, detached, and proves that it runs. `until.sh <log> <word>` waits for a word in a log. `grab.sh <file>` copies a result back whole.
- `put.sh <files>` copies scripts to the PC and checks them by checksum; `fetch.sh <name> <fps>` waits for a loop and brings it back. Both survive a laptop that dozes off.
- `night.py` is the older list runner. It renders the whole list on the PC by itself, retries failures and skips finished frames. Start it with `Invoke-CimMethod Win32_Process Create`, not over a live ssh session: anything started through ssh dies when the laptop sleeps.
- `wall.sh` draws the shadow and the club wall. `composeall.sh` sets the type on every board frame.

## Keeping it steady

The first loops shimmered down the avenue. The causes, biggest first:

1. Street lamps are tiny and very bright. Mirrored in wet road, metal and car roofs they are hit or missed by luck in every frame. They now light the scene without being mirrored; a calm panel of the same colour is mirrored instead (`lamp` in `street.py`).
2. Every frame is cleaned by itself, so leftover grain differs from frame to frame. `steady.py` averages neighbouring frames wherever nothing moved. It uses the end of the loop for the start, so there is no seam.
3. Things that really blinked: flying cars passing in front of the lit windows of the avenue (removed there), and a whole queue indicating in step (now only the car in front).

To check:

- `regions.py <first-last> <frames folder>` scores each part of the picture at full size and draws a map. Read the map: only things that move may be red. `avenue.py` does the same for one box. Do not trust an average over the whole picture, it hid the avenue.
- `joins.py <folder> <pattern> <frames>` compares the step from the last frame back to the first with ordinary steps.
- `crops.py` renders one part in several settings side by side.
- `film_server.py` with `film.mjs` films the result through the homepage's window in a windowless browser, one city frame per drawing. `film_join.py` turns that into a clip that shows the join, and `clipcheck.py` tests the clip.
- `see.mjs <debug port> <jobs.json>` photographs the homepage in a windowless browser for a list of sizes, times of day and weather, and reports errors.
- If a loop comes out without steam, `addsteam.py <name> <loop with the steam>` adds it without rendering again.
- `flicker.py <frames folder> <map.png>` counts how often each part of the picture reverses in brightness. Moving traffic scores; anything that stands still should not.
- `coplanar.py` lists walls that share a plane, which strobe when rendered. Run it with `CHECK=1` set.

The scripts expect the downloads beside them in a working folder: `rb/` (motions), `dl-mint/glb/` (models), `ads/` (board objects), `fac/` (surfaces), `fonts/`.

## Sources

- People, vehicles, street props and board objects: [Mint free 3D models](https://mint.gg/free-3d-models), CC0 1.0.
- Motions and reference bodies: [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), MIT licence. Keep its licence notice if any of it ships with the site.
- Facades, asphalt and paving: [ambientCG](https://ambientcg.com/), CC0 1.0.
- Board type: [Archivo](https://github.com/Omnibus-Type/Archivo), SIL Open Font License.

Shop names, advertisements, the arena, the club and the layout are original.
