import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api/client";
import { useI18n } from "../i18n/I18nContext";
import { LanguageSwitcher } from "../i18n/LanguageSwitcher";

export function ResetPasswordPage() {
  const { t } = useI18n();
  const { token = "" } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [checking, setChecking] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [schoolName, setSchoolName] = useState("");
  const [tokenError, setTokenError] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) {
      setChecking(false);
      setTokenValid(false);
      setTokenError(t("Ссылка недействительна"));
      return;
    }

    api
      .validateResetToken(token)
      .then((result) => {
        setSchoolName(result.schoolName);
        setTokenValid(true);
      })
      .catch((err: Error) => {
        setTokenValid(false);
        setTokenError(err.message);
      })
      .finally(() => setChecking(false));
  }, [token]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSubmitting(true);

    try {
      const result = await api.resetPassword(token, password, confirmPassword);
      setMessage(result.message);
      setTimeout(() => navigate("/auth"), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Ошибка смены пароля"));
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
          {t("Создание нового пароля для школы")}
          {schoolName ? `: ${schoolName}` : ""}
        </p>
      </aside>

      <section className="auth-panel">
        <div className="auth-mobile-header">
          <h1 className="auth-mobile-header__logo">Tallam</h1>
        </div>

        <div className="auth-card">
          <div className="auth-language">
            <LanguageSwitcher />
          </div>
          <h2 className="auth-card__title">{t("Новый пароль")}</h2>
          <p className="auth-card__subtitle">
            {schoolName ? (
              <>
                {t("Школа:")} <strong>{schoolName}</strong>
                <br />
              </>
            ) : null}
            {t("Придумайте новый пароль для входа в личный кабинет")}
          </p>

          {checking ? (
            <p className="auth-card__subtitle">{t("Проверка ссылки...")}</p>
          ) : null}

          {!checking && !tokenValid ? (
            <>
              <div className="alert alert-error">{t(tokenError)}</div>
              <p className="auth-card__support">
                <Link to="/auth/forgot">{t("Оставить обращение")}</Link>
              </p>
            </>
          ) : null}

          {!checking && tokenValid ? (
            <>
              <p className="auth-card__support">
                {t("Открытие страницы не аннулирует ссылку. Она станет недействительной только после успешной смены пароля или истечения срока.")}
              </p>
              <form onSubmit={handleSubmit}>
                {error ? <div className="alert alert-error">{t(error)}</div> : null}
                {message ? (
                  <div className="alert alert-success">{t(message)}</div>
                ) : null}

                <div className="form-group">
                  <label className="form-label" htmlFor="password">
                    {t("Новый пароль")}
                  </label>
                  <div className="form-input-wrap">
                    <input
                      id="password"
                      className="form-input"
                      type={showPassword ? "text" : "password"}
                      placeholder={t("Минимум 6 символов")}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                      minLength={6}
                      required
                    />
                    <button
                      type="button"
                      className="form-input-toggle"
                      onClick={() => setShowPassword((v) => !v)}
                    >
                      {showPassword ? t("Скрыть") : t("Показать")}
                    </button>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="confirmPassword">
                    {t("Подтверждение пароля")}
                  </label>
                  <input
                    id="confirmPassword"
                    className="form-input"
                    type={showPassword ? "text" : "password"}
                    placeholder={t("Повторите пароль")}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    minLength={6}
                    required
                  />
                </div>

                <button
                  className="btn btn-primary"
                  type="submit"
                  disabled={submitting}
                >
                  {submitting ? t("Сохранение...") : t("Сохранить пароль")}
                </button>
              </form>
            </>
          ) : null}

          {!checking && tokenValid && !message ? (
            <p className="auth-card__support">
              <Link to="/auth">{t("← Вернуться ко входу")}</Link>
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
