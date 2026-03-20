import mqtt, { type MqttClient } from "mqtt";
import { db } from "@workspace/db";
import { sensorsTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";

export type MqttStatus = "disconnected" | "connecting" | "connected" | "error";

export interface MqttConfig {
  host: string;
  port: string;
  topic: string;
  username?: string;
  password?: string;
}

type BroadcastFn = (event: object) => void;

class MqttManager {
  private client: MqttClient | null = null;
  private config: MqttConfig | null = null;
  private status: MqttStatus = "disconnected";
  private errorMessage: string | null = null;
  private broadcast: BroadcastFn = () => {};

  setBroadcaster(fn: BroadcastFn) {
    this.broadcast = fn;
  }

  getStatus(): { status: MqttStatus; errorMessage: string | null; config: MqttConfig | null } {
    return { status: this.status, errorMessage: this.errorMessage, config: this.config };
  }

  connect(config: MqttConfig) {
    this.config = config;

    if (this.client) {
      this.client.end(true);
      this.client = null;
    }

    const brokerUrl = `mqtt://${config.host.trim()}:${config.port.trim()}`;
    this.setStatus("connecting");
    console.log(`[MQTT] Connecting to ${brokerUrl}, topic base: ${config.topic}`);

    try {
      const client = mqtt.connect(brokerUrl, {
        reconnectPeriod: 0,
        connectTimeout: 10000,
        keepalive: 60,
        ...(config.username ? { username: config.username } : {}),
        ...(config.password ? { password: config.password } : {}),
      });

      client.on("connect", () => {
        this.setStatus("connected");
        client.options.reconnectPeriod = 5000;
        const baseTopic = config.topic.replace(/\/+$/, "");
        const sub = `${baseTopic}/#`;
        client.subscribe(sub, (err) => {
          if (err) {
            console.error("[MQTT] Subscribe error:", err);
          } else {
            console.log(`[MQTT] Subscribed to ${sub}`);
          }
        });
      });

      client.on("error", (err) => {
        const msg = (err as Error).message || String(err);
        console.error("[MQTT] Error:", msg);
        this.setStatus("error", this.classifyError(msg, err as Error));
        client.end(true);
        this.client = null;
      });

      client.on("offline", () => {
        if (this.status !== "error") this.setStatus("disconnected");
      });

      client.on("reconnect", () => {
        this.setStatus("connecting");
      });

      client.on("message", (topic, payload) => {
        const raw = payload.toString();
        console.log(`[MQTT] Message received — topic: ${topic}, payload: ${raw}`);
        void this.handleMessage(topic, raw);
      });

      this.client = client;
    } catch (err) {
      const msg = (err as Error).message || String(err);
      console.error("[MQTT] Connect exception:", msg);
      this.setStatus("error", `Failed to connect: ${msg}`);
    }
  }

  private async handleMessage(topic: string, raw: string) {
    const baseTopic = (this.config?.topic ?? "").replace(/\/+$/, "");
    const relative = topic.slice(baseTopic.length).replace(/^\//, "");
    const parts = relative.split("/");

    if (parts.length !== 2 || parts[1] !== "value") {
      console.log(`[MQTT] Skipping topic (unexpected structure): ${topic}`);
      return;
    }

    const channel = parts[0];
    const rawValue = parseFloat(raw);
    if (isNaN(rawValue)) {
      console.warn(`[MQTT] Non-numeric payload for channel ${channel}: "${raw}"`);
      return;
    }

    console.log(`[MQTT] Processing channel=${channel} raw=${rawValue}`);

    // --- Step 1: Look up sensor by channel ---
    let processedValue = rawValue;
    let sensorId: number | null = null;

    try {
      const [sensor] = await db
        .select()
        .from(sensorsTable)
        .where(eq(sensorsTable.channel, channel))
        .limit(1);

      if (sensor) {
        const divider = sensor.divider && sensor.divider !== 0 ? sensor.divider : 1;
        processedValue = rawValue / divider;
        sensorId = sensor.id;
        console.log(`[MQTT] Sensor found: id=${sensor.id} name="${sensor.name}" divider=${divider} → processed=${processedValue}`);
      } else {
        console.warn(`[MQTT] No sensor registered for channel "${channel}", broadcasting raw value`);
      }
    } catch (err) {
      console.error("[MQTT] DB lookup error:", err);
    }

    // --- Step 2: Always broadcast to frontend (do not let DB errors block this) ---
    console.log(`[MQTT] Broadcasting sensor_value channel=${channel} value=${processedValue}`);
    this.broadcast({ type: "sensor_value", payload: { channel, value: processedValue } });

    // --- Step 3: Persist to DB in background (does not block the broadcast) ---
    if (sensorId !== null) {
      db.update(sensorsTable)
        .set({ value: processedValue })
        .where(eq(sensorsTable.id, sensorId))
        .then(() => {
          console.log(`[MQTT] DB updated — sensor id=${sensorId} value=${processedValue}`);
        })
        .catch((err: unknown) => {
          console.error("[MQTT] DB update error:", err);
        });
    }
  }

  disconnect() {
    if (this.client) {
      this.client.end(true);
      this.client = null;
    }
    this.setStatus("disconnected");
    console.log("[MQTT] Disconnected");
  }

  private setStatus(status: MqttStatus, errorMessage: string | null = null) {
    this.status = status;
    this.errorMessage = errorMessage;
    this.broadcast({ type: "status", payload: { status, errorMessage } });
  }

  private classifyError(msg: string, _err: Error): string {
    const lower = msg.toLowerCase();
    if (
      lower.includes("not authorized") ||
      lower.includes("bad user") ||
      lower.includes("connection refused: not authorized")
    ) {
      return "Authentication failed. Check your username and password.";
    }
    if (
      lower.includes("econnrefused") ||
      lower.includes("etimedout") ||
      lower.includes("getaddrinfo")
    ) {
      return "Could not reach broker. Check the host and port.";
    }
    return `Connection error: ${msg}`;
  }
}

export const mqttManager = new MqttManager();
