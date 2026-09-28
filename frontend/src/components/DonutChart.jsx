import React from "react";

/**
 * Small dependency-free donut chart. Takes segments like:
 *   [{ label: "Grade 5", value: 40, color: "#1a7a4c" }, ...]
 * and draws them as stroked arcs around a circle, with the total in the
 * middle. No chart library needed — just SVG stroke-dasharray math.
 */
export default function DonutChart({ segments, centerLabel, size = 160 }) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const radius = size / 2 - 14;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  let offset = 0;
  const arcs = segments.map((seg) => {
    const fraction = total > 0 ? seg.value / total : 0;
    const dash = fraction * circumference;
    const arc = (
      <circle
        key={seg.label}
        cx={center}
        cy={center}
        r={radius}
        fill="none"
        stroke={seg.color}
        strokeWidth={18}
        strokeDasharray={`${dash} ${circumference - dash}`}
        strokeDashoffset={-offset}
        transform={`rotate(-90 ${center} ${center})`}
        strokeLinecap={segments.length > 1 ? "butt" : "round"}
      />
    );
    offset += dash;
    return arc;
  });

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {total === 0 ? (
          <circle cx={center} cy={center} r={radius} fill="none" stroke="#e0e6e2" strokeWidth={18} />
        ) : (
          arcs
        )}
        <text
          x={center}
          y={center - 4}
          textAnchor="middle"
          fontSize="22"
          fontWeight="700"
          fill="var(--primary-dark)"
        >
          {total}
        </text>
        {centerLabel && (
          <text x={center} y={center + 16} textAnchor="middle" fontSize="10" fill="var(--muted)">
            {centerLabel}
          </text>
        )}
      </svg>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {segments.map((seg) => (
          <div key={seg.label} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.85rem" }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: "50%",
                background: seg.color,
                display: "inline-block",
                flexShrink: 0,
              }}
            />
            <span style={{ color: "var(--text)" }}>{seg.label}</span>
            <span style={{ color: "var(--muted)" }}>({seg.value})</span>
          </div>
        ))}
      </div>
    </div>
  );
}
