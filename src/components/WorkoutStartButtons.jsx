import React from "react";
import VoiceControls from "./VoiceControls";

export default function WorkoutStartButtons({ camera, disabled, voice }) {
  return (
    <div className="workout-start-actions">
      <button
        className="primary wide"
        type="submit"
        value={camera ? "camera" : "manual"}
        data-workout-start
        disabled={disabled}
      >
        {camera ? "Begin camera workout →" : "Begin manual workout →"}
      </button>
      {camera && (
        <button
          className="wide"
          type="submit"
          value="manual"
          disabled={disabled}
        >
          Begin manual workout
        </button>
      )}
      <button className="wide" type="submit" value="demo" disabled={disabled}>
        Run simulated workout
      </button>
      <VoiceControls
        voice={voice}
        hint="Listening. Say “Start” to begin the planned workout."
      />
    </div>
  );
}
