const EVENING_START_HOUR = 18;
const MORNING_END_HOUR = 7;

export function isEvening(now = new Date()): boolean {
  const hour = now.getHours();
  return hour >= EVENING_START_HOUR || hour < MORNING_END_HOUR;
}

export function applyEveningTheme(now = new Date()): void {
  document.documentElement.dataset.theme = isEvening(now) ? "dark" : "light";
}
