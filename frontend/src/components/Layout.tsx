import type { ReactNode } from "react";
import { ProfileMenu } from "./ProfileMenu";

interface SiteHeaderProps {
  centered?: boolean;
}

export function SiteHeader({ centered = false }: SiteHeaderProps) {
  return (
    <header className={`main-header${centered ? " main-header--center" : ""}`}>
      <h1 className="main-header__heading">Tallam</h1>
      <div className="main-header__blue-line" />
      <p className="main-header__info">
        Информационно-аналитическая платформа
      </p>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner page-container">
        <div>
          <span>Техподдержка: </span>
          <a href="mailto:webrush@mail.ru">webrush@mail.ru</a>
        </div>
        <div>© 2020–2026, Tallam</div>
      </div>
    </footer>
  );
}

interface CabinetLayoutProps {
  roleLabel: string;
  userName: string;
  userEmail: string;
  onLogout: () => void;
  menu: Array<{
    id: string;
    label: string;
    active?: boolean;
    onClick?: () => void;
  }>;
  children: ReactNode;
}

export function CabinetLayout({
  roleLabel,
  userName,
  userEmail,
  onLogout,
  menu,
  children,
}: CabinetLayoutProps) {
  return (
    <div className="app-shell methodist-layout">
      <header className="cabinet-header">
        <nav className="cabinet-nav">
          <div className="cabinet-nav__inner page-container">
            <div className="cabinet-nav__brand">
              <h1 className="cabinet-nav__logo">Tallam</h1>
              <span className="cabinet-nav__badge">{roleLabel}</span>
            </div>
            <div className="cabinet-nav__user">
              <span className="cabinet-nav__email mp-user-name" title={userName}>
                {userName}
              </span>
              <ProfileMenu
                name={userName}
                email={userEmail}
                onLogout={onLogout}
              />
            </div>
          </div>
        </nav>

        <nav className="cabinet-tabs" aria-label="Разделы кабинета методиста">
          <div className="cabinet-tabs__inner page-container">
            <ul className="cabinet-menu">
              {menu.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`cabinet-menu__item${item.active ? " active" : ""}`}
                    onClick={item.onClick}
                    aria-current={item.active ? "page" : undefined}
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </nav>
      </header>

      <main className="cabinet-main">
        <div className="page-container cabinet-content">{children}</div>
      </main>

      <SiteFooter />
    </div>
  );
}
