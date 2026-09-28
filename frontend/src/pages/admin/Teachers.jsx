import React, { useEffect, useState, useCallback } from "react";
import { useI18n } from "../../i18n/I18nContext";
import api, { openAuthedFile } from "../../api";
import PageHeader from "../../components/PageHeader";

export default function Teachers() {
  const { t } = useI18n();
  const [statusFilter, setStatusFilter] = useState("pending");
  const [teachers, setTeachers] = useState([]);
  const [noteDrafts, setNoteDrafts] = useState({});

  const load = useCallback(() => {
    api.get(`/admin/teachers?status=${statusFilter}`).then((res) => setTeachers(res.data));
  }, [statusFilter]);

  useEffect(() => { load(); }, [load]);

  const approve = async (id) => {
    await api.post(`/admin/teachers/${id}/approve`, { note: noteDrafts[id] || "" });
    load();
  };
  const reject = async (id) => {
    await api.post(`/admin/teachers/${id}/reject`, { note: noteDrafts[id] || "Application could not be verified." });
    load();
  };
  const viewId = (id) => openAuthedFile(`/admin/teachers/${id}/id-document`);

  return (
    <div>
      <PageHeader
        icon="👩‍🏫"
        title="Teacher Applications"
        subtitle="Review teacher registrations and verify their school ID before approving."
        accent="green"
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
          <tr><th>Name</th><th>{t("teacher_subject")}</th><th>{t("teacher_grade_group")}</th>
              <th>Status</th><th>{t("view_id")}</th><th>Note</th><th>Actions</th></tr>
        </thead>
        <tbody>
          {teachers.map((tch) => (
            <tr key={tch.id}>
              <td>{tch.full_name}<br /><span className="muted">{tch.email} · {tch.phone}</span></td>
              <td>{tch.teacher_subject}</td>
              <td>{tch.teacher_grade_group}</td>
              <td><span className={`badge-status-${statusFilter}`}>{statusFilter}</span></td>
              <td><button className="btn btn-small" onClick={() => viewId(tch.id)}>{t("view_id")}</button></td>
              <td>
                {statusFilter === "pending" ? (
                  <input
                    placeholder="Note (optional)"
                    value={noteDrafts[tch.id] || ""}
                    onChange={(e) => setNoteDrafts({ ...noteDrafts, [tch.id]: e.target.value })}
                  />
                ) : (tch.teacher_review_note || "—")}
              </td>
              <td>
                {statusFilter === "pending" && (
                  <>
                    <button className="btn btn-small btn-success" onClick={() => approve(tch.id)}>{t("approve")}</button>
                    <button className="btn btn-small btn-danger" onClick={() => reject(tch.id)}>{t("reject")}</button>
                  </>
                )}
              </td>
            </tr>
          ))}
          {teachers.length === 0 && <tr><td colSpan={7}>No records.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
