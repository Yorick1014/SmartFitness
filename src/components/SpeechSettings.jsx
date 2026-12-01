import React, { useState } from "react";
import * as Slider from "@radix-ui/react-slider";
import * as Switch from "@radix-ui/react-switch";
import { speakFeedback } from "../services/speech";

export function SettingSwitch({ label, checked, onChange }) {
  return (
    <Switch.Root
      className="ui-switch"
      checked={checked}
      onCheckedChange={onChange}
      aria-label={label}
    >
      <Switch.Thumb className="ui-switch-thumb" />
    </Switch.Root>
  );
}

export function SpeechVolume({ volume = 0.7, onChange }) {
  const percent = Math.round(volume * 100);
  return (
    <div className="volume-control">
      <Slider.Root
        className="ui-slider"
        min={0}
        max={100}
        step={5}
        value={[percent]}
        onValueChange={([value]) => onChange(value / 100)}
      >
        <Slider.Track className="ui-slider-track">
          <Slider.Range className="ui-slider-range" />
        </Slider.Track>
        <Slider.Thumb className="ui-slider-thumb" aria-label="Speech volume" />
      </Slider.Root>
      <span className="volume-value" aria-hidden="true">
        {percent}%
      </span>
    </div>
  );
}

export function TestSpeechButton({ volume }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  function test() {
    const finish = () => setBusy(false);
    setStatus("");
    setBusy(true);
    const ok = speakFeedback("Three remaining. Rest. Sixty seconds.", {
      volume,
      onEnd: finish,
      onError: () => {
        finish();
        setStatus("Speech could not play.");
      },
    });
    if (!ok) {
      finish();
      setStatus("Speech is unavailable in this browser.");
    }
  }

  return (
    <div>
      <button
        type="button"
        className="settings-action"
        disabled={busy}
        onClick={test}
      >
        {busy ? "Playing…" : "Test speech"}
      </button>
      {status && (
        <p className="speech-test-status" role="status">
          {status}
        </p>
      )}
    </div>
  );
}
