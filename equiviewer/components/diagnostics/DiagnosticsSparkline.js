import React from "react";

export default function DiagnosticsSparkline({
  values,
  width = 220,
  height = 40,
  threshold = 150,
}) {
  if (!values || values.length < 2) return null;

  const max = Math.max(...values, threshold);
  const min = 0;
  const range = max - min || 1;
  const step = width / (values.length - 1);

  const points = values
    .map(
      (value, index) =>
        `${(index * step).toFixed(1)},${(
          height - ((value - min) / range) * height
        ).toFixed(1)}`,
    )
    .join(" ");

  const thresholdY = height - ((threshold - min) / range) * height;

  return (
    <svg width={width} height={height} style={{ display: "block" }}>
      <line
        x1="0"
        y1={thresholdY}
        x2={width}
        y2={thresholdY}
        stroke="var(--md-sys-color-primary)"
        strokeWidth="1"
        strokeDasharray="4,3"
        opacity="0.6"
      />
      <text
        x={width - 2}
        y={thresholdY - 3}
        fill="var(--md-sys-color-primary)"
        fontSize="8"
        textAnchor="end"
      >
        {threshold}ms
      </text>
      <polyline
        points={points}
        fill="none"
        stroke="var(--md-sys-color-secondary)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {values.map((value, index) => (
        <circle
          key={index}
          cx={(index * step).toFixed(1)}
          cy={(
            height - ((value - min) / range) * height
          ).toFixed(1)}
          r="2"
          fill={value > threshold ? "var(--md-sys-color-primary)" : "var(--md-sys-color-secondary)"}
        />
      ))}
    </svg>
  );
}