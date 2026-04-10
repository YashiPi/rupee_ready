import { Router, type IRouter } from "express";
import healthRouter from "./health";
import expensesRouter from "./expenses";
import incomeRouter from "./income";
import budgetsRouter from "./budgets";
import goalsRouter from "./goals";
import dashboardRouter from "./dashboard";
import simulatorRouter from "./simulator";
import geminiChatRouter from "./gemini/chat";
import subscriptionsRouter from "./subscriptions";

const router: IRouter = Router();

router.use(healthRouter);
router.use(expensesRouter);
router.use(incomeRouter);
router.use(budgetsRouter);
router.use(goalsRouter);
router.use(dashboardRouter);
router.use(simulatorRouter);
router.use(geminiChatRouter);
router.use(subscriptionsRouter);

export default router;
