import { useEffect, useState } from "react";
import { useI18n } from "../i18n/I18nContext";
import {
  getThemePreference,
  setThemePreference,
  type ThemePreference,
} from "../theme/evening";

export function ThemeToggle() {
  const { t } = useI18n();
  const [preference, setPreference] = useState<ThemePreference>(() =>
    getThemePreference(),
  );

  useEffect(() => {
    const sync = () => setPreference(getThemePreference());
    window.addEventListener("tallam-theme-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("tallam-theme-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return (
    <label className="theme-toggle" title={t("Тема оформления")}>
      <span className="theme-toggle__label">{t("Тема")}</span>
      <select
        className="theme-toggle__select"
        value={preference}
        onChange={(event) => {
          const next = event.target.value as ThemePreference;
          setThemePreference(next);
          setPreference(next);
        }}
      >
        <option value="auto">{t("Авто")}</option>
        <option value="light">{t("Светлая")}</option>
        <option value="dark">{t("Тёмная")}</option>
      </select>
    </label>
  );
}
