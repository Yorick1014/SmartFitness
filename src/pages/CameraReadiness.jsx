import React from "react";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CameraOff,
  CircleCheck,
  ScanLine,
  Sun,
} from "lucide-react";
import CameraPreview from "../components/CameraPreview";
import {
  SpeechVolume,
  SettingSwitch,
  TestSpeechButton,
} from "../components/SpeechSettings";
import { isFloorExercise } from "../domain/pose";

const distanceHint = {
  far: "Move closer while keeping your full body in view.",
  near: "Move farther back to leave room for movement.",
  good: "Your distance looks good.",
};

export default function CameraReadiness({
  exercise,
  camera,
  settings,
  onSettingsChange,
  onStart,
  onBack,
  startForm,
  cameraEnable,
}) {
  const floor = isFloorExercise(exercise.id);
  const { reading, phase, notice } = camera;
  const ready = phase === "live" && reading?.ready;
  const starting = phase === "starting";
  const retry = phase === "error" || phase === "stalled";
  const visible = reading?.visible ?? 0;
  const status = ready
    ? "Ready to track"
    : reading?.multiple
      ? "More than one person in frame"
      : reading?.fullBody
        ? "Adjust your camera position"
        : reading
          ? visible
            ? "Full body needed"
            : "No body detected"
          : starting
            ? "Checking camera…"
            : retry
              ? "Camera unavailable"
              : "Camera off";

  return (
    <>
      <button className="text-button readiness-back" onClick={onBack}>
        <ArrowLeft size={16} aria-hidden="true" />
        Back to setup
      </button>
      <header className="readiness-heading">
        <h1>Camera Readiness</h1>
        <p>Check your framing before starting {exercise.name}.</p>
      </header>
      <div className="readiness-grid">
        <section className="readiness-camera" aria-label="Camera framing">
          <div className="readiness-preview">
            <CameraPreview camera={camera} guide floor={floor} />
            <div
              className={`readiness-detection ${ready ? "ready" : ""}`}
              role="status"
            >
              {ready ? (
                <CircleCheck size={18} aria-hidden="true" />
              ) : (
                <ScanLine size={18} aria-hidden="true" />
              )}
              {status}
            </div>
            {phase !== "live" && (
              <div className="readiness-camera-action">
                {notice && <p role="status">{notice}</p>}
                <button
                  type="button"
                  ref={cameraEnable}
                  onClick={camera.enable}
                  disabled={starting}
                >
                  <Camera size={18} aria-hidden="true" />
                  {starting
                    ? "Starting camera…"
                    : retry
                      ? "Retry camera"
                      : "Enable camera"}
                </button>
              </div>
            )}
            <p className="readiness-frame-label">
              {floor
                ? "Fit your body from head to toes"
                : "Keep your head, hands, and feet in view"}
            </p>
          </div>
          <div className="card readiness-checks">
            <div>
              <div className="body-visibility-label">
                <strong>Body visibility</strong>
                <span>{visible} of 7 landmarks</span>
              </div>
              <progress aria-label="Body visibility" value={visible} max={7} />
              <p>{exercise.setup}</p>
            </div>
            <div className="readiness-hint">
              <Sun size={19} aria-hidden="true" />
              <div>
                <strong>Lighting</strong>
                <p>
                  {reading?.light < 65
                    ? "The image looks dim. Add light in front of you."
                    : "Face a light source and avoid bright light behind you."}
                </p>
              </div>
            </div>
            <div className="readiness-hint">
              <ScanLine size={19} aria-hidden="true" />
              <div>
                <strong>Distance</strong>
                <p>
                  {distanceHint[reading?.distance] ??
                    "Leave room around your full body for the whole movement."}
                </p>
              </div>
            </div>
          </div>
        </section>
        <section
          className="card readiness-options"
          aria-labelledby="readiness-feedback"
        >
          <h2 id="readiness-feedback">Workout audio</h2>
          <div className="readiness-setting">
            <strong>Spoken counts</strong>
            <SettingSwitch
              label="Spoken counts"
              checked={!!settings.speech}
              onChange={(speech) => onSettingsChange({ speech })}
            />
          </div>
          <div className="readiness-setting readiness-volume">
            <strong>Speech volume</strong>
            <SpeechVolume
              volume={settings.volume}
              onChange={(volume) => onSettingsChange({ volume })}
            />
          </div>
          <TestSpeechButton volume={settings.volume} />
          <form
            ref={startForm}
            className="readiness-start"
            onSubmit={(event) => {
              event.preventDefault();
              if (ready) onStart(false);
            }}
          >
            <button
              className="primary"
              type="submit"
              data-workout-start
              disabled={!ready}
            >
              Start workout
              <ArrowRight size={17} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => onStart(true)}>
              <CameraOff size={17} aria-hidden="true" />
              Start without tracking
            </button>
          </form>
        </section>
      </div>
    </>
  );
}
