import type {
  CreateEvaluationPayload,
  CreateTeacherPayload,
  EvaluationDetail,
  LessonAnalysisResponse,
  ProjectTeacherProfileResponse,
  SchoolDashboard,
  SchoolProfile,
  SchoolContractData,
  SchoolRenewalRequest,
  SchoolSubscriptionOverview,
  SubmitRenewalPayload,
  SupportThread,
  TeacherDetailResponse,
  TeacherDeletionPreviewResponse,
  TeacherDeletionResponse,
  UpdateTeacherPayload,
  WorkerFormOptions,
  WorkersResponse,
} from "../types/school";
import type {
  SelectionFilter,
  SelectionMeta,
  SelectionPreview,
  SelectionPreset,
  SelectionRow,
  SavedSelection,
} from "../types/selection";
import type { TeacherDossier } from "../types/dossier";
import type {
  AnalyticsCardType,
  SchoolAnalyticsResponse,
  TeacherAnalyticsResponse,
} from "../types/analytics";
import type {
  VacancyDetail,
  VacancyFiltersMeta,
  VacancyListResponse,
  VacancyPayload,
} from "../types/vacancy";
import type {
  AdminDashboard,
  AdminAuditLogOptions,
  AdminAuditLogsResponse,
  AdminCreatedSchool,
  AdminEmailAvailability,
  AdminPasswordResetLink,
  AdminRecoveryRequest,
  AdminRecoveryStatus,
  AdminRenewalRequest,
  AdminRenewalsResponse,
  AdminSchoolDetail,
  AdminSchoolsResponse,
  AdminSubscriptionArea,
  AdminSubscriptionsResponse,
  AdminSupportConversation,
  AdminVisitStats,
} from "../types/admin";
import type {
  AiAdminUsage,
  AiChatResponse,
  AiConversationDetail,
  AiConversationSummary,
  AiJournalResponse,
  AiRepeatedQuery,
  AiSuggestionEntry,
  AiUsage,
} from "../types/ai";

export type AccountType = "school" | "methodist" | "admin" | "accountant";
export type SchoolCabinetAccess = "full" | "billing";

export interface User {
  id: number;
  idUser: string | null;
  email: string;
  role: string;
  schoolId: number;
  status: "on" | "off";
  accountType: AccountType;
  cabinetAccess?: SchoolCabinetAccess;
  firstname?: string;
  surname?: string;
  patronymic?: string;
  impersonatedBy?: {
    id: number;
    email: string;
  };
}

export function schoolLandingPath(user: User): string {
  return user.accountType === "school" && user.cabinetAccess === "billing"
    ? "/school/subscription"
    : "/school/cabinet";
}

let onUnauthorized: (() => void) | null = null;

/** Вызывается AuthProvider, чтобы при 401 сбросить сессию и уйти на /auth */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

function shouldRedirectOnUnauthorized(path: string): boolean {
  return !(
    path.startsWith("/api/auth/login") ||
    path.startsWith("/api/auth/forgot-password") ||
    path.startsWith("/api/auth/recovery-captcha") ||
    path.startsWith("/api/auth/reset-password") ||
    path.startsWith("/api/status/login")
  );
}

function handleUnauthorizedResponse(path: string) {
  if (shouldRedirectOnUnauthorized(path)) {
    onUnauthorized?.();
  }
}

function handleSubscriptionRequired(data: { code?: string }) {
  if (
    data.code === "SUBSCRIPTION_REQUIRED" &&
    !window.location.pathname.startsWith("/school/subscription")
  ) {
    window.location.assign("/school/subscription");
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    credentials: "include",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401) {
      handleUnauthorizedResponse(path);
    }
    if (response.status === 403) {
      handleSubscriptionRequired(data);
    }

    throw new Error(
      typeof data.error === "string" ? data.error : "Ошибка запроса",
    );
  }

  return data as T;
}

async function requestForm<T>(path: string, body: FormData): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    credentials: "include",
    cache: "no-store",
    body,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401) {
      handleUnauthorizedResponse(path);
    }
    if (response.status === 403) {
      handleSubscriptionRequired(data);
    }
    throw new Error(
      typeof data.error === "string" ? data.error : "Ошибка запроса",
    );
  }

  return data as T;
}

async function downloadFile(path: string, fallbackFilename: string) {
  const response = await fetch(path, { credentials: "include" });
  if (!response.ok) {
    if (response.status === 401) handleUnauthorizedResponse(path);
    const data = await response.json().catch(() => ({}));
    if (response.status === 403) handleSubscriptionRequired(data);
    throw new Error(
      typeof data.error === "string" ? data.error : "Ошибка скачивания",
    );
  }
  const blob = await response.blob();
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const match = disposition.match(/filename\*=UTF-8''(.+)/);
  const filename = match ? decodeURIComponent(match[1]) : fallbackFilename;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}


async function downloadBlob(path: string, init?: RequestInit) {
  const response = await fetch(path, {
    credentials: "include",
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!response.ok) {
    if (response.status === 401) handleUnauthorizedResponse(path);
    const data = await response.json().catch(() => ({}));
    if (response.status === 403) handleSubscriptionRequired(data);
    throw new Error(
      typeof data.error === "string" ? data.error : "Ошибка скачивания",
    );
  }
  const blob = await response.blob();
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const match = disposition.match(/filename\*=UTF-8''(.+)/);
  const filename = match ? decodeURIComponent(match[1]) : "Список.xlsx";
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export interface SelectionExportPayload {
  title?: string;
  filters?: SelectionFilter[];
  columns?: string[];
  presetKey?: string | null;
}

function analyticsQuery(params: {
  cardType: AnalyticsCardType;
  academicYear?: number;
}): string {
  const search = new URLSearchParams({ cardType: params.cardType });
  if (params.academicYear) {
    search.set("academicYear", String(params.academicYear));
  }
  return search.toString();
}

export const api = {
  accountantLogin(login: string, password: string, remember: boolean) {
    return request<{ user: User }>("/api/status/login", {
      method: "POST",
      body: JSON.stringify({ login, password, remember }),
    });
  },

  accountantAreas() {
    return request<{ items: Array<{ id: number; title: string }> }>(
      "/api/status/areas",
    );
  },

  accountantRenewals(params?: {
    areaId?: number;
    search?: string;
    settlement?: "all" | "pending" | "settled";
    settlementId?: number;
  }) {
    const search = new URLSearchParams();
    if (params?.areaId) search.set("areaId", String(params.areaId));
    if (params?.search) search.set("search", params.search);
    if (params?.settlement && params.settlement !== "all") {
      search.set("settlement", params.settlement);
    }
    if (params?.settlementId) {
      search.set("settlementId", String(params.settlementId));
    }
    const query = search.toString();
    return request<{
      items: Array<{
        id: number;
        schoolName: string;
        area: string | null;
        email: string | null;
        status: "paid";
        contractNumber: string | null;
        afterIncident: boolean;
        activationDate: string | null;
        settlement: {
          id: number;
          contractNumber: string | null;
          settlementDate: string;
          label: string;
        } | null;
      }>;
      stats: {
        activated: number;
        paid: number;
        contracts: number;
        sinceSeptember: {
          purchased: number;
          paid: number;
          contracts: number;
          settlements: Array<{
            id: number;
            contractNumber: string | null;
            settlementDate: string;
            schools: number;
          }>;
        };
      };
      archiveLimit: number;
    }>(`/api/status/renewals${query ? `?${query}` : ""}`);
  },

  createAccountantSettlement(input: {
    renewalIds: number[];
    contractNumber: string;
    settlementDate: string;
  }) {
    return request<{
      settlement: {
        id: number;
        contractNumber: string | null;
        settlementDate: string;
        label: string;
        schoolCount: number;
      };
    }>("/api/status/settlements", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  downloadAccountantContract(requestId: number) {
    return downloadFile(
      `/api/status/renewals/${requestId}/contract`,
      "Договор-и-акт-Таллам.pdf",
    );
  },

  downloadAccountantArchive(params?: { areaId?: number; search?: string }) {
    const search = new URLSearchParams();
    if (params?.areaId) search.set("areaId", String(params.areaId));
    if (params?.search) search.set("search", params.search);
    const query = search.toString();
    return downloadFile(
      `/api/status/renewals/archive${query ? `?${query}` : ""}`,
      "Договоры-и-акты-Таллам.zip",
    );
  },

  login(email: string, password: string, accountType: "school" | "methodist") {
    return request<{ user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password, accountType }),
    });
  },

  logout() {
    return request<{ ok: boolean }>("/api/auth/logout", { method: "POST" });
  },

  me() {
    return request<{ user: User }>("/api/auth/me");
  },

  stopImpersonation() {
    return request<{ user: User; schoolId: number; returnTo: string }>(
      "/api/auth/stop-impersonation",
      { method: "POST" },
    );
  },

  adminDashboard() {
    return request<AdminDashboard>("/api/admin/dashboard");
  },

  downloadAdminDatabaseBackup() {
    const link = document.createElement("a");
    link.href = "/api/admin/backup";
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
  },

  adminOnlineSchools() {
    return request<{ onlineSchools: number }>("/api/admin/online-schools");
  },

  adminVisitStats() {
    return request<AdminVisitStats>("/api/admin/visits");
  },

  adminSettlements(params?: {
    settlement?: "all" | "pending" | "settled";
    search?: string;
  }) {
    const search = new URLSearchParams();
    if (params?.settlement && params.settlement !== "all") {
      search.set("settlement", params.settlement);
    }
    if (params?.search) search.set("search", params.search);
    const query = search.toString();
    return request<{
      summary: { paid: number; settled: number; waiting: number };
      items: Array<{
        renewalId: number;
        schoolId: number;
        schoolName: string;
        area: string | null;
        email: string | null;
        settlement: {
          id: number;
          contractNumber: string | null;
          settlementDate: string;
          label: string;
        } | null;
      }>;
    }>(`/api/admin/settlements${query ? `?${query}` : ""}`);
  },

  adminSettlement(settlementId: number) {
    return request<{
      settlement: {
        id: number;
        contractNumber: string | null;
        settlementDate: string;
        label: string;
        createdBy: string;
        createdAt: string;
        schools: Array<{
          renewalId: number;
          schoolId: number;
          schoolName: string;
          area: string | null;
          email: string | null;
        }>;
      };
    }>(`/api/admin/settlements/${settlementId}`);
  },

  adminAuditLogOptions() {
    return request<AdminAuditLogOptions>("/api/admin/logs/options");
  },

  adminAuditLogs(params?: {
    page?: number;
    limit?: number;
    category?: string;
    action?: string;
    email?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
  }) {
    const search = new URLSearchParams();
    if (params?.page) search.set("page", String(params.page));
    if (params?.limit) search.set("limit", String(params.limit));
    if (params?.category) search.set("category", params.category);
    if (params?.action) search.set("action", params.action);
    if (params?.email) search.set("email", params.email);
    if (params?.status) search.set("status", params.status);
    if (params?.dateFrom) search.set("dateFrom", params.dateFrom);
    if (params?.dateTo) search.set("dateTo", params.dateTo);
    const query = search.toString();
    return request<AdminAuditLogsResponse>(
      `/api/admin/logs${query ? `?${query}` : ""}`,
    );
  },

  adminSchoolAreas() {
    return request<{ items: AdminSubscriptionArea[] }>(
      "/api/admin/schools/areas",
    );
  },

  adminSchoolEmailAvailability(email: string) {
    const search = new URLSearchParams({ email });
    return request<AdminEmailAvailability>(
      `/api/admin/schools/email-availability?${search.toString()}`,
    );
  },

  createAdminSchool(payload: {
    schoolName: string;
    areaId: number;
    email: string;
    password: string;
    confirmPassword: string;
    startsOn: string;
    endsOn: string;
  }) {
    return request<AdminCreatedSchool>("/api/admin/schools", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  adminSchools(params?: {
    page?: number;
    limit?: number;
    search?: string;
    areaId?: number;
    cabinetStatus?: string;
  }) {
    const search = new URLSearchParams();
    if (params?.page) search.set("page", String(params.page));
    if (params?.limit) search.set("limit", String(params.limit));
    if (params?.search) search.set("search", params.search);
    if (params?.areaId) search.set("areaId", String(params.areaId));
    if (params?.cabinetStatus) search.set("cabinetStatus", params.cabinetStatus);
    const query = search.toString();
    return request<AdminSchoolsResponse>(
      `/api/admin/schools${query ? `?${query}` : ""}`,
    );
  },

  impersonateSchool(schoolId: number) {
    return request<{ user: User }>(
      `/api/admin/schools/${schoolId}/impersonate`,
      { method: "POST" },
    );
  },

  impersonateAccountant() {
    return request<{ user: User }>("/api/admin/impersonate-accountant", {
      method: "POST",
    });
  },

  adminSubscriptions(params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    areaId?: number;
  }) {
    const search = new URLSearchParams();
    if (params?.page) search.set("page", String(params.page));
    if (params?.limit) search.set("limit", String(params.limit));
    if (params?.search) search.set("search", params.search);
    if (params?.status) search.set("status", params.status);
    if (params?.areaId) search.set("areaId", String(params.areaId));

    const query = search.toString();
    return request<AdminSubscriptionsResponse>(
      `/api/admin/subscriptions${query ? `?${query}` : ""}`,
    );
  },

  adminSubscriptionAreas() {
    return request<{ items: AdminSubscriptionArea[] }>(
      "/api/admin/subscriptions/areas",
    );
  },

  adminSchoolDetail(schoolId: number) {
    return request<AdminSchoolDetail>(
      `/api/admin/subscriptions/${schoolId}`,
    );
  },

  renameAdminSchool(schoolId: number, schoolName: string) {
    return request<AdminSchoolDetail>(`/api/admin/schools/${schoolId}`, {
      method: "PATCH",
      body: JSON.stringify({ schoolName }),
    });
  },

  purgeAdminSchoolWorkers(schoolId: number, confirmName: string) {
    return request<{
      schoolId: number;
      schoolName: string;
      teachers: number;
      evaluations: number;
      detail: AdminSchoolDetail;
    }>(`/api/admin/schools/${schoolId}/purge-workers`, {
      method: "POST",
      body: JSON.stringify({ confirmName }),
    });
  },

  async downloadAdminSubscriptions(params?: {
    search?: string;
    status?: string;
    areaId?: number;
  }) {
    const search = new URLSearchParams();
    if (params?.search) search.set("search", params.search);
    if (params?.status) search.set("status", params.status);
    if (params?.areaId) search.set("areaId", String(params.areaId));
    const query = search.toString();
    const path = `/api/admin/subscriptions/export${query ? `?${query}` : ""}`;
    const response = await fetch(path, { credentials: "include" });

    if (!response.ok) {
      if (response.status === 401) {
        handleUnauthorizedResponse(path);
      }
      const data = await response.json().catch(() => ({}));
      throw new Error(
        typeof data.error === "string" ? data.error : "Ошибка скачивания",
      );
    }

    const blob = await response.blob();
    const disposition = response.headers.get("Content-Disposition") ?? "";
    const match = disposition.match(/filename\*=UTF-8''(.+)/);
    const filename = match
      ? decodeURIComponent(match[1])
      : `Подписки-школ-${new Date().toISOString().slice(0, 10)}.xlsx`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  },

  createAdminPasswordResetLink(schoolId: number) {
    return request<AdminPasswordResetLink>(
      `/api/admin/subscriptions/${schoolId}/password-reset-link`,
      { method: "POST" },
    );
  },

  blockAdminSchool(schoolId: number) {
    return request<AdminSchoolDetail>(
      `/api/admin/subscriptions/${schoolId}/block`,
      { method: "POST" },
    );
  },

  activateAdminSchool(
    schoolId: number,
    payload: { startsOn: string; endsOn: string; note?: string },
  ) {
    return request<AdminSchoolDetail>(
      `/api/admin/subscriptions/${schoolId}/activate`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
  },

  createAdminSchoolSubscription(
    schoolId: number,
    payload: {
      startsOn: string;
      endsOn: string;
      phone?: string;
      note?: string;
    },
  ) {
    return request<AdminSchoolDetail>(
      `/api/admin/subscriptions/${schoolId}/periods`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
  },

  updateAdminSchoolSubscription(
    schoolId: number,
    periodId: number,
    payload: {
      startsOn: string;
      endsOn: string;
      phone?: string;
      note?: string;
    },
  ) {
    return request<AdminSchoolDetail>(
      `/api/admin/subscriptions/${schoolId}/periods/${periodId}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      },
    );
  },

  schoolDashboard() {
    return request<SchoolDashboard>("/api/school/dashboard");
  },

  schoolFeedbackUnread() {
    return request<{ unread: number }>("/api/school/feedback/unread");
  },

  schoolFeedbackThread() {
    return request<SupportThread>("/api/school/feedback");
  },

  sendSchoolFeedback(payload: { message: string; files?: File[] }) {
    const body = new FormData();
    body.append("message", payload.message);
    (payload.files ?? []).forEach((file) => body.append("attachments", file));
    return requestForm<SupportThread>("/api/school/feedback", body);
  },

  aiAssistantChat(payload: {
    conversationId?: number | null;
    message: string;
  }) {
    return request<AiChatResponse>("/api/school/ai/chat", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  aiAssistantConversations() {
    return request<{ items: AiConversationSummary[] }>(
      "/api/school/ai/conversations",
    );
  },

  aiAssistantConversation(conversationId: number) {
    return request<{ conversation: AiConversationDetail }>(
      `/api/school/ai/conversations/${conversationId}`,
    );
  },

  aiAssistantUsage() {
    return request<{ usage: AiUsage }>("/api/school/ai/usage");
  },

  aiAssistantDeleteConversation(conversationId: number) {
    return request<{ ok: boolean }>(
      `/api/school/ai/conversations/${conversationId}`,
      { method: "DELETE" },
    );
  },

  aiAssistantSuggestion(suggestion: string) {
    return request<{ id: number }>("/api/school/ai/suggestions", {
      method: "POST",
      body: JSON.stringify({ suggestion }),
    });
  },

  schoolProfile() {
    return request<SchoolProfile>("/api/school/profile");
  },

  selectionMeta() {
    return request<SelectionMeta>("/api/school/selections/fields");
  },

  selectionPresets() {
    return request<{ presets: SelectionPreset[] }>(
      "/api/school/selections/presets",
    );
  },

  selectionPresetRows(presetKey: string) {
    return request<{ total: number; rows: SelectionRow[] }>(
      `/api/school/selections/presets/${encodeURIComponent(presetKey)}/rows`,
    );
  },

  selectionPreview(payload: {
    filters: SelectionFilter[];
    columns: string[];
  }) {
    return request<SelectionPreview>("/api/school/selections/preview", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  selectionExport(payload: SelectionExportPayload) {
    return downloadBlob("/api/school/selections/export", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  savedSelections() {
    return request<{ items: SavedSelection[] }>("/api/school/selections");
  },

  createSelection(payload: {
    title: string;
    filters: SelectionFilter[];
    columns: string[];
  }) {
    return request<{ selection: SavedSelection }>("/api/school/selections", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  deleteSelection(id: number) {
    return request<{ ok: boolean }>(`/api/school/selections/${id}`, {
      method: "DELETE",
    });
  },

  savedSelectionExport(id: number) {
    return downloadBlob(`/api/school/selections/${id}/export`);
  },

  teacherDossier(teacherId: string) {
    return request<{ dossier: TeacherDossier }>(
      `/api/school/workers/${encodeURIComponent(teacherId)}/dossier`,
    );
  },

  vacancyFilters() {
    return request<VacancyFiltersMeta>("/api/school/vacancies/meta");
  },

  vacancies(params: {
    scope: "others" | "mine";
    subject?: string;
    areaId?: number;
    school?: string;
    salaryFrom?: string;
    hoursFrom?: string;
    status?: string;
    page?: number;
    limit?: number;
  }) {
    const search = new URLSearchParams();
    search.set("scope", params.scope);
    if (params.subject) search.set("subject", params.subject);
    if (params.areaId) search.set("areaId", String(params.areaId));
    if (params.school) search.set("school", params.school);
    if (params.salaryFrom) search.set("salaryFrom", params.salaryFrom);
    if (params.hoursFrom) search.set("hoursFrom", params.hoursFrom);
    if (params.status) search.set("status", params.status);
    search.set("page", String(params.page ?? 1));
    search.set("limit", String(params.limit ?? 20));
    return request<VacancyListResponse>(`/api/school/vacancies?${search}`);
  },

  vacancy(id: number) {
    return request<VacancyDetail>(`/api/school/vacancies/${id}`);
  },

  createVacancy(payload: VacancyPayload) {
    return request<VacancyDetail>("/api/school/vacancies", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateVacancy(id: number, payload: VacancyPayload) {
    return request<VacancyDetail>(`/api/school/vacancies/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  closeVacancy(id: number) {
    return request<VacancyDetail>(`/api/school/vacancies/${id}/close`, {
      method: "POST",
    });
  },

  schoolPresence() {
    return request<{ ok: boolean }>("/api/school/presence");
  },
  methodistSchools(params: {
    page?: number;
    limit?: number;
    search?: string;
    academicYear?: number;
    filter?: string;
    sort?: string;
    order?: string;
  }) {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    if (params.search) query.set("search", params.search);
    if (params.academicYear) {
      query.set("academicYear", String(params.academicYear));
    }
    if (params.filter) query.set("filter", params.filter);
    if (params.sort) query.set("sort", params.sort);
    if (params.order) query.set("order", params.order);
    return request<import("../types/school").MethodistSchoolsResponse>(
      `/api/methodist/schools?${query.toString()}`,
    );
  },

  methodistCards(params: {
    page?: number;
    limit?: number;
    academicYear?: number;
    schoolId?: number;
    subjectId?: number;
    cardType?: string;
    search?: string;
  }) {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    if (params.academicYear) {
      query.set("academicYear", String(params.academicYear));
    }
    if (params.schoolId) query.set("schoolId", String(params.schoolId));
    if (params.subjectId) query.set("subjectId", String(params.subjectId));
    if (params.cardType) query.set("cardType", params.cardType);
    if (params.search) query.set("search", params.search);
    return request<import("../types/school").MethodistCardsResponse>(
      `/api/methodist/cards?${query.toString()}`,
    );
  },

  methodistCardGroups(params: {
    page?: number;
    limit?: number;
    academicYear?: number;
    schoolId?: number;
    subjectId?: number;
    cardType?: string;
    search?: string;
  }) {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    if (params.academicYear) query.set("academicYear", String(params.academicYear));
    if (params.schoolId) query.set("schoolId", String(params.schoolId));
    if (params.subjectId) query.set("subjectId", String(params.subjectId));
    if (params.cardType) query.set("cardType", params.cardType);
    if (params.search) query.set("search", params.search);
    return request<import("../types/school").MethodistCardGroupsResponse>(
      `/api/methodist/cards/grouped?${query.toString()}`,
    );
  },

  methodistCardDetail(cardId: number) {
    return request<import("../types/school").EvaluationDetail>(
      `/api/methodist/cards/${cardId}`,
    );
  },


  schoolMethodistEvaluations(params: {
    page?: number;
    limit?: number;
    academicYear?: number;
    search?: string;
    cardType?: string;
  }) {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    if (params.academicYear) query.set("academicYear", String(params.academicYear));
    if (params.search) query.set("search", params.search);
    if (params.cardType) query.set("cardType", params.cardType);
    return request<import("../types/school").SchoolMethodistEvaluationsResponse>(
      `/api/school/methodist-evaluations?${query.toString()}`,
    );
  },

  schoolMethodistEvaluationDetail(cardId: number) {
    return request<import("../types/school").EvaluationDetail>(
      `/api/school/methodist-evaluations/${cardId}`,
    );
  },

  methodistEvaluationOptions() {
    return request<import("../types/school").MethodistTeachersResponse>(
      "/api/methodist/evaluation-options",
    );
  },

  methodistOwnCards(params: {
    page?: number;
    limit?: number;
    academicYear?: number;
    schoolId?: number;
    subjectId?: number;
    cardType?: string;
    search?: string;
  }) {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    if (params.academicYear) query.set("academicYear", String(params.academicYear));
    if (params.schoolId) query.set("schoolId", String(params.schoolId));
    if (params.subjectId) query.set("subjectId", String(params.subjectId));
    if (params.cardType) query.set("cardType", params.cardType);
    if (params.search) query.set("search", params.search);
    return request<import("../types/school").MethodistCardsResponse>(
      `/api/methodist/my-cards?${query.toString()}`,
    );
  },

  methodistOwnCardGroups(params: {
    page?: number;
    limit?: number;
    academicYear?: number;
    schoolId?: number;
    subjectId?: number;
    cardType?: string;
    search?: string;
  }) {
    const query = new URLSearchParams();
    if (params.page) query.set("page", String(params.page));
    if (params.limit) query.set("limit", String(params.limit));
    if (params.academicYear) query.set("academicYear", String(params.academicYear));
    if (params.schoolId) query.set("schoolId", String(params.schoolId));
    if (params.subjectId) query.set("subjectId", String(params.subjectId));
    if (params.cardType) query.set("cardType", params.cardType);
    if (params.search) query.set("search", params.search);
    return request<import("../types/school").MethodistCardGroupsResponse>(
      `/api/methodist/my-cards/grouped?${query.toString()}`,
    );
  },

  createMethodistEvaluation(payload: import("../types/school").MethodistEvaluationPayload) {
    return request<{ ok: boolean; id: number }>("/api/methodist/my-cards", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  methodistOwnCardDetail(cardId: number) {
    return request<import("../types/school").EvaluationDetail>(
      `/api/methodist/my-cards/${cardId}`,
    );
  },

  deleteMethodistEvaluation(cardId: number) {
    return request<{ ok: boolean }>(`/api/methodist/my-cards/${cardId}`, {
      method: "DELETE",
    });
  },

  changeSchoolPassword(password: string, confirmPassword: string) {
    return request<{ ok: boolean; message: string; email: string }>(
      "/api/school/password",
      {
        method: "POST",
        body: JSON.stringify({ password, confirmPassword }),
      },
    );
  },

  schoolSubscription() {
    return request<SchoolSubscriptionOverview>("/api/school/subscription");
  },

  schoolRenewal() {
    return request<{ request: SchoolRenewalRequest | null }>(
      "/api/school/subscription/renewal",
    );
  },

  checkSchoolPayment() {
    return request<{
      request: SchoolRenewalRequest | null;
      overview: SchoolSubscriptionOverview;
    }>("/api/school/subscription/payment-check", { method: "POST" });
  },

  submitSchoolRenewal(payload: SubmitRenewalPayload) {
    return request<{ request: SchoolRenewalRequest }>(
      "/api/school/subscription/renewal",
      { method: "POST", body: JSON.stringify(payload) },
    );
  },

  schoolContractData() {
    return request<SchoolContractData>("/api/school/contract-data");
  },

  saveSchoolContractData(payload: SubmitRenewalPayload) {
    return request<SchoolContractData>("/api/school/contract-data", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  downloadSchoolRenewalDocument(requestId: number) {
    return downloadFile(
      `/api/school/subscription/renewal/${requestId}/contract`,
      "Договор-и-акт-Таллам.pdf",
    );
  },

  adminRenewalQueueCount() {
    return request<{ awaitingConfirmation: number }>(
      "/api/admin/renewals/pending-count",
    );
  },

  adminFeedbackUnread() {
    return request<{ unread: number }>("/api/admin/feedback/unread-count");
  },

  adminRecoveryUnread() {
    return request<{ unread: number }>("/api/admin/recovery/unread-count");
  },

  adminRecoveryRequests(status: "all" | AdminRecoveryStatus = "all") {
    const search = new URLSearchParams();
    if (status !== "all") search.set("status", status);
    const query = search.toString();
    return request<{ items: AdminRecoveryRequest[] }>(
      `/api/admin/recovery${query ? `?${query}` : ""}`,
    );
  },

  markAdminRecoveryDone(requestId: number) {
    return request<AdminRecoveryRequest>(
      `/api/admin/recovery/${requestId}/done`,
      { method: "POST" },
    );
  },

  adminVacancies(params: { page?: number; limit?: number }) {
    const search = new URLSearchParams();
    search.set("page", String(params.page ?? 1));
    search.set("limit", String(params.limit ?? 20));
    return request<VacancyListResponse>(`/api/admin/vacancies?${search}`);
  },

  adminFeedbackConversations() {
    return request<{ items: AdminSupportConversation[] }>(
      "/api/admin/feedback",
    );
  },

  adminFeedbackThread(schoolId: number) {
    return request<SupportThread>(`/api/admin/feedback/${schoolId}`);
  },

  replyAdminFeedback(schoolId: number, payload: { message: string }) {
    return request<SupportThread>(`/api/admin/feedback/${schoolId}`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  adminRenewals(params?: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
    manualOnly?: boolean;
  }) {
    const search = new URLSearchParams();
    if (params?.page) search.set("page", String(params.page));
    if (params?.limit) search.set("limit", String(params.limit));
    if (params?.status) search.set("status", params.status);
    if (params?.search) search.set("search", params.search);
    if (params?.manualOnly) search.set("manualOnly", "1");
    const query = search.toString();
    return request<AdminRenewalsResponse>(
      `/api/admin/renewals${query ? `?${query}` : ""}`,
    );
  },

  adminRenewal(requestId: number) {
    return request<{ request: AdminRenewalRequest }>(
      `/api/admin/renewals/${requestId}`,
    );
  },

  payAdminRenewal(requestId: number) {
    return request<{ request: AdminRenewalRequest }>(
      `/api/admin/renewals/${requestId}/pay`,
      { method: "POST" },
    );
  },

  downloadAdminRenewalDocument(requestId: number) {
    return downloadFile(
      `/api/admin/renewals/${requestId}/contract`,
      "Договор-и-акт-Таллам.pdf",
    );
  },

  createAdminManualActivation(schoolId: number, payload: FormData) {
    return requestForm<AdminSchoolDetail>(
      `/api/admin/subscriptions/${schoolId}/manual-activation`,
      payload,
    );
  },

  downloadAdminManualActivationDocument(activationId: number) {
    return downloadFile(
      `/api/admin/manual-activations/${activationId}/document`,
      "Платежка.pdf",
    );
  },

  adminAiUsage() {
    return request<AiAdminUsage>("/api/admin/ai-usage");
  },

  adminAiQuestions(params?: {
    page?: number;
    limit?: number;
    search?: string;
  }) {
    const search = new URLSearchParams();
    if (params?.page) search.set("page", String(params.page));
    if (params?.limit) search.set("limit", String(params.limit));
    if (params?.search) search.set("search", params.search);
    const query = search.toString();
    return request<AiJournalResponse>(
      `/api/admin/ai-questions${query ? `?${query}` : ""}`,
    );
  },

  adminAiSuggestions() {
    return request<{ items: AiSuggestionEntry[] }>(
      "/api/admin/ai-suggestions",
    );
  },

  adminAiRepeated(days = 30) {
    return request<{ items: AiRepeatedQuery[] }>(
      `/api/admin/ai-repeated?days=${days}`,
    );
  },

  adminAiPurge(payload: { confirm: string; days: number }) {
    return request<{
      days: number;
      deletedQuestions: number;
      deletedToolCalls: number;
    }>("/api/admin/ai-questions/purge", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  schoolWorkers(params?: { page?: number; limit?: number }) {
    const search = new URLSearchParams();
    if (params?.page) {
      search.set("page", String(params.page));
    }
    if (params?.limit) {
      search.set("limit", String(params.limit));
    }

    const query = search.toString();
    return request<WorkersResponse>(
      `/api/school/workers${query ? `?${query}` : ""}`,
    );
  },

  schoolWorkerFormOptions() {
    return request<WorkerFormOptions>("/api/school/workers/form-options");
  },

  downloadWorkerImportTemplate() {
    return downloadFile(
      "/api/school/workers/import/template",
      "Шаблон_импорта_работников.xlsx",
    );
  },

  validateWorkerImport(file: File, projectId: number) {
    const body = new FormData();
    body.append("file", file);
    body.append("projectId", String(projectId));
    return requestForm<import("../types/school").ImportValidation>(
      "/api/school/workers/import/validate",
      body,
    );
  },

  importWorkerFile(file: File, projectId: number) {
    const body = new FormData();
    body.append("file", file);
    body.append("projectId", String(projectId));
    return requestForm<{
      imported: number;
      validation: import("../types/school").ImportValidation;
    }>("/api/school/workers/import", body);
  },

  createSchoolWorker(payload: CreateTeacherPayload) {
    return request<{ teacher: import("../types/school").TeacherListItem }>(
      "/api/school/workers",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
  },

  schoolWorker(teacherId: string) {
    return request<TeacherDetailResponse>(`/api/school/workers/${teacherId}`);
  },

  updateSchoolWorker(teacherId: string, payload: UpdateTeacherPayload) {
    return request<TeacherDetailResponse>(`/api/school/workers/${teacherId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  addWorkerToProject(teacherId: string, projectId: number) {
    return request<TeacherDetailResponse>(
      `/api/school/workers/${teacherId}/projects/${projectId}`,
      { method: "POST" },
    );
  },

  removeWorkerFromProject(teacherId: string, projectId: number) {
    return request<TeacherDetailResponse>(
      `/api/school/workers/${teacherId}/projects/${projectId}`,
      { method: "DELETE" },
    );
  },

  workerDeletionPreview(teacherId: string) {
    return request<TeacherDeletionPreviewResponse>(
      `/api/school/workers/${teacherId}/deletion-preview`,
    );
  },

  deleteSchoolWorker(teacherId: string) {
    return request<TeacherDeletionResponse>(`/api/school/workers/${teacherId}`, {
      method: "DELETE",
    });
  },

  schoolAnalytics(params: {
    cardType: AnalyticsCardType;
    academicYear?: number;
  }) {
    return request<SchoolAnalyticsResponse>(
      `/api/school/analytics?${analyticsQuery(params)}`,
    );
  },

  teacherAnalytics(
    teacherId: string,
    params: { cardType: AnalyticsCardType; academicYear?: number },
  ) {
    return request<TeacherAnalyticsResponse>(
      `/api/school/projects/lesson-analysis/teachers/${teacherId}/analytics?${analyticsQuery(params)}`,
    );
  },

  async downloadWorkersBank() {
    const response = await fetch("/api/school/workers/export", {
      credentials: "include",
    });

    if (!response.ok) {
      if (response.status === 401) {
        handleUnauthorizedResponse("/api/school/workers/export");
      }
      const data = await response.json().catch(() => ({}));
      throw new Error(
        typeof data.error === "string" ? data.error : "Ошибка скачивания",
      );
    }

    const blob = await response.blob();
    const disposition = response.headers.get("Content-Disposition") ?? "";
    const match = disposition.match(/filename\*=UTF-8''(.+)/);
    const filename = match
      ? decodeURIComponent(match[1])
      : `Список - ${new Date().getFullYear()}.xlsx`;

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  },

  schoolLessonAnalysis() {
    return request<LessonAnalysisResponse>("/api/school/projects/lesson-analysis");
  },

  schoolLessonAnalysisTeacher(
    teacherId: string,
    filters?: { source?: string; discipline?: string },
  ) {
    const search = new URLSearchParams();
    if (filters?.source) {
      search.set("source", filters.source);
    }
    if (filters?.discipline) {
      search.set("discipline", filters.discipline);
    }
    const query = search.toString();
    return request<ProjectTeacherProfileResponse>(
      `/api/school/projects/lesson-analysis/teachers/${teacherId}${
        query ? `?${query}` : ""
      }`,
    );
  },

  createLessonAnalysisEvaluation(
    teacherId: string,
    payload: CreateEvaluationPayload,
  ) {
    return request<{ cardId: number }>(
      `/api/school/projects/lesson-analysis/teachers/${teacherId}/cards`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
  },

  schoolLessonAnalysisEvaluation(teacherId: string, cardId: number) {
    return request<EvaluationDetail>(
      `/api/school/projects/lesson-analysis/teachers/${teacherId}/cards/${cardId}`,
    );
  },

  downloadEvaluationRecommendations(teacherId: string, cardId: number) {
    return downloadFile(
      `/api/school/projects/lesson-analysis/teachers/${teacherId}/cards/${cardId}/recommendations`,
      "rekomendacii.pdf",
    );
  },

  updateLessonAnalysisEvaluationComment(
    teacherId: string,
    cardId: number,
    payload: {
      commentHtml: string;
      sourceFio?: string;
      positionName?: string;
      sourceWorkplace?: string;
    },
  ) {
    return request<{
      commentHtml: string | null;
      evaluatorLabel?: string;
      hasEvaluatorIdentity?: boolean;
    }>(
      `/api/school/projects/lesson-analysis/teachers/${teacherId}/cards/${cardId}/comment`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      },
    );
  },

  emailLessonAnalysisEvaluation(
    teacherId: string,
    cardId: number,
    email: string,
    saveEmail = false,
  ) {
    return request<{
      ok: boolean;
      previewUrl?: string | null;
      emailSaved?: boolean;
    }>(
      `/api/school/projects/lesson-analysis/teachers/${teacherId}/cards/${cardId}/email`,
      {
        method: "POST",
        body: JSON.stringify({ email, saveEmail }),
      },
    );
  },

  deleteLessonAnalysisEvaluation(teacherId: string, cardId: number) {
    return request<{ ok: boolean }>(
      `/api/school/projects/lesson-analysis/teachers/${teacherId}/cards/${cardId}`,
      { method: "DELETE" },
    );
  },

  requestPasswordResetEmail(payload: {
    email: string;
    captchaId: string;
    captchaAnswer: string;
    website?: string;
  }) {
    return request<{ ok: boolean; message: string }>(
      "/api/auth/forgot-password/email",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
  },

  forgotPassword(payload: {
    email: string;
    phone: string;
    captchaId: string;
    captchaAnswer: string;
    website?: string;
  }) {
    return request<{ ok: boolean; message: string }>("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  recoveryCaptcha() {
    return request<{ captchaId: string; imageSvg: string }>(
      "/api/auth/recovery-captcha",
    );
  },

  validateResetToken(token: string) {
    return request<{ valid: boolean; schoolName: string }>(
      `/api/auth/reset-password/${token}`,
    );
  },

  resetPassword(token: string, password: string, confirmPassword: string) {
    return request<{ ok: boolean; message: string }>(
      `/api/auth/reset-password/${token}`,
      {
        method: "POST",
        body: JSON.stringify({ password, confirmPassword }),
      },
    );
  },
};
