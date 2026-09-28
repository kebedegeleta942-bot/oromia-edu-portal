import React from "react";
import { Routes, Route, Link, useLocation } from "react-router-dom";
import { useI18n } from "../i18n/I18nContext";
import Overview from "./admin/Overview";
import Payments from "./admin/Payments";
import Content from "./admin/Content";
import Students from "./admin/Students";
import Teachers from "./admin/Teachers";
import Submissions from "./admin/Submissions";
import Terms from "./admin/Terms";
import Settings from "./admin/Settings";
import Exams from "./admin/Exams";

export default function AdminDashboard() {
  const { t } = useI18n();
  const location = useLocation();

  const tabs = [
    { path: "/admin", label: t("admin_overview"), exact: true },
    { path: "/admin/payments", label: t("admin_payments") },
    { path: "/admin/teachers", label: t("admin_teachers") },
    { path: "/admin/submissions", label: t("admin_submissions") },
    { path: "/admin/content", label: t("admin_content") },
    { path: "/admin/exams", label: "Exams" },
    { path: "/admin/terms", label: t("admin_terms") },
    { path: "/admin/students", label: t("admin_students") },
    { path: "/admin/settings", label: t("admin_settings") },
  ];

  return (
    <div className="page admin-page">
      <h2>{t("nav_admin")}</h2>
      <div className="admin-tabs">
        {tabs.map((tab) => (
          <Link
            key={tab.path}
            to={tab.path}
            className={location.pathname === tab.path ? "active" : ""}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      <Routes>
        <Route index element={<Overview />} />
        <Route path="payments" element={<Payments />} />
        <Route path="teachers" element={<Teachers />} />
        <Route path="submissions" element={<Submissions />} />
        <Route path="content" element={<Content />} />
        <Route path="exams" element={<Exams />} />
        <Route path="terms" element={<Terms />} />
        <Route path="students" element={<Students />} />
        <Route path="settings" element={<Settings />} />
      </Routes>
    </div>
  );
}
