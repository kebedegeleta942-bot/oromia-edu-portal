import React from "react";
import { Link } from "react-router-dom";
import { useI18n } from "../i18n/I18nContext";
import { useAuth } from "../context/AuthContext";

export default function Home() {
  const { t } = useI18n();
  const { user } = useAuth();

  return (
    <div className="page home-page">
      <div className="hero">
        <h1>{t("home_title")}</h1>
        <p>{t("home_subtitle")}</p>
        {!user && (
          <Link className="btn btn-primary" to="/register">{t("get_started")}</Link>
        )}
        {user && user.role === "student" && (
          <Link className="btn btn-primary" to="/dashboard">{t("nav_dashboard")}</Link>
        )}
        {user && user.role === "admin" && (
          <Link className="btn btn-primary" to="/admin">{t("nav_admin")}</Link>
        )}
      </div>

      <div className="feature-grid">
        <div className="feature-card">
          <h3>{t("nav_materials")}</h3>
          <p>Reading materials and references organized by subject and grade.</p>
        </div>
        <div className="feature-card">
          <h3>{t("nav_exams")}</h3>
          <p>Practice exams and past Ministry exams to prepare with confidence.</p>
        </div>
        <div className="feature-card">
          <h3>{t("nav_ai")}</h3>
          <p>Ask questions and get simple explanations, anytime.</p>
        </div>
        <div className="feature-card">
          <h3>{t("my_progress")}</h3>
          <p>Track what you've studied and what's left, subject by subject.</p>
        </div>
      </div>
    </div>
  );
}
