# Soumojit Dalui’s portfolio

## Apartment

The homepage is an interactive Three.js workstation inspired by [Felix Rieseberg’s room](https://felixrieseberg.com/). See [the interaction inventory](INTERACTIONS.md) for the controls and their cyberpunk adaptations.

- Drag to look around and scroll to zoom. Select the window to walk along it and fly to the buildings of the city. Escape returns to the desk.
- Select Projects on the computer to browse the 13 projects. Each project has a deep link such as `#work/makodb`.
- Profile, Projects, Career, Contact and Terminal share a tab bar. Home returns to the Personal Terminal menu at `#tv`. Career includes work and education. The printable résumé is always linked in the bottom corner.
- Select Open Terminal or press C for the command prompt. Type `HOME` to return to the monitor menu. Try `HELP`, `FILES`, `RUN 07` or `SNAKE`. Z focuses the main monitor, and 1–6 control the monitor. P opens the profile.
- Use the illuminated switch on the right of the keyboard or press R for room lighting. Select the lamp to control it independently, or the cup to drink some coffee. After three sips it is empty and the next click brings a fresh one.
- Press ? or choose Controls and credits from the clock panel for help and motion controls. Browsers without WebGL 2 use the earlier interactive room at `panorama.html`.

The clock opens Time & weather. By default the window follows New York City’s time, sunrise, sunset and current weather. The city’s calendar sets the season, which tints the daylight. Rain, snow and cloud follow the weather report. The clock on a roof across the street shows the same time as the desk. You can preview lighting, weather and seasons independently.

[Open-Meteo](https://open-meteo.com/en/docs) receives coordinates rounded to one decimal place every 15 minutes. If the forecast is unavailable the room keeps the selected city’s clock and seasonal lighting with clear skies until the next update. Use the [city search](https://open-meteo.com/en/docs/geocoding-api) or choose **Use my location** to switch for this page session. Only the location button requests browser permission and requires HTTPS or localhost. **Disconnect** stops updates and switches to the device clock. **Use New York** restores the default view.

The 3D scene, picking, camera, monitor and controls are in `assets/js/desk/`. Weather logic lives in `assets/js/conditions.js`. The desk uses a locally bundled subset of Three.js 0.170.0 and its RoundedBoxGeometry module. See `assets/vendor/three-LICENSE.txt`.

### Lighting and surfaces

The room's light is ray-traced ahead of time in Blender and stored in `assets/bake/`. Each source is baked on its own layer: window light, a high sun, a low sun, the desk lamp, and the screens and strips. The page re-weights those layers, so day, dusk, night, weather and the lamp switch all come from one bake. A final pass adds bloom, film tone mapping and grain (`assets/js/desk/post.js`).

Wood, plaster, plastic and metal use photographed surface scans from `assets/textures/`. See `ATTRIBUTIONS.md`. Phones load the colour scans only.

The New York paper cup, its coffee and the drinking animation are in `assets/js/desk/coffee.js`. The adjustable lamp is a scanned public-domain model in `assets/models/desk/`, loaded by `assets/js/desk/props.js` and placed in `assets/js/desk/room.js`. To replace the lamp, download its 1k glTF from Poly Haven into a folder named `dl-model-<slug>`, add it to the table at the top of `tools/models/convert.py`, and run:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/models/convert.py -- <folder holding the downloads> assets/models/desk
```

Then bake again, because the room has changed.

Editing the room changes its fingerprint. The page then ignores the old bake and falls back to live lights until you bake again:

```bash
python3 tools/bake/receive.py tools/bake/work
```

Leave that running, open `http://localhost:8000/?export` once, then:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/bake/bake.py -- tools/bake/work assets/bake
```

The bake takes about two minutes on an Apple M4. Add `--quick` for a rough 15-second pass, or `--preview` to render test stills into `tools/bake/work/` without baking.

### Times Square outside the window

The window looks out on a live 3D Times Square at night. Its houses are real shapes that carry pictures ray-traced in Blender from the window and from every stop, so walking along the window shifts the view as it would outside. Cars, people, trains, flying machines, holograms and the club are drawn live.

- Walk with A and D or by dragging. Point at the name, Skills, Projects, Résumé or Contact and click to fly there. Escape comes back.
- `assets/js/desk/live.js` loads and draws it, `streets.js` holds the rules of traffic and crowds, `flight.js` the camera, `fronts.js` what the buildings say. The pictures and shapes are in `assets/city/live/`.
- `playlist.js`, `garden.js`, `titles.js` and `cast.js` are plain lists: who plays at the club, what the Garden announces, the words on the tower and who walks the streets.
- `choice.js` decides who sees it. The filmed street below takes over with data saving on, when the city does not load, or when a device is too slow for it. `?live=0` always shows the film, `?live=1` never does. `?fps=1` writes the speed on the screen.

### The filmed street

The street that stands in for it is path-traced ahead of time in Blender and played as a loop of 688 frames (23 seconds). There is a version for night, dusk and day. `tools/city/README.md` explains how to render them.

- `assets/city/` holds a still picture and a film for each time of day. The still shows first and the film starts from it, so a slow connection, reduced motion or a browser that blocks silent video leaves the still in place. `distance.webp` says how far away each part of the empty street is. A strip below every still and film marks the flying cars, so that clouds and fog stay behind them.
- `assets/js/desk/cityscape.js` shows them and draws everything live: fog, clouds, rain, snow, lightning, the rooftop clock and the arena's sign. `SCENES` lists which times of day have a film.
- `assets/js/desk/film.js` hides the restart of the loop by letting two players take turns.
- `assets/js/desk/framing.js` places the picture for every camera position, so that its edges stay out of sight.
- `assets/js/desk/shaders.js` holds the rain, snow and the beads on the glass.

Night, dusk, day and the six weather types ease into each other. Pausing motion stops the street and disables lightning.

### The link preview

`assets/preview.jpg` (1200 × 630) is the picture other apps show when someone shares the site. The tags at the top of `index.html` need its full web address, so change them if the site moves.

### Update the arena's sign

Edit the `message` field in [assets/status.json](assets/status.json) and publish that file with the site. The sign over the arena's entrance displays up to 36 characters as plain text. Visible pages check once a minute and keep the last valid message if a request fails. Reload to see an update immediately. This is a public message shared by visitors. If the message is empty, the sign advertises tonight's show.

## Project data

The old graph address now redirects to Projects. The catalog uses the project groups in `assets/js/universeData.js` and repository details from `assets/js/fridgeData.js`.

## Fridge

The previous Three.js experience is available at `fridge.html`.

- Exterior post-it notes: profile, blog, contact, resume, and game leaderboard
- Plain printable resume at `resume.html` for visitors who skip the fridge
- The door opens on its own after a few seconds if the visitor has not interacted yet
- Main shelves: project domains represented by cuisine-coded processed food
- Vegetable drawer: technical experience and the Equal Cuts mini-game
- Fruit drawer: education/certifications and the Fruit Slice mini-game
- Door shelves: hobby gacha and the reusable portfolio repository link

Old links to `tree.html` open the apartment. The original tree is archived at `legacy-tree.html`.

## Fridge Data Model

The fridge content is defined in `assets/js/fridgeData.js`. Scene construction and interaction live in `assets/js/fridge.js`; both mini-games live in `assets/js/miniGames.js`.

```text
resume + GitHub -> fridgePortfolio -> notes / drawers / cuisine shelves / mini-games
```

## Original Tree

The tree is generated from structured resume data:

- Roots: education and foundations
- Trunk: professional profile
- Branches: experience domains
- Leaves: skills
- Fruit: projects
- Orbiting nodes: contact links

## Procedural Model

The scene uses a resume-derived data object in `assets/js/data.js`.

```text
resume data -> weighted portfolio model -> deterministic tree layout -> Three.js scene
```

Current generated elements:

- Root length and marker size are based on education/certification weights.
- Trunk markers are generated from major accomplishments.
- Branch direction, radius, and endpoint are generated from work-domain weights.
- Experience type influences branch placement and prominence. Production work grows lower/thicker, open-source work pushes outward, academic/retrieval work sits higher, prototypes stay lighter, and internships remain smaller/lower.
- Skill clusters become canopy masses and leaf density.
- Project fruits are placed near their matching branch, sized by project weight, and colored by experience type.

The generator is seeded, so the same resume data produces the same tree. Changing weights, skills, branches, or projects changes the tree while keeping the overall style stable.

## Run Locally

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000/`.

The homepage uses local assets and has no build step. The archived scenes load Three.js from `unpkg`. Run the tests with `node --test tests/*.test.js`.

## Tree Generator Adapter

The app now has an `ez-tree` adapter in `assets/js/ezTreeAdapter.js`.

```text
resumeTreeData -> resumeToEzTreeOptions() -> @dgreenheck/ez-tree TreeOptions
```

The archived tree uses the generated `ez-tree` skeleton. To inspect the legacy portfolio-specific renderer, open

```text
http://localhost:8000/legacy-tree.html?skeleton=legacy
```

This keeps resume semantics and portfolio decoration separate from the external procedural tree generator.

## Assets

The workstation and apartment use local fonts under the SIL Open Font License. See `assets/fonts/OFL.txt` for Familjen Grotesk and `assets/fonts/chakra-OFL.txt` for Chakra Petch and `assets/fonts/rajdhani-OFL.txt` for Rajdhani.

Grass texture: Grass 002 from ambientCG, released under CC0.
