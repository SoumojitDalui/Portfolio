# Your own people on the street

The crowd outside the window comes from one list. To put somebody special in it, add a line to `STARS`
at the top of `assets/js/desk/cast.js`. Move the mouse over them on the page and their name shows.

## The quick way: somebody who is already there, in other clothes

```js
export const STARS = [
  { name: "Neon punk", body: "punk-rocker", does: "dance1", at: [2, 55], top: "#ff3d7f" },
];
```

The comment above the list explains every word. The names you can use for `body` are in `BODIES`, just below it.
Leave out `at` and `does`, and they walk around with everybody else.

## Your own 3D person

You need a file with one standing person: `.glb`, `.gltf`, `.fbx` or `.obj`. They must stand upright with the arms
hanging down, or holding something. Not with the arms stretched out sideways.
[Mixamo](https://www.mixamo.com/) can change a pose, and there are tools that turn a picture into a `.glb`.
Only use people and characters you are allowed to put on a public website.

1. Run the tool with [Blender](https://www.blender.org/) (5.0 or newer):

   ```bash
   blender -b -P tools/street-people/make.py -- person.glb my-friend --picture check.png
   ```

   On a Mac, `blender` is `/Applications/Blender.app/Contents/MacOS/Blender`. If it freezes at the start, check whether
   a network drive that is mounted has gone offline.

2. Look at `check.png`. They must face you. If not, run it again with `--turn 90`, `--turn 180` or `--turn 270`.

3. Add the line the tool prints to `STARS`:

   ```js
   { name: "My friend", body: "own:my-friend", at: [2, 55] },
   ```

4. Commit the three new files in `assets/city/live/own/` together with `cast.js`. They are about 100 KB together.

The tool finds the elbows, knees and hips by itself, so there is nothing to rig. Two things to change if they move oddly:

- `--hands free` lets the arms swing, `--hands busy` keeps them still. By itself it looks whether both hands hang free.
- `--coat yes` is for long coats, skirts and dresses, `--coat no` for trousers.

If a file is missing or a name is misspelled, that person stays away and the browser console says why. The city still works.
