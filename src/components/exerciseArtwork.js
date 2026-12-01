import { supportsCamera } from "../domain/pose.js";

const descriptions = {
  curls:
    "Standing with dumbbells at the sides, then lifting them toward the shoulders.",
  squats:
    "Standing upright, then lowering into a squat with the arms extended.",
  pushups:
    "Holding a high plank, then bending the elbows to lower the body toward the floor.",
  shoulderpress:
    "Holding both dumbbells at shoulder height, then pressing them overhead.",
  rows: "Hinging forward with dumbbells hanging below, then pulling the weights toward the torso.",
  lateralraises:
    "Standing with dumbbells at the sides, then raising both arms out to shoulder height.",
  lunges: "Standing upright, then stepping back and bending both knees.",
  calfraises:
    "Standing with feet flat, then lifting the heels onto the balls of the feet.",
  glutebridge:
    "Lying with knees bent and feet planted, then lifting the hips off the mat.",
  situps:
    "Lying with knees bent and feet planted, then raising the torso toward sitting.",
  crunches:
    "Lying with bent knees, then lifting the head and shoulders while the lower back stays on the mat.",
};

export function getExerciseArtwork(id, { compact = false } = {}) {
  if (!Object.hasOwn(descriptions, id)) return null;
  const thumbnail = compact && supportsCamera(id);
  return {
    file: `exercises/${id}/${thumbnail ? "pose" : "movement"}.webp`,
    description: descriptions[id],
    width: thumbnail ? 192 : 768,
    height: thumbnail ? 192 : 512,
  };
}
