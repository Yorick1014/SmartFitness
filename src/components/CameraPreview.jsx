import React, {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPoseCounter, minJointConfidence } from "../domain/pose";

const bones = [
  [5, 6],
  [5, 7],
  [7, 9],
  [6, 8],
  [8, 10],
  [5, 11],
  [6, 12],
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
];
function drawPose(canvas, width, height, joints) {
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, width, height);
  if (!joints) return;
  ctx.strokeStyle = "#c6c7ff";
  ctx.lineWidth = 3;
  for (const [start, end] of bones) {
    const a = joints[start];
    const b = joints[end];
    if (a.score < minJointConfidence || b.score < minJointConfidence) continue;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.fillStyle = "#f3f2ff";
  for (const joint of joints) {
    if (joint.score < minJointConfidence) continue;
    ctx.beginPath();
    ctx.arc(joint.x, joint.y, 3.5, 0, 2 * Math.PI);
    ctx.fill();
  }
}

export default function CameraPreview({
  exercise,
  activeSet,
  onPose,
  onManual,
  overlay,
  enableButton,
}) {
  const video = useRef(null);
  const canvas = useRef(null);
  const counter = useRef(null);
  const generation = useRef(0);
  const [enabled, setEnabled] = useState(false);
  const [notice, setNotice] = useState("");
  const [reading, setReading] = useState(null);

  useLayoutEffect(() => {
    counter.current = createPoseCounter(exercise.id);
  }, [exercise.id]);

  useLayoutEffect(() => {
    generation.current++;
    counter.current?.reset();
  }, [exercise.id, activeSet]);

  const acceptFrame = useEffectEvent((frame, age, width, height) => {
    if (generation.current !== age) return;
    drawPose(canvas.current, width, height, overlay ? frame.joints : null);
    const measured = counter.current.update(frame.joints);
    const active = activeSet !== null;
    if (!active) counter.current.reset();
    setNotice("");
    setReading({
      ...measured,
      exercise: exercise.id,
      multiple: frame.multiple,
    });
    onPose({
      tracking: measured.tracking,
      rep: active && measured.rep,
      observed: true,
    });
  });

  useEffect(() => {
    if (!enabled) return;
    const preview = video.current;
    let stopped = false;
    let stream;
    let tracker;
    let pending;
    let animation;
    let lastFrame = -1;
    counter.current.reset();

    function failed(message) {
      if (stopped) return;
      setNotice(message);
      setReading(null);
      setEnabled(false);
      onPose({ tracking: false, rep: false });
    }

    async function sample() {
      if (stopped) return;
      const { currentTime, videoWidth, videoHeight } = preview;
      if (videoWidth && videoHeight && currentTime !== lastFrame) {
        lastFrame = currentTime;
        const age = generation.current;
        try {
          pending = tracker.estimate(preview, videoWidth, videoHeight);
          const pose = await pending;
          if (stopped) return;
          acceptFrame(pose, age, videoWidth, videoHeight);
        } catch {
          failed("Pose tracking stopped. Retry or use manual counting.");
          return;
        }
      }
      animation = requestAnimationFrame(sample);
    }

    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          failed("Camera access requires localhost or HTTPS.");
          return;
        }
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 960 }, height: { ideal: 540 } },
          audio: false,
        });
        if (stopped) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        for (const track of stream.getVideoTracks()) {
          track.addEventListener("ended", () => failed("Camera disconnected."));
        }
        preview.srcObject = stream;
        await preview.play();
        if (stopped) return;
        setNotice("Loading the pose model…");
        const { createRtmoTracker } = await import("../services/rtmo");
        const loaded = await createRtmoTracker();
        if (stopped) {
          await loaded.release();
          return;
        }
        tracker = loaded;
        animation = requestAnimationFrame(sample);
      } catch (error) {
        failed(
          error.name === "NotAllowedError"
            ? "Camera permission was denied. Retry or use manual counting."
            : "Camera tracking is unavailable. Check Chrome, the camera and the model file.",
        );
      }
    }

    void start();
    return () => {
      stopped = true;
      cancelAnimationFrame(animation);
      stream?.getTracks().forEach((track) => track.stop());
      preview.srcObject = null;
      if (tracker)
        void Promise.resolve(pending)
          .catch(() => {})
          .then(() => tracker.release())
          .catch(() => {});
    };
  }, [enabled, onPose]);

  const pose = reading?.exercise === exercise.id ? reading : null;
  const message =
    notice ||
    (pose?.multiple
      ? "Keep one person in the frame."
      : pose?.tracking && activeSet === null
        ? "Body detected."
        : (pose?.prompt ?? exercise.setup));

  function toggleCamera() {
    if (enabled) {
      setNotice("");
      setReading(null);
      onPose({ tracking: false, rep: false });
    } else {
      setNotice("Waiting for camera access…");
    }
    setEnabled(!enabled);
  }

  return (
    <>
      <div className="live-camera">
        <video
          ref={video}
          autoPlay
          muted
          playsInline
          aria-label="Live camera preview"
        />
        <canvas ref={canvas} hidden={!enabled} aria-hidden="true" />
      </div>
      <div className="camera-controls">
        <p role="status">{message}</p>
        {pose?.angle != null && (
          <span>
            {pose.angleLabel} {pose.angle}°
          </span>
        )}
        <button ref={enabled ? undefined : enableButton} onClick={toggleCamera}>
          {enabled ? "Stop camera" : "Enable camera"}
        </button>
        <button onClick={onManual}>Use manual counting</button>
      </div>
    </>
  );
}
