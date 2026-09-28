import React from "react";

/**
 * Small colored stat tile — an icon chip, a big number, and a label.
 * Used on the Admin, Teacher, and Student dashboards so all three read as
 * one consistent design system rather than three different UIs.
 */
export default function StatCard({ value, label, accent, icon }) {
  return (
    <div className="stat-card" style={{ borderLeft: `4px solid ${accent}` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "center" }}>
        {icon && (
          <span
            style={{
              width: 30,
              height: 30,
              borderRadius: "50%",
              background: accent + "1f",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "1rem",
              flexShrink: 0,
            }}
          >
            {icon}
          </span>
        )}
        <div className="stat-value" style={{ color: accent }}>{value}</div>
      </div>
      <div className="stat-label">{label}</div>
    </div>
  );
}
