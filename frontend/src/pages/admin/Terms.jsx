import React, { useEffect, useState, useCallback } from "react";
import { useI18n } from "../../i18n/I18nContext";
import { useToast } from "../../context/ToastContext";
import LoadingOverlay from "../../components/LoadingOverlay";
import api from "../../api";

export default function Terms() {
  const { t } = useI18n();
  const { showSuccess, showError } = useToast();
  const [terms, setTerms] = useState([]);
  const [form, setForm] = useState({ term_type: "semester", name: "", start_date: "", end_date: "", is_current: true });
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(() => {
    api.get("/admin/terms").then((res) => setTerms(res.data));
  }, []);

  useEffect(() => { load(); }, [load]);

  const update = (key) => (e) => {
    const value = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setForm({ ...form, [key]: value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await api.post("/admin/terms", form);
      showSuccess(t("upload_success"));
      setForm({ term_type: "semester", name: "", start_date: "", end_date: "", is_current: true });
      load();
    } catch (err) {
      showError(err.response?.data?.error || t("upload_failed"));
    } finally {
      setSubmitting(false);
    }
  };

  const setCurrent = async (term) => {
    await api.put(`/admin/terms/${term.id}`, { is_current: true });
    showSuccess("Updated.");
    load();
  };

  return (
    <div>
      <LoadingOverlay visible={submitting} />
      <form className="card" onSubmit={handleSubmit}>
        <h3>{t("add_term")}</h3>
        <div className="two-col">
          <label>{t("term_type")}
            <select value={form.term_type} onChange={update("term_type")}>
              <option value="semester">{t("semester_plan")}</option>
              <option value="year">{t("year_plan")}</option>
            </select>
          </label>
          <label>{t("term_name")}
            <input required value={form.name} onChange={update("name")} placeholder="e.g. Semester 1 - 2018 E.C." />
          </label>
        </div>
        <div className="two-col">
          <label>{t("start_date")}
            <input required type="date" value={form.start_date} onChange={update("start_date")} />
          </label>
          <label>{t("end_date")}
            <input required type="date" value={form.end_date} onChange={update("end_date")} />
          </label>
        </div>
        <label style={{ flexDirection: "row", alignItems: "center", gap: "8px" }}>
          <input type="checkbox" checked={form.is_current} onChange={update("is_current")} style={{ width: "auto" }} />
          {t("set_current")}
        </label>
        <button className="btn btn-primary" type="submit" disabled={submitting}>{t("save")}</button>
      </form>

      <table className="admin-table">
        <thead><tr><th>{t("term_type")}</th><th>{t("term_name")}</th><th>{t("start_date")}</th><th>{t("end_date")}</th><th>{t("current")}</th><th></th></tr></thead>
        <tbody>
          {terms.map((tm) => (
            <tr key={tm.id}>
              <td>{t(tm.term_type === "year" ? "year_plan" : "semester_plan")}</td>
              <td>{tm.name}</td>
              <td>{new Date(tm.start_date).toLocaleDateString()}</td>
              <td>{new Date(tm.end_date).toLocaleDateString()}</td>
              <td>{tm.is_current ? "✓" : "—"}</td>
              <td>
                {!tm.is_current && (
                  <button className="btn btn-small" onClick={() => setCurrent(tm)}>{t("set_current")}</button>
                )}
              </td>
            </tr>
          ))}
          {terms.length === 0 && <tr><td colSpan={6}>No terms yet.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
