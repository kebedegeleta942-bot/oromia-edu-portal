import React, { useEffect, useState, useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "../i18n/I18nContext";
import { useAuth } from "../context/AuthContext";
import api from "../api";

const TYPES = ["practice", "past_exam", "mock"];

export default function Exams() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const [subjects, setSubjects] = useState([]);
  const [subjectId, setSubjectId] = useState("");
  const [examType, setExamType] = useState("");
  const [year, setYear] = useState("");
  const [exams, setExams] = useState([]);
  const [hasAccess, setHasAccess] = useState(true);

  useEffect(() => {
    api.get(`/subjects?grade=${user.grade}`).then((res) => setSubjects(res.data));
  }, [user.grade]);

  const loadExams = useCallback(() => {
    const params = new URLSearchParams({ grade: user.grade });
    if (subjectId) params.set("subject_id", subjectId);
    if (examType) params.set("exam_type", examType);
    api.get(`/exams?${params.toString()}`).then((res) => {
      setExams(res.data.exams);
      setHasAccess(res.data.has_access);
    });
  }, [subjectId, examType, user.grade]);

  useEffect(() => { loadExams(); }, [loadExams]);

  // Reset the year filter whenever the underlying exam set changes (e.g.
  // switching subject/type) so it never silently hides everything.
  useEffect(() => { setYear(""); }, [subjectId, examType]);

  const availableYears = useMemo(
    () => [...new Set(exams.map((e) => e.year).filter(Boolean))].sort((a, b) => b - a),
    [exams]
  );
  const visibleExams = year ? exams.filter((e) => String(e.year) === year) : exams;

  const subjectName = (e) => (lang === "om" ? e.subject_name_om : lang === "am" ? e.subject_name_am : e.subject_name_en) || e.subject_name_en;

  return (
    <div className="page">
      <h2>Practice &amp; Ministry Exams</h2>

      {!hasAccess && (
        <div className="alert alert-warning">
          {t("free_tier_note")} <Link to="/payment">{t("subscribe_now")}</Link>
        </div>
      )}

      <div className="filters">
        <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
          <option value="">{t("subject")}</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>{lang === "om" ? s.name_om : lang === "am" ? s.name_am : s.name_en}</option>
          ))}
        </select>
        <select value={examType} onChange={(e) => setExamType(e.target.value)}>
          <option value="">Type</option>
          {TYPES.map((tp) => <option key={tp} value={tp}>{t(tp)}</option>)}
        </select>
        {availableYears.length > 0 && (
          <select value={year} onChange={(e) => setYear(e.target.value)}>
            <option value="">Year</option>
            {availableYears.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        )}
      </div>

      <div className="material-list">
        {visibleExams.map((ex) => (
          <div key={ex.id} className={`material-card ${ex.locked ? "locked" : ""}`}>
            <div className="material-info">
              <h4>{ex.title} {ex.is_free && <span className="badge-free">{t("free_badge")}</span>}</h4>
              <p className="muted">
                {t(ex.exam_type)} · Grade {ex.grade}{ex.year ? ` · ${ex.year}` : ""} · {subjectName(ex)} · {ex.question_count} questions
              </p>
            </div>
            <div className="material-actions">
              {ex.locked ? (
                <span className="lock-icon" title={t("locked_resource")}>🔒</span>
              ) : (
                <Link className="btn btn-primary" to={`/exams/${ex.id}/play`}>Start Exam</Link>
              )}
            </div>
          </div>
        ))}
        {visibleExams.length === 0 && <p>No exams available yet for this filter.</p>}
      </div>
    </div>
  );
}
