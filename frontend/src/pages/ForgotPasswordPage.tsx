import { FormEvent, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { useI18n } from "../i18n/I18nContext";
import { LanguageSwitcher } from "../i18n/LanguageSwitcher";

export function ForgotPasswordPage() {
  const { t } = useI18n();
  const [mode, setMode] = useState<"email" | "admin">("email");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [captchaId, setCaptchaId] = useState("");
  const [captchaSvg, setCaptchaSvg] = useState("");
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [captchaLoading, setCaptchaLoading] = useState(true);

  const loadCaptcha = useCallback(async () => {
    setCaptchaLoading(true);
    setCaptchaAnswer("");
    try {
      const captcha = await api.recoveryCaptcha();
      setCaptchaId(captcha.captchaId);
      setCaptchaSvg(captcha.imageSvg);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("Не удалось загрузить код с картинки"),
      );
    } finally {
      setCaptchaLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCaptcha();
  }, [loadCaptcha]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSubmitting(true);

    try {
      const result =
        mode === "email"
          ? await api.requestPasswordResetEmail({
              email: email.trim(),
              captchaId,
              captchaAnswer,
              website,
            })
          : await api.forgotPassword({
              email: email.trim(),
              phone: phone.trim(),
              captchaId,
              captchaAnswer,
              website,
            });
      setMessage(result.message);
      setEmail("");
      if (mode === "admin") setPhone("");
      setCaptchaAnswer("");
      await loadCaptcha();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Ошибка запроса"));
      await loadCaptcha();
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
          {t("Восстановление доступа к личному кабинету школы")}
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
          <h2 className="auth-card__title">{t("Забыли пароль?")}</h2>
          <div className="auth-forgot-tabs">
            <button
              type="button"
              className={mode === "email" ? "active" : ""}
              onClick={() => {
                setMode("email");
                setError("");
                setMessage("");
              }}
            >
              {t("Ссылка на почту")}
            </button>
            <button
              type="button"
              className={mode === "admin" ? "active" : ""}
              onClick={() => {
                setMode("admin");
                setError("");
                setMessage("");
              }}
            >
              {t("Помощь администратора")}
            </button>
          </div>
          <p className="auth-card__subtitle">
            {mode === "email"
              ? t("Укажите email кабинета - на него придёт одноразовая ссылка для смены пароля.")
              : t("Укажите email кабинета и телефон для связи. Сотрудник портала свяжется с вами и поможет восстановить доступ.")}
          </p>

          <form onSubmit={handleSubmit}>
            {error ? <div className="alert alert-error">{t(error)}</div> : null}
            {message ? <div className="alert alert-success">{t(message)}</div> : null}

            <div className="form-group">
              <label className="form-label" htmlFor="email">
                {t("Email школы")}
              </label>
              <input
                id="email"
                className="form-input"
                type="email"
                name="email"
                placeholder="example@school.ru"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                required
              />
            </div>

            {mode === "admin" ? (
              <div className="form-group">
                <label className="form-label" htmlFor="phone">
                  {t("Телефон для связи")}
                </label>
                <input
                  id="phone"
                  className="form-input"
                  type="tel"
                  name="phone"
                  placeholder="+7 900 000-00-00"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  autoComplete="tel"
                  required
                />
              </div>
            ) : null}

            <div className="auth-honeypot" aria-hidden="true">
              <input
                type="text"
                name="website"
                value={website}
                tabIndex={-1}
                autoComplete="off"
                onChange={(event) => setWebsite(event.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="captcha">
                {t("Код с картинки")}
              </label>
              <div className="auth-captcha">
                <div className="auth-captcha__image">
                  {captchaSvg ? (
                    <img
                      src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(captchaSvg)}`}
                      alt={t("Код для проверки")}
                      width={168}
                      height={52}
                    />
                  ) : (
                    <span>{captchaLoading ? t("Загрузка...") : t("Нет кода")}</span>
                  )}
                </div>
                <button
                  type="button"
                  className="btn btn-ghost auth-captcha__reload"
                  onClick={() => void loadCaptcha()}
                  disabled={captchaLoading}
                >
                  {t("Другой код")}
                </button>
              </div>
              <input
                id="captcha"
                className="form-input"
                inputMode="numeric"
                autoComplete="off"
                placeholder={t("Введите 5 цифр")}
                value={captchaAnswer}
                onChange={(event) => setCaptchaAnswer(event.target.value)}
                maxLength={5}
                required
              />
            </div>

            <button className="btn btn-primary" type="submit" disabled={submitting}>
              {submitting
                ? t("Отправка...")
                : mode === "email"
                  ? t("Отправить ссылку")
                  : t("Отправить обращение")}
            </button>
          </form>

          <p className="auth-card__support">
            <Link to="/auth">{t("← Вернуться ко входу")}</Link>
          </p>
        </div>
      </section>
    </div>
  );
}
