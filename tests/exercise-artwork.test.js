import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { getExerciseArtwork } from "../src/components/exerciseArtwork.js";
import { exercises } from "../src/domain/library.js";
import { supportsCamera } from "../src/domain/pose.js";

function assertWebP(path) {
  const file = readFileSync(new URL(`../public/${path}`, import.meta.url));
  assert.equal(file.toString("ascii", 0, 4), "RIFF", path);
  assert.equal(file.toString("ascii", 8, 12), "WEBP", path);
}

test("each catalog exercise has a local movement illustration and description", () => {
  for (const { id } of exercises) {
    const art = getExerciseArtwork(id);
    assert.equal(art.file, `exercises/${id}/movement.webp`);
    assert.ok(art.description.length > 20, id);
    assertWebP(art.file);
  }
  assert.notEqual(
    getExerciseArtwork("situps").description,
    getExerciseArtwork("crunches").description,
  );
});

test("series thumbnail art has a local single-pose asset for every camera-supported move", () => {
  for (const { id } of exercises) {
    const art = getExerciseArtwork(id, { compact: true });
    if (supportsCamera(id)) {
      assert.equal(art.file, `exercises/${id}/pose.webp`);
      assertWebP(art.file);
    } else {
      assert.equal(art.file, getExerciseArtwork(id).file);
    }
  }
  assert.equal(getExerciseArtwork("missing-exercise"), null);
});
