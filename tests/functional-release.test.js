import { test } from "node:test";
import assert from "node:assert/strict";
import { createPoseCounter, supportsCamera } from "../src/domain/pose.js";
import { addRep, createSession, setTracking } from "../src/domain/session.js";
import {
  applySession,
  createSeriesSession,
  endSession,
} from "../src/domain/workout.js";
import { parseVoiceCommand } from "../src/domain/voice.js";

const point = (x, y, score = 0.94) => ({ x, y, score });
function anglePose(indices, degrees, origin = point(50, 50)) {
  const joints = Array(17).fill(null);
  const radians = (degrees * Math.PI) / 180;
  joints[indices[0]] = point(origin.x, origin.y + 1);
  joints[indices[1]] = origin;
  joints[indices[2]] = point(
    origin.x + Math.sin(radians),
    origin.y + Math.cos(radians),
  );
  return joints;
}
function sitUp(degrees) {
  const joints = Array(17).fill(null);
  const angle = (degrees * Math.PI) / 180;
  joints[5] = point(50 - Math.cos(angle), 50 - Math.sin(angle));
  joints[11] = point(50, 50);
  joints[13] = point(51, 49);
  return joints;
}
for (const [exercise, from, to, frame] of [
  ["squats", 170, 90, (a) => anglePose([11, 13, 15], a)],
  ["curls", 170, 55, (a) => anglePose([5, 7, 9], a)],
  ["pushups", 170, 90, (a) => anglePose([5, 7, 9], a)],
  ["shoulderpress", 90, 170, (a) => anglePose([5, 7, 9], a)],
  ["situps", 5, 72, sitUp],
]) {
  test(`${exercise} counts a complete movement and waits for a new cycle`, () => {
    assert.equal(supportsCamera(exercise), true);
    const count = createPoseCounter(exercise);
    const reps = [to, to, from, from, to, to, from, from, from, from].map(
      (angle) => count.update(frame(angle)).rep,
    );
    const session = reps.reduce(
      (s, rep) => (rep ? addRep(setTracking(s, true)) : s),
      createSession(exercise, 2, 1, 0),
    );
    assert.equal(session.reps, 1);
    assert.deepEqual(
      reps.flatMap((rep, index) => (rep ? [index] : [])),
      [7],
    );
  });
}

function twoArmPose(left, right) {
  const a = anglePose([5, 7, 9], left);
  const b = anglePose([6, 8, 10], right);
  return a.map((joint, index) => joint ?? b[index]);
}

test("alternating curls count cycles from both arms", () => {
  const counter = createPoseCounter("curls");
  const frames = [
    [170, 170],
    [170, 170],
    [50, 170],
    [50, 170],
    [170, 170],
    [170, 170],
    [170, 50],
    [170, 50],
    [170, 170],
    [170, 170],
  ];
  assert.deepEqual(
    frames.flatMap(([left, right], i) =>
      counter.update(twoArmPose(left, right), i * 100).rep ? [i] : [],
    ),
    [5, 9],
  );
});

test("a curl performed with both arms counts once when one arm returns slightly later", () => {
  const counter = createPoseCounter("curls");
  const frames = [
    [170, 170],
    [170, 170],
    [50, 50],
    [50, 50],
    [170, 90],
    [170, 170],
    [170, 170],
  ];
  assert.deepEqual(
    frames.flatMap(([left, right], i) =>
      counter.update(twoArmPose(left, right), i * 100).rep ? [i] : [],
    ),
    [6],
  );
});

test("a bilateral curl counts once after both arms return even with a slower arm", () => {
  const counter = createPoseCounter("curls");
  const frames = [
    [160, 160],
    [160, 160],
    [65, 65],
    [60, 60],
    [130, 80],
    [155, 100],
    [160, 125],
    [160, 140],
    [160, 160],
    [160, 160],
  ];
  assert.deepEqual(
    frames.flatMap(([left, right], i) =>
      counter.update(twoArmPose(left, right), i * 100).rep ? [i] : [],
    ),
    [9],
  );
});

test("alternating curls with close returns stay distinct when their peaks are separate", () => {
  const counter = createPoseCounter("curls");
  const frames = [
    [160, 160],
    [160, 160],
    [60, 160],
    [60, 160],
    [90, 100],
    [100, 60],
    [160, 60],
    [160, 160],
    [160, 160],
  ];
  assert.deepEqual(
    frames.flatMap(([left, right], i) =>
      counter.update(twoArmPose(left, right), i * 100).rep ? [i] : [],
    ),
    [7, 8],
  );
});

test("an overhead press can be counted on the side that clearly reaches extension", () => {
  const counter = createPoseCounter("shoulderpress");
  const frames = [
    [90, 90],
    [90, 90],
    [133, 167],
    [133, 167],
    [90, 90],
    [90, 90],
  ];
  assert.deepEqual(
    frames.flatMap(([left, right], i) =>
      counter.update(twoArmPose(left, right), i * 100).rep ? [i] : [],
    ),
    [5],
  );
});

test("both sides of the same push-up count as one even if the return thresholds differ", () => {
  const counter = createPoseCounter("pushups");
  const frames = [
    [170, 170],
    [170, 170],
    [90, 90],
    [90, 90],
    [170, 125],
    [170, 130],
    [170, 140],
    [170, 145],
    [170, 170],
    [170, 170],
  ];
  assert.deepEqual(
    frames.flatMap(([left, right], i) =>
      counter.update(twoArmPose(left, right), i * 100).rep ? [i] : [],
    ),
    [5],
  );
});

test("a low side-view push-up counts despite a projected elbow angle above the normal cutoff", () => {
  const counter = createPoseCounter("pushups");
  const angles = [160, 160, 123, 121, 161, 162];
  const events = angles.flatMap((angle, index) => {
    const joints = anglePose([5, 7, 9], angle);
    joints[15] = point(101, index === 2 || index === 3 ? 55 : 78);
    return counter.update(joints, index * 100).rep ? [index] : [];
  });
  assert.deepEqual(events, [5]);
});

test("elbow motion with a mostly stationary trunk does not trigger the side-view push-up fallback", () => {
  const counter = createPoseCounter("pushups");
  const angles = [160, 160, 123, 121, 161, 162];
  const readings = angles.map((angle, index) => {
    const joints = anglePose([5, 7, 9], angle);
    joints[15] = point(101, 78);
    return counter.update(joints, index * 100).rep;
  });
  assert.equal(readings.some(Boolean), false);
});

test("ending a camera series preserves only its detected reps", () => {
  let session = createSeriesSession([
    { exercise: "squats", target: 1, rest: 0 },
    { exercise: "curls", target: 2, rest: 0 },
  ]);
  session = applySession(setTracking(session, true), addRep);
  assert.equal(session.exercise, "curls");
  assert.equal(session.tracking, false);
  session = endSession(session);
  assert.deepEqual(
    session.results.map((result) => result.reps),
    [1, 0],
  );
  assert.equal(session.reps, 1);
  assert.equal(session.totalTarget, 3);
});

test("voice recognizes exact intent in full phrases and ignores incidental speech", () => {
  for (const [text, command] of [
    ["SmartFitness, start workout.", "start"],
    ["Pause!", "pause"],
    ["Paws work out.", "pause"],
    ["RESUME", "resume"],
    ["End workout", "end"],
    ["Finish workout", "end"],
    ["confirm end", "confirm-end"],
    ["Confirm finish", "confirm-end"],
    ["cancel", "cancel"],
    ["skip rest", "skip-rest"],
    ["Skip the rest.", "skip-rest"],
    ["Enable camera.", "enable-camera"],
  ])
    assert.equal(parseVoiceCommand(text), command);
  assert.equal(parseVoiceCommand("Do not pause."), null);
  assert.equal(parseVoiceCommand("Workout paused"), null);
  assert.equal(parseVoiceCommand("three reps remaining"), null);
});

test("local recognition forwards final commands and drops feedback and stopped events", async () => {
  const { createVoiceListener, localRecognition } =
    await import("../src/services/speech.js");
  let api;
  class Recognition {
    static available() {}
    static install() {}
    set processLocally(value) {
      this.local = value;
    }
    constructor() {
      api = this;
    }
    start() {
      this.onstart();
    }
    abort() {
      this.onend();
    }
  }
  assert.equal(
    localRecognition({ SpeechRecognition: Recognition }),
    Recognition,
  );
  const commands = [];
  const statuses = [];
  let speaking = false;
  const listener = createVoiceListener(Recognition, {
    onCommand: (command) => commands.push(command),
    onStatus: (phase) => statuses.push(phase),
    isSpeaking: () => speaking,
  });
  const send = (text, isFinal = true) =>
    api.onresult({
      resultIndex: 0,
      results: [Object.assign([{ transcript: text }], { isFinal })],
    });
  listener.start();
  assert.equal(api.local, true);
  assert.equal(api.lang, "en-US");
  assert.equal(api.continuous, true);
  send("Start", false);
  send("please pause when needed");
  speaking = true;
  send("Start");
  speaking = false;
  send("Pause");
  listener.stop();
  send("Resume");
  assert.deepEqual(commands, ["pause"]);
  assert.deepEqual(statuses, ["starting", "listening"]);
});
