import React, { useId } from "react";
import { ArrowRight, Video } from "lucide-react";
import VoiceControls from "./VoiceControls";

export default function WorkoutStartButtons({ disabled, voice }) {
  const cameraHint = useId();
  return (
    <div className="workout-start-actions">
      <p id={cameraHint} className="counting-hint">
        Camera access is required. Reps are counted on this device.
      </p>
      <button
        className="primary start-mode"
        type="submit"
        data-workout-start
        aria-describedby={cameraHint}
        disabled={disabled}
      >
        <Video size={18} aria-hidden="true" />
        Begin camera workout
        <ArrowRight size={16} aria-hidden="true" />
      </button>
      <div className="workout-start-extras">
        <VoiceControls
          voice={voice}
          hint={
            disabled
              ? "Listening. Add a move to start a workout."
              : "Listening. Say “Start” to begin the planned workout."
          }
        />
      </div>
    </div>
  );
}
