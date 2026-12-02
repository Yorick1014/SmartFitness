import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import NumberStepper from "../components/NumberStepper";
import WorkoutRepEditor from "../components/WorkoutRepEditor";
import { CameraOff, Plus, Minus, X } from "lucide-react";
import { exercises } from "../domain/library";
import Progress from "../components/Progress";
import CameraPreview from "../components/CameraPreview";
import {
  TrackingRecovery,
  TrackingStatus,
} from "../components/TrackingFeedback";
import { isManual } from "../domain/session";
import { isFloorExercise } from "../domain/pose";
import VoiceControls from "../components/VoiceControls";
export default function Workout({
  exercise: current,
  workout,
  loads,
  setLoads,
  previous,
  camera,
  voice,
  cameraEnable,
  onEnd,
}) {
  const { session: s, countdown } = workout;
  const isSeries = s.kind === "series";
  const nextMove = isSeries
    ? exercises.find((item) => item.id === s.items[s.itemIndex + 1]?.exercise)
    : null;
  const [log, setLog] = useState(false);
  const [editingReps, setEditingReps] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  const manual = isManual(s);
  const endedTrackingAt =
    s.trackingStatus === "interrupted" ? s.trackingLostAt : undefined;
  const showingGuide =
    rechecking === endedTrackingAt && endedTrackingAt !== undefined;
  const manualButton = useRef(null);
  const focusManual = useRef(false);
  const pauseButton = useRef(null);
  const recoveryHeading = useRef(null);
  const workoutHeading = useRef(null);
  const restHeading = useRef(null);
  const recentFocus = useRef(null);
  useEffect(() => {
    if (manual && focusManual.current) {
      focusManual.current = false;
      manualButton.current?.focus();
    }
  }, [manual]);
  const setLogToggle = useRef(null);
  const setLogHeading = useRef(null);
  function closeLog() {
    setLog(false);
    setLogToggle.current?.focus();
  }
  useEffect(() => {
    if (log) setLogHeading.current?.focus();
  }, [log]);
  useEffect(() => {
    const keydown = (e) => {
      if (
        e.code !== "Space" ||
        e.repeat ||
        countdown ||
        document.querySelector('[role="dialog"][data-state="open"]')
      )
        return;
      if (
        e.target.closest(
          "input, textarea, select, button, [contenteditable], [role='combobox']",
        )
      )
        return;
      e.preventDefault();
      workout.pause();
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [countdown, workout.pause]);
  const resting = s.status === "resting",
    paused = s.status === "paused",
    onBreak = resting || (paused && s.pausedFrom === "resting");
  const active = s.status === "active";
  const interrupted = active && endedTrackingAt !== undefined;
  const waitingForPose = active && s.trackingStatus === "waiting";
  const gettingReady = Boolean(countdown && s.tracking && active);
  const remaining = Math.max(0, s.target - s.setReps);
  const stepName = isSeries ? current.name : `Set ${s.currentSet}`;
  const finishedAtTarget = s.setReps >= s.target;
  const targetsReached = s.setResults.filter((reps) => reps >= s.target).length;
  useLayoutEffect(() => {
    if (
      !recentFocus.current ||
      recentFocus.current.isConnected ||
      document.activeElement !== document.body
    )
      return;
    const fallback = onBreak
      ? restHeading.current
      : interrupted
        ? recoveryHeading.current
        : workoutHeading.current;
    fallback?.focus();
  }, [s.currentSet, onBreak, interrupted, active]);
  return (
    <section
      className={`workout-stage ${log ? "show-log" : ""}`}
      onFocusCapture={(event) => {
        recentFocus.current = event.target;
      }}
    >
      <div className="workout-canvas">
        <div className="workout-title">
          <h1 ref={workoutHeading} tabIndex={-1}>
            {current.name}
          </h1>
          {isSeries && (
            <span className="series-progress">
              Move {s.itemIndex + 1} of {s.items.length}
            </span>
          )}
          <span className="preview-chip">
            {manual ? "Manual counting" : "Camera counting"}
          </span>
          <p className="workout-time">{format(s.elapsed)} active</p>
          <div className="workout-voice">
            {voice.availability === "available" ? (
              <VoiceControls
                voice={voice}
                hint="Listening for Pause, Resume, Skip rest, or Finish workout."
              />
            ) : (
              <details className="workout-voice-options">
                <summary>Voice commands</summary>
                <VoiceControls voice={voice} />
              </details>
            )}
          </div>
        </div>
        {manual ? (
          <div className="manual-background" aria-hidden="true" />
        ) : (
          <CameraPreview
            camera={camera}
            guide={waitingForPose || showingGuide}
            floor={isFloorExercise(current.id)}
          />
        )}
        <aside className="workout-counter">
          <span>REPS REMAINING</span>
          <strong>{remaining}</strong>
          <p>
            {isSeries ? "Move" : "Set"} {s.currentSet} of {s.sets}
          </p>
          <Progress
            label="Workout repetition progress"
            value={Math.min(s.reps, s.totalTarget)}
            max={s.totalTarget}
          />
          <small>
            {s.reps} / {s.totalTarget} total reps
          </small>
        </aside>
        <p className="sr-only" role="status" aria-atomic="true">
          {paused
            ? "Workout paused"
            : gettingReady
              ? `Get ready: ${countdown}`
              : resting
                ? `${stepName} ${finishedAtTarget ? "complete" : "ended early"}. Resting. ${isSeries ? `Next: ${nextMove?.name}, ${s.items[s.itemIndex + 1]?.target} reps.` : ""}`
                : `${isSeries ? `Move ${s.currentSet} of ${s.sets}: ${stepName}` : `${stepName} of ${s.sets}`}. ${remaining} repetitions remaining.`}
        </p>
        {active && !manual && (
          <TrackingStatus
            session={s}
            camera={camera}
            active={active}
            countdown={countdown}
          />
        )}
        {interrupted && (
          <TrackingRecovery
            count={s.setReps}
            exercise={current}
            camera={camera}
            cameraEnable={cameraEnable}
            rechecking={showingGuide}
            onRecheck={() => {
              setRechecking(endedTrackingAt);
              camera.recheck();
              recoveryHeading.current?.focus();
            }}
            headingRef={recoveryHeading}
            onManual={() => {
              focusManual.current = true;
              workout.continueManually();
            }}
            onPause={() => {
              workout.setPaused(true);
              pauseButton.current?.focus();
            }}
          />
        )}
        {active && manual && (
          <section className="manual-counting" aria-labelledby="manual-heading">
            <CameraOff size={22} aria-hidden="true" />
            <h2 id="manual-heading">Counting manually</h2>
            <p>
              {s.setReps} of {s.target} reps logged
            </p>
            <div className="manual-actions">
              <button
                className="primary"
                ref={manualButton}
                onClick={workout.addManualRep}
              >
                <Plus size={19} aria-hidden="true" />
                Add rep
              </button>
              <button onClick={workout.finishSet} disabled={!s.setReps}>
                Finish {isSeries ? "move" : "set"} early
              </button>
            </div>
          </section>
        )}
        {(gettingReady || resting || paused) && (
          <div className="overlay">
            {gettingReady ? (
              <>
                <span>GET READY</span>
                <strong className="big">{countdown}</strong>
              </>
            ) : paused && !onBreak ? (
              <>
                <h2>Workout paused</h2>
                <p>Resume when you’re ready.</p>
              </>
            ) : (
              <>
                <span>
                  {isSeries ? "MOVE" : "SET"} {s.currentSet}{" "}
                  {finishedAtTarget ? "COMPLETE" : "ENDED EARLY"}
                </span>
                <h2 ref={restHeading} tabIndex={-1}>
                  {paused ? "Rest paused" : "Rest"}
                </h2>
                <strong className="big" role="timer">
                  {format(s.restRemaining)}
                </strong>
                <p>
                  {isSeries
                    ? `Next: ${nextMove?.name} · ${s.items[s.itemIndex + 1]?.target} reps`
                    : `Next: set ${s.currentSet + 1} · ${s.target} reps`}
                </p>
                <div className="rest-editor">
                  <span className="rest-editor-label">Adjust rest</span>
                  <div
                    className="rest-adjustments"
                    role="group"
                    aria-label="Adjust rest time"
                  >
                    <button
                      className="rest-nudge"
                      aria-label="Subtract 15 seconds of rest"
                      onClick={() => workout.adjustRest(-15)}
                    >
                      <Minus size={22} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                    <span className="rest-step-label">15 sec</span>
                    <button
                      className="rest-nudge"
                      aria-label="Add 15 seconds of rest"
                      disabled={s.restRemaining >= 600}
                      onClick={() => workout.adjustRest(15)}
                    >
                      <Plus size={22} strokeWidth={1.5} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <button
                  className="skip-rest"
                  onClick={() => workout.adjustRest(-s.restRemaining)}
                >
                  Skip rest →
                </button>
              </>
            )}
          </div>
        )}
        <div className="workout-dock">
          <button
            ref={pauseButton}
            disabled={gettingReady}
            onClick={workout.pause}
          >
            {paused ? "Resume" : "Pause"}
          </button>
          {!isSeries && (
            <button
              ref={setLogToggle}
              onClick={() => (log ? closeLog() : setLog(true))}
              aria-expanded={log}
              aria-controls={log ? "set-log" : undefined}
            >
              Sets
            </button>
          )}
          <button
            disabled={Boolean(countdown)}
            onClick={() => {
              if (workout.beginRepEdit()) setEditingReps(true);
            }}
          >
            Edit reps
          </button>
          <button className="end-action" onClick={onEnd}>
            End
          </button>
        </div>
      </div>
      {editingReps && (
        <WorkoutRepEditor
          session={s}
          onClose={(counts) => {
            workout.finishRepEdit(counts);
            setEditingReps(false);
          }}
        />
      )}
      {log && !isSeries && (
        <aside
          className="set-drawer"
          id="set-log"
          aria-labelledby="set-log-heading"
        >
          <div className="set-log-header">
            <div>
              <p className="eyebrow">THIS WORKOUT</p>
              <h2 id="set-log-heading" ref={setLogHeading} tabIndex={-1}>
                Set log
              </h2>
            </div>
            <button onClick={closeLog} aria-label="Close set log">
              <X size={20} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
          <div className="set-log-progress">
            <span>
              {targetsReached} of {s.sets} set targets met
            </span>
            <strong>{s.reps} reps</strong>
          </div>
          <Progress
            label="Set targets met"
            value={targetsReached}
            max={s.sets}
          />
          <div className="set-list">
            {Array.from({ length: s.sets }, (_, i) => {
              const done = i < s.completedSets;
              const current = !done && i + 1 === s.currentSet;
              const reps = done
                ? (s.setResults[i] ?? s.target)
                : current
                  ? s.setReps
                  : 0;
              return (
                <section
                  className={`set-card ${done ? "done" : current ? "current" : ""}`}
                  key={i}
                  aria-label={`Set ${i + 1}`}
                >
                  <div className="set-card-heading">
                    <h3>Set {i + 1}</h3>
                    <span className="set-status">
                      {done
                        ? reps >= s.target
                          ? "Target met"
                          : "Ended early"
                        : current
                          ? "Current"
                          : "Up next"}
                    </span>
                  </div>
                  <div className="set-card-values">
                    <div>
                      <label htmlFor={`set-load-${i}`}>Load · kg</label>
                      <NumberStepper
                        id={`set-load-${i}`}
                        label={`Set ${i + 1} load`}
                        min={0}
                        max={1000}
                        step={0.5}
                        value={loads[i] ?? 0}
                        onChange={(value) =>
                          setLoads(loads.map((v, j) => (j === i ? value : v)))
                        }
                      />
                    </div>
                    <div className="set-reps">
                      <span>Reps</span>
                      <strong>
                        {reps}
                        <small> / {s.target}</small>
                      </strong>
                    </div>
                  </div>
                  {previous && (
                    <p className="set-previous">
                      Previous: {previous.loads?.[i] ?? 0} kg ×{" "}
                      {previous.target} reps
                    </p>
                  )}
                </section>
              );
            })}
          </div>
          <div className="set-log-footer">
            <button className="primary wide" onClick={closeLog}>
              Back to workout
            </button>
          </div>
        </aside>
      )}
    </section>
  );
}
export const format = (s) =>
  `${Math.floor(s / 60)
    .toString()
    .padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;
