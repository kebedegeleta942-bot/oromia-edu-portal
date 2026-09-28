import React, { useEffect, useState, useCallback } from "react";
import { useI18n } from "../i18n/I18nContext";
import api, { downloadAuthedFile } from "../api";

const TYPES = ["reading", "reference", "practice_exam", "past_exam", "teacher_guide"];

export default function TeacherResources() {
  const { t } = useI18n();
  const [type, setType] = useState("");
  const [materials, setMaterials] = useState([]);
  const [hasAccess, setHasAccess] = useState(true);

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (type) params.set("type", type);
    api.get(`/materials?${params.toString()}`).then((res) => {
      setMaterials(res.data.materials);
      setHasAccess(res.data.has_access);
    });
  }, [type]);

  useEffect(() => { load(); }, [load]);

  const download = (materialId, title) => {
    downloadAuthedFile(`/materials/${materialId}/download`, title);
  };

  return (
    <div className="page">
      <h2>{t("nav_teacher_resources")}</h2>
      {!hasAccess && <div className="alert alert-warning">{t("free_tier_note")}</div>}

      <div className="filters">
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">{t("material_type")}</option>
          {TYPES.map((tp) => <option key={tp} value={tp}>{t(tp)}</option>)}
        </select>
      </div>

      <div className="material-list">
        {materials.map((m) => (
          <div key={m.id} className={`material-card ${m.locked ? "locked" : ""}`}>
            <div className="material-info">
              <h4>{m.title} {m.free && <span className="badge-free">{t("free_badge")}</span>}</h4>
              <p className="muted">{t(m.material_type)} · Grade {m.grade}</p>
              {m.description && <p>{m.description}</p>}
            </div>
            <div className="material-actions">
              {m.locked ? (
                <span className="lock-icon" title={t("locked_resource")}>🔒</span>
              ) : (
                <button className="btn" onClick={() => download(m.id, m.title)}>{t("download_file")}</button>
              )}
            </div>
          </div>
        ))}
        {materials.length === 0 && <p>—</p>}
      </div>
    </div>
  );
}
