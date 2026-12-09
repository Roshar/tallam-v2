import { useEffect, useState } from "react";
import {
  getThemePreference,
  setThemePreference,
  type ThemePreference,
} from "../theme/evening";

export function ThemeToggle() {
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
    <label className="theme-toggle" title="Тема оформления">
      <span className="theme-toggle__label">Тема</span>
      <select
        className="theme-toggle__select"
        value={preference}
        onChange={(event) => {
          const next = event.target.value as ThemePreference;
          setThemePreference(next);
          setPreference(next);
        }}
      >
        <option value="auto">Авто</option>
        <option value="light">Светлая</option>
        <option value="dark">Тёмная</option>
      </select>
    </label>
  );
}
