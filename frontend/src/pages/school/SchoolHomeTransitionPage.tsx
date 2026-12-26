import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api/client";
import { DailyQuote } from "../../components/DailyQuote";
import { MaintenanceNotice } from "../../components/MaintenanceNotice";
import { SupportContacts } from "../../components/SupportContacts";
import { TransitionIcon } from "../../components/TransitionIcon";
import {
  CABINET_NEWS_REST,
  FEATURED_NEWS,
  IRO_CARDS_NOTICE,
} from "../../data/cabinetNews";
import { useI18n } from "../../i18n/I18nContext";
import type {
  SchoolContractData,
  SchoolDashboard,
  SchoolSubscriptionOverview,
} from "../../types/school";

function plural(count: number, one: string, few: string, many: string) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
  return many;
}

export function SchoolHomeTransitionPage() {
  const { t } = useI18n();
  const [dashboard, setDashboard] = useState<SchoolDashboard | null>(null);
  const [subscription, setSubscription] =
    useState<SchoolSubscriptionOverview | null>(null);
  const [contractData, setContractData] = useState<SchoolContractData | null>(
    null,
  );
  const [error, setError] = useState("");
  const [hintHidden, setHintHidden] = useState(true);

  useEffect(() => {
    api
      .schoolDashboard()
      .then(setDashboard)
      .catch((err: Error) => setError(err.message));
    api
      .schoolSubscription()
      .then(setSubscription)
      .catch(() => {
        /* баннер необязателен */
      });
    api
      .schoolContractData()
      .then(setContractData)
      .catch(() => {
        /* баннер необязателен */
      });
  }, []);

  // Подсказка для новичков показывается, пока её не закрыли в этой школе.
  useEffect(() => {
    if (!dashboard) return;
    const key = `tallam.guideHint.${dashboard.schoolId}`;
    setHintHidden(window.localStorage.getItem(key) === "1");
  }, [dashboard]);

  function hideGuideHint() {
    if (dashboard) {
      window.localStorage.setItem(`tallam.guideHint.${dashboard.schoolId}`, "1");
    }
    setHintHidden(true);
  }

  const currentYear = new Date().getFullYear();
  const yearsDesc = dashboard
    ? [...dashboard.evaluations.years].sort((a, b) => b.year - a.year)
    : [];
  const currentYearCount =
    yearsDesc.find((item) => item.year === currentYear)?.count ?? 0;
  const yearTotal = yearsDesc.reduce((sum, item) => sum + item.count, 0);
  const maxYearCount = Math.max(...yearsDesc.map((item) => item.count), 1);
  const hasEvaluations = yearsDesc.some((item) => item.count > 0);
  const signals = dashboard?.signals ?? null;
  const metricsLoading = !dashboard && !error;
  const yearRange = yearsDesc.length
    ? `${Math.min(...yearsDesc.map((item) => item.year))} - ${Math.max(
        ...yearsDesc.map((item) => item.year),
      )}`
    : `${currentYear - 2} - ${currentYear}`;
  const totalLabel = t(
    plural(yearTotal, "оценка за три года", "оценки за три года", "оценок за три года"),
  );

  return (
    <div className="ts-home">
      {error ? (
        <div className="ts-alert ts-alert--error" role="alert">
          {t(error)}
        </div>
      ) : null}

      {contractData?.required && !contractData.submitted ? (
        <div className="ts-alert ts-alert--warning">
          <span>{t("Для договора не хватает данных директора.")}</span>
          <Link to="/school/contract-data">
            {t("Заполнить данные")} <span aria-hidden="true">→</span>
          </Link>
        </div>
      ) : null}

      {subscription?.status === "expiring" ? (
        <div className="ts-alert ts-alert--warning">
          <span>
            {t("Подписка действует до")}{" "}
            {subscription.endsOn
              ? subscription.endsOn.split("-").reverse().join(".")
              : t("конца текущего срока")}
            .
          </span>
          <Link to="/school/subscription">
            {t("Перейти к продлению")} <span aria-hidden="true">→</span>
          </Link>
        </div>
      ) : null}

      <section className="ts-home__hero">
        <DailyQuote />
        <Link className="ts-cta" to="/school/lesson-analysis">
          <TransitionIcon name="plus" className="ts-cta__icon" />
          {t("Провести оценивание")}
        </Link>
      </section>

      <section className="ts-metrics">
        <Link
          className="ts-metric ts-metric--teachers"
          to="/school/workers"
          aria-busy={metricsLoading}
        >
          <span className="ts-metric__label">
            <TransitionIcon name="people" />
            {t("Учителя")}
          </span>
          <strong className="ts-metric__value">
            {metricsLoading ? "…" : dashboard ? dashboard.teachersCount : t("н/д")}
          </strong>
          <small className="ts-metric__caption">{t("В базе школы")}</small>
        </Link>

        <Link
          className="ts-metric ts-metric--evaluations"
          to="/school/analytics"
          aria-busy={metricsLoading}
        >
          <span className="ts-metric__label">
            <TransitionIcon name="check" />
            {t("Оценки")}
          </span>
          <strong className="ts-metric__value">
            {metricsLoading ? "…" : dashboard ? currentYearCount : t("н/д")}
          </strong>
          <small className="ts-metric__caption">
            {t("За {year} год", { year: currentYear })}
          </small>
        </Link>

        <Link
          className="ts-metric ts-metric--unrated"
          to="/school/selections"
          aria-busy={metricsLoading}
        >
          <span className="ts-metric__label">
            <TransitionIcon name="clock" />
            {t("Без оценки")}
          </span>
          <strong className="ts-metric__value">
            {metricsLoading ? "…" : signals ? signals.neverEvaluated : t("н/д")}
          </strong>
          <small className="ts-metric__caption">
            {t("Ещё не оценивались")}
          </small>
        </Link>

        <Link
          className="ts-metric ts-metric--attention"
          to="/school/analytics"
          aria-busy={metricsLoading}
        >
          <span className="ts-metric__label">
            <TransitionIcon name="alert" />
            {t("Требуют внимания")}
          </span>
          <strong className="ts-metric__value">
            {metricsLoading ? "…" : signals ? signals.attention : t("н/д")}
          </strong>
          <small className="ts-metric__caption">
            {t("Последняя оценка ниже 50%")}
          </small>
        </Link>
      </section>

      <div className="ts-grid">
        <section className="ts-panel ts-years">
          <div className="ts-years__head">
            <h2>{t("Оценки по годам")}</h2>
            <span className="ts-years__period">{yearRange}</span>
          </div>

          {metricsLoading ? (
            <div className="ts-years__empty">
              <h3>{t("Загрузка данных...")}</h3>
            </div>
          ) : !dashboard ? (
            <div className="ts-years__empty">
              <h3>{t("н/д")}</h3>
            </div>
          ) : !hasEvaluations ? (
            <div className="ts-years__empty">
              <h3>{t("Пока нет оценок")}</h3>
              <p>
                {t(
                  "После первого оценивания здесь появится статистика по годам.",
                )}
              </p>
            </div>
          ) : (
            <>
              <div className="ts-years__total">
                <strong>{yearTotal}</strong>
                <span>{totalLabel}</span>
              </div>
              <div className="ts-years__bars">
                {yearsDesc.map((item) => (
                  <div
                    className={`ts-year${
                      item.year === currentYear ? " ts-year--current" : ""
                    }`}
                    key={item.year}
                  >
                    <span className="ts-year__label">{item.year}</span>
                    <div className="ts-year__track" aria-hidden="true">
                      <div
                        className="ts-year__fill"
                        style={{
                          width: `${(item.count / maxYearCount) * 100}%`,
                        }}
                      />
                    </div>
                    <b className="ts-year__count">{item.count}</b>
                  </div>
                ))}
              </div>
            </>
          )}

          <Link className="ts-inline-link ts-years__link" to="/school/analytics">
            {t("Открыть аналитику")} <span aria-hidden="true">→</span>
          </Link>
        </section>

        <section className="ts-panel ts-quick">
          <h2>{t("Быстрые действия")}</h2>
          <div className="ts-quick__list">
            <Link
              className="ts-action ts-action--teachers"
              to="/school/workers"
            >
              <span className="ts-action__bubble">
                <TransitionIcon name="people" />
              </span>
              <span className="ts-action__label">{t("Добавить учителя")}</span>
              <span className="ts-action__arrow" aria-hidden="true" />
            </Link>
            <Link
              className="ts-action ts-action--lists"
              to="/school/selections"
            >
              <span className="ts-action__bubble">
                <TransitionIcon name="list" />
              </span>
              <span className="ts-action__label">{t("Открыть списки")}</span>
              <span className="ts-action__arrow" aria-hidden="true" />
            </Link>
            <Link
              className="ts-action ts-action--analytics"
              to="/school/analytics"
            >
              <span className="ts-action__bubble">
                <TransitionIcon name="chart" />
              </span>
              <span className="ts-action__label">
                {t("Посмотреть аналитику")}
              </span>
              <span className="ts-action__arrow" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>

      <section className="ts-panel ts-news">
        <h2>{t("Новости и обновления")}</h2>
        <div
          className={`ts-news__duo${
            FEATURED_NEWS ? "" : " ts-news__duo--single"
          }`}
        >
          {FEATURED_NEWS ? (
            <article className="ts-feature">
              <div className="ts-meta">
                <span
                  className={`ts-tag ts-tag--${FEATURED_NEWS.tagKind}`}
                >
                  {t(FEATURED_NEWS.tag)}
                </span>
                <time>{t(FEATURED_NEWS.date)}</time>
              </div>
              <h3>{t(FEATURED_NEWS.title)}</h3>
              <p>{t(FEATURED_NEWS.text)}</p>
              {FEATURED_NEWS.cta ? (
                <Link className="ts-inline-link" to={FEATURED_NEWS.cta.to}>
                  {t(FEATURED_NEWS.cta.label)}
                  <span aria-hidden="true"> →</span>
                </Link>
              ) : null}
            </article>
          ) : null}

          <div className="ts-archive">
            {CABINET_NEWS_REST.map((item) => (
              <details className="ts-archive__item" key={item.title}>
                <summary>
                  <span className="ts-archive__title">{t(item.title)}</span>
                  <span className="ts-archive__date">{t(item.date)}</span>
                </summary>
                <div className="ts-archive__body">
                  <p className="ts-archive__meta">
                    <span className={`ts-tag ts-tag--${item.tagKind}`}>
                      {t(item.tag)}
                    </span>{" "}
                    <time>{t(item.date)}</time>
                  </p>
                  <p>{t(item.text)}</p>
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {!hintHidden ? (
        <div className="ts-guide">
          <div className="ts-guide__copy">
            <strong>{t("Впервые в кабинете?")}</strong>
            <span>
              {t("Четыре шага от добавления учителя до первой оценки.")}
            </span>
          </div>
          <Link className="ts-inline-link" to="/school/guide">
            {t("Открыть инструкцию")} <span aria-hidden="true">→</span>
          </Link>
          <button
            className="ts-guide__hide"
            type="button"
            onClick={hideGuideHint}
          >
            {t("Скрыть")}
          </button>
        </div>
      ) : null}

      <div className="ts-bottom">
        <section className="ts-panel ts-about">
          <details>
            <summary>{t("Как работает Таллам")}</summary>
            <div className="ts-about__body">
              <p>
                {t(
                  "Кабинет помогает школе управлять анализом уроков: добавить учителей, провести оценку по карте и сохранить результат в профиле работника. Дальше оценки и заключения видны в разделе «Аналитика», а списки учителей собираются по нужным условиям.",
                )}
              </p>
              <p>
                {t(
                  "Карты разные по устройству, поэтому результаты не сводятся в одну оценку: методическая и комплексная считаются отдельно. Перед началом оценки проверьте, что у учителя заполнены предметы, от них зависит набор критериев.",
                )}
              </p>
              <div className="ts-about__cards">
                <article className="ts-about__card">
                  <span>{t("Карта №1")}</span>
                  <strong>{t("Методические компетенции")}</strong>
                  <p>
                    {t(
                      "Целеполагание, организация деятельности, оценка и рефлексия, информационное обеспечение урока.",
                    )}
                  </p>
                </article>
                <article className="ts-about__card">
                  <span>{t("Карта №2")}</span>
                  <strong>{t("Комплексная оценка")}</strong>
                  <p>
                    {t(
                      "Предметные, методические, психолого-педагогические и коммуникативные компетенции.",
                    )}
                  </p>
                </article>
              </div>
              <p className="ts-about__legal">{t(IRO_CARDS_NOTICE)}</p>
              <p className="ts-about__lead">
                {t("Пошаговый разбор первых шагов есть в")}{" "}
                <Link to="/school/guide">
                  {t("инструкции для первого входа")}
                </Link>
                .{" "}
                {t("Вопрос или пожелание можно отправить в разделе")}{" "}
                <Link to="/school/feedback">
                  {t("«Отзывы и пожелания»")}
                </Link>
                .
              </p>
            </div>
          </details>
          <Link className="ts-inline-link ts-about__feedback" to="/school/feedback">
            {t("Отзывы и пожелания")} <span aria-hidden="true">→</span>
          </Link>
        </section>

        <section className="ts-panel ts-home__contacts">
          <SupportContacts />
        </section>
      </div>

      <div className="ts-home__notice">
        <MaintenanceNotice />
      </div>
    </div>
  );
}
