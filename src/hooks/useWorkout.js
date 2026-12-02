import { useCallback, useEffect, useRef, useState } from "react";
import * as engine from "../domain/session";
import {
  applyCameraFrame,
  applySession,
  createSeriesSession,
  endSession,
  setRepCount,
} from "../domain/workout";
export function useWorkout() {
  const [session, setSession] = useState(null),
    [countdown, setCountdown] = useState(0);
  const resumeAfterRepEdit = useRef(null);
  const ticking = !countdown && ["active", "resting"].includes(session?.status);
  useEffect(() => {
    if (!countdown || !session?.tracking || session.status !== "active") return;
    const id = setTimeout(() => setCountdown((n) => n - 1), 1000);
    return () => clearTimeout(id);
  }, [countdown, session?.tracking, session?.status]);
  useEffect(() => {
    if (!ticking) return;
    const timer = setInterval(
      () => setSession((s) => applySession(s, engine.tick)),
      1000,
    );
    return () => clearInterval(timer);
  }, [ticking]);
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

  function isEditingReps() {
    return resumeAfterRepEdit.current !== null;
  }

  function beginRepEdit() {
    if (
      !session ||
      countdown ||
      session.status === "completed" ||
      isEditingReps()
    )
      return false;
    resumeAfterRepEdit.current = session.status !== "paused";
    setSession((s) => (s ? engine.pause(s) : s));
    return true;
  }

  function finishRepEdit(counts) {
    const resume = resumeAfterRepEdit.current;
    if (resume === null) return;
    resumeAfterRepEdit.current = null;
    setSession((s) => {
      if (!s) return s;
      const updated = Object.entries(counts).reduce(
        (current, [index, reps]) => setRepCount(current, Number(index), reps),
        s,
      );
      return resume ? engine.resume(updated) : updated;
    });
  }

  return {
    session,
    countdown,
    start,
    startSeries,
    onPose,
    isEditingReps,
    beginRepEdit,
    finishRepEdit,
    continueManually: () => {
      setCountdown(0);
      setSession((s) => (s ? engine.continueManually(s) : s));
    },
    addManualRep: () => setSession((s) => applySession(s, engine.addManualRep)),
    adjustRep: (index, change) =>
      setSession((s) =>
        s
          ? setRepCount(s, index, (s.setResults[index] ?? s.setReps) + change)
          : s,
      ),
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
      resumeAfterRepEdit.current = null;
      setCountdown(0);
      setSession(endSession);
    },
    clear: () => {
      resumeAfterRepEdit.current = null;
      setSession(null);
    },
  };
}
