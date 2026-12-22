import { useI18n, type Language } from "./I18nContext";

const OPTIONS: Array<{ value: Language; label: string }> = [
  { value: "ru", label: "RU" },
  { value: "en", label: "EN" },
];

export function LanguageSwitcher() {
  const { language, setLanguage, t } = useI18n();
  return (
    <div className="language-switcher" role="group" aria-label={t("Язык интерфейса")}>
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          className={`language-switcher__btn${
            language === option.value ? " active" : ""
          }`}
          aria-pressed={language === option.value}
          aria-label={option.value === "ru" ? "Русский" : "English"}
          onClick={() => setLanguage(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
