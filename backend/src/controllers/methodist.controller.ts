import type { Request, Response } from "express";
import {
  listMethodistCards,
  listMethodistSchools,
} from "../services/methodist.service.js";

function methodistId(req: Request): number | null {
  const user = req.session.user;
  if (!user || user.accountType !== "methodist") return null;
  return user.id;
}

export async function schools(req: Request, res: Response) {
  const id = methodistId(req);
  if (!id) {
    return res.status(403).json({ error: "Доступ только для методиста" });
  }
  const page = Number(req.query.page ?? 1) || 1;
  const limit = Number(req.query.limit ?? 20) || 20;
  const search = String(req.query.search ?? "");
  const academicYear = req.query.academicYear
    ? Number(req.query.academicYear)
    : undefined;
  try {
    const result = await listMethodistSchools({
      methodistId: id,
      page,
      limit,
      search,
      academicYear,
    });
    if (!result) {
      return res.status(403).json({ error: "Кабинет методиста недоступен" });
    }
    return res.json(result);
  } catch (error) {
    console.error("Methodist schools error:", error);
    return res.status(500).json({ error: "Не удалось загрузить школы" });
  }
}


export async function cards(req: Request, res: Response) {
  const id = methodistId(req);
  if (!id) {
    return res.status(403).json({ error: "Доступ только для методиста" });
  }
  const page = Number(req.query.page ?? 1) || 1;
  const limit = Number(req.query.limit ?? 20) || 20;
  const academicYear = req.query.academicYear
    ? Number(req.query.academicYear)
    : undefined;
  const schoolId = req.query.schoolId ? Number(req.query.schoolId) : undefined;
  try {
    const result = await listMethodistCards({
      methodistId: id,
      page,
      limit,
      academicYear,
      schoolId,
    });
    if (!result) {
      return res.status(403).json({ error: "Кабинет методиста недоступен" });
    }
    return res.json(result);
  } catch (error) {
    console.error("Methodist cards error:", error);
    return res.status(500).json({ error: "Не удалось загрузить карты" });
  }
}
