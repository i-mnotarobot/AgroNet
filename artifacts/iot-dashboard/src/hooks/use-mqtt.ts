import { useState, useEffect, useRef, useCallback } from "react";
import mqtt, { type MqttClient } from "mqtt";

export type MqttConnectionStatus = "disconnected" | "connecting" | "connected" | "error";

export interface MqttSettings {
  host: string;
  port: string;
  topic: string;
  username?: string;
  password?: string;
}

const STORAGE_KEY = "iot_mqtt_settings";

function loadSettings(): MqttSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      // Migrate old format that stored brokerUrl
      if (parsed.brokerUrl && !parsed.host) {
        return { host: "", port: "8083", topic: parsed.topic ?? "", username: parsed.username, password: parsed.password };
      }
      return parsed;
    }
  } catch {}
  return { host: "", port: "8083", topic: "" };
}

function saveSettings(settings: MqttSettings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

/** Build a ws:// or wss:// URL from host + port */
function buildBrokerUrl(host: string, port: string): string {
  const portNum = parseInt(port, 10);
  // Use secure WebSockets for standard TLS ports
  const useSecure = portNum === 443 || portNum === 8883 || portNum === 8884;
  const scheme = useSecure ? "wss" : "ws";
  return `${scheme}://${host.trim()}:${port.trim()}`;
}

export function useMqtt() {
  const [settings, setSettings] = useState<MqttSettings>(loadSettings);
  const [status, setStatus] = useState<MqttConnectionStatus>("disconnected");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sensorValues, setSensorValues] = useState<Record<string, number>>({});
  const clientRef = useRef<MqttClient | null>(null);

  const disconnect = useCallback(() => {
    if (clientRef.current) {
      clientRef.current.end(true);
      clientRef.current = null;
    }
    setStatus("disconnected");
    setErrorMessage(null);
  }, []);

  const connect = useCallback((newSettings: MqttSettings) => {
    saveSettings(newSettings);
    setSettings(newSettings);

    // Disconnect any existing client
    if (clientRef.current) {
      clientRef.current.end(true);
      clientRef.current = null;
    }

    if (!newSettings.host.trim() || !newSettings.port.trim()) return;

    setStatus("connecting");
    setErrorMessage(null);

    const brokerUrl = buildBrokerUrl(newSettings.host, newSettings.port);

    try {
      const client = mqtt.connect(brokerUrl, {
        reconnectPeriod: 0, // Disable auto-reconnect so errors surface immediately
        connectTimeout: 10000,
        keepalive: 60,
        ...(newSettings.username ? { username: newSettings.username } : {}),
        ...(newSettings.password ? { password: newSettings.password } : {}),
      });

      client.on("connect", () => {
        setStatus("connected");
        setErrorMessage(null);
        // Re-enable reconnect after initial success
        client.options.reconnectPeriod = 5000;
        const baseTopic = newSettings.topic.replace(/\/+$/, "");
        client.subscribe(`${baseTopic}/#`, (err) => {
          if (err) console.error("MQTT subscribe error:", err);
        });
      });

      client.on("error", (err) => {
        console.error("MQTT error:", err);
        setStatus("error");
        const msg = (err as Error).message || String(err);
        if (
          msg.toLowerCase().includes("not authorized") ||
          msg.toLowerCase().includes("bad user") ||
          msg.includes("Connection refused: Not authorized")
        ) {
          setErrorMessage("Authentication failed. Check your username and password.");
        } else if (msg.toLowerCase().includes("econnrefused") || msg.toLowerCase().includes("failed to connect")) {
          setErrorMessage(`Could not reach broker at ${newSettings.host}:${newSettings.port}. Check the host and port.`);
        } else {
          setErrorMessage(`Connection error: ${msg}`);
        }
        client.end(true);
        clientRef.current = null;
      });

      client.on("offline", () => {
        if (status !== "error") setStatus("disconnected");
      });

      client.on("reconnect", () => {
        setStatus("connecting");
      });

      client.on("message", (topic, payload) => {
        const baseTopic = newSettings.topic.replace(/\/+$/, "");
        const relative = topic.slice(baseTopic.length).replace(/^\//, "");
        const parts = relative.split("/");
        if (parts.length === 2 && parts[1] === "value") {
          const sensorName = parts[0];
          const numVal = parseFloat(payload.toString());
          if (!isNaN(numVal)) {
            setSensorValues((prev) => ({ ...prev, [sensorName]: numVal }));
          }
        }
      });

      clientRef.current = client;
    } catch (err) {
      console.error("MQTT connect error:", err);
      setStatus("error");
      setErrorMessage(`Failed to initiate connection: ${(err as Error).message ?? err}`);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (clientRef.current) {
        clientRef.current.end(true);
      }
    };
  }, []);

  return {
    settings,
    status,
    errorMessage,
    sensorValues,
    connect,
    disconnect,
  };
}
