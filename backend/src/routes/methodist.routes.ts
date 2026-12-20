import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import * as methodistController from "../controllers/methodist.controller.js";

const router = Router();
router.use(requireAuth, requireRole("methodist"));
router.get("/schools", methodistController.schools);
router.get("/cards", methodistController.cards);

export default router;
