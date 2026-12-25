import assert from "node:assert/strict";
import test from "node:test";

import {
  FRIDGE,
  cavity,
  columnXs,
  doorPanelLocal,
  doorPivot,
  drawerLayout,
  drawerRegion,
  fridgeBounds,
  projectSlot,
  shelfTops
} from "../assets/js/fridgeLayout.js";

test("shelves sit above the drawers and stay inside the cavity", () => {
  const inner = cavity();
  const drawers = drawerRegion();
  const tops = shelfTops();

  assert.equal(tops.length, 4);
  assert.ok(tops.every((top, index) => index === 0 || top < tops[index - 1]));
  assert.ok(tops.at(-1) > drawers.topY);
  assert.ok(tops[0] < inner.topY);
});

test("food slots stay inside the fridge cavity", () => {
  const inner = cavity();
  for (let shelf = 0; shelf < FRIDGE.shelfCount; shelf += 1) {
    columnXs().forEach((_, column) => {
      const slot = projectSlot(shelf, column);
      assert.ok(slot.x > inner.leftX + 0.2);
      assert.ok(slot.x < inner.rightX - 0.2);
      assert.ok(slot.z > inner.backZ + 0.15);
      assert.ok(slot.z < inner.frontZ - 0.2);
    });
  }
});

test("drawers tuck behind the door plane when closed", () => {
  const body = fridgeBounds();
  const drawers = drawerLayout();
  const drawerFront = drawers.closedZ + drawers.depth / 2;
  assert.ok(drawerFront < body.frontZ);
  assert.equal(drawers.xs.length, 2);
});

test("door hinge sits on the front-left corner of the body", () => {
  const body = fridgeBounds();
  const pivot = doorPivot();
  const local = doorPanelLocal();
  assert.equal(pivot.x, body.leftX);
  assert.ok(pivot.z > body.frontZ);
  assert.ok(local.x > 1);
  assert.ok(local.z > 0);
});
