import * as engine from "./session.js";

export function createSeriesSession(items) {
  if (!items.length) return null;
  return {
    ...engine.createSession(
      items[0].exercise,
      items[0].target,
      items.length,
      items[0].rest,
    ),
    kind: "series",
    items,
    itemIndex: 0,
    results: [],
    itemStartedElapsed: 0,
    totalTarget: items.reduce((sum, item) => sum + item.target, 0),
  };
}

export function applySession(session, action) {
  if (!session) return session;
  const next = action(session);
  if (session.kind !== "series" || next === session) return next;
  let updated = next;
  if (next.completedSets > session.completedSets) {
    updated = {
      ...updated,
      results: [
        ...session.results,
        {
          exercise: session.exercise,
          reps: next.setResults.at(-1),
          totalTarget: session.target,
          elapsed: next.elapsed - session.itemStartedElapsed,
          status: "completed",
        },
      ],
    };
  }
  if (next.currentSet !== session.currentSet) {
    const itemIndex = next.currentSet - 1;
    const item = session.items[itemIndex];
    updated = {
      ...updated,
      itemIndex,
      exercise: item.exercise,
      target: item.target,
      restInterval: item.rest,
      itemStartedElapsed: next.elapsed,
    };
  }
  return updated;
}

export function endSession(session) {
  if (!session || session.status === "completed") return session;
  if (session.kind !== "series") return { ...session, status: "completed" };
  const results =
    session.completedSets < session.currentSet
      ? [
          ...session.results,
          {
            exercise: session.exercise,
            reps: session.setReps,
            totalTarget: session.target,
            elapsed: session.elapsed - session.itemStartedElapsed,
            status: "ended",
          },
        ]
      : session.results;
  return { ...session, results, status: "completed" };
}

export function reviewRepEntries(session) {
  if (session.kind === "series")
    return session.results.map(({ exercise, totalTarget, reps }) => ({
      exercise,
      target: totalTarget,
      reps,
    }));

  const { currentSet, exercise, setReps, setResults, status, target } = session;
  const counts =
    status === "completed" && setResults.length < currentSet
      ? [...setResults, setReps]
      : setResults;
  return counts.map((reps) => ({ exercise, target, reps }));
}

export function reachedRepTargets(session) {
  if (
    !Array.isArray(
      session.kind === "series" ? session.results : session.setResults,
    )
  )
    return session.completedSets ?? 1;
  return reviewRepEntries(session).filter(({ reps, target }) => reps >= target)
    .length;
}

export function setRepCount(session, index, reps) {
  if (
    !session ||
    !Number.isInteger(index) ||
    index < 0 ||
    !Number.isInteger(reps) ||
    reps < 0 ||
    reps > 100
  )
    return session;

  const { status, pausedFrom, currentSet, setResults, setReps, target } =
    session;
  const current = index === currentSet - 1;
  const active =
    status === "active" || (status === "paused" && pausedFrom === "active");
  if (current && active)
    return applySession(session, (s) =>
      engine.setActiveReps(s, Math.min(reps, target)),
    );

  const recorded = index < setResults.length;
  if (!recorded && !(current && status === "completed")) return session;
  const previous = recorded ? setResults[index] : setReps;
  if (previous === reps) return session;

  const updated = {
    ...session,
    reps: session.reps + reps - previous,
    setReps: current ? reps : setReps,
    setResults: recorded ? setResults.with(index, reps) : setResults,
  };
  if (session.kind === "series") {
    updated.results = session.results.with(index, {
      ...session.results[index],
      reps,
    });
  }
  return updated;
}

const interruptionDelay = 1500;
const recoveryDelay = 500;
const recoveryNoticeDuration = 4000;

export function applyCameraFrame(session, { tracking, rep, failed, now }) {
  if (!session || session.status !== "active" || engine.isManual(session))
    return session;

  const { trackingStatus, trackingLostAt, trackingFoundAt, trackingResumedAt } =
    session;
  if (!tracking) {
    if (trackingStatus === "waiting" && !failed) return session;
    const lostAt = trackingLostAt ?? now;
    const status =
      failed ||
      trackingStatus === "interrupted" ||
      now - lostAt >= interruptionDelay
        ? "interrupted"
        : "framing";
    if (
      trackingStatus === status &&
      trackingLostAt === lostAt &&
      trackingFoundAt === undefined
    )
      return session;
    return {
      ...engine.setTracking(session, false),
      trackingStatus: status,
      trackingLostAt: lostAt,
      trackingFoundAt: undefined,
      trackingResumedAt: undefined,
    };
  }
  if (trackingStatus === "good") {
    const current =
      now - trackingResumedAt >= recoveryNoticeDuration
        ? { ...session, trackingResumedAt: undefined }
        : session;
    return rep ? applySession(current, engine.addRep) : current;
  }

  const recovering = trackingLostAt !== undefined;
  if (recovering && trackingFoundAt === undefined)
    return { ...session, trackingFoundAt: now };
  if (recovering && now - trackingFoundAt < recoveryDelay) return session;
  return {
    ...engine.setTracking(session, true),
    trackingStatus: "good",
    trackingLostAt: undefined,
    trackingFoundAt: undefined,
    trackingResumedAt: trackingStatus === "interrupted" ? now : undefined,
  };
}
