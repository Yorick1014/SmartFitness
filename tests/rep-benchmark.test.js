import { test } from "node:test";
import assert from "node:assert/strict";
import {
  scoreReplay,
  summarizeReplays,
} from "../scripts/rep-benchmark/score.mjs";

function clip(completionTimesMs, trackingLoss = []) {
  return {
    id: "fixture",
    exercise: "squats",
    expectedCount: completionTimesMs.length,
    completionTimesMs,
    trackingLoss,
  };
}

function replay(repTimesMs, tracking = []) {
  return { actualCount: repTimesMs.length, repTimesMs, tracking };
}

test("equal totals can still contain a missed and an extra rep", () => {
  const result = scoreReplay(clip([1000, 3000]), replay([1050, 1800]), 250);

  assert.equal(result.exact, true);
  assert.deepEqual(result.missedMs, [3000]);
  assert.deepEqual(result.extraMs, [1800]);
  assert.equal(result.passed, false);
});

test("each observed event can match at most one labeled rep", () => {
  const result = scoreReplay(clip([900, 1100]), replay([1000]), 200);

  assert.deepEqual(result.missedMs, [1100]);
  assert.deepEqual(result.extraMs, []);
});

test("a tracking loss that ended before the labeled blackout cannot pass", () => {
  const labelled = clip([], [{ startMs: 2000, endMs: 2400 }]);
  const tracking = [
    { timeMs: 0, state: "good" },
    { timeMs: 1600, state: "framing" },
    { timeMs: 1800, state: "good" },
  ];
  const result = scoreReplay(labelled, replay([], tracking), 650);
  assert.equal(result.passed, false);
  assert.deepEqual(result.lossFailures, [
    "tracking loss not observed at 2000 ms",
  ]);
});

test("a passing loss window holds the count and detects recovery", () => {
  const labelled = clip([1200, 6000], [{ startMs: 2000, endMs: 4300 }]);
  const tracking = [
    { timeMs: 0, state: "good" },
    { timeMs: 2100, state: "framing" },
    { timeMs: 3800, state: "interrupted" },
    { timeMs: 4800, state: "good" },
  ];
  assert.equal(
    scoreReplay(labelled, replay([1230, 6000], tracking), 650).passed,
    true,
  );
  const withExtra = scoreReplay(
    labelled,
    replay([1230, 3000, 6000], tracking),
    650,
  );
  assert.equal(withExtra.passed, false);
  assert.deepEqual(withExtra.lossFailures, [
    "count advanced during loss at 2000 ms",
  ]);
  const withoutRecovery = scoreReplay(
    labelled,
    replay([1230, 6000], tracking.slice(0, 3)),
    650,
  );
  assert.equal(withoutRecovery.passed, false);
  assert.deepEqual(withoutRecovery.lossFailures, [
    "tracking did not recover after 4300 ms",
  ]);
});

test("per-exercise summary keeps replay errors in the denominator", () => {
  const results = [
    scoreReplay(clip([]), replay([]), 650),
    { id: "camera-error", exercise: "squats", error: "camera unavailable" },
    scoreReplay({ ...clip([500]), exercise: "curls" }, replay([]), 650),
  ];
  const summary = summarizeReplays(results);

  assert.equal(summary.overall.clips, 3);
  assert.equal(summary.overall.passed, 1);
  assert.equal(summary.overall.exactMatchRate, 1 / 3);
  assert.equal(summary.overall.meanAbsoluteError, 0.5);
  assert.equal(summary.overall.errors, 1);
  assert.equal(summary.byExercise.squats.passed, 1);
  assert.equal(summary.byExercise.curls.missed, 1);
});
