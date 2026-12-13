import ExcelJS from "exceljs";
import { randomUUID } from "node:crypto";
import { pool, query } from "../db/pool.js";
import { normalizeSnils } from "./teachers.service.js";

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

interface ParsedTeacher {
  row: number;
  surname: string;
  firstname: string;
  patronymic: string | null;
  birthday: string;
  snils: number | null;
  genderId: number;
  educationLevelId: number;
  positionId: number;
  categoryId: number | null;
  specialty: string | null;
  diploma: string | null;
  totalExperience: number | null;
  teachingExperience: number | null;
  phone: string | null;
  email: string | null;
  disciplineIds: number[];
  kpkPlace: string | null;
  kpkYear: string | null;
  positionTitle: string;
  educationTitle: string;
  disciplines: string;
}

interface Dictionary {
  id: number;
  title: string;
}

interface ImportContext {
  genders: Dictionary[];
  educationLevels: Dictionary[];
  positions: Dictionary[];
  categories: Dictionary[];
  disciplines: Dictionary[];
  existing: Set<string>;
  within: Set<string>;
}

const COLUMNS = [
  { key: "surname", header: "Фамилия*", width: 22, required: true },
  { key: "firstname", header: "Имя*", width: 20, required: true },
  { key: "patronymic", header: "Отчество", width: 22 },
  { key: "birthday", header: "Дата рождения*", width: 16, required: true },
  { key: "gender", header: "Пол*", width: 12, required: true },
  { key: "snils", header: "СНИЛС", width: 16 },
  { key: "position", header: "Должность*", width: 28, required: true },
  { key: "education", header: "Уровень образования*", width: 26, required: true },
  { key: "specialty", header: "Специальность", width: 26 },
  { key: "diploma", header: "Диплом", width: 22 },
  { key: "totalExperience", header: "Общий стаж", width: 14 },
  { key: "teachingExperience", header: "Педагогический стаж", width: 18 },
  { key: "category", header: "Категория", width: 18 },
  { key: "phone", header: "Телефон", width: 18 },
  { key: "email", header: "Email", width: 26 },
  { key: "disciplines", header: "Предметы* (через ;)", width: 34, required: true },
  { key: "kpkPlace", header: "Место повышения квалификации", width: 40 },
  { key: "kpkYear", header: "Год повышения квалификации", width: 22 },
] as const;

function text(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "object") {
    if ("text" in value && typeof value.text === "string") return value.text;
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text).join("");
    }
    if ("result" in value) return String(value.result ?? "");
  }
  return String(value).trim();
}

function parseBirthday(value: ExcelJS.CellValue): string | null {
  if (value instanceof Date) {
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
  }
  const raw = text(value);
  const match = raw.match(/^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})$/) ??
    raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  if (match[0].includes("-") && match[1].length === 4) {
    return `${match[1]}-${match[2]}-${match[3]}`;
  }
  const day = match[1].padStart(2, "0");
  const month = match[2].padStart(2, "0");
  const year = match[3];
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (
    date.getUTCFullYear() !== Number(year) ||
    date.getUTCMonth() !== Number(month) - 1 ||
    date.getUTCDate() !== Number(day) ||
    date > new Date()
  ) {
    return null;
  }
  return `${year}-${month}-${day}`;
}

function lookup(list: Dictionary[], value: string): Dictionary | null {
  const normalized = value.trim().toLowerCase();
  return list.find((item) => item.title.trim().toLowerCase() === normalized) ?? null;
}

function isoDate(value: Date | string | null): string {
  if (!value) return "";
  if (value instanceof Date) {
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
  }
  return String(value).slice(0, 10);
}

function duplicateKey(input: {
  snils: number | null;
  surname: string;
  firstname: string;
  patronymic: string | null;
  birthday: string;
}): string {
  if (input.snils) return `snils:${input.snils}`;
  return `fio:${[input.surname, input.firstname, input.patronymic ?? ""]
    .join("|")
    .trim()
    .toLowerCase()}|${input.birthday}`;
}

async function loadContext(schoolId: number): Promise<ImportContext> {
  const [genders, educationLevels, positions, categories, disciplines, existing] =
    await Promise.all([
      query<Dictionary[]>("SELECT id_gender AS id, gender_title AS title FROM gender ORDER BY id_gender"),
      query<Dictionary[]>("SELECT id_edu_level AS id, title_edu_level AS title FROM edu_level ORDER BY title_edu_level"),
      query<Dictionary[]>("SELECT id_position AS id, title_position AS title FROM position ORDER BY title_position"),
      query<Dictionary[]>("SELECT id_category AS id, title_category AS title FROM category ORDER BY title_category"),
      query<Dictionary[]>("SELECT id_discipline AS id, title_discipline AS title FROM discipline_title ORDER BY title_discipline"),
      query<Array<{ snils: number | string | null; surname: string; firstname: string; patronymic: string | null; birthday: Date | string }>>(
        `SELECT snils, surname, firstname, patronymic, birthday
         FROM teachers WHERE school_id = ?`,
        [schoolId],
      ),
    ]);

  return {
    genders,
    educationLevels,
    positions,
    categories,
    disciplines,
    existing: new Set(
      existing.map((row) =>
        duplicateKey({
          snils: row.snils ? Number(row.snils) : null,
          surname: row.surname ?? "",
          firstname: row.firstname ?? "",
          patronymic: row.patronymic,
          birthday: isoDate(row.birthday),
        }),
      ),
    ),
    within: new Set(),
  };
}

async function parseWorkbook(
  buffer: Buffer,
  projectId: number,
  schoolId: number,
): Promise<{ validation: ImportValidation; rows: ParsedTeacher[]; projectName: string }> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as never);
  const sheet = workbook.worksheets[0];
  if (!sheet) throw new Error("В файле нет листа с данными");

  const header = new Map<string, number>();
  sheet.getRow(1).eachCell((cell, col) => {
    header.set(text(cell.value).trim().toLowerCase(), col);
  });
  const missing = COLUMNS.filter(
    (column) =>
      "required" in column &&
      Boolean(column.required) &&
      !header.has(column.header.toLowerCase()),
  );
  if (missing.length) {
    throw new Error(`В таблице нет обязательных колонок: ${missing.map((column) => column.header).join(", ")}`);
  }

  const projects = await query<Array<{ id_project: number; name_project: string }>>(
    "SELECT id_project, name_project FROM projects WHERE id_project = ? LIMIT 1",
    [projectId],
  );
  if (!projects[0]) throw new Error("Выберите проект");

  const context = await loadContext(schoolId);
  const errors: ImportRowError[] = [];
  const parsed: ParsedTeacher[] = [];

  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const value = (key: string) => {
      const col = header.get(COLUMNS.find((column) => column.key === key)!.header.toLowerCase());
      return col ? row.getCell(col).value : null;
    };
    const surname = text(value("surname")).trim();
    const firstname = text(value("firstname")).trim();
    const patronymic = text(value("patronymic")).trim() || null;
    const birthday = parseBirthday(value("birthday"));
    const genderRaw = text(value("gender")).trim();
    const positionRaw = text(value("position")).trim();
    const educationRaw = text(value("education")).trim();
    const disciplineRaw = text(value("disciplines")).trim();

    if (!surname && !firstname && !birthday && !positionRaw && !educationRaw) continue;

    const rowErrors: ImportRowError[] = [];
    if (!surname) rowErrors.push({ row: rowNumber, field: "Фамилия", message: "Укажите фамилию" });
    if (!firstname) rowErrors.push({ row: rowNumber, field: "Имя", message: "Укажите имя" });
    if (!birthday) rowErrors.push({ row: rowNumber, field: "Дата рождения", message: "Укажите дату в формате ДД.ММ.ГГГГ" });
    if (!genderRaw) rowErrors.push({ row: rowNumber, field: "Пол", message: "Укажите пол" });
    if (!positionRaw) rowErrors.push({ row: rowNumber, field: "Должность", message: "Укажите должность" });
    if (!educationRaw) rowErrors.push({ row: rowNumber, field: "Уровень образования", message: "Укажите уровень образования" });
    if (!disciplineRaw) rowErrors.push({ row: rowNumber, field: "Предметы", message: "Укажите хотя бы один предмет" });

    const gender = lookup(context.genders, genderRaw) ??
      (["м", "муж", "мужской"].includes(genderRaw.toLowerCase()) ? context.genders.find((item) => item.title.toLowerCase().startsWith("муж")) : undefined) ??
      (["ж", "жен", "женский"].includes(genderRaw.toLowerCase()) ? context.genders.find((item) => item.title.toLowerCase().startsWith("жен")) : undefined);
    const position = lookup(context.positions, positionRaw);
    const education = lookup(context.educationLevels, educationRaw);
    const category = value("category") ? lookup(context.categories, text(value("category"))) : null;

    if (genderRaw && !gender) rowErrors.push({ row: rowNumber, field: "Пол", message: `Не найдено значение «${genderRaw}»` });
    if (positionRaw && !position) rowErrors.push({ row: rowNumber, field: "Должность", message: `Не найдено значение «${positionRaw}»` });
    if (educationRaw && !education) rowErrors.push({ row: rowNumber, field: "Уровень образования", message: `Не найдено значение «${educationRaw}»` });
    if (value("category") && !category) rowErrors.push({ row: rowNumber, field: "Категория", message: `Не найдено значение «${text(value("category"))}»` });

    const disciplineItems = disciplineRaw.split(/[;,]/).map((item) => item.trim()).filter(Boolean);
    const disciplines = disciplineItems.map((item) => lookup(context.disciplines, item)).filter((item): item is Dictionary => Boolean(item));
    if (disciplineRaw && disciplines.length !== disciplineItems.length) {
      const unknown = disciplineItems.filter((item) => !lookup(context.disciplines, item));
      rowErrors.push({ row: rowNumber, field: "Предметы", message: `Не найдены: ${unknown.join(", ")}` });
    }

    let snils: number | null = null;
    const snilsRaw = text(value("snils")).trim();
    if (snilsRaw) {
      try {
        snils = normalizeSnils(snilsRaw);
        if (!snils) throw new Error("СНИЛС должен содержать 11 цифр");
      } catch (error) {
        rowErrors.push({ row: rowNumber, field: "СНИЛС", message: error instanceof Error ? error.message : "Некорректный СНИЛС" });
      }
    }

    const email = text(value("email")).trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      rowErrors.push({ row: rowNumber, field: "Email", message: "Некорректный email" });
    }

    const experience = (key: string) => {
      const raw = text(value(key)).replace(",", ".").trim();
      if (!raw) return null;
      const number = Number(raw);
      return Number.isFinite(number) && number >= 0 ? number : null;
    };

    const key = birthday && surname && firstname
      ? duplicateKey({ snils, surname, firstname, patronymic, birthday })
      : "";
    if (key && context.existing.has(key)) {
      rowErrors.push({ row: rowNumber, message: "Такой работник уже есть в базе (СНИЛС или ФИО + дата рождения)" });
    } else if (key && context.within.has(key)) {
      rowErrors.push({ row: rowNumber, message: "Дубликат внутри файла" });
    } else if (key) {
      context.within.add(key);
    }

    errors.push(...rowErrors);
    if (rowErrors.length || !gender || !position || !education || !birthday) continue;

    parsed.push({
      row: rowNumber,
      surname,
      firstname,
      patronymic,
      birthday,
      snils,
      genderId: gender.id,
      educationLevelId: education.id,
      positionId: position.id,
      categoryId: category?.id ?? null,
      specialty: text(value("specialty")).trim() || null,
      diploma: text(value("diploma")).trim() || null,
      totalExperience: experience("totalExperience"),
      teachingExperience: experience("teachingExperience"),
      phone: text(value("phone")).trim() || null,
      email: email || null,
      disciplineIds: disciplines.map((item) => item.id),
      kpkPlace: text(value("kpkPlace")).trim() || null,
      kpkYear: text(value("kpkYear")).trim() || null,
      positionTitle: position.title,
      educationTitle: education.title,
      disciplines: disciplines.map((item) => item.title).join(", "),
    });
  }

  return {
    validation: {
      ok: errors.length === 0,
      total: sheet.rowCount - 1,
      valid: parsed.length,
      errors,
      preview: parsed.slice(0, 5).map((row) => ({
        row: row.row,
        fio: [row.surname, row.firstname, row.patronymic].filter(Boolean).join(" "),
        birthday: row.birthday,
        position: row.positionTitle,
        education: row.educationTitle,
        disciplines: row.disciplines,
      })),
    },
    rows: parsed,
    projectName: projects[0].name_project,
  };
}

export async function buildTeacherImportTemplate(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Работники");
  sheet.columns = COLUMNS.map((column) => ({
    header: column.header,
    key: column.key,
    width: column.width,
  }));
  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2E609A" } };
  sheet.views = [{ state: "frozen", ySplit: 1 }];

  const instructions = workbook.addWorksheet("Инструкция");
  instructions.columns = [{ width: 100 }];
  instructions.addRow(["Импорт работников в Tallam"]);
  instructions.addRow(["Заполняйте лист «Работники». Красным отмечены обязательные колонки."]);
  instructions.addRow(["Дата рождения - ДД.ММ.ГГГГ. Пол - Мужской или Женский."]);
  instructions.addRow(["Должность, образование, категорию и предметы указывайте точно как в справочнике на листе «Справочники»."]);
  instructions.addRow(["Несколько предметов разделяйте точкой с запятой."]);
  instructions.addRow(["Пример: Иванов;Петр;Сергеевич;12.05.1985;Мужской;123-456-789-00;учитель математики;Высшее;Математика;...;Математика;Алгебра"]);
  instructions.addRow(["Файл проверяется до импорта. Если есть ошибки или дубли, импорт не начнётся."]);
  instructions.getRow(1).font = { bold: true, size: 14 };

  const dictionaries = workbook.addWorksheet("Справочники");
  dictionaries.columns = [
    { header: "Пол", key: "gender", width: 20 },
    { header: "Должность", key: "position", width: 40 },
    { header: "Образование", key: "education", width: 30 },
    { header: "Категория", key: "category", width: 25 },
    { header: "Предмет", key: "discipline", width: 40 },
  ];
  const [genders, positions, education, categories, disciplines] = await Promise.all([
    query<Array<{ title: string }>>("SELECT gender_title AS title FROM gender ORDER BY id_gender"),
    query<Array<{ title: string }>>("SELECT title_position AS title FROM position ORDER BY title_position"),
    query<Array<{ title: string }>>("SELECT title_edu_level AS title FROM edu_level ORDER BY title_edu_level"),
    query<Array<{ title: string }>>("SELECT title_category AS title FROM category ORDER BY title_category"),
    query<Array<{ title: string }>>("SELECT title_discipline AS title FROM discipline_title ORDER BY title_discipline"),
  ]);
  const max = Math.max(genders.length, positions.length, education.length, categories.length, disciplines.length);
  for (let index = 0; index < max; index += 1) {
    dictionaries.addRow({
      gender: genders[index]?.title ?? "",
      position: positions[index]?.title ?? "",
      education: education[index]?.title ?? "",
      category: categories[index]?.title ?? "",
      discipline: disciplines[index]?.title ?? "",
    });
  }
  dictionaries.getRow(1).font = { bold: true };

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

export async function validateTeacherImport(
  schoolId: number,
  buffer: Buffer,
  projectId: number,
): Promise<ImportValidation> {
  const { validation } = await parseWorkbook(buffer, projectId, schoolId);
  return validation;
}

export async function importTeacherFile(
  schoolId: number,
  buffer: Buffer,
  projectId: number,
): Promise<{ imported: number; validation: ImportValidation }> {
  const { validation, rows } = await parseWorkbook(buffer, projectId, schoolId);
  if (!validation.ok) {
    const error = new Error("Файл не прошёл проверку") as Error & { errors: ImportRowError[] };
    error.errors = validation.errors;
    throw error;
  }

  const middlewareProjects = await query<Array<{ project_id: number; tbl_name: string }>>(
    "SELECT project_id, tbl_name FROM project_middleware_names ORDER BY project_id",
  );

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    for (const row of rows) {
      const idTeacher = randomUUID();
      await connection.query(
        `INSERT INTO teachers (
           id_teacher, surname, firstname, patronymic, birthday, snils,
           gender_id, specialty, level_of_education_id, diploma, position,
           total_experience, teaching_experience, category_id, phone, email, school_id
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          idTeacher, row.surname, row.firstname, row.patronymic, row.birthday, row.snils,
          row.genderId, row.specialty, row.educationLevelId, row.diploma, row.positionId,
          row.totalExperience, row.teachingExperience, row.categoryId, row.phone, row.email, schoolId,
        ],
      );
      for (const project of middlewareProjects) {
        const safe = project.tbl_name.replace(/[^a-z0-9_]/gi, "");
        if (safe !== project.tbl_name) throw new Error("Некорректное имя таблицы проекта");
        await connection.query(
          `INSERT INTO \`${safe}\` (teacher_id, in_project_status, project_id) VALUES (?, ?, ?)`,
          [idTeacher, Number(project.project_id) === projectId ? 2 : 1, project.project_id],
        );
      }
      for (const disciplineId of row.disciplineIds) {
        await connection.query(
          "INSERT INTO discipline_middleware (teacher_id, discipline_id) VALUES (?, ?)",
          [idTeacher, disciplineId],
        );
      }
      if (row.kpkPlace || row.kpkYear) {
        await connection.query(
          "INSERT INTO training_kpk (year_training, place_training, teacher_id) VALUES (?, ?, ?)",
          [row.kpkYear, row.kpkPlace, idTeacher],
        );
      }
    }
    await connection.commit();
    return { imported: rows.length, validation };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
