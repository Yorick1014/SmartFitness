import { useEffect, useEffectEvent } from "react";
import { isManual } from "../domain/session";
import { interruptionCue, speakFeedback } from "../services/speech";

export function useWorkoutSpeech(session, countdown, settings, exerciseName) {
  const announceWorkout = useEffectEvent(() => {
    if (!session || !settings.speech || countdown) return;
    const say = (text) => speakFeedback(text, { volume: settings.volume });
    if (session.status === "completed") return say("Workout complete.");
    if (session.status === "paused") return say("Workout paused.");
    if (session.status === "resting")
      return say(`Rest. ${session.restRemaining} seconds.`);
    if (!session.tracking && !isManual(session)) return;
    say(
      session.setReps
        ? `${session.setReps}. ${session.target - session.setReps} remaining.`
        : `${exerciseName}. ${session.target} repetitions.`,
    );
  });

  useEffect(() => {
    announceWorkout();
  }, [
    session?.status,
    session?.reps,
    session?.currentSet,
    countdown,
    settings.speech,
  ]);

  const announceInterruption = useEffectEvent(() => {
    if (session?.status === "active" && settings.speech)
      speakFeedback(interruptionCue(session.setReps), {
        volume: settings.volume,
      });
  });
  const interrupted = session?.trackingStatus === "interrupted";
  useEffect(() => {
    if (interrupted) announceInterruption();
  }, [interrupted]);
}
