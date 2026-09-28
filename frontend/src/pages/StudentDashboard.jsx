import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "../i18n/I18nContext";
import { useAuth } from "../context/AuthContext";
import api from "../api";
import PageHeader from "../components/PageHeader";
import StatCard from "../components/StatCard";
import BarChart from "../components/BarChart";
import { COLORS } from "../components/colors";

const SUBJECT_COLORS = ["#1a7a4c", "#1e7a8c", "#e8b800", "#7a3e8c", "#c0392b", "#0e6ba8"];

export default function StudentDashboard() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const [status, setStatus] = useState(null);
  const [summary, setSummary] = useState(null);
  const [materials, setMaterials] = useState([]);

  useEffect(() => {
    api.get("/subscriptions/status").then((res) => setStatus(res.data));
    api.get("/progress/summary").then((res) => setSummary(res.data));
    api.get("/materials").then((res) => setMaterials(res.data.materials || []));
  }, []);

  const subjectName = (s) => (lang === "om" ? s.name_om : lang === "am" ? s.name_am : s.name_en) || s.name_en;

  const recentMaterials = materials.slice(0, 5);

  return (
    <div className="page">
      <PageHeader
        icon="🎓"
        title={`${t("welcome")}, ${user.full_name}`}
        subtitle={`${t("grade")} ${user.grade || ""} · Keep learning and preparing for your exams.`}
        accent="green"
      />

      <div className="stat-card" style={{ textAlign: "left", marginBottom: 16, borderLeft: `4px solid ${status && status.active ? COLORS.green : COLORS.gold}` }}>
        <h3 style={{ margin: "0 0 8px", color: "var(--primary-dark)" }}>{t("subscription_status")}</h3>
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
        {status && !status.active && status.subscription && status.subscription.status === "rejected" && (
          <>
            <p className="badge badge-rejected">{t("rejected_note")} {status.subscription.admin_note}</p>
            <Link className="btn btn-primary" to="/payment">{t("subscribe_now")}</Link>
          </>
        )}
        {status && !status.active && status.subscription && status.subscription.status === "expired" && (
          <>
            <p className="badge badge-rejected">{t("expired")}</p>
            <Link className="btn btn-primary" to="/payment">{t("subscribe_now")}</Link>
          </>
        )}
        {status && status.active && (
          <p className="badge badge-active">
            {t("active_until")}: {new Date(status.subscription.end_date).toLocaleDateString()}
          </p>
        )}
        <p className="muted" style={{ fontSize: "0.8rem", marginTop: 6 }}>{t("free_tier_note")}</p>
      </div>

      {summary && (
        <div className="stats-grid">
          <StatCard value={summary.subjects.length} label="Subjects Enrolled" accent={COLORS.green} icon="📘" />
          <StatCard value={materials.length} label="Materials Available" accent={COLORS.teal} icon="📚" />
          <StatCard value={summary.completed_count} label={t("completed")} accent={COLORS.green} icon="✅" />
          <StatCard value={summary.in_progress_count} label={t("in_progress")} accent={COLORS.gold} icon="⏳" />
          <StatCard value={summary.avg_score !== null ? `${summary.avg_score}%` : "—"} label="Average Score" accent={COLORS.plum} icon="⭐" />
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
          gap: 16,
          marginTop: 16,
        }}
      >
        <div className="stat-card" style={{ textAlign: "left", borderTop: `3px solid ${COLORS.green}` }}>
          <h3 style={{ margin: "0 0 14px", color: "var(--primary-dark)" }}>My Subjects</h3>
          {!summary || summary.subjects.length === 0 ? (
            <p style={{ color: "var(--muted)" }}>No subjects found for your grade yet.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {summary.subjects.map((s, i) => (
                <div key={s.id}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem", marginBottom: 4 }}>
                    <span>{subjectName(s)}</span>
                    <span style={{ color: "var(--muted)", fontWeight: 600 }}>{s.percent}%</span>
                  </div>
                  <div style={{ background: "#eef2f0", borderRadius: 6, height: 10, overflow: "hidden" }}>
                    <div
                      style={{
                        width: `${s.percent}%`,
                        background: SUBJECT_COLORS[i % SUBJECT_COLORS.length],
                        height: "100%",
                        borderRadius: 6,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="stat-card" style={{ textAlign: "left", borderTop: `3px solid ${COLORS.teal}` }}>
          <h3 style={{ margin: "0 0 14px", color: "var(--primary-dark)" }}>Continue Learning</h3>
          {summary && summary.continue_learning ? (
            <div>
              <p style={{ margin: "0 0 4px", fontWeight: 600 }}>{summary.continue_learning.title}</p>
              <p style={{ margin: "0 0 12px", color: "var(--muted)", fontSize: "0.85rem" }}>
                {lang === "om" ? summary.continue_learning.subject_name_om
                  : lang === "am" ? summary.continue_learning.subject_name_am
                  : summary.continue_learning.subject_name_en}
              </p>
              <Link className="btn btn-primary btn-small" to="/materials">Resume →</Link>
            </div>
          ) : (
            <p style={{ color: "var(--muted)" }}>Start a material to see it here.</p>
          )}
          <Link className="btn btn-small" to="/exams" style={{ marginTop: 10, display: "inline-block" }}>
            Take a Practice Exam →
          </Link>

          <h3 style={{ margin: "20px 0 10px", color: "var(--primary-dark)" }}>Recently Added</h3>
          {recentMaterials.length === 0 ? (
            <p style={{ color: "var(--muted)" }}>No materials yet.</p>
          ) : (
            <ul style={{ listStyle: "none", padding: 0, margin: 0, fontSize: "0.85rem" }}>
              {recentMaterials.map((m) => (
                <li key={m.id} style={{ padding: "6px 0", borderBottom: "1px solid var(--border)" }}>
                  {m.title} <span className="muted">· {t(m.material_type)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {summary && summary.subjects.some((s) => s.total > 0) && (
          <div className="stat-card" style={{ textAlign: "left", borderTop: `3px solid ${COLORS.plum}` }}>
            <h3 style={{ margin: "0 0 14px", color: "var(--primary-dark)" }}>Progress by Subject</h3>
            <BarChart
              rows={summary.subjects.filter((s) => s.total > 0).map((s, i) => ({
                label: subjectName(s),
                value: s.completed,
                color: SUBJECT_COLORS[i % SUBJECT_COLORS.length],
              }))}
            />
          </div>
        )}
      </div>
    </div>
  );
}
