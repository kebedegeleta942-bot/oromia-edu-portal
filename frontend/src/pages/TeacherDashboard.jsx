import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "../i18n/I18nContext";
import { useAuth } from "../context/AuthContext";
import api from "../api";
import PageHeader from "../components/PageHeader";
import StatCard from "../components/StatCard";
import { COLORS } from "../components/colors";

export default function TeacherDashboard() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [status, setStatus] = useState(null);
  const [submissions, setSubmissions] = useState([]);

  useEffect(() => {
    api.get("/teacher/me").then((res) => setProfile(res.data));
    api.get("/subscriptions/status").then((res) => setStatus(res.data));
  }, []);

  useEffect(() => {
    if (profile && profile.teacher_status === "approved") {
      api.get("/teacher/submissions").then((res) => setSubmissions(res.data));
    }
  }, [profile]);

  if (!profile) return <div className="page">...</div>;

  const approvedCount = submissions.filter((s) => s.status === "approved").length;
  const pendingCount = submissions.filter((s) => s.status === "pending").length;

  return (
    <div className="page">
      <PageHeader
        icon="👩‍🏫"
        title={`${t("welcome")}, ${user.full_name}`}
        subtitle={`${profile.teacher_subject} · ${profile.teacher_grade_group}`}
        accent="green"
      />

      {profile.teacher_status === "pending" && (
        <p className="badge badge-status-pending">{t("teacher_status_pending")}</p>
      )}
      {profile.teacher_status === "rejected" && (
        <p className="badge badge-status-rejected">
          {t("teacher_status_rejected")}{profile.teacher_review_note ? `: ${profile.teacher_review_note}` : ""}
        </p>
      )}

      {profile.teacher_status === "approved" && (
        <>
          <div className="stats-grid">
            <StatCard value={submissions.length} label="Uploaded Resources" accent={COLORS.green} icon="📚" />
            <StatCard value={approvedCount} label="Published" accent={COLORS.green} icon="✅" />
            <StatCard value={pendingCount} label="Pending Review" accent={COLORS.gold} icon="⏳" />
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "2fr 1fr",
              gap: 16,
              marginTop: 16,
            }}
          >
            <div className="stat-card" style={{ textAlign: "left", borderTop: `3px solid ${COLORS.plum}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <h3 style={{ margin: 0, color: "var(--primary-dark)" }}>My Subject Resources</h3>
                <Link to="/teacher/upload" className="btn btn-small btn-primary">+ Submit New</Link>
              </div>
              {submissions.length === 0 ? (
                <p style={{ color: "var(--muted)" }}>You haven't submitted any resources yet.</p>
              ) : (
                <table className="admin-table" style={{ fontSize: "0.85rem" }}>
                  <thead>
                    <tr><th>{t("title")}</th><th>{t("material_type")}</th><th>Status</th><th>Submitted</th></tr>
                  </thead>
                  <tbody>
                    {submissions.slice(0, 8).map((s) => (
                      <tr key={s.id}>
                        <td>{s.title}<br /><span className="muted">{s.subject_name}</span></td>
                        <td>{t(s.material_type)}</td>
                        <td><span className={`badge-status-${s.status}`}>{s.status}</span></td>
                        <td>{new Date(s.submitted_at).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <Link to="/teacher/resources" className="btn btn-small" style={{ marginTop: 10, display: "inline-block" }}>
                View all resources →
              </Link>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div className="stat-card" style={{ textAlign: "left", borderTop: `3px solid ${COLORS.teal}` }}>
                <h3 style={{ margin: "0 0 10px", color: "var(--primary-dark)" }}>{t("subscription_status")}</h3>
                {status === null && <p>...</p>}
                {status && !status.active && !status.subscription && (
                  <>
                    <p>{t("no_subscription")}</p>
                    <Link className="btn btn-primary" to="/payment">{t("subscribe_now")}</Link>
                  </>
                )}
                {status && !status.active && status.subscription && status.subscription.status === "pending" && (
                  <p className="badge badge-pending">{t("pending_review")}</p>
                )}
                {status && status.active && (
                  <p className="badge badge-active">
                    {t("active_until")}: {new Date(status.subscription.end_date).toLocaleDateString()}
                  </p>
                )}
                <p className="muted" style={{ fontSize: "0.8rem" }}>{t("free_tier_note")}</p>
              </div>

              <div className="stat-card" style={{ textAlign: "left", borderTop: `3px solid ${COLORS.gold}` }}>
                <h3 style={{ margin: "0 0 12px", color: "var(--primary-dark)" }}>Quick Links</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <Link className="btn btn-small" to="/teacher/resources">{t("nav_teacher_resources")}</Link>
                  <Link className="btn btn-small" to="/teacher/upload">{t("nav_teacher_upload")}</Link>
                  <Link className="btn btn-small" to="/teacher/tools">{t("nav_teacher_tools")}</Link>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
