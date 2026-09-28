import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useI18n } from "../i18n/I18nContext";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import LoadingOverlay from "../components/LoadingOverlay";
import api from "../api";

export default function RegisterTeacher() {
  const { t, lang } = useI18n();
  const { registerTeacher } = useAuth();
  const { showSuccess, showError } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: "", email: "", phone: "", password: "",
    teacher_grade_group: "7-8", teacher_subject: "", language_pref: "om",
  });
  const [idFile, setIdFile] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.get(`/public/subjects?grade_group=${form.teacher_grade_group}`).then((res) => {
      setSubjects(res.data);
      if (res.data.length > 0) {
        setForm((f) => ({ ...f, teacher_subject: res.data[0].name_en }));
      }
    });
  }, [form.teacher_grade_group]);

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const subjectLabel = (s) => (lang === "om" ? s.name_om : lang === "am" ? s.name_am : s.name_en) || s.name_en;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError("");
    if (!idFile) {
      const msg = "Please upload your school ID.";
      setError(msg);
      showError(msg);
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      Object.entries(form).forEach(([k, v]) => formData.append(k, v));
      formData.append("id_document", idFile);
      await registerTeacher(formData);
      showSuccess(t("registration_success"));
      navigate("/teacher");
    } catch (err) {
      const msg = err.response?.data?.error || t("registration_failed");
      setError(msg);
      showError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page auth-page">
      <LoadingOverlay visible={submitting} />
      <form className="card auth-form" onSubmit={handleSubmit}>
        <div className="role-toggle">
          <Link to="/register">{t("i_am_student")}</Link>
          <span className="active">{t("i_am_teacher")}</span>
        </div>
        <h2>{t("teacher_register_btn")}</h2>
        {error && <div className="alert alert-error">{error}</div>}

        <label>{t("full_name")}
          <input required value={form.full_name} onChange={update("full_name")} />
        </label>
        <label>{t("email")}
          <input required type="email" value={form.email} onChange={update("email")} />
        </label>
        <label>{t("phone")}
          <input required value={form.phone} onChange={update("phone")} placeholder="09XXXXXXXX" />
        </label>
        <label>{t("password")}
          <input required type="password" minLength={8} value={form.password} onChange={update("password")} />
        </label>
        <label>{t("teacher_grade_group")}
          <select value={form.teacher_grade_group} onChange={update("teacher_grade_group")}>
            <option value="5-6">{t("grade_group_5_6")}</option>
            <option value="7-8">{t("grade_group_7_8")}</option>
          </select>
        </label>
        <label>{t("teacher_subject")}
          <select value={form.teacher_subject} onChange={update("teacher_subject")} required>
            {subjects.map((s) => (
              <option key={s.name_en} value={s.name_en}>{subjectLabel(s)}</option>
            ))}
          </select>
        </label>
        <label>{t("id_document")}
          <input
            type="file"
            accept=".jpg,.jpeg,.png,.pdf,.webp"
            onChange={(e) => setIdFile(e.target.files[0])}
            required
          />
        </label>
        <label>{t("language_pref")}
          <select value={form.language_pref} onChange={update("language_pref")}>
            <option value="om">Afaan Oromoo</option>
            <option value="am">አማርኛ</option>
            <option value="en">English</option>
          </select>
        </label>

        <button className="btn btn-primary" type="submit" disabled={submitting}>
          {t("teacher_register_btn")}
        </button>
        <p>{t("already_have_account")} <Link to="/login">{t("login_btn")}</Link></p>
      </form>
    </div>
  );
}
