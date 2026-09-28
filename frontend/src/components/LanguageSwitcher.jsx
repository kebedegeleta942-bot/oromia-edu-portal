import React from "react";
import { useI18n } from "../i18n/I18nContext";

export default function LanguageSwitcher() {
  const { lang, changeLang } = useI18n();
  return (
    <select
      className="lang-switcher"
      value={lang}
      onChange={(e) => changeLang(e.target.value)}
      aria-label="Choose language"
    >
      <option value="om">Afaan Oromoo</option>
      <option value="am">አማርኛ</option>
      <option value="en">English</option>
    </select>
  );
}
