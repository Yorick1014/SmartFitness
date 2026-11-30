import { useCallback, useEffect, useState } from "react";
import * as engine from "../domain/session";
import {
  applySession,
  createSeriesSession,
  finishCurrentSet,
  endSession,
  correctActiveRep,
  correctSummaryRep,
} from "../domain/workout";
export function useWorkout() {
  const [session, setSession] = useState(null),
    [countdown, setCountdown] = useState(0);
  useEffect(() => {
    if (!countdown) return;
    const id = setTimeout(() => setCountdown((n) => n - 1), 1000);
    return () => clearTimeout(id);
  }, [countdown]);
  useEffect(() => {
    if (!session || countdown || session.status === "completed") return;
    const timer = setInterval(
      () => setSession((s) => applySession(s, engine.tick)),
      1000,
    );
    return () => clearInterval(timer);
  }, [!!session, countdown, session?.status === "completed"]);
  const onPose = useCallback(({ tracking, rep, observed = false }) => {
    setSession((s) => {
      if (s?.countingMode !== "camera") return s;
      const changedTracking = engine.setTracking(s, tracking);
      const next =
        Boolean(s.poseObserved) === observed
          ? changedTracking
          : { ...changedTracking, poseObserved: observed };
      if (!rep) return next;
      const updated = applySession(next, engine.addRep);
      return updated.reps > next.reps
        ? { ...updated, cameraReps: (next.cameraReps ?? 0) + 1 }
        : updated;
    });
  }, []);
  function start(exercise, plan, countingMode) {
    setSession(
      engine.createSession(
        exercise.id,
        Number(plan.reps),
        Number(plan.sets),
        Number(plan.rest),
        countingMode,
      ),
    );
    setCountdown(3);
  }
  function startSeries(items, countingMode) {
    const next = createSeriesSession(items, countingMode);
    if (!next) return;
    setSession(next);
    setCountdown(3);
  }
  function finishSet() {
    if (!countdown) setSession(finishCurrentSet);
  }

  return {
    session,
    countdown,
    start,
    startSeries,
    finishSet,
    onPose,
    useManualCounting: () =>
      setSession((s) =>
        s?.countingMode === "camera"
          ? { ...s, tracking: true, countingMode: "manual" }
          : s,
      ),
    adjustRep: (delta) => {
      if (!countdown) setSession((s) => correctActiveRep(s, delta));
    },
    correctSummary: (index, reps) =>
      setSession((s) => correctSummaryRep(s, index, reps)),
    setPaused: (paused) => {
      setSession((s) =>
        s ? (paused ? engine.pause(s) : engine.resume(s)) : s,
      );
    },
    pause: () =>
      setSession((s) =>
        s.status === "paused" ? engine.resume(s) : engine.pause(s),
      ),
    adjustRest: (seconds) =>
      setSession((s) =>
        applySession(s, (current) => engine.adjustRest(current, seconds)),
      ),
    skipRest: () => setSession((s) => applySession(s, engine.skipRest)),
    end: () => {
      setCountdown(0);
      setSession(endSession);
    },
    clear: () => setSession(null),
  };
}
