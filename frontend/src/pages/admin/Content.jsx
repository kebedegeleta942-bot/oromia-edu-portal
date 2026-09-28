import React, { useEffect, useState, useCallback } from "react";
import { useI18n } from "../../i18n/I18nContext";
import { useToast } from "../../context/ToastContext";
import LoadingOverlay from "../../components/LoadingOverlay";
import api from "../../api";

const TYPES = ["reading", "reference", "practice_exam", "past_exam", "teacher_guide"];

export default function Content() {
  const { t } = useI18n();
  const { showSuccess, showError } = useToast();
  const [materials, setMaterials] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [terms, setTerms] = useState([]);
  const [grade, setGrade] = useState("7");
  const [form, setForm] = useState({
    subject_id: "", title: "", description: "", material_type: "reading",
    language: "om", audience: "student", is_free: true, term_id: "",
  });
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadSubjects = useCallback((g) => {
    api.get(`/subjects?grade=${g}`).then((res) => setSubjects(res.data));
  }, []);

  const loadMaterials = useCallback(() => {
    api.get("/admin/materials").then((res) => setMaterials(res.data));
  }, []);

  const loadTerms = useCallback(() => {
    api.get("/admin/terms").then((res) => setTerms(res.data));
  }, []);

  useEffect(() => { loadSubjects(grade); }, [grade, loadSubjects]);
  useEffect(() => { loadMaterials(); loadTerms(); }, [loadMaterials, loadTerms]);

  const update = (key) => (e) => {
    const value = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setForm({ ...form, [key]: value });
  };

  const handleTypeChange = (e) => {
    const material_type = e.target.value;
    // Reading materials default to free; keep it editable either way.
    setForm({ ...form, material_type, is_free: material_type === "reading" ? true : form.is_free });
  };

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
      const msg = "Please choose a subject.";
      setError(msg); showError(msg);
      return;
    }

    const formData = new FormData();
    Object.entries(form).forEach(([k, v]) => formData.append(k, v));
    formData.append("grade", grade);
    formData.append("file", file);

    setSubmitting(true);
    try {
      await api.post("/admin/materials", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      showSuccess(t("upload_success"));
      setForm({ subject_id: "", title: "", description: "", material_type: "reading",
                language: "om", audience: "student", is_free: true, term_id: "" });
      setFile(null);
      loadMaterials();
    } catch (err) {
      const msg = err.response?.data?.error || t("upload_failed");
      setError(msg);
      showError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (id) => {
    if (!confirm("Delete this material?")) return;
    await api.delete(`/admin/materials/${id}`);
    showSuccess("Deleted.");
    loadMaterials();
  };

  return (
    <div>
      <LoadingOverlay visible={submitting} />
      <form className="card" onSubmit={handleSubmit}>
        <h3>{t("add_material")}</h3>
        {error && <div className="alert alert-error">{error}</div>}
        <div className="two-col">
          <label>{t("grade")}
            <select value={grade} onChange={(e) => setGrade(e.target.value)}>
              <optgroup label={t("grade_group_5_6")}>
                <option value="5">5</option>
                <option value="6">6</option>
              </optgroup>
              <optgroup label={t("grade_group_7_8")}>
                <option value="7">7</option>
                <option value="8">8</option>
              </optgroup>
            </select>
          </label>
          <label>{t("subject")}
            <select value={form.subject_id} onChange={update("subject_id")} required>
              <option value="">—</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name_en}</option>)}
            </select>
          </label>
        </div>
        <label>{t("title")}
          <input required value={form.title} onChange={update("title")} />
        </label>
        <label>{t("description")}
          <textarea value={form.description} onChange={update("description")} />
        </label>
        <div className="two-col">
          <label>{t("material_type")}
            <select value={form.material_type} onChange={handleTypeChange}>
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
        <div className="two-col">
          <label>{t("audience")}
            <select value={form.audience} onChange={update("audience")}>
              <option value="student">{t("audience_student")}</option>
              <option value="teacher">{t("audience_teacher")}</option>
              <option value="both">{t("audience_both")}</option>
            </select>
          </label>
          <label>Term
            <select value={form.term_id} onChange={update("term_id")}>
              <option value="">—</option>
              {terms.map((tm) => <option key={tm.id} value={tm.id}>{tm.name}</option>)}
            </select>
          </label>
        </div>
        <label style={{ flexDirection: "row", alignItems: "center", gap: "8px" }}>
          <input type="checkbox" checked={form.is_free} onChange={update("is_free")} style={{ width: "auto" }} />
          {t("free_for_all")}
        </label>
        <label>{t("upload_file")}
          <input type="file" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" onChange={(e) => setFile(e.target.files[0])} required />
        </label>
        <button className="btn btn-primary" type="submit" disabled={submitting}>{t("save")}</button>
      </form>

      <table className="admin-table">
        <thead><tr><th>{t("title")}</th><th>{t("subject")}</th><th>{t("grade")}</th><th>{t("material_type")}</th><th>{t("free_badge")}</th><th></th></tr></thead>
        <tbody>
          {materials.map((m) => (
            <tr key={m.id}>
              <td>{m.title}</td>
              <td>{m.subject_name}</td>
              <td>{m.grade}</td>
              <td>{t(m.material_type)}</td>
              <td>{m.is_free ? "✓" : "—"}</td>
              <td><button className="btn btn-small btn-danger" onClick={() => remove(m.id)}>Delete</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
