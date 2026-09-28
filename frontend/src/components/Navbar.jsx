import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useI18n } from "../i18n/I18nContext";
import { useAuth } from "../context/AuthContext";
import LanguageSwitcher from "./LanguageSwitcher";
import oromiaLogo from "../assets/oromia-logo.jpg";

export default function Navbar() {
  const { t } = useI18n();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <nav className="navbar">
      <Link to="/" className="brand">
        <img src={oromiaLogo} alt="Oromia Education Bureau" className="brand-logo" />
        <span>{t("site_name_short")}</span>
      </Link>
      <div className="nav-links">
        {user && user.role === "student" && (
          <>
            <Link to="/dashboard">{t("nav_dashboard")}</Link>
            <Link to="/materials">{t("nav_materials")}</Link>
            <Link to="/exams">{t("nav_exams")}</Link>
            <Link to="/ai-assistant">{t("nav_ai")}</Link>
            <Link to="/payment">{t("nav_payment")}</Link>
          </>
        )}
        {user && user.role === "teacher" && (
          <>
            <Link to="/teacher">{t("nav_teacher_dashboard")}</Link>
            {user.teacher_status === "approved" && (
              <>
                <Link to="/teacher/resources">{t("nav_teacher_resources")}</Link>
                <Link to="/teacher/upload">{t("nav_teacher_upload")}</Link>
                <Link to="/teacher/tools">{t("nav_teacher_tools")}</Link>
                <Link to="/payment">{t("nav_payment")}</Link>
              </>
            )}
          </>
        )}
        {user && user.role === "admin" && (
          <Link to="/admin">{t("nav_admin")}</Link>
        )}
        {!user && (
          <>
            <Link to="/login">{t("nav_login")}</Link>
            <Link to="/register">{t("nav_register")}</Link>
          </>
        )}
        {user && (
          <button className="link-btn" onClick={handleLogout}>{t("nav_logout")}</button>
        )}
        <LanguageSwitcher />
      </div>
    </nav>
  );
}
