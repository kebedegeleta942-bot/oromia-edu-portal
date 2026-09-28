import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useI18n } from "../i18n/I18nContext";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import LoadingOverlay from "../components/LoadingOverlay";

const initialForm = {
  full_name: "", email: "", phone: "", password: "", grade: "5",
  school: "", zone: "", woreda: "", guardian_name: "", guardian_phone: "",
  language_pref: "om",
};

export default function Register() {
  const { t } = useI18n();
  const { register } = useAuth();
  const { showSuccess, showError } = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return; // prevent double submit
    setError("");
    setSubmitting(true);
    try {
      await register(form);
      showSuccess(t("registration_success"));
      navigate("/dashboard");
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
          <span className="active">{t("i_am_student")}</span>
          <Link to="/register-teacher">{t("i_am_teacher")}</Link>
        </div>
        <h2>{t("register_btn")}</h2>
        {error && <div className="alert alert-error">{error}</div>}

        <label>{t("full_name")}
          <input required value={form.full_name} onChange={update("full_name")} />
        </label>
        <label>{t("email")}
          <input required type="email" value={form.email} onChange={update("email")} />
        </label>
        <label>{t("phone")}
          <input value={form.phone} onChange={update("phone")} placeholder="09XXXXXXXX" />
        </label>
        <label>{t("password")}
          <input required type="password" minLength={8} value={form.password} onChange={update("password")} />
        </label>
        <label>{t("grade")}
          <select value={form.grade} onChange={update("grade")}>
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
        <label>{t("school")}
          <input value={form.school} onChange={update("school")} />
        </label>
        <div className="two-col">
          <label>{t("zone")}
            <input value={form.zone} onChange={update("zone")} />
          </label>
          <label>{t("woreda")}
            <input value={form.woreda} onChange={update("woreda")} />
          </label>
        </div>
        <div className="two-col">
          <label>{t("guardian_name")}
            <input value={form.guardian_name} onChange={update("guardian_name")} />
          </label>
          <label>{t("guardian_phone")}
            <input value={form.guardian_phone} onChange={update("guardian_phone")} />
          </label>
        </div>
        <label>{t("language_pref")}
          <select value={form.language_pref} onChange={update("language_pref")}>
            <option value="om">Afaan Oromoo</option>
            <option value="am">አማርኛ</option>
            <option value="en">English</option>
          </select>
        </label>

        <button className="btn btn-primary" type="submit" disabled={submitting}>
          {t("register_btn")}
        </button>
        <p>{t("already_have_account")} <Link to="/login">{t("login_btn")}</Link></p>
      </form>
    </div>
  );
}
