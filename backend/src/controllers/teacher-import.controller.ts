import type { Request, Response } from "express";
import {
  buildTeacherImportTemplate,
  importTeacherFile,
  validateTeacherImport,
} from "../services/teacher-import.service.js";

function schoolIdFrom(req: Request): number | null {
  return req.session.user?.schoolId ?? null;
}

function projectIdFrom(req: Request): number {
  return Number(req.body?.projectId ?? 0) || 0;
}

export async function importTemplate(_req: Request, res: Response) {
  try {
    const buffer = await buildTeacherImportTemplate();
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader(
      "Content-Disposition",
      "attachment; filename*=UTF-8''" +
        encodeURIComponent("Шаблон_импорта_работников.xlsx"),
    );
    return res.send(buffer);
  } catch (error) {
    console.error("Teacher import template error:", error);
    return res.status(500).json({ error: "Не удалось сформировать шаблон" });
  }
}

export async function validateImport(req: Request, res: Response) {
  const schoolId = schoolIdFrom(req);
  if (!schoolId) return res.status(403).json({ error: "Доступ только для школы" });
  if (!req.file) return res.status(400).json({ error: "Выберите Excel-файл" });
  const projectId = projectIdFrom(req);
  if (!projectId) return res.status(400).json({ error: "Выберите проект" });

  try {
    const result = await validateTeacherImport(schoolId, req.file.buffer, projectId);
    return res.json(result);
  } catch (error) {
    console.error("Teacher import validation error:", error);
    return res.status(400).json({
      error: error instanceof Error ? error.message : "Не удалось проверить файл",
    });
  }
}

export async function importTeachers(req: Request, res: Response) {
  const schoolId = schoolIdFrom(req);
  if (!schoolId) return res.status(403).json({ error: "Доступ только для школы" });
  if (!req.file) return res.status(400).json({ error: "Выберите Excel-файл" });
  const projectId = projectIdFrom(req);
  if (!projectId) return res.status(400).json({ error: "Выберите проект" });

  try {
    const result = await importTeacherFile(schoolId, req.file.buffer, projectId);
    res.locals.auditDetails = {
      projectId,
      fileName: req.file.originalname,
      imported: result.imported,
      total: result.validation.total,
      valid: result.validation.valid,
    };
    return res.status(201).json(result);
  } catch (error) {
    const errors =
      error && typeof error === "object" && "errors" in error
        ? (error as { errors: unknown }).errors
        : undefined;
    res.locals.auditDetails = {
      projectId,
      fileName: req.file.originalname,
      error: "Импорт не выполнен",
    };
    if (errors) {
      return res.status(400).json({
        error: "Файл не прошёл проверку. Исправьте ошибки и попробуйте снова.",
        errors,
      });
    }
    console.error("Teacher import error:", error);
    return res.status(500).json({
      error: "Не удалось импортировать работников. Изменения отменены.",
    });
  }
}
