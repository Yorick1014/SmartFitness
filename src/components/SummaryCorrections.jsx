import React from "react";
import { Minus, Plus } from "lucide-react";
import { exercises } from "../domain/library";
import { sessionSetReps } from "../domain/workout";

export default function SummaryCorrections({ session, onChange }) {
  const results =
    session.kind === "series"
      ? session.results.map((move) => ({
          label:
            exercises.find(({ id }) => id === move.exercise)?.name ??
            move.exercise,
          reps: move.reps,
        }))
      : sessionSetReps(session).map((reps, index) => ({
          label: `Set ${index + 1}`,
          reps,
        }));
  if (!results.length || session.countingMode === "demo") return null;
  return (
    <details className="summary-corrections">
      <summary>Correct repetitions before saving</summary>
      {results.map(({ label, reps }, index) => (
        <div key={label} className="summary-reps">
          <span>{label}</span>
          <div role="group" aria-label={`${label} repetitions`}>
            <button
              type="button"
              aria-label={`Remove rep from ${label}`}
              disabled={!reps}
              onClick={() => onChange(index, reps - 1)}
            >
              <Minus size={16} aria-hidden="true" />
            </button>
            <b aria-live="polite">{reps}</b>
            <button
              type="button"
              aria-label={`Add rep to ${label}`}
              disabled={reps >= 100}
              onClick={() => onChange(index, reps + 1)}
            >
              <Plus size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      ))}
    </details>
  );
}
