import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { ProfileMenu } from "./ProfileMenu";
import { useSchool } from "../context/SchoolContext";
import { isAiAssistantEnabled } from "../config/aiAssistant";
import { CabinetChat } from "./CabinetChat";
import { useI18n } from "../i18n/I18nContext";

export const SCHOOL_MENU = [
  { id: "home", label: "Главная", to: "/school/cabinet" },
  { id: "workers", label: "База работников", to: "/school/workers" },
  { id: "selections", label: "Списки", to: "/school/selections" },
  {
    id: "lesson-analysis",
    label: "Проект «Анализ урока»",
    to: "/school/lesson-analysis",
  },
  {
    id: "methodist-evaluations",
    label: "Оценки методиста",
    to: "/school/methodist-evaluations",
  },
  { id: "vacancies", label: "Вакансии", to: "/school/vacancies" },
  { id: "analytics", label: "Аналитика", to: "/school/analytics" },
  { id: "feedback", label: "Отзывы и пожелания", to: "/school/feedback" },
] as const;

const SUBSCRIPTION_ITEM = {
  id: "subscription",
  label: "Подписка",
  to: "/school/subscription",
} as const;

interface SchoolCabinetLayoutProps {
  userEmail: string;
  onLogout: () => void;
  children: ReactNode;
}

export function SchoolCabinetLayout({
  userEmail,
  onLogout,
  children,
}: SchoolCabinetLayoutProps) {
  const { language, t } = useI18n();
  const { profile } = useSchool();
  const { user, stopImpersonation } = useAuth();
  const location = useLocation();
  const [stopping, setStopping] = useState(false);
  const [unreadFeedback, setUnreadFeedback] = useState(0);
  const billingOnly =
    user?.accountType === "school" && user.cabinetAccess === "billing";
  const impersonating = Boolean(user?.impersonatedBy);
  const aiEnabled = isAiAssistantEnabled(profile?.schoolId);
  const menu = billingOnly
    ? [SUBSCRIPTION_ITEM]
    : [...SCHOOL_MENU, SUBSCRIPTION_ITEM];

  useEffect(() => {
    if (impersonating) {
      return;
    }

    function ping() {
      if (document.visibilityState === "hidden") {
        return;
      }
      api.schoolPresence().catch(() => {
        /* счётчик онлайна необязателен */
      });
    }

    ping();
    const timer = window.setInterval(ping, 60_000);
    document.addEventListener("visibilitychange", ping);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", ping);
    };
  }, [impersonating]);

  useEffect(() => {
    if (billingOnly) {
      setUnreadFeedback(0);
      return;
    }

    let cancelled = false;

    function loadUnread() {
      api
        .schoolFeedbackUnread()
        .then(({ unread }) => {
          if (!cancelled) setUnreadFeedback(unread);
        })
        .catch(() => {
          if (!cancelled) setUnreadFeedback(0);
        });
    }

    loadUnread();
    window.addEventListener("school-feedback-updated", loadUnread);
    return () => {
      cancelled = true;
      window.removeEventListener("school-feedback-updated", loadUnread);
    };
  }, [billingOnly, location.pathname]);

  async function handleStopImpersonation() {
    setStopping(true);
    try {
      await stopImpersonation();
    } catch {
      setStopping(false);
    }
  }

  return (
    <div className="app-shell">
      {impersonating ? (
        <div className="impersonation-banner">
          <div className="page-container impersonation-banner__inner">
            <p>
              {t("Вы вошли как школа")}
              {profile?.schoolName ? (
                <>
                  {" "}
                  <strong>{profile.schoolName}</strong>
                </>
              ) : null}
              . {t("Администратор:")} {user?.impersonatedBy?.email}
            </p>
            <button
              className="btn btn-ghost"
              type="button"
              disabled={stopping}
              onClick={() => void handleStopImpersonation()}
            >
              {stopping ? t("Возврат...") : t("Вернуться в админку")}
            </button>
          </div>
        </div>
      ) : null}
      <header className="cabinet-header">
        <nav className="cabinet-nav">
          <div className="cabinet-nav__inner page-container">
            <div className="cabinet-nav__brand">
              <div>
                <h1 className="cabinet-nav__logo">Tallam</h1>
                {profile?.schoolName ? (
                  <p className="cabinet-nav__school">{profile.schoolName}</p>
                ) : null}
              </div>
              <span className="cabinet-nav__badge">
                {t(billingOnly ? "Продление" : "Школа")}
              </span>
            </div>
            <div className="cabinet-nav__user">
              <span className="cabinet-nav__email">{userEmail}</span>
              <ProfileMenu
                name={profile?.schoolName ?? userEmail}
                email={userEmail}
                onLogout={onLogout}
                passwordHref="/school/subscription#password"
              />
            </div>
          </div>
        </nav>

        <nav className="cabinet-tabs" aria-label={t("Разделы кабинета")}>
          <div className="cabinet-tabs__inner page-container">
            <ul className="cabinet-menu">
              {menu.map((item) => (
                <li key={item.id}>
                  <NavLink
                    to={item.to}
                    end={item.to === "/school/cabinet"}
                    className={({ isActive }) =>
                      `cabinet-menu__item${isActive ? " active" : ""}`
                    }
                  >
                    {t(item.label)}
                    {item.id === "feedback" && unreadFeedback > 0 ? (
                      <span
                        className="cabinet-menu__badge"
                        aria-label={`${unreadFeedback} ${t("новых сообщений")}`}
                      >
                        {unreadFeedback > 99 ? "99+" : unreadFeedback}
                      </span>
                    ) : null}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        </nav>
      </header>

      <main className="cabinet-main">
        <div className="page-container cabinet-content">
          {children}
        </div>
      </main>

      <CabinetChat enabled={aiEnabled && language === "ru"} />

      <footer className="site-footer">
        <div className="site-footer__inner page-container">
          <div>
            <span>{t("Техподдержка:")} </span>
            <a href="mailto:webrush@mail.ru">webrush@mail.ru</a>
          </div>
          <div>© 2020–2026, Tallam</div>
        </div>
      </footer>
    </div>
  );
}
