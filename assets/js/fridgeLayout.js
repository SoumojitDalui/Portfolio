export const FRIDGE = {
  width: 2.52,
  height: 5.16,
  depth: 1.46,
  wall: 0.08,
  radius: 0.05,
  bottomY: -2.56,
  centerX: 0,
  backZ: -0.88,
  doorThickness: 0.14,
  doorGap: 0.012,
  doorOverlay: 0.018,
  shelfThickness: 0.042,
  shelfCount: 4,
  drawerHeight: 0.8,
  drawerGap: 0.05,
  kickHeight: 0.12,
  foodZOffset: -0.1
};

export function fridgeBounds(spec = FRIDGE) {
  const halfWidth = spec.width / 2;
  return {
    leftX: spec.centerX - halfWidth,
    rightX: spec.centerX + halfWidth,
    bottomY: spec.bottomY,
    topY: spec.bottomY + spec.height,
    backZ: spec.backZ,
    frontZ: spec.backZ + spec.depth,
    centerY: spec.bottomY + spec.height / 2,
    centerZ: spec.backZ + spec.depth / 2
  };
}

export function cavity(spec = FRIDGE) {
  const body = fridgeBounds(spec);
  return {
    leftX: body.leftX + spec.wall,
    rightX: body.rightX - spec.wall,
    bottomY: body.bottomY + spec.wall,
    topY: body.topY - spec.wall,
    backZ: body.backZ + spec.wall,
    frontZ: body.frontZ - spec.doorGap
  };
}

export function drawerRegion(spec = FRIDGE) {
  const inner = cavity(spec);
  const topY = inner.bottomY + spec.drawerHeight;
  return {
    leftX: inner.leftX,
    rightX: inner.rightX,
    bottomY: inner.bottomY,
    topY,
    backZ: inner.backZ,
    frontZ: inner.frontZ,
    height: spec.drawerHeight,
    centerY: (inner.bottomY + topY) / 2
  };
}

export function shelfTops(spec = FRIDGE) {
  const inner = cavity(spec);
  const drawers = drawerRegion(spec);
  const lowestTop = drawers.topY + spec.drawerGap;
  const bay = (inner.topY - lowestTop) / spec.shelfCount;
  return Array.from({ length: spec.shelfCount }, (_, index) => inner.topY - bay * (index + 1));
}

export function columnXs(spec = FRIDGE) {
  const inner = cavity(spec);
  const width = inner.rightX - inner.leftX;
  const pitch = width * 0.3;
  return [-pitch, 0, pitch];
}

export function columnIndexFor(count, index) {
  if (count === 1) return 1;
  if (count === 2) return index === 0 ? 0 : 2;
  return index;
}

export function projectSlot(shelfIndex, columnIndex, spec = FRIDGE) {
  const inner = cavity(spec);
  const tops = shelfTops(spec);
  const xs = columnXs(spec);
  return {
    x: xs[columnIndex],
    z: (inner.backZ + inner.frontZ) / 2 + spec.foodZOffset,
    shelfTop: tops[shelfIndex],
    yaw: [0.18, -0.06, -0.2][columnIndex] ?? 0
  };
}

export function doorPivot(spec = FRIDGE) {
  const body = fridgeBounds(spec);
  return {
    x: body.leftX,
    y: body.centerY,
    z: body.frontZ + spec.doorGap
  };
}

export function doorSize(spec = FRIDGE) {
  return {
    width: spec.width + spec.doorOverlay * 2,
    height: spec.height - spec.kickHeight + spec.doorOverlay,
    depth: spec.doorThickness
  };
}

export function doorPanelLocal(spec = FRIDGE) {
  const body = fridgeBounds(spec);
  const size = doorSize(spec);
  const pivot = doorPivot(spec);
  const doorBottom = body.bottomY + spec.kickHeight - spec.doorOverlay;
  return {
    x: size.width / 2,
    y: doorBottom + size.height / 2 - pivot.y,
    z: size.depth / 2
  };
}

export function drawerLayout(spec = FRIDGE) {
  const inner = cavity(spec);
  const region = drawerRegion(spec);
  const gap = 0.06;
  const width = (inner.rightX - inner.leftX - gap) / 2;
  const depth = (inner.frontZ - inner.backZ) * 0.88;
  const height = region.height - 0.05;
  const front = inner.frontZ - 0.04;
  const closedZ = front - depth / 2;
  return {
    width,
    depth,
    height,
    closedZ,
    openZ: closedZ + 0.9,
    xs: [inner.leftX + gap / 2 + width / 2, inner.rightX - gap / 2 - width / 2],
    centerY: region.centerY
  };
}

export function wallZ(spec = FRIDGE) {
  return spec.backZ - 0.07;
}

export function floorY() {
  return -2.64;
}
