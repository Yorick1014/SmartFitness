import { test } from "node:test";
import assert from "node:assert/strict";
import { createPoseCounter, supportsCamera } from "../src/domain/pose.js";
import { createSession } from "../src/domain/session.js";
import {
  applySession,
  correctActiveRep,
  correctSummaryRep,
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
    assert.deepEqual(
      reps.flatMap((rep, index) => (rep ? [index] : [])),
      [7],
    );
  });
}

test("manual corrections work while camera tracking is missing and cannot go below zero", () => {
  const session = createSession("squats", 3, 2, 10, "camera");
  assert.equal(correctActiveRep(session, -1), session);
  const corrected = correctActiveRep(session, 1);
  assert.equal(corrected.reps, 1);
  assert.equal(corrected.tracking, false);
  assert.equal(correctActiveRep(corrected, -1).reps, 0);
});

test("camera series advances at zero rest and corrections update its saved result", () => {
  let session = createSeriesSession(
    [
      { exercise: "squats", target: 1, rest: 0 },
      { exercise: "curls", target: 2, rest: 0 },
    ],
    "camera",
  );
  assert.equal(session.countingMode, "camera");
  assert.equal(session.tracking, false);
  session = correctActiveRep(session, 1);
  assert.equal(session.exercise, "curls");
  assert.equal(session.results[0].reps, 1);
  session = endSession(correctActiveRep(session, 1));
  session = correctSummaryRep(session, 0, 0);
  assert.equal(session.results[0].reps, 0);
  assert.equal(session.reps, 1);
  assert.equal(session.totalTarget, 3);
});

test("a corrected set summary can record extra or missed reps", () => {
  let session = createSession("squats", 1, 2, 0, "manual");
  session = correctActiveRep(correctActiveRep(session, 1), 1);
  assert.equal(session.status, "completed");
  session = correctSummaryRep(session, 0, 2);
  assert.deepEqual(session.setResults, [2, 1]);
  assert.equal(session.reps, 3);
  assert.equal(session.totalTarget, 2);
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
