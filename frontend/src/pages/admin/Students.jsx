import React, { useEffect, useState, useCallback } from "react";
import api from "../../api";

export default function Students() {
  const [students, setStudents] = useState([]);

  const load = useCallback(() => {
    api.get("/admin/students").then((res) => setStudents(res.data));
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggle = async (id) => {
    await api.post(`/admin/students/${id}/toggle-active`);
    load();
  };

  return (
    <table className="admin-table">
      <thead>
        <tr><th>Name</th><th>Email</th><th>Grade</th><th>School</th><th>Zone/Woreda</th><th>Status</th><th></th></tr>
      </thead>
      <tbody>
        {students.map((s) => (
          <tr key={s.id}>
            <td>{s.full_name}</td>
            <td>{s.email}</td>
            <td>{s.grade}</td>
            <td>{s.school || "—"}</td>
            <td>{[s.zone, s.woreda].filter(Boolean).join(" / ") || "—"}</td>
            <td>{s.is_active ? "Active" : "Deactivated"}</td>
            <td>
              <button className="btn btn-small" onClick={() => toggle(s.id)}>
                {s.is_active ? "Deactivate" : "Activate"}
              </button>
            </td>
          </tr>
        ))}
        {students.length === 0 && <tr><td colSpan={7}>No students yet.</td></tr>}
      </tbody>
    </table>
  );
}
