import React from "react";
import { Mic, MicOff } from "lucide-react";

export default function VoiceControls({ voice, hint }) {
  const { availability, status, message } = voice;
  const listening = status === "listening" || status === "starting";
  const accessMessage = {
    checking: "Checking local voice support…",
    unavailable:
      "On-device English voice commands require a supported Chrome version.",
    downloading: "Downloading the English voice pack…",
    downloadable:
      "Install Chrome’s English voice pack to enable voice commands.",
  }[availability];
  return (
    <div className="voice-controls">
      {availability === "available" && (
        <button type="button" onClick={listening ? voice.stop : voice.start}>
          {listening ? (
            <MicOff size={16} aria-hidden="true" />
          ) : (
            <Mic size={16} aria-hidden="true" />
          )}
          {listening ? "Stop listening" : "Enable voice commands"}
        </button>
      )}
      {availability === "downloadable" && (
        <button type="button" onClick={voice.install}>
          Download English voice pack
        </button>
      )}
      <div role="status" className="voice-status">
        {status === "starting"
          ? "Waiting for microphone access…"
          : message || accessMessage || (listening ? hint : "")}
      </div>
    </div>
  );
}
