import React, { useEffect, useState, useCallback } from "react";
import { useI18n } from "../../i18n/I18nContext";
import api, { openAuthedFile } from "../../api";
import PageHeader from "../../components/PageHeader";

export default function Submissions() {
  const { t } = useI18n();
  const [statusFilter, setStatusFilter] = useState("pending");
  const [submissions, setSubmissions] = useState([]);
  const [terms, setTerms] = useState([]);
  const [drafts, setDrafts] = useState({});

  const load = useCallback(() => {
    api.get(`/admin/submissions?status=${statusFilter}`).then((res) => setSubmissions(res.data));
    api.get("/admin/terms").then((res) => setTerms(res.data));
  }, [statusFilter]);

  useEffect(() => { load(); }, [load]);

  const draftFor = (id) => drafts[id] || { audience: "both", is_free: false, term_id: "" };
  const updateDraft = (id, key, value) => {
    setDrafts({ ...drafts, [id]: { ...draftFor(id), [key]: value } });
  };

  const approve = async (id) => {
    const d = draftFor(id);
    await api.post(`/admin/submissions/${id}/approve`, {
      audience: d.audience,
      is_free: d.is_free,
      term_id: d.term_id || null,
    });
    load();
  };
  const reject = async (id) => {
    await api.post(`/admin/submissions/${id}/reject`, { note: "Could not be published as submitted." });
    load();
  };
  const viewFile = (id) => openAuthedFile(`/admin/submissions/${id}/file`);

  return (
    <div>
      <PageHeader
        icon="📥"
        title="Resource Submissions"
        subtitle="Review materials teachers submitted before they go live for students."
        accent="plum"
      />
      <div className="filters">
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      <table className="admin-table">
        <thead>
          <tr>
            <th>{t("title")}</th><th>Teacher</th><th>{t("subject")}</th><th>{t("grade")}</th>
            <th>Status</th><th>File</th><th>{t("audience")}</th><th>{t("free_for_all")}</th><th>Term</th><th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {submissions.map((s) => (
            <tr key={s.id}>
              <td>{s.title}<br /><span className="muted">{t(s.material_type)}</span></td>
              <td>{s.teacher_name}</td>
              <td>{s.subject_name}</td>
              <td>{s.grade}</td>
              <td><span className={`badge-status-${statusFilter}`}>{statusFilter}</span></td>
              <td><button className="btn btn-small" onClick={() => viewFile(s.id)}>View</button></td>
              <td>
                {statusFilter === "pending" ? (
                  <select value={draftFor(s.id).audience} onChange={(e) => updateDraft(s.id, "audience", e.target.value)}>
                    <option value="student">{t("audience_student")}</option>
                    <option value="teacher">{t("audience_teacher")}</option>
                    <option value="both">{t("audience_both")}</option>
                  </select>
                ) : "—"}
              </td>
              <td>
                {statusFilter === "pending" ? (
                  <input
                    type="checkbox"
                    checked={draftFor(s.id).is_free}
                    onChange={(e) => updateDraft(s.id, "is_free", e.target.checked)}
                  />
                ) : "—"}
              </td>
              <td>
                {statusFilter === "pending" ? (
                  <select value={draftFor(s.id).term_id} onChange={(e) => updateDraft(s.id, "term_id", e.target.value)}>
                    <option value="">—</option>
                    {terms.map((tm) => <option key={tm.id} value={tm.id}>{tm.name}</option>)}
                  </select>
                ) : "—"}
              </td>
              <td>
                {statusFilter === "pending" && (
                  <>
                    <button className="btn btn-small btn-success" onClick={() => approve(s.id)}>{t("approve")}</button>
                    <button className="btn btn-small btn-danger" onClick={() => reject(s.id)}>{t("reject")}</button>
                  </>
                )}
              </td>
            </tr>
          ))}
          {submissions.length === 0 && <tr><td colSpan={10}>No records.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
