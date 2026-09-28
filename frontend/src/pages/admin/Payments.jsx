import React, { useEffect, useState, useCallback } from "react";
import { useI18n } from "../../i18n/I18nContext";
import api, { openAuthedFile } from "../../api";
import PageHeader from "../../components/PageHeader";

export default function Payments() {
  const { t } = useI18n();
  const [statusFilter, setStatusFilter] = useState("pending");
  const [payments, setPayments] = useState([]);
  const [noteDrafts, setNoteDrafts] = useState({});

  const load = useCallback(() => {
    api.get(`/admin/payments?status=${statusFilter}`).then((res) => setPayments(res.data));
  }, [statusFilter]);

  useEffect(() => { load(); }, [load]);

  const approve = async (id) => {
    await api.post(`/admin/payments/${id}/approve`, { note: noteDrafts[id] || "" });
    load();
  };

  const reject = async (id) => {
    await api.post(`/admin/payments/${id}/reject`, { note: noteDrafts[id] || "Payment could not be verified." });
    load();
  };

  const viewProof = (id) => {
    openAuthedFile(`/admin/payments/${id}/proof`);
  };

  return (
    <div>
      <PageHeader
        icon="💳"
        title="Payment Review"
        subtitle="Approve or reject subscription payments submitted by students and teachers."
        accent="gold"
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
            <th>Student</th><th>Grade</th><th>Plan</th><th>Amount</th>
            <th>Status</th><th>Submitted</th><th>Proof</th><th>Note</th><th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {payments.map((p) => (
            <tr key={p.id}>
              <td>{p.full_name}<br /><span className="muted">{p.email}</span></td>
              <td>{p.grade}</td>
              <td>{t(p.plan_type === "year" ? "year_plan" : "semester_plan")}</td>
              <td>{p.amount}</td>
              <td><span className={`badge-status-${statusFilter}`}>{statusFilter}</span></td>
              <td>{new Date(p.submitted_at).toLocaleDateString()}</td>
              <td><button className="btn btn-small" onClick={() => viewProof(p.id)}>View</button></td>
              <td>
                {statusFilter === "pending" ? (
                  <input
                    placeholder="Note (optional)"
                    value={noteDrafts[p.id] || ""}
                    onChange={(e) => setNoteDrafts({ ...noteDrafts, [p.id]: e.target.value })}
                  />
                ) : (p.admin_note || "—")}
              </td>
              <td>
                {statusFilter === "pending" && (
                  <>
                    <button className="btn btn-small btn-success" onClick={() => approve(p.id)}>{t("approve")}</button>
                    <button className="btn btn-small btn-danger" onClick={() => reject(p.id)}>{t("reject")}</button>
                  </>
                )}
              </td>
            </tr>
          ))}
          {payments.length === 0 && (
            <tr><td colSpan={9}>No records.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
