import React, { useState } from "react";
import { getExerciseArtwork } from "./exerciseArtwork.js";
import { poses } from "./poses";

export default function Preview({
  exercise,
  compact = false,
  descriptive = false,
}) {
  const artwork = getExerciseArtwork(exercise.id, { compact });
  const [unavailable, setUnavailable] = useState(null);
  const src = artwork ? `${import.meta.env.BASE_URL}${artwork.file}` : null;

  if (src && unavailable !== src) {
    return (
      <span className="motion-preview">
        <img
          className="movement-artwork"
          src={src}
          alt={descriptive ? artwork.description : ""}
          width={artwork.width}
          height={artwork.height}
          loading={descriptive ? "eager" : "lazy"}
          decoding="async"
          onError={() => setUnavailable(src)}
        />
      </span>
    );
  }
  const p =
    poses[exercise.id] ||
    (exercise.id === "situps" ? poses.crunches : poses.curls);
  return (
    <span className="motion-preview">
      <svg
        className="pose-svg"
        viewBox="0 0 220 220"
        fill="none"
        aria-hidden={!descriptive}
        role={descriptive ? "img" : undefined}
        aria-label={
          descriptive ? `Illustrated pose for ${exercise.name}` : undefined
        }
      >
        <ellipse
          cx="110"
          cy="205"
          rx="82"
          ry="5"
          fill="currentColor"
          opacity="0.08"
        />
        <g>
          <circle cx={p.head[0]} cy={p.head[1]} r="15" fill="currentColor" />
          <path
            d={p.body}
            stroke="currentColor"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <path
            d={p.legs}
            stroke="currentColor"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={p.arms}
            stroke="currentColor"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <g>
            <path
              d={`${p.body} ${p.arms} ${p.legs}`}
              stroke="#ffffff"
              opacity="0.35"
              strokeWidth="2"
            />
            {p.joints.map(([x, y], i) => (
              <circle
                key={i}
                cx={x}
                cy={y}
                r="3.5"
                fill="#ffffff"
                stroke="currentColor"
                strokeWidth="1.4"
              />
            ))}
          </g>
        </g>
      </svg>
    </span>
  );
}
