import type { Request, Response } from "express";
import {
  getMethodistCardDetail,
  listMethodistCardGroups,
  listMethodistCards,
  listMethodistSchools,
} from "../services/methodist.service.js";
import {
  MethodistEvaluationError,
  createMethodistEvaluation,
  deleteMethodistEvaluation,
  getMethodistOwnCardDetail,
  listMethodistOwnCardGroups,
  listMethodistOwnCards,
  listMethodistTeachers,
} from "../services/methodist-evaluation.service.js";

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


export async function evaluationOptions(req: Request, res: Response) {
  const id = methodistId(req);
  if (!id) return res.status(403).json({ error: "Доступ только для методиста" });
  try {
    const result = await listMethodistTeachers(id);
    if (!result) return res.status(403).json({ error: "Кабинет методиста недоступен" });
    return res.json(result);
  } catch (error) {
    console.error("Methodist evaluation options error:", error);
    return res.status(500).json({ error: "Не удалось загрузить список педагогов" });
  }
}

export async function myCards(req: Request, res: Response) {
  const id = methodistId(req);
  if (!id) return res.status(403).json({ error: "Доступ только для методиста" });
  try {
    const result = await listMethodistOwnCards({
      methodistId: id,
      page: Number(req.query.page ?? 1) || 1,
      limit: Number(req.query.limit ?? 20) || 20,
      academicYear: req.query.academicYear ? Number(req.query.academicYear) : undefined,
      schoolId: req.query.schoolId ? Number(req.query.schoolId) : undefined,
      subjectId: req.query.subjectId ? Number(req.query.subjectId) : undefined,
      cardType: String(req.query.cardType ?? ""),
      search: String(req.query.search ?? ""),
    });
    if (!result) return res.status(403).json({ error: "Кабинет методиста недоступен" });
    return res.json(result);
  } catch (error) {
    console.error("Methodist own cards error:", error);
    return res.status(500).json({ error: "Не удалось загрузить ваши оценки" });
  }
}

export async function createMyCard(req: Request, res: Response) {
  const id = methodistId(req);
  if (!id) return res.status(403).json({ error: "Доступ только для методиста" });
  const body = req.body as {
    teacherId?: string;
    disciplineId?: number;
    cardType?: string;
    classId?: number;
    literClass?: string;
    dateCreate?: string;
    thema?: string;
    scores?: unknown;
  };
  try {
    const cardId = await createMethodistEvaluation({
      methodistId: id,
      teacherId: String(body.teacherId ?? ""),
      disciplineId: Number(body.disciplineId),
      cardType: String(body.cardType ?? ""),
      classId: Number(body.classId),
      literClass: body.literClass,
      dateCreate: String(body.dateCreate ?? ""),
      thema: String(body.thema ?? ""),
      scores: body.scores,
    });
    return res.status(201).json({ ok: true, id: cardId });
  } catch (error) {
    if (error instanceof MethodistEvaluationError) {
      return res.status(400).json({ error: error.message });
    }
    console.error("Methodist evaluation create error:", error);
    return res.status(500).json({ error: "Не удалось сохранить оценку" });
  }
}

export async function myCardDetail(req: Request, res: Response) {
  const id = methodistId(req);
  if (!id) return res.status(403).json({ error: "Доступ только для методиста" });
  const cardId = Number(req.params.cardId);
  if (!Number.isInteger(cardId) || cardId <= 0) {
    return res.status(400).json({ error: "Некорректный номер оценки" });
  }
  try {
    const result = await getMethodistOwnCardDetail(id, cardId);
    if (!result) return res.status(404).json({ error: "Оценка не найдена" });
    const { _scoreSum, _scoreMax, ...detail } = result as typeof result & { _scoreSum: number; _scoreMax: number };
    return res.json({ ...detail, score: { sum: _scoreSum, max: _scoreMax, percent: Math.round((_scoreSum * 100) / _scoreMax) } });
  } catch (error) {
    console.error("Methodist own card detail error:", error);
    return res.status(500).json({ error: "Не удалось загрузить оценку" });
  }
}

export async function deleteMyCard(req: Request, res: Response) {
  const id = methodistId(req);
  if (!id) return res.status(403).json({ error: "Доступ только для методиста" });
  const cardId = Number(req.params.cardId);
  if (!Number.isInteger(cardId) || cardId <= 0) {
    return res.status(400).json({ error: "Некорректный номер оценки" });
  }
  try {
    const deleted = await deleteMethodistEvaluation(id, cardId);
    if (!deleted) return res.status(404).json({ error: "Оценка не найдена" });
    return res.json({ ok: true });
  } catch (error) {
    console.error("Methodist evaluation delete error:", error);
    return res.status(500).json({ error: "Не удалось удалить оценку" });
  }
}


export async function groupedCards(req: Request, res: Response) {
  const id = methodistId(req);
  if (!id) return res.status(403).json({ error: "Доступ только для методиста" });
  try {
    const result = await listMethodistCardGroups({
      methodistId: id,
      page: Number(req.query.page ?? 1) || 1,
      limit: Number(req.query.limit ?? 20) || 20,
      academicYear: req.query.academicYear ? Number(req.query.academicYear) : undefined,
      schoolId: req.query.schoolId ? Number(req.query.schoolId) : undefined,
      subjectId: req.query.subjectId ? Number(req.query.subjectId) : undefined,
      cardType: String(req.query.cardType ?? ""),
      search: String(req.query.search ?? ""),
    });
    if (!result) return res.status(403).json({ error: "Кабинет методиста недоступен" });
    return res.json(result);
  } catch (error) {
    console.error("Methodist grouped cards error:", error);
    return res.status(500).json({ error: "Не удалось загрузить карты" });
  }
}

export async function groupedMyCards(req: Request, res: Response) {
  const id = methodistId(req);
  if (!id) return res.status(403).json({ error: "Доступ только для методиста" });
  try {
    const result = await listMethodistOwnCardGroups({
      methodistId: id,
      page: Number(req.query.page ?? 1) || 1,
      limit: Number(req.query.limit ?? 20) || 20,
      academicYear: req.query.academicYear ? Number(req.query.academicYear) : undefined,
      schoolId: req.query.schoolId ? Number(req.query.schoolId) : undefined,
      subjectId: req.query.subjectId ? Number(req.query.subjectId) : undefined,
      cardType: String(req.query.cardType ?? ""),
      search: String(req.query.search ?? ""),
    });
    if (!result) return res.status(403).json({ error: "Кабинет методиста недоступен" });
    return res.json(result);
  } catch (error) {
    console.error("Methodist own grouped cards error:", error);
    return res.status(500).json({ error: "Не удалось загрузить ваши оценки" });
  }
}
