import { query } from "../db/pool.js";

export interface AcademicYearInfo {
  startYear: number;
  label: string;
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

export interface MethodistSchoolsResult {
  area: string;
  subjects: string[];
  academicYear: AcademicYearInfo;
  academicYears: number[];
  summary: {
    schools: number;
    teachers: number;
    evaluatedTeachers: number;
    coveragePercent: number | null;
    cards: number;
  };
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
}

export interface MethodistCardsResult {
  area: string;
  subjects: string[];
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

function percent(evaluated: number, total: number): number | null {
  return total > 0 ? Math.round((evaluated * 100) / total) : null;
}

function toIso(value: Date | string | null): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString();
}

interface MethodistContext {
  id: number;
  idUser: string;
  areaId: number;
  area: string;
  subjects: Array<{ id: number; title: string }>;
}

async function loadMethodistContext(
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

export async function listMethodistSchools(input: {
  methodistId: number;
  page?: number;
  limit?: number;
  search?: string;
  academicYear?: number;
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

  const page = Math.max(1, Math.trunc(input.page ?? 1));
  const limit = normalizeLimit(Math.trunc(input.limit ?? 20));
  const offset = (page - 1) * limit;
  const search = (input.search ?? "").trim().slice(0, 120);
  const like = search ? `%${search}%` : null;
  const where = ["s.area_id = ?", like ? "s.school_name LIKE ?" : ""]
    .filter(Boolean)
    .join(" AND ");

  const countParams: Array<number | string> = [context.areaId];
  if (like) countParams.push(like);
  const countRows = await query<Array<{ total: number }>>(
    `SELECT COUNT(*) AS total FROM schools s WHERE ${where}`,
    countParams,
  );
  const total = Number(countRows[0]?.total ?? 0);

  const itemParams: Array<number | string> = [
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
  if (like) itemParams.push(like);
  itemParams.push(limit, offset);

  const itemRows = await query<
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
     WHERE ${where}
     ORDER BY s.school_name
     LIMIT ? OFFSET ?`,
    itemParams,
  );

  const summaryParams: Array<number | string> = [
    context.areaId,
    ...subjectIds,
    context.areaId,
    ...subjectIds,
    ...subjectIds,
    yearStartDate,
    yearEnd,
    context.areaId,
    ...subjectIds,
    yearStartDate,
    yearEnd,
  ];
  const summaryRows = await query<
    Array<{
      teachers_count: number;
      evaluated_teachers: number;
      cards_count: number;
    }>
  >(
    `SELECT
       (SELECT COUNT(DISTINCT t.id_teacher)
        FROM teachers t
        JOIN schools s ON s.id_school = t.school_id
        WHERE s.area_id = ?
          AND EXISTS (
            SELECT 1 FROM discipline_middleware dm
            WHERE dm.teacher_id = t.id_teacher
              AND dm.discipline_id IN (${inClause})
          )) AS teachers_count,
       (SELECT COUNT(DISTINCT t.id_teacher)
        FROM teachers t
        JOIN schools s ON s.id_school = t.school_id
        WHERE s.area_id = ?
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
        JOIN schools s ON s.id_school = c.school_id
        WHERE s.area_id = ?
          AND c.discipline_id IN (${inClause})
          AND c.create_mark_date >= ? AND c.create_mark_date < ?) AS cards_count`,
    summaryParams,
  );

  const summary = summaryRows[0];
  const teachers = Number(summary?.teachers_count ?? 0);
  const evaluatedTeachers = Number(summary?.evaluated_teachers ?? 0);

  return {
    area: context.area,
    subjects: context.subjects.map((item) => item.title),
    academicYear: { startYear: yearStart, label: academicLabel(yearStart) },
    academicYears,
    summary: {
      schools: total,
      teachers,
      evaluatedTeachers,
      coveragePercent: percent(evaluatedTeachers, teachers),
      cards: Number(summary?.cards_count ?? 0),
    },
    items: itemRows.map((row) => {
      const teachersCount = Number(row.teachers_count ?? 0);
      const evaluated = Number(row.evaluated_teachers ?? 0);
      return {
        id: Number(row.id_school),
        schoolName: row.school_name,
        area: row.title_area ?? "",
        teachersCount,
        evaluatedTeachers: evaluated,
        coveragePercent: percent(evaluated, teachersCount),
        cardsCount: Number(row.cards_count ?? 0),
        lastCardAt: toIso(row.last_card_at),
      };
    }),
    pagination: { page, limit, total },
  };
}

export async function listMethodistCards(input: {
  methodistId: number;
  page?: number;
  limit?: number;
  academicYear?: number;
  schoolId?: number;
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
  const schoolId =
    input.schoolId && Number.isInteger(input.schoolId) ? input.schoolId : null;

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
  const where = whereParts.join(" AND ");

  const countRows = await query<Array<{ total: number }>>(
    `SELECT COUNT(*) AS total
     FROM card_from_project_teacher_mark3 c
     JOIN schools s ON s.id_school = c.school_id
     WHERE ${where}`,
    filterParams,
  );
  const total = Number(countRows[0]?.total ?? 0);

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
    }>
  >(
    `SELECT
       c.id_card, c.teacher_id, t.surname, t.firstname, t.patronymic,
       c.school_id, s.school_name, dt.title_discipline,
       c.thema, c.class_id, c.liter_class, c.card_type, c.create_mark_date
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
    academicYear: { startYear: yearStart, label: academicLabel(yearStart) },
    academicYears,
    school,
    items: cardRows.map((row) => {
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
        cardType: Number(row.card_type) === 2 ? "method" : "full",
        date: toIso(row.create_mark_date) ?? "",
      };
    }),
    pagination: { page, limit, total },
  };
}
