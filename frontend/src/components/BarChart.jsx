import React from "react";

/**
 * Small dependency-free horizontal bar chart. Takes rows like:
 *   [{ label: "Reference", value: 12, color: "#1a7a4c" }, ...]
 * Bar width scales relative to the largest value in the set.
 */
export default function BarChart({ rows }) {
  const max = Math.max(1, ...rows.map((r) => r.value));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {rows.map((row) => (
        <div key={row.label}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "0.85rem",
              marginBottom: 4,
              color: "var(--text)",
            }}
          >
            <span>{row.label}</span>
            <span style={{ color: "var(--muted)", fontWeight: 600 }}>{row.value}</span>
          </div>
          <div style={{ background: "#eef2f0", borderRadius: 6, height: 10, overflow: "hidden" }}>
            <div
              style={{
                width: `${(row.value / max) * 100}%`,
                background: row.color,
                height: "100%",
                borderRadius: 6,
                transition: "width 0.4s ease",
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
