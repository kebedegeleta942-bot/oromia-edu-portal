import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "../../i18n/I18nContext";
import api from "../../api";
import DonutChart from "../../components/DonutChart";
import BarChart from "../../components/BarChart";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import { COLORS } from "../../components/colors";

const GRADE_COLORS = ["#1a7a4c", "#e8b800", "#1e7a8c", "#7a3e8c"];
const RESOURCE_COLORS = {
  reading: "#1a7a4c",
  reference: "#1e7a8c",
  practice_exam: "#e8b800",
  past_exam: "#c0392b",
  teacher_guide: "#7a3e8c",
};

export default function Overview() {
  const { t } = useI18n();
  const [stats, setStats] = useState(null);
  const [pendingPayments, setPendingPayments] = useState([]);
  const [pendingTeachers, setPendingTeachers] = useState([]);

  useEffect(() => {
    api.get("/admin/overview").then((res) => setStats(res.data));
    api.get("/admin/payments?status=pending").then((res) => setPendingPayments(res.data.slice(0, 5)));
    api.get("/admin/teachers?status=pending").then((res) => setPendingTeachers(res.data.slice(0, 4)));
  }, []);

  if (!stats) return <p>...</p>;

  const gradeSegments = (stats.grade_distribution || []).map((g, i) => ({
    label: `Grade ${g.grade}`,
    value: g.count,
    color: GRADE_COLORS[i % GRADE_COLORS.length],
  }));

  const resourceRows = (stats.resource_breakdown || []).map((r) => ({
    label: t(r.type),
    value: r.count,
    color: RESOURCE_COLORS[r.type] || COLORS.green,
  }));

  return (
    <div>
      <PageHeader
        icon="📊"
        title="Dashboard Overview"
        subtitle="Portal activity at a glance — students, teachers, payments, and resources."
        accent="teal"
      />
      <div className="stats-grid">
        <StatCard value={stats.total_students} label={t("total_students")} accent={COLORS.green} icon="🎓" />
        <StatCard value={stats.total_teachers} label="Approved Teachers" accent={COLORS.green} icon="👩‍🏫" />
        <StatCard value={stats.pending_teachers} label="Pending Teacher Applications" accent={COLORS.gold} icon="⏳" />
        <StatCard value={stats.active_subscriptions} label={t("active_subscriptions")} accent={COLORS.teal} icon="✅" />
        <StatCard value={stats.pending_payments} label={t("pending_count")} accent={COLORS.gold} icon="💳" />
        <StatCard value={stats.pending_submissions} label="Pending Resource Submissions" accent={COLORS.gold} icon="📥" />
        <StatCard value={stats.total_materials} label={t("nav_materials")} accent={COLORS.plum} icon="📚" />
        <StatCard value={stats.total_revenue} label="Total Revenue (ETB)" accent={COLORS.greenDark} icon="💰" />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
          gap: 16,
          marginTop: 20,
        }}
      >
        <div className="stat-card" style={{ textAlign: "left", borderTop: `3px solid ${COLORS.green}` }}>
          <h3 style={{ margin: "0 0 14px", color: "var(--primary-dark)" }}>Students by Grade</h3>
          {gradeSegments.every((g) => g.value === 0) ? (
            <p style={{ color: "var(--muted)" }}>No students registered yet.</p>
          ) : (
            <DonutChart segments={gradeSegments} centerLabel="students" />
          )}
        </div>

        <div className="stat-card" style={{ textAlign: "left", borderTop: `3px solid ${COLORS.plum}` }}>
          <h3 style={{ margin: "0 0 14px", color: "var(--primary-dark)" }}>Resource Library by Type</h3>
          {resourceRows.every((r) => r.value === 0) ? (
            <p style={{ color: "var(--muted)" }}>No resources uploaded yet.</p>
          ) : (
            <BarChart rows={resourceRows} />
          )}
        </div>

        <div className="stat-card" style={{ textAlign: "left", borderTop: `3px solid ${COLORS.teal}` }}>
          <h3 style={{ margin: "0 0 14px", color: "var(--primary-dark)" }}>Student Account Status</h3>
          <DonutChart
            segments={[
              { label: "Active", value: stats.active_students || 0, color: COLORS.green },
              { label: "Deactivated", value: stats.inactive_students || 0, color: COLORS.red },
            ]}
            centerLabel="students"
          />
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          gap: 16,
          marginTop: 16,
        }}
      >
        <div className="stat-card" style={{ textAlign: "left", borderTop: `3px solid ${COLORS.gold}` }}>
          <h3 style={{ margin: "0 0 14px", color: "var(--primary-dark)" }}>Pending Payment Approvals</h3>
          {pendingPayments.length === 0 ? (
            <p style={{ color: "var(--muted)" }}>Nothing waiting for review.</p>
          ) : (
            <table className="admin-table" style={{ fontSize: "0.85rem" }}>
              <thead><tr><th>Payer</th><th>Amount</th><th>Submitted</th></tr></thead>
              <tbody>
                {pendingPayments.map((p) => (
                  <tr key={p.id}>
                    <td>{p.full_name}</td>
                    <td>{p.amount} ETB</td>
                    <td>{new Date(p.submitted_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <Link to="/admin/payments" className="btn btn-small" style={{ marginTop: 10, display: "inline-block" }}>
            Review all pending →
          </Link>
        </div>

        <div className="stat-card" style={{ textAlign: "left", borderTop: `3px solid ${COLORS.green}` }}>
          <h3 style={{ margin: "0 0 14px", color: "var(--primary-dark)" }}>Recent Teacher Applications</h3>
          {pendingTeachers.length === 0 ? (
            <p style={{ color: "var(--muted)" }}>No pending applications.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {pendingTeachers.map((tch) => (
                <div
                  key={tch.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "8px 10px",
                    background: "#f7f9f8",
                    borderRadius: 8,
                  }}
                >
                  <div>
                    <strong>{tch.full_name}</strong>
                    <div style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                      {tch.teacher_subject} · Grade {tch.teacher_grade_group}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <Link to="/admin/teachers" className="btn btn-small" style={{ marginTop: 10, display: "inline-block" }}>
            Review all applications →
          </Link>
        </div>
      </div>
    </div>
  );
}
