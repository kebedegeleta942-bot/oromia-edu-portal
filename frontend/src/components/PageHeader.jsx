import React from "react";

const ACCENTS = {
  green: "#1a7a4c",
  gold: "#e8b800",
  teal: "#1e7a8c",
  plum: "#7a3e8c",
};

/**
 * Colored banner used at the top of each admin review page (Teachers,
 * Payments, Submissions, ...) so each section reads as its own place at a
 * glance instead of every page looking like the same gray table.
 */
export default function PageHeader({ icon, title, subtitle, accent = "green" }) {
  const color = ACCENTS[accent] || accent;
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: "14px 18px",
        borderRadius: "var(--radius)",
        background: `${color}14`,
        borderLeft: `4px solid ${color}`,
        marginBottom: 16,
      }}
    >
      {icon && (
        <span
          style={{
            width: 38,
            height: 38,
            borderRadius: "50%",
            background: "white",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "1.2rem",
            flexShrink: 0,
            boxShadow: "0 1px 2px rgba(0,0,0,0.08)",
          }}
        >
          {icon}
        </span>
      )}
      <div>
        <h2 style={{ margin: 0, fontSize: "1.15rem", color: "var(--primary-dark)" }}>{title}</h2>
        {subtitle && <p style={{ margin: "2px 0 0", fontSize: "0.85rem", color: "var(--muted)" }}>{subtitle}</p>}
      </div>
    </div>
  );
}
