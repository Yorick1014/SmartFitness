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

const profiles = {
  squats: {
    joints: knee,
    start: 155,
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
    start: 150,
    target: 115,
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
    start: 24,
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

export function createPoseCounter(exercise) {
  const profile = profiles[exercise];
  if (!supportsCamera(exercise))
    throw new Error("Camera tracking is unavailable for this exercise.");

  const rising = profile.target > profile.start;
  let phase = 0;
  let streak = 0;
  let side = null;

  function reset() {
    phase = 0;
    streak = 0;
    side = null;
  }

  return {
    reset,
    update(joints) {
      const sides = profile.joints.map((indices) =>
        indices.map((index) => joints?.[index]),
      );
      const confidence = sides.map((points) =>
        Math.min(...points.map((point) => point?.score ?? 0)),
      );
      if (side === null || confidence[side] < minJointConfidence) {
        reset();
        side = confidence[0] >= confidence[1] ? 0 : 1;
      }
      const points = sides[side];
      const angle =
        confidence[side] >= minJointConfidence
          ? (profile.measure ?? jointAngle)(points)
          : null;
      if (!Number.isFinite(angle)) {
        reset();
        return {
          tracking: false,
          angle: null,
          angleLabel: profile.angleLabel,
          prompt: profile.framing,
          rep: false,
        };
      }

      const atStart = rising ? angle <= profile.start : angle >= profile.start;
      const atTarget =
        (rising ? angle >= profile.target : angle <= profile.target) &&
        (profile.atTarget?.(points) ?? true);
      const reached = phase === 1 ? atTarget : atStart;
      streak = reached ? streak + 1 : 0;
      let rep = false;
      if (streak >= 2) {
        streak = 0;
        rep = phase === 2;
        phase = phase === 1 ? 2 : 1;
      }
      return {
        tracking: true,
        angle: Math.round(angle),
        angleLabel: profile.angleLabel,
        prompt: profile.prompts[phase],
        rep,
      };
    },
  };
}
