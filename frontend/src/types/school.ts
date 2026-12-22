export interface ProjectMembership {
  id: number;
  name: string;
  isMember: boolean;
}

export interface TeacherListItem {
  id: string;
  surname: string;
  firstname: string;
  patronymic: string | null;
  fullName: string;
  phone: string | null;
  email: string | null;
  position: string | null;
  projectLabels: string[];
}

export interface SchoolSignals {
  neverEvaluated: number;
  attention: number;
  staleEvaluated: number;
}

export interface SchoolDashboard {
  schoolName: string | null;
  teachersCount: number;
  schoolId: number;
  evaluations: {
    years: Array<{ year: number; count: number }>;
    total: number;
  };
  signals: SchoolSignals | null;
}

export type SupportAuthorRole = "school" | "admin";

export interface SupportAttachment {
  id: number;
  originalName: string;
  mimeType: string;
  size: number;
}

export interface SupportMessage {
  id: number;
  schoolId: number;
  authorRole: SupportAuthorRole;
  authorEmail: string;
  message: string;
  createdAt: string;
  attachments: SupportAttachment[];
}

export interface SupportThread {
  schoolId: number;
  schoolName: string;
  messages: SupportMessage[];
}

export interface SchoolProfile {
  schoolId: number;
  schoolName: string;
  areaName: string;
  email: string;
}

export type SchoolSubscriptionPageStatus =
  | "active"
  | "expiring"
  | "expired"
  | "scheduled"
  | "blocked"
  | "missing";

export interface SchoolBankDetails {
  recipient: string;
  inn: string;
  kpp: string;
  account: string;
  personalAccount: string;
  bankName: string;
  bik: string;
  correspondentAccount: string;
  kbk: string;
  oktmo: string;
  purpose: string;
  contractNumber: string | null;
  directorFullName: string | null;
  amount: number;
  amountLabel: string;
  paymentNotice: string;
}

export interface SchoolSubscriptionOverview {
  schoolId: number;
  schoolName: string;
  status: SchoolSubscriptionPageStatus;
  title: string;
  description: string;
  cabinetLocked: boolean;
  needsPayment: boolean;
  paymentReady: boolean;
  startsOn: string | null;
  endsOn: string | null;
  daysLeft: number | null;
  totalDays: number | null;
  elapsedDays: number | null;
  progressPercent: number | null;
  phone: string | null;
  qrPayload: string | null;
  qrImage: string | null;
  bank: SchoolBankDetails | null;
}

export type RenewalStatus =
  | "pending"
  | "documents_ready"
  | "paid"
  | "cancelled";

export interface RenewalCustomerData {
  fullName: string;
  phone: string;
  passportSeries: string;
  passportNumber: string;
  passportIssuedBy: string;
  passportIssuedOn: string;
  divisionCode: string;
  residentialAddress: string;
  inn: string;
}

export interface SchoolRenewalRequest {
  id: number;
  schoolId: number;
  schoolName: string;
  status: RenewalStatus;
  contractNumber: string | null;
  invoiceNumber: string | null;
  issuedOn: string | null;
  startsOn: string | null;
  endsOn: string | null;
  consentAt: string;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
  customer: RenewalCustomerData;
}

export interface SubmitRenewalPayload extends RenewalCustomerData {
  consent: boolean;
}

export interface WorkerFormOptions {
  genders: Array<{ id: number; title: string }>;
  educationLevels: Array<{ id: number; title: string }>;
  positions: Array<{ id: number; title: string }>;
  categories: Array<{ id: number; title: string }>;
  disciplines: Array<{ id: number; title: string }>;
  projects: Array<{ id: number; name: string }>;
}

export interface CreateTeacherPayload {
  surname: string;
  firstname: string;
  patronymic?: string;
  birthday: string;
  snils?: string;
  genderId: number;
  specialty?: string;
  educationLevelId: number;
  diploma?: string;
  positionId: number;
  totalExperience?: number;
  teachingExperience?: number;
  categoryId?: number;
  phone?: string;
  email?: string;
  disciplineIds?: number[];
  kpkPlace?: string;
  kpkYear?: string;
  projectId: number;
}

export type UpdateTeacherPayload = Omit<CreateTeacherPayload, "projectId">;

export interface TeacherDetail {
  id: string;
  surname: string;
  firstname: string;
  patronymic: string | null;
  fullName: string;
  birthday: string;
  snils: string | null;
  genderId: number;
  genderTitle: string | null;
  specialty: string | null;
  educationLevelId: number;
  educationLevelTitle: string | null;
  diploma: string | null;
  positionId: number;
  positionTitle: string | null;
  totalExperience: number | null;
  teachingExperience: number | null;
  categoryId: number | null;
  categoryTitle: string | null;
  phone: string | null;
  email: string | null;
  avatar: string | null;
  disciplineIds: number[];
  disciplines: Array<{ id: number; title: string }>;
  kpkPlace: string | null;
  kpkYear: string | null;
  activeProjects: Array<{ id: number; name: string }>;
  projectMemberships: ProjectMembership[];
}

export interface TeacherDetailResponse {
  teacher: TeacherDetail;
}

export interface TeacherDeletionSummary {
  teacherId: string;
  fullName: string;
  evaluations: number;
  comments: number;
  projects: number;
}

export interface TeacherDeletionPreviewResponse {
  preview: TeacherDeletionSummary;
}

export interface TeacherDeletionResponse {
  deleted: TeacherDeletionSummary;
}

export type WorkersPageLimit = 20 | 50 | 100;

export interface WorkersResponse {
  teachers: TeacherListItem[];
  total: number;
  page: number;
  limit: WorkersPageLimit;
}

export interface LessonAnalysisResponse {
  project: { id: number; name: string } | null;
  teachers: TeacherListItem[];
  candidates: TeacherListItem[];
}

export interface EvaluationListItem {
  id: number;
  date: string;
  dateLabel: string;
  academicYearStart: number;
  disciplineId: number;
  disciplineTitle: string;
  classLabel: string;
  sourceId: number;
  sourceLabel: string;
  cardType: number;
  cardTypeLabel: string;
  cardLinkType: "full" | "method";
}

export type EvaluationCardType = "full" | "method";

export interface AcademicYearTab {
  startYear: number;
  label: string;
}

export interface ProjectTeacherProfileResponse {
  project: { id: number; name: string };
  teacher: {
    id: string;
    fullName: string;
    position: string | null;
  };
  filters: {
    sources: Array<{ id: number; title: string }>;
    disciplines: Array<{ id: number; title: string }>;
  };
  academicYears: AcademicYearTab[];
  currentAcademicYearStart: number;
  schoolName: string;
  evaluations: EvaluationListItem[];
}

export interface EvaluationBlockResult {
  id: string;
  title: string;
  percent: number;
  level: string;
  levelStyle: "success" | "good" | "danger";
}

export interface EvaluationDetail {
  id: number;
  cardType: EvaluationCardType;
  cardTypeLabel: string;
  date: string;
  dateLabel: string;
  thema: string;
  disciplineTitle: string;
  classLabel: string;
  sourceId: number;
  sourceLabel: string;
  evaluatorLabel: string;
  hasEvaluatorIdentity: boolean;
  teacher: {
    id: string;
    fullName: string;
    position: string | null;
    email: string | null;
  };
  schoolName: string;
  areaName: string | null;
  scores: Record<string, number>;
  displayedScores: Record<string, string>;
  blocks: EvaluationBlockResult[];
  commentHtml: string | null;
}

export interface CreateEvaluationPayload {
  cardType: EvaluationCardType;
  disciplineId: number;
  classId: number;
  literClass?: string;
  sourceId: number;
  dateCreate: string;
  thema: string;
  sourceFio?: string;
  positionName?: string;
  sourceWorkplace?: string;
  commentHtml?: string;
  scores: Record<string, number>;
}

export interface SchoolContractData {
  required: boolean;
  requestId: number | null;
  status: RenewalStatus | null;
  customer: RenewalCustomerData;
  submitted: boolean;
  documentAvailable: boolean;
  contractNumber: string | null;
  issuedOn: string | null;
  startsOn: string | null;
  endsOn: string | null;
  amount: number | null;
  paidOn: string | null;
}


export interface ImportRowError {
  row: number;
  field?: string;
  message: string;
}

export interface ImportPreviewRow {
  row: number;
  fio: string;
  birthday: string;
  position: string;
  education: string;
  disciplines: string;
}

export interface ImportValidation {
  ok: boolean;
  total: number;
  valid: number;
  errors: ImportRowError[];
  preview: ImportPreviewRow[];
}

export interface MethodistSchoolRow {
  id: number;
  schoolName: string;
  area: string;
  teachersCount: number;
  evaluatedTeachers: number;
  coveragePercent: number | null;
  cardsCount: number;
  lastCardAt: string | null;
}

export interface MethodistOption {
  id: number;
  title: string;
}

export interface MethodistSchoolOption {
  id: number;
  name: string;
}

export type MethodistSchoolFilter =
  | "all"
  | "withoutCards"
  | "withoutTeachers"
  | "fullCoverage";

export type MethodistSchoolSort =
  | "name"
  | "teachers"
  | "coverage"
  | "cards"
  | "last";

export interface MethodistSchoolsResponse {
  area: string;
  subjects: string[];
  subjectOptions: MethodistOption[];
  schoolOptions: MethodistSchoolOption[];
  academicYear: { startYear: number; label: string };
  academicYears: number[];
  summary: {
    schools: number;
    teachers: number;
    evaluatedTeachers: number;
    coveragePercent: number | null;
    cards: number;
  };
  counts: {
    all: number;
    withoutCards: number;
    withoutTeachers: number;
    fullCoverage: number;
  };
  filter: MethodistSchoolFilter;
  sort: MethodistSchoolSort;
  order: "asc" | "desc";
  items: MethodistSchoolRow[];
  pagination: { page: number; limit: number; total: number };
}

export interface MethodistCardRow {
  id: number;
  teacherId: string;
  teacherName: string;
  schoolId: number;
  schoolName: string;
  discipline: string;
  theme: string;
  classLabel: string;
  cardType: "full" | "method";
  date: string;
  score: { sum: number; max: number; percent: number };
}

export interface MethodistCardsResponse {
  area: string;
  subjects: string[];
  subjectOptions: MethodistOption[];
  schoolOptions: MethodistSchoolOption[];
  academicYear: { startYear: number; label: string };
  academicYears: number[];
  school: { id: number; name: string } | null;
  items: MethodistCardRow[];
  pagination: { page: number; limit: number; total: number };
}

export interface MethodistTeacherOption {
  id: string;
  fullName: string;
  schoolId: number;
  schoolName: string;
  subjects: Array<{ id: number; title: string }>;
}

export interface MethodistTeachersResponse {
  area: string;
  teachers: MethodistTeacherOption[];
}

export interface MethodistEvaluationPayload {
  teacherId: string;
  disciplineId: number;
  cardType: "full" | "method";
  classId: number;
  literClass?: string;
  dateCreate: string;
  thema: string;
  scores: Record<string, number>;
}

export interface SchoolMethodistEvaluationItem {
  id: number;
  teacherId: string;
  teacherName: string;
  subject: string;
  theme: string;
  classLabel: string;
  cardType: "full" | "method";
  date: string;
  score: { sum: number; max: number; percent: number };
  methodistName: string;
}

export interface SchoolMethodistEvaluationsResponse {
  items: SchoolMethodistEvaluationItem[];
  pagination: { page: number; limit: number; total: number };
  academicYear: { startYear: number; label: string };
  academicYears: number[];
}

export interface MethodistCardGroup {
  teacherId: string;
  teacherName: string;
  schoolId: number;
  schoolName: string;
  disciplines: string[];
  cardsCount: number;
  lastCard: MethodistCardRow;
  cards: MethodistCardRow[];
}

export interface MethodistCardGroupsResponse
  extends Omit<MethodistCardsResponse, "items"> {
  groups: MethodistCardGroup[];
  totalCards: number;
}
