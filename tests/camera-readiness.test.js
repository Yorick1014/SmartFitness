import { test } from "node:test";
import assert from "node:assert/strict";
import * as pose from "../src/domain/pose.js";
import * as session from "../src/domain/session.js";
import * as workout from "../src/domain/workout.js";

const point = (x, y, score = 0.95) => ({ x, y, score });
const standing = () => {
  const joints = Array(17).fill(null);
  [0, 5, 7, 9, 11, 13, 15].forEach((index, i) => {
    joints[index] = point(320 + (i % 2) * 20, 74 + i * 44);
  });
  return joints;
};

test("camera check accepts one complete side and detects a clipped foot", () => {
  assert.equal(typeof pose.checkFraming, "function");
  const joints = standing();
  assert.deepEqual(pose.checkFraming(joints, 640, 480), {
    visible: 7,
    fullBody: true,
    distance: "good",
  });
  joints[15] = point(350, 479);
  assert.equal(pose.checkFraming(joints, 640, 480).fullBody, false);
  assert.equal(pose.checkFraming(joints, 640, 480).visible, 6);
});

test("the distance check also supports horizontal floor exercises", () => {
  assert.equal(typeof pose.checkFraming, "function");
  const joints = standing().map((joint) =>
    joint ? point(joint.y, joint.x) : joint,
  );
  assert.equal(pose.checkFraming(joints, 640, 480, true).distance, "good");
  const distant = joints.map((joint) =>
    joint ? point(joint.x / 4 + 200, joint.y / 4 + 200) : joint,
  );
  assert.equal(pose.checkFraming(distant, 640, 480, true).distance, "far");
});

test("floor framing accepts a visible shoulder-to-ankle chain with an occluded face", () => {
  const joints = standing().map((joint, index) =>
    joint ? point(joint.y, joint.x, index === 0 ? 0.1 : joint.score) : null,
  );
  assert.deepEqual(pose.checkFraming(joints, 640, 480, true), {
    visible: 6,
    fullBody: true,
    distance: "good",
  });
  assert.equal(pose.checkFraming(joints, 640, 480).fullBody, false);
  joints[15] = point(639, 320);
  assert.equal(pose.checkFraming(joints, 640, 480, true).fullBody, false);
});

test("a confident wrist near the edge still counts while a wrist outside the frame does not", () => {
  const joints = standing();
  joints[9] = point(365, 6, 0.5);
  assert.equal(pose.checkFraming(joints, 640, 480).fullBody, true);
  joints[9] = point(365, -1, 0.5);
  assert.equal(pose.checkFraming(joints, 640, 480).fullBody, false);
});

test("floor framing tolerates a slightly clipped wrist while the rest of that side is in frame", () => {
  const joints = standing();
  joints[9] = point(365, 489, 0.72);
  assert.equal(pose.checkFraming(joints, 640, 480, true).fullBody, true);
  joints[9] = point(365, 510, 0.72);
  assert.equal(pose.checkFraming(joints, 640, 480, true).fullBody, false);
});

test("a camera workout waits for the first usable pose without interrupting", () => {
  const waiting = session.createSession("squats", 12);
  let s = workout.applyCameraFrame(waiting, { tracking: false, now: 0 });
  s = workout.applyCameraFrame(s, { tracking: false, now: 5000 });
  assert.equal(s.trackingStatus, "waiting");
  assert.equal(session.tick(s, 5).elapsed, 0);

  s = workout.applyCameraFrame(s, { tracking: true, now: 6000, rep: true });
  assert.equal(s.trackingStatus, "good");
  assert.equal(s.tracking, true);
  assert.equal(s.setReps, 0);
  assert.equal(s.trackingResumedAt, undefined);
});

test("tracking holds nine reps through framing loss and stable recovery", () => {
  assert.equal(typeof workout.applyCameraFrame, "function");
  const frame = (s, tracking, now, rep = false) =>
    workout.applyCameraFrame(s, { tracking, now, rep });
  let s = frame(session.createSession("squats", 12), true, 0);
  for (let i = 1; i <= 9; i++) s = frame(s, true, i * 100, true);
  s = frame(s, false, 1000, true);
  assert.equal(s.trackingStatus, "framing");
  assert.equal(s.setReps, 9);
  s = frame(s, false, 2500);
  assert.equal(s.trackingStatus, "interrupted");
  s = frame(s, true, 2700, true);
  assert.equal(s.trackingStatus, "interrupted");
  s = frame(s, true, 3200, true);
  assert.equal(s.trackingStatus, "good");
  assert.equal(s.trackingResumedAt, 3200);
  assert.equal(s.setReps, 9);
  assert.equal(frame(s, true, 4300, true).setReps, 10);
});

test("a camera failure interrupts immediately and manual mode ignores late frames", () => {
  assert.equal(typeof workout.applyCameraFrame, "function");
  assert.equal(typeof session.continueManually, "function");
  let s = session.setTracking(session.createSession("curls", 10), true);
  s = session.addRep(s);
  s = workout.applyCameraFrame(s, { tracking: false, failed: true, now: 20 });
  assert.equal(s.trackingStatus, "interrupted");
  s = session.continueManually(s);
  assert.equal(s.countingMode, "mixed");
  assert.equal(
    workout.applyCameraFrame(s, { tracking: true, rep: true, now: 2000 }),
    s,
  );
  assert.equal(session.addRep(s), s);
  assert.equal(session.addManualRep(session.tick(s)).reps, 2);
});

test("manually finishing a set records actual reps and advances the series", () => {
  assert.equal(typeof session.continueManually, "function");
  assert.equal(typeof session.finishSet, "function");
  let s = session.continueManually(
    workout.createSeriesSession([
      { exercise: "squats", target: 10, rest: 0 },
      { exercise: "curls", target: 5, rest: 0 },
    ]),
  );
  s = workout.applySession(s, session.addManualRep);
  assert.equal(session.finishSet(session.pause(s)).completedSets, 0);
  s = workout.applySession(s, session.finishSet);
  assert.equal(s.countingMode, "manual");
  assert.equal(s.exercise, "curls");
  assert.equal(s.reps, 1);
  assert.deepEqual(s.setResults, [1]);
  assert.equal(s.results[0].reps, 1);
});
