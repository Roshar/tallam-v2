import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { api, schoolLandingPath } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../i18n/I18nContext";
import { TransitionAdminHeader } from "./TransitionAdminHeader";
import { TransitionUpdateStrip } from "./TransitionUpdateStrip";

export function AdminCabinetShell() {
  const { t } = useI18n();
  const { user, loading, logout, impersonateAccountant } = useAuth();
  const location = useLocation();
  const [accountantLoading, setAccountantLoading] = useState(false);
  const [renewalQueue, setRenewalQueue] = useState(0);

  async function openAccountantCabinet() {
    setAccountantLoading(true);
    try {
      await impersonateAccountant();
    } finally {
      setAccountantLoading(false);
    }
  }
  const [feedbackUnread, setFeedbackUnread] = useState(0);
  const [recoveryUnread, setRecoveryUnread] = useState(0);

  useEffect(() => {
    let cancelled = false;

    function loadQueue() {
      api
        .adminRenewalQueueCount()
        .then(({ awaitingConfirmation }) => {
          if (!cancelled) setRenewalQueue(awaitingConfirmation);
        })
        .catch(() => {
          if (!cancelled) setRenewalQueue(0);
        });
    }

    loadQueue();
    window.addEventListener("admin-renewals-updated", loadQueue);
    return () => {
      cancelled = true;
      window.removeEventListener("admin-renewals-updated", loadQueue);
    };
  }, [location.pathname]);

  useEffect(() => {
    let cancelled = false;

    function loadFeedback() {
      api
        .adminFeedbackUnread()
        .then(({ unread }) => {
          if (!cancelled) setFeedbackUnread(unread);
        })
        .catch(() => {
          if (!cancelled) setFeedbackUnread(0);
        });
    }

    loadFeedback();
    window.addEventListener("admin-feedback-updated", loadFeedback);
    return () => {
      cancelled = true;
      window.removeEventListener("admin-feedback-updated", loadFeedback);
    };
  }, [location.pathname]);

  useEffect(() => {
    let cancelled = false;

    function loadRecovery() {
      api
        .adminRecoveryUnread()
        .then(({ unread }) => {
          if (!cancelled) setRecoveryUnread(unread);
        })
        .catch(() => {
          if (!cancelled) setRecoveryUnread(0);
        });
    }

    loadRecovery();
    window.addEventListener("admin-recovery-updated", loadRecovery);
    return () => {
      cancelled = true;
      window.removeEventListener("admin-recovery-updated", loadRecovery);
    };
  }, [location.pathname]);

  if (loading) {
    return <div className="loading-state">{t("Загрузка...")}</div>;
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  if (user.accountType === "school") {
    return <Navigate to={schoolLandingPath(user)} replace />;
  }

  if (user.accountType === "accountant") {
    return <Navigate to="/status" replace />;
  }

  if (user.accountType !== "admin") {
    return <Navigate to="/auth" replace />;
  }

  return (
    <div className="app-shell transition-admin-shell">
      <TransitionUpdateStrip />
      <TransitionAdminHeader
        userEmail={user.email}
        onLogout={() => void logout()}
        accountantLoading={accountantLoading}
        onAccountantLogin={() => void openAccountantCabinet()}
        renewalQueue={renewalQueue}
        feedbackUnread={feedbackUnread}
        recoveryUnread={recoveryUnread}
      />

      <main className="cabinet-main">
        <div className="page-container cabinet-content">
          <Outlet />
        </div>
      </main>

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
