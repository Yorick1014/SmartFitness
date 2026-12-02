import React, { useLayoutEffect, useRef } from "react";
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
import { framingLandmarkTarget, isFloorExercise } from "../domain/pose";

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
  const landmarkTarget = framingLandmarkTarget(floor);
  const { reading, phase, notice } = camera;
  const ready = phase === "live" && reading?.ready;
  const starting = phase === "starting";
  const retry = phase === "error" || phase === "stalled";
  const focusAfterEnable = useRef(false);
  const cameraStatus = useRef(null);
  const cameraStart = useRef(null);

  useLayoutEffect(() => {
    if (phase !== "live" || !focusAfterEnable.current) return;
    if (
      document.activeElement === document.body ||
      (ready && document.activeElement === cameraStatus.current)
    ) {
      const target = ready ? cameraStart : cameraStatus;
      target.current?.focus({ preventScroll: true });
    }
    if (document.activeElement !== cameraStatus.current)
      focusAfterEnable.current = false;
  }, [phase, ready]);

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
        <section className="readiness-preview" aria-label="Camera framing">
          <CameraPreview camera={camera} guide floor={floor} />
          <div
            className={`readiness-detection ${ready ? "ready" : ""}`}
            ref={cameraStatus}
            role="status"
            tabIndex={-1}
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
                onClick={(event) => {
                  if (starting) return;
                  focusAfterEnable.current =
                    event.currentTarget === document.activeElement;
                  camera.enable();
                }}
                aria-disabled={starting || undefined}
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
              ? "Keep your shoulders, hips, and feet in view"
              : "Keep your head, hands, and feet in view"}
          </p>
        </section>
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
            ref={cameraStart}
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
        <section className="card readiness-checks" aria-label="Framing checks">
          <div>
            <div className="body-visibility-label">
              <strong>Body visibility</strong>
              <span>
                {visible} of {landmarkTarget} landmarks
              </span>
            </div>
            <progress
              aria-label="Body visibility"
              value={visible}
              max={landmarkTarget}
            />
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
        </section>
      </div>
    </>
  );
}
