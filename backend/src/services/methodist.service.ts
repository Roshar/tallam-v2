import { query } from "../db/pool.js";
import { getEvaluationDetail } from "./card-view.service.js";
import { CARD_SCALES, percentOf, sumKeysSql } from "./evaluation-scale.js";

export interface AcademicYearInfo {
  startYear: number;
  label: string;
}

export interface MethodistOption {
  id: number;
  title: string;
}

export interface MethodistSchoolOption {
  id: number;
  name: string;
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

export interface MethodistSchoolsResult {
  area: string;
  subjects: string[];
  subjectOptions: MethodistOption[];
  schoolOptions: MethodistSchoolOption[];
  academicYear: AcademicYearInfo;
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

export interface MethodistCardScore {
  sum: number;
  max: number;
  percent: number;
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
  score: MethodistCardScore;
}

export interface MethodistCardsResult {
  area: string;
  subjects: string[];
  subjectOptions: MethodistOption[];
  schoolOptions: MethodistSchoolOption[];
  academicYear: AcademicYearInfo;
  academicYears: number[];
  school: { id: number; name: string } | null;
  items: MethodistCardRow[];
  pagination: { page: number; limit: number; total: number };
}

export function currentAcademicStartYear(now = new Date()): number {
  return now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
}

function academicLabel(startYear: number): string {
  return `${startYear}/${startYear + 1}`;
}

function normalizeYear(value: number | undefined, current: number): number {
  if (!Number.isInteger(value) || (value ?? 0) < 2000 || (value ?? 0) > current + 1) {
    return current;
  }
  return value as number;
}

function normalizeLimit(value: number): number {
  return value === 50 || value === 100 ? value : 20;
}

function normalizeId(value: number | undefined): number | null {
  return value && Number.isInteger(value) && value > 0 ? value : null;
}

function percent(evaluated: number, total: number): number | null {
  return total > 0 ? Math.round((evaluated * 100) / total) : null;
}

function normalizeSearch(value: string): string {
  return value
    .toLocaleLowerCase("ru")
    .replace(/ё/g, "е")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function schoolMatchesSearch(schoolName: string, query: string): boolean {
  const haystack = normalizeSearch(schoolName);
  const tokens = query.split(" ").filter(Boolean);
  if (!tokens.length) return true;
  return tokens.every((token) => haystack.includes(token));
}

function toIso(value: Date | string | null): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString();
}

function normalizeSchoolFilter(value: unknown): MethodistSchoolFilter {
  return value === "withoutCards" ||
    value === "withoutTeachers" ||
    value === "fullCoverage"
    ? value
    : "all";
}

function normalizeSchoolSort(value: unknown): MethodistSchoolSort {
  return value === "teachers" ||
    value === "coverage" ||
    value === "cards" ||
    value === "last"
    ? value
    : "name";
}

function normalizeCardType(value: unknown): "full" | "method" | null {
  return value === "full" || value === "method" ? value : null;
}

export interface MethodistContext {
  id: number;
  idUser: string;
  areaId: number;
  area: string;
  subjects: MethodistOption[];
}

export async function loadMethodistContext(
  methodistId: number,
): Promise<MethodistContext | null> {
  const rows = await query<
    Array<{
      id: number;
      id_user: string;
      area_id: number;
      area_title: string | null;
    }>
  >(
    `SELECT m.id, m.id_user, m.area_id, a.title_area AS area_title
     FROM methodists m
     LEFT JOIN area a ON a.id_area = m.area_id
     WHERE m.id = ? AND m.status = 'on'
     LIMIT 1`,
    [methodistId],
  );
  const row = rows[0];
  if (!row) return null;
  const subjects = await query<Array<{ id: number; title: string }>>(
    `SELECT dt.id_discipline AS id, dt.title_discipline AS title
     FROM methodist_discipline_middleware mm
     JOIN discipline_title dt ON dt.id_discipline = mm.discipline_id
     WHERE mm.methodist_id = ?
     ORDER BY dt.title_discipline`,
    [row.id_user],
  );
  return {
    id: Number(row.id),
    idUser: row.id_user,
    areaId: Number(row.area_id),
    area: row.area_title ?? "",
    subjects: subjects.map((item) => ({
      id: Number(item.id),
      title: item.title,
    })),
  };
}

async function loadAcademicYears(
  areaId: number,
  subjectIds: number[],
  currentYear: number,
): Promise<number[]> {
  if (!subjectIds.length) return [currentYear];
  const rows = await query<Array<{ year_start: number }>>(
    `SELECT DISTINCT YEAR(DATE_SUB(c.create_mark_date, INTERVAL 8 MONTH)) AS year_start
     FROM card_from_project_teacher_mark3 c
     JOIN schools s ON s.id_school = c.school_id
     WHERE s.area_id = ?
       AND c.discipline_id IN (${subjectIds.map(() => "?").join(", ")})
     ORDER BY year_start DESC`,
    [areaId, ...subjectIds],
  );
  const years = new Set<number>([currentYear]);
  rows.forEach((row) => {
    const year = Number(row.year_start);
    if (year >= 2000 && year <= currentYear + 1) years.add(year);
  });
  return [...years].sort((a, b) => b - a);
}

export async function loadSchoolOptions(areaId: number): Promise<MethodistSchoolOption[]> {
  const rows = await query<Array<{ id_school: number; school_name: string }>>(
    `SELECT id_school, school_name
     FROM schools WHERE area_id = ? ORDER BY school_name`,
    [areaId],
  );
  return rows.map((row) => ({
    id: Number(row.id_school),
    name: row.school_name,
  }));
}

function isWithoutCards(row: MethodistSchoolRow): boolean {
  return row.teachersCount > 0 && row.cardsCount === 0;
}

function isWithoutTeachers(row: MethodistSchoolRow): boolean {
  return row.teachersCount === 0;
}

function isFullCoverage(row: MethodistSchoolRow): boolean {
  return row.teachersCount > 0 && row.evaluatedTeachers >= row.teachersCount;
}

export async function listMethodistSchools(input: {
  methodistId: number;
  page?: number;
  limit?: number;
  search?: string;
  academicYear?: number;
  filter?: string;
  sort?: string;
  order?: string;
}): Promise<MethodistSchoolsResult | null> {
  const context = await loadMethodistContext(input.methodistId);
  if (!context) return null;

  const subjectIds = context.subjects.map((item) => item.id);
  const inClause = subjectIds.length ? subjectIds.map(() => "?").join(", ") : "NULL";
  const currentYear = currentAcademicStartYear();
  const yearStart = normalizeYear(input.academicYear, currentYear);
  const yearEnd = `${yearStart + 1}-09-01`;
  const yearStartDate = `${yearStart}-09-01`;
  const academicYears = await loadAcademicYears(context.areaId, subjectIds, currentYear);

  const params: Array<number | string> = [
    ...subjectIds,
    ...subjectIds,
    ...subjectIds,
    yearStartDate,
    yearEnd,
    ...subjectIds,
    yearStartDate,
    yearEnd,
    ...subjectIds,
    yearStartDate,
    yearEnd,
    context.areaId,
  ];
  const allRows = await query<
    Array<{
      id_school: number;
      school_name: string;
      title_area: string | null;
      teachers_count: number;
      evaluated_teachers: number;
      cards_count: number;
      last_card_at: Date | string | null;
    }>
  >(
    `SELECT
       s.id_school,
       s.school_name,
       a.title_area,
       (SELECT COUNT(*) FROM teachers t
        WHERE t.school_id = s.id_school
          AND EXISTS (
            SELECT 1 FROM discipline_middleware dm
            WHERE dm.teacher_id = t.id_teacher
              AND dm.discipline_id IN (${inClause})
          )) AS teachers_count,
       (SELECT COUNT(DISTINCT t.id_teacher) FROM teachers t
        WHERE t.school_id = s.id_school
          AND EXISTS (
            SELECT 1 FROM discipline_middleware dm
            WHERE dm.teacher_id = t.id_teacher
              AND dm.discipline_id IN (${inClause})
          )
          AND EXISTS (
            SELECT 1 FROM card_from_project_teacher_mark3 c
            WHERE c.school_id = s.id_school
              AND c.teacher_id = t.id_teacher
              AND c.discipline_id IN (${inClause})
              AND c.create_mark_date >= ? AND c.create_mark_date < ?
          )) AS evaluated_teachers,
       (SELECT COUNT(*) FROM card_from_project_teacher_mark3 c
        WHERE c.school_id = s.id_school
          AND c.discipline_id IN (${inClause})
          AND c.create_mark_date >= ? AND c.create_mark_date < ?) AS cards_count,
       (SELECT MAX(c.create_mark_date) FROM card_from_project_teacher_mark3 c
        WHERE c.school_id = s.id_school
          AND c.discipline_id IN (${inClause})
          AND c.create_mark_date >= ? AND c.create_mark_date < ?) AS last_card_at
     FROM schools s
     LEFT JOIN area a ON a.id_area = s.area_id
     WHERE s.area_id = ?
     ORDER BY s.school_name`,
    params,
  );

  const rows: MethodistSchoolRow[] = allRows.map((row) => {
    const teachersCount = Number(row.teachers_count ?? 0);
    const evaluatedTeachers = Number(row.evaluated_teachers ?? 0);
    return {
      id: Number(row.id_school),
      schoolName: row.school_name,
      area: row.title_area ?? "",
      teachersCount,
      evaluatedTeachers,
      coveragePercent: percent(evaluatedTeachers, teachersCount),
      cardsCount: Number(row.cards_count ?? 0),
      lastCardAt: toIso(row.last_card_at),
    };
  });

  const teachers = rows.reduce((total, row) => total + row.teachersCount, 0);
  const evaluatedTeachers = rows.reduce((total, row) => total + row.evaluatedTeachers, 0);
  const search = normalizeSearch((input.search ?? "").slice(0, 120));
  const searchedRows = search
    ? rows.filter((row) => schoolMatchesSearch(row.schoolName, search))
    : rows;

  const counts = {
    all: searchedRows.length,
    withoutCards: searchedRows.filter(isWithoutCards).length,
    withoutTeachers: searchedRows.filter(isWithoutTeachers).length,
    fullCoverage: searchedRows.filter(isFullCoverage).length,
  };
  const filter = normalizeSchoolFilter(input.filter);
  const sort = normalizeSchoolSort(input.sort);
  const order = input.order === "desc" ? "desc" : "asc";
  const direction = order === "desc" ? -1 : 1;

  const filteredRows = searchedRows.filter((row) => {
    if (filter === "withoutCards") return isWithoutCards(row);
    if (filter === "withoutTeachers") return isWithoutTeachers(row);
    if (filter === "fullCoverage") return isFullCoverage(row);
    return true;
  });

  const nullLast = (a: number | null, b: number | null): number => {
    if (a === null && b === null) return 0;
    if (a === null) return 1;
    if (b === null) return -1;
    return (a - b) * direction;
  };
  const sortedRows = [...filteredRows].sort((a, b) => {
    if (sort === "teachers") return (a.teachersCount - b.teachersCount) * direction;
    if (sort === "cards") return (a.cardsCount - b.cardsCount) * direction;
    if (sort === "coverage") return nullLast(a.coveragePercent, b.coveragePercent);
    if (sort === "last") {
      const at = a.lastCardAt ? new Date(a.lastCardAt).getTime() : null;
      const bt = b.lastCardAt ? new Date(b.lastCardAt).getTime() : null;
      return nullLast(at, bt);
    }
    return a.schoolName.localeCompare(b.schoolName, "ru") * direction;
  });

  const page = Math.max(1, Math.trunc(input.page ?? 1));
  const limit = normalizeLimit(Math.trunc(input.limit ?? 20));
  const total = sortedRows.length;
  const offset = (page - 1) * limit;

  return {
    area: context.area,
    subjects: context.subjects.map((item) => item.title),
    subjectOptions: context.subjects,
    schoolOptions: await loadSchoolOptions(context.areaId),
    academicYear: { startYear: yearStart, label: academicLabel(yearStart) },
    academicYears,
    summary: {
      schools: rows.length,
      teachers,
      evaluatedTeachers,
      coveragePercent: percent(evaluatedTeachers, teachers),
      cards: rows.reduce((total, row) => total + row.cardsCount, 0),
    },
    counts,
    filter,
    sort,
    order,
    items: sortedRows.slice(offset, offset + limit),
    pagination: { page, limit, total },
  };
}

export async function listMethodistCards(input: {
  methodistId: number;
  page?: number;
  limit?: number;
  academicYear?: number;
  schoolId?: number;
  subjectId?: number;
  cardType?: string;
  search?: string;
}): Promise<MethodistCardsResult | null> {
  const context = await loadMethodistContext(input.methodistId);
  if (!context) return null;

  const subjectIds = context.subjects.map((item) => item.id);
  const inClause = subjectIds.length ? subjectIds.map(() => "?").join(", ") : "NULL";
  const currentYear = currentAcademicStartYear();
  const yearStart = normalizeYear(input.academicYear, currentYear);
  const yearEnd = `${yearStart + 1}-09-01`;
  const yearStartDate = `${yearStart}-09-01`;
  const academicYears = await loadAcademicYears(context.areaId, subjectIds, currentYear);

  const page = Math.max(1, Math.trunc(input.page ?? 1));
  const limit = normalizeLimit(Math.trunc(input.limit ?? 20));
  const offset = (page - 1) * limit;
  const schoolId = normalizeId(input.schoolId);
  const subjectId = normalizeId(input.subjectId);
  const cardType = normalizeCardType(input.cardType);
  const search = (input.search ?? "").trim().slice(0, 150);

  let school: { id: number; name: string } | null = null;
  if (schoolId) {
    const schoolRows = await query<Array<{ id_school: number; school_name: string }>>(
      `SELECT id_school, school_name FROM schools
       WHERE id_school = ? AND area_id = ? LIMIT 1`,
      [schoolId, context.areaId],
    );
    if (schoolRows[0]) {
      school = { id: Number(schoolRows[0].id_school), name: schoolRows[0].school_name };
    }
  }

  const whereParts = [
    "s.area_id = ?",
    `c.discipline_id IN (${inClause})`,
    "c.create_mark_date >= ? AND c.create_mark_date < ?",
  ];
  const filterParams: Array<number | string> = [
    context.areaId,
    ...subjectIds,
    yearStartDate,
    yearEnd,
  ];
  if (schoolId) {
    whereParts.push("c.school_id = ?");
    filterParams.push(schoolId);
  }
  if (subjectId) {
    if (subjectIds.includes(subjectId)) {
      whereParts.push("c.discipline_id = ?");
      filterParams.push(subjectId);
    } else {
      whereParts.push("1 = 0");
    }
  }
  if (cardType) {
    whereParts.push(cardType === "method" ? "c.card_type = 2" : "c.card_type <> 2");
  }
  if (search) {
    const like = `%${search}%`;
    whereParts.push(
      "(CONCAT_WS(' ', t.surname, t.firstname, t.patronymic) LIKE ? OR c.thema LIKE ?)",
    );
    filterParams.push(like, like);
  }
  const where = whereParts.join(" AND ");

  const countRows = await query<Array<{ total: number }>>(
    `SELECT COUNT(*) AS total
     FROM card_from_project_teacher_mark3 c
     JOIN teachers t ON t.id_teacher = c.teacher_id
     JOIN schools s ON s.id_school = c.school_id
     WHERE ${where}`,
    filterParams,
  );
  const total = Number(countRows[0]?.total ?? 0);

  const methodSum = sumKeysSql(CARD_SCALES.method.keys);
  const fullSum = sumKeysSql(CARD_SCALES.full.keys);
  const cardRows = await query<
    Array<{
      id_card: number;
      teacher_id: string;
      surname: string;
      firstname: string;
      patronymic: string | null;
      school_id: number;
      school_name: string;
      title_discipline: string;
      thema: string | null;
      class_id: number | null;
      liter_class: string | null;
      card_type: number;
      create_mark_date: Date | string;
      score_sum: number | string;
    }>
  >(
    `SELECT
       c.id_card, c.teacher_id, t.surname, t.firstname, t.patronymic,
       c.school_id, s.school_name, dt.title_discipline,
       c.thema, c.class_id, c.liter_class, c.card_type, c.create_mark_date,
       CASE WHEN c.card_type = 2 THEN (${methodSum}) ELSE (${fullSum}) END AS score_sum
     FROM card_from_project_teacher_mark3 c
     JOIN teachers t ON t.id_teacher = c.teacher_id
     JOIN schools s ON s.id_school = c.school_id
     JOIN discipline_title dt ON dt.id_discipline = c.discipline_id
     WHERE ${where}
     ORDER BY c.create_mark_date DESC, c.id_card DESC
     LIMIT ? OFFSET ?`,
    [...filterParams, limit, offset],
  );

  return {
    area: context.area,
    subjects: context.subjects.map((item) => item.title),
    subjectOptions: context.subjects,
    schoolOptions: await loadSchoolOptions(context.areaId),
    academicYear: { startYear: yearStart, label: academicLabel(yearStart) },
    academicYears,
    school,
    items: cardRows.map((row) => {
      const cardType: "full" | "method" = Number(row.card_type) === 2 ? "method" : "full";
      const scale = CARD_SCALES[cardType];
      const sum = Number(row.score_sum ?? 0);
      const classLabel = row.class_id
        ? row.liter_class
          ? `${row.class_id} «${row.liter_class}»`
          : String(row.class_id)
        : "";
      return {
        id: Number(row.id_card),
        teacherId: row.teacher_id,
        teacherName: [row.surname, row.firstname, row.patronymic]
          .filter(Boolean)
          .join(" "),
        schoolId: Number(row.school_id),
        schoolName: row.school_name,
        discipline: row.title_discipline,
        theme: row.thema ?? "",
        classLabel,
        cardType,
        date: toIso(row.create_mark_date) ?? "",
        score: { sum, max: scale.max, percent: percentOf(sum, scale.max) },
      };
    }),
    pagination: { page, limit, total },
  };
}

export async function getMethodistCardDetail(
  methodistId: number,
  cardId: number,
) {
  const context = await loadMethodistContext(methodistId);
  if (!context) return null;
  const subjectIds = context.subjects.map((item) => item.id);
  if (!subjectIds.length) return null;

  const rows = await query<
    Array<{ id_card: number; teacher_id: string; school_id: number }>
  >(
    `SELECT c.id_card, c.teacher_id, c.school_id
     FROM card_from_project_teacher_mark3 c
     JOIN schools s ON s.id_school = c.school_id
     WHERE c.id_card = ?
       AND s.area_id = ?
       AND c.discipline_id IN (${subjectIds.map(() => "?").join(", ")})
     LIMIT 1`,
    [cardId, context.areaId, ...subjectIds],
  );
  const row = rows[0];
  if (!row) return null;
  return getEvaluationDetail(
    Number(row.school_id),
    String(row.teacher_id),
    Number(row.id_card),
  );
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

export interface MethodistCardGroupsResult
  extends Omit<MethodistCardsResult, "items"> {
  groups: MethodistCardGroup[];
  totalCards: number;
}

type MethodistCardSqlRow = {
  id_card: number;
  teacher_id: string;
  surname: string;
  firstname: string;
  patronymic: string | null;
  school_id: number;
  school_name: string;
  title_discipline: string;
  thema: string | null;
  class_id: number | null;
  liter_class: string | null;
  card_type: number;
  create_mark_date: Date | string;
  score_sum: number | string;
};

function mapMethodistCardSqlRow(row: MethodistCardSqlRow): MethodistCardRow {
  const cardType: "full" | "method" = Number(row.card_type) === 2 ? "method" : "full";
  const scale = CARD_SCALES[cardType];
  const sum = Number(row.score_sum ?? 0);
  const classLabel = row.class_id
    ? row.liter_class
      ? `${row.class_id} «${row.liter_class}»`
      : String(row.class_id)
    : "";
  return {
    id: Number(row.id_card),
    teacherId: row.teacher_id,
    teacherName: [row.surname, row.firstname, row.patronymic]
      .filter(Boolean)
      .join(" "),
    schoolId: Number(row.school_id),
    schoolName: row.school_name,
    discipline: row.title_discipline,
    theme: row.thema ?? "",
    classLabel,
    cardType,
    date: toIso(row.create_mark_date) ?? "",
    score: { sum, max: scale.max, percent: percentOf(sum, scale.max) },
  };
}

export async function listMethodistCardGroups(input: {
  methodistId: number;
  page?: number;
  limit?: number;
  academicYear?: number;
  schoolId?: number;
  subjectId?: number;
  cardType?: string;
  search?: string;
}): Promise<MethodistCardGroupsResult | null> {
  const context = await loadMethodistContext(input.methodistId);
  if (!context) return null;

  const subjectIds = context.subjects.map((item) => item.id);
  const inClause = subjectIds.length ? subjectIds.map(() => "?").join(", ") : "NULL";
  const currentYear = currentAcademicStartYear();
  const year = normalizeYear(input.academicYear, currentYear);
  const yearStart = `${year}-09-01`;
  const yearEnd = `${year + 1}-09-01`;
  const academicYears = await loadAcademicYears(context.areaId, subjectIds, currentYear);
  const page = Math.max(1, Math.trunc(input.page ?? 1));
  const limit = normalizeLimit(Math.trunc(input.limit ?? 20));
  const offset = (page - 1) * limit;
  const schoolId = normalizeId(input.schoolId);
  const subjectId = normalizeId(input.subjectId);
  const cardType = normalizeCardType(input.cardType);
  const search = (input.search ?? "").trim().slice(0, 150);

  let school: { id: number; name: string } | null = null;
  if (schoolId) {
    const schoolRows = await query<Array<{ id_school: number; school_name: string }>>(
      `SELECT id_school, school_name FROM schools WHERE id_school = ? AND area_id = ? LIMIT 1`,
      [schoolId, context.areaId],
    );
    if (schoolRows[0]) school = { id: Number(schoolRows[0].id_school), name: schoolRows[0].school_name };
  }

  const whereParts = [
    "s.area_id = ?",
    `c.discipline_id IN (${inClause})`,
    "c.create_mark_date >= ? AND c.create_mark_date < ?",
  ];
  const filterParams: Array<number | string> = [
    context.areaId,
    ...subjectIds,
    yearStart,
    yearEnd,
  ];
  if (schoolId) {
    whereParts.push("c.school_id = ?");
    filterParams.push(schoolId);
  }
  if (subjectId) {
    if (subjectIds.includes(subjectId)) {
      whereParts.push("c.discipline_id = ?");
      filterParams.push(subjectId);
    } else {
      whereParts.push("1 = 0");
    }
  }
  if (cardType) whereParts.push(cardType === "method" ? "c.card_type = 2" : "c.card_type <> 2");
  if (search) {
    const like = `%${search}%`;
    whereParts.push(
      "(CONCAT_WS(' ', t.surname, t.firstname, t.patronymic) LIKE ? OR c.thema LIKE ?)",
    );
    filterParams.push(like, like);
  }
  const where = whereParts.join(" AND ");

  const groupCountRows = await query<Array<{ total: number }>>(
    `SELECT COUNT(*) AS total FROM (
       SELECT 1
       FROM card_from_project_teacher_mark3 c
       JOIN teachers t ON t.id_teacher = c.teacher_id
       JOIN schools s ON s.id_school = c.school_id
       WHERE ${where}
       GROUP BY c.teacher_id, c.school_id
     ) grouped`,
    filterParams,
  );
  const totalCardRows = await query<Array<{ total: number }>>(
    `SELECT COUNT(*) AS total
     FROM card_from_project_teacher_mark3 c
     JOIN teachers t ON t.id_teacher = c.teacher_id
     JOIN schools s ON s.id_school = c.school_id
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
    `SELECT c.teacher_id, c.school_id, t.surname, t.firstname, t.patronymic,
       s.school_name, COUNT(*) AS cards_count
     FROM card_from_project_teacher_mark3 c
     JOIN teachers t ON t.id_teacher = c.teacher_id
     JOIN schools s ON s.id_school = c.school_id
     WHERE ${where}
     GROUP BY c.teacher_id, c.school_id, t.surname, t.firstname, t.patronymic, s.school_name
     ORDER BY MAX(c.create_mark_date) DESC, t.surname ASC, t.firstname ASC, t.patronymic ASC
     LIMIT ? OFFSET ?`,
    [...filterParams, limit, offset],
  );

  const methodSum = sumKeysSql(CARD_SCALES.method.keys);
  const fullSum = sumKeysSql(CARD_SCALES.full.keys);
  let groups: MethodistCardGroup[] = [];
  if (groupRows.length) {
    const teacherIds = Array.from(new Set(groupRows.map((row) => row.teacher_id)));
    const placeholders = teacherIds.map(() => "?").join(", ");
    const cardRows = await query<MethodistCardSqlRow[]>(
      `SELECT c.id_card, c.teacher_id, t.surname, t.firstname, t.patronymic,
         c.school_id, s.school_name, dt.title_discipline,
         c.thema, c.class_id, c.liter_class, c.card_type, c.create_mark_date,
         CASE WHEN c.card_type = 2 THEN (${methodSum}) ELSE (${fullSum}) END AS score_sum
       FROM card_from_project_teacher_mark3 c
       JOIN teachers t ON t.id_teacher = c.teacher_id
       JOIN schools s ON s.id_school = c.school_id
       JOIN discipline_title dt ON dt.id_discipline = c.discipline_id
       WHERE ${where} AND c.teacher_id IN (${placeholders})
       ORDER BY c.create_mark_date DESC, c.id_card DESC`,
      [...filterParams, ...teacherIds],
    );
    const cardsByGroup = new Map<string, MethodistCardRow[]>();
    for (const row of cardRows) {
      const item = mapMethodistCardSqlRow(row);
      const key = `${item.teacherId}:${item.schoolId}`;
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

  return {
    area: context.area,
    subjects: context.subjects.map((item) => item.title),
    subjectOptions: context.subjects,
    schoolOptions: await loadSchoolOptions(context.areaId),
    academicYear: { startYear: year, label: academicLabel(year) },
    academicYears,
    school,
    groups,
    totalCards: Number(totalCardRows[0]?.total ?? 0),
    pagination: { page, limit, total: Number(groupCountRows[0]?.total ?? 0) },
  };
}
