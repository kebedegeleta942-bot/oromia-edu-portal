import React, { createContext, useContext, useState, useMemo, useCallback } from "react";
import en from "./en.json";
import om from "./om.json";
import am from "./am.json";

const DICTS = { en, om, am };
const I18nContext = createContext(null);

export function I18nProvider({ children }) {
  const [lang, setLang] = useState(localStorage.getItem("lang") || "om");

  const changeLang = useCallback((newLang) => {
    setLang(newLang);
    localStorage.setItem("lang", newLang);
  }, []);

  const t = useCallback(
    (key) => (DICTS[lang] && DICTS[lang][key]) || DICTS.en[key] || key,
    [lang]
  );

  const value = useMemo(() => ({ lang, changeLang, t }), [lang, changeLang, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
