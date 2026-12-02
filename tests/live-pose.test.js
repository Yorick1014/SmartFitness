import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createSession,
  tick,
  setTracking,
  addRep,
} from "../src/domain/session.js";
import { createPoseCounter } from "../src/domain/pose.js";

function sidePose(angle, score = 0.9) {
  const points = Array(17).fill(null);
  points[11] = { x: 0, y: 1, score };
  points[13] = { x: 0, y: 0, score };
  const radians = (angle * Math.PI) / 180;
  points[15] = { x: Math.sin(radians), y: Math.cos(radians), score };
  return points;
}

function repeat(counter, angles) {
  return angles.map((angle) => counter.update(sidePose(angle)).rep);
}

test("a new workout advances active time and rest independently of detected reps", () => {
  let session = createSession("squats", 1, 2, 4);
  assert.equal(tick(session, 3), session);
  session = tick(setTracking(session, true), 9);
  assert.equal(session.reps, 0);
  assert.equal(session.elapsed, 9);
  session = addRep(session);
  assert.equal(session.status, "resting");
  session = tick(setTracking(session, false), 4);
  assert.equal(session.currentSet, 2);
  assert.equal(session.reps, 1);
});

test("no rep can be added while camera tracking is unavailable", () => {
  const session = createSession("squats", 3, 1, 0);
  assert.equal(session.tracking, false);
  assert.equal(addRep(session), session);
});

test("squat counting requires stable standing, bottom and return phases", () => {
  const counter = createPoseCounter("squats");
  const reps = repeat(
    counter,
    [90, 90, 170, 170, 130, 130, 170, 170, 95, 94, 130, 170, 170, 170],
  );
  assert.deepEqual(
    reps.flatMap((rep, frame) => (rep ? [frame] : [])),
    [12],
  );
});

test("lost pose and a reset discard partial movement", () => {
  const counter = createPoseCounter("squats");
  [170, 170, 90, 90].forEach((angle, i) =>
    counter.update(sidePose(angle), i * 100),
  );
  assert.equal(counter.update(sidePose(90, 0.1), 600).tracking, false);
  assert.deepEqual(
    [700, 800].map((now) => counter.update(sidePose(170), now).rep),
    [false, false],
  );
  repeat(counter, [90, 90]);
  counter.reset();
  assert.deepEqual(repeat(counter, [170, 170]), [false, false]);
});

test("a single missing sample preserves a committed phase without adding a rep", () => {
  const counter = createPoseCounter("squats");
  [170, 170, 90, 90].forEach((angle, i) =>
    counter.update(sidePose(angle), i * 100),
  );
  const missing = counter.update(null, 400);
  assert.equal(missing.tracking, true);
  assert.equal(missing.rep, false);
  assert.equal(counter.update(sidePose(170), 500).rep, false);
  assert.equal(counter.update(sidePose(170), 600).rep, true);
});

test("a side view squat counts a full cycle with a projected standing angle below 155 degrees", () => {
  const counter = createPoseCounter("squats");
  const reps = repeat(counter, [146, 145, 90, 92, 144, 145]);
  assert.deepEqual(reps, [false, false, false, false, false, true]);
});
