import { useCallback, useEffect, useState } from "react";
import * as engine from "../domain/session";
import {
  applySession,
  createSeriesSession,
  endSession,
} from "../domain/workout";
export function useWorkout() {
  const [session, setSession] = useState(null),
    [countdown, setCountdown] = useState(0);
  useEffect(() => {
    if (!countdown || !session?.tracking || session.status !== "active") return;
    const id = setTimeout(() => setCountdown((n) => n - 1), 1000);
    return () => clearTimeout(id);
  }, [countdown, session?.tracking, session?.status]);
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
      if (!s || s.status === "completed") return s;
      const changedTracking = engine.setTracking(s, tracking);
      const next =
        Boolean(s.poseObserved) === observed
          ? changedTracking
          : { ...changedTracking, poseObserved: observed };
      return rep ? applySession(next, engine.addRep) : next;
    });
  }, []);
  function start(exercise, plan) {
    setSession(
      engine.createSession(
        exercise.id,
        Number(plan.reps),
        Number(plan.sets),
        Number(plan.rest),
      ),
    );
    setCountdown(3);
  }
  function startSeries(items) {
    const next = createSeriesSession(items);
    if (!next) return;
    setSession(next);
    setCountdown(3);
  }

  return {
    session,
    countdown,
    start,
    startSeries,
    onPose,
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
