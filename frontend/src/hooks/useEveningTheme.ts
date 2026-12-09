import { useEffect } from "react";
import { applyEveningTheme } from "../theme/evening";

export function useEveningTheme(): void {
  useEffect(() => {
    const apply = () => applyEveningTheme();
    apply();
    const timer = window.setInterval(apply, 60_000);
    const onThemeChange = () => apply();
    window.addEventListener("tallam-theme-change", onThemeChange);
    window.addEventListener("storage", onThemeChange);
    document.addEventListener("visibilitychange", onThemeChange);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("tallam-theme-change", onThemeChange);
      window.removeEventListener("storage", onThemeChange);
      document.removeEventListener("visibilitychange", onThemeChange);
    };
  }, []);
}
