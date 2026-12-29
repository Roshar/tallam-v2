import { FormEvent, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { schoolLandingPath } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../i18n/I18nContext";
import { LanguageSwitcher } from "../i18n/LanguageSwitcher";

type Tab = "school" | "methodist";

export function LoginPage() {
  const { t, language } = useI18n();
  const { user, loading, login } = useAuth();
  const [searchParams] = useSearchParams();
  const initialEmail = searchParams.get("email") ?? "";
  const passwordUpdated = searchParams.get("passwordUpdated") === "1";
  const [tab, setTab] = useState<Tab>("school");
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const successText = passwordUpdated
    ? t("Пароль обновлён. Войдите с новым паролем для этой почты.")
    : "";

  if (!loading && user) {
    if (user.accountType === "admin") {
      return <Navigate to="/admin/cabinet" replace />;
    }
    if (user.accountType === "accountant") {
      return <Navigate to="/status" replace />;
    }
    if (user.accountType === "school") {
      return <Navigate to={schoolLandingPath(user)} replace />;
    }
    if (user.accountType === "methodist") {
      return <Navigate to="/methodist/cabinet" replace />;
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    const form = new FormData(event.currentTarget);
    const nextEmail = String(form.get("email") ?? "").trim();
    const nextPassword = String(form.get("password") ?? "");
    setEmail(nextEmail);
    setPassword(nextPassword);

    try {
      await login(nextEmail, nextPassword, tab);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Ошибка входа"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <aside className="auth-brand">
        <h1 className="auth-brand__logo">Tallam</h1>
        <div className="auth-brand__line" />
        <p className="auth-brand__tagline">
          {t("Информационно-аналитическая платформа для оценки и развития педагогов")}
        </p>
        <ul className="auth-brand__features">
          <li>{t("База педагогов и история оценивания")}</li>
          <li>{t("Методическая и комплексная оценка уроков")}</li>
          <li>{t("Аналитика, рекомендации и инструменты для работы школы")}</li>
        </ul>
      </aside>

      <section className="auth-panel">
        <div className="auth-mobile-header">
          <h1 className="auth-mobile-header__logo">Tallam</h1>
        </div>

        <div className="auth-card">
          <div className="auth-language">
            <LanguageSwitcher />
          </div>
          <h2 className="auth-card__title">{t("Вход в систему")}</h2>
          <p className="auth-card__subtitle">
            {tab === "school"
              ? t("Личный кабинет образовательной организации")
              : t("Кабинет методиста")}
          </p>

          <div className="segmented-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "school"}
              className={`segmented-tabs__btn${tab === "school" ? " active" : ""}`}
              onClick={() => setTab("school")}
            >
              {t("Школа")}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "methodist"}
              className={`segmented-tabs__btn${tab === "methodist" ? " active" : ""}`}
              onClick={() => setTab("methodist")}
            >
              {t("Методист")}
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            {successText ? (
              <div className="alert alert-success">{successText}</div>
            ) : null}
            {error ? <div className="alert alert-error">{t(error)}</div> : null}

            <div className="form-group">
              <label className="form-label" htmlFor="email">
                {t("Логин (email)")}
              </label>
              <input
                id="email"
                className="form-input"
                type="text"
                name="email"
                placeholder="example@school.ru"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="password">
                {t("Пароль")}
              </label>
              <div className="form-input-wrap">
                <input
                  id="password"
                  className="form-input"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  placeholder={t("Введите пароль")}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="form-input-toggle"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? t("Скрыть пароль") : t("Показать пароль")}
                >
                  {showPassword ? t("Скрыть") : t("Показать")}
                </button>
              </div>
            </div>

            <button className="btn btn-primary" type="submit" disabled={submitting}>
              {submitting ? t("Вход...") : t("Войти")}
            </button>

            {tab === "school" ? (
              <p className="auth-forgot-link">
                <Link to="/auth/forgot">{t("Забыли пароль?")}</Link>
              </p>
            ) : null}
          </form>

          <p className="auth-card__support">
            {t("Нужна помощь?")}{" "}
            <a href="mailto:webrush@mail.ru">webrush@mail.ru</a>
            {" · "}
            <a href={language === "en" ? "/en/about/" : "/about/"}>
              {t("О платформе и возможностях")}
            </a>
          </p>
        </div>
      </section>
    </div>
  );
}
