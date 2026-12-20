import { query } from "../db/pool.js";

export interface MethodistSchoolRow {
  id: number;
  schoolName: string;
  area: string;
  teachersCount: number;
  cardsCount: number;
  lastCardAt: string | null;
}

export interface MethodistSchoolsResult {
  area: string;
  subjects: string[];
  summary: { schools: number; teachers: number; cards: number };
  items: MethodistSchoolRow[];
  pagination: { page: number; limit: number; total: number };
}

function toIso(value: Date | string | null): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString();
}

function normalizeLimit(value: number): number {
  return value === 50 || value === 100 ? value : 20;
}

export async function listMethodistSchools(input: {
  methodistId: number;
  page?: number;
  limit?: number;
  search?: string;
}): Promise<MethodistSchoolsResult | null> {
  const methodistRows = await query<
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
    [input.methodistId],
  );
  const methodist = methodistRows[0];
  if (!methodist) return null;

  const subjectRows = await query<
    Array<{ id_discipline: number; title_discipline: string }>
  >(
    `SELECT dt.id_discipline, dt.title_discipline
     FROM methodist_discipline_middleware mm
     JOIN discipline_title dt ON dt.id_discipline = mm.discipline_id
     WHERE mm.methodist_id = ?
     ORDER BY dt.title_discipline`,
    [methodist.id_user],
  );
  const subjectIds = subjectRows.map((row) => Number(row.id_discipline));

  const page = Math.max(1, Math.trunc(input.page ?? 1));
  const limit = normalizeLimit(Math.trunc(input.limit ?? 20));
  const offset = (page - 1) * limit;
  const search = (input.search ?? "").trim().slice(0, 120);
  const like = search ? `%${search}%` : null;

  const inClause = subjectIds.length
    ? subjectIds.map(() => "?").join(", ")
    : "NULL";

  const where = ["s.area_id = ?", like ? "s.school_name LIKE ?" : ""]
    .filter(Boolean)
    .join(" AND ");
  const countParams: Array<number | string> = [methodist.area_id];
  if (like) countParams.push(like);

  const countRows = await query<Array<{ total: number }>>(
    `SELECT COUNT(*) AS total
     FROM schools s
     WHERE ${where}`,
    countParams,
  );
  const total = Number(countRows[0]?.total ?? 0);

  const itemParams: Array<number | string> = [
    ...subjectIds,
    ...subjectIds,
    ...subjectIds,
    methodist.area_id,
  ];
  if (like) itemParams.push(like);
  itemParams.push(limit, offset);

  const itemRows = await query<
    Array<{
      id_school: number;
      school_name: string;
      title_area: string | null;
      teachers_count: number;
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
       (SELECT COUNT(*) FROM card_from_project_teacher_mark3 c
        WHERE c.school_id = s.id_school
          AND c.discipline_id IN (${inClause})) AS cards_count,
       (SELECT MAX(c.create_mark_date) FROM card_from_project_teacher_mark3 c
        WHERE c.school_id = s.id_school
          AND c.discipline_id IN (${inClause})) AS last_card_at
     FROM schools s
     LEFT JOIN area a ON a.id_area = s.area_id
     WHERE ${where}
     ORDER BY s.school_name
     LIMIT ? OFFSET ?`,
    itemParams,
  );

  const summaryParams: Array<number | string> = [
    methodist.area_id,
    ...subjectIds,
    methodist.area_id,
    ...subjectIds,
  ];
  const summaryRows = await query<
    Array<{ teachers_count: number; cards_count: number }>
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
       (SELECT COUNT(*)
        FROM card_from_project_teacher_mark3 c
        JOIN schools s ON s.id_school = c.school_id
        WHERE s.area_id = ?
          AND c.discipline_id IN (${inClause})) AS cards_count`,
    summaryParams,
  );

  return {
    area: methodist.area_title ?? "",
    subjects: subjectRows.map((row) => row.title_discipline),
    summary: {
      schools: total,
      teachers: Number(summaryRows[0]?.teachers_count ?? 0),
      cards: Number(summaryRows[0]?.cards_count ?? 0),
    },
    items: itemRows.map((row) => ({
      id: Number(row.id_school),
      schoolName: row.school_name,
      area: row.title_area ?? "",
      teachersCount: Number(row.teachers_count ?? 0),
      cardsCount: Number(row.cards_count ?? 0),
      lastCardAt: toIso(row.last_card_at),
    })),
    pagination: { page, limit, total },
  };
}
