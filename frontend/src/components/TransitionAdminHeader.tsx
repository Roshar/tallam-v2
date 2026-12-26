import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useI18n } from "../i18n/I18nContext";
import { ProfileMenu } from "./ProfileMenu";

interface AdminMenuItem {
  label: string;
  to: string;
  enabled: boolean;
}

const ADMIN_MAIN_MENU: AdminMenuItem[] = [
  { label: "Главная", to: "/admin/cabinet", enabled: true },
  { label: "Школы", to: "/admin/schools", enabled: true },
  { label: "Подписки", to: "/admin/subscriptions", enabled: true },
  { label: "Продления", to: "/admin/renewals", enabled: true },
  { label: "Расчёты", to: "/admin/settlements", enabled: true },
  { label: "Отзывы", to: "/admin/feedback", enabled: true },
  { label: "Вакансии", to: "/admin/vacancies", enabled: true },
  { label: "Обращения", to: "/admin/recovery", enabled: true },
  { label: "Чат поддержки", to: "/admin/chat", enabled: true },
];

const ADMIN_MORE_MENU: AdminMenuItem[] = [
  { label: "Заготовки", to: "/admin/templates", enabled: true },
  { label: "Логи", to: "/admin/logs", enabled: true },
  { label: "Проекты", to: "/admin/projects", enabled: false },
  { label: "Методисты", to: "/admin/methodists", enabled: false },
];

interface TransitionAdminHeaderProps {
  userEmail: string;
  onLogout: () => void;
  accountantLoading: boolean;
  onAccountantLogin: () => void;
  renewalQueue: number;
  feedbackUnread: number;
  recoveryUnread: number;
}

export function TransitionAdminHeader({
  userEmail,
  onLogout,
  accountantLoading,
  onAccountantLogin,
  renewalQueue,
  feedbackUnread,
  recoveryUnread,
}: TransitionAdminHeaderProps) {
  const { t } = useI18n();
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const moreButtonRef = useRef<HTMLButtonElement | null>(null);
  const morePopRef = useRef<HTMLDivElement | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const moreActive = ADMIN_MORE_MENU.some(
    (item) =>
      item.enabled &&
      (location.pathname === item.to ||
        location.pathname.startsWith(`${item.to}/`)),
  );

  useEffect(() => {
    setMoreOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || scroller.scrollWidth <= scroller.clientWidth) return;
    const active = scroller.querySelector<HTMLElement>(
      ".ts-nav__link--active",
    );
    if (!active) return;
    const left =
      active.offsetLeft - (scroller.clientWidth - active.clientWidth) / 2;
    scroller.scrollTo({ left: Math.max(0, left), behavior: "auto" });
  }, [location.pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        moreButtonRef.current?.contains(target) ||
        morePopRef.current?.contains(target)
      ) {
        return;
      }
      setMoreOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMoreOpen(false);
        moreButtonRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [moreOpen]);

  function badgeFor(to: string) {
    if (to === "/admin/renewals" && renewalQueue > 0) {
      return (
        <span
          className="ts-nav__badge"
          aria-label={`${renewalQueue} ${t("заявок ожидают подтверждения оплаты")}`}
        >
          {renewalQueue > 99 ? "99+" : renewalQueue}
        </span>
      );
    }
    if (to === "/admin/feedback" && feedbackUnread > 0) {
      return (
        <span
          className="ts-nav__badge"
          aria-label={`${feedbackUnread} ${t("непрочитанных переписок")}`}
        >
          {feedbackUnread > 99 ? "99+" : feedbackUnread}
        </span>
      );
    }
    if (to === "/admin/recovery" && recoveryUnread > 0) {
      return (
        <span
          className="ts-nav__badge"
          aria-label={`${recoveryUnread} ${t("новых обращений")}`}
        >
          {recoveryUnread > 99 ? "99+" : recoveryUnread}
        </span>
      );
    }
    return null;
  }

  return (
    <header className="ts-header ts-header--admin">
      <div className="ts-container ts-header__top">
        <div className="ts-brand">
          <span className="ts-brand__logo">TALLAM</span>
          <span className="ts-brand__name">{t("Управление платформой")}</span>
        </div>
        <div className="ts-header__account">
          <ProfileMenu
            variant="transition"
            triggerLabel={t("Администратор")}
            avatarInitial={t("Администратор")}
            name={t("Управление платформой")}
            email={userEmail}
            onLogout={onLogout}
            accountantLoading={accountantLoading}
            onAccountantLogin={onAccountantLogin}
            open={profileOpen}
            onOpenChange={(next) => {
              setProfileOpen(next);
              if (next) setMoreOpen(false);
            }}
          />
        </div>
      </div>

      <nav className="ts-nav" aria-label={t("Разделы администратора")}>
        <div className="ts-container ts-nav__wrap">
          <div className="ts-nav__scroll" ref={scrollerRef}>
            <ul className="ts-nav__list ts-nav__list--admin">
              {ADMIN_MAIN_MENU.map((item) => (
                <li className="ts-nav__item" key={item.to}>
                  {item.enabled ? (
                    <NavLink
                      to={item.to}
                      end={item.to === "/admin/cabinet"}
                      className={({ isActive }) =>
                        `ts-nav__link${
                          isActive ? " ts-nav__link--active" : ""
                        }`
                      }
                    >
                      {t(item.label)}
                      {badgeFor(item.to)}
                    </NavLink>
                  ) : (
                    <span className="ts-nav__link ts-nav__link--disabled">
                      {t(item.label)}
                    </span>
                  )}
                </li>
              ))}
              <li className="ts-nav__item">
                <button
                  ref={moreButtonRef}
                  type="button"
                  className={`ts-nav__link ts-nav__more-button${
                    moreActive ? " ts-nav__link--active" : ""
                  }`}
                  aria-haspopup="menu"
                  aria-expanded={moreOpen}
                  aria-current={moreActive ? "page" : undefined}
                  onClick={() => {
                    setProfileOpen(false);
                    setMoreOpen((current) => !current);
                  }}
                >
                  {t("Ещё")}
                  <span
                    className="ts-nav__more-chevron"
                    aria-hidden="true"
                  />
                </button>
              </li>
            </ul>
          </div>

          {moreOpen ? (
            <div
              ref={morePopRef}
              className="ts-nav__pop"
              role="menu"
              aria-label={t("Дополнительные разделы")}
            >
              {ADMIN_MORE_MENU.map((item) =>
                item.enabled ? (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    role="menuitem"
                    className="ts-pop__item"
                    onClick={() => setMoreOpen(false)}
                  >
                    {t(item.label)}
                  </NavLink>
                ) : (
                  <button
                    key={item.to}
                    type="button"
                    role="menuitem"
                    className="ts-pop__item ts-pop__item--disabled"
                    disabled
                  >
                    {t(item.label)}
                    <span className="ts-pop__soon">{t("скоро")}</span>
                  </button>
                ),
              )}
            </div>
          ) : null}
        </div>
      </nav>
    </header>
  );
}
