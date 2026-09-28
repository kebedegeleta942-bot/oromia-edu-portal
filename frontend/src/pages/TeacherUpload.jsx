import React, { useEffect, useState, useCallback } from "react";
import { useI18n } from "../i18n/I18nContext";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import LoadingOverlay from "../components/LoadingOverlay";
import api from "../api";

const TYPES = ["reading", "reference", "practice_exam", "past_exam", "teacher_guide"];

export default function TeacherUpload() {
  const { t } = useI18n();
  const { user } = useAuth();
  const { showSuccess, showError } = useToast();

  const [subjects, setSubjects] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [form, setForm] = useState({
    subject_id: "", grade: "7", title: "", description: "",
    material_type: "practice_exam", language: "om",
  });
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const grades = user.teacher_grade_group === "5-6" ? [5, 6] : [7, 8];

  const loadSubjects = useCallback((grade) => {
    api.get(`/subjects?grade=${grade}`).then((res) => {
      const filtered = res.data.filter((s) => s.name_en === user.teacher_subject);
      setSubjects(filtered);
      if (filtered.length > 0) setForm((f) => ({ ...f, subject_id: filtered[0].id }));
    });
  }, [user.teacher_subject]);

  const loadSubmissions = useCallback(() => {
    api.get("/teacher/submissions").then((res) => setSubmissions(res.data));
  }, []);

  useEffect(() => { loadSubjects(form.grade); }, [form.grade, loadSubjects]);
  useEffect(() => { loadSubmissions(); }, [loadSubmissions]);

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError("");
    if (!file) {
      const msg = "Please attach a file.";
      setError(msg); showError(msg);
      return;
    }
    if (!form.subject_id) {
      const msg = "No subject available for this grade.";
      setError(msg); showError(msg);
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      Object.entries(form).forEach(([k, v]) => formData.append(k, v));
      formData.append("file", file);
      await api.post("/teacher/submissions", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      showSuccess(t("upload_success"));
      setForm({ ...form, title: "", description: "" });
      setFile(null);
      loadSubmissions();
    } catch (err) {
      const msg = err.response?.data?.error || t("upload_failed");
      setError(msg);
      showError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page">
      <LoadingOverlay visible={submitting} />
      <h2>{t("submit_resource")}</h2>

      <form className="card" onSubmit={handleSubmit}>
        {error && <div className="alert alert-error">{error}</div>}
        <div className="two-col">
          <label>{t("grade")}
            <select value={form.grade} onChange={update("grade")}>
              {grades.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </label>
          <label>{t("subject")}
            <input value={user.teacher_subject} disabled />
          </label>
        </div>
        <label>{t("title")}
          <input required value={form.title} onChange={update("title")}
                 placeholder="e.g. English Grade 7 Final Exam - Semester 1" />
        </label>
        <label>{t("description")}
          <textarea value={form.description} onChange={update("description")} />
        </label>
        <div className="two-col">
          <label>{t("material_type")}
            <select value={form.material_type} onChange={update("material_type")}>
              {TYPES.map((tp) => <option key={tp} value={tp}>{t(tp)}</option>)}
            </select>
          </label>
          <label>{t("language_pref")}
            <select value={form.language} onChange={update("language")}>
              <option value="om">Afaan Oromoo</option>
              <option value="am">አማርኛ</option>
              <option value="en">English</option>
            </select>
          </label>
        </div>
        <label>{t("upload_file")}
          <input type="file" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" onChange={(e) => setFile(e.target.files[0])} required />
        </label>
        <button className="btn btn-primary" type="submit" disabled={submitting}>{t("save")}</button>
      </form>

      <h3>{t("my_submissions")}</h3>
      <table className="admin-table">
        <thead><tr><th>{t("title")}</th><th>{t("material_type")}</th><th>{t("grade")}</th><th>{t("submission_status")}</th></tr></thead>
        <tbody>
          {submissions.map((s) => (
            <tr key={s.id}>
              <td>{s.title}</td>
              <td>{t(s.material_type)}</td>
              <td>{s.grade}</td>
              <td><span className={`badge-status-${s.status}`}>{s.status}</span></td>
            </tr>
          ))}
          {submissions.length === 0 && <tr><td colSpan={4}>—</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
