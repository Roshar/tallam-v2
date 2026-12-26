import { useI18n } from "../i18n/I18nContext";
import "../styles/transitionUpdateStrip.css";

const SHOW_INTERFACE_UPDATE = true;

export function TransitionUpdateStrip() {
  const { language } = useI18n();
  if (!SHOW_INTERFACE_UPDATE) return null;
  return (
    <div className="ts-update-strip" role="note">
      {language === "en"
        ? "We’re updating the Tallam interface"
        : "Обновляем интерфейс Tallam"}
    </div>
  );
}
