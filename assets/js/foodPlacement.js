const BITE_MODELS = new Set(["dim-sum", "maki-salmon", "sushi-egg", "rice-ball"]);

export function foodKind(modelName) {
  return BITE_MODELS.has(modelName) ? "bite" : "dish";
}

export function slotLimits(kind = "dish") {
  if (kind === "bite") {
    return { width: 0.3, depth: 0.3, height: 0.24 };
  }
  return { width: 0.56, depth: 0.48, height: 0.52 };
}

export function plateRadius(kind = "dish") {
  return kind === "bite" ? 0.14 : 0.24;
}

export function groundingOffset(surfaceY, boundsMinY, clearance = 0.008) {
  return surfaceY + clearance - boundsMinY;
}

export function fittedScale(size, limits) {
  const sx = limits.width / Math.max(size.x, Number.EPSILON);
  const sy = limits.height / Math.max(size.y, Number.EPSILON);
  const sz = limits.depth / Math.max(size.z, Number.EPSILON);
  return Math.min(sx, sy, sz);
}

export function normalizedModelScale(size, maxFootprint = 0.52, maxHeight = 0.42) {
  return fittedScale(size, { width: maxFootprint, depth: maxFootprint, height: maxHeight });
}

export function groundedLocalPosition(bounds, surfaceY, targetX = 0, targetZ = 0, clearance = 0.008) {
  return {
    x: targetX - (bounds.min.x + bounds.max.x) / 2,
    y: groundingOffset(surfaceY, bounds.min.y, clearance),
    z: targetZ - (bounds.min.z + bounds.max.z) / 2
  };
}
