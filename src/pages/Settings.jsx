import React from "react";
import * as Tooltip from "@radix-ui/react-tooltip";
import { CircleHelp } from "lucide-react";
import VoiceControls from "../components/VoiceControls";
import {
  SpeechVolume,
  SettingSwitch,
  TestSpeechButton,
} from "../components/SpeechSettings";

function HelpTip({ text }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button
          type="button"
          className="help-tip-btn"
          aria-label={`About: ${text}`}
        >
          <CircleHelp size={15} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          className="ui-tooltip"
          sideOffset={8}
          collisionPadding={12}
        >
          {text}
          <Tooltip.Arrow className="ui-tooltip-arrow" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

function SettingRow({ title, tip, children }) {
  return (
    <div className="settings-row">
      <div className="settings-row-label">
        <span className="settings-row-heading">
          <strong>{title}</strong>
          <HelpTip text={tip} />
        </span>
      </div>
      <div className="settings-control">{children}</div>
    </div>
  );
}

export default function Settings({ settings, onChange, voice }) {
  function patch(partial) {
    onChange({ ...settings, ...partial });
  }

  return (
    <Tooltip.Provider delayDuration={250}>
      <header>
        <h1>Settings</h1>
        <p>Manage workout feedback, display, and voice controls.</p>
      </header>

      <section className="card settings-card">
        <h2>Feedback & display</h2>
        <p className="settings-lead">
          Tune spoken cues and the on-screen guide so workouts stay clear
          without clutter.
        </p>
        <div className="settings-list">
          <SettingRow
            title="Spoken counts and alerts"
            tip="Hear remaining reps, rest prompts, pause and completion cues while you train."
          >
            <SettingSwitch
              checked={!!settings.speech}
              label="Spoken counts and alerts"
              onChange={(speech) => patch({ speech })}
            />
          </SettingRow>

          <SettingRow
            title="Speech volume"
            tip="Set how loud spoken workout feedback plays."
          >
            <SpeechVolume
              volume={settings.volume}
              onChange={(volume) => patch({ volume })}
            />
          </SettingRow>

          <SettingRow
            title="Test spoken feedback"
            tip="Play a short sample so you can check volume and voice before a workout."
          >
            <TestSpeechButton volume={settings.volume} />
          </SettingRow>

          <SettingRow
            title="Skeleton overlay"
            tip="Show the detected joints and skeleton on the live camera preview."
          >
            <SettingSwitch
              checked={settings.overlay !== false}
              label="Skeleton overlay"
              onChange={(overlay) => patch({ overlay })}
            />
          </SettingRow>
        </div>
      </section>

      <section className="card settings-card">
        <h2>Controls & devices</h2>
        <p className="settings-lead">
          Designed for hands-free exercise, with familiar controls as a
          fallback.
        </p>
        <div className="settings-list">
          <SettingRow
            title="Keyboard shortcut"
            tip="Press Space to pause or resume the active workout."
          >
            <span className="key-badge">Space</span>
          </SettingRow>

          <SettingRow
            title="Camera tracking"
            tip="Camera frames are processed locally when you enable the camera in a supported workout."
          >
            <span className="status-badge">On device</span>
          </SettingRow>

          <SettingRow
            title="On-device voice commands"
            tip="Enable your microphone to try Start, Pause, Resume, Skip rest and Finish workout. Chrome processes commands using its English voice pack."
          >
            <VoiceControls
              voice={voice}
              hint="Listening. Say “Pause” to test recognition."
            />
          </SettingRow>
        </div>
      </section>
    </Tooltip.Provider>
  );
}
