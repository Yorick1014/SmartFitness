import React from "react";
import { Minus, Plus } from "lucide-react";

export default function RepAdjustment({
  label,
  reps,
  target,
  maximum,
  onAdjust,
}) {
  return (
    <div className="rep-adjustment" role="group" aria-label={label}>
      <button
        type="button"
        aria-label={`Remove rep from ${label}`}
        disabled={reps === 0}
        onClick={() => onAdjust(-1)}
      >
        <Minus size={18} aria-hidden="true" />
      </button>
      <output aria-live="polite" aria-atomic="true">
        {reps} / {target} reps
      </output>
      <button
        type="button"
        aria-label={`Add rep to ${label}`}
        disabled={reps >= maximum}
        onClick={() => onAdjust(1)}
      >
        <Plus size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
