import React from "react";
import { CameraOff, Video } from "lucide-react";
import VoiceControls from "./VoiceControls";

export default function WorkoutStartButtons({ disabled, voice }) {
  return (
    <div className="workout-start-actions">
      <button
        className="primary start-mode"
        type="submit"
        data-workout-start
        disabled={disabled}
      >
        <Video size={18} aria-hidden="true" />
        Check camera
      </button>
      <button
        className="start-mode"
        type="submit"
        value="manual"
        disabled={disabled}
      >
        <CameraOff size={18} aria-hidden="true" />
        Start without tracking
      </button>
      <div className="workout-start-extras">
        <VoiceControls
          voice={voice}
          hint={
            disabled
              ? "Listening. Add a move to start a workout."
              : "Listening. Say “Start” to open the camera check."
          }
        />
      </div>
    </div>
  );
}
