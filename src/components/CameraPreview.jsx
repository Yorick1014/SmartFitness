import React, { useLayoutEffect, useRef } from "react";
import { minJointConfidence } from "../domain/pose";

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
    if (
      !a ||
      !b ||
      a.score < minJointConfidence ||
      b.score < minJointConfidence
    )
      continue;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.fillStyle = "#f3f2ff";
  for (const joint of joints) {
    if (!joint || joint.score < minJointConfidence) continue;
    ctx.beginPath();
    ctx.arc(joint.x, joint.y, 3.5, 0, 2 * Math.PI);
    ctx.fill();
  }
}

export default function CameraPreview({
  camera,
  guide = false,
  floor = false,
}) {
  const canvas = useRef(null);
  const { frame, overlay } = camera;
  useLayoutEffect(() => {
    const surface = canvas.current;
    if (frame) {
      drawPose(
        surface,
        frame.width,
        frame.height,
        overlay ? frame.joints : null,
      );
    } else {
      surface.getContext("2d").clearRect(0, 0, surface.width, surface.height);
    }
  }, [frame, overlay]);

  return (
    <div className="live-camera">
      <div className="camera-video" ref={camera.attachPreview} />
      <canvas ref={canvas} aria-hidden="true" />
      {guide && (
        <div
          className="camera-framing"
          style={{
            "--camera-ratio": frame ? frame.width / frame.height : 16 / 9,
          }}
          aria-hidden="true"
        >
          <div
            className={`body-guide ${floor ? "floor" : ""} ${camera.reading?.ready ? "ready" : ""}`}
          >
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>
      )}
    </div>
  );
}
