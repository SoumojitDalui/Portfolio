import assert from "node:assert/strict";
import test from "node:test";
import { resumeTreeData } from "../assets/js/data.js";
import { layout, skills } from "../assets/js/universeData.js";

test("every weighted project has exactly one node, description, stack and repository", () => {
  const projects = skills.flatMap((skill) => skill.projects);
  assert.deepEqual(projects.map((p) => p.id).sort(), resumeTreeData.fruits.map((p) => p.id).sort());
  assert.equal(new Set(projects.map((p) => p.url)).size, projects.length);
  for (const project of projects) {
    assert.ok(project.label && project.detail && project.stack);
    assert.match(project.url, /^https:\/\/github\.com\/SoumojitDalui\/.+/);
  }
});

test("projects sit outside their skill node, and scale with project weight", () => {
  for (const [w, h] of [
    [1440, 900],
    [1024, 768],
    [820, 1180],
    [768, 1024],
    [390, 844],
    [320, 568],
    [844, 390],
  ]) {
    const nodes = layout(w, h);
    const nodesByWeight = [];
    for (const skill of nodes) {
      for (const p of skill.projects) {
        const radius = Math.hypot(p.dx, p.dy);
        assert.ok(radius > (skill.diameter + p.diameter) / 2);
        assert.ok(Math.abs(skill.x + p.dx) + p.diameter / 2 < w / 2);
        assert.ok(Math.abs(skill.y + p.dy) + p.diameter / 2 < h / 2);
        nodesByWeight.push(p);
      }
    }
    nodesByWeight.sort((a, b) => a.weight - b.weight);
    assert.ok(nodesByWeight.every((p, i) => !i || p.diameter >= nodesByWeight[i - 1].diameter));
    assert.ok(nodesByWeight.at(-1).diameter > nodesByWeight[0].diameter);
  }
});
