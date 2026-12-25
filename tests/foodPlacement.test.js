import assert from "node:assert/strict";
import test from "node:test";

import {
  foodKind,
  fittedScale,
  groundedLocalPosition,
  groundingOffset,
  normalizedModelScale,
  plateRadius,
  slotLimits
} from "../assets/js/foodPlacement.js";

test("grounds a model's lowest point directly above a shelf", () => {
  const shelfTop = 0.68;
  const modelMinY = -0.21;
  const offset = groundingOffset(shelfTop, modelMinY);
  assert.equal(Number((modelMinY + offset).toFixed(3)), 0.688);
});

test("fits dish and bite models inside their shelf slots", () => {
  const dish = fittedScale({ x: 2, y: 1, z: 1.5 }, slotLimits("dish"));
  assert.ok(2 * dish <= slotLimits("dish").width + 1e-9);
  assert.ok(1 * dish <= slotLimits("dish").height + 1e-9);

  const bite = fittedScale({ x: 0.12, y: 0.07, z: 0.1 }, slotLimits("bite"));
  assert.ok(0.12 * bite <= slotLimits("bite").width + 1e-9);
  assert.ok(0.12 * bite < 0.4);
});

test("keeps sushi-scale items on a saucer instead of a dinner plate", () => {
  assert.equal(foodKind("maki-salmon"), "bite");
  assert.equal(foodKind("pizza"), "dish");
  assert.ok(plateRadius("bite") < plateRadius("dish"));
});

test("centers a model over a shelf slot and sits it on the plate", () => {
  const position = groundedLocalPosition(
    { min: { x: -0.4, y: -0.1, z: -0.2 }, max: { x: 0.2, y: 0.3, z: 0.4 } },
    1.2,
    0,
    0
  );
  assert.equal(Number(position.x.toFixed(3)), 0.1);
  assert.equal(Number(position.z.toFixed(3)), -0.1);
  assert.equal(Number((-0.1 + position.y).toFixed(3)), 1.208);
});

test("normalizedModelScale still clamps to a footprint for older callers", () => {
  const scale = normalizedModelScale({ x: 2, y: 1, z: 1.5 });
  assert.ok(2 * scale <= 0.52);
  assert.ok(1 * scale <= 0.42);
});
