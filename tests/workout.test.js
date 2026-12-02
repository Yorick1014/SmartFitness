import test from "node:test";
import assert from "node:assert/strict";
import * as engine from "../src/domain/session.js";
import {
  createSeriesSession,
  applySession,
  endSession,
} from "../src/domain/workout.js";
import * as workout from "../src/domain/workout.js";
const items = [
  { exercise: "curls", target: 2, rest: 15 },
  { exercise: "squats", target: 3, rest: 15 },
];
const ticks = (s, seconds) => {
  for (let i = 0; i < seconds; i++) s = applySession(s, engine.tick);
  return s;
};
const track = (s) => engine.setTracking(s, true);
const countRep = (s) => applySession(track(s), engine.addRep);
const countTimedRep = (s) => countRep(ticks(track(s), 3));

test("series counts each move and respects rest before switching exercises", () => {
  let s = countTimedRep(countTimedRep(createSeriesSession(items)));
  assert.equal(s.status, "resting");
  assert.equal(s.results.length, 1);
  assert.equal(s.results[0].reps, 2);
  assert.equal(s.results[0].totalTarget, 2);
  assert.equal(s.totalTarget, 5);
  s = ticks(s, 15);
  assert.equal(s.exercise, "squats");
  assert.equal(s.target, 3);
  assert.equal(s.itemIndex, 1);
  assert.equal(s.tracking, false);
  for (let i = 0; i < 3; i++) s = countTimedRep(s);
  assert.equal(s.status, "completed");
  assert.equal(s.reps, 5);
  assert.equal(s.results.length, 2);
  assert.equal(s.results[1].reps, 3);
  assert.equal(s.elapsed, 15);
  assert.equal(s.results[1].elapsed, 9);
});
test("a camera rep can move a zero-rest series directly to the next exercise", () => {
  let s = createSeriesSession(items.map((i) => ({ ...i, rest: 0 })));
  s = countRep(countRep(s));
  assert.equal(s.exercise, "squats");
  assert.equal(s.reps, 2);
  assert.equal(s.setReps, 0);
  assert.equal(s.tracking, false);
  assert.equal(applySession(s, engine.addRep), s);
  for (let i = 0; i < 3; i++) s = countRep(s);
  assert.equal(s.status, "completed");
  assert.equal(s.reps, 5);
  assert.deepEqual(
    s.results.map((r) => r.reps),
    [2, 3],
  );
});
test("adjusting paused series rest to zero switches exercise without resuming", () => {
  let s = engine.pause(countRep(countRep(createSeriesSession(items))));
  s = applySession(s, (current) => engine.adjustRest(current, -15));
  assert.equal(s.exercise, "squats");
  assert.equal(s.status, "paused");
  assert.equal(s.pausedFrom, "active");
  assert.equal(s.target, 3);
});
test("ending in rest does not duplicate results; ending a partial move retains the planned total", () => {
  const resting = countRep(countRep(createSeriesSession(items)));
  assert.equal(endSession(resting).results.length, 1);
  let s = applySession(resting, engine.skipRest);
  s = countTimedRep(s);
  s = endSession(s);
  assert.equal(s.results.length, 2);
  assert.equal(s.results[1].reps, 1);
  assert.equal(s.results[1].status, "ended");
  assert.equal(s.reps, 3);
  assert.equal(s.totalTarget, 5);
  assert.deepEqual(endSession(s), s);
});

test("an empty manual set stays active and an early finish is below target", () => {
  const empty = engine.continueManually(engine.createSession("squats", 2, 1));
  assert.equal(engine.finishSet(empty), empty);

  const early = engine.finishSet(engine.addManualRep(empty));
  assert.equal(early.status, "completed");
  assert.equal(early.reps, 1);
  assert.equal(workout.reachedRepTargets(early), 0);
});

test("editing an active camera count preserves tracking and adding the last rep starts rest", () => {
  let s = countRep(engine.createSession("squats", 2, 2, 15));
  s = workout.setRepCount(s, 0, 0);
  assert.equal(s.reps, 0);
  assert.equal(s.setReps, 0);
  assert.equal(s.tracking, true);
  assert.equal(s.countingMode, "camera");

  s = countRep(s);
  s = workout.setRepCount(s, 0, 2);
  assert.equal(s.status, "resting");
  assert.equal(s.reps, 2);
  assert.equal(workout.reachedRepTargets(s), 1);
});

test("correcting a series count at rest changes the saved result without restarting the move", () => {
  let s = countRep(countRep(createSeriesSession(items)));
  s = workout.setRepCount(s, 0, 1);
  assert.equal(s.status, "resting");
  assert.equal(s.restRemaining, 15);
  assert.equal(s.reps, 1);
  assert.equal(s.setReps, 1);
  assert.deepEqual(s.setResults, [1]);
  assert.equal(s.results[0].reps, 1);
  assert.equal(workout.reachedRepTargets(s), 0);

  s = applySession(s, engine.skipRest);
  assert.equal(s.exercise, "squats");
  assert.equal(s.setReps, 0);
});

test("review edits allow correction of a partial set and preserve the original plan", () => {
  let s = countRep(engine.createSession("squats", 2, 2, 15));
  s = endSession(s);
  assert.equal(workout.setRepCount(s, 1, 1), s);
  assert.equal(workout.setRepCount(s, 0, -1), s);
  assert.equal(workout.setRepCount(s, 0, 1.5), s);

  s = workout.setRepCount(s, 0, 3);
  assert.equal(s.reps, 3);
  assert.equal(s.setReps, 3);
  assert.equal(s.totalTarget, 4);
  assert.equal(workout.reachedRepTargets(s), 1);
  assert.deepEqual(workout.reviewRepEntries(s), [
    { exercise: "squats", target: 2, reps: 3 },
  ]);
});

test("adding the last rep while paused leaves the next rest paused", () => {
  let s = engine.pause(countRep(engine.createSession("squats", 2, 2, 15)));
  s = workout.setRepCount(s, 0, 2);
  assert.equal(s.status, "paused");
  assert.equal(s.pausedFrom, "resting");
  assert.equal(s.restRemaining, 15);
});
