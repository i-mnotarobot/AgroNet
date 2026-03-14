import { Router, type IRouter } from "express";
import { mqttManager } from "../lib/mqtt-manager";

const router: IRouter = Router();

router.post("/mqtt/connect", (req, res) => {
  const { host, port, topic, username, password } = req.body as Record<string, string>;

  if (!host?.trim() || !port?.trim() || !topic?.trim()) {
    res.status(400).json({ error: "host, port, and topic are required" });
    return;
  }

  mqttManager.connect({ host, port: String(port), topic, username, password });
  res.json({ ok: true });
});

router.post("/mqtt/disconnect", (_req, res) => {
  mqttManager.disconnect();
  res.json({ ok: true });
});

router.get("/mqtt/status", (_req, res) => {
  res.json(mqttManager.getStatus());
});

export default router;
