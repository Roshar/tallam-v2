import { useEffect } from "react";
import { applyEveningTheme } from "../theme/evening";

export function useEveningTheme(): void {
  useEffect(() => {
    applyEveningTheme();
    const timer = window.setInterval(() => applyEveningTheme(), 60_000);
    const onVisibility = () => applyEveningTheme();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
}
