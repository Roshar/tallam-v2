import { BrowserRouter, Navigate, Route, Routes, useParams } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { I18nProvider } from "./i18n/I18nContext";
import { AdminCabinetShell } from "./components/AdminCabinetShell";
import { SchoolCabinetShell } from "./components/SchoolCabinetShell";
import { LoginPage } from "./pages/LoginPage";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage";
import { ResetPasswordPage } from "./pages/ResetPasswordPage";
import { MethodistCabinetPage } from "./pages/MethodistCabinetPage";
import { MethodistCardPage } from "./pages/MethodistCardPage";
import { MethodistEvaluatePage } from "./pages/MethodistEvaluatePage";
import { SchoolHomeTransitionPage } from "./pages/school/SchoolHomeTransitionPage";
import { MethodistEvaluationsPage } from "./pages/school/MethodistEvaluationsPage";
import { MethodistEvaluationViewPage } from "./pages/school/MethodistEvaluationViewPage";
import { SchoolGuidePage } from "./pages/school/SchoolGuidePage";
import { SchoolFeedbackPage } from "./pages/school/SchoolFeedbackPage";
import { SchoolAnalyticsPage } from "./pages/school/SchoolAnalyticsPage";
import { TeacherProfilePage } from "./pages/school/TeacherProfilePage";
import { WorkersPage } from "./pages/school/WorkersPage";
import { SelectionsPage } from "./pages/school/SelectionsPage";
import { TeacherDossierPage } from "./pages/school/TeacherDossierPage";
import { LessonAnalysisPage } from "./pages/school/LessonAnalysisPage";
import { LessonAnalysisMembersPage } from "./pages/school/LessonAnalysisMembersPage";
import { ProjectTeacherPage } from "./pages/school/ProjectTeacherPage";
import { EvaluateChoosePage } from "./pages/school/EvaluateChoosePage";
import { EvaluateFormPage } from "./pages/school/EvaluateFormPage";
import { EvaluationViewPage } from "./pages/school/EvaluationViewPage";
import { SchoolSubscriptionPage } from "./pages/school/SchoolSubscriptionPage";
import { SchoolContractDataPage } from "./pages/school/SchoolContractDataPage";
import { VacanciesPage } from "./pages/school/VacanciesPage";
import { VacancyFormPage } from "./pages/school/VacancyFormPage";
import { VacancyViewPage } from "./pages/school/VacancyViewPage";
import { AdminDashboardPage } from "./pages/admin/AdminDashboardPage";
import { AdminSchoolDetailPage } from "./pages/admin/AdminSchoolDetailPage";
import { AdminCreateSchoolPage } from "./pages/admin/AdminCreateSchoolPage";
import { AdminSchoolsPage } from "./pages/admin/AdminSchoolsPage";
import { AdminSubscriptionsPage } from "./pages/admin/AdminSubscriptionsPage";
import { AdminRenewalsPage } from "./pages/admin/AdminRenewalsPage";
import { AdminSettlementsPage } from "./pages/admin/AdminSettlementsPage";
import { AdminLogsPage } from "./pages/admin/AdminLogsPage";
import { AdminAiPage } from "./pages/admin/AdminAiPage";
import { AdminTemplatesPage } from "./pages/admin/AdminTemplatesPage";
import { AdminFeedbackPage } from "./pages/admin/AdminFeedbackPage";
import { AdminVacanciesPage } from "./pages/admin/AdminVacanciesPage";
import { AdminFeedbackThreadPage } from "./pages/admin/AdminFeedbackThreadPage";
import { AdminRecoveryPage } from "./pages/admin/AdminRecoveryPage";
import { AccountantStatusPage } from "./pages/AccountantStatusPage";
import "./styles/variables.css";
import "./styles/components.css";
import "./styles/auth.css";
import "./styles/cabinet.css";
import "./styles/table.css";
import "./styles/modal.css";
import "./styles/teacher-profile.css";
import "./styles/project-members.css";
import "./styles/project-teacher.css";
import "./styles/evaluate.css";
import "./styles/admin.css";
import "./styles/school-subscription.css";
import "./styles/status.css";
import "./styles/vacancies.css";
import "./styles/analytics.css";
import "./styles/selections.css";
import "./styles/dossier.css";
import "./styles/ai-assistant.css";
import "./styles/admin-ai.css";
import "./styles/admin-templates.css";
import "./styles/cabinet-chat.css";
import "./styles/theme.css";
import "./styles/i18n.css";
import "./styles/transition.css";
import { useEveningTheme } from "./hooks/useEveningTheme";

function MethodistEvaluationLegacyRedirect() {
  const { cardId } = useParams();
  return (
    <Navigate
      to={`/school/lesson-analysis/methodist-evaluations${cardId ? `/${cardId}` : ""}`}
      replace
    />
  );
}

export default function App() {
  useEveningTheme();

  return (
    <I18nProvider>
      <AuthProvider>
        <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/auth" replace />} />
          <Route path="/auth" element={<LoginPage />} />
          <Route path="/auth/forgot" element={<ForgotPasswordPage />} />
          <Route path="/auth/reset/:token" element={<ResetPasswordPage />} />

          <Route path="/school" element={<SchoolCabinetShell />}>
            <Route path="subscription" element={<SchoolSubscriptionPage />} />
            <Route path="contract-data" element={<SchoolContractDataPage />} />
            <Route path="cabinet" element={<SchoolHomeTransitionPage />} />
            <Route path="guide" element={<SchoolGuidePage />} />
            <Route
              path="methodist-evaluations"
              element={
                <Navigate
                  to="/school/lesson-analysis/methodist-evaluations"
                  replace
                />
              }
            />
            <Route
              path="methodist-evaluations/:cardId"
              element={<MethodistEvaluationLegacyRedirect />}
            />
            <Route path="feedback" element={<SchoolFeedbackPage />} />
            <Route path="analytics" element={<SchoolAnalyticsPage />} />
            <Route
              path="ai-assistant"
              element={<Navigate to="/school/cabinet" replace />}
            />
            <Route path="vacancies" element={<VacanciesPage />} />
            <Route path="vacancies/new" element={<VacancyFormPage />} />
            <Route path="vacancies/:vacancyId" element={<VacancyViewPage />} />
            <Route path="vacancies/:vacancyId/edit" element={<VacancyFormPage />} />
            <Route path="workers" element={<WorkersPage />} />
            <Route path="selections" element={<SelectionsPage />} />
            <Route
              path="workers/:teacherId/dossier"
              element={<TeacherDossierPage />}
            />
            <Route path="workers/:teacherId" element={<TeacherProfilePage />} />
            <Route path="lesson-analysis" element={<LessonAnalysisPage />} />
            <Route
              path="lesson-analysis/members"
              element={<LessonAnalysisMembersPage />}
            />
            <Route
              path="lesson-analysis/methodist-evaluations"
              element={<MethodistEvaluationsPage />}
            />
            <Route
              path="lesson-analysis/methodist-evaluations/:cardId"
              element={<MethodistEvaluationViewPage />}
            />
            <Route
              path="lesson-analysis/teachers/:teacherId"
              element={<ProjectTeacherPage />}
            />
            <Route
              path="lesson-analysis/teachers/:teacherId/cards/:cardId"
              element={<EvaluationViewPage />}
            />
            <Route
              path="lesson-analysis/teachers/:teacherId/evaluate"
              element={<EvaluateChoosePage />}
            />
            <Route
              path="lesson-analysis/teachers/:teacherId/evaluate/:cardType"
              element={<EvaluateFormPage />}
            />
          </Route>

          <Route path="/methodist/cabinet" element={<MethodistCabinetPage />} />
          <Route path="/methodist/cards/:cardId" element={<MethodistCardPage />} />
          <Route path="/methodist/my-cards/:cardId" element={<MethodistCardPage kind="own" />} />
          <Route path="/methodist/evaluate" element={<MethodistEvaluatePage />} />
          <Route path="/status" element={<AccountantStatusPage />} />

          <Route path="/admin" element={<AdminCabinetShell />}>
            <Route path="cabinet" element={<AdminDashboardPage />} />
            <Route path="schools" element={<AdminSchoolsPage />} />
            <Route path="schools/new" element={<AdminCreateSchoolPage />} />
            <Route path="schools/:schoolId" element={<AdminSchoolDetailPage />} />
            <Route path="subscriptions" element={<AdminSubscriptionsPage />} />
            <Route path="renewals" element={<AdminRenewalsPage />} />
            <Route path="settlements" element={<AdminSettlementsPage />} />
            <Route path="feedback" element={<AdminFeedbackPage />} />
            <Route path="vacancies" element={<AdminVacanciesPage />} />
            <Route
              path="feedback/:schoolId"
              element={<AdminFeedbackThreadPage />}
            />
            <Route path="recovery" element={<AdminRecoveryPage />} />
            <Route path="logs" element={<AdminLogsPage />} />
            <Route path="chat" element={<AdminAiPage />} />
            <Route path="templates" element={<AdminTemplatesPage />} />
            <Route path="ai" element={<Navigate to="/admin/chat" replace />} />
            <Route
              path="subscriptions/:schoolId"
              element={<AdminSchoolDetailPage />}
            />
          </Route>

          <Route path="*" element={<Navigate to="/auth" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </I18nProvider>
  );
}
