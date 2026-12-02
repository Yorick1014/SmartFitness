const elbow = [
  [5, 7, 9],
  [6, 8, 10],
];
const knee = [
  [11, 13, 15],
  [12, 14, 16],
];
const trunk = [
  [5, 11, 13],
  [6, 12, 14],
];
export const minJointConfidence = 0.45;

function jointAngle([a, vertex, b]) {
  const ax = a.x - vertex.x;
  const ay = a.y - vertex.y;
  const bx = b.x - vertex.x;
  const by = b.y - vertex.y;
  if (!Math.hypot(ax, ay) || !Math.hypot(bx, by)) return null;
  return (
    (Math.atan2(Math.abs(ax * by - ay * bx), ax * bx + ay * by) * 180) / Math.PI
  );
}

function torsoTilt([shoulder, hip]) {
  const x = Math.abs(shoulder.x - hip.x);
  const y = Math.abs(shoulder.y - hip.y);
  return x || y ? (Math.atan2(y, x) * 180) / Math.PI : null;
}

function shoulderElevation(joints, side) {
  const shoulder = joints?.[5 + side];
  const ankle = joints?.[15 + side];
  if (!(
    shoulder?.score >= minJointConfidence && ankle?.score >= minJointConfidence
  ))
    return null;
  const height = ankle.y - shoulder.y;
  const length = Math.hypot(ankle.x - shoulder.x, height);
  return length ? height / length : null;
}

const profiles = {
  squats: {
    joints: knee,
    start: 142,
    target: 115,
    angleLabel: "Knee angle",
    framing: "Keep your hip, knee and ankle in view.",
    prompts: [
      "Stand upright to begin",
      "Lower into a squat",
      "Return to standing",
    ],
  },
  curls: {
    joints: elbow,
    start: 150,
    target: 75,
    angleLabel: "Elbow angle",
    framing: "Keep your shoulder, elbow and wrist in view.",
    prompts: ["Lower your arms to begin", "Curl the weight", "Lower your arms"],
  },
  pushups: {
    joints: elbow,
    start: 140,
    target: 115,
    elevation: shoulderElevation,
    projectedTarget: 124,
    minimumDrop: 0.12,
    angleLabel: "Elbow angle",
    framing: "Use a low side view with your shoulder, elbow and wrist visible.",
    prompts: [
      "Start with your arms extended",
      "Lower toward the floor",
      "Press back up",
    ],
  },
  shoulderpress: {
    joints: elbow,
    start: 115,
    target: 152,
    angleLabel: "Elbow angle",
    framing:
      "Keep your shoulder, elbow and wrist visible through the overhead press.",
    prompts: [
      "Start with the weights at shoulder height",
      "Press overhead",
      "Lower to your shoulders",
    ],
    atTarget: ([shoulder, elbowPoint, wrist]) =>
      wrist.y < shoulder.y && wrist.y < elbowPoint.y,
  },
  situps: {
    joints: trunk,
    start: 14,
    target: 50,
    angleLabel: "Torso tilt",
    framing: "Use a low side view with your shoulder, hip and knee in frame.",
    prompts: [
      "Start with your shoulders near the mat",
      "Raise your torso",
      "Lower your shoulders to the mat",
    ],
    measure: torsoTilt,
  },
};

export const supportsCamera = (exercise) => Object.hasOwn(profiles, exercise);

const bodySides = [
  [5, 7, 9, 11, 13, 15],
  [6, 8, 10, 12, 14, 16],
];

export const isFloorExercise = (id) => id === "pushups" || id === "situps";
export const framingLandmarkTarget = (floor) => (floor ? 6 : 7);

export function checkFraming(joints, width, height, floor = false) {
  if (!joints) return { visible: 0, fullBody: false, distance: null };
  const margin = Math.min(width, height) * 0.025;
  const wristInset = floor ? -2 * margin : 0;
  const inFrame = (joint, inset = margin) =>
    joint?.score >= minJointConfidence &&
    joint.x >= inset &&
    joint.x <= width - inset &&
    joint.y >= inset &&
    joint.y <= height - inset;
  const head = floor
    ? null
    : joints.slice(0, 5).find((joint) => inFrame(joint));
  const [left, right] = bodySides.map((side) =>
    side
      .filter((index) =>
        inFrame(
          joints[index],
          index === 9 || index === 10 ? wristInset : margin,
        ),
      )
      .map((index) => joints[index]),
  );
  const side = left.length >= right.length ? left : right;
  const visible = side.length + Number(Boolean(head));
  if (visible < framingLandmarkTarget(floor))
    return { visible, fullBody: false, distance: null };

  const points = head ? [...side, head] : side;
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const xSpan = (Math.max(...xs) - Math.min(...xs)) / width;
  const ySpan = (Math.max(...ys) - Math.min(...ys)) / height;
  const span = floor ? Math.max(xSpan, ySpan) : ySpan;
  const distance = span < 0.24 ? "far" : span > 0.86 ? "near" : "good";
  return { visible, fullBody: true, distance };
}

const singleSideGapMs = 320;
const framingGapMs = 160;

function createCycle(profile) {
  const rising = profile.target > profile.start;
  let phase = 0;
  let streak = 0;
  let targetAt = null;
  let lastValidAt = null;
  let startElevation = null;

  function reset() {
    phase = 0;
    streak = 0;
    targetAt = null;
    lastValidAt = null;
    startElevation = null;
  }

  return {
    reset,
    update(points, confidence, now, elevation) {
      if (lastValidAt !== null && now - lastValidAt > singleSideGapMs) reset();
      const angle =
        confidence >= minJointConfidence
          ? (profile.measure ?? jointAngle)(points)
          : null;
      if (!Number.isFinite(angle)) {
        streak = 0;
        return {
          tracking: false,
          angle: null,
          angleLabel: profile.angleLabel,
          prompt: profile.framing,
          completedTargetAt: null,
          returningAt: phase === 2 ? targetAt : null,
        };
      }

      lastValidAt = now;
      const atStart = rising ? angle <= profile.start : angle >= profile.start;
      if (atStart && phase !== 2 && Number.isFinite(elevation))
        startElevation = Math.max(startElevation ?? elevation, elevation);
      // The normalized shoulder drop confirms a push-up when the side view
      // makes an otherwise deep bend look shallower at the elbow.
      const projectedTarget =
        angle <= profile.projectedTarget &&
        Number.isFinite(startElevation) &&
        Number.isFinite(elevation) &&
        startElevation - elevation >= profile.minimumDrop;
      const atTarget =
        (projectedTarget ||
          (rising ? angle >= profile.target : angle <= profile.target)) &&
        (profile.atTarget?.(points) ?? true);
      const reached = phase === 1 ? atTarget : atStart;
      streak = reached ? streak + 1 : 0;
      let completedTargetAt = null;
      if (streak >= 2) {
        streak = 0;
        if (phase === 1) targetAt = now;
        if (phase === 2) {
          completedTargetAt = targetAt;
          startElevation = elevation ?? null;
        }
        phase = phase === 1 ? 2 : 1;
      }
      return {
        tracking: true,
        angle: Math.round(angle),
        angleLabel: profile.angleLabel,
        prompt: profile.prompts[phase],
        completedTargetAt,
        returningAt: phase === 2 ? targetAt : null,
      };
    },
  };
}

const twoArmTargetWindowMs = 220;

export function createPoseCounter(exercise) {
  if (!supportsCamera(exercise))
    throw new Error("Camera tracking is unavailable for this exercise.");
  const profile = profiles[exercise];
  const curls = exercise === "curls";
  const cycles = profile.joints.map(() => createCycle(profile));
  let lastRep = null;
  let lastTrackedAt = null;
  let pendingCurl = null;

  function countCurl(readings) {
    if (pendingCurl) {
      if (readings[pendingCurl.side].returningAt === pendingCurl.targetAt)
        return false;
      pendingCurl = null;
      return true;
    }

    const side = readings.findIndex(
      ({ completedTargetAt }) => completedTargetAt !== null,
    );
    if (side < 0) return false;
    const partner = 1 - side;
    const partnerTarget = readings[partner].returningAt;
    if (
      partnerTarget !== null &&
      Math.abs(partnerTarget - readings[side].completedTargetAt) <=
        twoArmTargetWindowMs
    ) {
      pendingCurl = { side: partner, targetAt: partnerTarget };
      return false;
    }
    return true;
  }

  return {
    reset() {
      cycles.forEach((cycle) => cycle.reset());
      lastRep = null;
      lastTrackedAt = null;
      pendingCurl = null;
    },
    update(joints, now = performance.now()) {
      const sides = profile.joints.map((indices) =>
        indices.map((index) => joints?.[index]),
      );
      const confidence = sides.map((points) =>
        Math.min(...points.map((point) => point?.score ?? 0)),
      );
      const strongest = confidence[0] >= confidence[1] ? 0 : 1;
      const readings = cycles.map((cycle, index) =>
        cycle.update(
          sides[index],
          confidence[index],
          now,
          profile.elevation?.(joints, index),
        ),
      );
      const visible = readings.some(({ tracking }) => tracking);
      if (visible) lastTrackedAt = now;
      const tracking =
        lastTrackedAt !== null && now - lastTrackedAt <= framingGapMs;
      if (!tracking) {
        cycles.forEach((cycle) => cycle.reset());
        lastRep = null;
        pendingCurl = null;
      }
      const repSide = readings.findIndex(
        ({ completedTargetAt }, index) =>
          completedTargetAt !== null &&
          (!lastRep ||
            lastRep.side === index ||
            completedTargetAt >= lastRep.now),
      );
      if (!curls && repSide >= 0) lastRep = { side: repSide, now };
      const returningSide = readings.findIndex(
        ({ returningAt, tracking }) => tracking && returningAt !== null,
      );
      const { returningAt, completedTargetAt, ...reading } =
        readings[returningSide >= 0 ? returningSide : strongest];
      return {
        ...reading,
        tracking,
        rep: curls ? countCurl(readings) : repSide >= 0,
      };
    },
  };
}
