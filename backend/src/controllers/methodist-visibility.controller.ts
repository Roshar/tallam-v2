import type { Request, Response } from "express";
import {
  getMethodistSchoolEvaluationDetail,
  listMethodistSchoolEvaluations,
} from "../services/methodist-evaluation.service.js";

function schoolId(req: Request): number | null {
  const user = req.session.user;
  if (!user || user.accountType !== "school") return null;
  return user.schoolId;
}

export async function listMethodistEvaluations(req: Request, res: Response) {
  const id = schoolId(req);
  if (!id) return res.status(403).json({ error: "Доступ только для школы" });
  try {
    const data = await listMethodistSchoolEvaluations({
      schoolId: id,
      page: Number(req.query.page ?? 1) || 1,
      limit: Number(req.query.limit ?? 20) || 20,
      academicYear: req.query.academicYear ? Number(req.query.academicYear) : undefined,
      search: String(req.query.search ?? ""),
      cardType: String(req.query.cardType ?? ""),
    });
    return res.json(data);
  } catch (error) {
    console.error("School Methodist evaluations list error:", error);
    return res.status(500).json({ error: "Не удалось загрузить оценки методиста" });
  }
}

export async function getMethodistEvaluation(req: Request, res: Response) {
  const id = schoolId(req);
  if (!id) return res.status(403).json({ error: "Доступ только для школы" });
  const cardId = Number(req.params.cardId);
  if (!Number.isInteger(cardId) || cardId <= 0) {
    return res.status(400).json({ error: "Некорректный номер карты" });
  }
  try {
    const detail = await getMethodistSchoolEvaluationDetail(id, cardId);
    if (!detail) return res.status(404).json({ error: "Оценка не найдена" });
    return res.json(detail);
  } catch (error) {
    console.error("School Methodist evaluation detail error:", error);
    return res.status(500).json({ error: "Не удалось загрузить оценку" });
  }
}
