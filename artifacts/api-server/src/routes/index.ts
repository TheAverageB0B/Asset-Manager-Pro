import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import organizationsRouter from "./organizations";
import usersRouter from "./users";
import teamsRouter from "./teams";
import categoriesRouter from "./categories";
import equipmentRouter from "./equipment";
import checkoutsRouter from "./checkouts";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(organizationsRouter);
router.use(usersRouter);
router.use(teamsRouter);
router.use(categoriesRouter);
router.use(equipmentRouter);
router.use(checkoutsRouter);
router.use(dashboardRouter);

export default router;
