import { useEffect, useEffectEvent } from "react";

export function useWorkoutSpeech(session, countdown, settings, exerciseName) {
  const speak = useEffectEvent((text) => {
    if (!settings.speech || !("speechSynthesis" in window)) return;
    const synthesis = window.speechSynthesis;
    synthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const localEnglish = synthesis
      .getVoices()
      .find((voice) => voice.localService && voice.lang.startsWith("en"));
    if (localEnglish) utterance.voice = localEnglish;
    utterance.volume = settings.volume ?? 0.7;
    synthesis.speak(utterance);
  });

  const announceWorkout = useEffectEvent(() => {
    if (!session || countdown) return;
    if (session.status === "completed") return speak("Workout complete.");
    if (session.status === "paused") return speak("Workout paused.");
    if (session.status === "resting")
      return speak(`Rest. ${session.restRemaining} seconds.`);
    if (session.countingMode === "camera" && !session.tracking && !session.reps)
      return;
    speak(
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

  const needsFraming =
    session?.countingMode === "camera" &&
    session?.status === "active" &&
    session.poseObserved &&
    !session.tracking &&
    !countdown;
  useEffect(() => {
    if (!needsFraming || !settings.speech) return;
    const timer = setTimeout(
      () => speak("Tracking lost. Keep your body in view."),
      1500,
    );
    return () => clearTimeout(timer);
  }, [needsFraming, settings.speech]);
}
