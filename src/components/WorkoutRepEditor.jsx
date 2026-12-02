import React, { useState } from "react";
import Dialog from "./Dialog";
import RepAdjustment from "./RepAdjustment";
import { exercises } from "../domain/library";

export default function WorkoutRepEditor({ session, onClose }) {
  const [index, setIndex] = useState(session.currentSet - 1);
  const [counts, setCounts] = useState({});
  const series = session.kind === "series";
  const labelFor = (index) => {
    if (!series) return `Set ${index + 1}`;
    const { exercise } = session.items[index];
    return exercises.find(({ id }) => id === exercise)?.name ?? exercise;
  };
  const label = labelFor(index);
  const target = series ? session.items[index].target : session.target;
  const recorded = index < session.setResults.length;
  const original = recorded ? session.setResults[index] : session.setReps;
  const maximum = recorded ? 100 : target;

  function adjust(change) {
    setCounts((previous) => ({
      ...previous,
      [index]: Math.max(
        0,
        Math.min(maximum, (previous[index] ?? original) + change),
      ),
    }));
  }

  const close = () => onClose(counts);
  return (
    <Dialog title="Edit reps" onCancel={close}>
      <p>Workout paused. Changes apply when you close this editor.</p>
      {session.currentSet > 1 ? (
        <label className="rep-editor-step">
          {series ? "Move to edit" : "Set to edit"}
          <select
            value={index}
            onChange={(event) => setIndex(Number(event.target.value))}
          >
            {Array.from({ length: session.currentSet }, (_, step) => (
              <option key={step} value={step}>
                {labelFor(step)}
                {step < session.setResults.length
                  ? " · Recorded"
                  : " · Current"}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p>{label}</p>
      )}
      <RepAdjustment
        label={label}
        reps={counts[index] ?? original}
        target={target}
        maximum={maximum}
        onAdjust={adjust}
      />
      <div className="actions">
        <button className="primary" onClick={close}>
          Done
        </button>
      </div>
    </Dialog>
  );
}
