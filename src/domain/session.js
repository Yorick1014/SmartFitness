const integer = (value, fallback, min, max) =>
  Number.isInteger(Number(value))
    ? Math.max(min, Math.min(max, Number(value)))
    : fallback;
function createSession(exercise, target, sets = 1, restInterval = 60) {
  target = integer(target, 10, 1, 100);
  sets = integer(sets, 1, 1, 20);
  restInterval = integer(restInterval, 60, 0, 600);
  return {
    exercise,
    target,
    sets,
    totalTarget: target * sets,
    currentSet: 1,
    completedSets: 0,
    setResults: [],
    setReps: 0,
    reps: 0,
    restInterval,
    restRemaining: 0,
    restElapsed: 0,
    elapsed: 0,
    status: "active",
    pausedFrom: null,
    tracking: false,
    trackingStatus: "waiting",
    countingMode: "camera",
    interruptions: 0,
  };
}
function nextSet(s) {
  return {
    ...s,
    currentSet: s.currentSet + 1,
    setReps: 0,
    restRemaining: 0,
    tracking: false,
    trackingStatus: isManual(s) ? "manual" : "waiting",
    trackingLostAt: undefined,
    trackingFoundAt: undefined,
    trackingResumedAt: undefined,
    status: "active",
  };
}
export const isManual = (s) =>
  s.countingMode === "manual" || s.countingMode === "mixed";

export function continueManually(s) {
  if (s.status !== "active" || isManual(s)) return s;
  return {
    ...s,
    countingMode: s.reps ? "mixed" : "manual",
    tracking: false,
    trackingStatus: "manual",
    trackingLostAt: undefined,
    trackingFoundAt: undefined,
    trackingResumedAt: undefined,
  };
}

function completeSet(s) {
  const next = {
    ...s,
    completedSets: s.completedSets + 1,
    setResults: [...s.setResults, s.setReps],
  };
  if (next.currentSet >= next.sets) return { ...next, status: "completed" };
  if (!next.restInterval) return nextSet(next);
  return { ...next, status: "resting", restRemaining: next.restInterval };
}

export function setActiveReps(s, reps) {
  if (s.setReps === reps) return s;
  const next = { ...s, reps: s.reps + reps - s.setReps, setReps: reps };
  if (reps < s.target) return next;
  const finished = completeSet(next);
  return s.status === "paused" ? pause(finished) : finished;
}

function countRep(s) {
  return setActiveReps(s, s.setReps + 1);
}

function addRep(s) {
  return s.status === "active" && s.tracking && !isManual(s) ? countRep(s) : s;
}

export function addManualRep(s) {
  return s.status === "active" && isManual(s) ? countRep(s) : s;
}

export function finishSet(s) {
  return s.status === "active" && isManual(s) && s.setReps > 0
    ? completeSet(s)
    : s;
}

const countActiveTime = (s) => s.tracking || isManual(s);

function tick(s, seconds = 1) {
  if (
    !["active", "resting"].includes(s.status) ||
    (s.status === "active" && !countActiveTime(s))
  )
    return s;
  let next = { ...s };
  for (let i = 0; i < seconds; i++) {
    if (next.status === "resting") {
      next = {
        ...next,
        restRemaining: Math.max(0, next.restRemaining - 1),
        restElapsed: next.restElapsed + 1,
      };
      if (!next.restRemaining) next = nextSet(next);
    } else if (next.status === "active" && countActiveTime(next)) {
      next = { ...next, elapsed: next.elapsed + 1 };
    } else break;
  }
  return next;
}
const pause = (s) =>
  ["active", "resting"].includes(s.status)
    ? { ...s, pausedFrom: s.status, status: "paused" }
    : s;
const resume = (s) =>
  s.status === "paused"
    ? { ...s, status: s.pausedFrom || "active", pausedFrom: null }
    : s;
const skipRest = (s) => (s.status === "resting" ? nextSet(s) : s);
function adjustRest(s, seconds) {
  const paused = s.status === "paused" && s.pausedFrom === "resting";
  if ((!paused && s.status !== "resting") || !Number.isFinite(seconds))
    return s;
  const remaining = Math.max(
    0,
    Math.min(600, s.restRemaining + Math.trunc(seconds)),
  );
  if (remaining) return { ...s, restRemaining: remaining };
  const next = nextSet(s);
  return paused ? pause(next) : next;
}
function setTracking(s, tracking) {
  if (s.tracking === tracking) return s;
  return {
    ...s,
    tracking,
    interruptions: s.interruptions + (tracking ? 0 : 1),
  };
}

export {
  createSession,
  tick,
  addRep,
  pause,
  resume,
  skipRest,
  adjustRest,
  setTracking,
};
