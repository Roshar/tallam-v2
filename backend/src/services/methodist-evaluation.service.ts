import type { ResultSetHeader } from "mysql2";
import { query } from "../db/pool.js";
import { CARD_SCALES, percentOf } from "./evaluation-scale.js";
import {
  currentAcademicStartYear,
  loadMethodistContext,
  loadSchoolOptions,
  type AcademicYearInfo,
  type MethodistCardGroup,
  type MethodistCardGroupsResult,
  type MethodistCardRow,
  type MethodistCardsResult,
  type MethodistContext,
  type MethodistSchoolOption,
} from "./methodist.service.js";

const OPTIONAL_KEYS = new Set([
  "k_1_7",
  "k_2_10",
  "k_2_11",
  "k_2_19",
  "k_2_20",
  "k_4_3",
]);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

let schemaReady: Promise<void> | null = null;

export class MethodistEvaluationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MethodistEvaluationError";
  }
}

export async function ensureMethodistEvaluationSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = query(`
      CREATE TABLE IF NOT EXISTS methodist_evaluations (
        id bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
        methodist_id bigint(20) UNSIGNED NOT NULL,
        teacher_id varchar(150) NOT NULL,
        school_id int(11) NOT NULL,
        discipline_id int(11) NOT NULL,
        card_type tinyint(4) NOT NULL,
        thema varchar(500) NOT NULL,
        class_id int(11) NOT NULL,
        liter_class varchar(20) NOT NULL DEFAULT '',
        evaluation_date date NOT NULL,
        scores_json longtext NOT NULL,
        created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_meth_eval_methodist (methodist_id, evaluation_date),
        KEY idx_meth_eval_school (school_id, evaluation_date),
        KEY idx_meth_eval_teacher (teacher_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `).then(() => undefined).catch((error) => {
      schemaReady = null;
      throw error;
    });
  }
  await schemaReady;
}

function normalizeLimit(value: number): number {
  return value === 50 || value === 100 ? value : 20;
}

function normalizeYear(value: number | undefined, current: number): number {
  return Number.isInteger(value) && (value ?? 0) >= 2000 && (value ?? 0) <= current + 1
    ? (value as number)
    : current;
}

function toIsoDate(value: Date | string): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function dateLabel(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("ru-RU", { dateStyle: "long" }).format(date);
}

function formatClass(classId: number, liter: string | null): string {
  if (!classId) return "";
  return liter ? `${classId} «${liter}»` : String(classId);
}

function parseScores(cardType: "full" | "method", input: unknown): Record<string, number> {
  const keys = CARD_SCALES[cardType].keys;
  if (!input || typeof input !== "object") {
    throw new MethodistEvaluationError("Не переданы баллы по критериям");
  }
  const raw = input as Record<string, unknown>;
  const scores: Record<string, number> = {};
  for (const key of keys) {
    const value = raw[key];
    if (value === undefined || value === null || value === "") {
      throw new MethodistEvaluationError("Заполните все критерии оценки");
    }
    const number = Number(value);
    if (!Number.isInteger(number) || number < -1 || number > 2) {
      throw new MethodistEvaluationError("Некорректный балл в критерии");
    }
    if (number === -1 && !OPTIONAL_KEYS.has(key)) {
      throw new MethodistEvaluationError("Некорректный балл в критерии");
    }
    scores[key] = number;
  }
  return scores;
}

function scoreSum(scores: Record<string, number>, cardType: "full" | "method"): number {
  return CARD_SCALES[cardType].keys.reduce((sum, key) => sum + Number(scores[key] ?? 0), 0);
}

function levelForPercent(percent: number): {
  level: string;
  levelStyle: "success" | "good" | "danger";
} {
  if (percent >= 75) return { level: "Выше базового уровня", levelStyle: "success" };
  if (percent >= 50) return { level: "Базовый уровень", levelStyle: "good" };
  return { level: "Ниже базового уровня (критический)", levelStyle: "danger" };
}

function block(id: string, title: string, keys: string[], max: number, scores: Record<string, number>) {
  const sum = keys.reduce((total, key) => total + Number(scores[key] ?? 0), 0);
  const percent = percentOf(sum, max);
  return { id, title, percent, ...levelForPercent(percent) };
}

function buildDetail(row: {
  id: number;
  methodist_id: number;
  teacher_id: string;
  school_id: number;
  discipline_id: number;
  card_type: number;
  thema: string;
  class_id: number;
  liter_class: string | null;
  evaluation_date: Date | string;
  scores_json: string;
  surname: string;
  firstname: string;
  patronymic: string | null;
  teacher_email: string | null;
  teacher_position: string | null;
  school_name: string;
  area_name: string | null;
  discipline_title: string;
  methodist_surname: string;
  methodist_firstname: string;
  methodist_patronymic: string | null;
  methodist_position: string | null;
}) {
  const cardType: "full" | "method" = Number(row.card_type) === 2 ? "method" : "full";
  const parsed = JSON.parse(row.scores_json) as Record<string, unknown>;
  const scores: Record<string, number> = {};
  for (const key of CARD_SCALES[cardType].keys) {
    scores[key] = Number(parsed[key] ?? 0);
  }
  const displayedScores: Record<string, string> = {};
  for (const [key, value] of Object.entries(scores)) {
    displayedScores[key] =
      OPTIONAL_KEYS.has(key) && value === -1
        ? "0"
        : OPTIONAL_KEYS.has(key) && value === 0
          ? "—"
          : String(value);
  }
  const dateIso = toIsoDate(row.evaluation_date);
  const meta = { scores, cards: CARD_SCALES[cardType] };
  const blocks =
    cardType === "full"
      ? [
          block("subject", "1. ПРЕДМЕТНЫЕ КОМПЕТЕНЦИИ", CARD_SCALES.full.keys.slice(0, 7), 13, scores),
          block("method", "2. МЕТОДИЧЕСКИЕ КОМПЕТЕНЦИИ", CARD_SCALES.method.keys, 33, scores),
          block("psycho", "3. ПСИХОЛОГО-ПЕДАГОГИЧЕСКИЕ КОМПЕТЕНЦИИ", ["k_3_1", "k_3_2", "k_3_3"], 6, scores),
          block("comm", "4. КОММУНИКАТИВНЫЕ КОМПЕТЕНЦИИ", ["k_4_1", "k_4_2", "k_4_3"], 6, scores),
        ]
      : [block("method", "1. МЕТОДИЧЕСКИЕ КОМПЕТЕНЦИИ", CARD_SCALES.method.keys, 33, scores)];

  const methodistName = [
    row.methodist_surname,
    row.methodist_firstname,
    row.methodist_patronymic,
  ]
    .filter(Boolean)
    .join(" ");
  const teacherName = [row.surname, row.firstname, row.patronymic]
    .filter(Boolean)
    .join(" ");
  return {
    id: Number(row.id),
    cardType,
    cardTypeLabel:
      cardType === "method"
        ? "Карта №2 (Методические компетенции)"
        : "Карта №1 (Комплексная)",
    date: dateIso,
    dateLabel: dateLabel(dateIso),
    thema: row.thema,
    disciplineTitle: row.discipline_title,
    classLabel: formatClass(Number(row.class_id), row.liter_class),
    sourceId: 1,
    sourceLabel: "Оценка методиста",
    evaluatorLabel: [methodistName, row.methodist_position].filter(Boolean).join(", "),
    hasEvaluatorIdentity: true,
    teacher: {
      id: row.teacher_id,
      fullName: teacherName,
      position: row.teacher_position,
      email: row.teacher_email,
    },
    schoolName: row.school_name,
    areaName: row.area_name,
    scores,
    displayedScores,
    blocks,
    commentHtml: null,
    _scoreSum: scoreSum(scores, cardType),
    _scoreMax: meta.cards.max,
  };
}

async function loadMethodistSubjectIds(context: MethodistContext): Promise<number[]> {
  return context.subjects.map((item) => item.id);
}

export async function listMethodistTeachers(methodistId: number) {
  const context = await loadMethodistContext(methodistId);
  if (!context) return null;
  const subjectIds = await loadMethodistSubjectIds(context);
  const inClause = subjectIds.length ? subjectIds.map(() => "?").join(", ") : "NULL";
  const rows = await query<
    Array<{
      id_teacher: string;
      surname: string;
      firstname: string;
      patronymic: string | null;
      school_id: number;
      school_name: string;
      discipline_id: number;
      title_discipline: string;
    }>
  >(
    `SELECT DISTINCT t.id_teacher, t.surname, t.firstname, t.patronymic,
       t.school_id, s.school_name, dt.id_discipline AS discipline_id,
       dt.title_discipline
     FROM teachers t
     JOIN schools s ON s.id_school = t.school_id
     JOIN discipline_middleware dm ON dm.teacher_id = t.id_teacher
     JOIN discipline_title dt ON dt.id_discipline = dm.discipline_id
     WHERE s.area_id = ? AND dm.discipline_id IN (${inClause})
     ORDER BY s.school_name, t.surname, t.firstname, dt.title_discipline`,
    [context.areaId, ...subjectIds],
  );
  const byTeacher = new Map<
    string,
    {
      id: string;
      fullName: string;
      schoolId: number;
      schoolName: string;
      subjects: Array<{ id: number; title: string }>;
    }
  >();
  for (const row of rows) {
    let item = byTeacher.get(row.id_teacher);
    if (!item) {
      item = {
        id: row.id_teacher,
        fullName: [row.surname, row.firstname, row.patronymic].filter(Boolean).join(" "),
        schoolId: Number(row.school_id),
        schoolName: row.school_name,
        subjects: [],
      };
      byTeacher.set(row.id_teacher, item);
    }
    if (!item.subjects.some((subject) => subject.id === Number(row.discipline_id))) {
      item.subjects.push({ id: Number(row.discipline_id), title: row.title_discipline });
    }
  }
  return {
    area: context.area,
    teachers: [...byTeacher.values()],
  };
}

export async function createMethodistEvaluation(input: {
  methodistId: number;
  teacherId: string;
  disciplineId: number;
  cardType: string;
  classId: number;
  literClass?: string;
  dateCreate: string;
  thema: string;
  scores: unknown;
}) {
  await ensureMethodistEvaluationSchema();
  const context = await loadMethodistContext(input.methodistId);
  if (!context) throw new MethodistEvaluationError("Кабинет методиста недоступен");
  const cardType = input.cardType === "full" ? "full" : input.cardType === "method" ? "method" : null;
  if (!cardType) throw new MethodistEvaluationError("Выберите тип карты");
  const dateCreate = String(input.dateCreate ?? "").trim();
  if (!DATE_RE.test(dateCreate) || Number.isNaN(new Date(`${dateCreate}T00:00:00`).getTime())) {
    throw new MethodistEvaluationError("Укажите корректную дату урока");
  }
  const thema = String(input.thema ?? "").trim();
  if (!thema || thema.length > 500) throw new MethodistEvaluationError("Укажите тему урока");
  const classId = Number(input.classId);
  if (!Number.isInteger(classId) || classId < 1 || classId > 11) {
    throw new MethodistEvaluationError("Выберите класс");
  }
  const literClass = String(input.literClass ?? "").trim().slice(0, 20);
  const teacherId = String(input.teacherId ?? "").trim();
  if (!teacherId) throw new MethodistEvaluationError("Выберите педагога");
  const disciplineId = Number(input.disciplineId);
  if (!Number.isInteger(disciplineId)) throw new MethodistEvaluationError("Выберите предмет");

  const teacherRows = await query<
    Array<{ school_id: number; area_id: number; title_teacher_position: string | null }>
  >(
    `SELECT t.school_id, s.area_id, p.title_position AS title_teacher_position
     FROM teachers t
     JOIN schools s ON s.id_school = t.school_id
     LEFT JOIN position p ON p.id_position = t.position
     WHERE t.id_teacher = ? LIMIT 1`,
    [teacherId],
  );
  const teacher = teacherRows[0];
  if (!teacher || Number(teacher.area_id) !== context.areaId) {
    throw new MethodistEvaluationError("Педагог не относится к вашему району");
  }
  const teacherSubjects = await query<Array<{ discipline_id: number }>>(
    "SELECT discipline_id FROM discipline_middleware WHERE teacher_id = ?",
    [teacherId],
  );
  const teacherSubjectIds = teacherSubjects.map((row) => Number(row.discipline_id));
  if (
    !context.subjects.some((item) => item.id === disciplineId) ||
    !teacherSubjectIds.includes(disciplineId)
  ) {
    throw new MethodistEvaluationError("Этот предмет не доступен методисту или педагогу");
  }
  const scores = parseScores(cardType, input.scores);
  const result = await query<ResultSetHeader>(
    `INSERT INTO methodist_evaluations
       (methodist_id, teacher_id, school_id, discipline_id, card_type, thema,
        class_id, liter_class, evaluation_date, scores_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.methodistId,
      teacherId,
      Number(teacher.school_id),
      disciplineId,
      cardType === "method" ? 2 : 1,
      thema,
      classId,
      literClass,
      dateCreate,
      JSON.stringify(scores),
    ],
  );
  return Number(result.insertId);
}

export async function listMethodistOwnCards(input: {
  methodistId: number;
  page?: number;
  limit?: number;
  academicYear?: number;
  schoolId?: number;
  subjectId?: number;
  cardType?: string;
  search?: string;
}): Promise<MethodistCardsResult | null> {
  await ensureMethodistEvaluationSchema();
  const context = await loadMethodistContext(input.methodistId);
  if (!context) return null;
  const subjectIds = await loadMethodistSubjectIds(context);
  const inClause = subjectIds.length ? subjectIds.map(() => "?").join(", ") : "NULL";
  const currentYear = currentAcademicStartYear();
  const year = normalizeYear(input.academicYear, currentYear);
  const yearStart = `${year}-09-01`;
  const yearEnd = `${year + 1}-09-01`;
  const page = Math.max(1, Math.trunc(input.page ?? 1));
  const limit = normalizeLimit(Math.trunc(input.limit ?? 20));
  const offset = (page - 1) * limit;
  const schoolId = input.schoolId && Number.isInteger(input.schoolId) ? input.schoolId : null;
  const subjectId = input.subjectId && Number.isInteger(input.subjectId) ? input.subjectId : null;
  const cardType = input.cardType === "full" || input.cardType === "method" ? input.cardType : null;
  const search = (input.search ?? "").trim().slice(0, 150);

  let school: { id: number; name: string } | null = null;
  if (schoolId) {
    const schoolRows = await query<Array<{ id_school: number; school_name: string }>>(
      "SELECT id_school, school_name FROM schools WHERE id_school = ? AND area_id = ? LIMIT 1",
      [schoolId, context.areaId],
    );
    if (schoolRows[0]) school = { id: Number(schoolRows[0].id_school), name: schoolRows[0].school_name };
  }

  const whereParts = [
    "e.methodist_id = ?",
    "s.area_id = ?",
    "e.evaluation_date >= ? AND e.evaluation_date < ?",
  ];
  const filterParams: Array<number | string> = [
    input.methodistId,
    context.areaId,
    yearStart,
    yearEnd,
  ];
  if (schoolId) {
    whereParts.push("e.school_id = ?");
    filterParams.push(schoolId);
  }
  if (subjectId) {
    if (subjectIds.includes(subjectId)) {
      whereParts.push("e.discipline_id = ?");
      filterParams.push(subjectId);
    } else {
      whereParts.push("1 = 0");
    }
  }
  if (cardType) {
    whereParts.push(cardType === "method" ? "e.card_type = 2" : "e.card_type <> 2");
  }
  if (search) {
    const like = `%${search}%`;
    whereParts.push(
      "(CONCAT_WS(' ', t.surname, t.firstname, t.patronymic) LIKE ? OR e.thema LIKE ?)",
    );
    filterParams.push(like, like);
  }
  const where = whereParts.join(" AND ");
  const countRows = await query<Array<{ total: number }>>(
    `SELECT COUNT(*) AS total FROM methodist_evaluations e
     JOIN teachers t ON t.id_teacher = e.teacher_id
     JOIN schools s ON s.id_school = e.school_id
     WHERE ${where}`,
    filterParams,
  );
  const rowQuery = await query<
    Array<{
      id: number;
      teacher_id: string;
      surname: string;
      firstname: string;
      patronymic: string | null;
      school_id: number;
      school_name: string;
      title_discipline: string;
      thema: string;
      class_id: number;
      liter_class: string | null;
      card_type: number;
      evaluation_date: string;
      scores_json: string;
    }>
  >(
    `SELECT e.id, e.teacher_id, t.surname, t.firstname, t.patronymic,
       e.school_id, s.school_name, dt.title_discipline, e.thema,
       e.class_id, e.liter_class, e.card_type,
       DATE_FORMAT(e.evaluation_date, '%Y-%m-%d') AS evaluation_date, e.scores_json
     FROM methodist_evaluations e
     JOIN teachers t ON t.id_teacher = e.teacher_id
     JOIN schools s ON s.id_school = e.school_id
     JOIN discipline_title dt ON dt.id_discipline = e.discipline_id
     WHERE ${where}
     ORDER BY e.evaluation_date DESC, e.id DESC
     LIMIT ? OFFSET ?`,
    [...filterParams, limit, offset],
  );
  const items: MethodistCardRow[] = rowQuery.map((row) => {
    const type: "full" | "method" = Number(row.card_type) === 2 ? "method" : "full";
    let parsed: Record<string, unknown> = {};
    try { parsed = JSON.parse(row.scores_json) as Record<string, unknown>; } catch { /* ignore */ }
    const scores: Record<string, number> = {};
    for (const key of CARD_SCALES[type].keys) scores[key] = Number(parsed[key] ?? 0);
    const sum = scoreSum(scores, type);
    return {
      id: Number(row.id),
      teacherId: row.teacher_id,
      teacherName: [row.surname, row.firstname, row.patronymic].filter(Boolean).join(" "),
      schoolId: Number(row.school_id),
      schoolName: row.school_name,
      discipline: row.title_discipline,
      theme: row.thema,
      classLabel: formatClass(Number(row.class_id), row.liter_class),
      cardType: type,
      date: row.evaluation_date,
      score: { sum, max: CARD_SCALES[type].max, percent: percentOf(sum, CARD_SCALES[type].max) },
    };
  });

  const yearRows = await query<Array<{ year_start: number }>>(
    `SELECT DISTINCT YEAR(DATE_SUB(e.evaluation_date, INTERVAL 8 MONTH)) AS year_start
     FROM methodist_evaluations e
     JOIN schools s ON s.id_school = e.school_id
     WHERE e.methodist_id = ? AND s.area_id = ?`,
    [input.methodistId, context.areaId],
  );
  const academicYears = Array.from(
    new Set([
      currentYear,
      ...yearRows.map((row) => Number(row.year_start)).filter((value) => value >= 2000 && value <= currentYear + 1),
    ]),
  ).sort((a, b) => b - a);

  const schoolOptions: MethodistSchoolOption[] = await loadSchoolOptions(context.areaId);
  return {
    area: context.area,
    subjects: context.subjects.map((item) => item.title),
    subjectOptions: context.subjects,
    schoolOptions,
    academicYear: { startYear: year, label: `${year}/${year + 1}` } as AcademicYearInfo,
    academicYears,
    school,
    items,
    pagination: { page, limit, total: Number(countRows[0]?.total ?? 0) },
  };
}

export async function getMethodistOwnCardDetail(methodistId: number, cardId: number) {
  await ensureMethodistEvaluationSchema();
  const rows = await query<
    Array<{
      id: number; methodist_id: number; teacher_id: string; school_id: number;
      discipline_id: number; card_type: number; thema: string; class_id: number;
      liter_class: string | null; evaluation_date: Date | string; scores_json: string;
      surname: string; firstname: string; patronymic: string | null;
      teacher_email: string | null; teacher_position: string | null;
      school_name: string; area_name: string | null; discipline_title: string;
      methodist_surname: string; methodist_firstname: string; methodist_patronymic: string | null;
      methodist_position: string | null;
    }>
  >(
    `SELECT e.id, e.methodist_id, e.teacher_id, e.school_id, e.discipline_id,
       e.card_type, e.thema, e.class_id, e.liter_class,
       DATE_FORMAT(e.evaluation_date, '%Y-%m-%d') AS evaluation_date, e.scores_json,
       t.surname, t.firstname, t.patronymic, t.email AS teacher_email,
       p.title_position AS teacher_position,
       s.school_name, a.title_area AS area_name, dt.title_discipline,
       m.surname AS methodist_surname, m.firstname AS methodist_firstname,
       m.patronymic AS methodist_patronymic, m.position AS methodist_position
     FROM methodist_evaluations e
     JOIN teachers t ON t.id_teacher = e.teacher_id
     JOIN schools s ON s.id_school = e.school_id
     LEFT JOIN area a ON a.id_area = s.area_id
     LEFT JOIN position p ON p.id_position = t.position
     JOIN discipline_title dt ON dt.id_discipline = e.discipline_id
     JOIN methodists m ON m.id = e.methodist_id
     WHERE e.id = ? AND e.methodist_id = ? LIMIT 1`,
    [cardId, methodistId],
  );
  if (!rows[0]) return null;
  return buildDetail(rows[0]);
}

export async function deleteMethodistEvaluation(methodistId: number, cardId: number) {
  await ensureMethodistEvaluationSchema();
  const result = await query<ResultSetHeader>(
    "DELETE FROM methodist_evaluations WHERE id = ? AND methodist_id = ?",
    [cardId, methodistId],
  );
  return Number(result.affectedRows ?? 0) > 0;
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

export async function listMethodistSchoolEvaluations(input: {
  schoolId: number;
  page?: number;
  limit?: number;
  academicYear?: number;
  search?: string;
  cardType?: string;
}) {
  await ensureMethodistEvaluationSchema();
  const currentYear = currentAcademicStartYear();
  const year = normalizeYear(input.academicYear, currentYear);
  const yearStart = `${year}-09-01`;
  const yearEnd = `${year + 1}-09-01`;
  const page = Math.max(1, Math.trunc(input.page ?? 1));
  const limit = normalizeLimit(Math.trunc(input.limit ?? 20));
  const offset = (page - 1) * limit;
  const search = (input.search ?? "").trim().slice(0, 150);
  const cardType = input.cardType === "full" || input.cardType === "method" ? input.cardType : null;

  const whereParts = [
    "e.school_id = ?",
    "e.evaluation_date >= ? AND e.evaluation_date < ?",
  ];
  const params: Array<number | string> = [input.schoolId, yearStart, yearEnd];
  if (cardType) whereParts.push(cardType === "method" ? "e.card_type = 2" : "e.card_type <> 2");
  if (search) {
    const like = `%${search}%`;
    whereParts.push(
      "(CONCAT_WS(' ', t.surname, t.firstname, t.patronymic) LIKE ? OR e.thema LIKE ?)",
    );
    params.push(like, like);
  }
  const where = whereParts.join(" AND ");

  const countRows = await query<Array<{ total: number }>>(
    `SELECT COUNT(*) AS total
     FROM methodist_evaluations e
     JOIN teachers t ON t.id_teacher = e.teacher_id
     WHERE ${where}`,
    params,
  );
  const rows = await query<
    Array<{
      id: number;
      teacher_id: string;
      surname: string;
      firstname: string;
      patronymic: string | null;
      title_discipline: string;
      thema: string;
      class_id: number;
      liter_class: string | null;
      card_type: number;
      evaluation_date: string;
      scores_json: string;
      methodist_surname: string;
      methodist_firstname: string;
      methodist_patronymic: string | null;
    }>
  >(
    `SELECT e.id, e.teacher_id, t.surname, t.firstname, t.patronymic,
       dt.title_discipline, e.thema, e.class_id, e.liter_class, e.card_type,
       DATE_FORMAT(e.evaluation_date, '%Y-%m-%d') AS evaluation_date,
       e.scores_json,
       m.surname AS methodist_surname, m.firstname AS methodist_firstname,
       m.patronymic AS methodist_patronymic
     FROM methodist_evaluations e
     JOIN teachers t ON t.id_teacher = e.teacher_id
     JOIN discipline_title dt ON dt.id_discipline = e.discipline_id
     JOIN methodists m ON m.id = e.methodist_id
     WHERE ${where}
     ORDER BY e.evaluation_date DESC, e.id DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );
  const items: SchoolMethodistEvaluationItem[] = rows.map((row) => {
    const type: "full" | "method" = Number(row.card_type) === 2 ? "method" : "full";
    let parsed: Record<string, unknown> = {};
    try { parsed = JSON.parse(row.scores_json) as Record<string, unknown>; } catch { /* ignore */ }
    const scores: Record<string, number> = {};
    for (const key of CARD_SCALES[type].keys) scores[key] = Number(parsed[key] ?? 0);
    const sum = scoreSum(scores, type);
    return {
      id: Number(row.id),
      teacherId: row.teacher_id,
      teacherName: [row.surname, row.firstname, row.patronymic].filter(Boolean).join(" "),
      subject: row.title_discipline,
      theme: row.thema,
      classLabel: formatClass(Number(row.class_id), row.liter_class),
      cardType: type,
      date: row.evaluation_date,
      score: { sum, max: CARD_SCALES[type].max, percent: percentOf(sum, CARD_SCALES[type].max) },
      methodistName: [row.methodist_surname, row.methodist_firstname, row.methodist_patronymic]
        .filter(Boolean)
        .join(" "),
    };
  });
  const yearRows = await query<Array<{ year_start: number }>>(
    `SELECT DISTINCT YEAR(DATE_SUB(e.evaluation_date, INTERVAL 8 MONTH)) AS year_start
     FROM methodist_evaluations e WHERE e.school_id = ?`,
    [input.schoolId],
  );
  const academicYears = Array.from(
    new Set([
      currentYear,
      ...yearRows.map((row) => Number(row.year_start)).filter((value) => value >= 2000 && value <= currentYear + 1),
    ]),
  ).sort((a, b) => b - a);
  return {
    items,
    pagination: { page, limit, total: Number(countRows[0]?.total ?? 0) },
    academicYear: { startYear: year, label: `${year}/${year + 1}` },
    academicYears,
  };
}

export async function getMethodistSchoolEvaluationDetail(schoolId: number, cardId: number) {
  await ensureMethodistEvaluationSchema();
  const rows = await query<
    Array<{
      id: number; methodist_id: number; teacher_id: string; school_id: number;
      discipline_id: number; card_type: number; thema: string; class_id: number;
      liter_class: string | null; evaluation_date: Date | string; scores_json: string;
      surname: string; firstname: string; patronymic: string | null;
      teacher_email: string | null; teacher_position: string | null;
      school_name: string; area_name: string | null; discipline_title: string;
      methodist_surname: string; methodist_firstname: string; methodist_patronymic: string | null;
      methodist_position: string | null;
    }>
  >(
    `SELECT e.id, e.methodist_id, e.teacher_id, e.school_id, e.discipline_id,
       e.card_type, e.thema, e.class_id, e.liter_class,
       DATE_FORMAT(e.evaluation_date, '%Y-%m-%d') AS evaluation_date, e.scores_json,
       t.surname, t.firstname, t.patronymic, t.email AS teacher_email,
       p.title_position AS teacher_position,
       s.school_name, a.title_area AS area_name, dt.title_discipline,
       m.surname AS methodist_surname, m.firstname AS methodist_firstname,
       m.patronymic AS methodist_patronymic, m.position AS methodist_position
     FROM methodist_evaluations e
     JOIN teachers t ON t.id_teacher = e.teacher_id
     JOIN schools s ON s.id_school = e.school_id
     LEFT JOIN area a ON a.id_area = s.area_id
     LEFT JOIN position p ON p.id_position = t.position
     JOIN discipline_title dt ON dt.id_discipline = e.discipline_id
     JOIN methodists m ON m.id = e.methodist_id
     WHERE e.id = ? AND e.school_id = ? LIMIT 1`,
    [cardId, schoolId],
  );
  if (!rows[0]) return null;
  return buildDetail(rows[0]);
}

export async function listMethodistOwnCardGroups(input: {
  methodistId: number;
  page?: number;
  limit?: number;
  academicYear?: number;
  schoolId?: number;
  subjectId?: number;
  cardType?: string;
  search?: string;
}): Promise<MethodistCardGroupsResult | null> {
  await ensureMethodistEvaluationSchema();
  const context = await loadMethodistContext(input.methodistId);
  if (!context) return null;
  const subjectIds = context.subjects.map((item) => item.id);
  const currentYear = currentAcademicStartYear();
  const year = normalizeYear(input.academicYear, currentYear);
  const yearStart = `${year}-09-01`;
  const yearEnd = `${year + 1}-09-01`;
  const page = Math.max(1, Math.trunc(input.page ?? 1));
  const limit = normalizeLimit(Math.trunc(input.limit ?? 20));
  const offset = (page - 1) * limit;
  const schoolId = input.schoolId && Number.isInteger(input.schoolId) ? input.schoolId : null;
  const subjectId = input.subjectId && Number.isInteger(input.subjectId) ? input.subjectId : null;
  const cardType = input.cardType === "full" || input.cardType === "method" ? input.cardType : null;
  const search = (input.search ?? "").trim().slice(0, 150);

  let school: { id: number; name: string } | null = null;
  if (schoolId) {
    const schoolRows = await query<Array<{ id_school: number; school_name: string }>>(
      "SELECT id_school, school_name FROM schools WHERE id_school = ? AND area_id = ? LIMIT 1",
      [schoolId, context.areaId],
    );
    if (schoolRows[0]) school = { id: Number(schoolRows[0].id_school), name: schoolRows[0].school_name };
  }

  const whereParts = [
    "e.methodist_id = ?",
    "s.area_id = ?",
    "e.evaluation_date >= ? AND e.evaluation_date < ?",
  ];
  const filterParams: Array<number | string> = [input.methodistId, context.areaId, yearStart, yearEnd];
  if (schoolId) {
    whereParts.push("e.school_id = ?");
    filterParams.push(schoolId);
  }
  if (subjectId) {
    if (subjectIds.includes(subjectId)) {
      whereParts.push("e.discipline_id = ?");
      filterParams.push(subjectId);
    } else {
      whereParts.push("1 = 0");
    }
  }
  if (cardType) whereParts.push(cardType === "method" ? "e.card_type = 2" : "e.card_type <> 2");
  if (search) {
    const like = `%${search}%`;
    whereParts.push(
      "(CONCAT_WS(' ', t.surname, t.firstname, t.patronymic) LIKE ? OR e.thema LIKE ?)",
    );
    filterParams.push(like, like);
  }
  const where = whereParts.join(" AND ");

  const groupCountRows = await query<Array<{ total: number }>>(
    `SELECT COUNT(*) AS total FROM (
       SELECT 1 FROM methodist_evaluations e
       JOIN teachers t ON t.id_teacher = e.teacher_id
       JOIN schools s ON s.id_school = e.school_id
       WHERE ${where}
       GROUP BY e.teacher_id, e.school_id
     ) grouped`,
    filterParams,
  );
  const totalCardRows = await query<Array<{ total: number }>>(
    `SELECT COUNT(*) AS total
     FROM methodist_evaluations e
     JOIN teachers t ON t.id_teacher = e.teacher_id
     JOIN schools s ON s.id_school = e.school_id
     WHERE ${where}`,
    filterParams,
  );
  const groupRows = await query<
    Array<{
      teacher_id: string;
      school_id: number;
      surname: string;
      firstname: string;
      patronymic: string | null;
      school_name: string;
      cards_count: number;
    }>
  >(
    `SELECT e.teacher_id, e.school_id, t.surname, t.firstname, t.patronymic,
       s.school_name, COUNT(*) AS cards_count
     FROM methodist_evaluations e
     JOIN teachers t ON t.id_teacher = e.teacher_id
     JOIN schools s ON s.id_school = e.school_id
     WHERE ${where}
     GROUP BY e.teacher_id, e.school_id, t.surname, t.firstname, t.patronymic, s.school_name
     ORDER BY MAX(e.evaluation_date) DESC, t.surname ASC, t.firstname ASC, t.patronymic ASC
     LIMIT ? OFFSET ?`,
    [...filterParams, limit, offset],
  );

  let groups: MethodistCardGroup[] = [];
  if (groupRows.length) {
    const teacherIds = Array.from(new Set(groupRows.map((row) => row.teacher_id)));
    const placeholders = teacherIds.map(() => "?").join(", ");
    const cardRows = await query<
      Array<{
        id: number;
        teacher_id: string;
        surname: string;
        firstname: string;
        patronymic: string | null;
        school_id: number;
        school_name: string;
        title_discipline: string;
        thema: string;
        class_id: number;
        liter_class: string | null;
        card_type: number;
        evaluation_date: string;
        scores_json: string;
      }>
    >(
      `SELECT e.id, e.teacher_id, t.surname, t.firstname, t.patronymic,
         e.school_id, s.school_name, dt.title_discipline, e.thema,
         e.class_id, e.liter_class, e.card_type,
         DATE_FORMAT(e.evaluation_date, '%Y-%m-%d') AS evaluation_date, e.scores_json
       FROM methodist_evaluations e
       JOIN teachers t ON t.id_teacher = e.teacher_id
       JOIN schools s ON s.id_school = e.school_id
       JOIN discipline_title dt ON dt.id_discipline = e.discipline_id
       WHERE ${where} AND e.teacher_id IN (${placeholders})
       ORDER BY e.evaluation_date DESC, e.id DESC`,
      [...filterParams, ...teacherIds],
    );
    const cardsByGroup = new Map<string, MethodistCardRow[]>();
    for (const row of cardRows) {
      const type: "full" | "method" = Number(row.card_type) === 2 ? "method" : "full";
      let parsed: Record<string, unknown> = {};
      try { parsed = JSON.parse(row.scores_json) as Record<string, unknown>; } catch { /* ignore */ }
      const scores: Record<string, number> = {};
      for (const key of CARD_SCALES[type].keys) scores[key] = Number(parsed[key] ?? 0);
      const sum = scoreSum(scores, type);
      const item: MethodistCardRow = {
        id: Number(row.id),
        teacherId: row.teacher_id,
        teacherName: [row.surname, row.firstname, row.patronymic].filter(Boolean).join(" "),
        schoolId: Number(row.school_id),
        schoolName: row.school_name,
        discipline: row.title_discipline,
        theme: row.thema,
        classLabel: formatClass(Number(row.class_id), row.liter_class),
        cardType: type,
        date: row.evaluation_date,
        score: { sum, max: CARD_SCALES[type].max, percent: percentOf(sum, CARD_SCALES[type].max) },
      };
      const key = `${row.teacher_id}:${row.school_id}`;
      const list = cardsByGroup.get(key) ?? [];
      list.push(item);
      cardsByGroup.set(key, list);
    }
    groups = groupRows
      .map((row) => {
        const cards = cardsByGroup.get(`${row.teacher_id}:${row.school_id}`) ?? [];
        const lastCard = cards[0];
        if (!lastCard) return null;
        return {
          teacherId: row.teacher_id,
          teacherName: [row.surname, row.firstname, row.patronymic].filter(Boolean).join(" "),
          schoolId: Number(row.school_id),
          schoolName: row.school_name,
          disciplines: Array.from(new Set(cards.map((card) => card.discipline))),
          cardsCount: Number(row.cards_count),
          lastCard,
          cards,
        };
      })
      .filter((item): item is MethodistCardGroup => Boolean(item));
  }

  const yearRows = await query<Array<{ year_start: number }>>(
    `SELECT DISTINCT YEAR(DATE_SUB(e.evaluation_date, INTERVAL 8 MONTH)) AS year_start
     FROM methodist_evaluations e
     JOIN schools s ON s.id_school = e.school_id
     WHERE e.methodist_id = ? AND s.area_id = ?`,
    [input.methodistId, context.areaId],
  );
  const academicYears = Array.from(
    new Set([
      currentYear,
      ...yearRows.map((row) => Number(row.year_start)).filter((value) => value >= 2000 && value <= currentYear + 1),
    ]),
  ).sort((a, b) => b - a);

  return {
    area: context.area,
    subjects: context.subjects.map((item) => item.title),
    subjectOptions: context.subjects,
    schoolOptions: await loadSchoolOptions(context.areaId),
    academicYear: { startYear: year, label: `${year}/${year + 1}` },
    academicYears,
    school,
    groups,
    totalCards: Number(totalCardRows[0]?.total ?? 0),
    pagination: { page, limit, total: Number(groupCountRows[0]?.total ?? 0) },
  };
}
