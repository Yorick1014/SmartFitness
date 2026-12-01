import { useCallback, useEffect, useState } from "react";
import * as engine from "../domain/session";
import {
  applyCameraFrame,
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
  const onPose = useCallback((frame) => {
    setSession((s) => applyCameraFrame(s, frame));
  }, []);

  function start(exercise, plan, manual) {
    const next = engine.createSession(
      exercise.id,
      Number(plan.reps),
      Number(plan.sets),
      Number(plan.rest),
    );
    setSession(manual ? engine.continueManually(next) : next);
    setCountdown(manual ? 0 : 3);
  }

  function startSeries(items, manual) {
    const next = createSeriesSession(items);
    if (!next) return;
    setSession(manual ? engine.continueManually(next) : next);
    setCountdown(manual ? 0 : 3);
  }

  return {
    session,
    countdown,
    start,
    startSeries,
    onPose,
    continueManually: () => {
      setCountdown(0);
      setSession((s) => (s ? engine.continueManually(s) : s));
    },
    addManualRep: () => setSession((s) => applySession(s, engine.addManualRep)),
    finishSet: () => setSession((s) => applySession(s, engine.finishSet)),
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
