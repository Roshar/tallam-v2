import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import * as methodistController from "../controllers/methodist.controller.js";
import { auditHttpAction } from "../services/audit-log.service.js";

const router = Router();
router.use(requireAuth, requireRole("methodist"));
router.get("/schools", methodistController.schools);
router.get("/cards", methodistController.cards);
router.get("/cards/grouped", methodistController.groupedCards);
router.get("/cards/:cardId", methodistController.cardDetail);
router.get("/evaluation-options", methodistController.evaluationOptions);
router.get("/my-cards", methodistController.myCards);
router.get("/my-cards/grouped", methodistController.groupedMyCards);
router.post(
  "/my-cards",
  auditHttpAction({
    category: "methodist",
    action: "methodist.evaluation_create",
    entityType: "methodist_card",
  }),
  methodistController.createMyCard,
);
router.get("/my-cards/:cardId", methodistController.myCardDetail);
router.delete(
  "/my-cards/:cardId",
  auditHttpAction({
    category: "methodist",
    action: "methodist.evaluation_delete",
    entityType: "methodist_card",
    entityId: (req) => req.params.cardId,
  }),
  methodistController.deleteMyCard,
);

export default router;
