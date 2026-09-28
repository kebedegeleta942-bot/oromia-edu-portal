import React, { useEffect, useState, useCallback } from "react";
import { useToast } from "../../context/ToastContext";
import api from "../../api";

export default function Settings() {
  const { showSuccess, showError } = useToast();
  const [settings, setSettings] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [savingKey, setSavingKey] = useState("");

  const load = useCallback(() => {
    api.get("/admin/settings").then((res) => {
      setSettings(res.data);
      const d = {};
      res.data.forEach((s) => { d[s.key] = s.value; });
      setDrafts(d);
    });
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async (key) => {
    if (savingKey) return;
    setSavingKey(key);
    try {
      await api.put(`/admin/settings/${key}`, { value: drafts[key] });
      showSuccess("Saved.");
    } catch (err) {
      showError(err.response?.data?.error || "Please try again.");
    } finally {
      setSavingKey("");
    }
  };

  return (
    <div className="card">
      {settings.map((s) => (
        <label key={s.key}>
          {s.key}
          <div className="setting-row">
            {s.value.length > 60 ? (
              <textarea
                value={drafts[s.key] || ""}
                onChange={(e) => setDrafts({ ...drafts, [s.key]: e.target.value })}
              />
            ) : (
              <input
                value={drafts[s.key] || ""}
                onChange={(e) => setDrafts({ ...drafts, [s.key]: e.target.value })}
                placeholder={
                  s.key === "admin_alert_phone"
                    ? "+2519XXXXXXXX"
                    : s.key === "admin_alert_name"
                    ? "e.g. Ato Kebede"
                    : ""
                }
              />
            )}
            <button className="btn btn-small" onClick={() => save(s.key)} disabled={savingKey === s.key}>
              {savingKey === s.key ? "..." : "Save"}
            </button>
          </div>
        </label>
      ))}
    </div>
  );
}
