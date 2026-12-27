// The street outside is a film on a flat screen far behind the window.
// This places the screen for every camera position so that its edges stay out of sight.
export const SCREEN = { z: -16, width: 20, height: 11.25 };
// Where the camera stands when you lean out. The film was shot from this distance,
// so turning the head here gives true perspective.
export const LOOKOUT = [-0.32, 1.79, -2.9];
// The live city: you stand at x and walk along the window, from its left end to its right end.
export const WALK = { x: 0.25, z: -0.9, left: -3.1, right: 2.4 };
const OPENING = { z: -2.04, left: -3.97, right: 3.42, bottom: 0.5, top: 4.06 };
const DESK = { x: -0.96, y: 3.17, scale: 1.05 };
const LEAN = { x: -0.4, y: 1.12, scale: 1.07 };

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const DEGREES = 180 / Math.PI;

// The part of the screen's plane the camera can see: its field of view, cut down by the window frame.
export function visible([x, y, z], corners) {
  const spot = corners.map(([dx, dy, dz]) => {
    const distance = (SCREEN.z - z) / Math.min(dz, -0.05);
    return [x + dx * distance, y + dy * distance];
  });
  const across = spot.map((p) => p[0]),
    up = spot.map((p) => p[1]);
  const seen = {
    left: Math.min(...across),
    right: Math.max(...across),
    bottom: Math.min(...up),
    top: Math.max(...up),
  };
  if (z > OPENING.z + 0.01) {
    const spread = (SCREEN.z - z) / (OPENING.z - z);
    seen.left = Math.max(seen.left, x + (OPENING.left - x) * spread);
    seen.right = Math.min(seen.right, x + (OPENING.right - x) * spread);
    seen.bottom = Math.max(seen.bottom, y + (OPENING.bottom - y) * spread);
    seen.top = Math.min(seen.top, y + (OPENING.top - y) * spread);
  }
  return seen.right > seen.left && seen.top > seen.bottom ? seen : null;
}

export function place(eye, corners) {
  // The desk and the ledge each have their own framing. It changes over as the camera passes the window.
  const q = clamp((2.5 - eye[2]) / 5.4, 0, 1),
    turn = q * q * (3 - 2 * q);
  const at = {};
  for (const key of ["x", "y", "scale"]) at[key] = DESK[key] + (LEAN[key] - DESK[key]) * turn;
  const seen = visible(eye, corners);
  if (!seen) return { ...at, seen: false };
  at.scale = Math.max(
    at.scale,
    (seen.right - seen.left) / SCREEN.width,
    (seen.top - seen.bottom) / SCREEN.height
  );
  const halfWidth = (SCREEN.width * at.scale) / 2,
    halfHeight = (SCREEN.height * at.scale) / 2;
  at.x = clamp(at.x, seen.right - halfWidth, seen.left + halfWidth);
  at.y = clamp(at.y, seen.top - halfHeight, seen.bottom + halfHeight);
  return { ...at, seen: true };
}

// Half the film's height and width as seen from the ledge, less a little for the pointer's sway.
const DISTANCE = LOOKOUT[2] - SCREEN.z,
  SPARE = 0.35;
const UP = ((SCREEN.height * LEAN.scale) / 2 - SPARE) / DISTANCE;
const SIDE = ((SCREEN.width * LEAN.scale) / 2 - SPARE) / DISTANCE;

// The widest view, in degrees, that the film can fill in a window of this shape.
export function widest(fov, aspect) {
  return Math.min(fov, 2 * Math.atan(UP) * DEGREES, 2 * Math.atan(SIDE / aspect) * DEGREES);
}

// How far the head may turn before the film ends, in radians to each side.
export function reach(fov, aspect) {
  const half = Math.tan(fov / DEGREES / 2);
  return {
    yaw: Math.max(0, Math.atan(SIDE) - Math.atan(half * aspect)),
    pitch: Math.max(0, Math.atan(UP) - Math.atan(half)),
  };
}
