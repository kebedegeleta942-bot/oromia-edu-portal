import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useI18n } from "../i18n/I18nContext";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import LoadingOverlay from "../components/LoadingOverlay";

export default function Login() {
  const { t } = useI18n();
  const { login } = useAuth();
  const { showError } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError("");
    setSubmitting(true);
    try {
      const user = await login(email, password);
      if (user.role === "admin") navigate("/admin");
      else if (user.role === "teacher") navigate("/teacher");
      else navigate("/dashboard");
    } catch (err) {
      const msg = err.response?.data?.error || "Login failed. Please try again.";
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
        <h2>{t("login_btn")}</h2>
        {error && <div className="alert alert-error">{error}</div>}

        <label>{t("email")}
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>{t("password")}
          <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>

        <button className="btn btn-primary" type="submit" disabled={submitting}>
          {t("login_btn")}
        </button>
        <p>{t("no_account")} <Link to="/register">{t("register_btn")}</Link> · <Link to="/register-teacher">{t("i_am_teacher")}</Link></p>
      </form>
    </div>
  );
}
