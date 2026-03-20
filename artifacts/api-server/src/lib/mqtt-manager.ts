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
        client.subscribe(`${baseTopic}/#`, (err) => {
          if (err) console.error("MQTT subscribe error:", err);
        });
      });

      client.on("error", (err) => {
        const msg = (err as Error).message || String(err);
        console.error("MQTT error:", msg);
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
        void this.handleMessage(topic, payload.toString());
      });

      this.client = client;
    } catch (err) {
      const msg = (err as Error).message || String(err);
      console.error("MQTT connect exception:", msg);
      this.setStatus("error", `Failed to connect: ${msg}`);
    }
  }

  private async handleMessage(topic: string, raw: string) {
    const baseTopic = (this.config?.topic ?? "").replace(/\/+$/, "");
    const relative = topic.slice(baseTopic.length).replace(/^\//, "");
    const parts = relative.split("/");

    if (parts.length !== 2 || parts[1] !== "value") return;

    const channel = parts[0];
    const rawValue = parseFloat(raw);
    if (isNaN(rawValue)) return;

    try {
      const [sensor] = await db
        .select()
        .from(sensorsTable)
        .where(eq(sensorsTable.channel, channel))
        .limit(1);

      if (!sensor) {
        // No matching sensor registered — broadcast raw value anyway
        this.broadcast({ type: "sensor_value", payload: { channel, value: rawValue } });
        return;
      }

      const divider = sensor.divider && sensor.divider !== 0 ? sensor.divider : 1;
      const processedValue = rawValue / divider;

      // Persist latest processed value to the database
      await db
        .update(sensorsTable)
        .set({ value: processedValue })
        .where(eq(sensorsTable.id, sensor.id));

      // Push to all connected frontend clients
      this.broadcast({ type: "sensor_value", payload: { channel, value: processedValue } });
    } catch (err) {
      console.error("MQTT message processing error:", err);
    }
  }

  disconnect() {
    if (this.client) {
      this.client.end(true);
      this.client = null;
    }
    this.setStatus("disconnected");
  }

  private setStatus(status: MqttStatus, errorMessage: string | null = null) {
    this.status = status;
    this.errorMessage = errorMessage;
    this.broadcast({ type: "status", payload: { status, errorMessage } });
  }

  private classifyError(msg: string, _err: Error): string {
    const lower = msg.toLowerCase();
    if (lower.includes("not authorized") || lower.includes("bad user") || lower.includes("connection refused: not authorized")) {
      return "Authentication failed. Check your username and password.";
    }
    if (lower.includes("econnrefused") || lower.includes("etimedout") || lower.includes("getaddrinfo")) {
      return "Could not reach broker. Check the host and port.";
    }
    return `Connection error: ${msg}`;
  }
}

export const mqttManager = new MqttManager();
