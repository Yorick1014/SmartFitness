import { parseVoiceCommand } from "../domain/voice.js";

export const localVoiceOptions = { langs: ["en-US"], processLocally: true };

export function localRecognition(environment = globalThis) {
  return [
    environment.SpeechRecognition,
    environment.webkitSpeechRecognition,
  ].find(
    (api) =>
      api?.available && api?.install && "processLocally" in api.prototype,
  );
}

const errorMessages = {
  "not-allowed":
    "Microphone access was denied. Check Chrome permissions and try again.",
  "service-not-allowed": "Chrome could not start on-device voice recognition.",
  "audio-capture": "Chrome could not find an available microphone.",
  "language-not-supported":
    "Install the English voice pack to use voice commands.",
};

export function createVoiceListener(
  Recognition,
  { onCommand, onStatus, isSpeaking },
) {
  const recognition = new Recognition();
  recognition.lang = localVoiceOptions.langs[0];
  recognition.processLocally = true;
  recognition.continuous = true;
  recognition.interimResults = false;
  let enabled = false;
  let timer;

  function stop() {
    if (!enabled) return;
    enabled = false;
    clearTimeout(timer);
    recognition.abort();
  }

  function begin() {
    if (!enabled) return;
    try {
      recognition.start();
    } catch {
      stop();
      onStatus("error", "Could not start the microphone. Try again.");
    }
  }

  recognition.onstart = () => {
    if (enabled) onStatus("listening");
  };
  recognition.onend = () => {
    if (enabled) timer = setTimeout(begin, 300);
  };
  recognition.onerror = (event) => {
    if (!enabled || event.error === "no-speech" || event.error === "aborted")
      return;
    stop();
    onStatus(
      "error",
      errorMessages[event.error] || "Voice recognition stopped. Try again.",
    );
  };
  recognition.onresult = (event) => {
    if (!enabled || isSpeaking()) return;
    for (let index = event.resultIndex; index < event.results.length; index++) {
      const result = event.results[index];
      if (!result.isFinal) continue;
      const text = result[0].transcript.trim();
      const command = parseVoiceCommand(text);
      if (command) {
        onCommand(command, text);
        break;
      }
    }
  };

  return {
    start() {
      if (enabled) return;
      enabled = true;
      onStatus("starting");
      begin();
    },
    stop,
  };
}

export function speakFeedback(text, { volume = 0.7, onEnd, onError } = {}) {
  const synthesis = globalThis.speechSynthesis;
  if (!synthesis || !globalThis.SpeechSynthesisUtterance) return false;
  synthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const localEnglish = synthesis
    .getVoices()
    .find((voice) => voice.localService && voice.lang.startsWith("en"));
  utterance.lang = localEnglish?.lang ?? "en-US";
  if (localEnglish) utterance.voice = localEnglish;
  utterance.volume = volume;
  if (onEnd) utterance.onend = onEnd;
  if (onError) utterance.onerror = onError;
  synthesis.speak(utterance);
  return true;
}

const smallNumbers = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
];

export function interruptionCue(count) {
  return `Tracking interrupted. Count held at ${smallNumbers[count] ?? count}.`;
}
