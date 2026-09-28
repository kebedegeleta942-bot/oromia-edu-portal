import React from "react";
import { useI18n } from "../i18n/I18nContext";

export default function LoadingOverlay({ visible, label }) {
  const { t } = useI18n();
  if (!visible) return null;

  return (
    <div className="loading-overlay" role="alert" aria-busy="true">
      <div className="loading-box">
        <div className="spinner" />
        <p>{label || t("please_wait")}</p>
      </div>
    </div>
  );
}
