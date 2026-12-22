import { Link } from "react-router-dom";
import { useI18n } from "../i18n/I18nContext";

export function MaintenanceNotice() {
  const { t } = useI18n();
  return (
    <div className="maintenance-notice" role="status">
      <p className="maintenance-notice__title">{t("Доступна новая версия")}</p>
      <p>
        {t("Платформа Tallam обновлена. Если вы нашли проблему или ошибку, сообщите об этом в разделе")}{" "}
        <Link to="/school/feedback">{t("«Отзывы и пожелания»")}</Link>.
      </p>
    </div>
  );
}
