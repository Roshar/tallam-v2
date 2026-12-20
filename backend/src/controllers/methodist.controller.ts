import type { Request, Response } from "express";
import {
  getMethodistCardDetail,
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
  const filter = String(req.query.filter ?? "all");
  const sort = String(req.query.sort ?? "name");
  const order = String(req.query.order ?? "asc");
  try {
    const result = await listMethodistSchools({
      methodistId: id,
      page,
      limit,
      search,
      academicYear,
      filter,
      sort,
      order,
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
  const subjectId = req.query.subjectId ? Number(req.query.subjectId) : undefined;
  const cardType = String(req.query.cardType ?? "");
  const search = String(req.query.search ?? "");
  try {
    const result = await listMethodistCards({
      methodistId: id,
      page,
      limit,
      academicYear,
      schoolId,
      subjectId,
      cardType,
      search,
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


export async function cardDetail(req: Request, res: Response) {
  const id = methodistId(req);
  if (!id) {
    return res.status(403).json({ error: "Доступ только для методиста" });
  }
  const cardId = Number(req.params.cardId);
  if (!Number.isInteger(cardId) || cardId <= 0) {
    return res.status(400).json({ error: "Некорректный номер карты" });
  }
  try {
    const result = await getMethodistCardDetail(id, cardId);
    if (!result) {
      return res.status(404).json({ error: "Карта не найдена или недоступна" });
    }
    return res.json(result);
  } catch (error) {
    console.error("Methodist card detail error:", error);
    return res.status(500).json({ error: "Не удалось загрузить карту" });
  }
}
