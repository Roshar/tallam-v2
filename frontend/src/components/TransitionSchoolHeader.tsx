import { useEffect, useRef } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useI18n } from "../i18n/I18nContext";
import { ProfileMenu } from "./ProfileMenu";

export interface TransitionSchoolHeaderItem {
  id: string;
  label: string;
  to: string;
}

interface TransitionSchoolHeaderProps {
  menu: readonly TransitionSchoolHeaderItem[];
  schoolName: string | null;
  userEmail: string;
  onLogout: () => void;
  unreadFeedback: number;
  billingOnly: boolean;
}

export function TransitionSchoolHeader({
  menu,
  schoolName,
  userEmail,
  onLogout,
  unreadFeedback,
  billingOnly,
}: TransitionSchoolHeaderProps) {
  const { t } = useI18n();
  const location = useLocation();
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const accountName = schoolName ?? userEmail;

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

  return (
    <header className="ts-header ts-header--school">
      <div className="ts-container ts-header__top">
        <div className="ts-brand">
          <span className="ts-brand__logo">TALLAM</span>
          <span
            className="ts-brand__name"
            title={schoolName ?? undefined}
          >
            {schoolName ?? t("Личный кабинет школы")}
          </span>
          {billingOnly ? (
            <span className="ts-brand__mode">{t("Продление")}</span>
          ) : null}
        </div>
        <div className="ts-header__account">
          <ProfileMenu
            variant="transition"
            triggerLabel={t("Кабинет школы")}
            name={accountName}
            email={userEmail}
            onLogout={onLogout}
            passwordHref="/school/subscription#password"
          />
        </div>
      </div>

      <nav className="ts-nav" aria-label={t("Разделы кабинета")}>
        <div className="ts-container ts-nav__wrap">
          <div className="ts-nav__scroll" ref={scrollerRef}>
            <ul className="ts-nav__list">
              {menu.map((item) => (
                <li className="ts-nav__item" key={item.id}>
                  <NavLink
                    to={item.to}
                    end={item.to === "/school/cabinet"}
                    className={({ isActive }) =>
                      `ts-nav__link${isActive ? " ts-nav__link--active" : ""}`
                    }
                  >
                    {t(item.label)}
                    {item.id === "feedback" && unreadFeedback > 0 ? (
                      <span
                        className="ts-nav__badge"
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
        </div>
      </nav>
    </header>
  );
}
