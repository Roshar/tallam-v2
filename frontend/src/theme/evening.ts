const EVENING_START_HOUR = 18;
const MORNING_END_HOUR = 7;
const THEME_STORAGE_KEY = "tallam-theme";

export type ThemePreference = "auto" | "light" | "dark";

export function isEvening(now = new Date()): boolean {
  const hour = now.getHours();
  return hour >= EVENING_START_HOUR || hour < MORNING_END_HOUR;
}

export function getThemePreference(): ThemePreference {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (value === "light" || value === "dark" || value === "auto") {
      return value;
    }
  } catch {
    // localStorage может быть недоступен
  }
  return "auto";
}

export function resolveTheme(
  preference: ThemePreference,
  now = new Date(),
): "light" | "dark" {
  if (preference === "light" || preference === "dark") return preference;
  return isEvening(now) ? "dark" : "light";
}

export function applyTheme(
  preference = getThemePreference(),
  now = new Date(),
): void {
  document.documentElement.dataset.theme = resolveTheme(preference, now);
  document.documentElement.dataset.themePreference = preference;
}

export function applyEveningTheme(now = new Date()): void {
  applyTheme(getThemePreference(), now);
}

export function setThemePreference(preference: ThemePreference): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // без localStorage тема всё равно применится до перезагрузки
  }
  applyTheme(preference);
  window.dispatchEvent(
    new CustomEvent<ThemePreference>("tallam-theme-change", {
      detail: preference,
    }),
  );
}
