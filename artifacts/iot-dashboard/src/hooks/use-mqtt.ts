import { useState, useEffect, useRef, useCallback } from "react";
import mqtt, { type MqttClient } from "mqtt";

export type MqttConnectionStatus = "disconnected" | "connecting" | "connected" | "error";

export interface MqttSettings {
  brokerUrl: string;
  topic: string;
}

const STORAGE_KEY = "iot_mqtt_settings";

function loadSettings(): MqttSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { brokerUrl: "", topic: "" };
}

function saveSettings(settings: MqttSettings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

export function useMqtt() {
  const [settings, setSettings] = useState<MqttSettings>(loadSettings);
  const [status, setStatus] = useState<MqttConnectionStatus>("disconnected");
  const [sensorValues, setSensorValues] = useState<Record<string, number>>({});
  const clientRef = useRef<MqttClient | null>(null);

  const disconnect = useCallback(() => {
    if (clientRef.current) {
      clientRef.current.end(true);
      clientRef.current = null;
    }
    setStatus("disconnected");
  }, []);

  const connect = useCallback((newSettings: MqttSettings) => {
    // Save settings
    saveSettings(newSettings);
    setSettings(newSettings);

    // Disconnect any existing client
    if (clientRef.current) {
      clientRef.current.end(true);
      clientRef.current = null;
    }

    if (!newSettings.brokerUrl.trim()) return;

    setStatus("connecting");

    try {
      const client = mqtt.connect(newSettings.brokerUrl, {
        reconnectPeriod: 5000,
        connectTimeout: 10000,
        keepalive: 60,
      });

      client.on("connect", () => {
        setStatus("connected");
        // Subscribe to wildcard under the topic
        const baseTopic = newSettings.topic.replace(/\/+$/, "");
        client.subscribe(`${baseTopic}/#`, (err) => {
          if (err) console.error("MQTT subscribe error:", err);
        });
      });

      client.on("error", (err) => {
        console.error("MQTT error:", err);
        setStatus("error");
      });

      client.on("offline", () => {
        setStatus("disconnected");
      });

      client.on("reconnect", () => {
        setStatus("connecting");
      });

      client.on("message", (topic, payload) => {
        // Expected pattern: baseTopic/sensorName/value
        const baseTopic = newSettings.topic.replace(/\/+$/, "");
        const relative = topic.slice(baseTopic.length).replace(/^\//, "");
        const parts = relative.split("/");
        // parts: [sensorName, "value"] or [sensorName, "channel"]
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
    }
  }, []);

  // Cleanup on unmount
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
    sensorValues,
    connect,
    disconnect,
  };
}
