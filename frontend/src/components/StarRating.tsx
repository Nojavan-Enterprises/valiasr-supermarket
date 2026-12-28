"use client";

import { Icon } from "./Icon";

export function StarRating({
  value,
  size = 14,
  onChange,
}: {
  value: number;
  size?: number;
  onChange?: (next: number) => void;
}) {
  const stars = [1, 2, 3, 4, 5];
  if (onChange) {
    return (
      <div className="stars stars--input" role="radiogroup" aria-label="Rating">
        {stars.map((n) => (
          <button
            key={n}
            type="button"
            className={`star-btn${n <= value ? " on" : ""}`}
            aria-checked={n === value}
            onClick={() => onChange(n)}
          >
            <Icon name={n <= value ? "starFill" : "star"} size={size} />
          </button>
        ))}
      </div>
    );
  }
  const rounded = Math.round(value);
  return (
    <span className="stars" aria-label={`${value} / 5`}>
      {stars.map((n) => (
        <span key={n} className={n <= rounded ? "star-on" : "star-off"}>
          <Icon name={n <= rounded ? "starFill" : "star"} size={size} />
        </span>
      ))}
    </span>
  );
}
