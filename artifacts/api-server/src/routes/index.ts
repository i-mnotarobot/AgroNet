import { Router, type IRouter } from "express";
import healthRouter from "./health";
import sensorsRouter from "./sensors";
import mqttRouter from "./mqtt-routes";

const router: IRouter = Router();

router.use(healthRouter);
router.use(sensorsRouter);
router.use(mqttRouter);

export default router;
