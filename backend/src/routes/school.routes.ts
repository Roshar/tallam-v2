import { Router } from "express";
import multer from "multer";
import * as schoolController from "../controllers/school.controller.js";
import * as aiAssistantController from "../controllers/ai-assistant.controller.js";
import * as teacherImportController from "../controllers/teacher-import.controller.js";
import * as analyticsController from "../controllers/analytics.controller.js";
import * as teacherDeleteController from "../controllers/teacher-delete.controller.js";
import * as selectionController from "../controllers/selection.controller.js";
import * as dossierController from "../controllers/dossier.controller.js";
import * as methodistVisibilityController from "../controllers/methodist-visibility.controller.js";
import * as vacancyController from "../controllers/vacancy.controller.js";
import {
  requireAuth,
  requireActiveSchoolCabinet,
  requireRole,
  requireSchoolSession,
} from "../middleware/auth.js";
import { auditHttpAction } from "../services/audit-log.service.js";

const router = Router();
const importUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});
const feedbackUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 3 },
  fileFilter: (_req, file, callback) => {
    callback(null, ["image/png", "image/jpeg", "image/webp"].includes(file.mimetype));
  },
});

router.use(requireAuth, requireRole("school"), requireSchoolSession);

router.get("/profile", schoolController.schoolProfile);
router.get("/presence", schoolController.schoolPresence);
router.get("/ai/conversations", aiAssistantController.conversations);
router.get(
  "/ai/conversations/:conversationId",
  aiAssistantController.conversation,
);
router.get("/ai/usage", aiAssistantController.usage);
router.get("/ai/reports/:filename", aiAssistantController.report);
router.post("/ai/chat", aiAssistantController.chat);
router.delete(
  "/ai/conversations/:conversationId",
  aiAssistantController.deleteConversation,
);
router.post("/ai/suggestions", aiAssistantController.suggestion);
router.post(
  "/password",
  auditHttpAction({
    category: "password",
    action: "password.changed",
  }),
  schoolController.changeSchoolPassword,
);
router.get(
  "/subscription",
  auditHttpAction({
    category: "subscription",
    action: "subscription.view",
  }),
  schoolController.schoolSubscription,
);
router.get(
  "/subscription/renewal",
  auditHttpAction({
    category: "subscription",
    action: "subscription.renewal_view",
  }),
  schoolController.schoolRenewal,
);
router.post(
  "/subscription/payment-check",
  auditHttpAction({
    category: "subscription",
    action: "subscription.payment_check",
    entityType: "renewal_request",
  }),
  schoolController.checkSchoolPayment,
);
router.post(
  "/subscription/renewal",
  auditHttpAction({
    category: "subscription",
    action: "subscription.renewal_submit",
    entityType: "renewal_request",
  }),
  schoolController.submitRenewal,
);
router.get(
  "/subscription/renewal/:requestId/contract",
  auditHttpAction({
    category: "subscription",
    action: "subscription.contract_download",
    entityType: "renewal_request",
    entityId: (req) => req.params.requestId,
  }),
  schoolController.schoolRenewalContract,
);

router.get("/contract-data", schoolController.schoolContractDataHandler);
router.put(
  "/contract-data",
  auditHttpAction({
    category: "subscription",
    action: "subscription.contract_data_submit",
    entityType: "renewal_request",
  }),
  schoolController.saveSchoolContractDataHandler,
);

router.use(requireActiveSchoolCabinet);

router.get("/vacancies/meta", vacancyController.vacancyFilters);
router.get(
  "/vacancies",
  auditHttpAction({
    category: "cabinet",
    action: "cabinet.vacancy_list",
    entityType: "vacancy",
    details: (req) => ({
      scope: req.query.scope === "others" ? "others" : "mine",
      subject: String(req.query.subject ?? "").trim().slice(0, 200),
      school: String(req.query.school ?? "").trim().slice(0, 200),
      status: String(req.query.status ?? "").trim().slice(0, 20),
      page: Number(req.query.page) || 1,
    }),
  }),
  vacancyController.vacancies,
);
router.post(
  "/vacancies",
  auditHttpAction({
    category: "cabinet",
    action: "cabinet.vacancy_create",
    entityType: "vacancy",
  }),
  vacancyController.createSchoolVacancy,
);
router.get(
  "/vacancies/:vacancyId",
  auditHttpAction({
    category: "cabinet",
    action: "cabinet.vacancy_view",
    entityType: "vacancy",
    entityId: (req) => req.params.vacancyId,
  }),
  vacancyController.vacancy,
);
router.put(
  "/vacancies/:vacancyId",
  auditHttpAction({
    category: "cabinet",
    action: "cabinet.vacancy_update",
    entityType: "vacancy",
    entityId: (req) => req.params.vacancyId,
  }),
  vacancyController.updateSchoolVacancy,
);
router.post(
  "/vacancies/:vacancyId/close",
  auditHttpAction({
    category: "cabinet",
    action: "cabinet.vacancy_close",
    entityType: "vacancy",
    entityId: (req) => req.params.vacancyId,
  }),
  vacancyController.closeSchoolVacancy,
);
router.get("/dashboard", schoolController.schoolDashboard);
router.get(
  "/analytics",
  auditHttpAction({
    category: "lesson_analysis",
    action: "lesson_analysis.analytics_view",
  }),
  analyticsController.schoolAnalytics,
);
router.get("/feedback/unread", schoolController.schoolFeedbackUnread);
router.get("/feedback", schoolController.schoolFeedbackThread);
router.get(
  "/feedback/attachments/:attachmentId",
  schoolController.downloadFeedbackAttachment,
);
router.post(
  "/feedback",
  feedbackUpload.array("attachments", 3),
  auditHttpAction({
    category: "cabinet",
    action: "cabinet.feedback_submit",
  }),
  schoolController.sendSchoolFeedback,
);
router.get("/workers/form-options", schoolController.workerFormOptions);
router.get(
  "/workers/export",
  auditHttpAction({ category: "teachers", action: "teacher.export" }),
  schoolController.exportWorkersBank,
);
router.get(
  "/workers",
  auditHttpAction({ category: "teachers", action: "teacher.list" }),
  schoolController.listWorkers,
);
router.post(
  "/workers",
  auditHttpAction({
    category: "teachers",
    action: "teacher.create",
    entityType: "teacher",
  }),
  schoolController.createWorker,
);
router.get(
  "/workers/import/template",
  teacherImportController.importTemplate,
);
router.post(
  "/workers/import/validate",
  importUpload.single("file"),
  teacherImportController.validateImport,
);
router.post(
  "/workers/import",
  auditHttpAction({ category: "teachers", action: "teacher.import" }),
  importUpload.single("file"),
  teacherImportController.importTeachers,
);
router.get(
  "/workers/:teacherId",
  auditHttpAction({
    category: "teachers",
    action: "teacher.view",
    entityType: "teacher",
    entityId: (req) => req.params.teacherId,
  }),
  schoolController.getWorker,
);
router.put(
  "/workers/:teacherId",
  auditHttpAction({
    category: "teachers",
    action: "teacher.update",
    entityType: "teacher",
    entityId: (req) => req.params.teacherId,
  }),
  schoolController.updateWorker,
);
router.post(
  "/workers/:teacherId/projects/:projectId",
  auditHttpAction({
    category: "teachers",
    action: "teacher.project_add",
    entityType: "teacher",
    entityId: (req) => req.params.teacherId,
    details: (req) => ({ projectId: req.params.projectId }),
  }),
  schoolController.addWorkerToProject,
);
router.delete(
  "/workers/:teacherId/projects/:projectId",
  auditHttpAction({
    category: "teachers",
    action: "teacher.project_remove",
    entityType: "teacher",
    entityId: (req) => req.params.teacherId,
    details: (req) => ({ projectId: req.params.projectId }),
  }),
  schoolController.removeWorkerFromProject,
);
router.get(
  "/workers/:teacherId/deletion-preview",
  teacherDeleteController.previewWorkerDeletion,
);
router.delete(
  "/workers/:teacherId",
  auditHttpAction({
    category: "teachers",
    action: "teacher.delete",
    entityType: "teacher",
    entityId: (req) => req.params.teacherId,
  }),
  teacherDeleteController.deleteWorker,
);
router.get(
  "/projects/lesson-analysis",
  auditHttpAction({
    category: "lesson_analysis",
    action: "lesson_analysis.list",
  }),
  schoolController.listLessonAnalysis,
);
router.get(
  "/projects/lesson-analysis/teachers/:teacherId/analytics",
  auditHttpAction({
    category: "lesson_analysis",
    action: "lesson_analysis.analytics_view",
    entityType: "teacher",
    entityId: (req) => req.params.teacherId,
  }),
  analyticsController.teacherAnalytics,
);
router.get(
  "/projects/lesson-analysis/teachers/:teacherId",
  auditHttpAction({
    category: "lesson_analysis",
    action: "lesson_analysis.teacher_view",
    entityType: "teacher",
    entityId: (req) => req.params.teacherId,
  }),
  schoolController.getLessonAnalysisTeacher,
);
router.post(
  "/projects/lesson-analysis/teachers/:teacherId/cards",
  auditHttpAction({
    category: "lesson_analysis",
    action: "lesson_analysis.evaluation_create",
    entityType: "teacher",
    entityId: (req) => req.params.teacherId,
    details: (req) => ({ cardType: req.body?.cardType }),
  }),
  schoolController.createLessonAnalysisEvaluation,
);
router.get(
  "/projects/lesson-analysis/teachers/:teacherId/cards/:cardId",
  auditHttpAction({
    category: "lesson_analysis",
    action: "lesson_analysis.evaluation_view",
    entityType: "card",
    entityId: (req) => req.params.cardId,
  }),
  schoolController.getLessonAnalysisEvaluation,
);
router.get(
  "/projects/lesson-analysis/teachers/:teacherId/cards/:cardId/recommendations",
  auditHttpAction({
    category: "lesson_analysis",
    action: "lesson_analysis.recommendations_download",
    entityType: "card",
    entityId: (req) => req.params.cardId,
  }),
  schoolController.downloadEvaluationRecommendations,
);
router.patch(
  "/projects/lesson-analysis/teachers/:teacherId/cards/:cardId/comment",
  auditHttpAction({
    category: "lesson_analysis",
    action: "lesson_analysis.evaluation_comment_update",
    entityType: "card",
    entityId: (req) => req.params.cardId,
  }),
  schoolController.updateLessonAnalysisEvaluationComment,
);
router.post(
  "/projects/lesson-analysis/teachers/:teacherId/cards/:cardId/email",
  auditHttpAction({
    category: "lesson_analysis",
    action: "lesson_analysis.evaluation_email",
    entityType: "card",
    entityId: (req) => req.params.cardId,
    // В журнале видно, на какой адрес ушла оценка: школа часто вводит его вручную.
    details: (req) => {
      const email = (req.body as { email?: unknown })?.email;
      if (typeof email !== "string" || !email.trim()) return null;
      return { recipient: email.trim().toLowerCase() };
    },
  }),
  schoolController.emailLessonAnalysisEvaluation,
);
router.delete(
  "/projects/lesson-analysis/teachers/:teacherId/cards/:cardId",
  auditHttpAction({
    category: "lesson_analysis",
    action: "lesson_analysis.evaluation_delete",
    entityType: "card",
    entityId: (req) => req.params.cardId,
  }),
  schoolController.deleteLessonAnalysisEvaluation,
);

// --- Списки учителей (E1) -------------------------------------------------
router.get("/selections/fields", selectionController.selectionOptionsHandler);
router.get(
  "/selections/presets",
  selectionController.selectionPresetsHandler,
);
router.get(
  "/selections/presets/:presetKey/rows",
  auditHttpAction({
    category: "selections",
    action: "СПИСОК:готовый",
    entityType: "selection",
    entityId: (req) => req.params.presetKey,
  }),
  selectionController.selectionPresetRowsHandler,
);
router.post(
  "/selections/preview",
  selectionController.selectionPreviewHandler,
);
router.post(
  "/selections/export",
  auditHttpAction({ category: "selections", action: "СПИСОК:выгрузка" }),
  selectionController.selectionExportHandler,
);
router.get(
  "/selections",
  auditHttpAction({ category: "selections", action: "СПИСОК:раздел" }),
  selectionController.selectionListHandler,
);
router.post(
  "/selections",
  auditHttpAction({
    category: "selections",
    action: "СПИСОК:создание",
    entityType: "selection",
  }),
  selectionController.selectionCreateHandler,
);
router.get(
  "/selections/:id/export",
  auditHttpAction({
    category: "selections",
    action: "СПИСОК:выгрузка сохранённого",
    entityType: "selection",
    entityId: (req) => req.params.id,
  }),
  selectionController.selectionSavedExportHandler,
);
router.get(
  "/selections/:id",
  auditHttpAction({
    category: "selections",
    action: "СПИСОК:просмотр",
    entityType: "selection",
    entityId: (req) => req.params.id,
  }),
  selectionController.selectionGetHandler,
);
router.delete(
  "/selections/:id",
  auditHttpAction({
    category: "selections",
    action: "СПИСОК:удаление",
    entityType: "selection",
    entityId: (req) => req.params.id,
  }),
  selectionController.selectionDeleteHandler,
);

// --- Дело учителя (E4) ----------------------------------------------------
router.get(
  "/workers/:teacherId/dossier",
  auditHttpAction({
    category: "teachers",
    action: "teacher.dossier_view",
    entityType: "teacher",
    entityId: (req) => req.params.teacherId,
  }),
  dossierController.teacherDossierHandler,
);


// --- Оценки методиста: только чтение, отдельный поток --------------------
router.get(
  "/methodist-evaluations",
  methodistVisibilityController.listMethodistEvaluations,
);
router.get(
  "/methodist-evaluations/:cardId",
  methodistVisibilityController.getMethodistEvaluation,
);

export default router;
