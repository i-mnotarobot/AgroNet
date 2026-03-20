import { Router, type IRouter } from "express";
import { db, sensorsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  CreateSensorBody,
  UpdateSensorBody,
  UpdateSensorParams,
  DeleteSensorParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/sensors", async (_req, res) => {
  const sensors = await db.select().from(sensorsTable).orderBy(sensorsTable.createdAt);
  res.json(sensors);
});

router.post("/sensors", async (req, res) => {
  const body = CreateSensorBody.parse(req.body);
  const values = { ...body, displayName: body.displayName ?? body.name };
  const [sensor] = await db.insert(sensorsTable).values(values).returning();
  res.status(201).json(sensor);
});

router.patch("/sensors/:id", async (req, res) => {
  const { id } = UpdateSensorParams.parse({ id: req.params.id });
  const body = UpdateSensorBody.parse(req.body);
  const [sensor] = await db
    .update(sensorsTable)
    .set(body)
    .where(eq(sensorsTable.id, id))
    .returning();
  if (!sensor) {
    res.status(404).json({ error: "Sensor not found" });
    return;
  }
  res.json(sensor);
});

router.delete("/sensors/:id", async (req, res) => {
  const { id } = DeleteSensorParams.parse({ id: req.params.id });
  await db.delete(sensorsTable).where(eq(sensorsTable.id, id));
  res.status(204).send();
});

export default router;
