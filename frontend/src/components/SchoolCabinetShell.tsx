import { Navigate, Outlet, useLocation } from "react-router-dom";
import { schoolLandingPath } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { SchoolProvider } from "../context/SchoolContext";
import { SchoolCabinetLayout } from "./SchoolCabinetLayout";
import { useI18n } from "../i18n/I18nContext";

export function SchoolCabinetShell() {
  const { t } = useI18n();
  const { user, loading, logout } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="loading-state">{t("Загрузка...")}</div>;
  }

  if (!user || user.accountType !== "school") {
    const next =
      user?.accountType === "admin"
        ? "/admin/cabinet"
        : user?.accountType === "accountant"
          ? "/status"
          : "/auth";
    return <Navigate to={next} replace />;
  }

  if (
    user.accountType === "school" &&
    user.cabinetAccess === "billing" &&
    location.pathname !== "/school/subscription"
  ) {
    return <Navigate to={schoolLandingPath(user)} replace />;
  }

  return (
    <SchoolProvider>
      <SchoolCabinetLayout
        userEmail={user.email}
        onLogout={() => void logout()}
      >
        <Outlet />
      </SchoolCabinetLayout>
    </SchoolProvider>
  );
}
