import React from "react";
import {
  Camera,
  CameraOff,
  CircleAlert,
  CircleCheck,
  Crosshair,
  ScanLine,
  TriangleAlert,
} from "lucide-react";

const statuses = {
  waiting: { icon: ScanLine, label: "Step into frame" },
  good: { icon: CircleCheck, label: "Tracking good" },
  framing: { icon: ScanLine, label: "Move back into frame" },
  interrupted: { icon: TriangleAlert, label: "Tracking interrupted" },
};

export function TrackingStatus({ session, camera, active, countdown }) {
  const { trackingStatus, trackingResumedAt, setReps } = session;
  const { icon: Icon, label } = statuses[trackingStatus];
  const reading = camera.reading;
  const prompt = reading?.angle != null && (
    <p className="tracking-prompt">
      {reading.prompt} · {reading.angleLabel} {reading.angle}°
    </p>
  );
  return (
    <div className="tracking-footer">
      {active &&
        !countdown &&
        trackingStatus === "good" &&
        !trackingResumedAt &&
        prompt}
      <div className={`tracking-bar ${trackingStatus}`}>
        <div className="tracking-message" role="status" aria-atomic="true">
          <Icon size={20} aria-hidden="true" />
          <div>
            <strong>{label}</strong>
            {trackingStatus === "waiting" && countdown > 0 && (
              <span>The countdown starts when your full body is in view.</span>
            )}
            {trackingResumedAt !== undefined && (
              <span>Tracking resumed. Count unchanged.</span>
            )}
          </div>
          {(trackingStatus === "framing" ||
            trackingStatus === "interrupted") && (
            <span className="tracking-held">Count held at {setReps}</span>
          )}
        </div>
        {camera.phase === "live" && trackingStatus !== "interrupted" && (
          <button
            className="tracking-camera-button"
            type="button"
            aria-label="Stop camera"
            title="Stop camera"
            onClick={camera.stop}
          >
            <CameraOff size={18} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

export function TrackingRecovery({
  count,
  exercise,
  camera,
  cameraEnable,
  rechecking,
  headingRef,
  onRecheck,
  onManual,
  onPause,
}) {
  const checking = camera.phase === "starting";
  const needsRetry = camera.phase !== "live";
  const advice =
    camera.notice ||
    (camera.reading?.multiple
      ? "Keep one person in the frame."
      : exercise.setup);

  return (
    <div className={`tracking-recovery ${rechecking ? "rechecking" : ""}`}>
      <section className="recovery-card" aria-labelledby="recovery-heading">
        <h2 id="recovery-heading" ref={headingRef} tabIndex={-1}>
          {rechecking ? (
            <Crosshair size={22} aria-hidden="true" />
          ) : (
            <CircleAlert size={22} aria-hidden="true" />
          )}
          {rechecking ? "Recheck camera position" : "Tracking interrupted"}
        </h2>
        {rechecking ? (
          <p>{advice}</p>
        ) : (
          <p>{camera.notice || "We cannot see your full body."}</p>
        )}
        <p className="recovery-count">Your count is held at {count}.</p>
        <div className="recovery-actions">
          {(!rechecking || needsRetry) && (
            <button
              ref={cameraEnable}
              type="button"
              className="recovery-primary"
              onClick={onRecheck}
              disabled={checking}
            >
              {rechecking && needsRetry ? (
                <Camera size={17} aria-hidden="true" />
              ) : (
                <Crosshair size={17} aria-hidden="true" />
              )}
              {checking
                ? "Starting camera…"
                : rechecking
                  ? "Retry camera"
                  : "Recheck camera position"}
            </button>
          )}
          <button type="button" onClick={onManual}>
            Continue without tracking
          </button>
          <button type="button" onClick={onPause}>
            Pause workout
          </button>
        </div>
      </section>
    </div>
  );
}
