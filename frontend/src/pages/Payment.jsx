import React, { useEffect, useState } from "react";
import { useI18n } from "../i18n/I18nContext";
import { useToast } from "../context/ToastContext";
import LoadingOverlay from "../components/LoadingOverlay";
import api from "../api";

export default function Payment() {
  const { t, lang } = useI18n();
  const { showSuccess, showError } = useToast();
  const [pricing, setPricing] = useState(null);
  const [plan, setPlan] = useState("semester");
  const [file, setFile] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.get("/subscriptions/pricing").then((res) => setPricing(res.data));
  }, []);

  const instructions = pricing ? pricing[`payment_instructions_${lang}`] || pricing.payment_instructions_en : "";
  const currentTerm = pricing && pricing.current_terms
    ? pricing.current_terms.find((tm) => tm.term_type === plan)
    : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError(""); setMessage("");
    if (!file) {
      const msg = "Please attach your payment proof.";
      setError(msg); showError(msg);
      return;
    }

    const formData = new FormData();
    formData.append("plan_type", plan);
    formData.append("proof", file);

    setSubmitting(true);
    try {
      await api.post("/subscriptions", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setMessage(t("pending_review"));
      showSuccess(t("upload_success"));
    } catch (err) {
      const msg = err.response?.data?.error || t("upload_failed");
      setError(msg);
      showError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!pricing) return <div className="page">...</div>;

  return (
    <div className="page">
      <LoadingOverlay visible={submitting} />
      <h2>{t("choose_plan")}</h2>
      <p className="muted">{t("free_tier_note")}</p>

      <div className="plan-options">
        <label className={`plan-card ${plan === "semester" ? "selected" : ""}`}>
          <input type="radio" name="plan" checked={plan === "semester"} onChange={() => setPlan("semester")} />
          <h3>{t("semester_plan")}</h3>
          <p className="price">{pricing.semester_price} {pricing.currency}</p>
        </label>
        <label className={`plan-card ${plan === "year" ? "selected" : ""}`}>
          <input type="radio" name="plan" checked={plan === "year"} onChange={() => setPlan("year")} />
          <h3>{t("year_plan")}</h3>
          <p className="price">{pricing.year_price} {pricing.currency}</p>
        </label>
      </div>

      {currentTerm && (
        <div className="card">
          <p><strong>{currentTerm.name}</strong>: {new Date(currentTerm.start_date).toLocaleDateString()} – {new Date(currentTerm.end_date).toLocaleDateString()}</p>
        </div>
      )}

      <div className="card">
        <h3>{t("payment_instructions")}</h3>
        <p>{instructions}</p>
      </div>

      <form className="card" onSubmit={handleSubmit}>
        {error && <div className="alert alert-error">{error}</div>}
        {message && <div className="alert alert-success">{message}</div>}
        <label>{t("upload_proof")}
          <input
            type="file"
            accept=".jpg,.jpeg,.png,.pdf,.webp"
            onChange={(e) => setFile(e.target.files[0])}
            required
          />
        </label>
        <button className="btn btn-primary" type="submit" disabled={submitting}>
          {t("submit_payment")}
        </button>
      </form>
    </div>
  );
}
