import React, { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "../i18n/I18nContext";
import { useAuth } from "../context/AuthContext";
import api, { downloadAuthedFile } from "../api";

const TYPES = ["reading", "reference", "practice_exam", "past_exam"];

export default function Materials() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const [subjects, setSubjects] = useState([]);
  const [subjectId, setSubjectId] = useState("");
  const [type, setType] = useState("");
  const [materials, setMaterials] = useState([]);
  const [hasAccess, setHasAccess] = useState(true);
  const [progressMap, setProgressMap] = useState({});

  useEffect(() => {
    api.get(`/subjects?grade=${user.grade}`).then((res) => setSubjects(res.data));
    api.get("/progress").then((res) => {
      const map = {};
      res.data.forEach((p) => { map[p.material_id] = p.status; });
      setProgressMap(map);
    });
  }, [user.grade]);

  const loadMaterials = useCallback(() => {
    const params = new URLSearchParams({ grade: user.grade });
    if (subjectId) params.set("subject_id", subjectId);
    if (type) params.set("type", type);
    api.get(`/materials?${params.toString()}`).then((res) => {
      setMaterials(res.data.materials);
      setHasAccess(res.data.has_access);
    });
  }, [subjectId, type, user.grade]);

  useEffect(() => { loadMaterials(); }, [loadMaterials]);

  const subjectName = (s) => (lang === "om" ? s.name_om : lang === "am" ? s.name_am : s.name_en) || s.name_en;

  const markStatus = async (materialId, status) => {
    await api.post("/progress", { material_id: materialId, status });
    setProgressMap({ ...progressMap, [materialId]: status });
  };

  const download = (materialId, title) => {
    downloadAuthedFile(`/materials/${materialId}/download`, title);
  };

  return (
    <div className="page">
      <h2>{t("nav_materials")}</h2>

      {!hasAccess && (
        <div className="alert alert-warning">
          {t("free_tier_note")} <Link to="/payment">{t("subscribe_now")}</Link>
        </div>
      )}

      <div className="filters">
        <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
          <option value="">{t("subject")}</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>{subjectName(s)}</option>
          ))}
        </select>
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">{t("material_type")}</option>
          {TYPES.map((tp) => (
            <option key={tp} value={tp}>{t(tp)}</option>
          ))}
        </select>
      </div>

      <div className="material-list">
        {materials.map((m) => (
          <div key={m.id} className={`material-card ${m.locked ? "locked" : ""}`}>
            <div className="material-info">
              <h4>{m.title} {m.free && <span className="badge-free">{t("free_badge")}</span>}</h4>
              <p className="muted">{t(m.material_type)} · {subjectName({ name_en: m.subject_name_en, name_om: m.subject_name_om, name_am: m.subject_name_am })}</p>
              {m.description && <p>{m.description}</p>}
            </div>
            <div className="material-actions">
              {m.locked ? (
                <span className="lock-icon" title={t("locked_resource")}>🔒</span>
              ) : (
                <>
                  <button className="btn" onClick={() => download(m.id, m.title)}>{t("download_file")}</button>
                  <select
                    value={progressMap[m.id] || "not_started"}
                    onChange={(e) => markStatus(m.id, e.target.value)}
                  >
                    <option value="not_started">{t("not_started")}</option>
                    <option value="in_progress">{t("in_progress")}</option>
                    <option value="completed">{t("completed")}</option>
                  </select>
                </>
              )}
            </div>
          </div>
        ))}
        {materials.length === 0 && <p>—</p>}
      </div>
    </div>
  );
}
