const commands = new Map([
  ["start", "start"],
  ["start workout", "start"],
  ["begin workout", "start"],
  ["pause", "pause"],
  ["pause workout", "pause"],
  ["paws", "pause"],
  ["paws workout", "pause"],
  ["resume", "resume"],
  ["resume workout", "resume"],
  ["end", "end"],
  ["end workout", "end"],
  ["finish workout", "end"],
  ["confirm end", "confirm-end"],
  ["confirm finish", "confirm-end"],
  ["cancel", "cancel"],
  ["skip rest", "skip-rest"],
  ["skip the rest", "skip-rest"],
  ["enable camera", "enable-camera"],
]);

export function parseVoiceCommand(text) {
  const phrase = String(text)
    .toLowerCase()
    .replace(/[^a-z ]/g, " ")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/^smart ?fitness /, "")
    .replace(/\bwork out\b/g, "workout");
  return commands.get(phrase) ?? null;
}
