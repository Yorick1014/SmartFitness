import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  checkFraming,
  createPoseCounter,
  isFloorExercise,
} from "../domain/pose";

const frameTimeout = 2500;

export default function CameraSession({
  exercise,
  permitted,
  workoutActive,
  activeSet,
  overlay,
  onPose,
  children,
}) {
  const [video] = useState(() => {
    const element = document.createElement("video");
    element.autoplay = true;
    element.muted = true;
    element.playsInline = true;
    element.setAttribute("aria-label", "Live camera preview");
    return element;
  });
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState("idle");
  const [notice, setNotice] = useState("");
  const [reading, setReading] = useState(null);
  const counter = useRef(null);
  const generation = useRef(0);
  const reacquireSubject = useRef(false);
  const enabled = permitted && attempt > 0;

  const attachPreview = useCallback(
    (node) => {
      if (node) {
        node.append(video);
        if (video.srcObject) void video.play().catch(() => {});
      }
    },
    [video],
  );

  useLayoutEffect(() => {
    counter.current = createPoseCounter(exercise.id);
  }, [exercise.id]);
  useLayoutEffect(() => {
    generation.current++;
    counter.current.reset();
  }, [exercise.id, workoutActive, activeSet, permitted, attempt]);

  const publish = useEffectEvent((frame) => {
    if (workoutActive) onPose({ ...frame, now: performance.now() });
  });

  const acceptFrame = useEffectEvent((frame, age, width, height) => {
    if (generation.current !== age) return;
    const framing = checkFraming(
      frame.joints,
      width,
      height,
      isFloorExercise(exercise.id),
    );
    const measured = counter.current.update(
      framing.fullBody ? frame.joints : null,
    );
    const ready = measured.tracking && framing.distance === "good";
    if (activeSet === null) counter.current.reset();
    setNotice("");
    setPhase("live");
    setReading({
      ...framing,
      exercise: exercise.id,
      ready,
      multiple: frame.multiple,
      light: frame.light,
      prompt: measured.prompt,
      angle: measured.angle,
      angleLabel: measured.angleLabel,
      frame: { joints: frame.joints, width, height },
    });
    publish({
      tracking: activeSet === null ? ready : measured.tracking,
      rep: activeSet !== null && measured.rep,
    });
  });

  const cameraError = useEffectEvent((message, phase) => {
    counter.current.reset();
    setNotice(message);
    setReading(null);
    setPhase(phase);
    publish({ tracking: false, failed: true });
  });

  useEffect(() => {
    if (
      permitted &&
      workoutActive &&
      ["idle", "error", "stalled"].includes(phase)
    )
      publish({ tracking: false, failed: true });
  }, [permitted, workoutActive, phase]);

  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let failed = false;
    let stream;
    let tracker;
    let pending;
    let animation;
    let watchdog;
    let lastVideoTime = -1;
    let loadingModel = false;

    function fail(message) {
      if (stopped || failed) return;
      failed = true;
      clearTimeout(watchdog);
      cancelAnimationFrame(animation);
      stream?.getTracks().forEach((track) => track.stop());
      video.srcObject = null;
      if (tracker) {
        const retired = tracker;
        tracker = null;
        void Promise.resolve(pending)
          .catch(() => {})
          .then(() => retired.release())
          .catch(() => {});
      }
      cameraError(message, "error");
    }

    function watchFrames() {
      clearTimeout(watchdog);
      watchdog = setTimeout(() => {
        if (!stopped && !failed)
          cameraError(
            "Camera frames stopped updating. Retry the camera if the preview stays frozen.",
            "stalled",
          );
      }, frameTimeout);
    }

    async function sample() {
      if (stopped || failed) return;
      const { currentTime, videoWidth, videoHeight } = video;
      if (videoWidth && videoHeight && currentTime !== lastVideoTime) {
        lastVideoTime = currentTime;
        const age = generation.current;
        try {
          if (reacquireSubject.current) {
            tracker.resetSubject?.();
            reacquireSubject.current = false;
          }
          pending = tracker.estimate(video, videoWidth, videoHeight);
          const pose = await pending;
          if (stopped || failed) return;
          acceptFrame(pose, age, videoWidth, videoHeight);
          watchFrames();
        } catch {
          fail("Pose tracking stopped. Retry the camera to resume counting.");
          return;
        }
      }
      animation = requestAnimationFrame(sample);
    }

    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          fail("Camera access requires localhost or HTTPS.");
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
          track.addEventListener("ended", () =>
            fail("Camera disconnected. Reconnect it and retry."),
          );
        }
        video.srcObject = stream;
        await video.play();
        if (stopped || failed) return;
        loadingModel = true;
        setNotice("Loading the pose model…");
        const { createRtmoTracker } = await import("../services/rtmo");
        const loaded = await createRtmoTracker();
        if (stopped || failed) {
          await loaded.release();
          return;
        }
        tracker = loaded;
        watchFrames();
        animation = requestAnimationFrame(sample);
      } catch (error) {
        if (loadingModel) {
          fail(
            "The pose model could not load. Open SmartFitness in Chrome with hardware acceleration and retry.",
          );
        } else if (error.name === "NotAllowedError") {
          fail(
            "Camera permission was denied. Allow access in your browser settings and retry.",
          );
        } else {
          fail(
            "The camera could not start. Check that it is connected and close other apps using it before retrying.",
          );
        }
      }
    }

    void start();
    return () => {
      stopped = true;
      clearTimeout(watchdog);
      cancelAnimationFrame(animation);
      stream?.getTracks().forEach((track) => track.stop());
      video.srcObject = null;
      if (tracker)
        void Promise.resolve(pending)
          .catch(() => {})
          .then(() => tracker.release())
          .catch(() => {});
    };
  }, [enabled, attempt, video]);

  function enable() {
    if (!permitted || phase === "starting" || phase === "live") return;
    setReading(null);
    setNotice("Waiting for camera access…");
    setPhase("starting");
    setAttempt((previous) => previous + 1);
  }

  function recheck() {
    if (phase !== "live") {
      enable();
      return;
    }
    generation.current++;
    counter.current.reset();
    reacquireSubject.current = true;
  }

  function stop() {
    setAttempt(0);
    setPhase("idle");
    setNotice("The camera is off.");
    setReading(null);
    if (workoutActive)
      onPose({ tracking: false, failed: true, now: performance.now() });
  }

  const currentReading =
    enabled && reading?.exercise === exercise.id ? reading : null;
  return children({
    attachPreview,
    overlay,
    frame: currentReading?.frame,
    reading: currentReading,
    phase: permitted ? phase : "idle",
    notice: permitted ? notice : "",
    enable,
    recheck,
    stop,
  });
}
