import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ThemeToggle } from "./ThemeToggle";
import { useI18n } from "../i18n/I18nContext";
import { LanguageSwitcher } from "../i18n/LanguageSwitcher";

interface ProfileMenuProps {
  name: string;
  email: string;
  onLogout: () => void;
  passwordHref?: string;
  accountantLoading?: boolean;
  onAccountantLogin?: () => void;
  variant?: "default" | "transition";
  triggerLabel?: string;
  avatarInitial?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function ProfileMenu({
  name,
  email,
  onLogout,
  passwordHref,
  accountantLoading = false,
  onAccountantLogin,
  variant = "default",
  triggerLabel,
  avatarInitial,
  open: controlledOpen,
  onOpenChange,
}: ProfileMenuProps) {
  const { t } = useI18n();
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const initial =
    (avatarInitial || name || email).trim().charAt(0).toUpperCase() || "?";

  function setOpen(next: boolean) {
    if (controlledOpen === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  }

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div
      className={`profile-menu${
        variant === "transition" ? " profile-menu--transition" : ""
      }`}
      ref={rootRef}
    >
      <button
        ref={triggerRef}
        className="profile-menu__trigger"
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={
          triggerLabel
            ? `${triggerLabel}: ${t("Меню аккаунта")}`
            : t("Меню аккаунта")
        }
        onClick={() => setOpen(!open)}
      >
        <span className="profile-menu__trigger-avatar">{initial}</span>
        {triggerLabel ? (
          <>
            <span className="profile-menu__trigger-label">{triggerLabel}</span>
            <span
              className="profile-menu__trigger-chevron"
              aria-hidden="true"
            />
          </>
        ) : null}
      </button>

      {open ? (
        <div className="profile-menu__panel" role="menu">
          <div className="profile-menu__header">
            <span className="profile-menu__avatar">{initial}</span>
            <div className="profile-menu__identity">
              <strong>{name}</strong>
              <span>{email}</span>
            </div>
          </div>
          {passwordHref ? (
            <Link
              to={passwordHref}
              className="profile-menu__password"
              role="menuitem"
              onClick={() => setOpen(false)}
            >
              {t("Сменить пароль")}
            </Link>
          ) : null}
          {variant === "transition" ? (
            <div className="profile-menu__preferences">
              <div className="profile-menu__preference">
                <ThemeToggle />
              </div>
              <div className="profile-menu__preference">
                <span className="profile-menu__preference-label">
                  {t("Язык")}
                </span>
                <LanguageSwitcher />
              </div>
            </div>
          ) : (
            <div className="profile-menu__row">
              <ThemeToggle />
              <LanguageSwitcher />
            </div>
          )}
          {onAccountantLogin ? (
            <button
              className="profile-menu__accountant"
              type="button"
              role="menuitem"
              disabled={accountantLoading}
              onClick={() => {
                setOpen(false);
                onAccountantLogin();
              }}
            >
              {accountantLoading ? t("Вход...") : t("Войти как бухгалтер")}
            </button>
          ) : null}
          <button
            className="profile-menu__logout"
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onLogout();
            }}
          >
            {t("Выйти")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
